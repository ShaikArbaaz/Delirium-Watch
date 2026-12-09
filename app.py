"""DeliriumWatch Lite - Flask server. Saves accounts and each user's data so they can
sign in from any device. Serves the website files too. Deploy: gunicorn app:app"""
import json
import os
import re
import sqlite3
import time
import urllib.parse
import urllib.request
from datetime import timedelta

from flask import Flask, g, jsonify, request, send_from_directory, session
from itsdangerous import BadSignature, URLSafeTimedSerializer
from werkzeug.security import check_password_hash, generate_password_hash

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("DB_PATH", os.path.join(BASE_DIR, "deliriumwatch.db"))
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")
# If DATABASE_URL is set (a free Postgres from Neon/Supabase/Render), accounts are kept there
# permanently. Without it a local SQLite file is used, which Render's free plan erases on restart.
DATABASE_URL = os.environ.get("DATABASE_URL", "")
USE_PG = bool(DATABASE_URL)
if USE_PG:
    import psycopg2
    import psycopg2.extras
    INTEGRITY = (psycopg2.IntegrityError,)
else:
    INTEGRITY = (sqlite3.IntegrityError,)
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")

app = Flask(__name__, static_folder=None)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "dev-only-change-me")
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(days=90)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024
TOKENS = URLSafeTimedSerializer(app.config["SECRET_KEY"], salt="dw-auth")
TOKEN_MAX_AGE = 90 * 24 * 3600


# ---------- database ----------
def get_db():
    if "db" not in g:
        if USE_PG:
            g.db = psycopg2.connect(DATABASE_URL)
        else:
            g.db = sqlite3.connect(DB_PATH)
            g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(_exc):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def run(sql, params=(), fetch=False):
    """Run one statement on either database. Use ? for values. Returns one row (or None) if fetch."""
    db = get_db()
    try:
        if USE_PG:
            cur = db.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
            cur.execute(sql.replace("?", "%s"), params)
        else:
            cur = db.execute(sql, params)
        row = cur.fetchone() if fetch else None
        db.commit()
        return row
    except Exception:
        db.rollback()
        raise


def init_db():
    if USE_PG:
        conn = psycopg2.connect(DATABASE_URL)
        cur = conn.cursor()
        cur.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                data TEXT,
                updated BIGINT NOT NULL DEFAULT 0
            )""")
        cur.execute("SELECT 1 FROM users WHERE email = %s", ("demo@example.com",))
        if not cur.fetchone():
            cur.execute("INSERT INTO users (name, email, password_hash) VALUES (%s, %s, %s)",
                        ("Dr. Sharma", "demo@example.com", generate_password_hash("demo123")))
        conn.commit()
        conn.close()
        return
    conn = sqlite3.connect(DB_PATH)
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            data TEXT,
            updated INTEGER NOT NULL DEFAULT 0
        );
    """)
    if not conn.execute("SELECT 1 FROM users WHERE email = ?", ("demo@example.com",)).fetchone():
        conn.execute("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
                     ("Dr. Sharma", "demo@example.com", generate_password_hash("demo123")))
    conn.commit()
    conn.close()


# ---------- helpers ----------
def current_user():
    uid = session.get("uid")
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):  # used when index.html is opened from another address
        try:
            uid = TOKENS.loads(auth[7:], max_age=TOKEN_MAX_AGE)
        except BadSignature:
            return None
    if not uid:
        return None
    return run("SELECT id, name, email, data, updated FROM users WHERE id = ?", (uid,), fetch=True)


def sign_in(row):
    session.clear()
    session.permanent = True
    session["uid"] = row["id"]


def payload(row):
    data = json.loads(row["data"]) if row["data"] else None
    return {"token": TOKENS.dumps(row["id"]), "user": {"name": row["name"], "email": row["email"]},
            "data": data, "updated": row["updated"]}


