'use strict';
const el=id=>document.getElementById(id);
const world=el('world'),cabin=el('cabin'),ctx=cabin.getContext('2d');
const labels={
  weather:['День','Ночь','Дождь'],
  radio:['Радио выкл.','Afterglow FM'],
  clean:['Приборы и карта','Чистый экран'],
  track:['Токио C1','Альпы A2'],
  trafficMode:['Выкл.','Обычный','Плотный'],
  box:['Автомат','Ручная'],
  mode:['Свободный','Спринт 5 км'],
  car:['BMW M3 E46','Mercedes-AMG GT'],
  sound:['Выкл.','Вкл.']
};
const opt={weather:2,radio:0,clean:0,track:0,trafficMode:1,box:0,mode:0,car:0,sound:1};
const img={},input={gas:false,brake:false,steer:0},keys=new Set(),pointers=new Map();
let quality=1,frames=0,totalFrameTime=0;
let state='menu',g,audio,render,last=0,frameId=0;
function read(key){
  try{return localStorage.getItem('apex.'+key)}catch{return null}
}
function save(key,v){
  try{localStorage.setItem('apex.'+key,v)}catch{}
}
for(const k in opt){
  const n=Number(read(k));
  if(read(k)!==null&&labels[k][n])opt[k]=n;
}
function toggle(k){
  opt[k]=(opt[k]+1)%labels[k].length;save(k,opt[k]);options();
}
function options(){
  for(const k of ['weather','track','trafficMode','box','mode']){
    el(k).querySelector('b').textContent=labels[k][opt[k]];
    el(k).onclick=()=>toggle(k);
  }
  document.documentElement.classList.toggle('gt',!!opt.car);
  el('model').textContent=labels.car[opt.car];
  el('weather').querySelector('b').textContent=opt.weather?labels.weather[opt.weather]:opt.track?'День':'Закат';
  el('region').textContent=(opt.track?'АЛЬПЫ   /   ':'ТОКИО   /   ')+(opt.weather?opt.weather===1?'22:10':'23:48':opt.track?'14:25':'18:42');
  el('radio').querySelector('b').textContent=el('music').textContent=labels.radio[opt.radio];
  el('clean').textContent=labels.clean[opt.clean];
  el('drive').classList.toggle('clean',!!opt.clean);
  el('spec').textContent=opt.car?'4.0 V8   ·   462 л.с.   ·   7 передач':'3.2 I6   ·   343 л.с.   ·   6 передач';
  el('density').textContent='Трафик · '+labels.trafficMode[opt.trafficMode];
  document.querySelectorAll('.sound').forEach(b=>b.classList.toggle('off',!opt.sound));
}
el('clean').onclick=()=>{toggle('clean');draw()};
el('radio').onclick=el('music').onclick=()=>{toggle('radio');if(opt.radio&&!opt.sound){toggle('sound');audio?.active(state==='drive')}};
el('cruise').onclick=()=>{if(state==='drive')cruise(g)};
el('prev').onclick=el('nextCar').onclick=()=>toggle('car');
el('density').onclick=()=>{
  toggle('trafficMode');traffic(g,opt);draw();
};
document.querySelectorAll('.sound').forEach(b=>b.onclick=()=>{
  toggle('sound');audio?.active(state==='drive'&&opt.sound);
});
document.querySelectorAll('.full').forEach(b=>b.onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else{
      await document.documentElement.requestFullscreen();
      await screen.orientation?.lock?.('landscape').catch(()=>{});
    }
  }catch{b.hidden=true}
});
if(!document.fullscreenEnabled)document.querySelectorAll('.full').forEach(b=>b.hidden=true);
options();
function resize(){
  let w=innerWidth,h=innerHeight;
  const scale=Math.min(1920/w,devicePixelRatio||1);
  cabin.width=Math.round(w*scale);cabin.height=Math.round(h*scale);
  const roadScale=Math.min(1600/w,scale)*quality;
  world.width=Math.round(w*roadScale);world.height=Math.round(h*roadScale);
  if(state!=='menu'){
    if(w<h&&state==='drive')pause();
    draw();
  }
}
addEventListener('resize',resize);resize();
function effect(kind){
  audio?.effect(kind);
  if(kind==='hit')navigator.vibrate?.(60);
}
function gear(d){if(state==='drive')shift(g,opt,d,effect)}
function updateInput(){
  let steer=0,gas=false,brake=false;
  input.look=Number(keys.has('KeyX'))-Number(keys.has('KeyZ'));input.nod=0;
  for(const p of pointers.values()){
    if(p.id==='look'){input.look=p.look;input.nod=p.nod}
    if(p.id==='steer')steer=p.steer;
    if(p.id==='gas')gas=true;
    if(p.id==='brake')brake=true;
  }
  input.gas=gas||keys.has('KeyW')||keys.has('ArrowUp');
  input.brake=brake||keys.has('KeyS')||keys.has('ArrowDown')||keys.has('Space');
  input.steer=clamp(steer+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),-1,1);
  for(const id of ['gas','brake'])el(id).classList.toggle('active',input[id]);
}
function clearInput(){keys.clear();pointers.clear();updateInput()}
for(const id of ['look','gas','brake','steer','down','up']){
  const b=el(id);
  function move(e){
    const p=pointers.get(e.pointerId);
    if(!p)return;
    if(id==='look'){
      p.look=clamp((e.clientX-p.x)/(.19*innerWidth),-1,1);
      p.nod=clamp((e.clientY-p.y)/(.23*innerHeight),-.78,.78);
      updateInput();return;
    }
    if(id!=='steer')return;
    const r=b.getBoundingClientRect();
    p.steer=clamp((e.clientX-r.left-r.width/2)/(.38*r.width),-1,1);
    updateInput();
  }
  b.onpointerdown=e=>{
    e.preventDefault();b.setPointerCapture(e.pointerId);
    if(id==='up'||id==='down')gear(id==='up'?1:-1);
    pointers.set(e.pointerId,{id,steer:0,x:e.clientX,y:e.clientY});move(e);updateInput();
  };
  b.onpointermove=move;
  b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>{
    pointers.delete(e.pointerId);updateInput();
  };
}
el('drive').oncontextmenu=e=>e.preventDefault();
addEventListener('keydown',e=>{
  if(e.repeat)return;
  if(e.code==='Escape'||e.code==='KeyP'){
    if(state==='drive')pause();else if(state==='paused')play();
    return;
  }
  if(state!=='drive')return;
  e.preventDefault();keys.add(e.code);updateInput();
  if(e.code==='KeyC'&&!opt.mode)cruise(g);
  if(e.code==='KeyH')toggle('clean');
  if(e.code==='KeyM')el('radio').onclick();
  if(e.code==='KeyE'||e.code==='Equal')gear(1);
  if(e.code==='KeyQ'||e.code==='Minus')gear(-1);
});
addEventListener('keyup',e=>{keys.delete(e.code);updateInput()});
addEventListener('blur',()=>{if(state==='drive')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='drive')pause()});
function draw(){
  render(g,opt,mirrors(g));
  cockpit(ctx,img,g,opt,cabin.width,cabin.height);
  el('cruise').classList.toggle('on',g.cruise>0);
  const label=g.cruise>0?Math.round(g.cruise*3.6)+' КМ/Ч':'SET';
  if(el('cruise').textContent!==label)el('cruise').textContent=label;
  el('steer').firstElementChild.style.transform='rotate('+g.steer*75+'deg)';
}
function tick(t){
  if(state!=='drive')return;
  let dt=clamp((t-last)/1000,0,.12);last=t;
  totalFrameTime+=dt;
  if(++frames===90){
    const avg=totalFrameTime/frames;
    const next=avg>.031?Math.max(.62,quality-.13):avg<.018?Math.min(1,quality+.08):quality;
    if(next!==quality){quality=next;resize()}
    frames=totalFrameTime=0;
  }
  while(dt>0){
    const step=Math.min(dt,1/100);
    advance(g,opt,input,step,effect);dt-=step;
  }
  audio?.update(g,opt.car,opt.weather===2,opt.radio);draw();
  if(g.finished)pause(true);
  else frameId=requestAnimationFrame(tick);
}
function play(){
  clearInput();state='drive';el('drive').hidden=false;el('menu').hidden=el('overlay').hidden=true;
  try{audio??=makeSound();audio?.active(!!opt.sound)}catch{audio=null}
  frames=totalFrameTime=0;last=performance.now();cancelAnimationFrame(frameId);frameId=requestAnimationFrame(tick);
}
function begin(){g=initRun(opt);el('cruise').hidden=!!opt.mode;play()}
function pause(finish=false){
  state=finish?'finish':'paused';
  cancelAnimationFrame(frameId);clearInput();audio?.active(false);
  el('title').textContent=finish?'Финиш':'Пауза';
  el('overlay').hidden=false;el('drive').hidden=true;el('pauseOptions').hidden=finish;
  el('density').hidden=!!opt.mode;el('cruise').hidden=!!opt.mode;
  el('resume').textContent=finish?'Ещё заезд':'Продолжить';
  el('reset').hidden=finish;
  let result=(g.z/1000).toFixed(2)+' км  ·  '+Math.round(g.top*3.6)+' км/ч  ·  Обгоны '+g.passes+'  ·  Контакты '+g.hits;
  if(finish){
    const key=['v2',opt.track,opt.car,opt.trafficMode,opt.box,opt.weather].join('.');
    const record=Number(read(key))||Infinity;
    if(g.elapsed<record)save(key,g.elapsed);
    result=clock(g.elapsed)+'  ·  Рекорд '+clock(Math.min(g.elapsed,record))+'  ·  Обгоны '+g.passes;
  }
  el('results').textContent=result;
}
el('pause').onclick=()=>pause();
el('start').onclick=el('reset').onclick=begin;
el('resume').onclick=()=>state==='finish'?begin():play();
el('home').onclick=()=>{state='menu';el('overlay').hidden=true;el('menu').hidden=false};
world.addEventListener('webglcontextlost',e=>{e.preventDefault();if(state==='drive')pause()});
world.addEventListener('webglcontextrestored',()=>{render=createRoad(world,img);if(g)draw()});
async function loadAsset(key){
  const asset=new Image();
  asset.src=window.APEX_ASSETS?.[key]||'assets/'+key+'.webp';
  await asset.decode();
  if(key==='sky'||key==='night'){img[key]=asset;return}
  const out=document.createElement('canvas');
  out.width=asset.width;out.height=asset.height;
  const c=out.getContext('2d',{willReadFrequently:true});
  c.drawImage(asset,0,0);
  const pixels=c.getImageData(0,0,out.width,out.height),d=pixels.data;
  for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2];
    if(key==='trees'){
      const excess=Math.min(r,b)-g;
      if(excess>28){d[i+3]=clamp(255-(excess-28)*4,0,255);d[i]=Math.min(r,g+12);d[i+2]=Math.min(b,g+8)}
    }else{
      const excess=g-Math.max(r,b);
      if(excess>9){d[i+3]=clamp(255-(excess-9)*3,0,255);d[i+1]=Math.max(r,b)}
    }
  }
  c.putImageData(pixels,0,0);img[key]=out;
}
Promise.all(['dash','wheel','gt','gtwheel','cars','sides','sky','trees','night'].map(loadAsset)).then(()=>{
  render=createRoad(world,img);
  el('start').disabled=false;el('start').textContent='Старт';
}).catch(e=>{
  console.error(e);el('start').textContent=location.protocol==='file:'&&!window.APEX_ASSETS?'Нужен HTTP':e.message.includes('WebGL')?'Нужен WebGL':'Повторить';
  el('start').disabled=false;el('start').onclick=()=>location.reload();
});
