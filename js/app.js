const $=id=>document.getElementById(id);
const GOOGLE_CLIENT_ID='PASTE_YOUR_GOOGLE_CLIENT_ID';
const LOGO='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h4l2-5 3 10 3-7 2 2h6"/></svg>';
const UNIT='h30l6-30l8 70l10-50l6 10h65';
const SCAN='M0 150'+UNIT.repeat(4)+'M500 150'+UNIT.repeat(4);
const FIELDS=[['hr','Heart rate','bpm',30,220,'60 to 100 bpm'],['spo2','SpO₂','%',50,100,'95 to 100 %'],['temp','Temperature','°C',33,42,'36.1 to 37.5 °C'],['motion','Movement','0 to 1',0,1,'below 0.4'],['blink','Blink rate','per min',0,60,'8 to 25 per min']];
const SURG={'Hip replacement':'Older adults after joint replacement: keep a regular sleep routine, mobilise early, review pain relief, and check orientation each shift.','Knee replacement':'As for hip replacement: prioritise early walking and pain control, and watch for confusion at night.','Hip fracture repair':'High-risk group: check orientation often, keep glasses and hearing aids in place, and involve family where possible.','Cardiac surgery':'Higher delirium risk: watch oxygen levels closely, review sedating medicines, and keep fluids and electrolytes balanced.','Abdominal surgery':'Check hydration, pain control and bowel recovery, and watch for infection, which can add to confusion.','Other':'Use the standard post-operative observation plan for this ward.'};
const ICO={dash:'<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',users:'<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M16 4a4 4 0 010 8M22 21c0-3-2-5-4-5.6"/>',pulse:'<path d="M2 12h4l3-7 4 14 3-7h6"/>',out:'<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',check:'<path d="M20 6L9 17l-5-5"/>',bolt:'<path d="M13 2L3 14h9l-1 8 10-12h-9z"/>',heart:'<path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 00-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 000-7.8z"/>'};
const ic=(n,s=18)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n]}</svg>`;

const SEED=[['P-001','bed-01',72,'Hip replacement',{hr:108,spo2:93,temp:37.9,motion:.45,blink:27}],['P-002','bed-02',65,'Knee replacement',{hr:88,spo2:96,temp:37.2,motion:.3,blink:18}],['P-003','bed-03',78,'Cardiac surgery',{hr:76,spo2:97,temp:36.8,motion:.08,blink:15}],['P-004','bed-04',54,'Abdominal surgery',{hr:70,spo2:98,temp:36.6,motion:.05,blink:16}]];
const seedDB=()=>({users:[{name:'Dr. Sharma',email:'demo@example.com',pw:'demo123'}],cur:null,pats:SEED.map(([id,bed,age,surgery,v],i)=>({id,name:['Sample patient A','Sample patient B','Sample patient C','Sample patient D'][i],bed,age,surgery,v,hist:[{t:Date.now()-36e5,v}]})),th:70,snd:false});
let STORE_OK=true;
let DB;try{DB=JSON.parse(localStorage.getItem('dwl-v4'))}catch(e){STORE_OK=false}
if(!DB)DB=seedDB();
try{localStorage.setItem('dwl-probe','1');localStorage.removeItem('dwl-probe')}catch(e){STORE_OK=false}
let REM=null;try{REM=JSON.parse(localStorage.getItem('dwl-remember'))}catch(e){}
const saveLocal=()=>{try{localStorage.setItem('dwl-v4',JSON.stringify(DB));STORE_OK=true}catch(e){STORE_OK=false}};
const save=()=>{saveLocal();syncPush()};
// ---- Account + data sync with the server (app.py), so a user gets their data on any device ----
let TOKEN=null,SYNC_T=null,SYNC_AT=0,LOCALONLY=false;
try{TOKEN=localStorage.getItem('dwl-token');SYNC_AT=+localStorage.getItem('dwl-sync-at')||0;LOCALONLY=localStorage.getItem('dwl-local')=='1'}catch(e){}
if(DB.cur&&!TOKEN&&!LOCALONLY)DB.cur=null; // old browser-only session: sign in once through the server
// Talks to app.py. API_BASE (js/config.js) is empty when the site is served by app.py itself,
// or the Render address when index.html is opened from anywhere else.
const apiBase=()=>(typeof API_BASE!='undefined'&&API_BASE)?String(API_BASE).replace(/\/+$/,''):'';
async function api(method,path,body){
  let r;
  const h={'Content-Type':'application/json'};if(TOKEN&&TOKEN!='session')h.Authorization='Bearer '+TOKEN;
  try{r=await fetch(apiBase()+path,{method,credentials:apiBase()?'omit':'same-origin',headers:h,body:body?JSON.stringify(body):undefined})}
  catch(err){const e=new Error('Server not reachable');e.noServer=true;throw e}
  let j=null,bad=false;try{j=await r.json()}catch(e){bad=true}
  if(!r.ok||bad){const e=new Error((j&&j.error)||'Request failed');e.status=r.status;e.noServer=bad;throw e}
  return j;
}
const cloudData=()=>({pats:DB.pats,th:DB.th,snd:DB.snd});
function applyCloud(res,keepLocal){
  if(res.token){TOKEN=res.token;try{localStorage.setItem('dwl-token',TOKEN);localStorage.removeItem('dwl-local')}catch(e){}LOCALONLY=false}
  const em=res.user.email;
  DB.users=DB.users.filter(x=>x.email!=em);DB.users.push({name:res.user.name,email:em,pw:''});
  if(res.data){DB.pats=res.data.pats||[];DB.th=res.data.th==null?70:res.data.th;DB.snd=!!res.data.snd}
  else if(!keepLocal){const d=seedDB();DB.pats=d.pats;DB.th=d.th;DB.snd=d.snd}
  SYNC_AT=res.updated||0;try{localStorage.setItem('dwl-sync-at',String(SYNC_AT))}catch(e){}
}
function syncPush(){if(!TOKEN||!DB.cur)return;clearTimeout(SYNC_T);SYNC_T=setTimeout(()=>syncFlush(),1500)}
async function syncFlush(){
  clearTimeout(SYNC_T);SYNC_T=null;
  if(!TOKEN||!DB.cur)return;
  try{const r=await api('PUT','/api/data',{data:cloudData()});SYNC_AT=r.updated;try{localStorage.setItem('dwl-sync-at',String(SYNC_AT))}catch(e){}}
  catch(e){if(e.status==401)sessionExpired();}
}
function sessionExpired(){TOKEN=null;try{localStorage.removeItem('dwl-token')}catch(e){}stopLive(true);stopCam();DB.cur=null;AM='login';saveLocal();render()}
async function syncPull(){
  if(!TOKEN||!DB.cur||SYNC_T||port||simT)return;
  try{const r=await api('GET','/api/data');
    if(r.data&&r.updated>SYNC_AT){applyCloud(r);saveLocal();if(cur=='dashboard')render()}
    else if(!r.data)syncFlush();
  }catch(e){if(e.status==401)sessionExpired()}
}
function syncNote(t){let n=$('syncnote');if(!n){n=document.createElement('div');n.id='syncnote';n.setAttribute('role','status');n.style.cssText='position:fixed;left:16px;bottom:16px;max-width:420px;z-index:60;padding:12px 16px;border-radius:12px;background:rgba(160,110,20,.95);color:#fff;font-size:13px;line-height:1.45;box-shadow:0 8px 24px rgba(0,0,0,.35)';document.body.appendChild(n);setTimeout(()=>n.remove(),12000)}n.textContent=t}
function localLogin(em){LOCALONLY=true;try{localStorage.setItem('dwl-local','1')}catch(e){}syncNote('The server is not reachable, so this account is saved on this device only. Open the website through its online address to use your account on other devices.')}
const me=()=>DB.users.find(u=>u.email==DB.cur)||{name:DB.cur};
const LIVE={pid:null,last:null,res:null,scores:[],mode:null,src:'Stopped',al:false};
let cur='',SEL=null,pend=null,port=null,rdr=null,simT=null,AM='login',arcPrev='0 999';

// Stand-in prediction. Replace the body with Manoj's trained model, keeping the same return shape.
const REQ=['hr','spo2','temp'];
function predictRisk(v,age){
  const missing=FIELDS.filter(([k])=>REQ.includes(k)&&(v[k]===''||v[k]==null)).map(f=>f[1]);
  const absent=FIELDS.filter(([k])=>!REQ.includes(k)&&(v[k]===''||v[k]==null)).map(f=>f[1]);
  if(missing.length)return{score:null,level:null,missing,absent,flags:[]};
  const f=[];let s=5;
  if(v.hr>100){s+=(v.hr-100)*.8;f.push('Heart rate above 100 bpm')}
  if(v.hr<60){s+=(60-v.hr)*.8;f.push('Heart rate below 60 bpm')}
  if(v.spo2<95){s+=(95-v.spo2)*4;f.push('SpO₂ below 95%')}
  if(v.temp>37.5){s+=(v.temp-37.5)*20;f.push('Temperature above 37.5 °C')}
  if(v.motion!==''&&v.motion!=null){s+=v.motion*25;if(v.motion>.4)f.push('High movement')}
  if(v.blink!==''&&v.blink!=null&&(v.blink<8||v.blink>25)){s+=10;f.push('Blink rate outside 8 to 25 per min')}
  if(age>60){s+=(age-60)*.4;f.push('Age over 60')}
  s=Math.round(Math.min(100,Math.max(0,s)));
  return{score:s,level:s>=70?'high':s>=40?'medium':'low',missing:[],absent,flags:f};
}
const scored=()=>DB.pats.map(p=>({p,r:predictRisk(p.v,p.age)}));
const LV={high:['High risk','t-high'],medium:['Medium risk','t-med'],low:['Low risk','t-low']};
const rtag=r=>r.score==null?'<span class="tag t-x">Low confidence</span>':`<span class="tag ${LV[r.level][1]}">${LV[r.level][0]}, ${r.score}</span>`;
const GC={high:'var(--warn)',medium:'var(--med)',low:'var(--sage)'};
const gaugeBox=(s,l)=>{const C=2*Math.PI*52;return `<div class="gauge"><svg viewBox="0 0 120 120" aria-hidden="true"><g transform="rotate(-90 60 60)"><circle cx="60" cy="60" r="52" fill="none" stroke-width="9" style="stroke:var(--line)"/><circle class="arc" cx="60" cy="60" r="52" fill="none" stroke-width="9" stroke-linecap="round" style="stroke:${GC[l]};stroke-dasharray:${C*s/100} ${C}"/></g></svg><div class="rin"><b class="num">${s}</b><small>risk score</small></div></div>`};
const chart=v=>{const pts=v.map((p,i)=>[i,p]).filter(([,p])=>p!=null);if(pts.length<2)return '<p class="mute small">Need at least two complete readings to draw a trend.</p>';const w=480,h=170,n=Math.max(1,v.length-1),X=i=>14+i*(w-28)/n,Y=p=>h-14-p/100*(h-28);return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Risk trend"><line x1="14" x2="${w-14}" y1="${Y(DB.th)}" y2="${Y(DB.th)}" stroke-width="1" style="stroke:var(--warn);stroke-dasharray:4 5"/><polyline pathLength="1" class="draw" fill="none" stroke-width="2.5" stroke-linejoin="round" style="stroke:var(--acc)" points="${pts.map(([i,p])=>X(i)+','+Y(p)).join(' ')}"/>${pts.map(([i,p])=>`<circle cx="${X(i)}" cy="${Y(p)}" r="3.5" stroke-width="1.5" style="fill:var(--sage);stroke:var(--acc)"/>`).join('')}</svg>`};
const bars=S=>{const H=S.length*38+6;return `<svg class="chart" viewBox="0 0 420 ${H}" role="img" aria-label="Risk score for each patient">${S.map(({p,r},i)=>{const y=i*38+4,w=r.score==null?0:r.score*2.4,col=r.score==null?'var(--line)':GC[r.level];return `<text x="0" y="${y+15}" font-size="12" style="fill:var(--ink)">${p.id}</text><rect x="62" y="${y}" width="${w}" height="20" rx="6" class="bar" style="fill:${col};animation-delay:${i*.07}s"/><text x="${70+w}" y="${y+15}" font-size="12" style="fill:var(--mute)">${r.score==null?'low confidence':r.score}</text>`}).join('')}</svg>`};
const alertHTML=()=>{const h=scored().filter(x=>x.r.score>=DB.th);return h.length?`<div class="alert" role="alert">${ic('bolt',18)}<span>Alert: ${h.map(x=>`${x.p.id} (score ${x.r.score})`).join(', ')}. Above the threshold of ${DB.th}. Check these patients.</span></div>`:''};
const surgText=s=>{const k=Object.keys(SURG).find(k=>s.toLowerCase().includes(k.toLowerCase()));return k?SURG[k]:'No specific guidance is stored for this surgery. Use the standard post-operative observation plan and ask the clinical team for advice.'};
const sugg=(r,s)=>s?`<div class="sugg"><b>${s}</b><p>${surgText(s)}</p>${r&&r.level=='high'?'<p class="warn-t">The score is high. Check this patient and follow your ward’s escalation process.</p>':''}<p class="mute small">General guidance only. Follow ward protocol.</p></div>`:'';
const absentNote=r=>r.absent&&r.absent.length?`<p class="mute small">Not connected: ${r.absent.join(', ')}. The score uses the readings that are connected.</p>`:'';
const resultHTML=(r,s)=>{
  if(!r)return '<h2>Prediction</h2><p class="mute">Enter readings and press Predict risk. A blank reading gives low confidence, not a score.</p>';
  if(r.score==null)return `<h2>Prediction</h2>${rtag(r)}<p style="margin-top:12px">No score yet. Missing: ${r.missing.join(', ')}.</p>${sugg(r,s)}`;
  return `<h2>Prediction</h2><div class="pr">${gaugeBox(r.score,r.level)}<div>${rtag(r)}<p class="mute small" style="margin-top:10px">Stand-in model, not validated. A screening aid, not a diagnosis.</p></div></div><h3>What is raising the score</h3>${r.flags.length?`<ul style="padding-left:18px">${r.flags.map(f=>`<li>${f}</li>`).join('')}</ul>`:'<p class="mute">No readings are outside the usual range.</p>'}${absentNote(r)}${sugg(r,s)}`;
};
const histHTML=p=>`${chart(p.hist.map(h=>predictRisk(h.v,p.age).score))}<table style="margin-top:14px"><tr><th>Saved</th><th>Risk</th><th>Heart rate</th><th>SpO₂</th></tr>${[...p.hist].reverse().slice(0,8).map(h=>`<tr><td class="mute small">${new Date(h.t).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})}</td><td>${rtag(predictRisk(h.v,p.age))}</td><td class="num">${h.v.hr===''?'–':h.v.hr}</td><td class="num">${h.v.spo2===''?'–':h.v.spo2}</td></tr>`).join('')}</table>`;
const msg=(t,ok)=>{const m=$('msg');if(m){m.textContent=t;m.style.color=ok?'var(--acc)':'var(--warn)'}};
const amsg=t=>{const m=$('amsg');if(m){m.textContent=t;m.style.color='var(--warn)'}};
const liveMsg=(t,ok)=>{const m=$('lmsg');if(m){m.textContent=t;m.style.color=ok?'var(--acc)':'var(--warn)'}};

