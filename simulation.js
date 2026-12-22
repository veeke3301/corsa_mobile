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
      g.cars.push({x:(lane-(lanes-1)/2)*3.7,lane:(lane-(lanes-1)/2)*3.7,
        seed:i*13+lane*7,decide:z+98+(lane*83+i*54)%340,free:v+Math.sin(i*7+lane)*2,z,v,kind:(i+lane*3)%4,cycle:gap*count,passed:false,hit:false});
    }
  }
}
// Follow a slower vehicle and signal before a smooth, gap-checked lane change.
// Distances use the rear axle reference of the other cars.
function moveTraffic(g,o,dt){
  const limit=o.track?1.85:3.7;
  for(const c of g.cars){
    const rel=c.z-g.z;
    let desired=c.free+1.9*Math.sin(c.z*.011+c.seed);
    let room=Infinity;
    for(const lead of g.cars){
      if(lead===c||lead.z<=c.z||Math.abs(lead.x-c.x)>2.02)continue;
      const gap=lead.z-c.z;
      room=Math.min(room,gap);
      desired=Math.min(desired,lead.v+(gap-8-c.v*.72)*.75);
    }
    if(rel< -5&&Math.abs(g.x-c.x)<1.92){
      room=Math.min(room,-rel);
      desired=Math.min(desired,g.v+(-rel-8-.6*c.v)*.84);
    }
    if(!c.toLane && c.z>c.decide){
      c.decide=c.z+125+60*Math.sin(c.seed+c.z);
      const dir=c.lane>=limit-.01?-1:c.lane<=-limit+.01?1:(Math.cos(c.z)>0?1:-1);
      const target=c.lane+3.7*dir;
      const playerGap=rel>0?Math.max(31,4*(g.v-c.v)+14):26;
      const safe=Math.abs(rel)>playerGap && g.cars.every(a=>a===c||
        (Math.abs(a.x-target)>2.2&&a.toLane?.target!==target)||
        Math.abs(a.z-c.z)>Math.max(22,Math.abs(a.v-c.v)*4+12));
      if(safe&&(room<45||Math.cos(c.z*.031+c.seed)>.18))
        c.toLane={target,t:-.82,dir};
    }
    c.signal=0;
    if(c.toLane){
      const m=c.toLane;m.t+=dt;
      c.signal=m.dir;
      const t=clamp(m.t/3,0,1);
      c.x=mixLane(c.lane,m.target,t*t*(3-2*t));
      if(t>=1){c.lane=m.target;c.toLane=null;c.decide=c.z+195}
    }else c.x=c.lane+.065*Math.sin(c.z*.054+c.seed);
    c.braking=desired<c.v-1.6;
    c.v=clamp(c.v+clamp(desired-c.v,-7.8*dt,1.9*dt),0,43);
    c.z+=c.v*dt;
  }
}
function mixLane(a,b,t){return a+(b-a)*t}
function cruise(g){
  if(g.cruise>0){g.cruise=0;notifyGame(g,'КРУИЗ ВЫКЛЮЧЕН')}
  else if(g.v>8.3){g.cruise=g.v;notifyGame(g,'КРУИЗ   '+Math.round(g.v*3.6)+' КМ/Ч')}
  else notifyGame(g,'КРУИЗ ОТ 30 КМ/Ч');
}


