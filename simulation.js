'use strict';
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const limits=[[0,64,108,158,208,248,283],[0,71,113,159,205,247,283,320]];
function traffic(g,o) {
  g.cars=[];
  if(!o.trafficMode)return;
  const lanes=o.track?2:3;
  const gap=o.trafficMode===2?78:142;
  for(let lane=0;lane<lanes;lane++){
    const v=(o.track?24:31)-lane*3;
    const count=Math.ceil(510/gap);
    for(let i=0;i<count;i++){
      const dz=(lane===0?36:lane===1?61:21)+i*gap;
      const z=g.z+(i===count-1?dz-count*gap:dz);
      g.cars.push({x:(lane-(lanes-1)/2)*3.7,z,v,kind:(i+lane*3)%4,cycle:gap*count,passed:false,hit:false});
    }
  }
}
function initRun(o) {
  const g={x:o.track?-1.85:0,z:0,v:0,dx:0,yaw:0,steer:0,bob:0,pitch:0,rpm:900,gear:1,
    time:0,elapsed:0,cut:0,override:0,impact:0,skid:0,nearest:0,load:0,passes:0,top:0,
    hits:0,notice:'',ttl:0,started:false,finished:false};
  traffic(g,o);
  return g;
}
function notifyGame(g,text){g.notice=text;g.ttl=1.15}
function shift(g,o,delta,effect,manual=true){
  const max=limits[o.car],to=g.gear+delta;
  if(g.cut>0||to<1||to>=max.length)return;
  if(g.v*3.6>max[to]*1.04){notifyGame(g,'ВЫСОКИЕ ОБОРОТЫ');return}
  g.gear=to;g.cut=o.car?.135:.22;g.pitch-=.012;
  if(manual)g.override=2;
  effect('shift');
}
// Distances in metres, speed in m/s. Integrate with bounded substeps.
function advance(g,o,input,dt,effect){
  if(g.finished)return;
  g.time+=dt;
  for(const key of ['cut','override','impact','ttl'])g[key]=Math.max(0,g[key]-dt);
  const {gas,brake,steer}=input,max=limits[o.car],red=o.car?7200:8000;
  if(gas)g.started=true;
  if(g.started)g.elapsed+=dt;
  const kph=g.v*3.6;
  if(!o.box&&!g.override){
    if(kph>max[g.gear]*.94&&gas)shift(g,o,1,effect,false);
    else if(g.gear>1&&kph<max[g.gear-1]*.70)shift(g,o,-1,effect,false);
  }
  g.load+=((gas&&!brake?1:0)-g.load)*(1-Math.exp(-dt*12));
  const cap=max[g.gear],ratio=kph/cap;
  const force=(o.car?9.1:7.8)*(.82+.18*Math.sin(Math.PI*ratio))/(1+.205*(g.gear-1));
  const power=g.cut||ratio>=1?0:g.load*force;
  const drag=.32+.0004*g.v*g.v+(gas?0:.45);
  const accel=power-drag-(brake?12.4:0)-(ratio>1.015?4:0);
  g.v=Math.max(0,g.v+accel*dt);
  const rpm=Math.min(red*1.03,Math.max(900+g.load*1550,ratio*red));
  g.rpm+=(rpm-g.rpm)*(1-Math.exp(-dt*16));
  g.steer+=(steer-g.steer)*(1-Math.exp(-dt*(steer?8:12)));
  const bend=(heading(g.z+5,o.track)-heading(g.z-5,o.track))*.1;
  const lateral=g.steer*Math.min(g.v*.48,5.9)-bend*g.v*g.v*.16;
  g.dx+=(lateral-g.dx)*(1-Math.exp(-dt*8));
  g.yaw=g.dx/(g.v+17)*.72;
  g.x+=g.dx*dt;g.z+=g.v*dt;
  g.top=Math.max(g.top,g.v);
  g.skid=clamp((Math.abs(g.dx)*g.v/300+(brake?.7:0)-.5)*1.6,0,1)*Math.min(1,g.v/9);
  const rut=Math.abs(Math.abs((g.x+(o.track?5.55:7.4))%3.7-1.85)-.86);
  g.bob=Math.min(g.v/35,1)*(.004*Math.sin(g.z*1.63)+.005*Math.sin(g.z*.68)-.014*Math.exp(-rut*rut*18));
  g.pitch+=((g.v?accel*.002:0)-g.pitch)*(1-Math.exp(-dt*7));
  function hit(){
    if(g.impact)return;
    g.impact=.85;g.hits++;g.pitch=-.065;effect('hit');notifyGame(g,'КОНТАКТ');
  }
  const edge=(o.track?3.7:5.55)-.23;
  if(Math.abs(g.x)>edge){
    g.x=Math.sign(g.x)*(edge-.08);g.dx*=-.45;
    if(!g.impact&&g.v>3){g.v*=.74;hit()}
  }
  g.nearest=0;
  for(const c of g.cars){
    if(g.started)c.z+=c.v*dt;
    const dz=c.z-g.z,dx=Math.abs(c.x-g.x);
    if(dz< -100||dz>c.cycle-100){
      c.z+=dz<0?c.cycle:-c.cycle;c.hit=false;c.passed=false;
      c.kind=(c.kind+1)%4;continue;
    }
    if(dx<1.88&&dz<2.1&&dz> -6.6){
      if(dz>=0&&g.v>c.v){
        g.v=c.v*.84;c.z=g.z+2.18;c.hit=true;hit();
      }else if(dz<0&&dz> -5.8&&g.v>=c.v){
        g.x=c.x+(g.x>c.x?1:-1)*1.91;g.dx=0;
        if(!c.hit){g.v*=.91;c.hit=true;hit()}
      }else if(g.v<c.v&&dz<0)c.z=g.z-6.65;
    }
    g.nearest=Math.max(g.nearest,Math.max(0,1-Math.hypot(dx,dz)/12)*Math.min(1,Math.abs(c.v-g.v)/24));
    if(!c.passed&&dz< -6.6&&g.v>c.v){
      c.passed=true;
      if(!c.hit&&dz> -9){g.passes++;notifyGame(g,dx<2.6?'ВПРИТИРКУ  +1':'ОБГОН  +1')}
    }
  }
  if(o.mode&&g.z>=5000){g.z=5000;g.finished=true}
}