// Alarm: a repeating siren while an alert is active and sound is on
let AC=null,AL=null;
function unlock(){try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();AC.resume()}catch(e){}}
addEventListener('pointerdown',unlock,{once:true});
function alarmOn(on){
  if(on&&!AL&&AC){const o=AC.createOscillator(),g=AC.createGain();o.type='square';o.frequency.value=880;g.gain.value=.12;o.connect(g);g.connect(AC.destination);o.start();let hi=true;const t=setInterval(()=>{o.frequency.value=hi?660:880;hi=!hi},400);AL={o,g,t}}
  if(!on&&AL){clearInterval(AL.t);AL.o.stop();AL.o.disconnect();AL.g.disconnect();AL=null}
}
function alarmSync(){alarmOn(DB.snd&&(LIVE.al||scored().some(x=>x.r.score>=DB.th)))}

// Login, register and Google
async function authSubmit(e){
  e.preventDefault();
  const em=$('em').value.trim().toLowerCase(),pw=$('pw').value;
  const btn=e.target.querySelector('button.btn');if(btn)btn.disabled=true;
  try{
    let res=null,migrated=false;const hadLocal=DB.users.some(x=>x.email==em&&x.pw);
    try{res=await api('POST',AM=='register'?'/api/register':'/api/login',AM=='register'?{name:$('rn').value.trim(),email:em,pw}:{email:em,pw})}
    catch(err){
      if(err.status==404&&AM=='login'){ // account made earlier in this browser only: move it to the server
        const lu=DB.users.find(x=>x.email==em&&x.pw&&x.pw==pw);
        if(lu){try{res=await api('POST','/api/register',{name:lu.name,email:em,pw});migrated=true}catch(e2){}}
      }
      if(!res&&err.status&&!err.noServer)return amsg(err.message);
    }
    if(res){
      applyCloud(res,(AM=='register'&&hadLocal)||migrated); // keep this browser's patients when an old local account is moved to the server
      try{if($('rm')&&$('rm').checked)localStorage.setItem('dwl-remember',JSON.stringify({email:em,pw}));else localStorage.removeItem('dwl-remember')}catch(err){}
      DB.cur=em;saveLocal();if(!res.data)syncFlush();go('dashboard');return;
    }
    // Server not reachable: fall back to the old browser-only accounts
    if(AM=='register'){
      if(DB.users.some(u=>u.email==em))return amsg('An account with this email already exists. Press Sign in to log in.');
      DB.users.push({name:$('rn').value.trim()||em,email:em,pw});
    }else{
      const u=DB.users.find(x=>x.email==em);
      if(!u)return amsg('No account uses this email yet. Press Sign up for free to create one.');
      if(u.pw!=pw)return amsg('The password is not correct. Check it and try again.');
    }
    try{if($('rm')&&$('rm').checked)localStorage.setItem('dwl-remember',JSON.stringify({email:em,pw}));else localStorage.removeItem('dwl-remember')}catch(err){}
    localLogin(em);DB.cur=em;save();go('dashboard');
  }finally{if(btn)btn.disabled=false}
}
function googleSignIn(){
  const g=$('gmsg');
  if(!window.google||GOOGLE_CLIENT_ID.startsWith('PASTE')){g.textContent='Google sign-in is not connected in this preview. Add your Google client ID and host the page on your own website to enable it.';g.style.color='var(--mute)';return}
  google.accounts.id.initialize({client_id:GOOGLE_CLIENT_ID,callback:async res=>{
    let r=null;
    try{r=await api('POST','/api/google',{credential:res.credential})}catch(err){if(err.status&&!err.noServer){g.textContent=err.message;g.style.color='var(--warn)';return}}
    if(r){applyCloud(r);DB.cur=r.user.email;saveLocal();if(!r.data)syncFlush();go('dashboard');return}
    const u=JSON.parse(atob(res.credential.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    if(!DB.users.some(x=>x.email==u.email))DB.users.push({name:u.name||u.email,email:u.email,pw:'google'});
    localLogin(u.email);DB.cur=u.email;save();go('dashboard');
  }});
  google.accounts.id.prompt();
}
function logout(){stopLive(true);stopCam();if(TOKEN){syncFlush().finally(()=>api('POST','/api/logout').catch(()=>{}))}TOKEN=null;try{localStorage.removeItem('dwl-token');localStorage.removeItem('dwl-local')}catch(e){}LOCALONLY=false;DB.cur=null;AM='login';save();render()}

// Pages
const authPageOld=()=>`<section class="auth"><div class="left"><div class="lbg" aria-hidden="true"><svg class="scan" viewBox="0 0 1000 300" preserveAspectRatio="none"><path d="${SCAN}"/></svg></div>
<div class="brand"><span class="mark">${LOGO}</span>DeliriumWatch Lite</div>
<h2>Smarter monitoring.<br>Healthier tomorrows.</h2><span class="lbadge"><i></i>Live monitoring</span>
<p class="lp">Early warning of postoperative delirium from low-cost sensors and a laptop webcam. A screening aid, not a diagnosis.</p>
<svg class="ecg" viewBox="0 0 300 70" aria-hidden="true"><path pathLength="1" d="M0 35h70l10-22 14 44 12-36 8 14h40l10-8 10 8h126"/></svg></div>
<div class="right"><h2 style="font-size:22px">${AM=='login'?'Welcome back':'Create your account'}</h2><p class="mute" style="margin:6px 0 22px">${AM=='login'?'Log in to continue to your dashboard.':'Register to start monitoring your patients.'}</p>
<div class="seg"><button class="${AM=='login'?'on':''}" onclick="AM='login';render()">Log in</button><button class="${AM=='register'?'on':''}" onclick="AM='register';render()">Register</button></div>
<form onsubmit="authSubmit(event)">${AM=='register'?'<label>Full name<input id="rn" required placeholder="Enter your name"></label>':''}<label>Email address<input id="em" type="email" required placeholder="Enter your email"></label><label>Password<input id="pw" type="password" required minlength="6" placeholder="At least 6 characters"></label><p id="amsg" class="msg" role="status"></p><button class="btn w">${AM=='login'?'Log in':'Create account'}</button></form>
<p class="or">or</p><button class="btn ol w" onclick="googleSignIn()"><b>G</b>&nbsp;Continue with Google</button><p id="gmsg" class="msg"></p>${AM=='login'?'<p class="mute small" style="margin-top:14px">Demo account: demo@example.com, password demo123</p>':''}</div></section>`;

const dashPage=()=>{const S=scored().sort((a,b)=>(b.r.score??-1)-(a.r.score??-1));const c=k=>S.filter(x=>x.r.level==k).length;
return `<div class="phead"><div><h1>Dashboard</h1><p class="mute">Risk for every patient, from their latest saved readings.</p></div><div class="row"><label class="inl">Alert at <select onchange="DB.th=+this.value;save();render()">${[50,70,85].map(x=>`<option${x==DB.th?' selected':''}>${x}</option>`).join('')}</select></label><label class="inl"><input type="checkbox"${DB.snd?' checked':''} onchange="DB.snd=this.checked;save();unlock();alarmSync()"> Alarm sound</label></div></div>
${alertHTML()}
<div class="grid stats">${[['Patients',S.length,'users'],['High risk',c('high'),'bolt'],['Medium risk',c('medium'),'heart'],['Low risk',c('low'),'check']].map(([t,n,i],k)=>`<div class="card stat" style="animation-delay:${k*.06}s"><span class="ico">${ic(i,18)}</span><div><div class="mute small">${t}</div><div class="n num" data-n="${n}">${n}</div></div></div>`).join('')}</div>
<div class="dash"><div class="card"><div class="row between"><h2>Risk by patient</h2><span class="mute small">Score out of 100</span></div>${S.length?bars(S):'<p class="mute">No patients yet.</p>'}</div>
<div class="card"><div class="row between"><h2>Patients</h2><button class="btn sm" onclick="pick('')">Add patient</button></div><table>${S.map(({p,r})=>`<tr onclick="pick('${p.id}')"><td><b>${p.name||p.id}</b><div class="mute small">${p.id}${p.surgery?' · '+p.surgery:''}</div></td><td style="text-align:right">${rtag(r)}</td></tr>`).join('')}</table></div></div>`};

const patPage=()=>`<div class="phead"><div><h1>Patients</h1><p class="mute">Add a patient or edit an existing one. Saving records a reading in their history.</p></div></div>
<div class="card"><label class="inl">Patient <select id="psel" onchange="pick(this.value)"><option value="">New patient</option>${DB.pats.map(q=>`<option value="${q.id}"${q.id==SEL?' selected':''}>${q.name||q.id} (${q.id}, ${q.bed||'no bed'})</option>`).join('')}</select></label></div>
<div class="two"><div class="card"><div class="row between"><h2 id="ftitle">New patient</h2><button class="btn ol sm" onclick="sample()">Load sample readings</button></div>
<div class="fg"><label>Patient name<input id="fname" placeholder="Optional"></label><label>Patient ID<input id="fid"></label><label>Bed<input id="fbed"></label><label>Age<input id="fage" type="number" min="0" max="120"></label><label>Type of surgery<input id="fsurg" list="surgs" placeholder="Choose or type a surgery"><datalist id="surgs">${Object.keys(SURG).map(s=>`<option value="${s}">`).join('')}</datalist></label></div>
<h3>Readings</h3><div class="fg">${FIELDS.map(([k,n,u,lo,hi])=>`<label>${n} (${u})<input id="f${k}" type="number" step="${k=='motion'?'0.01':'0.1'}" min="${lo}" max="${hi}"></label>`).join('')}</div>
<p id="msg" role="status" class="msg"></p>
<div class="row"><button class="btn" onclick="predictForm()">Predict risk</button><button class="btn ol" onclick="savePat()">Save patient</button><button class="btn ol" id="rep" onclick="reportPDF()">Download report (PDF)</button><button class="btn red sm" id="del" onclick="delPat()" style="margin-left:auto">Delete patient</button></div></div>
<div class="card" id="res"></div></div>
<div class="card" style="margin-top:16px"><h2>History</h2><div id="hist"></div></div>`;

function fillForm(){const p=DB.pats.find(x=>x.id==SEL);
  $('ftitle').textContent=p?'Edit '+(p.name||p.id):'New patient';
  $('fname').value=p?p.name||'':'';$('fid').value=p?p.id:'';$('fbed').value=p?p.bed:'';$('fage').value=p?p.age:'';$('fsurg').value=p?p.surgery||'':'';
  FIELDS.forEach(([k])=>$('f'+k).value=p?p.v[k]:'');
  $('del').style.display=p?'':'none';$('rep').style.display=p?'':'none';$('del').textContent=pend&&pend==SEL?'Confirm delete':'Delete patient';
  $('res').innerHTML=resultHTML(p?predictRisk(p.v,p.age):null,p?p.surgery:null);
  $('hist').innerHTML=p?histHTML(p):'<p class="mute">Save a patient to start their history.</p>';
}
function readForm(){
  const g=i=>$(i).value.trim(),v={};let err='';
  FIELDS.forEach(([k,n,u,lo,hi])=>{const x=g('f'+k);v[k]=x===''?'':+x;if(x!==''&&(v[k]<lo||v[k]>hi)&&!err)err=`${n} must be between ${lo} and ${hi}.`});
  if(g('fage')!==''&&(+g('fage')<0||+g('fage')>120))err='Age must be between 0 and 120.';
  return{name:g('fname'),id:g('fid'),bed:g('fbed'),age:g('fage')===''?'':+g('fage'),surgery:g('fsurg'),v,err};
}
function predictForm(){const p=readForm();if(p.err)return msg(p.err);msg('');$('res').innerHTML=resultHTML(predictRisk(p.v,+p.age||0),p.surgery)}
function savePat(){
  const p=readForm();
  if(p.err)return msg(p.err);
  if(!p.id)return msg('Enter a patient ID.');
  if(p.age==='')return msg('Enter the patient’s age.');
  if(DB.pats.some(x=>x.id==p.id&&x.id!=SEL))return msg('That patient ID is already in use.');
  const old=DB.pats.find(x=>x.id==SEL);
  const rec={id:p.id,name:p.name,bed:p.bed,age:p.age,surgery:p.surgery,v:p.v,hist:[...(old?old.hist:[]),{t:Date.now(),v:p.v}].slice(-60)};
  DB.pats=old?DB.pats.map(x=>x===old?rec:x):[...DB.pats,rec];
  SEL=rec.id;save();render();
  msg('Saved '+rec.id+'. The reading was added to its history.',1);
}
function delPat(){
  if(!SEL)return;
  if(pend!=SEL){pend=SEL;fillForm();return}
  DB.pats=DB.pats.filter(x=>x.id!=SEL);SEL=null;pend=null;save();go('dashboard');
}
function sample(){
  const r=(a,b,d=0)=>(a+Math.random()*(b-a)).toFixed(d);
  $('fhr').value=r(60,115);$('fspo2').value=r(90,99);$('ftemp').value=r(36,38.5,1);$('fmotion').value=r(0,.6,2);$('fblink').value=r(8,30);
  msg('Sample readings loaded. Press Predict risk.',1);
}
function reportPDF(){
  const p=DB.pats.find(x=>x.id==SEL);
  if(!p)return msg('Choose a saved patient first.');
  if(!window.jspdf)return msg('The PDF library did not load. Check the internet connection and reload the page.');
  const d=new window.jspdf.jsPDF({unit:'mm',format:'a4'});
  const r=predictRisk(p.v,p.age),LVN={high:'High risk',medium:'Medium risk',low:'Low risk'};
  let y=20;
  const put=(t,s=11,b=false)=>{d.setFont('helvetica',b?'bold':'normal');d.setFontSize(s);
    for(const ln of d.splitTextToSize(String(t),170)){if(y>278){d.addPage();y=20}d.text(ln,20,y);y+=s*.42+1.8}};
  const gap=()=>{y+=3};
  put('DeliriumWatch Lite: patient report',17,true);
  put('Screening aid, not a diagnosis. The risk model is a stand-in and is not validated.',9);
  gap();
  put((p.name?p.name+'  |  ':'')+'Patient ID: '+p.id,13,true);
  put('Bed: '+(p.bed||'-')+'   Age: '+p.age+'   Surgery: '+(p.surgery||'-'));
  gap();put('Risk',13,true);
  put(r.score==null?'No score yet. Missing readings: '+r.missing.join(', ')+'.':'Risk score: '+r.score+' out of 100 ('+LVN[r.level]+').',12,true);
  if(r.absent&&r.absent.length)put('Not connected: '+r.absent.join(', ')+'. The score uses the connected readings.',10);
  if(r.flags.length)put('Raising the score: '+r.flags.join('; ')+'.',10);
  gap();put('Latest readings',13,true);
  FIELDS.forEach(([k,n,u,lo,hi,nr])=>put(n+': '+(p.v[k]===''||p.v[k]==null?'not recorded':p.v[k]+' '+u)+'   (normal '+nr+')',10));
  gap();put('Surgery guidance',13,true);
  put(p.surgery?p.surgery+': '+surgText(p.surgery):'No surgery recorded.',10);
  gap();put('Saved readings, newest first',13,true);
  const hs=[...p.hist].reverse().slice(0,20);
  if(!hs.length)put('No saved readings yet.',10);
  hs.forEach(h=>{const rr=predictRisk(h.v,p.age);put(new Date(h.t).toLocaleString()+'   risk '+(rr.score==null?'low confidence':rr.score)+'   HR '+(h.v.hr===''?'-':h.v.hr)+'   SpO2 '+(h.v.spo2===''?'-':h.v.spo2)+'   Temp '+(h.v.temp===''?'-':h.v.temp),9)});
  gap();put('Report created '+new Date().toLocaleString()+'.',8);
  d.save(p.id+'-report.pdf');
}
function pick(id){SEL=id||null;pend=null;go('patients')}

// Live prediction: Arduino over USB (Web Serial) or simulator
const cl=(x,a,b)=>Math.min(b,Math.max(a,x));
const num=x=>x==null||x===''||isNaN(+x)?'':+x;
function onReading(r){
  const p=DB.pats.find(x=>x.id==LIVE.pid);if(!p)throw new Error('no patient is selected');
  const v={};FIELDS.forEach(([k])=>v[k]=num(r[k]));
  if(LIVE.mode=='hw'){                      // heart rate / SpO2 drop out for a second now and then: hold the last good value for 10 s
    const now=Date.now();LIVE.hold=LIVE.hold||{};
    ['hr','spo2'].forEach(k=>{if(v[k]!==''&&v[k]!=null)LIVE.hold[k]={x:v[k],t:now};else if(LIVE.hold[k]&&now-LIVE.hold[k].t<=10000)v[k]=LIVE.hold[k].x});
  }
  const cb=camBlink();if(cb!=null)v.blink=cb;   // webcam blink rate replaces any other blink value
  LIVE.dev={finger:r.finger,ir:r.ir};
  LIVE.last=v;LIVE.res=predictRisk(v,p.age);
  LIVE.scores=[...LIVE.scores,LIVE.res.score].slice(-60);
  LIVE.al=LIVE.res.score!=null&&LIVE.res.score>=DB.th;
  alarmSync();paintLive();
}
function fingerHint(r){
  if(LIVE.mode!='hw'||!r||!r.missing.some(m=>m=='Heart rate'||m=='SpO₂'))return '';
  const d=LIVE.dev||{};
  const ir=d.ir!=null&&d.ir!==''?' Pulse sensor IR signal: '+d.ir+(d.finger===0?' (too low, so the board treats it as no finger).':'.'):'';
  return '<p class="mute small">The Arduino is connected and sending, but the pulse sensor has no stable reading yet. Rest a fingertip gently (not pressing hard) on the MAX30102 and hold still for about 5 seconds.'+ir+'</p>';
}
function paintLive(){
  const el=$('live');if(!el)return;const r=LIVE.res,v=LIVE.last;
  el.innerHTML=`<div class="card"><div class="row between"><div class="row"><span class="dot${LIVE.mode?' on':''}"></span><b>${LIVE.src}</b></div><span class="mute small">${LIVE.pid||''}</span></div>
  <div class="pr" style="margin-top:16px">${r?(r.score==null?`${rtag(r)}<p class="mute">Missing: ${r.missing.join(', ')}</p>${fingerHint(r)}`:`${gaugeBox(r.score,r.level)}<div>${rtag(r)}<p class="mute small" style="margin-top:10px">Live stand-in score, not validated.</p>${absentNote(r)}</div>`):'<p class="mute">Waiting for the first reading.</p>'}</div>
  <div class="fg" style="margin-top:16px">${FIELDS.map(([k,n,u])=>`<div class="vit"><span>${n}</span><b class="num">${v&&v[k]!==''&&v[k]!=null?v[k]:'–'} <small>${u}</small></b></div>`).join('')}</div>
  <h3>Live risk, last 60 readings</h3>${chart(LIVE.scores)}</div>`;
  animateArcs();
}
let serialReader=null,serialDone=null;
const USB_IDS=[0x2341,0x2A03,0x1A86,0x0403,0x10C4,0x239A,0x1B4F,0x303A,0x067B].map(usbVendorId=>({usbVendorId}));
function serialHelp(e){
  const m=(e&&e.message)||String(e),n=e&&e.name;
  if(n=='InvalidStateError')return 'That port is already open in this page. Press Stop, then Connect Arduino again.';
  return 'Could not open the Arduino ('+m+'). Check: 1) close the Arduino IDE Serial Monitor / Serial Plotter and any other tab using the board, 2) pick the USB port (COM port named Arduino, USB-SERIAL CH340, or CP210x), NOT a Bluetooth port, 3) unplug and replug the USB cable (use a data cable, not charge-only), 4) install the CH340 or CP210x driver if the port is listed as unknown.';
}
const hexOf=u=>Array.from(u).map(x=>x.toString(16).padStart(2,'0')).join(' ');
async function probe(dev,baud,ms){
  await dev.open({baudRate:baud,dataBits:8,stopBits:1,parity:'none',flowControl:'none',bufferSize:8192});
  const rd=dev.readable.getReader(),chunks=[];let total=0;
  const timer=setTimeout(()=>{rd.cancel().catch(()=>{})},ms);
  try{while(true){const {value,done}=await rd.read();if(done)break;chunks.push(value);total+=value.length;if(total>3000)break}}catch(e){}
  clearTimeout(timer);
  try{await rd.cancel()}catch(e){}
  try{rd.releaseLock()}catch(e){}
  try{await dev.close()}catch(e){}
  const all=new Uint8Array(total);let o=0;chunks.forEach(c=>{all.set(c,o);o+=c.length});
  let pr=0,nl=false;all.forEach(x=>{if((x>=32&&x<127)||x==9||x==10||x==13)pr++;if(x==10||x==13)nl=true});
  const ratio=total?pr/total:0;
  return {baud,total,ratio,nl,head:all.slice(0,40),good:total>=10&&nl&&ratio>=.85};
}
async function connectHW(anyPort){
  if(!('serial' in navigator))return liveMsg('Hardware needs Chrome or Edge on a secure https page (or localhost). Use the simulator to test.');
  if(!LIVE.pid)return liveMsg('Choose a patient first.');
  await stopLive(true);
  let dev;
  try{dev=await navigator.serial.requestPort(anyPort===true?{}:{filters:USB_IDS})}
  catch(e){return liveMsg(anyPort===true?'No port was selected.':'No USB Arduino was selected. If your board is not listed, press "Show all ports".')}
  const sel=$('baud'),want=sel?sel.value:'auto';
  const bauds=want=='auto'?[115200,9600,57600,38400,19200,230400,460800,921600,4800,74880,250000,500000,1000000]:[+want];
  let use=null,best=null;
  for(let k=0;k<bauds.length;k++){
    liveMsg('Checking the data speed: '+bauds[k]+' baud ('+(k+1)+' of '+bauds.length+')…',1);
    let info;
    try{info=await probe(dev,bauds[k],k==0?4000:3000)}
    catch(e){if(k==0)return liveMsg(serialHelp(e));continue}
    if(info.good){use=bauds[k];break}
    if(!best||info.total>best.total)best=info;
  }
  if(!use){
    if(best){rawShow('first bytes at '+best.baud+' baud (hex): '+hexOf(best.head));const rb=$('rawbox');if(rb)rb.open=true}
    use=bauds[0];                                   // do not stop here: connect anyway and show exactly what the board sends
    liveMsg('No readable text was found while checking speeds'+(best&&best.total?' (the board sent '+best.total+' bytes, first bytes: '+hexOf(best.head.slice(0,8))+')':'')+'. Connecting at '+use+' baud anyway and listening…',1);
  }
  let err=null;
  for(let t=0;t<3;t++){
    try{await dev.open({baudRate:use,dataBits:8,stopBits:1,parity:'none',flowControl:'none',bufferSize:4096});err=null;break}
    catch(e){err=e;if(e&&e.name=='InvalidStateError'){try{await dev.close();continue}catch(_){}}await new Promise(r=>setTimeout(r,600))}
  }
  if(err)return liveMsg(serialHelp(err));
  port=dev;
  port.addEventListener('disconnect',()=>{if(LIVE.mode=='hw'){liveMsg('The USB cable was unplugged. Plug it in and press Connect Arduino.');stopLive(true).then(paintLive)}});
  const dec=new TextDecoderStream();
  serialDone=port.readable.pipeTo(dec.writable).catch(()=>{});
  serialReader=dec.readable.getReader();
  LIVE.mode='hw';LIVE.src='Live from Arduino (USB, '+use+' baud)';LIVE.scores=[];LIVE.last=null;LIVE.res=null;LIVE.hold={};LIVE.dev=null;
  liveMsg('Connected over USB at '+use+' baud. Waiting for readings…',1);
  paintLive();
  readHW();
}
const RAWL=[];
function rawShow(line){
  RAWL.push(line.replace(/[^\x20-\x7E]/g,c=>'\\x'+c.charCodeAt(0).toString(16).padStart(2,'0')));
  while(RAWL.length>8)RAWL.shift();
  const el=$('raw');if(el)el.textContent=RAWL.join('\n');
}
// Accepts the firmware's JSON, "HR: 72, SpO2: 98, Temp: 36.8" style text, or plain numbers "72,98,36.8,0.12"
const KEYMAP=[['hr',/^(hr|bpm|heart|heartrate|heart_rate|pulse|hrate)/],['spo2',/^(spo2|sp02|spo|o2|oxygen|sat)/],['temp',/^(temp|temperature|t|tmp|bodytemp)/],['motion',/^(motion|move|movement|accel|activity|mov)/],['blink',/^(blink|eye)/],['finger',/^finger$/],['ir',/^ir$/]];
function keyOf(k){const w=k.toLowerCase().split(/\s+/).map(x=>x.replace(/[^a-z0-9_]/g,'')).filter(Boolean);for(const c of [w[w.length-1]||'',w.join('')]){const m=KEYMAP.find(([,re])=>re.test(c));if(m)return m[0]}return null}
function parseLine(line){
  const i=line.indexOf('{'),j=line.lastIndexOf('}');
  if(i>=0&&j>i){
    const t=line.slice(i,j+1).replace(/:\s*-?(nan|inf|ovf)\b/gi,':null');
    try{const o=JSON.parse(t),r={};for(const k in o){const m=keyOf(k);if(m)r[m]=o[k]}return r}catch(e){}
  }
  const r={},re=/([A-Za-z][A-Za-z0-9_ ]*?)\s*[:=]\s*(-?\d+(?:\.\d+)?)/g;let m,n=0;
  while((m=re.exec(line))){const k=keyOf(m[1]);if(k){r[k]=+m[2];n++}}
  if(n)return r;
  const nums=line.split(/[\s,;|\t]+/).filter(x=>x!=='');
  if(nums.length>=2&&nums.length<=5&&nums.every(x=>x!==''&&!isNaN(+x))){['hr','spo2','temp','motion','blink'].slice(0,nums.length).forEach((k,q)=>r[k]=+nums[q]);return r}
  throw new Error('the line is not JSON, "name: value" text or plain numbers');
}
async function readHW(){
  let buf='';
  const t0=Date.now();LIVE.bytes=0;LIVE.zeros=0;LIVE.raw='';LIVE.err='';LIVE.n=0;RAWL.length=0;
  const watch=setInterval(()=>{
    if(LIVE.mode!='hw'){clearInterval(watch);return}
    const sec=Math.round((Date.now()-t0)/1000);
    if(sec<4||LIVE.n>0)return;
    if(LIVE.bytes>0&&LIVE.zeros>=LIVE.bytes*.9)liveMsg('The port only delivers empty bytes (0x00). This means the Arduino\u2019s TX line is held low or this is the wrong port. Unplug anything wired to the board\u2019s TX/RX pins (pins 0 and 1, or a Bluetooth/GSM module), make sure the board is not in reset, try the other COM port, then upload the firmware again.');
    else if(LIVE.bytes==0)liveMsg('Connected, but NO data has arrived after '+sec+' s. The board is not sending. Check that the firmware is uploaded, the baud rate is 115200, then press Connect Arduino again.');
    else liveMsg('Receiving data ('+LIVE.bytes+' bytes) but no valid reading yet. '+(LIVE.err?'Problem: '+LIVE.err+'. ':'')+'Last line from the board: '+(LIVE.raw||'(no complete line yet, the board may not be ending lines with a newline)'));
  },1000);
  try{
    while(LIVE.mode=='hw'&&serialReader){
      const {value,done}=await serialReader.read();
      if(done)break;
      LIVE.bytes+=value.length;
      if(/^\u0000+$/.test(value))LIVE.zeros=(LIVE.zeros||0)+value.length;
      buf+=value.replace(/\u0000/g,'');let i;
      while((i=buf.search(/[\r\n]/))>=0){
        const line=buf.slice(0,i).trim();buf=buf.slice(i+1);
        if(!line)continue;
        LIVE.raw=line.slice(0,120);rawShow(line);
        if(line[0]=='#'){liveMsg('Board says: '+line,1);continue}
        let r;
        try{r=parseLine(line)}catch(e){LIVE.err='could not read the line as JSON ('+e.message+')';continue}
        try{onReading(r);LIVE.n++;LIVE.err='';liveMsg('Receiving readings from the Arduino.',1)}
        catch(e){LIVE.err='the page failed to use the reading ('+e.message+')'}
      }
      if(buf.length>2000){rawShow('(over 2000 characters with no line break) start: '+buf.slice(0,100));buf=''}
    }
  }catch(e){liveMsg('Connection lost: '+e.message)}
  clearInterval(watch);
  if(LIVE.mode=='hw'){liveMsg('The Arduino disconnected. Press Connect Arduino to reconnect.');await stopLive(true);paintLive()}
}
function startSim(){
  const p=DB.pats.find(x=>x.id==LIVE.pid);if(!p)return liveMsg('Choose a patient first.');
  stopLive(true);
  const b={hr:75,spo2:97,temp:36.8,motion:.1,blink:15},v={};
  FIELDS.forEach(([k])=>v[k]=p.v[k]===''?b[k]:p.v[k]);
  LIVE.mode='sim';LIVE.src='Simulated readings';LIVE.scores=[];
  const j=a=>(Math.random()-.5)*a;
  const tickSim=()=>{v.hr=Math.round(cl(v.hr+j(4),50,130));v.spo2=Math.round(cl(v.spo2+j(1),88,100));v.temp=+cl(v.temp+j(.2),35.5,39).toFixed(1);v.motion=+cl(v.motion+j(.2),0,1).toFixed(2);v.blink=Math.round(cl(v.blink+j(3),6,32));onReading({...v})};
  tickSim();simT=setInterval(tickSim,1000);
  paintLive();liveMsg('',1);
}
async function stopLive(silent){
  LIVE.mode=null;LIVE.src='Stopped';LIVE.al=false;alarmSync();clearInterval(simT);simT=null;
  if(serialReader){try{await serialReader.cancel()}catch(e){}serialReader=null}
  if(serialDone){try{await serialDone}catch(e){}serialDone=null}
  if(port){try{await port.close()}catch(e){}port=null}
  if(!silent)paintLive();
}
function saveLive(){
  const p=DB.pats.find(x=>x.id==LIVE.pid);if(!p||!LIVE.last)return liveMsg('Start a reading first.');
  p.hist=[...p.hist,{t:Date.now(),v:{...LIVE.last}}].slice(-60);save();
  liveMsg('Reading saved to '+p.id+' history.',1);
}
function setLivePid(id){stopLive(true);LIVE.pid=id;LIVE.last=null;LIVE.res=null;LIVE.scores=[];LIVE.al=false;paintLive()}
const livePage=()=>`<div class="phead"><div><h1>Live prediction</h1><p class="mute">Readings come from the Arduino over USB, or from the simulator when no hardware is connected. Blink rate comes from the webcam. Each reading is scored as it arrives.</p></div></div>
<div class="card"><div class="row"><label class="inl" style="flex:1">Patient <select style="flex:1" onchange="setLivePid(this.value)">${DB.pats.map(q=>`<option value="${q.id}"${q.id==LIVE.pid?' selected':''}>${q.name||q.id} (${q.id}, ${q.bed||'no bed'})</option>`).join('')}</select></label></div>
<div class="row" style="margin-top:14px"><button class="btn sm" onclick="connectHW()">Connect Arduino</button><button class="btn ol sm" onclick="connectHW(true)">Show all ports</button><label class="inl mute small">Speed <select id="baud"><option value="auto">Auto-detect</option><option>115200</option><option>9600</option><option>57600</option><option>38400</option><option>19200</option><option>230400</option><option>460800</option><option>921600</option><option>4800</option><option>74880</option><option>250000</option><option>500000</option><option>1000000</option></select></label><button class="btn ol sm" onclick="startSim()">Start simulator</button><button class="btn ol sm" onclick="stopLive()">Stop</button><button class="btn sm" onclick="saveLive()">Save reading</button></div><p id="lmsg" class="msg"></p><details id="rawbox" style="margin-top:10px"><summary class="mute small">Raw data from the Arduino (for troubleshooting)</summary><pre id="raw" class="small" style="white-space:pre-wrap;word-break:break-all;max-height:160px;overflow:auto;margin:8px 0 0"></pre></details></div>
${camCard()}
<div id="live" style="margin-top:16px"></div>`;


// Webcam blink detection: MediaPipe Face Mesh runs in the browser. No video is recorded or sent anywhere.
const CAM={on:false,stream:null,video:null,fm:null,busy:false,raf:0,tick:0,blinks:[],t0:0,lost:0,closeAt:0,ear:null,base:.3,face:false,pts:null,msg:''};
const EYE_R=[33,160,158,133,153,144],EYE_L=[362,385,387,263,373,380];
const eyeEAR=p=>{const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);return(d(p[1],p[5])+d(p[2],p[4]))/(2*d(p[0],p[3]))};
function camBlink(){                       // blinks per minute over the last 60 s, or null until 15 s of face tracking
  if(!CAM.on||!CAM.t0)return null;
  const now=Date.now(),el=Math.min(60,(now-CAM.t0)/1000);if(el<15)return null;
  CAM.blinks=CAM.blinks.filter(t=>now-t<=60000);
  return Math.round(CAM.blinks.length/el*60);
}
function camResults(res){
  const L=res.multiFaceLandmarks&&res.multiFaceLandmarks[0],now=Date.now();
  if(!L){                                  // no face in view
    CAM.face=false;CAM.pts=null;CAM.ear=null;CAM.closeAt=0;
    if(!CAM.lost)CAM.lost=now;
    if(now-CAM.lost>3000){CAM.t0=0;CAM.blinks=[]}
    return;
  }
  CAM.face=true;CAM.lost=0;if(!CAM.t0)CAM.t0=now;
  const w=CAM.video.videoWidth,h=CAM.video.videoHeight,sc=ix=>ix.map(i=>({x:L[i].x*w,y:L[i].y*h}));
  const ear=(eyeEAR(sc(EYE_R))+eyeEAR(sc(EYE_L)))/2;
  CAM.ear=ear;CAM.pts=[...EYE_R,...EYE_L].map(i=>L[i]);
  if(ear>CAM.base*.8)CAM.base=CAM.base*.95+ear*.05;      // learns this person's open-eye ratio
  const closed=ear<CAM.base*.75;
  if(closed&&!CAM.closeAt)CAM.closeAt=now;
  else if(!closed&&CAM.closeAt){                         // eye reopened: a 40 to 600 ms closure is a blink
    const d=now-CAM.closeAt;CAM.closeAt=0;
    if(d>=40&&d<=600){CAM.blinks.push(now);const c=$('camprev');if(c){c.classList.remove('bl');void c.offsetWidth;c.classList.add('bl')}}
  }
}
async function camLoop(){
  if(!CAM.on)return;
  const v=CAM.video;
  if(v.readyState>=2&&!CAM.busy){
    CAM.busy=true;
    try{await CAM.fm.send({image:v})}catch(e){}
    CAM.busy=false;
  }
  const c=$('camprev');
  if(c&&v.videoWidth){
    const x=c.getContext('2d');x.save();x.translate(c.width,0);x.scale(-1,1);x.drawImage(v,0,0,c.width,c.height);x.restore();
    if(CAM.pts){x.fillStyle=CAM.closeAt?(getComputedStyle(document.documentElement).getPropertyValue('--warn').trim()||'#F28C72'):(getComputedStyle(document.documentElement).getPropertyValue('--sage').trim()||'#A9B887');CAM.pts.forEach(q=>{x.beginPath();x.arc((1-q.x)*c.width,q.y*c.height,2.2,0,6.283);x.fill()})}
  }
  CAM.raf=requestAnimationFrame(camLoop);
}
const camErr=e=>e&&e.name=='NotAllowedError'?'Camera permission was denied. Allow the camera in the browser address bar, then try again.':e&&e.name=='NotFoundError'?'No camera was found on this computer.':e&&e.name=='NotReadableError'?'The camera is in use by another app. Close it and try again.':'Could not start the camera: '+(e&&e.message||e);
async function startCam(){
  if(CAM.on)return;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){CAM.msg='Camera access needs a secure page (https or localhost).';return camPaint()}
  if(typeof FaceMesh==='undefined'){CAM.msg='The face tracking library did not load. Check the internet connection and reload.';return camPaint()}
  CAM.msg='Starting the camera…';camPaint();
  try{
    CAM.stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user'},audio:false});
    const v=document.createElement('video');v.muted=true;v.playsInline=true;v.srcObject=CAM.stream;await v.play();CAM.video=v;
    CAM.msg='Loading the face model…';camPaint();
    CAM.fm=new FaceMesh({locateFile:f=>'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/'+f});
    CAM.fm.setOptions({maxNumFaces:1,refineLandmarks:true,minDetectionConfidence:.5,minTrackingConfidence:.5});
    CAM.fm.onResults(camResults);await CAM.fm.initialize();
  }catch(e){CAM.msg=camErr(e);stopCam(true);return camPaint()}
  CAM.on=true;CAM.msg='';CAM.blinks=[];CAM.t0=0;CAM.lost=0;CAM.base=.3;
  CAM.tick=setInterval(camPaint,500);camLoop();camPaint();
}
function stopCam(keepMsg){
  CAM.on=false;cancelAnimationFrame(CAM.raf);clearInterval(CAM.tick);
  if(CAM.stream){CAM.stream.getTracks().forEach(t=>t.stop());CAM.stream=null}
  if(CAM.fm){try{CAM.fm.close()}catch(e){}CAM.fm=null}
  CAM.video=null;CAM.pts=null;CAM.face=false;CAM.ear=null;CAM.blinks=[];CAM.t0=0;CAM.closeAt=0;
  if(!keepMsg)CAM.msg='';
  camPaint();
}
function camPaint(){
  const s=$('camstat'),b=$('cambtn');if(!s)return;
  const r=camBlink();
  b.textContent=CAM.on?'Stop camera':'Start camera';b.onclick=CAM.on?()=>stopCam():startCam;
  s.innerHTML=CAM.msg?`<span class="warn-t">${CAM.msg}</span>`:!CAM.on?'<span class="mute">Camera is off. Blink rate is not connected.</span>':!CAM.face?'<span class="warn-t">No face found. Face the camera in good light.</span>':r==null?'<span class="mute">Measuring… keep still and look at the screen for about 15 seconds.</span>':`<b class="num" style="font-size:22px">${r}</b> <small class="mute">blinks per min (last ${Math.min(60,Math.round((Date.now()-CAM.t0)/1000))} s)</small>`;
}
const camCard=()=>`<div class="card" style="margin-top:16px"><div class="row between"><div class="row"><span class="dot${CAM.on?' on':''}"></span><b>Webcam blink rate</b></div><button id="cambtn" class="btn sm"></button></div>
<p class="mute small" style="margin-top:6px">Counts blinks from the laptop camera and feeds the blink rate into the score. Video stays on this computer and is not saved.</p>
<div class="row" style="margin-top:12px;align-items:flex-start;gap:16px"><canvas id="camprev" width="320" height="240" style="width:240px;max-width:100%;border-radius:10px;background:rgba(0,0,0,.35);border:1px solid var(--line)"></canvas><div id="camstat" style="min-width:180px"></div></div></div>`;

