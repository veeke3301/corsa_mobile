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
