// Run with Node.js. No browser, network or third-party packages required.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=name=>fs.readFileSync(__dirname+'/'+name,'utf8');
const env={};
vm.createContext(env);
vm.runInContext(source('road.js')+'\n'+source('simulation.js'),env);
const {initRun,advance,traffic,shift}=env;
const silent=()=>{};
const gas={gas:true,brake:false,steer:0};
function run(g,o,t,input=gas){
  for(let i=0;i<t*100;i++)advance(g,o,input,.01,silent);
}
for(const track of [0,1])for(const car of [0,1]){
  const o={track,car,mode:1,box:0,trafficMode:0};
  const g=initRun(o);
  assert.equal(g.cars.length,0);
  run(g,o,1,{gas:false,brake:false,steer:0});assert.equal(g.elapsed,0);
  run(g,o,10);assert.ok(g.gear>=3&&g.v>30);
  run(g,o,240);assert.ok(g.finished);assert.equal(g.z,5000);
  console.log({track,car,seconds:g.elapsed.toFixed(2),top:Math.round(g.top*3.6),hits:g.hits});
  const t=g.elapsed;run(g,o,1);assert.equal(g.elapsed,t);
  o.mode=0;o.box=1;
  const m=initRun(o);run(m,o,10);assert.equal(m.gear,1);assert.ok(m.v<21);
  shift(m,o,1,silent);run(m,o,5);assert.equal(m.gear,2);
  shift(m,o,-1,silent);assert.equal(m.gear,2);
  run(m,o,5,{gas:false,brake:true,steer:0});assert.equal(m.v,0);
  shift(m,o,-1,silent);assert.equal(m.gear,1);
  o.box=0;
  for(const density of [1,2]){
    o.trafficMode=density;const h=initRun(o);
    assert.equal(h.cars.length,(track?2:3)*(density===1?4:7));
    run(h,o,150);
    assert.ok(h.hits>0);
    assert.ok(h.passes>0);
    assert.ok(Number.isFinite(h.v)&&h.z>1000);
    assert.ok(h.cars.every(c=>Number.isFinite(c.z)));
    assert.ok(Math.abs(h.x)<(track?3.7:5.55));
  }
  const r=initRun(o);o.trafficMode=0;traffic(r,o);assert.equal(r.cars.length,0);
  run(r,o,1);const x0=r.x;run(r,o,.3,{...gas,steer:1});assert.ok(r.x>x0);
  run(r,o,.8,{...gas,steer:-1});assert.ok(r.x<x0);
}
console.log('Simulation tests passed');
vm.runInContext(['meshes.js','interior.js'].map(source).join('\n'),env);
for(let m=0;m<4;m++){
  const near=env.vehicleMesh(m,false),far=env.vehicleMesh(m,true);
  for(const s of [near,far]){
    assert.equal(s.length%30,0);assert(s.every(Number.isFinite));
    const zs=s.filter((v,k)=>k%10===2);
    assert(Math.max(...zs)-Math.min(...zs)>4.5);
  }
  assert(far.length<near.length);
}
for(const gt of [0,1]){
  const mesh=env.interiorMesh(gt);
  assert(mesh.every(Number.isFinite));
  const zs=mesh.filter((v,k)=>k%10===2);
  assert(Math.max(...zs)-Math.min(...zs)>.7);
}
const opt={track:0,car:0,mode:0,weather:0,trafficMode:0,box:0};
const free={gas:false,steer:0,brake:false};
const session=initRun(opt);
run(session,opt,6);
env.cruise(session);
const start=session.v;
run(session,opt,3,{...free,look:1,nod:.3});
assert.ok(Math.abs(start-session.v)<1.2 && session.look>.99);
run(session,opt,1,{...free,brake:true});
assert.ok(!session.cruise && session.look<.01);
const stop=weather=>{
  const o={...opt,weather},g=initRun(o);
  g.v=25;g.gear=2;g.started=true;
  run(g,o,6,{...free,brake:true});
  assert.equal(g.v,0);return g.z;
};
assert.ok(stop(2)>stop(0)*1.24);
const dense={...opt,trafficMode:2,weather:2};
const moving=initRun(dense);
let indicated=0,moved=0;
for(let i=0;i<2300;i++){
  advance(moving,dense,gas,.01,silent);
  for(const car of moving.cars){
    if(car.signal)indicated++;
    if(Math.abs(car.x-car.lane)>.7)moved++;
    assert.ok(Math.abs(car.x)<3.8);
  }
}
assert.ok(indicated>0&&moved>0);
console.log('Mesh, lane change, free-look, cruise and wet braking tests passed');