// Layout, routing and motion
const PAGES={dashboard:dashPage,patients:patPage,live:livePage};
const shell=c=>`<div class="app"><aside class="side"><a class="brand" href="#dashboard"><span class="mark">${LOGO}</span>DeliriumWatch Lite</a><nav>${[['dashboard','Dashboard','dash'],['patients','Patients','users'],['live','Live prediction','pulse']].map(([k,l,i])=>`<a href="#${k}" class="${cur==k?'on':''}">${ic(i)}${l}</a>`).join('')}</nav><div class="me">${ic('user',18)}<span>${me().name}</span></div><button class="out" onclick="logout()">${ic('out')}Log out</button></aside><main>${c}</main></div>`;
function go(p){location.hash==='#'+p?render():(location.hash=p)}
function render(){
  if(!STORE_OK)storeWarn();document.body.classList.toggle('auth',!DB.cur);if(!DB.cur){document.body.classList.remove('live');window.liveBg&&liveBg(false);$('root').innerHTML=authPage();set3D();return}
  let p=location.hash.slice(1);if(!PAGES[p])p='dashboard';
  cur=p;document.body.classList.add('live');window.liveBg&&liveBg(true); // animated graph background on every signed-in page
  if(p=='live'&&!DB.pats.some(x=>x.id==LIVE.pid))LIVE.pid=DB.pats[0]?DB.pats[0].id:null;
  $('root').innerHTML=shell(PAGES[p]());
  if(p=='patients')fillForm();
  if(p=='live'){paintLive();camPaint()}
  alarmSync();
  scrollTo(0,0);countAll();animateArcs();set3D();
}
const RMQ=matchMedia('(prefers-reduced-motion: reduce)');
const RM=()=>RMQ.matches||document.documentElement.getAttribute('data-motion')=='off';
function countAll(){document.querySelectorAll('[data-n]').forEach(el=>{const to=+el.dataset.n;if(RM()){el.textContent=to;return}const t0=performance.now();const step=t=>{const k=Math.min(1,(t-t0)/700),e=1-Math.pow(1-k,3);el.textContent=Math.round(to*e);if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)})}
function animateArcs(){document.querySelectorAll('.arc').forEach(el=>{const to=el.style.strokeDasharray;if(!to)return;if(!RM()){el.style.strokeDasharray=arcPrev;el.getBoundingClientRect();requestAnimationFrame(()=>{el.style.strokeDasharray=to})}arcPrev=to})}
function storeWarn(){if(document.getElementById('storenote'))return;const n=document.createElement('div');n.id='storenote';n.setAttribute('role','status');n.style.cssText='position:fixed;right:16px;bottom:16px;max-width:440px;z-index:60;padding:12px 16px;border-radius:12px;background:rgba(160,65,45,.94);color:#fff;font-size:13px;line-height:1.45;box-shadow:0 8px 24px rgba(0,0,0,.35)';n.textContent='This browser is not saving data, so accounts and Remember me are lost when the page reloads. Open the project on your own computer in Chrome or Edge to keep them.';document.body.appendChild(n)}
function reload(){try{const n=localStorage.getItem('dwl-v4');if(n&&n!==JSON.stringify(DB)){DB=JSON.parse(n);if(cur!='patients')render()}}catch(e){}}
addEventListener('storage',reload);

