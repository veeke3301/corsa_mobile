'use strict';
// A patch returns [x,y,z,atlasU,atlasV,material,rig]. Normals are shared
// across tessellation cells. Z points forward, Y up. Lengths are metres.
function meshBuilder(){
  const data=[];
  function patch(cols,rows,surface){
    const points=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)points.push(surface(i/cols,j/rows,i,j));
    const stride=cols+1;
    for(let n=0;n<points.length;n++){
      const i=n%stride,j=(n-i)/stride,p=points[n];
      const l=points[i?n-1:n],r=points[i<cols?n+1:n],a=points[j?n-stride:n],b=points[j<rows?n+stride:n];
      const x=r[0]-l[0],y=r[1]-l[1],z=r[2]-l[2],u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2];
      const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u,d=Math.hypot(nx,ny,nz)||1;
      points[n]=[...p.slice(0,6),nx/d,ny/d,nz/d,p[6]||0];
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const n=j*stride+i;
      for(const k of [n,n+1,n+stride,n+1,n+stride+1,n+stride])data.push(...points[k]);
    }
  }
  return {patch,finish:()=>new Float32Array(data)};
}
const TAU=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t;
const rad=(n)=>Math.cos(n*TAU),sinR=(n)=>Math.sin(n*TAU);
function sphere(patch,center,radii,paint,n=16){
  patch(n,n/2,(u,v)=>{
    const a=(v-.5)*3.1316,b=Math.cos(a);
    return paint(center[0]+radii[0]*b*rad(u),center[1]+radii[1]*Math.sin(a),center[2]+radii[2]*b*sinR(u),u,v);
  });
}
// Body sections at the rocker, bumper, shoulder, beltline, greenhouse and roof.
// Each entry specifies height, half-beam, tail, nose and corner radius.
const silhouettes=[
  [[.30,.84,.16,4.52,.23],[.41,.97,.04,4.70,.23],[.63,.98,.05,4.73,.19],[.78,.925,.12,4.67,.18],[1.08,.91,.14,4.60,.19],[1.19,.88,.17,3.55,.18],[1.76,.81,.21,3.18,.19],[1.85,.78,.26,3.08,.23],[1.89,.71,.36,2.95,.28]],
  [[.18,.82,.22,4.59,.32],[.27,.935,.04,4.82,.38],[.53,.975,.0,4.86,.42],[.79,.98,.05,4.77,.44],[.92,.94,.13,4.57,.43],[1,.90,.2,3.58,.33],[1.32,.8,.54,2.93,.36],[1.43,.74,.68,2.69,.39],[1.47,.65,.92,2.47,.43]],
  [[.16,.83,.2,4.54,.34],[.27,.93,.055,4.71,.39],[.5,.974,0,4.76,.45],[.72,.97,.026,4.67,.46],[.86,.94,.10,4.3,.46],[.96,.89,.54,3.41,.41],[1.22,.78,1.18,2.78,.39],[1.355,.68,1.59,2.53,.4],[1.39,.59,1.78,2.33,.4]],
  [[.15,.84,.24,4.48,.29],[.245,.936,.05,4.65,.3],[.54,.968,.0,4.67,.32],[.76,.975,.055,4.57,.36],[.9,.934,.12,4.11,.38],[.98,.85,.58,3.29,.34],[1.23,.765,1.24,2.82,.38],[1.32,.67,1.53,2.55,.39],[1.35,.58,1.72,2.4,.4]]
];
function vehicleMesh(m,far){
  const {patch,finish}=meshBuilder(),sections=silhouettes[m],top=sections.at(-1),H=top[0],L=sections[2][3];
  const tint=[6,4,2,3][m];
  const solid=(i,mat=2)=>(x,y,z)=>[x,y,z,1393+i*48,1903,mat];
  const rear=(x,y,z)=>[x,y,z,512*m+256+x*251,870-y/H*352,1];
  const side=(x,y,z)=>[x,y,z,m*512+4+z/L*504,1070-y/H*194,1];
  const ring=(u,k)=>{
    const [y,a,b,f,r]=sections[k],theta=Math.PI*u*.5;
    return [a-r+r*Math.sin(theta),y,b+r-r*Math.cos(theta)];
  };
  patch(far?4:12,8,(u,v,i,k)=>{
    const [w,y,z]=ring(0,k),x=(2*u-1)*w;
    return rear(x,y,z+.042*(2*u-1)**2);
  });
  for(const s of [-1,1]){
    patch(far?3:8,8,(u,v,i,k)=>{
      const [x,y,z]=ring(u,k);
      const corner=rear(x*s,y,z+.042);
      corner[5]=1.25;corner[6]=u;
      return corner;
    });
    patch(far?5:22,8,(u,v,i,k)=>{
      const [y,a,b,f,r]=sections[k],z=mix(b+r+.042,f-r,u);
      const flare=Math.exp(-((z-L*.206)**2)*7)+Math.exp(-((z-L*.807)**2)*7);
      return side(s*(a+.018*flare*Math.sin(u*Math.PI)*Math.max(0,1-Math.abs(y-.68)*3)),y,z);
    });
    patch(5,8,(u,v,i,k)=>{
      const [y,a,b,f,r]=sections[k],theta=Math.PI*u*.5;
      const x=s*(a-r+r*Math.cos(theta)),z=f-r+r*Math.sin(theta);
      return side(x,y,z);
    });
  }
  patch(6,8,(u,v,i,k)=>{
    const [y,a,b,f,r]=sections[k],x=(2*u-1)*(a-r);
    return solid(k>=5?2:tint,k>=5?3:2)(x,y,f+.033*(1-(2*u-1)**2));
  });
  patch(6,5,(u,v)=>solid(tint)((2*u-1)*top[1],H+.033*Math.sin(u*Math.PI)*Math.sin(v*Math.PI),mix(top[2],top[3],v)));
  // Headlamps, intakes and reflectors are separate parts visible in mirrors.
  sphere(patch,[0,.47,L+.014],[.49,.22,.076],solid(5),12);
  for(const s of [-1,1]){
    sphere(patch,[s*.595,.671,L-.108],[.212,.055,.116],solid(9,4),12);
    if(m===0){
      sphere(patch,[s*.66,.721,.107],[.135,.02,.025],solid(4,5),10);
    }
    if(!far){
      sphere(patch,[s*.972,H*.704,L*.657],[.142,.067,.117],solid(tint),12);
      sphere(patch,[s*.983,H*.704,L*.657-.061],[.115,.05,.062],solid(2),10);
    }
    for(let j=0;j<2;j++){
      const r=[.42,.372,.38,.378][m];
      const fraction=[[.216,.80],[.218,.813],[.22,.813],[.229,.812]][m][j];
      const center=fraction*L;
      const rim=far?10:28;
      patch(rim,3,(u,v,i,k)=>solid(5,6)(s*(.734+[0,.22,.253,.265][k]),r+r*rad(u)*[.94,1,.95,.81][k],center+r*sinR(u)*[.94,1,.95,.81][k]));
      patch(rim,far?1:3,(u,v)=>{
        const radius=r*(.002+.81*v),y=radius*rad(u),z=radius*sinR(u);
        return [s*(1.001+.005*v),r+y,center+z,m*512+4+fraction*504+z/L*504,1070-(r+y)/H*194,7,j+1];
      });
    }
  }
  // Undertray and recessed dark wheel wells.
  patch(1,1,(u,v)=>solid(5,6)(mix(-.86,.86,u),.188,mix(.18,L-.18,v)));
  if(m===0){
    sphere(patch,[0,1.016,-.074],[.399,.404,.17],rear,far?12:24);
  }
  if(m===3){
    sphere(patch,[0,1.018,.14],[.87,.033,.125],solid(3),16);
    for(const s of [-1,1])sphere(patch,[s*.58,.97,.16],[.036,.10,.08],solid(2),8);
  }
  return finish();
}