@app.after_request
def cors(resp):  # lets index.html opened from anywhere talk to this server
    if request.path.startswith("/api/"):
        resp.headers["Access-Control-Allow-Origin"] = "*"
        resp.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
        resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, OPTIONS"
    return resp


# ---------- pages ----------
@app.route("/")
def index():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/css/<path:name>")
def css(name):
    return send_from_directory(os.path.join(BASE_DIR, "css"), name)


@app.route("/js/<path:name>")
def js(name):
    return send_from_directory(os.path.join(BASE_DIR, "js"), name)


@app.get("/api/health")
def health():
    n = run("SELECT COUNT(*) AS n FROM users", fetch=True)["n"]
    return jsonify(ok=True, accounts=n,
                   storage="postgres (permanent)" if USE_PG else "sqlite file (erased when Render's free plan restarts)")


# ---------- auth API ----------
@app.post("/api/register")
def register():
    d = request.get_json(silent=True) or {}
    name = str(d.get("name", "")).strip()
    email = str(d.get("email", "")).strip().lower()
    pw = str(d.get("pw", ""))
    if not EMAIL_RE.match(email) or len(pw) < 6:
        return jsonify(error="Enter a valid email and a password of at least 6 characters."), 400
    try:
        run("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
            (name or email, email, generate_password_hash(pw)))
    except INTEGRITY:
        return jsonify(error="An account with this email already exists. Press Sign in to log in."), 409
    row = run("SELECT * FROM users WHERE email = ?", (email,), fetch=True)
    sign_in(row)
    return jsonify(payload(row)), 201


@app.post("/api/login")
def login():
    d = request.get_json(silent=True) or {}
    email = str(d.get("email", "")).strip().lower()
    pw = str(d.get("pw", ""))
    row = run("SELECT * FROM users WHERE email = ?", (email,), fetch=True)
    if row is None:
        return jsonify(error="No account uses this email yet. Press Sign up for free to create one."), 404
    if not check_password_hash(row["password_hash"], pw):
        return jsonify(error="The password is not correct. Check it and try again."), 401
    sign_in(row)
    return jsonify(payload(row))


@app.post("/api/google")
def google():
    d = request.get_json(silent=True) or {}
    try:
        url = "https://oauth2.googleapis.com/tokeninfo?id_token=" + urllib.parse.quote(str(d.get("credential", "")))
        with urllib.request.urlopen(url, timeout=10) as r:
            info = json.loads(r.read().decode())
        if GOOGLE_CLIENT_ID and info.get("aud") != GOOGLE_CLIENT_ID:
            raise ValueError("wrong client")
    except Exception:
        return jsonify(error="Google sign-in could not be verified."), 401
    email = str(info.get("email", "")).lower()
    if not email:
        return jsonify(error="Google did not return an email."), 400
    row = run("SELECT * FROM users WHERE email = ?", (email,), fetch=True)
    if row is None:
        # random password: this account signs in with Google only
        run("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
            (info.get("name") or email, email, generate_password_hash(os.urandom(24).hex())))
        row = run("SELECT * FROM users WHERE email = ?", (email,), fetch=True)
    sign_in(row)
    return jsonify(payload(row))


@app.post("/api/logout")
def logout():
    session.clear()
    return jsonify(ok=True)


# ---------- data API ----------
@app.get("/api/data")
def get_data():
    row = current_user()
    if row is None:
        return jsonify(error="Please sign in again."), 401
    return jsonify(payload(row))


@app.put("/api/data")
def put_data():
    row = current_user()
    if row is None:
        return jsonify(error="Please sign in again."), 401
    d = request.get_json(silent=True) or {}
    data = d.get("data")
    if not isinstance(data, dict):
        return jsonify(error="No data."), 400
    now = int(time.time() * 1000)
    run("UPDATE users SET data = ?, updated = ? WHERE id = ?", (json.dumps(data), now, row["id"]))
    return jsonify(updated=now)


init_db()

if __name__ == "__main__":
    app.run(debug=True)