// Background visuals drawn in code: a holographic body on the sign-in page, and a neural brain on the app pages
const D=Math.min(devicePixelRatio||1,2),holo=$('holo'),brainc=$('brainc'),hc=holo.getContext('2d'),bc=brainc.getContext('2d');
const fitBg=()=>{[holo,brainc].forEach(c=>{c.width=innerWidth*D;c.height=innerHeight*D})};
fitBg();addEventListener('resize',fitBg);
const rnd=(a,b)=>a+Math.random()*(b-a);
const BODY=[],VS=[],CC={0:'110,200,255',1:'150,235,255',2:'120,225,255',3:'170,205,255',4:'90,190,255',5:'90,190,255'};
const bodyShell=(cx,cy,cz,rx,ry,rz,n,k)=>{for(let i=0;i<n;i++){const u=rnd(-1,1),t=rnd(0,6.283),s=Math.sqrt(1-u*u);BODY.push([cx+rx*s*Math.cos(t),cy+ry*u,cz+rz*s*Math.sin(t),k])}};
const organ=(cx,cy,cz,rx,ry,rz,n,k)=>{for(let i=0;i<n;){const x=rnd(-1,1),y=rnd(-1,1),z=rnd(-1,1);if(x*x+y*y+z*z<=1){BODY.push([cx+x*rx,cy+y*ry,cz+z*rz,k]);i++}}};
const limb=(A,B,r,n)=>{for(let i=0;i<n;i++){const t=Math.random(),a=rnd(0,6.283),q=r*Math.sqrt(Math.random());BODY.push([A[0]+(B[0]-A[0])*t+q*Math.cos(a),A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t+q*Math.sin(a),0])}};
bodyShell(0,.82,0,.11,.14,.12,240,0);bodyShell(0,.25,0,.25,.38,.16,640,0);bodyShell(0,-.2,0,.2,.14,.14,180,0);
limb([.28,.5,0],[.4,-.28,.02],.07,200);limb([-.28,.5,0],[-.4,-.28,.02],.07,200);limb([.12,-.3,0],[.14,-.95,.03],.08,220);limb([-.12,-.3,0],[-.14,-.95,.03],.08,220);
organ(0,.82,0,.09,.11,.1,220,3);organ(-.04,.3,.05,.08,.09,.07,160,1);organ(.11,.32,0,.085,.2,.1,200,2);organ(-.12,.32,0,.085,.2,.1,200,2);organ(.1,.1,.05,.12,.065,.07,150,4);organ(.08,-.04,-.05,.04,.07,.035,60,5);organ(-.08,-.04,-.05,.04,.07,.035,60,5);
const ARM=[[.2,.45,0],[.3,.3,0],[.36,0,0],[.4,-.25,.02]],LEG=[[.06,-.15,0],[.12,-.5,.01],[.14,-.9,.03]],mir=l=>l.map(p=>[-p[0],p[1],p[2]]);
VS.push([[-.04,.38,.05],[-.02,.5,0],[0,.62,0],[0,.8,0]],[[-.02,.5,0],[.01,.2,-.02],[.02,-.12,-.03]],[[.02,-.1,-.03],[.08,-.05,-.05]],[[-.02,-.1,-.03],[-.08,-.05,-.05]],[[.02,.1,0],[.1,.1,.05]],ARM,mir(ARM),LEG,mir(LEG));
const P3=(x,y,z,a,W,H,s)=>{const ca=Math.cos(a),sa=Math.sin(a),X=x*ca+z*sa;let Z=-x*sa+z*ca;const Y=y*.993-Z*.12;Z=y*.12+Z*.993;const f=3/(3+Z);return[W/2+X*f*s,H/2-Y*f*s,f]};
const PART=Array.from({length:140},()=>[Math.random(),Math.random(),rnd(.008,.025),rnd(1,2.2)]);
const NB=[],EDG=[];
for(let i=0;i<520;i++){const u=rnd(-1,1),th=rnd(0,6.283),q=Math.sqrt(1-u*u),fo=1+.06*Math.sin(5*th)*Math.cos(4*Math.acos(u));NB.push([.95*q*Math.cos(th)*fo,.78*u*fo,.85*q*Math.sin(th)*fo])}
for(let i=0;i<NB.length;i++){const near=[];for(let j=0;j<NB.length;j++){if(j==i)continue;const dx=NB[i][0]-NB[j][0],dy=NB[i][1]-NB[j][1],dz=NB[i][2]-NB[j][2],d2=dx*dx+dy*dy+dz*dz;if(d2<.09)near.push([d2,j])}near.sort((p,q)=>p[0]-q[0]);near.slice(0,3).forEach(([,j])=>{if(i<j)EDG.push([i,j])})}
const rot3=(x,y,z,ax)=>{const c=Math.cos(ax),s=Math.sin(ax);return[x,y*c-z*s,y*s+z*c]};
let PUL=[];
function drawHolo(t){
  const c=hc,W=innerWidth,H=innerHeight,live=!RM();c.setTransform(D,0,0,D,0,0);
  const g=c.createRadialGradient(W/2,H*.42,0,W/2,H*.42,Math.max(W,H)*.65);g.addColorStop(0,'#14335f');g.addColorStop(.55,'#0b1d3a');g.addColorStop(1,'#050b17');c.fillStyle=g;c.fillRect(0,0,W,H);
  const s=Math.min(W,H)*.4,a=live?t*.2:0,by=H/2-.95*s*Math.sin(t*.5);
  c.globalCompositeOperation='lighter';
  for(let k=0;k<3;k++){const y=-.95+((t*.07+k/3)%1)*1.95,R=.34+.04*k,al=.5*Math.sin(Math.PI*((y+.95)/1.95));c.fillStyle=`rgba(90,210,255,${al})`;for(let i=0;i<120;i++){const th=i/120*6.283+t*(.3+.1*k),q=P3(R*Math.cos(th),y,R*Math.sin(th),a,W,H,s);c.fillRect(q[0],q[1],1.5,1.5)}}
  const gb=c.createLinearGradient(0,by-40,0,by+40);gb.addColorStop(0,'rgba(120,230,255,0)');gb.addColorStop(.5,'rgba(120,230,255,.26)');gb.addColorStop(1,'rgba(120,230,255,0)');
  c.fillStyle=gb;c.fillRect(W/2-s*.9,by-40,s*1.8,80);c.fillStyle='rgba(190,245,255,.8)';c.fillRect(W/2-s*.9,by,s*1.8,1.2);
  for(const [x,y,z,k] of BODY){const b=k==1?1+.06*Math.pow(Math.max(0,Math.sin(t*6.5)),6):1,q=P3(x*b,y*b,z*b,a,W,H,s),near=Math.abs(q[1]-by)<26?1.8:1,r=(k==0?1:1.5)*q[2];c.fillStyle=`rgba(${CC[k]},${(k==0?.2:.5)*q[2]*near})`;c.fillRect(q[0],q[1],r,r)}
  c.strokeStyle='rgba(120,220,255,.26)';c.lineWidth=1;
  VS.forEach((v,i)=>{c.beginPath();v.forEach((p,j)=>{const q=P3(p[0],p[1],p[2],a,W,H,s);j?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])});c.stroke();
    if(!live)return;const n=v.length-1,f=(t*.35+i*.19)%1,sg=Math.min(n-1,Math.floor(f*n)),u=f*n-sg,A=P3(...v[sg],a,W,H,s),B=P3(...v[sg+1],a,W,H,s);c.fillStyle='rgba(210,248,255,.95)';c.fillRect(A[0]+(B[0]-A[0])*u-1.5,A[1]+(B[1]-A[1])*u-1.5,3,3)});
  c.font='11px ui-monospace,Menlo,monospace';
  [[[-.04,.3,.05],'Heart · 72 bpm'],[[0,.82,0],'Brain · active'],[[.11,.32,0],'Lungs · SpO₂ 98%'],[[.1,.1,.05],'Liver'],[[-.08,-.04,-.05],'Kidney']].forEach(([p,txt],i)=>{const q=P3(p[0],p[1],p[2],a,W,H,s),side=i%2?-1:1,ox=q[0]+side*s*.45,oy=q[1]+Math.sin(t*.8+i)*4-i*18;c.strokeStyle='rgba(150,220,255,.35)';c.beginPath();c.moveTo(q[0],q[1]);c.lineTo(ox,oy);c.stroke();c.textAlign=side>0?'left':'right';c.fillStyle='rgba(205,242,255,.85)';c.fillText(txt,ox+side*6,oy+4)});
  c.textAlign='left';c.fillStyle='rgba(150,230,255,.5)';
  PART.forEach(p=>{const x=((p[0]+Math.sin(t*.2+p[1]*6)*.02)%1+1)%1*W,y=((p[1]-(live?t*p[2]:0))%1+1)%1*H;c.fillRect(x,y,p[3],p[3])});
  c.globalCompositeOperation='source-over';
}
function drawBrain(t){
  const c=bc,W=innerWidth,H=innerHeight,live=!RM();c.setTransform(D,0,0,D,0,0);
  const g=c.createRadialGradient(W/2,H*.45,0,W/2,H*.45,Math.max(W,H)*.6);g.addColorStop(0,'#1d1a4d');g.addColorStop(.5,'#0c1a38');g.addColorStop(1,'#050b17');c.fillStyle=g;c.fillRect(0,0,W,H);
  const s=Math.min(W,H)*.34,a=live?t*.16:0;
  c.globalCompositeOperation='lighter';
  const v=c.createRadialGradient(W/2,H/2,0,W/2,H/2,s*1.7);v.addColorStop(0,'rgba(120,80,255,.3)');v.addColorStop(.5,'rgba(60,160,255,.1)');v.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=v;c.fillRect(0,0,W,H);
  const Q=NB.map(p=>P3(p[0],p[1],p[2],a,W,H,s));
  c.lineWidth=.8;
  for(const [i,j] of EDG){const A=Q[i],B=Q[j];c.strokeStyle=`rgba(100,220,255,${.1+.14*((A[2]+B[2])/2-.8)})`;c.beginPath();c.moveTo(A[0],A[1]);c.lineTo(B[0],B[1]);c.stroke()}
  Q.forEach((q,i)=>{const r=1.7*q[2];c.fillStyle=i%3?'rgba(120,230,255,.85)':'rgba(190,140,255,.85)';c.fillRect(q[0]-r/2,q[1]-r/2,r,r)});
  if(live){
    if(PUL.length<36&&Math.random()<.3)PUL.push({e:EDG[Math.floor(Math.random()*EDG.length)],f:0,sp:rnd(.012,.03)});
    PUL=PUL.filter(p=>{p.f+=p.sp;return p.f<1});
    for(const p of PUL){const A=Q[p.e[0]],B=Q[p.e[1]],x=A[0]+(B[0]-A[0])*p.f,y=A[1]+(B[1]-A[1])*p.f;c.fillStyle='rgba(255,255,255,.18)';c.beginPath();c.arc(x,y,7*A[2],0,6.283);c.fill();c.fillStyle='rgba(210,248,255,1)';c.fillRect(x-1.5,y-1.5,3,3)}
  }
  c.setLineDash([3,9]);c.lineWidth=1;
  for(let k=0;k<3;k++){const R=1.45+.12*k,tilt=.5+.7*k,ph=live?t*(.25+.12*k):0;c.strokeStyle=k==1?'rgba(190,140,255,.45)':'rgba(100,220,255,.4)';c.beginPath();for(let i=0;i<=120;i++){const th=i/120*6.283,p=rot3(R*Math.cos(th),0,R*Math.sin(th),tilt),q=P3(p[0],p[1],p[2],a+ph,W,H,s);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])}c.stroke()}
  c.setLineDash([]);
  c.globalCompositeOperation='source-over';
}
const loop=ts=>{const t=ts/1000;if(getComputedStyle(holo).display!='none')drawHolo(t);if(getComputedStyle(brainc).display!='none')drawBrain(t);requestAnimationFrame(loop)};
requestAnimationFrame(loop);
// 3D scenes (Three.js): a 3D human body (sign-in and Patients), a neural brain (dashboard), a beating heart (Live prediction)
window.set3D=()=>{};
if(window.THREE){
const T3=THREE;
const ren=new T3.WebGLRenderer({canvas:$('gl'),antialias:true,alpha:true});
ren.setPixelRatio(Math.min(devicePixelRatio||1,2));
const scene=new T3.Scene(),cam=new T3.PerspectiveCamera(40,1,.1,100);cam.position.set(0,0,7);
scene.add(new T3.AmbientLight(0xA9B887,.3));
const key=new T3.DirectionalLight(0xE8E9DF,.6);key.position.set(3,4,5);scene.add(key);
const rim=new T3.PointLight(0xA9B887,2.4,14);rim.position.set(-3,1.5,3);scene.add(rim);
let comp=null;try{if(T3.EffectComposer&&T3.UnrealBloomPass){comp=new T3.EffectComposer(ren);comp.addPass(new T3.RenderPass(scene,cam));comp.addPass(new T3.UnrealBloomPass(new T3.Vector2(innerWidth,innerHeight),.5,.5,.45))}}catch(e){comp=null}
const bgc=document.createElement('canvas');bgc.width=bgc.height=256;{const x=bgc.getContext('2d'),gg=x.createRadialGradient(128,110,0,128,128,150);gg.addColorStop(0,'#1F2B1B');gg.addColorStop(.5,'#131C10');gg.addColorStop(1,'#070B06');x.fillStyle=gg;x.fillRect(0,0,256,256)}
const bgp=new T3.Mesh(new T3.PlaneGeometry(70,18),new T3.MeshBasicMaterial({map:new T3.CanvasTexture(bgc),depthWrite:false}));bgp.position.z=-9;bgp.visible=false;scene.add(bgp);
const MT={
  skin:new T3.MeshBasicMaterial({color:0xE8E9DF,wireframe:true,transparent:true,opacity:.22,depthWrite:false}),
  solid:new T3.MeshPhongMaterial({color:0xA9B887,emissive:0x6E7F4F,emissiveIntensity:.5,transparent:true,opacity:.78,shininess:60}),
  hot:new T3.MeshPhongMaterial({color:0xA9B887,emissive:0x6E7F4F,emissiveIntensity:.55,transparent:true,opacity:.9,shininess:90,side:T3.DoubleSide}),
  pur:new T3.MeshPhongMaterial({color:0xA9B887,emissive:0x6E7F4F,emissiveIntensity:.45,transparent:true,opacity:.85,shininess:60}),
  glowC:(c,o)=>new T3.MeshBasicMaterial({color:c,transparent:true,opacity:o,blending:T3.AdditiveBlending,depthWrite:false}),
  lm:(c,o)=>new T3.LineBasicMaterial({color:c,transparent:true,opacity:o,blending:T3.AdditiveBlending,depthWrite:false})
};
const at=(geo,m,p,s)=>{const o=new T3.Mesh(geo,m);if(p)o.position.set(p[0],p[1],p[2]);if(s)o.scale.set(s[0],s[1],s[2]);return o};
const sph=(m,p,s)=>at(new T3.SphereGeometry(1,24,18),m,p,s);
const cyl=(a,b,r,m)=>{const A=new T3.Vector3(a[0],a[1],a[2]),B=new T3.Vector3(b[0],b[1],b[2]),d=B.clone().sub(A),o=new T3.Mesh(new T3.CylinderGeometry(r,r,d.length(),16,1),m);o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T3.Vector3(0,1,0),d.normalize());return o};
const tube=(pts,r,m)=>{const c=new T3.CatmullRomCurve3(pts.map(p=>new T3.Vector3(p[0],p[1],p[2])));return{mesh:new T3.Mesh(new T3.TubeGeometry(c,48,r,10,false),m),curve:c}};
const dots=(g,curves,n)=>{const out=[];curves.forEach(c=>{for(let i=0;i<n;i++){const m=new T3.Mesh(new T3.SphereGeometry(.035,10,8),MT.glowC(0xE8E9DF,.9));g.add(m);out.push({c,m,o:i/n})}});return out};
const heartGeom=()=>{const nu=72,nv=36,pos=[],idx=[];for(let i=0;i<=nu;i++){const u=i/nu*Math.PI*2,hx=Math.pow(Math.sin(u),3),hy=(13*Math.cos(u)-5*Math.cos(2*u)-2*Math.cos(3*u)-Math.cos(4*u))/16+.12;for(let j=0;j<=nv;j++){const v=j/nv*Math.PI,sv=Math.sin(v),dep=.42*(.55+.45*Math.abs(hx))*Math.cos(v);pos.push(hx*sv*.85,hy*sv*.85,dep)}}for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+nv+1;idx.push(a,b,a+1,b,b+1,a+1)}const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g};

