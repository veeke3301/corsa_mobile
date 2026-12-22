'use strict';
function clock(t){
  return String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0');
}
function paintDisplay(tablet,g,o){
  const c=tablet.getContext('2d');
  c.fillStyle=o.car?'#0c1828':'#140e0b';c.fillRect(0,0,960,230);
  if(!o.car){
    c.fillStyle='#ffae4d';c.font='bold 116px Arial';c.fillText((o.box?'M':'D')+g.gear+'    '+Math.round(g.rpm)+' RPM',52,157);return;
  }
  c.strokeStyle='#26344b';c.lineWidth=2;
  for(let i=0;i<20;i++){c.beginPath();c.moveTo(i*48,0);c.lineTo(i*48-75,230);c.stroke()}
  const x=d=>643+(curve(g.z+d,o.track)-curve(g.z,o.track)-g.x)*2.3;
  c.beginPath();for(let d=-110;d<450;d+=4)c.lineTo(x(d),168-d*.49);
  c.lineWidth=15;c.strokeStyle='#52bafa';c.stroke();
  c.beginPath();c.arc(x(0),168,18,0,TAU);c.fillStyle='#ff722b';c.fill();
  c.fillStyle='#e3f2ff';c.font='bold 56px Arial';c.fillText(o.track?'A2  ALPS':'C1  TOKYO',44,87);
  c.fillStyle='#72d3ff';c.font='45px Arial';c.fillText((g.z/1000).toFixed(2)+' km',44,157);
}
function atmosphere(c,g,o,W,H){
  c.save();
  c.globalCompositeOperation='lighter';
  function bloom(x,y,r,color,strength){
    const glow=c.createRadialGradient(x,y,0,x,y,r);
    for(const [u,a] of [[0,1],[.12,.51],[.38,.14],[1,0]])glow.addColorStop(u,'rgba('+color+','+a*strength+')');
    c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r);
  }
  if(!o.weather&&!o.track){
    bloom(W*g.sunX,H*g.sunY,W*.265,'255,138,51',g.sun*.4);
    bloom(W*(.74-g.sunX*.38),H*.456,W*.043,'255,143,54',g.sun*.08);
  }
  for(const [x,y,size,red] of g.glows){
    if(y<.17&&x>.802||y>.5&&x<.14)continue;
    const r=Math.max(2,Math.min(W*.095,W*size));
    bloom(x*W,y*H,r,red?'255,24,7':'255,170,66',o.weather?.63:.19);
  }
  c.restore();
  const vignette=c.createRadialGradient(W/2,H*.405,W*.205,W/2,H*.46,W*.581);
  vignette.addColorStop(0,'#00000000');vignette.addColorStop(1,'#04071480');
  c.fillStyle=vignette;c.fillRect(0,0,W,H);
  if(o.weather!==2)return;
  c.save();c.scale(W,H);
  // Two overlapping swept areas, individual droplets reappear after each pass.
  c.beginPath();c.moveTo(.185,0);c.lineTo(.79,0);c.lineTo(.81,.184);c.lineTo(1,.187);
  c.lineTo(1,.549);c.lineTo(.598,.52);c.lineTo(.526,.478);c.lineTo(.378,.479);c.lineTo(.257,.549);c.clip();
  const phase=g.time*(3.52+g.v*.0015),angle=.035+1.16*(1-Math.cos(phase));
  const rand=i=>{const a=Math.sin(i*17.248)*7153.94;return a-Math.floor(a)};
  for(let i=1;i<470;i++){
    const x=rand(i),y=(rand(i+822)+g.time*(.019+rand(i+53)*.046))%.59;
    const r=.00042+.00142*rand(i+739);
    const swept=[.53,.929].some(px=>{
      const dx=2*(px-x),dy=.56-y;
      const a=Math.atan2(dy,dx);
      return Math.hypot(dx,dy)<.59&&Math.abs(a-angle)<.22+rand(i+283)*.86;
    });
    if(swept||rand(228+i)>.75+.24*Math.cos(phase))continue;
    c.fillStyle='#02152a80';c.beginPath();c.ellipse(x,y,r,r*2.7,0,0,TAU);c.fill();
    c.fillStyle='rgba(194,226,255,.52)';c.fillRect(x-r*.74,y+r*.48,r*1.35,r*1.45);
  }
  c.lineWidth=.00064;c.strokeStyle='#b8ddff32';c.beginPath();
  for(let i=1;i<85;i++){
    const x=rand(i+778),y=(rand(i+235)+g.time*(1.3+rand(i)))%.6;
    c.moveTo(x,y);c.lineTo(x+(x-.5)*g.v*.0005,y+.022);
  }
  c.stroke();
  for(const px of [.53,.929]){
    c.beginPath();c.moveTo(px,.537);c.lineTo(px-.095*Math.cos(angle),.537-.19*Math.sin(angle));
    c.lineTo(px-.295*Math.cos(angle),.537-.59*Math.sin(angle));
    c.lineWidth=.007;c.strokeStyle='#080e18';c.stroke();c.lineWidth=.0011;c.strokeStyle='#6b7480';c.stroke();
  }
  c.restore();
}
function cockpit(c,img,g,o,W,H){
  c.clearRect(0,0,W,H);
  const gt=o.car;
  atmosphere(c,g,o,W,H);
  if(g.impact>.44){
    c.fillStyle='rgba(255,60,10,'+(g.impact-.44)*.42+')';c.fillRect(0,0,W,H);
  }
  if(o.clean&&g.started)return;
  function text(s,x,y,size,color='#fff',align='center',style='bold'){
    c.fillStyle=color;c.font=style+' '+size+'px Arial, sans-serif';c.textAlign=align;c.fillText(s,x,y);
  }
  function disk(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  function panel(x,y,w,h,r){
    c.fillStyle='rgba(4,10,19,.58)';c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }

  // Instrument overlay sized independently from the dashboard artwork.
  const u=Math.min(W/1800,H/900);
  c.save();c.scale(u,u);
  const right=W/u*.785,top=H/u*.042;
  panel(right-264,top,264,121,16);
  text(Math.round(g.v*3.6),right-102,top+76,76,'white','right','italic 900');
  text('КМ/Ч',right-95,top+74,14,'#cbd2dc','left');
  text(g.gear,right-37,top+56,50,g.cut?'#fff':'#ff6428','center','italic 900');
  text(o.box?'MT':'AT',right-32,top+79,15);
  for(let i=0;i<24;i++){
    const on=i<g.rpm/(gt?7200:8000)*24;
    c.fillStyle=on?(i>19?'#f33b21':i>15?'#ff9b40':'#fff'):'#ffffff34';
    c.fillRect(right-244+i*9.5,top+95,7,10);
  }
  const lx=W/u*.03+94;
  panel(lx,top,240,78,15);
  text(o.mode?clock(g.elapsed):(g.z/1000).toFixed(2)+' КМ',lx+18,top+36,31,'white','left','italic bold');
  text(o.mode?'ДО ФИНИША   '+Math.ceil(5000-g.z)+' М':'ОБГОНЫ    '+g.passes,lx+20,top+62,17,'#d7e3eb','left');
  if(o.mode){
    c.fillStyle='#fff4';c.fillRect(W/u*.36,top+18,W/u*.23,5);
    c.fillStyle='#ff5a14';c.fillRect(W/u*.36,top+18,W/u*.23*g.z/5000,5);
  }
  if(!gt){
    c.save();
    c.translate(W/u*.061,top+182);
    disk(0,0,74,'#0c141d77');
    c.beginPath();c.arc(0,0,73,0,Math.PI*2);c.clip();
    for(const width of [10,4]){
      c.beginPath();
      for(let d=-100;d<385;d+=5){
        const offset=curve(g.z+d,o.track)-curve(g.z,o.track)-g.x;
        c.lineTo(offset*.57,31-d*.33);
      }
      c.lineWidth=width;c.strokeStyle=width===10?'#131a23aa':'#f1f3f6';c.stroke();
    }
    c.fillStyle='#ff5a1b';c.beginPath();c.moveTo(0,13);c.lineTo(13,44);c.lineTo(0,38);c.lineTo(-13,44);c.fill();
    c.restore();
  }
  const cx=W/u*.5;
  if(g.ttl>0){
    c.globalAlpha=Math.min(1,g.ttl*3);panel(cx-150,top+36,300,49,10);
    text(g.notice,cx,top+69,23,'#fff');
  }else if(!g.started){
    panel(cx-166,top+36,332,51,10);
    text(matchMedia('(pointer:coarse)').matches?'ГАЗ СПРАВА   ·   СВАЙП ДЛЯ ОБЗОРА':'ГАЗ  W   /   РУЛЬ  A  D   /   ТОРМОЗ  S',cx,top+69,17);
  }
  c.restore();
}
