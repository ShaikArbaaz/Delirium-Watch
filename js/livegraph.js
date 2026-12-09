// Live prediction page background: an animated graph (scrolling ECG trace, SpO2 wave, risk trend, bars).
// Shown only while the Live prediction page is open. Colours follow the chosen design.
(function(){
  const dpr=Math.min(window.devicePixelRatio||1,2);
  const cv=document.createElement('canvas');cv.id='lgraph';cv.setAttribute('aria-hidden','true');
  document.body.insertBefore(cv,document.body.firstChild);
  const x=cv.getContext('2d');
  let run=false,col='92,200,232',fr=0;
  const fit=()=>{cv.width=Math.round(innerWidth*dpr);cv.height=Math.round(innerHeight*dpr)};
  addEventListener('resize',fit);fit();
  const g=(p,c,w)=>Math.exp(-Math.pow((p-c)/w,2));
  const ecg=p=>.1*g(p,.18,.04)-.14*g(p,.30,.012)+1*g(p,.33,.012)-.26*g(p,.365,.012)+.22*g(p,.62,.06);
  const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.getAttribute('data-motion')=='off';
  let raf=0;
  function draw(t){
    const W=cv.width,H=cv.height,u=dpr;
    if(fr++%30==0){const v=getComputedStyle(document.documentElement).getPropertyValue('--sr').trim();if(v)col=v}
    x.clearRect(0,0,W,H);
    const C=a=>'rgba('+col+','+a+')';
    // grid, moving slowly to the left
    x.lineWidth=1*u;x.strokeStyle=C(.09);x.beginPath();
    const gs=90*u,off=(t*18*u)%gs;
    for(let gx=-off;gx<W;gx+=gs){x.moveTo(gx,0);x.lineTo(gx,H)}
    for(let i=1;i<8;i++){x.moveTo(0,H*i/8);x.lineTo(W,H*i/8)}
    x.stroke();
    // bars along the bottom
    const n=48,bw=W/n;
    for(let i=0;i<n;i++){
      const h=H*.16*(.35+.35*Math.sin(t*1.1+i*.45)+.3*Math.sin(t*.7+i*.17));
      x.fillStyle=C(.07+.05*Math.sin(t+i*.3));x.fillRect(i*bw+bw*.18,H-h,bw*.64,h);
    }
    // risk trend with filled area
    const ty=H*.80,step=6*u;
    const trend=px=>ty-H*.07*(Math.sin(px/W*7+t*.5)+.6*Math.sin(px/W*17-t*.8)+.3*Math.sin(px/W*31+t*1.3));
    x.beginPath();x.moveTo(0,H);
    for(let px=0;px<=W+step;px+=step)x.lineTo(px,trend(px));
    x.lineTo(W,H);x.closePath();
    const gr=x.createLinearGradient(0,ty-H*.12,0,H);gr.addColorStop(0,C(.20));gr.addColorStop(1,C(0));
    x.fillStyle=gr;x.fill();
    x.beginPath();for(let px=0;px<=W+step;px+=step){px?x.lineTo(px,trend(px)):x.moveTo(px,trend(px))}
    x.strokeStyle=C(.55);x.lineWidth=2*u;x.stroke();
    for(let k=0;k<7;k++){const px=((k/7*W+t*30*u)%W);x.beginPath();x.arc(px,trend(px),3.5*u,0,6.283);x.fillStyle=C(.8);x.fill()}
    // SpO2-style smooth wave
    const my=H*.58;
    x.beginPath();
    for(let px=0;px<=W+step;px+=step){const y=my-H*.05*(Math.sin(px/W*14-t*2.2)+.35*Math.sin(px/W*29-t*3.1));px?x.lineTo(px,y):x.moveTo(px,y)}
    x.strokeStyle=C(.32);x.lineWidth=1.6*u;x.stroke();
    // ECG trace
    const ey=H*.33,amp=H*.16,beat=W/4.2;
    x.beginPath();
    for(let px=0;px<=W+4*u;px+=4*u){
      const p=(((px/beat)-t*.55)%1+1)%1,y=ey-ecg(p)*amp;
      px?x.lineTo(px,y):x.moveTo(px,y);
    }
    x.shadowColor=C(.9);x.shadowBlur=14*u;x.strokeStyle=C(.85);x.lineWidth=2.4*u;x.lineJoin='round';x.stroke();
    x.shadowBlur=0;
    // sweeping cursor with a dot riding the ECG line
    const sx=((t*.12)%1)*W,sp=(((sx/beat)-t*.55)%1+1)%1,sy=ey-ecg(sp)*amp;
    const sg=x.createLinearGradient(sx-120*u,0,sx,0);sg.addColorStop(0,C(0));sg.addColorStop(1,C(.16));
    x.fillStyle=sg;x.fillRect(sx-120*u,0,120*u,H);
    x.beginPath();x.moveTo(sx,0);x.lineTo(sx,H);x.strokeStyle=C(.35);x.lineWidth=1*u;x.stroke();
    x.beginPath();x.arc(sx,sy,6*u,0,6.283);x.fillStyle=C(1);x.shadowColor=C(1);x.shadowBlur=18*u;x.fill();x.shadowBlur=0;
  }
  function frame(ms){if(!run)return;draw(ms/1000);raf=reduce()?0:requestAnimationFrame(frame)}
  function start(){cancelAnimationFrame(raf);raf=0;fr=0;if(!run)return;if(reduce())draw(2);else raf=requestAnimationFrame(frame)}
  window.liveBg=function(on){const was=run;run=!!on;if(run&&!was)start();else if(!run)cancelAnimationFrame(raf)};
  addEventListener('dwl-motion',start); // design or Animated/Still changed: recolour, then animate or hold still
  liveBg(document.body.classList.contains('live'));
  window.__lgraphDraw=draw;
})();
