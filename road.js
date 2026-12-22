'use strict';
// Street atlas shared by the road and traffic. The active cabin uses its own atlas.
function makeAtlas(images,night) {
  const page=document.createElement('canvas');
  page.width=page.height=2048;
  const c=page.getContext('2d',{willReadFrequently:true}), uv={};
  function tile(name,x,y,w,h,paint){
    c.save(); c.translate(x,y); c.beginPath(); c.rect(0,0,w,h); c.clip();
    paint(w,h); c.restore(); uv[name]=[x+1,y+1,x+w-1,y+h-1];
  }
  function picture(key,img,src,...dst){
    tile(key,...dst,(w,h)=>c.drawImage(images[img],...src,0,0,w,h));
  }
  picture('sky0',night?'night':'sky',[0,0,1774,442],0,0,2048,256);
  picture('sky1',night?'night':'sky',[0,445,1774,442],0,256,2048,256);
  const rear=[[104,6,535,515],[813,57,598,464],[65,571,614,468],[790,560,645,479]];
  const side=[[0,45,1020,436],[1,507,1022,346],[5,878,1016,330],[6,1231,1014,305]];
  const tree=[[57,0,270,880],[365,0,573,880],[949,0,468,880],[1445,0,282,880]];
  for(let i=0;i<4;i++){
    picture('car'+i,'cars',rear[i],i*512,512,512,360);
    picture('side'+i,'sides',side[i],i*512,872,512,200);
    picture('tree'+i,'trees',tree[i],1024+i*256,1072,256,512);
  }
  let seed=5;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function noise(w,h,amount) {
    const grain=c.createImageData(w,h),pixels=grain.data;
    for(let i=0;i<pixels.length;i+=4){
      const gray=rand()>.5?255:0;
      pixels[i]=pixels[i+1]=pixels[i+2]=gray;pixels[i+3]=rand()*amount*168;
    }
    const tmp=document.createElement('canvas');tmp.width=w;tmp.height=h;
    tmp.getContext('2d').putImageData(grain,0,0);c.drawImage(tmp,0,0);
  }
  tile('asphalt',0,1072,768,976,(w,h)=>{
    rect('#615e5e',0,0,w,h);
    for(let i=0;i<1600;i++){
      c.globalAlpha=rand()*.07;rect(rand()<.5?'#161921':'#dfcdb8',rand()*w,0,rand()*5,h);
    }
    c.globalAlpha=1;
    for(const mid of [205,563]){
      const g=c.createLinearGradient(mid-112,0,mid+112,0);
      ['#191c2500','#19192318','#14111a51','#110f1b3d','#19141200'].forEach((col,i)=>g.addColorStop(i/4,col));
      rect(g,0,0,w,h);
    }
    for(let i=0;i<30;i++)rect('#2622242c',rand()*w,rand()*h,rand()*5,rand()*70);
    noise(w,h,.45);
  });
  tile('grass',768,1072,256,512,(w,h)=>{rect('#636636',0,0,w,h);noise(w,h,.39)});
  for(let i=0;i<2;i++)tile('tower'+i,768+i*300,1584,300,464,(w,h)=>{
    rect(i?'#453e42':'#33323b',0,0,w,h);
    for(let j=0;j<32;j++)for(let k=0;k<19;k++){
      const lit=rand()<(night?.26:.11);
      rect(lit?'#ffbb75':i?'#978483':'#686374',k*16,j*14.5,14,9.5);
      rect('#ffffff30',k*16,j*14.5,1,10);
      rect('#140f2140',k*16,j*14.5,rand()*16,10);
    }
  });
  for(let i=0;i<2;i++)tile('sign'+i,1368,1584+128*i,480,128,(w,h)=>{
    rect('#eee',0,0,w,h);rect(i?'#146048':'#095472',4,4,w-8,h-8);
    c.fillStyle='white';c.font='bold 54px Arial';c.fillText(i?'A2   Gotthard':'C1   Tokyo',20,61);
    c.font='27px Arial';c.fillText(i?'SAN BERNARDINO':'SHUTO   EXPWY',22,103);
    c.font='bold 91px Arial';c.fillText('↑',392,96);
  });
  for(const [i,col] of ['#ffefe3','#524752','#282331','#938985','#f84c16','#15141a','#999799','#fbc355','#221e24','#abdfec','#15191c'].entries()){
    tile(i,1370+i*48,1880,46,46,()=>rect(col,0,0,46,46));
  }
  tile('rail',1850,1584,64,200,(w,h)=>{
    let g=c.createLinearGradient(0,0,0,h);
    ['#fbe8db','#857674','#3b3435','#d8c6b8','#595257','#373033'].forEach((col,i)=>g.addColorStop(i/5,col));
    rect(g,0,0,w,h);
  });
  tile('wall',1920,1584,126,256,(w,h)=>{
    rect('#716868',0,0,w,h);rect('#332b30',0,0,4,h);rect('#ffefdd',0,0,w,12);
    rect('#4a4145',0,h-36,w,36);noise(w,h,.25);
  });
  tile('finish',1370,1940,512,100,(w,h)=>{
    for(let j=0;j<4;j++)for(let i=0;i<21;i++)rect((i+j)%2?'white':'#101520',25*i,j*25,25,25);
    rect('#ff571c',125,0,262,h);c.fillStyle='white';c.font='italic 900 60px Arial';c.fillText('FINISH',145,72);
  });
  // Keep the mipmap footprint away from adjacent atlas tiles.
  uv.asphalt=[12,1096,756,2024];
  uv.grass=[784,1090,1008,1567];
  uv.rail=[1870,1587,1894,1780];
  return {page,uv};
}

