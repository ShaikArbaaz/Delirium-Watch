# DeliriumWatch Lite

Postoperative delirium early-warning dashboard. This is a screening aid, not a diagnosis.

## Online accounts (login on any device)
This project now follows the same setup as DiaPredict: a small Flask server (`app.py`) saves
accounts (hashed passwords) and each user's patients, saved readings and alert settings in a
database, and serves the website. Sign in on any phone or computer and the same data comes back.

Deploy on Render (no commands needed):
1. Upload all files in this folder to the top level of a GitHub repository.
2. On render.com choose **New +** > **Blueprint** and select the repository.
3. When it finishes, open the https address Render gives you on every device.

Run locally (optional): install Python 3.10+, run `pip install -r requirements.txt`, then
`python app.py` and open http://127.0.0.1:5000

Keep accounts permanently (important): on Render's free plan the local disk is erased whenever the
service sleeps, restarts or redeploys, so accounts saved in the default SQLite file disappear and
sign-in says "No account uses this email yet". Fix it with a free Postgres database:
1. Create a free database at neon.tech (or supabase.com). Copy its connection string
   (it starts with `postgresql://`).
2. In Render open your service > **Environment**, add `DATABASE_URL` with that string, and save.
3. Render redeploys. Register once more. Accounts now survive restarts and work on every device.
Check it: open `https://YOUR-ADDRESS/api/health`. It must say `postgres (permanent)`.
(Alternative: a paid Render Disk with `DB_PATH` pointing to a file on it.)

Open `index.html` from anywhere and still save logins online: after deploying, open `js/config.js`
and put your Render address in `API_BASE`, for example `'https://deliriumwatch.onrender.com'`.
Then `index.html` opened from your computer, a phone or any host saves accounts and data to
that server, and the same login works on every device. (Render's free plan sleeps when idle, so
the first sign-in after a pause can take up to a minute.)

Google sign-in: set `GOOGLE_CLIENT_ID` in `js/app.js` and as an environment variable on Render.
If the server is not reachable (for example `index.html` opened as a file), sign-in falls back to
browser-only accounts and shows a notice. Those accounts stay on that one device.

## Run the website
Open `index.html` in Chrome or Edge. The page needs an internet connection to load the
Google Font, Three.js, jsPDF and the Google sign-in script.

Web Serial (Arduino) and Google sign-in only work on a secure page. Serve the folder over
https, for example with `npx serve .` behind https, on any static host, or on `localhost`.

Demo login: `demo@example.com` / `demo123`

## Login and "Remember me"
Tick **Remember me** when you sign in. Your email and password are then kept in this
browser's local storage, so the sign-in form is filled in next time. You also stay signed
in across page reloads until you press **Log out**.
Passwords are stored in plain text on this device. Only use this on a computer you control.
Real accounts need a server with hashed passwords.

## Patient reports (PDF)
Open **Patients**, choose a saved patient, then press **Download report (PDF)**.
The report includes the patient details, the latest readings, the risk score and the
factors behind it, surgery guidance, and the saved readings. jsPDF is loaded from jsDelivr.

## Arduino hardware and live prediction
1. Install the libraries in the Arduino IDE (Library Manager):
   - SparkFun MAX3010x Pulse and Proximity Sensor Library
   - Adafruit MLX90614 Library
   - Adafruit MPU6050 (this also installs Adafruit Unified Sensor)
2. Open `firmware/deliriumwatch_firmware/deliriumwatch_firmware.ino`, select your Arduino
   board and port, and upload it.
3. Open the Serial Monitor at 115200 baud. You should see a line like
   `# sensors pulse=1 temp=1 motion=1`, then one JSON line per second:
   `{"hr":72,"spo2":98,"temp":36.8,"motion":0.12}`.
4. Open the website in **Chrome or Edge** over https, sign in, and go to **Live prediction**.
5. Choose the patient, press **Connect Arduino**, and select the Arduino's port in the
   browser dialog. Live readings and the risk score update every second.

