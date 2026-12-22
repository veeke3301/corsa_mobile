'use strict';
// A single texture atlas keeps the road, vehicles and scenery in one WebGL batch.
function makeAtlas(images) {
  const page=document.createElement('canvas');
  page.width=page.height=2048;
  const c=page.getContext('2d'), uv={};
  function tile(name,x,y,w,h,paint){
    c.save(); c.translate(x,y); c.beginPath(); c.rect(0,0,w,h); c.clip();
    paint(w,h); c.restore(); uv[name]=[x+1,y+1,x+w-1,y+h-1];
  }
  function picture(key,img,src,...dst){
    tile(key,...dst,(w,h)=>c.drawImage(images[img],...src,0,0,w,h));
  }
  picture('sky0','sky',[0,0,1774,442],0,0,2048,256);
  picture('sky1','sky',[0,445,1774,442],0,256,2048,256);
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
    // Texture grain is generated once at startup.
    for(let i=0;i<w*h*.4;i++){
      c.globalAlpha=rand()*amount;rect(rand()<.5?'white':'black',rand()*w,rand()*h,1.3,1.6);
    }
    c.globalAlpha=1;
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
    for(let j=0;j<23;j++)for(let k=0;k<12;k++){
      const lit=rand()<.11;
      rect(lit?'#ffbb75':i?'#978483':'#686374',k*25,j*20,22,14);
      rect('#fff4',k*25,j*20,1,14);
      rect('#140f2140',k*25,j*20,rand()*20,14);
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
  shader(gl.VERTEX_SHADER,`
    attribute vec3 pos;
    attribute vec3 tex;
    uniform vec4 view;
    varying vec2 uv;
    varying float shade;
    varying float depth;
    void main(){
      uv=tex.xy/2048.;
      shade=tex.z;
      depth=pos.z;
      if(shade<0.)gl_Position=vec4(pos.xy,0.99999,1.);
      else gl_Position=vec4(pos.x*view.x, pos.y*view.y+view.z*pos.z+view.w*pos.x,
                            pos.z*.999-.34,pos.z);
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    uniform sampler2D atlas;
    uniform vec3 haze;
    uniform vec4 mirror;
    varying vec2 uv;
    varying float shade;
    varying float depth;
    void main(){
      if(mirror.z>0.){
        vec2 p=(gl_FragCoord.xy-mirror.xy)*abs(mirror.zw);
        if(mirror.z>.0001 && mirror.w<0.)p.y-=.13*p.x;
        p=abs(p);
        p=p*p;
        if(dot(p,p)>1.) discard;
      }
      vec4 t=texture2D(atlas,uv);
      if(t.a<.42) discard;
      vec3 rgb=t.rgb;
      if(shade>=0.){
        rgb*=shade;
        float mist=1.-exp(-depth*.004);
        if(uv.x<.37 && uv.y>.53 && mirror.z==0.){
          float beam=exp(-abs(gl_FragCoord.x*mirror.y-.73)*4.);
          rgb+=vec3(.11,.055,.016)*beam*max(0.,haze.r-.72)*3.;
        }
        rgb=mix(rgb,haze,mist*mist*1.45);
      }
      gl_FragColor=vec4(rgb,1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const view=gl.getUniformLocation(program,'view'),haze=gl.getUniformLocation(program,'haze');
  const {page,uv}=makeAtlas(images);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,page);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  // In the main view mirror.y stores inverse width for the sun streak.
  const mirrorLoc=gl.getUniformLocation(program,'mirror');
  const ext=gl.getExtension('EXT_texture_filter_anisotropic');
  if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  for(const [i,name] of ['pos','tex'].entries()){
    let a=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,i*12);
  }
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);
  const data=new Float32Array(400000);
  let count;
  function vertex(p,u,v,l){
    data[count++]=p[0];data[count++]=p[1];data[count++]=p[2];
    data[count++]=u;data[count++]=v;data[count++]=l;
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
      (opt.car?[.064,.537,.056,.117]:[.059,.563,.055,.12]):
      (opt.car?[.901,.091,.091,.081]:[.9,.099,.093,.083]);
    gl.uniform4f(mirrorLoc,canvas.width*mask[0],back?canvas.height*(1-mask[1]):1/canvas.width,
      back?1/(mask[2]*canvas.width):0,back?(left&&opt.car?-1:1)/(mask[3]*canvas.height):0);
    const focal=back?(left?2.3:1.55):1.23-g.v*.0015;
    const horizon=back?.02:.32+g.pitch;
    gl.uniform4f(view,focal,focal*w/h,horizon,back?0:g.steer*.031);
    gl.uniform3fv(haze,alpine?[.71,.81,.89]:[1,.74,.57]);
    count=0;
    const cam=g.z,base=curve(cam,alpine),slope=heading(cam,alpine);
    const baseY=height(cam,alpine),tilt=(height(cam+2,alpine)-baseY)/2;
    const camX=g.x-.28-(left?.68:0),eye=1.27+g.bob;
    const pan=slope+g.yaw;
    const sky=uv['sky'+alpine],center=1024+Math.max(-260,Math.min(260,pan*600*dir));
    const sw=back?480:757;
    uv.pano=[center-sw,sky[1],center+sw,sky[3]];
    quad([-1,1,0],[1,1,0],[1,horizon-.16,0],[-1,horizon-.16,0],'pano',-1);
    quad([-1,horizon-.16,0],[1,horizon-.16,0],[1,-1,0],[-1,-1,0],2,-1);
    function at(z) {
      const dz=z-cam, dx=curve(z,alpine)-base-pan*dz-camX+(left?.29*dir*dz:0);
      const dy=height(z,alpine)-baseY-tilt*dz-eye;
      return (x,y)=>[dx+x,dy+y,dz*dir];
    }
    function face(p,x,y,w,h,t,l=1){quad(p(x,y+h),p(x+w,y+h),p(x+w,y),p(x,y),t,l)}
    function strip(p,q,x,y,u,v,t,l=1){quad(q(x,y),q(u,v),p(u,v),p(x,y),t,l)}
    const first=Math.floor(cam/12)-(back?12:2),last=first+(back?14:35);
    const edge=half+.84;
    for(let i=first;i<=last;i++){
      const z=i*12,p=at(z),q=at(z+12),r=at(z+4);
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
          strip(p,q,e,0,e+s*37,s===1?10:1,'grass',.91);
          if(near&&(s===1||Math.sin(i*.22)<.15)){
            for(let k=0;k<7;k++){
              const id=i*7+k+900*s,sz=1.5+hash(id+35)*3.2;
              const u=1.4+hash(id+12)*8;
              face(at(z+k*1.7),e+s*u-sz*.5,(s===1?.26:.02)*u-sz*.57,sz,sz,'tree'+(1+k%2),.54+hash(id)*.39);
            }
          }
          for(let k=0;k<4;k++){
            const id=i*12+k+100*s,idx=Math.floor(hash(id+3)*4);
            const tx=2+hash(id)*23,th=5+hash(id+41)*17,tw=th*[.32,.66,.54,.32][idx];
            if(s===-1&&Math.sin(i*.22)>0.1)continue;
            face(at(z+3*k),e+s*tx-tw/2,(s===1?.26:.02)*tx-.36,tw,th,'tree'+idx,.63+.35*hash(id+9));
          }
        }else{
          strip(p,q,e,.6,e,0,'wall',s===1?.74:1.1);
          if(i%3===0&&hash(i+s)>.24){
            let t=16+hash(i*s)*54,u=e+s*(18+hash(i+34)*45),v=u+s*18;
            let f=at(z+18),type='tower'+(hash(i)>.45?1:0);
            strip(p,f,u,t,u,-9,type,s===1?.72:1.05);
            face(back?f:p,u,-9,v-u,t+9,type,.86);
            face(p,u,t,1,2,2);
          }
          if(i%3===0){
            face(p,e-.075,0,.15,8.5,1);
            face(p,e,8.37,-2.8*s,.13,1);
            face(p,e-2.8*s,8.19,s*1.25,.18,7,1.4);
            face(p,e-.1,0,.2,1.7,2);
          }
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
    for(const car of g.cars){
      const dz=(car.z-cam)*dir;
      if(dz< -6||dz>365)continue;
      const m=car.kind,b=car.x,hh=[1.93,1.5,1.42,1.39][m],a=.99;
      const p=at(car.z),q=at(car.z+4.8);
      strip(p,q,b-.97,.018,b+.97,.018,5,.65);
      const paint=[6,4,2,3][m];
      face(at(car.z+.16),b-.87,.31,1.74,hh*.55,paint,.57);
      for(const s of [-1,1]){
        const v=b+s*.805;
        quad(p(v,hh*.73),at(car.z+1)(v,hh*.71),at(car.z+1)(v,.34),p(v,.34),2,.77);
        const u=b+s*a*.91;
        quad(p(u,hh),q(u,hh),q(u,0),p(u,0),'side'+m,s>0?.96:.81);
      }
      face(p,b-a,0,2*a,hh,'car'+m,.96);
      if(back){
        face(q,b-.94,.13,1.88,.75,3);face(q,b-.78,.87,1.56,hh-.9,2);
        const f=at(car.z+4.82);face(f,b-.43,.22,.86,.54,5);
        for(let s of [-1,1])face(f,b+.68*s-.19,.6,.38,.16,0,1.5);
      }
    }
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,count),gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,count/6);
  }
  return (g,opt,layout)=>{
    const W=canvas.width,H=canvas.height;
    render(g,opt,1,0,0,W,H);
    for(let i=0;i<2;i++){
      const [x,y,w,h]=layout[i];
      render(g,opt,-1,x*W,(1-y-h)*H,w*W,h*H,i===1);
    }
  };
}
function curve(z,t){return t?33*Math.sin(z/130)+9*Math.sin(z/72):49*Math.sin(z/230)+13*Math.sin(z/129)}
function heading(z,t){return (curve(z+1,t)-curve(z-1,t))*.5}
function height(z,t){return t?3.7*Math.sin(z/164)+1.4*Math.sin(z/76):1.2*Math.sin(z/184)}
