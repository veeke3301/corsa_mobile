'use strict';
// Web Audio: engine orders, filtered induction and road noise, one-shot transients.
function makeSound(){
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return null;
  const a=new AC(),master=a.createGain(),compress=a.createDynamicsCompressor();
  master.gain.value=0;master.connect(compress).connect(a.destination);
  const buffer=a.createBuffer(1,a.sampleRate*2,a.sampleRate),samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  function channel(source,type,freq){
    const f=a.createBiquadFilter(),v=a.createGain();
    v.gain.value=0;f.type=type;f.frequency.value=freq;
    source.connect(f).connect(v).connect(master);source.start();
    return {source,f,v};
  }
  function noise(type,freq){
    const source=a.createBufferSource();source.buffer=buffer;source.loop=true;
    return channel(source,type,freq);
  }
  const motor=[1,2,3,4,5].map((n)=>{
    let osc=a.createOscillator();osc.type=n===1?'triangle':'sine';
    return channel(osc,'lowpass',700);
  });
  const air=noise('lowpass',750),tires=noise('bandpass',1350),intake=noise('bandpass',420),pass=noise('lowpass',1100);
  function set(p,v,t=.042){p.setTargetAtTime(v,a.currentTime,t)}
  function effect(kind){
    let crash=kind==='hit',duration=crash?.36:kind==='pass'?.48:.12;
    let s=noise('lowpass',crash?640:kind==='pass'?1200:2500);
    s.v.gain.setValueAtTime(crash?.95:.33,a.currentTime);
    s.v.gain.exponentialRampToValueAtTime(.0001,a.currentTime+duration);
    s.source.stop(a.currentTime+duration);
  }
  return {
    active(on){if(on)a.resume().catch(()=>{});set(master.gain,on?.65:0,.018)},
    effect,
    update(g,gt){
      const base=g.rpm/60*(gt?4:3);
      const power=g.cut>0?.05:g.load;
      motor.forEach(({source,f,v},i)=>{
        set(source.frequency,base*[.5,1,1.5,2,3][i]*(1+.003*Math.sin(g.time*53+i)));
        set(v.gain,(.24+power*.65)*[.22,.19,.09,.08,.04][i]);
        set(f.frequency,440+power*1700+base);
      });
      set(air.v.gain,Math.pow(g.v/90,1.65)*.4);
      set(intake.f.frequency,140+base*2);set(intake.v.gain,.04+power*.25);
      set(tires.v.gain,g.skid*.21);set(tires.f.frequency,1050+g.skid*700);
      set(pass.v.gain,g.nearest*.4);
    }
  };
}