function initRun(o) {
  const g={x:o.track?-1.85:0,z:0,v:0,dx:0,yaw:0,steer:0,bob:0,pitch:0,rpm:900,gear:1,
    cruise:0,spring:0,lean:0,look:0,nod:0,roll:0,sun:1,time:0,elapsed:0,cut:0,override:0,impact:0,skid:0,nearest:0,load:0,passes:0,top:0,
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
  const {brake,steer}=input,max=limits[o.car],red=o.car?7200:8000;
  if(input.gas)g.started=true;
  if(g.started)g.elapsed+=dt;
  if(brake)g.cruise=0;
  const gas=input.gas||g.cruise>g.v;
  const wet=o.weather===2;
  g.look+=((input.look||0)-g.look)*(1-Math.exp(-dt*7));
  g.nod+=((input.nod||0)-g.nod)*(1-Math.exp(-dt*7));
  g.sun+=((.62+.38*Math.tanh(Math.cos(g.z*(o.track?.38:.073))*2.5))-g.sun)*(1-Math.exp(-dt*12));
  const kph=g.v*3.6;
  if(!o.box&&!g.override){
    if(kph>max[g.gear]*.94&&gas)shift(g,o,1,effect,false);
    else if(g.gear>1&&kph<max[g.gear-1]*.70)shift(g,o,-1,effect,false);
  }
  const autoLoad=g.cruise?clamp((g.cruise-g.v)*.94+.28,0,1):0;
  const throttle=brake?0:input.gas?1:autoLoad;
  g.load+=(throttle-g.load)*(1-Math.exp(-dt*12));
  const cap=max[g.gear],ratio=kph/cap;
  const force=(o.car?9.1:7.8)*(.82+.18*Math.sin(Math.PI*ratio))/(1+.205*(g.gear-1));
  const power=g.cut||ratio>=1?0:g.load*force;
  const grade=(height(g.z+2,o.track)-height(g.z-2,o.track))*.25;
  const drag=.32+.0004*g.v*g.v+(gas?0:.45)+grade*9.81;
  const accel=Math.min(wet?6.4:10,power)-drag-(brake?(wet?8.7:12.4):0)-(ratio>1.015?4:0);
  g.v=Math.max(0,g.v+accel*dt);
  const rpm=Math.min(red*1.03,Math.max(900+g.load*1550,ratio*red));
  g.rpm+=(rpm-g.rpm)*(1-Math.exp(-dt*16));
  g.steer+=(steer-g.steer)*(1-Math.exp(-dt*(steer?8:12)));
  const bend=(heading(g.z+5,o.track)-heading(g.z-5,o.track))*.1;
  const lateral=g.steer*Math.min(g.v*.48,5.9)-bend*g.v*g.v*.16;
  const grip=wet?7.3:10.8;
  const response=clamp((lateral-g.dx)*(wet?5:7),-grip,grip);
  g.dx+=response*dt;
  if(g.v<2)g.dx=clamp(g.dx,-g.v*.54,g.v*.54);
  const transfer=clamp((lateral-g.dx)*.17+bend*g.v*g.v*.079,-1,1);
  g.roll+=(-transfer*.042-g.roll)*(1-Math.exp(-dt*5));
  g.lean+=(-transfer*.042-g.lean)*(1-Math.exp(-dt*4));
  g.yaw=g.dx/(g.v+17)*.72;
  g.x+=g.dx*dt;g.z+=g.v*dt;
  g.top=Math.max(g.top,g.v);
  g.skid=clamp((Math.abs(g.dx)*g.v/350+Math.abs(response)/grip*.32+(brake?.7:0)-.5)*1.6,0,1)*Math.min(1,g.v/9);
  const rut=Math.abs(Math.abs((g.x+(o.track?5.55:7.4))%3.7-1.85)-.86);
  const expansion=Math.exp(-((g.z%36-18)**2)*1.8);
  const road=Math.min(g.v/28,1)*(.005*Math.sin(g.z*1.63)+.006*Math.sin(g.z*.68)-.016*Math.exp(-rut*rut*18)-.016*expansion);
  g.spring+=((road-g.bob)*510-g.spring*23)*dt;
  g.bob+=g.spring*dt;
  g.pitch+=((g.v?accel*.002:0)-g.pitch)*(1-Math.exp(-dt*7));
  function hit(){
    if(g.impact)return;
    g.cruise=0;g.impact=.85;g.hits++;g.pitch=-.065;effect('hit');notifyGame(g,'КОНТАКТ');
  }
  const edge=(o.track?3.7:5.55)-.23;
  if(Math.abs(g.x)>edge){
    g.x=Math.sign(g.x)*(edge-.08);g.dx*=-.45;
    if(!g.impact&&g.v>3){g.v*=.74;hit()}
  }
  g.nearest=0;g.pan=0;
  if(g.started)moveTraffic(g,o,dt);
  for(const c of g.cars){

    const dz=c.z-g.z,dx=Math.abs(c.x-g.x);
    if(dz< -100||dz>c.cycle-100){
      c.z+=dz<0?c.cycle:-c.cycle;c.hit=false;c.passed=false;
      c.kind=(c.kind+1)%4;c.decide=c.z+85;c.toLane=null;
      c.v=c.free;c.signal=0;c.x=c.lane;
      // Do not respawn on top of a vehicle already in the same lane.
      for(let j=0;j<7&&g.cars.some(a=>a!==c&&Math.abs(a.x-c.x)<2.1&&Math.abs(a.z-c.z)<16);j++)
        c.z+=dz<0?-24:24;
      continue;
    }
    if(dx<1.88&&dz<2.1&&dz> -6.6){
      if(dz>=0&&g.v>c.v){
        g.v=c.v*.84;c.z=g.z+2.18;c.hit=true;hit();
      }else if(dz<0&&dz> -5.8&&g.v>=c.v){
        g.x=c.x+(g.x>c.x?1:-1)*1.91;g.dx=0;
        if(!c.hit){g.v*=.91;c.hit=true;hit()}
      }else if(g.v<c.v&&dz<0)c.z=g.z-6.65;
    }
    const volume=Math.max(0,1-Math.hypot(dx,dz)/12)*Math.min(1,Math.abs(c.v-g.v)/24);
    if(volume>g.nearest){g.nearest=volume;g.pan=clamp((c.x-g.x)/4,-1,1)}
    if(!c.passed&&dz< -6.6&&g.v>c.v){
      c.passed=true;
      if(!c.hit&&dz> -9){g.passes++;notifyGame(g,dx<2.6?'ВПРИТИРКУ  +1':'ОБГОН  +1')}
    }
  }
  if(o.mode&&g.z>=5000){g.z=5000;g.finished=true}
}