const brainG=()=>{const geo=new T3.SphereGeometry(1,40,30),pa=geo.attributes.position;for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i),th=Math.atan2(z,x),ph=Math.acos(Math.max(-1,Math.min(1,y))),f=1+.08*Math.sin(7*th)*Math.cos(6*ph)+.05*Math.sin(11*ph+3*th);pa.setXYZ(i,x*f,y*f,z*f)}geo.computeVertexNormals();return geo};
const lp=(a,b,fn,m,N=16,seg=18)=>{const A=new T3.Vector3(...a),B=new T3.Vector3(...b),d=B.clone().sub(A),L=d.length(),P=[];for(let i=0;i<=N;i++){const t=i/N,c=Math.sin(Math.min(1,Math.min(t,1-t)/.1)*Math.PI/2);P.push(new T3.Vector2(Math.max(.0005,fn(t)*c),t*L))}const o=new T3.Mesh(new T3.LatheGeometry(P,seg),m);o.position.copy(A);o.quaternion.setFromUnitVectors(new T3.Vector3(0,1,0),d.normalize());return o};
const FRES=()=>new T3.ShaderMaterial({transparent:true,depthWrite:false,blending:T3.AdditiveBlending,side:T3.DoubleSide,uniforms:{uC:{value:new T3.Color(0xA9B887)},uT:{value:-9}},
 vertexShader:'varying vec3 vN;varying vec3 vV;varying float vY;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vY=(modelMatrix*vec4(position,1.)).y;gl_Position=projectionMatrix*mv;}',
 fragmentShader:'uniform vec3 uC;uniform float uT;varying vec3 vN;varying vec3 vV;varying float vY;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.);float s=exp(-pow((vY-uT)*8.,2.));float l=.5+.5*sin(vY*110.);vec3 c=uC*(.1+f*.9)+vec3(.91,.91,.87)*s*.45+vec3(.66,.72,.53)*f*.3+vec3(.91,.91,.87)*pow(f,5.)*.25;gl_FragColor=vec4(c*(.4+.15*l*(1.-s)),1.);}'});