**If you see "Failed to open serial port":** the port is busy or is not a USB port.
- Close the Arduino IDE Serial Monitor / Serial Plotter and any other browser tab using the board.
- Pick the USB port (Arduino, USB-SERIAL CH340, CP210x). Do not pick a Bluetooth COM port.
  The Connect Arduino button only lists USB boards; use **Show all ports** if yours is missing.
- Use a USB data cable (not charge-only), unplug and replug, then try again.
- Install the CH340 or CP210x driver if Windows lists the port as unknown.

Only one program can use the serial port at a time. Close the Arduino Serial Monitor
before you press Connect Arduino.

## Webcam blink rate
Blink rate is measured from the laptop webcam, not by the Arduino.
1. On **Live prediction**, press **Start camera** in the *Webcam blink rate* card and allow camera access.
2. Face the camera in good light. The preview shows green dots on the eyes (red while an eye is closed).
3. After about 15 seconds the blink rate (blinks per minute, last 60 s) appears and is used in the risk score
   for every reading, from the Arduino or the simulator.
4. Press **Stop camera** to turn it off. It also stops when you log out.
Face tracking uses MediaPipe Face Mesh from jsDelivr, so it needs an internet connection and an https or
localhost page. Video is processed in the browser only and is never saved or uploaded.
If the camera is off, the score uses the other readings, and the page says that blink rate is not connected.
If a finger is not on the pulse sensor, heart rate and SpO2 are left out, and the page shows
low confidence instead of a number.

**Calibration:** the SpO2 value in the firmware is a standard estimate and is not calibrated.
Check it against a reference oximeter before any real use.

## Designs (colour themes) and the Animated / Still switch
Press the round **Designs** button at the bottom right of any page (including the sign-in page).
- **Background: Animated / Still** switches every animation off or on, in any design. A still page
  keeps the colours but nothing moves (glow, graph, 3D scenes, counters). The choice is remembered,
  and the default is Still for people whose system asks for reduced motion.
- **18 designs**, remembered in this browser:
  - Light: Navy and white (default), Clinical light, Sky light, Fresh mint, Lavender light, Warm sand, Paper
  - Dark: Ward night, Ocean pulse, Aurora, Sunrise, Rose quartz, Deep forest, Midnight gold, Slate blue,
    Teal night, Graphite focus, OLED black

To add a design, add a `:root[data-ui=NAME]{...}` block at the end of `css/styles.css` (colours are RGB
triplets such as `--sr:92,200,232`, plus `--bgan` for the glow animation) and add a matching row to the
`UIS` list in `js/app.js` (put its key in `LIGHT` if it is a light design). The 3D body on the sign-in page
is recoloured with the `--glf` CSS filter.

## Animated graph background
The Dashboard, Patients and Live prediction pages show an animated graph (ECG trace, wave, risk trend and bars) behind the
content, in the colours of the chosen design. It is drawn by `js/livegraph.js`, follows the chosen design's colours, and holds still when
Background is set to Still.

## Structure
- `app.py`, `requirements.txt`, `render.yaml`  server and Render settings
- `index.html`                         page shell and CDN scripts
- `js/config.js`                       address of the server that saves accounts (API_BASE)
- `js/livegraph.js`                    animated graph background for the signed-in pages
- `css/styles.css`                     all styling
- `js/app.js`                          app logic, risk model stand-in, Arduino connection, PDF report, 3D scenes
- `firmware/deliriumwatch_firmware/`   Arduino sketch that sends the sensor readings

## Notes
- The risk model in `predictRisk()` is a stand-in, not validated. Replace it with your trained
  model, keeping the return shape `{score, level, missing, absent, flags}`.
- Google sign-in: set `GOOGLE_CLIENT_ID` in `js/app.js`.
- The 3D body is procedural Three.js (no GLB). To use a licensed anatomical model, add GLTFLoader
  and load it in `buildBody`.

## Sign-in troubleshooting
- **"No account uses this email yet"**: the email has not been registered on this browser.
  Press **Sign up for free** to create the account first.
- **"The password is not correct"**: the account exists, but the password does not match.
- **"This browser is not saving data"** (red box, bottom right): the browser blocked local storage,
  so accounts and Remember me are lost on reload. Open the project on your own computer in
  Chrome or Edge to keep them.
