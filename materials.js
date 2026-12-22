'use strict';
const vertexSource=`
attribute vec3 pos;
attribute vec3 tex;
attribute vec4 normalRig;
uniform vec4 view, object, motion, head, drive, eye;
varying vec2 uv;
varying vec3 N,P;
varying float shade,corner;
mat2 rotation(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  uv=tex.xy/2048.;
  shade=tex.z;corner=normalRig.w;
  N=normalRig.xyz;
  P=pos;
  float rig=normalRig.w;
  if(object.w>1.5){
    // Cabin camera. Use an independent near plane so the driver's hands
    // can't clip through vehicles even during a hard stop.
    bool gt=drive.w>.5;
    if(rig>.5 && (rig<1.5||rig>4.5)){
      float weight=rig>4.5?clamp(rig-5.,0.,1.):1.;
      vec2 pivot=vec2(gt?-.03763:-.05914,-.35699)*.60;
      mat2 turn=rotation(-drive.x*weight);
      P.xy=pivot+turn*(P.xy-pivot);
      N.xy=turn*N.xy;
      float tilt=.103*(P.y-pivot.y)*weight;
      P.z+=tilt;N.yz=rotation(.103*weight)*N.yz;
    }else if(rig>1.5 && rig<3.5){
      bool tach=rig>2.5;
      vec2 center=vec2(tach?(gt?1045.:988.):(gt?761.:767.),gt?682.92:665.06);
      vec2 pivot=(center-vec2(930.,465.))*vec2(1.,-1.)*.823/930.;
      P.xy=pivot+rotation(-2.4-4.62*(tach?drive.z:drive.y))*(P.xy-pivot);
    }else if(rig>3.5){
      P.xy+=eye.zw;
    }
    P.xy-=head.xy;
    gl_Position=vec4(P.x+head.z*P.z,2.*P.y+head.w*P.z,P.z-.42,P.z);
  }else{
    if(object.w>.5){
      if(shade>6.5){
        float axle=rig<1.5?eye.z:eye.w;
        vec2 hub=vec2(eye.y,axle);
        P.yz=hub+rotation(motion.w)*(P.yz-hub);
      }
      P=vec3(P.x+motion.x*P.z,P.y+motion.y*P.z,P.z*motion.z)+object.xyz;
      N.z*=motion.z;
    }
    if(shade<0.)gl_Position=vec4(pos.xy,.99999,1.);
    else gl_Position=vec4(P.x*view.x+eye.x*P.z,P.y*view.y+view.z*P.z+view.w*P.x,
                          P.z*.999-.34,P.z);
  }
}`;
const fragmentSource=`
precision highp float;
uniform sampler2D atlas;
uniform vec3 haze;
uniform vec4 object, mirror, ambient, eye, drive, motion, scene;
uniform vec4 car0,car1,car2,car3,car4;
varying vec2 uv;
varying vec3 P,N;
varying float shade,corner;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float pulse(float d,float period){return abs(mod(d+period*.5,period)-period*.5);}
float worldShadow(vec3 p){
  float z=p.z+ambient.y;
  float gantry=1.-smoothstep(.42,1.3,pulse(z-74.+p.x*.23,288.));
  float light=1.-smoothstep(.06,.32,pulse(z+p.x*.72,36.));
  float shadow=gantry*.44;
  if(ambient.w>.5){
    float leaf=sin(1.7*z+p.x)*.34+sin(2.4*p.x+z*.91)*.41+sin(z*4.32-p.x*.71)*.14;
    shadow+=smoothstep(-.32,.48,leaf+.75*sin(z*.48)+.22*p.x)*.42;
  }else{
    shadow+=.29*light+.32*smoothstep(.35,.52,sin(.065*z+p.x*.045));
  }
  return 1.-min(.62,shadow);
}
vec3 roadMark(vec3 rgb,vec4 car,float rough,float wet){
  vec2 q=P.xz-car.xy;
  q.x-=car.z*q.y;
  vec2 dist=max(abs(q-vec2(0.,2.25))-vec2(.73,1.9),vec2(0.));
  float under=1.-smoothstep(.05,.79,length(dist));
  vec2 castDistance=max(abs(q-vec2(-1.06,2.4))-vec2(1.61,1.98),vec2(0.));
  float penumbra=1.-smoothstep(.04,.65,length(castDistance));
  rgb*=1.-under*.72;
  rgb*=1.-penumbra*.31*(1.-ambient.x);
  float reflection=abs(abs(q.x-.018*q.y)-.67);
  float tail=exp(-reflection*4.7-abs(q.y)*.45)*step(q.y,.1);
  return rgb+vec3(1.,.049,.011)*tail*(.16+wet*.93)*rough*car.w;
}
vec3 asphalt(vec3 rgb,float night,float wet){
  float z=P.z+ambient.y;
  float lamp=pulse(z,36.);
  float headlight=(1.-smoothstep(.04,.23,abs(P.x/P.z)*.35))*(1.-smoothstep(7.,68.,P.z));
  vec2 grain=texture2D(atlas,vec2(.02,.55)+fract(uv*vec2(2.7,5.3))*vec2(.33,.41)).rg;
  float patches=(grain.x-.36)*4.+.16*sin(z*2.37+3.*P.x);
  float rough=sat(rgb.b*3.1-.64+patches*.28);
  float beam=exp(-abs(P.x/P.z-scene.z)*5.);
  float light=worldShadow(P);
  rgb*=mix(vec3(.78,.83,.94),vec3(1.14,1.05,.95),light)*light;
  rgb+=vec3(.18,.087,.033)*beam*(1.-ambient.w)*light*(.32+rough);
  vec3 dark=rgb*vec3(.19,.27,.44)+vec3(.23,.26,.29)*headlight*(.27+rgb.g);
  dark+=vec3(.23,.139,.04)*exp(-lamp*.19)*(1.-ambient.w);
  rgb=mix(rgb,dark,night);
  if(wet>.5){
    float ripple=rough*.61+grain.y*.81+sin(z*4.23+P.x*.42)*.054;
    float angle=P.x/P.z;
    vec2 sampleUV=vec2(clamp(.5+angle*.38+.01*patches,.015,.98),.10+ambient.w*.125-ripple*.021);
    vec3 glow=texture2D(atlas,sampleUV).rgb;
    float reflections=exp(-abs(abs(P.x)-3.4)*1.95)*exp(-pulse(z-29.,36.)*.124);
    rgb=rgb*.58+glow*vec3(.44,.55,.72)*sat(ripple)*.5+vec3(.95,.55,.23)*reflections*sat(ripple)*(1.-ambient.w);
  }
  rgb=roadMark(rgb,car0,rough,wet);
  rgb=roadMark(rgb,car1,rough,wet);
  rgb=roadMark(rgb,car2,rough,wet);
  rgb=roadMark(rgb,car3,rough,wet);
  rgb=roadMark(rgb,car4,rough,wet);
  return rgb;
}
void main(){
  if(mirror.z>0.){
    vec2 p=(gl_FragCoord.xy-mirror.xy)*abs(mirror.zw);
    if(mirror.w<0.)p.y-=.13*p.x;
    p=p*p;
    if(dot(p,p)>1.)discard;
  }
  vec4 t=texture2D(atlas,uv);
  vec3 rgb=t.rgb;
  float night=ambient.x,wet=ambient.z;
  if(object.w>1.5){
    if(t.a<.39 && (shade<10.5||shade>16.5))discard;
    vec3 n=normalize(N+vec3(.00001));
    vec3 v=normalize(-P);
    if(dot(n,v)<0.)n=-n;
    float f=pow(1.-sat(dot(v,n)),3.);
    vec3 key=normalize(vec3(.82,.48,-.2));
    float diff=sat(dot(n,key));
    float spec=pow(sat(dot(normalize(key+v),n)),24.);
    float sun=scene.x;
    float rim=length((P.xy/P.z-vec2(-.054,-.357))*vec2(1.,1.03));
    float occlusion=1.-.52*exp(-abs(rim-.258)*37.)*step(.69,P.z);
    float lamp=exp(-pulse(ambient.y-P.x*4.,36.)*.31);
    float metal=step(11.9,shade)*step(shade,12.2)+step(17.9,shade)*step(shade,18.3);
    vec3 warm=vec3(1.,.65,.32);
    vec3 base=rgb*occlusion*(.69+.22*diff+.24*sun);
    base+=warm*(diff*.052+spec*(.071+.39*metal))*sun;
    base+=vec3(.18,.27,.38)*f*(.25+.7*metal);
    if(shade>10.9&&shade<11.1)base*=.69+.25*diff;
    if(shade>11.8&&shade<12.5)base*=.44+.4*diff+.27*spec;
    if(shade>16.8)base+=warm*spec*.093*sun;
    vec3 dark=base*vec3(.32,.44,.69)+vec3(.099,.20,.38)*f*.37;
    dark+=warm*lamp*(base*.91+spec*.18);
    float led=max(sat((rgb.b-rgb.r)*2.),sat((rgb.r-rgb.b)*1.7));
    dark+=rgb*led*.52;
    rgb=mix(base,dark,night);
    if(shade>12.5&&shade<15.5)rgb=t.rgb*(1.+night*.24);
    if(shade>13.5&&shade<14.5)rgb=vec3(1.,.21,.055);
    gl_FragColor=vec4(rgb,1.);return;
  }
  if(object.w>.5){
    vec3 n=normalize(N+vec3(.0001)),v=normalize(-P);
    if(dot(n,v)<0.)n=-n;
    float edge=pow(1.-sat(dot(n,v)),2.);
    vec3 refl=reflect(-v,n);
    vec2 st=vec2(.50+.45*refl.x,.066+.125*ambient.w-.053*refl.y);
    vec3 env=texture2D(atlas,st).rgb;
    if(shade>1.16&&shade<1.34){
      vec3 local=P-object.xyz;
      float z=local.z*motion.z,y=local.y-motion.y*z;
      vec2 side=vec2(512.*scene.y+4.+504.*z/scene.w,1070.-194.*y/scene.z)/2048.;
      vec4 flank=texture2D(atlas,side);
      float blend=smoothstep(.22,.91,corner);
      if(t.a<.64)blend=1.;
      if(flank.a>.48)t=mix(t,flank,blend);
      rgb=t.rgb;
    }
    if(t.a<.5)rgb=mix(vec3(.069,.084,.099),env*.39,.56);
    float gloss=shade<3.5?1.:.09;
    float rearLight=smoothstep(.43,.88,rgb.r-rgb.b*.84)*step(shade,1.35)*step(P.z,object.z+.54);
    float lamp=exp(-pulse(P.z+ambient.y,36.)*.3);
    rgb=rgb*mix(.84,1.02,worldShadow(P));
    float headlights=exp(-abs(P.x)*.18)*exp(-abs(P.z)*.058);
    rgb=mix(rgb,rgb*vec3(.29,.39,.61)+rgb*(.23+lamp*.49+headlights*.29),night);
    rgb+=gloss*(.064+.36*edge)*env;
    rgb+=gloss*vec3(.94,.69,.48)*pow(sat(dot(refl,normalize(vec3(.72,.19,-.66)))),32.)*.55;
    rgb+=vec3(1.,.052,.012)*rearLight*(.42+night);
    rgb+=vec3(.75,.11,.015)*rearLight*drive.y;
    if((P.x-object.x)*drive.x>.42 && rearLight>.08)rgb=vec3(1.,.51,.018);
    if(shade>3.5&&shade<4.5)rgb=vec3(.85,.94,1.);
    if(shade>4.5&&shade<5.5)rgb=vec3(1.,.033,.003);
    if(shade>5.5&&shade<6.5)rgb*=.49;
  }else{
    if(t.a<.42)discard;
    if(shade<0.){gl_FragColor=vec4(rgb,1.);return;}
    rgb*=shade;
    if(uv.x<.374&&uv.y>.522){
      rgb=asphalt(rgb,night,wet);
    }else{
      vec3 dark=rgb*vec3(.16,.23,.39);
      if(uv.y>.773&&uv.x>.373&&uv.x<.668){
        float lit=sat((rgb.r-rgb.b)*4.);
        dark+=rgb*lit*1.25;
      }
      if(uv.x>.822&&uv.x<.92&&uv.y>.916&&uv.y<.942)dark+=rgb;
      if(uv.y>.773&&uv.y<.9&&uv.x>.668&&uv.x<.9)dark+=rgb*.52;
      if(uv.x>.9||uv.y>.915)dark+=rgb*.48*exp(-P.z*.036);
      if(uv.x>.915)dark+=vec3(.24,.17,.08)*exp(-pulse(P.z+ambient.y,36.)*.28);
      rgb=mix(rgb,dark,night);
      if(uv.y>.915&&uv.x>.66&&uv.x<.73)rgb*=worldShadow(P);
    }
  }
  float mist=1.-exp(-P.z*(.0038+wet*.0015));
  rgb=mix(rgb,haze,min(.98,mist*mist*1.42));
  gl_FragColor=vec4(rgb,1.);
}`;