const FLOW=()=>new T3.ShaderMaterial({transparent:true,depthWrite:false,blending:T3.AdditiveBlending,uniforms:{uT:{value:0}},vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform float uT;varying vec2 vU;void main(){float w=fract(vU.x*6.-uT*.8);float p=exp(-pow((w-.5)*5.,2.));vec3 c=mix(vec3(.66,.72,.53),vec3(.91,.91,.87),p);gl_FragColor=vec4(c*(.35+.8*p),1.);}'});
const tickRing=(R,n,l,m)=>{const p=[];for(let i=0;i<n;i++){const a=i/n*6.283,k=R+(i%4?l*.5:l);p.push(R*Math.cos(a),0,R*Math.sin(a),k*Math.cos(a),0,k*Math.sin(a))}const gg=new T3.BufferGeometry();gg.setAttribute('position',new T3.Float32BufferAttribute(p,3));return new T3.LineSegments(gg,m)};
const ecgE=p=>Math.exp(-Math.pow((p-.5)*40,2))-.25*Math.exp(-Math.pow((p-.43)*30,2))-.2*Math.exp(-Math.pow((p-.55)*30,2))+.18*Math.exp(-Math.pow((p-.75)*14,2));
const ecgLine=(c,x0,y0,w,h,t,col)=>{c.strokeStyle=col;c.lineWidth=2;c.shadowColor=col;c.shadowBlur=8;c.beginPath();for(let i=0;i<=w;i+=2){let p=((i/w)*3-t*.6)%1;p=(p+1)%1;const y=y0-ecgE(p)*h;i?c.lineTo(x0+i,y):c.moveTo(x0+i,y)}c.stroke();c.shadowBlur=0};
const mkTex=(w,h)=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;return{cv,c:cv.getContext('2d'),tx:new T3.CanvasTexture(cv)}};

const buildBody=()=>{
  const g=new T3.Group(),core=new T3.Group(),fl=[],GL=FRES();g.add(core);
  const BONE=new T3.MeshPhongMaterial({color:0xA9B887,emissive:0x6E7F4F,emissiveIntensity:.55,transparent:true,opacity:.92,shininess:80});
  const RED=MT.glowC(0xA9B887,.55),NRV=MT.glowC(0xA9B887,.85);
  const sil=(a,b,r1,r2,bu)=>core.add(lp(a,b,t=>(r1+(r2-r1)*t)*(1+bu*Math.sin(Math.PI*t)),GL));
  const bone=(a,b,r)=>core.add(lp(a,b,t=>r*(.6+1.1*Math.pow(Math.abs(2*t-1),5)),BONE,14,10));
  const jt=(p,r)=>core.add(at(new T3.SphereGeometry(r,14,10),BONE,p));
  // glass silhouette
  const tp=new T3.SplineCurve([[0,.02],[.18,.05],[.23,.2],[.2,.55],[.255,.95],[.3,1.2],[.14,1.3],[.065,1.36],[0,1.38]].map(p=>new T3.Vector2(p[0],p[1]))).getPoints(48);tp.forEach(p=>p.x=Math.max(0,p.x));
  const torso=new T3.Mesh(new T3.LatheGeometry(tp,32),GL);torso.scale.set(1,1,.58);core.add(torso);
  core.add(at(new T3.SphereGeometry(1,32,24),GL,[0,1.52,.005],[.108,.15,.12]));
  sil([0,1.3,0],[0,1.42,0],.062,.055,0);
  [-1,1].forEach(s=>{
    sil([.34*s,1.2,0],[.425*s,.72,0],.068,.05,.12);sil([.425*s,.72,0],[.5*s,.26,.01],.05,.034,.14);
    core.add(at(new T3.SphereGeometry(1,16,12),GL,[.51*s,.18,.01],[.036,.075,.022]));
    sil([.1*s,.16,0],[.125*s,-.62,0],.118,.07,.1);sil([.125*s,-.62,0],[.12*s,-1.42,0],.072,.044,.13);
    core.add(at(new T3.SphereGeometry(1,16,12),GL,[.12*s,-1.52,.07],[.058,.05,.15]));
    // skeleton: arms
    bone([.34*s,1.2,0],[.425*s,.72,0],.017);jt([.34*s,1.2,0],.034);jt([.425*s,.72,0],.026);
    bone([.425*s,.72,.012],[.5*s,.26,.02],.011);bone([.432*s,.72,-.012],[.495*s,.27,-.02],.011);jt([.5*s,.25,0],.02);
    for(let i=0;i<5;i++){const o=(i-2)*.017;bone([.5*s,.25,0],[(.5+o*1.2+(i==0?.02:0))*s,.13-.012*Math.abs(i-2),.01],.0065)}
    // legs
    bone([.1*s,.15,0],[.125*s,-.62,0],.028);jt([.1*s,.15,0],.04);jt([.125*s,-.62,0],.042);core.add(at(new T3.SphereGeometry(.026,10,8),BONE,[.125*s,-.62,.055]));
    bone([.12*s,-.66,0],[.12*s,-1.42,0],.022);bone([.15*s,-.68,-.012],[.14*s,-1.42,-.012],.011);jt([.12*s,-1.43,0],.028);
    bone([.12*s,-1.46,0],[.12*s,-1.55,.17],.02);for(let i=0;i<5;i++)bone([(.12+(i-2)*.014)*s,-1.55,.12],[(.12+(i-2)*.018)*s,-1.56,.2-.008*Math.abs(i-2)],.006);
    // clavicle, ilium, hip
    const cl=tube([[.02*s,1.235,.075],[.15*s,1.265,.08],[.3*s,1.255,.02]],.011,BONE);core.add(cl.mesh);
    const il=at(new T3.SphereGeometry(1,16,12),BONE,[.17*s,.27,-.02],[.075,.1,.028]);il.rotation.z=.4*s;core.add(il);
    // ribs
    for(let i=0;i<12;i++){const y=1.17-i*.055,w=[.12,.17,.2,.22,.235,.24,.235,.225,.205,.175,.14,.11][i],f=i<7;
      const r=tube([[.025*s,y,-.07],[w*.8*s,y-.015,-.075],[w*s,y-.04,.0],[w*.85*s,y-.075,.085],[(f?.03:w*.45)*s,y-.115-(f?0:.02),f?.115:.12]],.0072,BONE);core.add(r.mesh)}
  });
  jt([0,.2,-.07],.04);core.add(at(new T3.SphereGeometry(1,12,10),BONE,[0,.2,-.075],[.05,.09,.03]));
  const pr=at(new T3.TorusGeometry(.17,.026,10,32),BONE,[0,.14,0],[1,.7,1]);pr.rotation.x=Math.PI/2;core.add(pr);
  core.add(at(new T3.BoxGeometry(.035,.3,.012),BONE,[0,.97,.125]));
  // skull
  core.add(at(new T3.SphereGeometry(1,28,22),BONE,[0,1.54,-.005],[.093,.112,.105]));core.add(at(new T3.SphereGeometry(1,20,16),BONE,[0,1.47,.055],[.07,.07,.065]));
  const jaw=at(new T3.TorusGeometry(.06,.012,8,20,Math.PI),BONE,[0,1.43,.0]);jaw.rotation.x=Math.PI/2;core.add(jaw);
  [-1,1].forEach(s=>core.add(at(new T3.SphereGeometry(.018,10,8),MT.glowC(0x0f1a0c,.9),[.035*s,1.5,.105])));
  // spine + vertebrae + cord
  const sp=new T3.CatmullRomCurve3([[0,.25,-.04],[0,.5,0],[0,.8,-.07],[0,1.1,-.075],[0,1.3,-.02],[0,1.42,0]].map(p=>new T3.Vector3(...p)));
  for(let i=0;i<24;i++){const t=i/23,p=sp.getPoint(t),tg=sp.getTangent(t),r=.042-.022*t,v=at(new T3.CylinderGeometry(r,r*1.05,.03,12),BONE,[p.x,p.y,p.z]);v.quaternion.setFromUnitVectors(new T3.Vector3(0,1,0),tg);core.add(v);const sp2=at(new T3.BoxGeometry(.012,.02,.03),BONE,[p.x,p.y,p.z-r-.012]);core.add(sp2)}
  const FL=FLOW();core.add(new T3.Mesh(new T3.TubeGeometry(sp,90,.012,8,false),FL));
  // brain, heart, lungs
  const brM=new T3.MeshPhongMaterial({color:0xA9B887,emissive:0x6E7F4F,emissiveIntensity:.8,transparent:true,opacity:.92,shininess:100}),bG=brainG();
  const brain=at(bG,brM,[0,1.565,-.005],[.075,.062,.088]);core.add(brain);core.add(at(bG,MT.glowC(0xE8E9DF,.35),[0,1.565,-.005],[.079,.066,.092]));
  core.add(at(new T3.SphereGeometry(1,14,10),brM,[0,1.5,-.07],[.04,.026,.03]));
  const hrt=at(heartGeom(),new T3.MeshPhongMaterial({color:0xA9B887,emissive:0x6E7F4F,emissiveIntensity:.55,transparent:true,opacity:.9,side:T3.DoubleSide}),[.045,.95,.07],[.075,.075,.075]);core.add(hrt);
  const lungs=[-1,1].map(s=>{const l=at(new T3.SphereGeometry(1,20,16),MT.glowC(0xA9B887,.2),[.115*s,1.0,0],[.085,.2,.085]);core.add(l);return l});
  // muscle fibres (red) and nerves (blue)
  const fib=(a,b,o,amp,r,m,sd)=>{const pts=[];for(let i=0;i<=8;i++){const t=i/8;pts.push([a[0]+(b[0]-a[0])*t+o[0]+Math.sin(t*3.14+sd)*amp,a[1]+(b[1]-a[1])*t+o[1],a[2]+(b[2]-a[2])*t+o[2]+Math.sin(t*6+sd)*amp*.5])}const q=tube(pts,r,m);core.add(q.mesh);return q.curve};
  [-1,1].forEach((s,k)=>{
    [[.04,0],[-.04,.02]].forEach(([dx,dz],i)=>{fib([.34*s,1.15,.04],[.45*s,.3,.04],[dx*s,0,dz],.014,.0045,RED,i+k);fib([.1*s,.1,.05],[.12*s,-.6,.05],[dx*s*1.6,0,dz],.02,.005,RED,i+k);fib([.12*s,-.7,.04],[.12*s,-1.38,.03],[dx*s,0,dz],.014,.0045,RED,i)});
    for(let i=0;i<4;i++)fib([.03*s,1.1-i*.05,.13],[.3*s,1.2,.06],[0,0,0],.02,.004,RED,i);
    fl.push(fib([.02*s,1.2,-.06],[.52*s,.2,.0],[0,0,.03],.03,.0035,NRV,k),fib([.03*s,.3,-.05],[.13*s,-1.5,.04],[0,0,.03],.03,.0035,NRV,k+2))});
  const ao=tube([[.045,1.0,.07],[.01,1.13,.05],[-.03,1.1,0],[-.03,.85,-.04],[-.02,.3,-.04]],.011,RED);core.add(ao.mesh);fl.push(ao.curve);
  const dts=dots(core,fl,3);
  // scan ring + particles
  const sring=at(new T3.TorusGeometry(.36,.006,6,80),MT.glowC(0xE8E9DF,.85));sring.rotation.x=Math.PI/2;core.add(sring);
  const NPT=240,ppos=new Float32Array(NPT*3),pdat=Array.from({length:NPT},()=>({a:rnd(0,6.283),r:rnd(.5,1.2),y:rnd(-1.6,1.9),s:rnd(.05,.18)}));
  const pg=new T3.BufferGeometry();pg.setAttribute('position',new T3.BufferAttribute(ppos,3));g.add(new T3.Points(pg,new T3.PointsMaterial({color:0xE8E9DF,size:.035,transparent:true,opacity:.85,blending:T3.AdditiveBlending,depthWrite:false})));
  // scanning platform
  const pf=new T3.Group();pf.position.y=-1.65;g.add(pf);
  const slab=new T3.BoxGeometry(4.4,.1,2.6);pf.add(at(slab,new T3.MeshPhongMaterial({color:0x0f1a0c,specular:0xA9B887,shininess:140,transparent:true,opacity:.9})));
  pf.add(new T3.LineSegments(new T3.EdgesGeometry(slab),MT.lm(0xA9B887,1)));
  const inset=[[-2.1,-1.2],[2.1,-1.2],[2.1,1.2],[-2.1,1.2]].map(p=>new T3.Vector3(p[0],.056,p[1]));pf.add(new T3.LineLoop(new T3.BufferGeometry().setFromPoints(inset),MT.lm(0xA9B887,.9)));
  const gr=new T3.GridHelper(4.2,28,0xA9B887,0x56653F);gr.scale.z=.57;gr.position.y=.058;gr.material.transparent=true;gr.material.opacity=.4;pf.add(gr);
  const spin=[];const cring=(R,tk,col)=>{const m=at(new T3.RingGeometry(R,R+.012,64),MT.glowC(col,.8));m.rotation.x=-Math.PI/2;m.position.y=.062;pf.add(m);const t=tickRing(R+.05,60,.07,MT.lm(col,.9));t.position.y=.062;pf.add(t);spin.push([t,tk])};
  cring(.5,.6,0xA9B887);cring(.75,-.4,0xA9B887);
  const scanDisc=x=>{const d=new T3.Group();d.position.set(x,.064,.05);[.5,.38,.22].forEach((r,i)=>{const m=at(new T3.RingGeometry(r,r+.01,64),MT.glowC(0xA9B887,.7-.15*i));m.rotation.x=-Math.PI/2;d.add(m)});
    const t1=tickRing(.56,48,.06,MT.lm(0xA9B887,.9)),t2=tickRing(.27,24,.04,MT.lm(0xA9B887,.85));d.add(t1,t2);spin.push([t1,.7],[t2,-1.1]);
    const bw=at(new T3.IcosahedronGeometry(.16,2),new T3.MeshBasicMaterial({color:0xA9B887,wireframe:true,transparent:true,opacity:.65,blending:T3.AdditiveBlending,depthWrite:false}),[0,.1,0],[1.2,.85,1]);d.add(bw);spin.push([bw,.5]);pf.add(d)};
  scanDisc(-1.55);scanDisc(1.55);
  const et=mkTex(512,64),ep=at(new T3.PlaneGeometry(3.2,.4),new T3.MeshBasicMaterial({map:et.tx,transparent:true,blending:T3.AdditiveBlending,depthWrite:false}),[0,.066,.98]);ep.rotation.x=-Math.PI/2;pf.add(ep);
  const gc=document.createElement('canvas');gc.width=gc.height=128;{const x=gc.getContext('2d'),gg=x.createRadialGradient(64,64,0,64,64,64);gg.addColorStop(0,'rgba(169,184,135,.75)');gg.addColorStop(1,'rgba(169,184,135,0)');x.fillStyle=gg;x.fillRect(0,0,128,128)}
  const refl=at(new T3.PlaneGeometry(7,4.2),new T3.MeshBasicMaterial({map:new T3.CanvasTexture(gc),transparent:true,blending:T3.AdditiveBlending,depthWrite:false}),[0,-.08,0]);refl.rotation.x=-Math.PI/2;pf.add(refl);
  const ul=new T3.PointLight(0xA9B887,2.2,5);ul.position.set(0,.5,.8);pf.add(ul);
  // floating monitoring panels
  const panels=[[-2.15,.55,-.9,.3],[2.15,.9,-.9,-.3]].map(([x,y,z,ry],k)=>{const tx=mkTex(256,176),m=at(new T3.PlaneGeometry(1.15,.79),new T3.MeshBasicMaterial({map:tx.tx,transparent:true,blending:T3.AdditiveBlending,depthWrite:false,side:T3.DoubleSide}),[x,y,z]);m.rotation.y=ry;g.add(m);return{m,tx,y,k}});
  let fr=0;
  g.userData.up=t=>{
    const br=Math.sin(t*1.5);core.scale.set(1+.012*br,1+.006*br,1+.02*br);
    lungs.forEach(l=>l.scale.set(.085*(1+.04*br),.2*(1+.03*br),.085*(1+.05*br)));
    const ph=(t*1.1)%1,pu=Math.exp(-ph*10)+.6*Math.exp(-Math.pow((ph-.22)*11,2));hrt.scale.setScalar(.075*(1+.1*pu));
    brM.emissiveIntensity=.7+.3*Math.sin(t*2.2);
    const sy=-1.6+((t*.26)%1)*3.4;GL.uniforms.uT.value=g.position.y+sy*g.scale.y;sring.position.y=sy;FL.uniforms.uT.value=t;
    dts.forEach(d=>d.m.position.copy(d.c.getPointAt((t*.22+d.o)%1)));
    spin.forEach(([o,k])=>o.rotation.y=t*k);
    for(let i=0;i<NPT;i++){const p=pdat[i],yy=((p.y+1.6+t*p.s)%3.5)-1.6,a=p.a+t*.15;ppos[i*3]=Math.cos(a)*p.r;ppos[i*3+1]=yy;ppos[i*3+2]=Math.sin(a)*p.r*.7}pg.attributes.position.needsUpdate=true;
    panels.forEach(p=>p.m.position.y=p.y+Math.sin(t*.8+p.k)*.04);
    if(++fr%2)return;
    {const c=et.c;c.clearRect(0,0,512,64);ecgLine(c,0,36,512,24,t,'#E8E9DF');et.tx.needsUpdate=true}
    panels.forEach(({tx,k})=>{const c=tx.c;c.clearRect(0,0,256,176);c.fillStyle='rgba(15,26,12,.6)';c.fillRect(0,0,256,176);c.strokeStyle='rgba(169,184,135,.9)';c.lineWidth=2;c.strokeRect(2,2,252,172);
      ecgLine(c,10,50,236,26,t+k,k?'#A9B887':'#E8E9DF');
      for(let i=0;i<8;i++){const h=20+16*(1+Math.sin(t*1.7+i*.8+k))*1.2;c.fillStyle='rgba(232,233,223,.8)';c.fillRect(14+i*20,166-h,12,h)}
      c.strokeStyle='rgba(169,184,135,.9)';c.beginPath();c.arc(210,118,26,t*2,t*2+4);c.stroke();tx.tx.needsUpdate=true});
  };
  return g};

const FOLD=(x,y,z)=>{const w=.55*Math.sin(3.7*y+2.9*z)+.45*Math.sin(3.1*x+4.3*z+1.3),a=Math.sin(9*(x*.7+y*.5+z*.4)+3*w+Math.sin(5*z)),b=Math.sin(13*(y*.6-x*.4+z*.7)+4*Math.sin(4*x+2*y)),c=Math.sin(19*(x*.3+y*.8-z*.5)+5*w);return Math.pow(Math.abs(a)*.5+Math.abs(b)*.3+Math.abs(c)*.2,.6)};
const BP=(x,y,z)=>{const F=FOLD(x,y,z),gp=Math.exp(-Math.pow(x/.07,2))*(y>-.1?1:Math.max(0,1+(y+.1)*4));let X=x*.62,Y=y>0?y*.6:y*.42,Z=z*.98;
  const tl=Math.exp(-Math.pow((Math.abs(x)-.75)/.3,2))*Math.exp(-Math.pow((z-.1)/.5,2))*(y<0?1:0);Y-=.1*tl;X*=1+.08*tl;X+=Math.sign(x)*.012;
  const k=(1+.075*(F-.6))*(1-.16*gp);return[X*k,Y*k,Z*k,F]};
const BRM=()=>new T3.ShaderMaterial({transparent:true,depthWrite:false,blending:T3.AdditiveBlending,side:T3.DoubleSide,uniforms:{uS:{value:-2},uP:{value:0},uA:{value:new T3.Color(0xA9B887)},uB:{value:new T3.Color(0xE8E9DF)},uD:{value:new T3.Color(0x6E7F4F)}},
 vertexShader:'attribute float aF;varying float vF;varying vec3 vN;varying vec3 vV;varying float vZ;void main(){vF=aF;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vZ=position.z;gl_Position=projectionMatrix*mv;}',
 fragmentShader:'uniform float uS;uniform float uP;uniform vec3 uA;uniform vec3 uB;uniform vec3 uD;varying float vF;varying vec3 vN;varying vec3 vV;varying float vZ;void main(){vec3 n=normalize(vN);float f=pow(1.-abs(dot(n,normalize(vV))),2.2);float l=max(dot(n,normalize(vec3(.4,.8,.6))),0.);float s=exp(-pow((vZ-uS)*6.,2.));vec3 c=mix(uD*.3,uA,vF*vF)*(.35+.5*l)*(.7+.6*uP)+uB*f*(.9+.9*uP)+uB*s*.8*(.4+vF);gl_FragColor=vec4(c*.5,1.);}'});
const addF=(geo,fn)=>{const p=geo.attributes.position,a=new Float32Array(p.count);for(let i=0;i<p.count;i++)a[i]=fn(p.getX(i),p.getY(i),p.getZ(i));geo.setAttribute('aF',new T3.BufferAttribute(a,1));return geo};
const halo=(g,n,R,y0,y1)=>{const pos=new Float32Array(n*3),d=Array.from({length:n},()=>({a:rnd(0,6.283),r:rnd(R*.7,R*1.3),y:rnd(y0,y1),s:rnd(.04,.16)})),pg=new T3.BufferGeometry();pg.setAttribute('position',new T3.BufferAttribute(pos,3));g.add(new T3.Points(pg,new T3.PointsMaterial({color:0xE8E9DF,size:.035,transparent:true,opacity:.8,blending:T3.AdditiveBlending,depthWrite:false})));
  return t=>{for(let i=0;i<n;i++){const p=d[i],yy=y0+((p.y-y0+t*p.s)%(y1-y0)),a=p.a+t*.12;pos[i*3]=Math.cos(a)*p.r;pos[i*3+1]=yy;pos[i*3+2]=Math.sin(a)*p.r*.75}pg.attributes.position.needsUpdate=true}};
const makeStage=(g,y,W,D,R)=>{
  const pf=new T3.Group();pf.position.y=y;g.add(pf);const sl=new T3.BoxGeometry(W,.08,D),spin=[];
  pf.add(at(sl,new T3.MeshPhongMaterial({color:0x0f1a0c,specular:0xA9B887,shininess:140,transparent:true,opacity:.9})));pf.add(new T3.LineSegments(new T3.EdgesGeometry(sl),MT.lm(0xA9B887,1)));
  const gr=new T3.GridHelper(W-.2,24,0x56653F,0x2E3D28);gr.scale.z=(D-.2)/(W-.2);gr.position.y=.045;gr.material.transparent=true;gr.material.opacity=.45;pf.add(gr);
  const ring=(x,z,r,tk,col)=>{const m=at(new T3.RingGeometry(r,r+.012,64),MT.glowC(col,.8));m.rotation.x=-Math.PI/2;m.position.set(x,.05,z);pf.add(m);const t=tickRing(r+.05,Math.round(r*60),.07,MT.lm(col,.9));t.position.set(x,.05,z);pf.add(t);spin.push([t,tk]);return m};
  ring(0,0,R,.5,0xA9B887);ring(0,0,R*1.25,-.35,0xE8E9DF);
  [-1,1].forEach(s=>{const x=s*(W/2-.5);ring(x,0,.38,.7*s,0xA9B887);ring(x,0,.22,-1.1*s,0xE8E9DF);const bw=at(new T3.IcosahedronGeometry(.14,2),new T3.MeshBasicMaterial({color:0xE8E9DF,wireframe:true,transparent:true,opacity:.65,blending:T3.AdditiveBlending,depthWrite:false}),[x,.12,0],[1.2,.85,1]);pf.add(bw);spin.push([bw,.6])});
  const et=mkTex(512,64),ep=at(new T3.PlaneGeometry(W*.7,.38),new T3.MeshBasicMaterial({map:et.tx,transparent:true,blending:T3.AdditiveBlending,depthWrite:false}),[0,.05,D/2-.2]);ep.rotation.x=-Math.PI/2;pf.add(ep);
  const gc=document.createElement('canvas');gc.width=gc.height=128;{const x=gc.getContext('2d'),gg=x.createRadialGradient(64,64,0,64,64,64);gg.addColorStop(0,'rgba(169,184,135,.7)');gg.addColorStop(1,'rgba(169,184,135,0)');x.fillStyle=gg;x.fillRect(0,0,128,128)}
  const rf=at(new T3.PlaneGeometry(W*1.5,D*1.6),new T3.MeshBasicMaterial({map:new T3.CanvasTexture(gc),transparent:true,blending:T3.AdditiveBlending,depthWrite:false}),[0,-.07,0]);rf.rotation.x=-Math.PI/2;pf.add(rf);
  const ul=new T3.PointLight(0xA9B887,2,6);ul.position.set(0,.6,.6);pf.add(ul);
  const pn=[[-W/2-.1,y+1,-.9,.3],[W/2+.1,y+1.3,-.9,-.3]].map(([x,yy,z,ry],k)=>{const tx=mkTex(256,176),m=at(new T3.PlaneGeometry(1.15,.79),new T3.MeshBasicMaterial({map:tx.tx,transparent:true,blending:T3.AdditiveBlending,depthWrite:false,side:T3.DoubleSide}),[x,yy,z]);m.rotation.y=ry;g.add(m);return{m,tx,y:yy,k}});
  let fr=0;
  return t=>{spin.forEach(([o,k])=>o.rotation.y=t*k);pn.forEach(p=>p.m.position.y=p.y+Math.sin(t*.8+p.k)*.04);if(++fr%2)return;
    {const c=et.c;c.clearRect(0,0,512,64);ecgLine(c,0,36,512,24,t,'#E8E9DF');et.tx.needsUpdate=true}
    pn.forEach(({tx,k})=>{const c=tx.c;c.clearRect(0,0,256,176);c.fillStyle='rgba(15,26,12,.6)';c.fillRect(0,0,256,176);c.strokeStyle='rgba(169,184,135,.9)';c.lineWidth=2;c.strokeRect(2,2,252,172);ecgLine(c,10,50,236,26,t+k,k?'#A9B887':'#E8E9DF');
      for(let i=0;i<8;i++){const h=20+19*(1+Math.sin(t*1.7+i*.8+k));c.fillStyle='rgba(232,233,223,.8)';c.fillRect(14+i*20,166-h,12,h)}c.strokeStyle='rgba(169,184,135,.9)';c.beginPath();c.arc(210,118,26,t*2,t*2+4);c.stroke();tx.tx.needsUpdate=true})}};

const buildBrain=()=>{
  const g=new T3.Group(),core=new T3.Group();core.position.y=.3;g.add(core);g.userData.core=core;
  const M=BRM(),cg=new T3.SphereGeometry(1,176,128),pa=cg.attributes.position,fa=new Float32Array(pa.count);
  for(let i=0;i<pa.count;i++){const r=BP(pa.getX(i),pa.getY(i),pa.getZ(i));pa.setXYZ(i,r[0],r[1],r[2]);fa[i]=r[3]}
  cg.setAttribute('aF',new T3.BufferAttribute(fa,1));cg.computeVertexNormals();core.add(new T3.Mesh(cg,M));
  // cerebellum (horizontal folia) and brainstem
  const cb=new T3.SphereGeometry(1,80,56),cp=cb.attributes.position;for(let i=0;i<cp.count;i++){const x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i),k=1+.05*Math.sin(55*y+3*x)-.12*Math.exp(-Math.pow(x/.05,2));cp.setXYZ(i,x*.42*k,y*.2*k-.42,z*.3*k-.66)}
  addF(cb,(x,y)=>.5+.5*Math.sin(55*(y+.42)/.2*.2));cb.computeVertexNormals();core.add(new T3.Mesh(cb,M));
  const st=new T3.TubeGeometry(new T3.CatmullRomCurve3([[0,-.28,-.1],[0,-.55,-.22],[0,-.85,-.32],[0,-1.1,-.34]].map(p=>new T3.Vector3(...p))),24,.075,14,false);addF(st,()=>.55);core.add(new T3.Mesh(st,M));
  const pons=new T3.SphereGeometry(.11,20,14);addF(pons,()=>.7);core.add(at(pons,M,[0,-.4,-.14],[1.1,.8,1]));
  // neural connections + flowing particles
  const rd=()=>{const u=rnd(-.2,1),a=rnd(0,6.283),q=Math.sqrt(1-u*u);return new T3.Vector3(q*Math.cos(a),u,q*Math.sin(a))};
  const curves=[],lp2=[];for(let i=0;i<46;i++){const d=rd(),e=d.clone().add(rd().multiplyScalar(.9)).normalize(),A=BP(d.x,d.y,d.z),B=BP(e.x,e.y,e.z),mid=new T3.Vector3((A[0]+B[0])/2,(A[1]+B[1])/2,(A[2]+B[2])/2).multiplyScalar(.55),c=new T3.CatmullRomCurve3([new T3.Vector3(A[0]*.97,A[1]*.97,A[2]*.97),mid,new T3.Vector3(B[0]*.97,B[1]*.97,B[2]*.97)]),pts=c.getPoints(20);curves.push(c);for(let j=0;j<20;j++)lp2.push(pts[j].x,pts[j].y,pts[j].z,pts[j+1].x,pts[j+1].y,pts[j+1].z)}
  const lg=new T3.BufferGeometry();lg.setAttribute('position',new T3.Float32BufferAttribute(lp2,3));core.add(new T3.LineSegments(lg,MT.lm(0xA9B887,.3)));
  const NF=140,fd=Array.from({length:NF},()=>({c:curves[Math.floor(Math.random()*curves.length)],f:Math.random(),sp:rnd(.15,.4)})),fp=new Float32Array(NF*3),fg=new T3.BufferGeometry();fg.setAttribute('position',new T3.BufferAttribute(fp,3));
  core.add(new T3.Points(fg,new T3.PointsMaterial({color:0xE8E9DF,size:.05,transparent:true,opacity:.95,blending:T3.AdditiveBlending,depthWrite:false})));
  // signals travelling over the surface
  const NS=30,sg=Array.from({length:NS},()=>({d:rd(),ax:rd().normalize(),sp:rnd(.25,.7)*(Math.random()<.5?-1:1)})),sp2=new Float32Array(NS*3),sgm=new T3.BufferGeometry();sgm.setAttribute('position',new T3.BufferAttribute(sp2,3));
  core.add(new T3.Points(sgm,new T3.PointsMaterial({color:0xE8E9DF,size:.085,transparent:true,opacity:1,blending:T3.AdditiveBlending,depthWrite:false})));
  const hl=halo(g,200,1.3,-.9,1.3),stage=makeStage(g,-.95,4.6,2.6,1.15);let last=0;
  g.userData.up=t=>{const dt=Math.min(.05,t-last);last=t;
    const ph=(t*1.1)%1,pu=Math.exp(-ph*6)+.5*Math.exp(-Math.pow((ph-.25)*9,2));M.uniforms.uP.value=pu;M.uniforms.uS.value=1-((t*.35)%1)*2;core.scale.setScalar(1+.015*pu);
    for(let i=0;i<NF;i++){const q=fd[i];q.f+=q.sp*dt;if(q.f>=1){q.f=0;q.c=curves[Math.floor(Math.random()*curves.length)]}const p=q.c.getPoint(q.f);fp[i*3]=p.x;fp[i*3+1]=p.y;fp[i*3+2]=p.z}fg.attributes.position.needsUpdate=true;
    for(let i=0;i<NS;i++){const s=sg[i];s.d.applyAxisAngle(s.ax,s.sp*dt).normalize();const r=BP(s.d.x,Math.max(s.d.y,-.25),s.d.z);sp2[i*3]=r[0]*1.02;sp2[i*3+1]=r[1]*1.02;sp2[i*3+2]=r[2]*1.02}sgm.attributes.position.needsUpdate=true;
    hl(t);stage(t)};
  return g};