function createRoad(canvas,images) {
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if(!gl) throw Error('Для игры нужен WebGL');
  const program=gl.createProgram();
  function shader(type,source){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);
  }
  shader(gl.VERTEX_SHADER,vertexSource);
  shader(gl.FRAGMENT_SHADER,fragmentSource);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const view=gl.getUniformLocation(program,'view'),haze=gl.getUniformLocation(program,'haze');
  const loc={};
  for(const name of ['mirror','ambient','object','motion','head','drive','eye','scene','car0','car1','car2','car3','car4'])
    loc[name]=gl.getUniformLocation(program,name);
  const set=(name,...args)=>gl.uniform4f(loc[name],...args);
  const ext=gl.getExtension('EXT_texture_filter_anisotropic');
  function upload(image,mip=true){
    const t=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    if(mip)gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    if(mip&&ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }
  let uv,skyType=-1,gt=-1,body,street,dash,tablets;
  const data=new Float32Array(400000);
  const attr=['pos','tex','normalRig'].map(name=>gl.getAttribLocation(program,name));
  function bind(buf){
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    for(let i=0;i<3;i++){
      gl.enableVertexAttribArray(attr[i]);gl.vertexAttribPointer(attr[i],i===2?4:3,gl.FLOAT,false,40,i*12);
    }
  }
  function model(vertices){
    const buf=gl.createBuffer();bind(buf);
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    return {buf,n:vertices.length/10};
  }
  const models=[0,1,2,3].map(m=>[model(vehicleMesh(m,false)),model(vehicleMesh(m,true))]);
  const ground=gl.createBuffer();
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);
  let night,wet,glows;
  let count;
  function vertex(p,u,v,l){
    data[count++]=p[0];data[count++]=p[1];data[count++]=p[2];
    data[count++]=u;data[count++]=v;data[count++]=l;count+=4;
  }
  function quad(a,b,c,d,mat,l=1,reverse=false){
    const t=uv[mat],u=t[reverse?2:0],v=t[1],s=t[reverse?0:2],f=t[3];
    vertex(a,u,v,l);vertex(b,s,v,l);vertex(c,s,f,l);
    vertex(a,u,v,l);vertex(c,s,f,l);vertex(d,u,f,l);
  }
  const hash=n=>{const x=Math.sin(n*54.862)*8564.22;return x-Math.floor(x)};
  function render(g,opt,dir,x,y,w,h,left=false){
    if(w<1||h<1)return;
    const alpine=opt.track,half=alpine?3.7:5.55,back=dir<0;
    gl.viewport(x,y,w,h);gl.scissor(x,y,w,h);
    gl.clear(back?gl.DEPTH_BUFFER_BIT:gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    const mask=!back?[0,0,0,0]:left?
      (opt.car?[.064,.537,.055,.114]:[.060,.562,.054,.116]):
      (opt.car?[.901,.091,.091,.081]:[.9,.099,.093,.083]);
    const [ox,oy]=back?mirrorOffset(g,left):[0,0];
    set('mirror',canvas.width*(mask[0]+ox),canvas.height*(1-mask[1]-oy),
      back?1/(mask[2]*canvas.width):0,back?(left&&gt?-1:1)/(mask[3]*canvas.height):0);
    const focal=back?(left?2.3:1.55):1.23-g.v*.0015;
    const horizon=back?.02:.32+g.pitch+g.nod*.13;
    const roll=back?0:g.roll;
    const look=back?0:-.138*g.look;
    gl.uniform4f(view,focal,focal*w/h,horizon,roll);
    gl.uniform3fv(haze,night?[.096,.134,.233]:alpine?[.71,.81,.89]:[1,.74,.57]);
    set('object',0,0,0,0);
    set('eye',look,0,0,0);
    set('ambient',night,g.z%288,wet,alpine);
    count=0;
    function glow(p,radius,kind){
      if(back||p[2]<2||p[2]>183)return;
      const dx=p[0]/p[2],dy=p[1]/p[2];
      const u=(1+look+focal*dx)/2,v=(1-horizon-roll*dx-focal*w/h*dy)/2;
      if(u>-.05&&u<1.05&&v>-.05&&v<.55)glows.push([u,v,radius*focal/(2*p[2]),kind]);
    }
    const cam=g.z,base=curve(cam,alpine),slope=heading(cam,alpine);
    const baseY=height(cam,alpine),tilt=(height(cam+2,alpine)-baseY)/2;
    const camX=g.x-.28+g.lean+g.look*.068-(left?.68:0),eye=1.27+g.bob;
    const pan=slope+g.yaw;
    const sky=uv['sky'+alpine],center=1024+Math.max(-260,Math.min(260,(pan-look)*600*dir));
    const sw=back?480:757;
    const sun=(1356-center)/sw;
    set('scene',g.sun,0,sun/focal,0);
    if(!back){g.sunX=.5+.5*sun;g.sunY=.72*(1-horizon+.16)*.5}
    uv.pano=[center-sw,sky[1],center+sw,sky[3]];
    const low=horizon-(alpine?.34:.18);
    quad([-1,1,0],[1,1,0],[1,low,0],[-1,low,0],'pano',-1);
    quad([-1,low,0],[1,low,0],[1,-1,0],[-1,-1,0],2,-1);
    function at(z) {
      const dz=z-cam, dx=curve(z,alpine)-base-pan*dz-camX+(left?.29*dir*dz:0);
      const dy=height(z,alpine)-baseY-tilt*dz-eye;
      return (x,y)=>[dx+x,dy+y,dz*dir];
    }
    const nearby=g.cars.filter(c=>(c.z-g.z)*dir>-6&&(c.z-g.z)*dir<360);
    nearby.sort((a,b)=>(a.z-b.z)*dir);
    for(let i=0;i<5;i++){
      const c=nearby[i];
      if(c){
        const p=at(c.z)(c.x,0),q=at(c.z+4.8)(c.x,0);
        set('car'+i,p[0],p[2],(q[0]-p[0])/4.8*dir,back?0:1);
      }else set('car'+i,0,-500,0,0);
    }
    function face(p,x,y,w,h,t,l=1){quad(p(x,y+h),p(x+w,y+h),p(x+w,y),p(x,y),t,l)}
    function strip(p,q,x,y,u,v,t,l=1){quad(q(x,y),q(u,v),p(u,v),p(x,y),t,l)}
    const first=Math.floor(cam/12)-(back?12:2),last=first+(back?14:35);
    const edge=half+.84;
    for(let i=first;i<=last;i++){
      const z=i*12,p=at(z),q=at(z+12);
      const r=(x,y)=>p(x,y).map((a,k)=>mix(a,q(x,y)[k],1/3));
      const near=Math.abs(z-cam)<150;
      const light=(alpine?.85:1.05)+hash(i)*.018;
      const lanes=alpine?2:3;
      for(let j=0;j<lanes;j++){
        let xx=-half+3.7*j;
        strip(p,q,xx,0,xx+3.7,0,'asphalt',light);
        if(j)strip(p,r,xx-.075,.009,xx+.075,.009,0,.92);
      }
      for(const s of [-1,1]){
        const a=s*half,e=s*edge;
        strip(p,q,a,0,e,0,'asphalt',.68);
        strip(p,q,a,.01,a-.14*s,.01,0);
        if(alpine){
          for(let j=0;j<4;j++){
            const start=j*9,grade=s===1?.26:-.085;
            strip(p,q,e+s*start,grade*start,e+s*(start+9),grade*(start+9),'grass',.85-hash(i*.55+j)*.11);
          }
          if(near&&(s===1||Math.sin(i*.22)<.15)){
            for(let k=0;k<7;k++){
              const id=i*7+k+900*s,sz=1.5+hash(id+35)*3.2;
              const u=1.4+hash(id+12)*8;
              face(at(z+k*1.7),e+s*u-sz*.5,(s===1?.26:-.085)*u-sz*.57,sz,sz,'tree'+(1+k%2),.54+hash(id)*.39);
            }
          }
          for(let k=0;k<4;k++){
            const id=i*12+k+100*s,idx=Math.floor(hash(id+3)*4);
            const tx=2+hash(id)*23,th=5+hash(id+41)*17,tw=th*[.32,.66,.54,.32][idx];
            if(s===-1&&Math.sin(i*.22)>0.1)continue;
            face(at(z+3*k),e+s*tx-tw/2,(s===1?.26:-.085)*tx-.36,tw,th,'tree'+idx,.63+.35*hash(id+9));
          }
        }else{
          strip(p,q,e,.6,e,0,'wall',s===1?.74:1.1);
          if(i%3===0&&hash(i+s)>.55){
            let t=11+hash(i*s)*33,u=e+s*(18+hash(i+34)*45),v=u+s*18;
            let f=at(z+18),type='tower'+(hash(i)>.45?1:0);
            strip(p,f,u,t,u,-9,type,s===1?.72:1.05);
            face(back?f:p,u,-9,v-u,t+9,type,.86);
            face(p,u,t,1,2,2);
          }
          if(i%3===0){
            glow(p(e-2.2*s,8.2),night?3:1.5,0);
            face(p,e-.075,0,.15,8.5,1);
            face(p,e,8.37,-2.8*s,.13,1);
            face(p,e-2.8*s,8.19,s*1.25,.18,7,1.4);
            face(p,e-.1,0,.2,1.7,2);
          }
        }
        if(night&&i%2===0){
          face(p,e-.056,.88,.112,.44,2);
          face(p,e-.08,1.19,.16,.13,7,1.6);
          glow(p(e,1.23),.57,0);
        }
        if(!alpine&&near){
          strip(p,q,e,.97,e,.93,6);
          strip(p,q,e,.49,e,.455,2);
        }
        const tx=e-s*.06;
        quad(p(tx,.89),q(tx,.89),q(tx,.57),p(tx,.57),'rail',s>0?.77:1.14);
        if(near){
          for(let k=0;k<3;k++)face(at(z+4*k),e-.055,0,.11,.84,3);
          face(p,e-.1,.69,.2,.13,7,1.25);
        }
      }
      if((i-6)%24===0){
        face(p,-edge,5.6,edge*2,.24,2);
        face(p,-edge,6.1,edge*2,.11,3);
        for(let s of [-1,1])face(p,s*edge-.14,0,.28,6.4,6);
        face(at(z-.19),-3.45,5.1,6.9,1.9,back?6:'sign'+alpine);
      }
    }
    if(opt.mode&&cam>4620){
      const p=at(5000);face(p,-half,4,half*2,2,'finish');
      for(const s of [-1,1])face(p,half*s,0,.16,5.8,4);
    }
    bind(ground);
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,count),gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,count/10);
    for(const car of nearby){
      const m=car.kind,b=car.x,sections=silhouettes[m],p=at(car.z)(b,0),q=at(car.z+4.8)(b,0);
      if(Math.abs(p[0])>Math.max(0,p[2])*1.14+8)continue;
      const buffer=models[m][Number(p[2]>35||back)];
      const L=sections[2][3],a=[[.216,.80],[.218,.813],[.22,.813],[.229,.812]][m],radius=[.42,.372,.38,.378][m];
      set('eye',look,radius,a[0]*L,a[1]*L);
      set('scene',g.sun,m,sections.at(-1)[0],L);
      set('object',...p,1);
      set('drive',car.signal&&g.time% .76<.39?car.signal:0,car.braking?1:0,0,0);
      set('motion',(q[0]-p[0])/4.8,(q[1]-p[1])/4.8,dir,(car.z/radius)%TAU);
      bind(buffer.buf);
      gl.drawArrays(gl.TRIANGLES,0,buffer.n);
      for(const s of [-1,1])glow(at(car.z)(b+s*.67,m===0?.73:.582*sections.at(-1)[0]),car.braking?1.48:night?.99:.45,1);
    }
  }
  return (g,opt,layout)=>{
    const W=canvas.width,H=canvas.height;
    night=Number(opt.weather>0);wet=Number(opt.weather===2);
    if(skyType!==night){
      if(street)gl.deleteTexture(street);
      const atlas=makeAtlas(images,night);uv=atlas.uv;street=upload(atlas.page);skyType=night;
    }
    if(gt!==opt.car){
      if(body){gl.deleteBuffer(body.buf);gl.deleteTexture(dash)}
      gt=opt.car;body=model(interiorMesh(gt));dash=upload(dashboardAtlas(images,gt),false);
      tablets=document.createElement('canvas');tablets.width=960;tablets.height=230;
    }
    glows=g.glows=[];
    gl.bindTexture(gl.TEXTURE_2D,street);
    render(g,opt,1,0,0,W,H);
    for(let i=0;i<2;i++){
      const [x,y,w,h]=layout[i];
      render(g,opt,-1,x*W,(1-y-h)*H,w*W,h*H,i===1);
    }
    gl.viewport(0,0,W,H);gl.scissor(0,0,W,H);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D,dash);
    if(g.lastLCD===undefined||Math.abs(g.time-g.lastLCD)>.085||g.time===0){
      paintDisplay(tablets,g,opt);
      gl.texSubImage2D(gl.TEXTURE_2D,0,840,1430,gl.RGBA,gl.UNSIGNED_BYTE,tablets);
      g.lastLCD=g.time;
    }
    set('mirror',0,0,0,0);
    set('ambient',night,g.z%288,wet,opt.track);
    set('scene',g.sun,0,0,0);
    set('object',0,0,0,2);
    set('head',...headPose(g));
    set('drive',g.steer*.99,g.v*3.6/320,g.rpm/8000,gt);
    set('eye',0,0,(Math.floor((g.gear-1)/2)-1)*.011,(g.gear%2?1:-1)*.009*(1-g.cut/.22));
    bind(body.buf);
    gl.drawArrays(gl.TRIANGLES,0,body.n);
  };
}
function curve(z,t){return t?33*Math.sin(z/130)+9*Math.sin(z/72):49*Math.sin(z/230)+13*Math.sin(z/129)}
function heading(z,t){return (curve(z+1,t)-curve(z-1,t))*.5}
function height(z,t){return t?3.7*Math.sin(z/164)+1.4*Math.sin(z/76):1.2*Math.sin(z/184)}
