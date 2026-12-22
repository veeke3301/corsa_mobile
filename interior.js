'use strict';
// Reference lens for the cockpit. Each surface has its own distance in metres.
// Hands and instruments rotate about their own axes before the camera transform.
function headPose(g){
  const vibration=Math.sin(g.time*38)*Math.max(0,g.impact-.37)*.014;
  return [g.lean+g.look*.068+vibration,g.bob*.31+g.pitch*.5+g.nod*.05,
    -g.look*.138,-g.pitch*.57+g.nod*.13];
}
function mirrorOffset(g,side){
  const [x,y,pan,pitch]=headPose(g),depth=side?1.12:.804;
  return [(pan-x/depth)*.5,y/depth-pitch*.5];
}
function mirrors(g){
  return [[.8,0,.2,.207],[0,.387,.128,.312]].map(([x,y,w,h],i)=>{
    const [dx,dy]=mirrorOffset(g,i);
    return [x+dx,y+dy,w,h];
  });
}
function dashboardAtlas(images,gt){
  const a=document.createElement('canvas');a.width=a.height=2048;
  const c=a.getContext('2d');
  c.drawImage(gt?images.gt:images.dash,0,0);
  c.drawImage(gt?images.gtwheel:images.wheel,0,880);
  for(const [i,shade] of ['#0f1217','#272c34','#747e8a','#c1ccdc','#ff6118','#fdc560','#cf1a12','#367eda','#06080a','#1d2637'].entries()){
    c.fillStyle=shade;c.fillRect(840+100*i,1690,98,90);
  }
  for(let k=0;k<2;k++){
    c.save();c.translate(1100+k*505,1160);
    const grad=c.createRadialGradient(0,0,12,0,0,247);
    grad.addColorStop(0,'#1f2631');grad.addColorStop(.8,'#0e1118');grad.addColorStop(1,'#04050a');
    c.fillStyle=grad;c.fillRect(-250,-250,500,500);
    const n=k?8:32;
    c.textAlign='center';c.textBaseline='middle';
    for(let i=0;i<=n*4;i++){
      const angle=2.4+4.62*i/(n*4),major=i%(k?4:16)===0;
      const col=k&&i>=27?'#ff3e23':gt?'#f0f8ff':'#ffb35a';
      const x=Math.cos(angle),y=Math.sin(angle),r=major?195:i%2?219:210;
      c.strokeStyle=col;c.lineWidth=major?6:2;c.beginPath();c.moveTo(r*x,r*y);c.lineTo(231*x,231*y);c.stroke();
      if(major){c.fillStyle=col;c.font='bold 34px Arial';c.fillText(k?i/4:i*2.5,x*161,y*161)}
    }
    c.fillStyle=gt?'#ccdfef':'#ff9b40';c.font='bold 24px Arial';c.fillText(k?'× 1000':'KM/H',0,87);
    c.restore();
  }
  c.fillStyle='#0a101b';c.fillRect(840,1430,960,230);
  return a;
}
function interiorMesh(gt){
  const {patch,finish}=meshBuilder();
  const point=(x,y,d,u,v,material=10,rig=0)=>[(x-930)*d/930,(465-y)*d/930,d,u,v,material,rig];
  const flat=(x,y,d,i,mat=11,rig=0)=>point(x,y,d,890+i*100,1735,mat,rig);
  const Y=y=>y<400?y*1.41825:567.3+(y-400)*.94;
  const panel=(x,y,d,m=10)=>point(x,Y(y),d,clamp(x,1,1859),clamp(y,1,844),m);
  const bell=(a,r)=>Math.exp(-((a/r)**2));
  function depth(x,y){
    if(y<170&&x>1420)return .804;
    if(x<254&&y<412)return 1.12;
    const edge=gt?300:252;
    if(x<edge&&y>430)return clamp(.85-(y-430)*.00155,.34,.84);
    if(y<320)return .54+.00143*y;
    // The top runs from the windscreen to a raised binnacle and rolls
    // over a recessed cluster. Lower console slopes back to the shifter.
    const brow=bell(x-880,355),console=bell(x-1440,282);
    let z=1.18-.00242*clamp(y-320,0,137)-.13*brow*bell(y-392,67);
    z+=.115*brow*bell(y-515,72)-.086*console*bell(y-480,90);
    z-=clamp(y-550,0,300)*(.00024+.00046*console);
    return z+.05*bell(x-1850,155);
  }
  // Instrument cowl, door, A-pillar, fascia and centre stack.
  patch(92,56,(u,v)=>{
    const x=1860*u,y=844*v;
    return panel(x,y,depth(x,y));
  });
  // Continue the door and passenger trim outside the neutral field of view.
  for(const s of [-1,1]){
    patch(10,56,(u,v)=>{
      const x=s>0?1860:0,y=v*844;
      const t=s>0?(y<200?1858:1858-u*106):1+u*1.2;
      return point(x+330*s*u,Y(y),depth(x,y),t,y,10);
    });
  }
  patch(92,4,(u,v)=>{
    const x=1860*u;
    return point(x,Y(844)+v*180,depth(x,844),x,843-v*1.5,10);
  });
  patch(48,4,(u,v)=>{
    const x=-330+2520*u,y=-190+v*(191+48*(2*u-1)**2);
    return flat(x,y,.49+.14*v,0);
  });
  // Rounded lip of the instrument hood.
  patch(56,7,(u,v)=>{
    const a=3.23+u*2.94,r=1+v*.061;
    const x=(gt?899:876)+Math.cos(a)*(gt?306:280)*r;
    const y=542+Math.sin(a)*(gt?183:190)*r;
    return panel(x,y,.762-.046*Math.sin(v*Math.PI)+.054*Math.sin(a+1.57)**2);
  });
  function ring(x,y,r,width,d,shade,mat=12,n=40){
    patch(n,8,(u,v)=>{
      const a=r+width*rad(v);
      return flat(x+a*rad(u),y+a*sinR(u),d+width*.00092*sinR(v),shade,mat);
    });
  }
  for(let k=0;k<2;k++){
    const x=gt?[761,1045][k]:[767,988][k],y=Y(gt?523:504),r=gt?88:92;
    patch(48,4,(u,v)=>{
      const a=r*(.001+.999*v);
      return point(x+a*rad(u),y+a*sinR(u),.844,1100+505*k+245*v*rad(u),1160+245*v*sinR(u),13);
    });
    patch(48,2,(u,v)=>flat(x+(r+3*v)*rad(u),y+(r+3*v)*sinR(u),mix(.844,.79,v),0));
    ring(x,y,r+3,4,.79,gt?2:1);
    ring(x,y,r+9,3,.798,0,11);
    // Needles start along +X. Rotation is applied in the vertex shader.
    patch(1,1,(u,v)=>flat(x+mix(-14,r*.89,u),y+(v-.5)*mix(5,2,u),.823,4,14,2+k));
    ring(x,y,7,5,.802,1);
    patch(20,2,(u,v)=>flat(x+v*9*rad(u),y+v*9*sinR(u),.802-.006*(1-v),0));
  }
  if(gt){
    for(const x of [491,1314,1458,1596,1730]){
      const cy=Y(x<1000?520:583),r=x<1000?66:60;
      ring(x,cy,r,3,x<1000?.771:.697,2);
      ring(x,cy,r-7,3,x<1000?.775:.70,0);
    }
    patch(12,5,(u,v)=>point(1263+v*-10+u*(383+v*22),Y(388+v*118),.685-.028*v,846+u*940,1436+v*218,15));
  }else{
    for(const [x,y,r] of [[1264,630,18],[1543,630,18],[468,632,30]]){
      ring(x,Y(y),r,2,.619,2);
      patch(28,4,(u,v)=>panel(x+r*rad(u)*v,y+r*sinR(u)*v,.621-.009*(1-v)));
    }
    for(let j=0;j<6;j++)for(const x of [1196,1400]){
      patch(8,3,(u,v)=>panel(x+u*176,463+j*13+v*5,.696-.009*rad(v/2)));
    }
    patch(6,2,(u,v)=>point(1301+u*179,Y(617+v*26),.598,846+u*940,1436+v*218,15));
    sphere(patch,[.358,-.235,.527],[.036,.039,.037],(x,y,z)=>[x,y,z,1562+(x-.358)*1350,772-(y+.235)*1200,16,4],24);
  }
  // Suede rim, separate airbag housing, sculpted spokes, badge, gloves and
  // sleeves. UVs follow the wheel as it turns about the tilted column.
  const wheelX=gt?895:875,wheelY=797,size=gt?558:593;
  function leather(x,y,d,material=17){
    return point(wheelX+x*size,wheelY+y*size,d,clamp(400+x*800,1,799),880+clamp(400+y*800,1,799),material,1);
  }
  const radius=gt?.447:.418;
  patch(100,16,(u,v)=>{
    const r=radius+.045*rad(v);
    return leather(r*rad(u),r*sinR(u),.613+sinR(v)*.021);
  });
  // Brushed trim and buttons on both horizontal spokes and the lower Y.
  for(const s of [-1,1]){
    patch(11,7,(u,v)=>leather(s*(.087+u*.318),(v-.5)*(.21-.1*u)+.003,.596-.009*sinR(v*.5)));
    patch(9,8,(u,v)=>leather(s*(.102-u*.058+(v-.5)*(.11-.03*u)),.103+u*.328,.603-.009*rad(v)));
  }
  patch(64,12,(u,v)=>{
    const r=v*(gt?.194:.18);
    return leather(r*rad(u),.022+r*sinR(u),.548+.048*v**3);
  });
  patch(48,5,(u,v)=>leather(.073*v*rad(u),.022+.073*v*sinR(u),.543+.004*v*v,18));
  for(const s of [-1,1]){
    const anchor=gt?.455:.425;
    // Knuckles and palm taper to the cuff. Wrap the glove over the rim.
    const profile=gt?[
      [-.131,.417,.027],[-.086,.416,.082],[-.012,.413,.094],[.09,.433,.076],[.19,.452,.053],[.30,.45,.055],[.387,.468,.052]
    ]:[
      [-.133,.399,.025],[-.093,.393,.078],[-.012,.388,.108],[.077,.401,.089],[.14,.416,.078],[.22,.423,.072],[.303,.431,.073]
    ];
    patch(20,6,(u,v,i,j)=>{
      const [y,x,r]=profile[j];
      return leather(s*(x+r*rad(u)),y,.571+.046*sinR(u)-.032*v,19);
    });
    patch(14,9,(u,v)=>leather(s*((gt?.353:.335)+.051*rad(u)*Math.sin(v*Math.PI)),mix(-.116,.02,v),.572+.025*sinR(u),19));
    // Forearm vertices near the elbow progressively leave the steering rig.
    patch(24,12,(u,v)=>{
      const r=.069+v*.055+.0035*Math.sin(52*v);
      const x=wheelX+s*size*(anchor+v*.19+r*rad(u)),y=wheelY+size*((gt?.286:.225)+v*.69);
      return flat(x,y,.55-v*.26+.045*sinR(u),iStripe(u)?(gt?7:4):1,11,6-v);
    });
  }
  function iStripe(u){return u>.73&&u<.78}
  return finish();
}
