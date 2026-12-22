'use strict';
function clock(t){
  return String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0');
}
function mirrors(gt){
  return [[.8,0,.2,.207],[0,.395,.126,.305]];
}
function cockpit(c,img,g,o,W,H){
  c.clearRect(0,0,W,H);
  const gt=o.car, dash=gt?img.gt:img.dash, wheel=gt?img.gtwheel:img.wheel;
  const accent=gt?'#81d6ff':'#ff922f';
  function line(x,y,r,a,width,color,inner=0){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x+inner*Math.cos(a),y+inner*Math.sin(a));
    c.lineTo(x+r*Math.cos(a),y+r*Math.sin(a));c.stroke();
  }
  function text(s,x,y,size,color='#fff',align='center',style='bold'){
    c.fillStyle=color;c.font=style+' '+size+'px Arial, sans-serif';c.textAlign=align;c.fillText(s,x,y);
  }
  function disk(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  function panel(x,y,w,h,r){
    c.fillStyle='rgba(4,10,19,.67)';c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  const shade=c.createLinearGradient(0,0,0,H*.53);
  shade.addColorStop(0,'#0c182d87');shade.addColorStop(.55,'#1b243400');shade.addColorStop(1,'#ffb87b11');
  c.fillStyle=shade;c.fillRect(0,0,W,H*.53);
  c.drawImage(dash,0,0,1860,400,0,0,W,.61*H);
  c.drawImage(dash,0,400,1860,dash.height-400,0,.61*H-1,W,.45*H+1);
  function dial(x,y,r,frac,rpm){
    disk(x,y,r,'#090b0f');
    const end=rpm?8:32;
    for(let i=0;i<=end*2;i++){
      const a=2.4+4.62*i/(end*2),ink=rpm&&i>=14?'#ff3e2c':gt?'#e1efff':accent;
      const major=i%(rpm?2:8)===0;
      line(x,y,r*.97,a,r*(major?.024:.013),ink,r*(major?.83:.90));
      if(major)text(rpm?i/2:i*5,x+Math.cos(a)*r*.69,y+Math.sin(a)*r*.69+r*.08,r*.196,ink);
    }
    text(rpm?'×1000':'km/h',x,y+r*.48,r*.14,accent);
    line(x,y,r*.93,2.4+4.62*frac,r*.042,'#ff4a1f',-r*.16);
    disk(x,y,r*.105,'#262731');
  }
  const y=H*(gt?.735:.715);
  dial(W*(gt?.409:.412),y,.049*W,g.v*3.6/320,false);
  dial(W*(gt?.562:.531),y,.049*W,g.rpm/8000,true);
  function gps(x,y,size){
    c.save();c.translate(x,y);
    c.beginPath();c.rect(-size*.51,-.22*size,size*1.02,size*.45);c.clip();
    c.fillStyle='#0d192a';c.fillRect(-size,-size,2*size,2*size);
    c.strokeStyle='#233249';c.lineWidth=1;
    for(let i=-8;i<9;i++){
      c.beginPath();c.moveTo(-size,i*size*.075);c.lineTo(size,i*size*.075);c.stroke();
      c.beginPath();c.moveTo(i*size*.075,-size);c.lineTo(i*size*.075,size);c.stroke();
    }
    c.beginPath();
    for(let i=-60;i<400;i+=4)c.lineTo((curve(g.z+i,o.track)-curve(g.z,o.track)-g.x)*size*.003,size*(.12-i*.0014));
    c.lineWidth=.024*size;c.strokeStyle='#55cfff';c.stroke();
    disk(0,size*.12,size*.028,'#fff');disk(0,size*.12,size*.019,'#ff5124');
    text(o.track?'A2  /  ALPS':'C1  /  TOKYO',-size*.44,-size*.118,size*.055,'#fff','left');
    c.restore();
  }
  if(gt)gps(W*.78,H*.649,W*.152);
  if(!gt){
    // Shift linkage and the illuminated gear indicator in the radio display.
    const sx=(Math.floor((g.gear-1)/2)-1)*W*.006;
    const sy=(g.gear%2?-.009:.009)*H*(1-Math.min(1,g.cut/.22));
    c.drawImage(dash,1502,722,125,123,W*.8075+sx,H*.936+sy,W*.067,H*.125);
    c.fillStyle='#180d07';c.fillRect(W*.701,H*.825,W*.097,H*.032);
    text((o.box?'MT  ':'AT  ')+g.gear+'    '+Math.round(g.rpm)+' RPM',W*.749,H*.85,H*.021,accent);
  }
  const wx=W*(gt?.483:.471),wy=.858*H+g.bob*H*.15;
  const side=Math.min(H*.624,W*.355),angle=g.steer*.94;
  // Wrist anchors turn around the steering column, elbows stay low in the seat.
  for(const s of [-1,1]){
    const a=side*(gt?.455:.425)*s,b=side*(gt?.31:.24);
    const x=wx+a*Math.cos(angle)-b*Math.sin(angle),y=wy+a*Math.sin(angle)+b*Math.cos(angle);
    const ex=wx+s*.67*side,ey=H*1.27;
    const dist=Math.hypot(ex-x,ey-y);
    c.save();c.translate(x,y);c.rotate(Math.atan2(ey-y,ex-x)-Math.PI/2);
    const width=side*.069,grad=c.createLinearGradient(-width*1.5,0,width*1.5,0);
    ['#05060a','#19202a','#303740','#131b27','#070a11'].forEach((col,i)=>grad.addColorStop(i/4,col));
    c.fillStyle=grad;c.beginPath();c.moveTo(-width,0);c.lineTo(width,0);c.lineTo(width*1.72,dist);
    c.lineTo(-width*1.72,dist);c.fill();
    c.fillStyle=gt?'#284996':'#c44c17';c.fillRect(s*width*.75,0,width*.115,dist);c.restore();
  }
  c.save();c.translate(wx,wy);c.rotate(angle);
  c.drawImage(wheel,-side*.5,-side*.5,side,side);c.restore();
  if(g.impact>.44){
    c.fillStyle='rgba(255,60,10,'+(g.impact-.44)*.42+')';c.fillRect(0,0,W,H);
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
    text(matchMedia('(pointer:coarse)').matches?'НАЖМИ НА ГАЗ':'ГАЗ  W   /   РУЛЬ  A  D   /   ТОРМОЗ  S',cx,top+69,17);
  }
  c.restore();
}
