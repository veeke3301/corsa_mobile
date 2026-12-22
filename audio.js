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
  const stereo=a.createStereoPanner?.();
  if(stereo){pass.v.disconnect();pass.v.connect(stereo).connect(master)}
  const spray=noise('highpass',3500),rain=noise('bandpass',1180);
  rain.f.Q.value=.47;
  // Original downtempo loop, scheduled on the audio clock independently of FPS.
  const music=a.createGain(),delay=a.createDelay(),feedback=a.createGain();
  delay.delayTime.value=.394;feedback.gain.value=.29;
  music.gain.value=0;music.connect(master);music.connect(delay).connect(feedback).connect(master);
  feedback.connect(delay);
  const harmony=[[38,45,53,60,64],[34,41,53,57,60],[41,48,55,57,64],[36,43,52,55,62],
    [38,45,52,53,60],[34,41,50,53,60],[36,43,50,55,64],[33,40,52,55,60]];
  const melody=[2,4,3,2,1,3,4,3,4,3,2,4,2,1,3,4];
  let step=0,next=0;
  function tone(at,midi,length,gain,type='sine',attack=.02,bass=false){
    const src=a.createOscillator(),v=a.createGain();
    src.type=type;
    src.frequency.setValueAtTime(440*2**((midi-69)/12),at);
    if(bass)src.frequency.exponentialRampToValueAtTime(42,at+.135);
    v.gain.setValueAtTime(.0001,at);v.gain.linearRampToValueAtTime(gain,at+attack);
    v.gain.exponentialRampToValueAtTime(.0001,at+length);
    src.connect(v).connect(music);src.start(at);src.stop(at+length+.03);
  }
  function radioFrame(enabled){
    set(music.gain,enabled?.62:0,.12);
    if(!enabled)return;
    const now=a.currentTime;
    if(next<now)next=now+.025;
    while(next<now+.35){
      const chord=harmony[Math.floor(step/16)%8],beat=step%16;
      if(beat===0){
        for(const key of chord.slice(1))tone(next,key,5.8,.047,'triangle',.65);
      }
      if(beat%4===0)tone(next,50,.29,.26,'sine',.006,true);
      if(beat%4===2)tone(next,chord[0],.73,.155,'triangle',.045);
      if(beat%2===0&&beat!==12)tone(next,chord[melody[(step/2)%16]]+12,1.34,.054,'sine',.026);
      if(beat===7||beat===14)tone(next,chord[3]+12,1.6,.044,'sine',.1);
      const hat=a.createBufferSource(),amp=a.createGain(),filter=a.createBiquadFilter();
      hat.buffer=buffer;filter.type='highpass';filter.frequency.value=beat%8===4?1640:7100;
      amp.gain.setValueAtTime(beat%8===4?.054:beat%2?.011:.022,next);
      amp.gain.exponentialRampToValueAtTime(.0001,next+(beat%8===4?.22:.09));
      hat.connect(filter).connect(amp).connect(music);hat.start(next);hat.stop(next+.23);
      next+=60/94/4;step++;
    }
  }

  function effect(kind){
    let crash=kind==='hit',duration=crash?.36:kind==='pass'?.48:.12;
    let s=noise('lowpass',crash?640:kind==='pass'?1200:2500);
    s.v.gain.setValueAtTime(crash?.95:.33,a.currentTime);
    s.v.gain.exponentialRampToValueAtTime(.0001,a.currentTime+duration);
    s.source.stop(a.currentTime+duration);
  }
  return {
    active(on){
      if(on)a.resume().catch(()=>{});
      set(master.gain,on?.65:0,.018);
    },
    effect,
    update(g,gt,wet,musicEnabled){
      radioFrame(musicEnabled);
      set(rain.v.gain,wet?.093:0);set(spray.v.gain,wet?g.v*.00105:0);
      if(stereo)set(stereo.pan,g.pan||0);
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
      set(pass.f.frequency,740+g.nearest*1860);
      set(pass.v.gain,g.nearest*.44);
      set(air.f.frequency,260+g.v*13);
    }
  };
}