const buildHeart=()=>{
  const g=new T3.Group(),core=new T3.Group(),fl=[],GLh=FRES();core.position.y=.15;g.add(core);g.userData.core=core;
  const h=at(heartGeom(),MT.hot);core.add(h);const sh=at(heartGeom(),GLh,null,[1.14,1.14,1.14]);core.add(sh);
  [[[.1,.3,0],[.2,.75,-.1],[.45,1,-.15],[.7,.9,-.2]],[[-.2,.33,0],[-.45,.7,.05],[-.7,.95,.1]],[[.35,-.2,0],[.6,-.5,-.05],[.45,-.9,-.1]]].forEach(p=>{const t=tube(p,.06,MT.solid);core.add(t.mesh);fl.push(t.curve)});
  const cor=[];for(let k=0;k<=30;k++){const th=k/30*6.283;cor.push([.82*Math.sin(th),.5*Math.cos(th)-.25,.28*Math.cos(th*2)])}core.add(tube(cor,.02,MT.hot).mesh);
  const dts=dots(core,fl,3),hl=halo(g,160,1.1,-.9,1.2),stage=makeStage(g,-1.2,4.2,2.4,.95);
  g.userData.up=t=>{const ph=(t*1.1)%1,pulse=Math.exp(-ph*10)+.6*Math.exp(-Math.pow((ph-.22)*11,2));h.scale.setScalar(1+.08*pulse);sh.scale.setScalar(1.14+.08*pulse);
    const sy=-1+((t*.3)%1)*2.1;GLh.uniforms.uT.value=(sy+core.position.y)*g.scale.y+g.position.y;
    dts.forEach(d=>d.m.position.copy(d.c.getPointAt((t*.25+d.o)%1)));hl(t);stage(t)};
  return g};

const M3={body:buildBody(),brain:buildBrain(),heart:buildHeart()};
let cur3=null,enter=0,spin=0,px=0,py=0,tx=0,ty=0;
const resize3=()=>{ren.setSize(innerWidth,innerHeight,false);if(comp)comp.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};
resize3();addEventListener('resize',resize3);
addEventListener('pointermove',e=>{tx=e.clientX/innerWidth-.5;ty=e.clientY/innerHeight-.5});
window.set3D=function(){const k=!DB.cur?'body':cur=='dashboard'?'brain':cur=='live'?'heart':'body';if(cur3&&cur3.userData.key==k)return;if(cur3)scene.remove(cur3);cur3=M3[k];cur3.userData.key=k;scene.add(cur3);bgp.visible=true;enter=0};

const frame=now=>{
  const t=now/1000;
  if(cur3){
    enter=Math.min(1,enter+.025);const e=1-Math.pow(1-enter,3);
    if(!RM())spin+=.0035;
    px+=(tx*.6-px)*.04;py+=(ty*.4-py)*.04;
    const bd=cur3.userData.key=='body',co=cur3.userData.core;cur3.rotation.y=bd?Math.sin(t*.35)*.3+px*.3:co?px*.3:spin+px*.3;if(co)co.rotation.y=spin;
    cur3.scale.setScalar((bd?.9:.95)*(.55+.45*e));
    const LP=innerWidth<900&&innerHeight>innerWidth;const want=!DB.cur?(LP?0:-cam.aspect*1.275):0;cur3.position.x+=(want-cur3.position.x)*.06;
    cam.position.x=px*.5;cam.position.y=(bd?1.2:.9)-py*.5;cam.lookAt(0,bd?-.15:-.2,0);
    if(!RM())cur3.userData.up(t);
  }
  (comp&&cur3)?comp.render():ren.render(scene,cam);requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
}
const AI={mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'};
const ai=(n,s=18)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${AI[n]}</svg>`;
const setAM=m=>{AM=m;amsg('');render()};
const togglePw=b=>{const i=b.parentElement.querySelector('input');i.type=i.type=='password'?'text':'password'};
const authPage=()=>`<section class="sx"><div class="lpanel"><span class="lbadge"><i></i>Live monitoring</span><h2>Welcome back</h2><p class="lp">Early warning of postoperative delirium, from low-cost sensors and a laptop webcam. A screening aid, not a diagnosis.</p></div>
<div class="fpanel"><p class="ftag">Smarter monitoring.<br>Healthier tomorrows.</p><div class="fcard"><div class="brand"><span class="mark">${LOGO}</span>DeliriumWatch Lite</div>
<h2 class="fh">${AM=='login'?'Sign in to your account':'Create your account'}</h2>
<p class="fsub">${AM=='login'?`Don’t have an account? <button class="link" onclick="setAM('register')">Sign up for free</button>`:`Already have an account? <button class="link" onclick="setAM('login')">Sign in</button>`}</p>
<form onsubmit="authSubmit(event)">
${AM=='register'?`<label class="fl">Full name<span class="fi">${ai('user')}<input id="rn" required placeholder="Enter your name"></span></label>`:''}
<label class="fl">Email address<span class="fi">${ai('mail')}<input id="em" type="email" required placeholder="you@example.com" value="${REM?REM.email:''}"></span></label>
<label class="fl">Password<span class="fi">${ai('lock')}<input id="pw" type="password" required minlength="6" value="${REM?REM.pw:''}" placeholder="At least 6 characters"><button type="button" class="eye" onclick="togglePw(this)" aria-label="Show or hide password">${ai('eye')}</button></span></label>
${AM=='login'?`<div class="frow"><label class="chk"><input type="checkbox" id="rm"${REM?' checked':''}> Remember me</label><button type="button" class="link" onclick="amsg('Password reset is not connected in this preview.')">Forgot password?</button></div>`:''}
<p id="amsg" class="msg" role="status"></p>
<button class="btn w big">${AM=='login'?'Sign in':'Create account'} ${ai('arrow')}</button>
</form>
<div class="or">or</div>
<button class="btn ol w big" onclick="googleSignIn()"><b class="gg">G</b> Continue with Google</button>
<p id="gmsg" class="msg"></p>
${AM=='login'?`<p class="mute small demo">Demo account: demo@example.com, password demo123</p>`:''}
</div></div></section>`;
addEventListener('hashchange',render);
render();
syncPull();
addEventListener('visibilitychange',()=>{if(!document.hidden)syncPull()});
addEventListener('pagehide',()=>{if(SYNC_T)syncFlush()});

// Design picker: many switchable looks (light and dark) plus an Animated / Still switch, remembered in this browser
(()=>{
  const UIS=[
    ['navy','Navy and white','Navy #1E3A8A on white. Soft blue glow, dotted grid.','#F4F7FD','#1E3A8A','rgba(30,58,138,.28)','rgba(90,130,230,.3)','drift 9s ease-in-out infinite alternate',0],
    ['clean','Clinical light','White and teal for bright wards.','#E9F1F0','#0E7C86','rgba(14,124,134,.25)','rgba(90,170,160,.25)','drift 9s ease-in-out infinite alternate',0],
    ['sky','Sky light','Soft sky blue. Light bands flow sideways.','#EAF6FD','#0284C7','rgba(2,132,199,.3)','rgba(56,189,248,.3)','flow 6s ease-in-out infinite alternate',1],
    ['mint','Fresh mint','Calm green on white. The glow rises.','#E7F8F0','#059669','rgba(5,150,105,.3)','rgba(52,211,153,.3)','rise 7s ease-in-out infinite alternate',1],
    ['lavender','Lavender light','Soft violet on white. Colour blobs turn slowly.','#F1EEFF','#6D28D9','rgba(109,40,217,.28)','rgba(167,139,250,.35)','swirl 16s linear infinite',1],
    ['sand','Warm sand','Warm amber on cream. The glow breathes.','#FBF1E0','#B45309','rgba(180,83,9,.28)','rgba(245,158,11,.3)','glow 3s ease-in-out infinite',1],
    ['paper','Paper (still)','Plain white and charcoal. No glow animation.','#FAFAFA','#1F2937','rgba(0,0,0,.05)','rgba(0,0,0,.03)','none',1],
    ['night','Ward night','Green and sage. Slow drifting glow.','#0E1510','#A9B887','rgba(169,184,135,.4)','rgba(120,160,110,.3)','drift 9s ease-in-out infinite alternate',0],
    ['ocean','Ocean pulse','Deep blue and cyan. Light bands flow sideways.','#07121F','#5CC8E8','rgba(40,150,210,.55)','rgba(30,200,200,.35)','flow 6s ease-in-out infinite alternate',0],
    ['aurora','Aurora','Violet and teal. Colour blobs turn slowly.','#0F0B1F','#B79CFF','rgba(150,100,255,.6)','rgba(40,210,190,.4)','swirl 16s linear infinite',0],
    ['ember','Sunrise','Warm amber on brown. The glow breathes.','#160D09','#F2A65A','rgba(255,150,70,.55)','rgba(255,90,70,.35)','glow 3s ease-in-out infinite',0],
    ['rose','Rose quartz','Soft pink on deep plum. The glow breathes.','#1A0B13','#F48FB1','rgba(244,143,177,.5)','rgba(190,90,200,.35)','glow 3s ease-in-out infinite',0],
    ['forest','Deep forest','Bright green on near black. The glow rises.','#07140D','#4ADE80','rgba(74,222,128,.45)','rgba(20,160,110,.35)','rise 7s ease-in-out infinite alternate',0],
    ['gold','Midnight gold','Gold on charcoal. The glow breathes.','#0F0D08','#E6C264','rgba(230,194,100,.45)','rgba(200,140,40,.3)','glow 3s ease-in-out infinite',0],
    ['slate','Slate blue','Cool steel blue. Slow sway.','#0F172A','#7DA0DC','rgba(125,160,220,.45)','rgba(90,120,200,.3)','sway 12s ease-in-out infinite alternate',0],
    ['tealnight','Teal night','Aqua on deep teal. Light bands flow sideways.','#04161A','#2DD4BF','rgba(45,212,191,.45)','rgba(20,140,170,.35)','flow 6s ease-in-out infinite alternate',0],
    ['graphite','Graphite focus','Neutral grey. No glow animation.','#101214','#C8D0DC','rgba(200,208,220,.08)','rgba(200,208,220,.05)','none',0],
    ['oled','OLED black','Pure black with light blue. No glow animation.','#000000','#78C8FF','rgba(120,200,255,.08)','rgba(120,200,255,.04)','none',0]];
  const LIGHT=['navy','clean','sky','mint','lavender','sand','paper'];
  let mot='on';try{mot=localStorage.getItem('dwl-motion')||(matchMedia('(prefers-reduced-motion: reduce)').matches?'off':'on')}catch(e){}
  const tell=()=>dispatchEvent(new Event('dwl-motion'));
  const setMotion=m=>{mot=m=='off'?'off':'on';document.documentElement.setAttribute('data-motion',mot);try{localStorage.setItem('dwl-motion',mot)}catch(e){}paint();tell()};
  let cur='navy';try{cur=localStorage.getItem('dwl-ui')||'navy'}catch(e){}
  if(!UIS.some(u=>u[0]==cur))cur='navy';
  const apply=k=>{cur=k;const h=document.documentElement;h.setAttribute('data-ui',k);if(UIS.find(u=>u[0]==k)[8])h.setAttribute('data-lt','1');else h.removeAttribute('data-lt');try{localStorage.setItem('dwl-ui',k)}catch(e){}paint();tell()};
  const btn=document.createElement('button'),pan=document.createElement('div');
  btn.id='uibtn';btn.type='button';btn.setAttribute('aria-haspopup','true');btn.innerHTML='<i></i>Designs';
  pan.id='uipan';pan.hidden=true;pan.setAttribute('role','dialog');pan.setAttribute('aria-label','Choose a design');
  const tile=([k,n,d,bg,ac,g1,g2,an])=>`<button type="button" class="uit${k==cur?' on':''}" data-k="${k}" style="--pb:${bg};--pa:${ac};--pg:${g1};--pg2:${g2};--pan:${an}"><div class="upv"><em></em><u></u><svg viewBox="0 0 200 30" preserveAspectRatio="none"><path pathLength="1" d="M0 18 L50 18 L58 18 L64 4 L72 28 L80 14 L86 18 L130 18 L138 18 L144 8 L152 24 L158 18 L200 18"/></svg></div><b>${n}</b><span>${d}</span></button>`;
  function paint(){
    pan.innerHTML='<h4>Choose a design. It changes straight away.</h4>'
      +`<div class="umo" role="group" aria-label="Background animation"><span>Background</span><button type="button" data-m="on" class="${mot=='on'?'on':''}">Animated</button><button type="button" data-m="off" class="${mot=='off'?'on':''}">Still</button></div>`
      +'<h5>Light designs</h5>'+UIS.filter(u=>LIGHT.includes(u[0])).map(tile).join('')
      +'<h5>Dark designs</h5>'+UIS.filter(u=>!LIGHT.includes(u[0])).map(tile).join('');
  }
  pan.addEventListener('click',e=>{const m=e.target.closest('[data-m]');if(m)return setMotion(m.dataset.m);const b=e.target.closest('.uit');if(b)apply(b.dataset.k)});
  btn.addEventListener('click',()=>{pan.hidden=!pan.hidden});
  addEventListener('keydown',e=>{if(e.key=='Escape')pan.hidden=true});
  document.addEventListener('pointerdown',e=>{if(!pan.hidden&&!pan.contains(e.target)&&!btn.contains(e.target))pan.hidden=true});
  document.documentElement.setAttribute('data-motion',mot);document.body.append(pan,btn);apply(cur);
})();
