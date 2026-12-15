/* Scene catalogue for the head-tracked window. Units are cm, screen plane z=0,
 * eye at z≈65. Each build returns {scene, update(t)}; objects with z>0 leave the screen.
 * Cube colours follow the Coding Cube themes (Wasteland enamel, Eisnacht glow). */
'use strict';
(function(){
const WASTE=['#b95037','#366baf','#d4ac47','#c77732','#55785b','#cec4a7'];
const GLOW=['#ff321c','#0864ff','#ffca05','#ab24ff','#06df69','#05d9f5'];
const cache={};
let fanModel=null;
function rng(seed){let s=seed;return()=>(s=s*16807%2147483647)/2147483647;}
// Screen-space layout: a layer at depth D whose top should appear at screen height y.
const atDepth=(v,D)=>v*(65+D)/65;
function canvasTex(T,key,size,draw){
 if(cache[key])return cache[key];
 const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);
 const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;t.userData={keep:true};
 return cache[key]=t;
}
function wasteFace(T,color,i){
 return canvasTex(T,'waste'+i,256,(c,s)=>{
  const r=rng(31+i*7);
  c.fillStyle='#211a14';c.fillRect(0,0,s,s);
  c.fillStyle=color;c.beginPath();c.roundRect?c.roundRect(10,10,s-20,s-20,22):c.rect(10,10,s-20,s-20);c.fill();
  for(let k=0;k<2600;k++){c.fillStyle=r()<.5?'#00000014':'#ffffff10';c.fillRect(r()*s,r()*s,1+r()*2,1+r()*2);}
  for(let k=0;k<7;k++){const x=r()*s,y=r()*s,rad=10+r()*40;const g=c.createRadialGradient(x,y,0,x,y,rad);
   g.addColorStop(0,'#5a2e15d0');g.addColorStop(.5,'#8f502e70');g.addColorStop(1,'#8f502e00');c.fillStyle=g;c.fillRect(x-rad,y-rad,rad*2,rad*2);}
  c.strokeStyle='#251e19a0';for(let k=0;k<14;k++){c.lineWidth=.6+r()*1.4;c.beginPath();const x=r()*s,y=r()*s;c.moveTo(x,y);c.lineTo(x+(r()-.5)*90,y+(r()-.5)*30);c.stroke();}
  const e=c.createRadialGradient(s/2,s/2,s*.25,s/2,s/2,s*.72);e.addColorStop(0,'#00000000');e.addColorStop(1,'#000000a0');c.fillStyle=e;c.fillRect(0,0,s,s);
  for(const [x,y] of [[34,34],[s-34,34],[34,s-34],[s-34,s-34]]){
   c.fillStyle='#37291e';c.beginPath();c.arc(x+1.5,y+1.5,9,0,7);c.fill();
   c.fillStyle='#9a8460';c.beginPath();c.arc(x,y,7,0,7);c.fill();
   c.strokeStyle='#30251c';c.lineWidth=2;c.beginPath();c.moveTo(x-4,y+4);c.lineTo(x+4,y-4);c.stroke();
  }
 });
}
function glowFace(T,color,i){
 return canvasTex(T,'glow'+i,256,(c,s)=>{
  const r=rng(77+i*13);
  c.fillStyle='#05070b';c.fillRect(0,0,s,s);
  c.strokeStyle=color;c.fillStyle=color;c.shadowColor=color;c.shadowBlur=14;c.lineCap='round';
  for(let k=0;k<11;k++){
   let x=40+Math.round(r()*8)*22,y=40+Math.round(r()*8)*22;c.lineWidth=2.5;c.beginPath();c.moveTo(x,y);
   for(let n=0;n<3;n++){if(r()<.5)x=clampN(x+(r()-.5)*120);else y=clampN(y+(r()-.5)*120);c.lineTo(x,y);}
   c.stroke();c.beginPath();c.arc(x,y,5,0,7);c.fill();
  }
  c.lineWidth=11;c.beginPath();c.roundRect?c.roundRect(14,14,s-28,s-28,26):c.rect(14,14,s-28,s-28);c.stroke();
 });
}
const clampN=v=>Math.max(30,Math.min(226,v));
function glowSprite(T){
 return canvasTex(T,'sprite',128,(c,s)=>{const g=c.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
  g.addColorStop(0,'#ffffffff');g.addColorStop(.25,'#ffffff80');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,s,s);});
}
function cubeMats(T,kind){
 return (kind==='glow'?GLOW:WASTE).map((col,i)=>kind==='glow'
  ?new T.MeshStandardMaterial({map:glowFace(T,col,i),emissiveMap:glowFace(T,col,i),emissive:0xffffff,emissiveIntensity:1.6,roughness:.35,metalness:.4})
  :new T.MeshStandardMaterial({map:wasteFace(T,col,i),roughness:.72,metalness:.28}));
}
// 3×3×3 cube; outer faces are scrambled like a game in progress, inner faces stay dark.
function buildCube(T,kind,size=8,gap=.45,seed=5){
 const mats=cubeMats(T,kind),inner=new T.MeshStandardMaterial({color:0x0b0c0d,roughness:.9});
 const r=rng(seed),group=new T.Group(),cubies=[],geo=new T.BoxGeometry(size,size,size);
 const step=size+gap;
 for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
  const outer=[x===1,x===-1,y===1,y===-1,z===1,z===-1];
  const m=new T.Mesh(geo,outer.map(o=>o?mats[Math.floor(r()*6)]:inner));
  m.position.set(x*step,y*step,z*step);m.userData.home=m.position.clone();m.userData.spin=new T.Vector3(r()-.5,r()-.5,r()-.5);
  group.add(m);cubies.push(m);
 }
 return {group,cubies};
}
// Silhouette layer; mesa=true flattens peaks into table mountains.
function ridge(T,{D,base,amp,color,seed,mesa=false,w,h,freq=1}){
 const W=atDepth(w+100,D)*1.6,r=rng(seed),ph=[r()*9,r()*9,r()*9],s=new T.Shape();
 const Y0=atDepth(base*h,D),A=atDepth(amp*h,D);s.moveTo(-W/2,Y0-atDepth(h,D));
 for(let i=0;i<=160;i++){
  const u=i/160;let n=.5+.3*Math.sin(u*11*freq+ph[0])+.2*Math.sin(u*27*freq+ph[1])+.1*Math.sin(u*63*freq+ph[2]);
  if(mesa)n=Math.min(n,.78)+(n>.78?.02*Math.sin(u*200):0);
  s.lineTo(-W/2+u*W,Y0+A*n);
 }
 s.lineTo(W/2,Y0-atDepth(h,D));
 const m=new T.Mesh(new T.ShapeGeometry(s),new T.MeshBasicMaterial({color,fog:false}));m.position.z=-D;return m;
}
function skyPlane(T,key,D,w,h,stops){
 const tex=canvasTex(T,key,256,(c,s)=>{const g=c.createLinearGradient(0,0,0,s);stops.forEach(([p,col])=>g.addColorStop(p,col));c.fillStyle=g;c.fillRect(0,0,s,s);});
 const W=atDepth(w+100,D)*1.6,H=atDepth(h+70,D)*1.6;
 const m=new T.Mesh(new T.PlaneGeometry(W,H),new T.MeshBasicMaterial({map:tex,fog:false,depthWrite:false}));m.position.z=-D;return m;
}
function particles(T,{count,w,h,zNear,zFar,color,size,opacity=.8,seed}){
 const r=rng(seed),pos=new Float32Array(count*3);
 for(let i=0;i<count;i++){const z=zNear+(zFar-zNear)*r();const k=(65-z)/65;pos[i*3]=(r()-.5)*(w+30)*k;pos[i*3+1]=(r()-.5)*(h+20)*k;pos[i*3+2]=z;}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));
 const p=new T.Points(g,new T.PointsMaterial({color,size,map:glowSprite(T),transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}));
 p.userData={bounds:{w,h,zNear,zFar}};return p;
}
function drift(p,dt,vx,vy){
 const a=p.geometry.attributes.position,{w,h,zNear,zFar}=p.userData.bounds;
 for(let i=0;i<a.count;i++){
  const z=a.getZ(i),k=(65-z)/65,hw=(w+30)*k/2,hh=(h+20)*k/2;
  let x=a.getX(i)+vx*dt*(1+Math.sin(i)*.5),y=a.getY(i)+vy*dt*(1+Math.cos(i)*.4);
  if(x>hw)x=-hw;if(x<-hw)x=hw;if(y<-hh)y=hh;if(y>hh)y=-hh;a.setXY(i,x,y);
 }
 a.needsUpdate=true;
}
function halo(T,color,size,z){const s=new T.Sprite(new T.SpriteMaterial({map:glowSprite(T),color,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending}));s.scale.set(size,size,1);s.position.z=z;return s;}

// --- Aquarium helpers: photo fish on a two-sided lens body, steered by a boid swarm with hard capsule collisions. ---
// Keys the flat magenta backdrop of a generated photo to alpha, despills the edge and crops to the subject.
function keyedTex(T,url,done){
 if(cache[url]){done(cache[url]);return;}
 const img=new Image();
 img.onload=()=>{
  const W=img.naturalWidth,H=img.naturalHeight,c=document.createElement('canvas');c.width=W;c.height=H;
  const x=c.getContext('2d');x.drawImage(img,0,0);const d=x.getImageData(0,0,W,H),p=d.data;
  let x0=W,y0=H,x1=0,y1=0;
  for(let i=0;i<W*H;i++){const r=p[i*4],g=p[i*4+1],b=p[i*4+2],m=Math.min(r,b)-g;
   const a=Math.max(0,Math.min(1,1-(m-70)/90));
   if(a<1&&m>0){const k=m*(1-a*.3);p[i*4]=Math.max(0,r-k);p[i*4+2]=Math.max(0,b-k);}
   p[i*4+3]=a*255;if(a>.5){const px=i%W,py=(i/W)|0;if(px<x0)x0=px;if(px>x1)x1=px;if(py<y0)y0=py;if(py>y1)y1=py;}}
  x.putImageData(d,0,0);
  const cw=x1-x0+1,ch=y1-y0+1,s=Math.min(1,768/Math.max(cw,ch)),o=document.createElement('canvas');
  o.width=Math.max(4,Math.round(cw*s));o.height=Math.max(4,Math.round(ch*s));o.getContext('2d').drawImage(c,x0,y0,cw,ch,0,0,o.width,o.height);
  const t=new T.CanvasTexture(o);t.encoding=T.sRGBEncoding;t.anisotropy=8;t.userData={keep:true,aspect:cw/ch};
  done(cache[url]=t);};
 img.onerror=()=>done(null);img.src=url;
}
// Unit lens, nose at +x, x∈[-1,1], y∈[-.5,.5]; both faces bulge like a fish flank and share the photo UVs.
function lensGeo(T,thick=.17){
 const f=new T.PlaneGeometry(2,1,40,20),p=f.attributes.position;
 for(let i=0;i<p.count;i++){const u=p.getX(i),v=p.getY(i)*2,e=1-u*u*(u<0?.85:1)-v*v;p.setZ(i,thick*Math.sqrt(Math.max(0,e))*(u<0?.4+.6*(1+u):1));}
 const b=f.clone();b.scale(1,1,-1);const ix=b.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+2];ix[i+2]=t;}
 const g=new T.BufferGeometry(),n=p.count,pos=new Float32Array(n*6),uv=new Float32Array(n*4),idx=[];
 pos.set(p.array,0);pos.set(b.attributes.position.array,n*3);uv.set(f.attributes.uv.array,0);uv.set(b.attributes.uv.array,n*2);
 f.index.array.forEach(k=>idx.push(k));ix.forEach(k=>idx.push(k+n));
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 return g;
}
// Body wave grows towards the tail; aPhase advances with each fish's swim speed.
function swimMaterial(T,opts){
 const m=new T.MeshStandardMaterial({roughness:.42,metalness:.08,alphaTest:.5,side:T.FrontSide,...opts});
 m.onBeforeCompile=s=>{
  s.vertexShader='attribute float aPhase;\n'+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nfloat tw=smoothstep(.55,-1.,position.x);transformed.z+=sin(position.x*3.1-aPhase)*.2*tw+sin(aPhase*.5)*.03;');};
 return m;
}
// Closest distance between segments p1-q1 and p2-q2 (capsule axes); writes the closest points into c1, c2.
const V=[];
function segDist(p1,q1,p2,q2,c1,c2){
 const d1=V[0].subVectors(q1,p1),d2=V[1].subVectors(q2,p2),r=V[2].subVectors(p1,p2);
 const a=d1.dot(d1),e=d2.dot(d2),f=d2.dot(r),c=d1.dot(r),b=d1.dot(d2),den=a*e-b*b;
 let s=den>1e-9?Math.max(0,Math.min(1,(b*f-c*e)/den)):0,t=(b*s+f)/e;
 if(t<0){t=0;s=Math.max(0,Math.min(1,-c/a));}else if(t>1){t=1;s=Math.max(0,Math.min(1,(b-c)/a));}
 c1.copy(p1).addScaledVector(d1,s);c2.copy(p2).addScaledVector(d2,t);return c1.distanceTo(c2);
}
// One swarm for all species. Soft rules steer (cohesion, alignment, separation, bounds, obstacles);
// a positional pass then pushes overlapping capsules apart, so no fish passes through another or a rock.
function reef(T,{species,w,h,floorY,obstacles}){
 if(!V.length)V.push(new T.Vector3(),new T.Vector3(),new T.Vector3());
 const group=new T.Group(),fish=[],geo=lensGeo(T);
 species.forEach(sp=>{
  const r=rng(sp.seed),ph=new Float32Array(sp.n),mat=swimMaterial(T,{color:sp.tint||0xffffff}),g=geo.clone();
  g.setAttribute('aPhase',new T.InstancedBufferAttribute(ph,1));
  const mesh=new T.InstancedMesh(g,mat,sp.n);mesh.frustumCulled=false;mesh.visible=false;group.add(mesh);
  sp.mesh=mesh;sp.ph=ph;sp.aspect=sp.aspect||2.4;
  keyedTex(T,sp.tex,t=>{if(t){mat.map=t;sp.aspect=t.userData.aspect;}else{mat.color.set(sp.fallback||0x88aabb);mat.alphaTest=0;}mat.needsUpdate=true;mesh.visible=true;});
  for(let i=0;i<sp.n;i++){const z=-(sp.zMin+r()*(sp.zMax-sp.zMin));
   fish.push({sp,i,len:sp.len*(.8+r()*.4),p:new T.Vector3((r()-.5)*atDepth(w,-z),sp.y0*atDepth(h*.5,-z)+(r()-.5)*atDepth(h,-z)*.3,z),
    v:new T.Vector3(r()<.5?-1:1,(r()-.5)*.2,(r()-.5)*.4).multiplyScalar(sp.speed),q:new T.Quaternion(),phase:r()*40,seed:r()*100,ax:new T.Vector3(),bx:new T.Vector3()});}
 });
 const acc=new T.Vector3(),tmp=new T.Vector3(),coh=new T.Vector3(),ali=new T.Vector3(),c1=new T.Vector3(),c2=new T.Vector3(),m=new T.Matrix4(),
  up=new T.Vector3(0,1,0),fw=new T.Vector3(),side=new T.Vector3(),uu=new T.Vector3(),qt=new T.Quaternion(),sc=new T.Vector3(),
  rad=f=>f.len*.5/f.sp.aspect*.62,half=f=>f.len*.36;
 function axis(f){fw.copy(f.v).normalize();f.ax.copy(f.p).addScaledVector(fw,half(f));f.bx.copy(f.p).addScaledVector(fw,-half(f));}
 fish.forEach(axis);
 return {group,fish,update(t,dt){
  const N=fish.length;
  for(let i=0;i<N;i++){const f=fish[i],sp=f.sp,D=-f.p.z;acc.set(0,0,0);coh.set(0,0,0);ali.set(0,0,0);
   let nb=0;
   for(let j=0;j<N;j++){if(i===j)continue;const o=fish[j];if(Math.abs(o.p.z-f.p.z)>sp.view)continue;
    tmp.subVectors(f.p,o.p);const d=tmp.length(),min=(rad(f)+rad(o))*1.6+half(f)*.6;
    if(d<min&&d>1e-4)acc.addScaledVector(tmp,(min-d)/(d*min)*sp.sep*sp.speed);
    if(o.sp===sp&&d<sp.view){coh.add(o.p);ali.add(o.v);nb++;}}
   if(nb){coh.multiplyScalar(1/nb).sub(f.p);acc.addScaledVector(coh,sp.coh);acc.addScaledVector(ali.multiplyScalar(1/nb).sub(f.v),sp.ali);}
   // Wander: each fish drifts along its own slowly turning heading.
   const a=t*.13+f.seed;acc.x+=Math.sin(a)*sp.speed*.25;acc.y+=Math.sin(a*1.7)*sp.speed*.08;acc.z+=Math.cos(a*.9)*sp.speed*.15;
   // Bounds: depth band, visible width with margin, floor to surface.
   const X=atDepth(w*.5,D)*sp.xSpan,top=atDepth(h*.5,D)*.92,bot=floorY+rad(f)*3+2;
   if(f.p.x>X)acc.x-=(f.p.x-X)*.8;if(f.p.x<-X)acc.x+=(-X-f.p.x)*.8;
   if(f.p.y>top)acc.y-=(f.p.y-top)*1.2;if(f.p.y<bot)acc.y+=(bot-f.p.y)*1.5;
   if(D<sp.zMin)acc.z-=(sp.zMin-D)*1.2;if(D>sp.zMax)acc.z+=(D-sp.zMax)*1.2;
   // Look ahead and steer around rocks, kelp and the manta before touching them.
   obstacles.forEach(o=>{tmp.subVectors(f.p,o.c);if(o.vertical)tmp.y=0;const d=tmp.length(),R=o.r+rad(f)+f.len*1.2;
    if(d<R&&d>1e-4)acc.addScaledVector(tmp,(R-d)/(d*R)*sp.speed*6);});
   f.v.addScaledVector(acc,dt);
   const hz=Math.hypot(f.v.x,f.v.z);f.v.y=Math.max(-hz*.35,Math.min(hz*.35,f.v.y));
   const s=f.v.length(),cl=Math.max(sp.speed*.45,Math.min(sp.speed*1.6,s));if(s>1e-6)f.v.multiplyScalar(cl/s);
  }
  fish.forEach(f=>{f.p.addScaledVector(f.v,dt);axis(f);});
  // Hard constraint: two passes of capsule-capsule and capsule-obstacle separation.
  for(let pass=0;pass<2;pass++){
   for(let i=0;i<N;i++){const f=fish[i];
    for(let j=i+1;j<N;j++){const o=fish[j];if(Math.abs(o.p.z-f.p.z)>f.len+o.len)continue;
     const R=rad(f)+rad(o),d=segDist(f.bx,f.ax,o.bx,o.ax,c1,c2);
     if(d<R){tmp.subVectors(c1,c2);if(d<1e-5)tmp.set(0,0,1);else tmp.divideScalar(d);const push=(R-d)*.5;
      f.p.addScaledVector(tmp,push);o.p.addScaledVector(tmp,-push);axis(f);axis(o);}}
    obstacles.forEach(o=>{tmp.subVectors(f.p,o.c);if(o.vertical)tmp.y=0;const d=tmp.length(),R=o.r+rad(f);
     if(d<R&&d>1e-5){f.p.addScaledVector(tmp,(R-d)/d);axis(f);}});
    if(f.p.z>-(f.len*.6+2)){f.p.z=-(f.len*.6+2);axis(f);}
   }}
  // Orientation eases towards the velocity; tail beat follows speed.
  fish.forEach(f=>{const sp=f.sp;fw.copy(f.v).normalize();side.crossVectors(fw,up).normalize();uu.crossVectors(side,fw);
   m.makeBasis(fw,uu,side);qt.setFromRotationMatrix(m);f.q.slerp(qt,1-Math.exp(-dt*5));
   const s=f.len/2;sc.set(s,s*2/sp.aspect,s);m.compose(f.p,f.q,sc);sp.mesh.setMatrixAt(f.i,m);
   f.phase+=dt*(5+f.v.length()/f.len*5);sp.ph[f.i]=f.phase;});
  species.forEach(sp=>{sp.mesh.instanceMatrix.needsUpdate=true;sp.mesh.geometry.attributes.aPhase.needsUpdate=true;});
 }};
}
function gradTex(T,key,stops,horizontal=false){
 return canvasTex(T,key,128,(c,s)=>{const g=horizontal?c.createLinearGradient(0,0,s,0):c.createLinearGradient(0,0,0,s);stops.forEach(([p,col])=>g.addColorStop(p,col));c.fillStyle=g;c.fillRect(0,0,s,s);});
}
function causticTex(T){
 return canvasTex(T,'caustic',256,(c,s)=>{c.fillStyle='#000';c.fillRect(0,0,s,s);c.strokeStyle='rgba(170,240,255,.55)';c.lineWidth=2.2;
  const r=rng(77);for(let i=0;i<70;i++){c.beginPath();const x=r()*s,y=r()*s,R=8+r()*22;
   for(let a=0;a<=7;a++){const ang=a/7*Math.PI*2,rr=R*(.7+r()*.5);c[a?'lineTo':'moveTo'](x+Math.cos(ang)*rr,y+Math.sin(ang)*rr);}c.stroke();}});
}

// Inner sphere with a photo by azimuth/elevation (half-angles AZ, EL). Shader works in raw sRGB, no tone mapping,
// so the photo shows as painted; edge colours are averaged from the photo so the fade has no seam.
function waterDome(T,url,AZ=.7,EL=.4){
 const u={map:{value:null},has:{value:0},t:{value:0},top:{value:new T.Color('#3fb4d6')},mid:{value:new T.Color('#137aa0')},bot:{value:new T.Color('#0a4d6e')},
  surf:{value:new T.Color('#6cc3df')},deep:{value:new T.Color('#031621')},AZ:{value:AZ},EL:{value:EL}};
 const m=new T.Mesh(new T.SphereGeometry(2000,64,32),new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D map;uniform float has,t,AZ,EL;uniform vec3 top,mid,bot,surf,deep;varying vec3 vDir;
  void main(){vec3 d=normalize(vDir);float az=atan(d.x,-d.z),el=asin(clamp(d.y,-1.,1.));
   vec3 c=el>0.?mix(mid,top,smoothstep(0.,EL,el)):mix(mid,bot,smoothstep(0.,EL,-el));
   c=mix(c,surf,smoothstep(EL*.7,1.25,el));c=mix(c,deep,smoothstep(-EL*.7,-1.2,el));
   float sh=smoothstep(.55,1.3,el)*(.5+.5*sin(d.x*38.+t*1.3+sin(d.z*21.+t*.7))*sin(d.z*33.-t*1.1+sin(d.x*17.)));
   c+=surf*sh*.12;
   vec2 uv=vec2(.5+az/(2.*AZ),.5+el/(2.*EL));
   float e=smoothstep(0.,.2,uv.x)*smoothstep(1.,.8,uv.x)*smoothstep(0.,.16,uv.y)*smoothstep(1.,.84,uv.y);
   c=mix(c,texture2D(map,clamp(uv,0.,1.)).rgb,e*has);gl_FragColor=vec4(c,1.);}`}));
 m.renderOrder=-1;m.frustumCulled=false;
 new T.TextureLoader().load(url,tx=>{
  const cv=document.createElement('canvas');cv.width=32;cv.height=18;const g=cv.getContext('2d');g.drawImage(tx.image,0,0,32,18);
  const avg=(x0,y0,x1,y1)=>{const p=g.getImageData(x0,y0,x1-x0,y1-y0).data,a=[0,0,0];for(let i=0;i<p.length;i+=4)for(let k=0;k<3;k++)a[k]+=p[i+k];
   const n=p.length/4;return new T.Color(a[0]/n/255,a[1]/n/255,a[2]/n/255);};
  u.top.value=avg(0,0,32,2);u.bot.value=avg(0,16,32,18);u.mid.value=avg(0,7,2,11).lerp(avg(30,7,32,11),.5);
  u.map.value=tx;u.has.value=1;});
 return m;
}

const scenes=[
{id:'aquarium',name:'Hotel-Aquarium · Suite unter Wasser',build(T,{w,h}){
 const S=new T.Scene(),W0=0x0a4d6e;S.background=new T.Color(0x0c5d86);
 S.fog=new T.FogExp2(W0,.0045);
 S.add(new T.HemisphereLight(0x9fe6ff,0x08263a,1.0));
 const sun=new T.DirectionalLight(0xdff8ff,1.1);sun.position.set(20,120,-40);S.add(sun);
 // Far water: the photo lives on a dome around the viewer, mapped by angle, and fades into a water
 // column sampled from its own edges. No rim to look past; overhead the surface glows like Snell's window.
 const dome=waterDome(T,'bilder/tiefsee-hintergrund-riff.jpg');S.add(dome);
 // Water surface overhead: two scrolling ripple layers, additive, fading with distance via vertex colours.
 // Real geometry, so lowering the head reveals it with parallax instead of an empty gradient.
 const surfY=h/2+90,surfLayers=[0,1].map(i=>{const g=new T.PlaneGeometry(1400,900,1,30),p=g.attributes.position,col=[];
  for(let k=0;k<p.count;k++){const f=Math.pow((p.getY(k)+450)/900,1.6)*.8;col.push(f,f,f);}
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  const tx=causticTex(T).clone();tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(36+i*13,24+i*9);tx.needsUpdate=true;
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color:i?0x4fa6c0:0x8fd2e6,map:tx,vertexColors:true,transparent:true,opacity:i?.18:.3,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide}));
  m.rotation.x=Math.PI/2;m.position.set(0,surfY+i*3,-452);S.add(m);return tx;});
 const sheen=new T.Mesh(new T.PlaneGeometry(1400,900,1,30),new T.MeshBasicMaterial({color:0x5fb8d6,vertexColors:true,transparent:true,opacity:.12,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide}));
 sheen.geometry.setAttribute('color',S.children[S.children.length-1].geometry.attributes.color);sheen.rotation.x=Math.PI/2;sheen.position.set(0,surfY+5,-452);S.add(sheen);
 // Seafloor with drifting caustics.
 const ct=causticTex(T).clone();ct.wrapS=ct.wrapT=T.RepeatWrapping;ct.repeat.set(10,3);ct.needsUpdate=true;
 const floor=new T.Mesh(new T.PlaneGeometry(1600,300),new T.MeshStandardMaterial({color:0xc9b48a,roughness:1,emissive:0xffffff,emissiveMap:ct,emissiveIntensity:.55}));
 floor.rotation.x=-Math.PI/2;floor.position.set(0,-h*.5-26,-150);S.add(floor);
 // Rocks: noisy, smooth-shaded boulders with mottled growth; each is also a swim obstacle.
 const r=rng(11),floorY=-h*.5-26,obstacles=[],tints=[0x3b3a33,0x463c30,0x343a3d,0x4d4234];
 for(let i=0;i<40;i++){const D=30+Math.pow(r(),1.6)*260,x=(r()-.5)*atDepth(w+40,D)*1.1,R=5+r()*14;
  const g=new T.IcosahedronGeometry(1,4),p=g.attributes.position,col=[],nor=[];
  for(let k=0;k<p.count;k++){const vx=p.getX(k),vy=p.getY(k),vz=p.getZ(k),n=1+.22*Math.sin(vx*3.1+i)*Math.sin(vy*2.7+i*1.3)+.1*Math.sin(vz*7.3+vx*5.1)+.05*Math.sin(vy*15+vz*11);
   p.setXYZ(k,vx*n,vy*n,vz*n);nor.push(vx,vy,vz);const moss=Math.max(0,Math.min(1,(vy-.1)*2.5))*(.6+.4*Math.sin(vx*9+vz*7)),sp=.75+.25*Math.sin(vx*23+vy*17)*Math.sin(vz*19);
   col.push(sp*(1-moss*.45),sp*(1+moss*.25),sp*(1-moss*.55));}
  // Unit-sphere normals keep the boulder smooth (the icosphere is non-indexed and would shade flat).
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color:tints[i%4],roughness:1,vertexColors:true}));
  const sy=.55+r()*.4;m.scale.set(R*(1+r()*.5),R*sy,R);m.position.set(x,floorY+R*sy*.55,-D);m.rotation.y=r()*6;S.add(m);
  obstacles.push({c:m.position.clone().setY(floorY+R*sy*.5),r:R*1.05});}
 // Kelp: keyed photo stalks swaying from the root; falls back to green ribbons until the photo is there.
 const kelpMat=new T.MeshStandardMaterial({color:0x2c6b3a,roughness:.8,side:T.DoubleSide,alphaTest:.45});kelpMat.userData.time={value:0};
 kelpMat.onBeforeCompile=s=>{s.uniforms.uTime=kelpMat.userData.time;s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\nfloat k=uv.y*uv.y;vec4 wp=modelMatrix*vec4(0.,0.,0.,1.);transformed.x+=sin(uTime*.9+wp.z*.05+wp.x*.1+uv.y*3.)*.18*k;transformed.z+=cos(uTime*.7+wp.x*.07)*.08*k;');};
 const kelps=[];[[-.46,60],[.47,80],[-.3,110],[.3,140],[-.12,190],[.4,240],[-.42,280],[.15,330],[-.25,400],[.05,460]].forEach(([fx,D],i)=>{
  const H=atDepth(h,D)*.85+30,m=new T.Mesh(new T.PlaneGeometry(1,1,1,24),kelpMat);m.scale.set(H*.06,H,1);
  m.position.set(atDepth(w*fx,D),floorY+H/2-2,-D);m.rotation.y=(r()-.5)*.8;S.add(m);kelps.push(m);
  obstacles.push({c:m.position.clone(),r:H*.08,vertical:true});});
 keyedTex(T,'bilder/fische/seetang.png',t=>{if(!t)return;kelpMat.map=t;kelpMat.color.set(0xffffff);kelpMat.needsUpdate=true;
  kelps.forEach(m=>m.scale.x=m.scale.y*t.userData.aspect);});
 // Sun shafts: additive slanted planes.
 const rayTex=gradTex(T,'ray',[[0,'rgba(220,250,255,0.75)'],[.7,'rgba(160,230,255,0.15)'],[1,'rgba(160,230,255,0)']]);
 const rays=[];for(let i=0;i<9;i++){const D=80+i*70,m=new T.Mesh(new T.PlaneGeometry(14+r()*26,atDepth(h,D)*2.2),
  new T.MeshBasicMaterial({map:rayTex,transparent:true,opacity:.18,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide}));
  m.position.set((r()-.5)*atDepth(w,D),atDepth(h*.3,D),-D);m.rotation.z=.32+(r()-.5)*.15;S.add(m);rays.push(m);}
 // Photo fish in depth bands from right behind the glass to the far haze, one shared swarm.
 const F='bilder/fische/',mantaObs={c:new T.Vector3(0,0,-220),r:34};obstacles.push(mantaObs);
 const swarm=reef(T,{w,h,floorY,obstacles,species:[
  {tex:F+'clownfisch.png',n:3,len:7,zMin:8,zMax:30,y0:-.4,speed:6,xSpan:.8,view:18,sep:2,coh:.02,ali:.3,seed:3,fallback:0xff8a2a},
  {tex:F+'doktorfisch.png',n:3,len:10,zMin:20,zMax:55,y0:.2,speed:7,xSpan:1,view:25,sep:2,coh:.03,ali:.4,seed:9,fallback:0x2f6cff},
  {tex:F+'kaiserfisch.png',n:2,len:14,zMin:45,zMax:95,y0:-.1,speed:6,xSpan:1.1,view:30,sep:2,coh:.01,ali:.2,seed:13,fallback:0x3040a0},
  {tex:F+'gelber-segelflossler.png',n:16,len:6,zMin:55,zMax:120,y0:-.2,speed:9,xSpan:1.1,view:30,sep:2.5,coh:.25,ali:.9,seed:5,fallback:0xf4e04d},
  {tex:F+'wimpelfisch.png',n:10,len:8,zMin:100,zMax:180,y0:.3,speed:8,xSpan:1.2,view:40,sep:2.5,coh:.2,ali:.8,seed:17,fallback:0xeeeeee},
  {tex:F+'sardine.png',n:70,len:4.5,zMin:150,zMax:260,y0:.35,speed:16,xSpan:1.4,view:30,sep:3,coh:.6,ali:1.6,seed:21,fallback:0xbfd8e8},
  {tex:F+'sardine.png',n:70,len:7,zMin:380,zMax:560,y0:.45,speed:14,xSpan:1.6,view:60,sep:3,coh:.5,ali:1.4,seed:41,fallback:0x8fb6c8},
 ]});S.add(swarm.group);S.userData.swarm=swarm;
 // Manta: flat diamond flapping its wings, gliding through the middle distance.
 const ms=new T.Shape();ms.moveTo(18,0);ms.quadraticCurveTo(4,6,-4,30);ms.quadraticCurveTo(-6,8,-16,0);ms.quadraticCurveTo(-6,-8,-4,-30);ms.quadraticCurveTo(4,-6,18,0);
 const mg=new T.ShapeGeometry(ms,12);mg.rotateX(-Math.PI/2);
 const mantaMat=new T.MeshStandardMaterial({color:0x223845,roughness:.7,side:T.DoubleSide});mantaMat.userData.time={value:0};
 mantaMat.onBeforeCompile=s=>{s.uniforms.uTime=mantaMat.userData.time;s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\nfloat a=abs(position.z)/30.;transformed.y+=sin(uTime*1.4-a*1.2)*a*a*11.;');};
 const manta=new T.Mesh(mg,mantaMat),tail=new T.Mesh(new T.CylinderGeometry(.2,.6,22,5),mantaMat);tail.rotation.z=Math.PI/2;tail.position.x=-26;manta.add(tail);S.add(manta);
 // Bubbles and motes stay behind the glass; the room side is dry.
 const bubbles=particles(T,{count:260,w,h,zNear:-3,zFar:-320,color:0xe8fbff,size:.7,opacity:.7,seed:15});S.add(bubbles);
 const motes=particles(T,{count:500,w,h,zNear:-2,zFar:-200,color:0x9fdcf0,size:.25,opacity:.45,seed:16});S.add(motes);
 // Hotel window: brass frame on the screen edges, marble sill reaching into the room, velvet curtains.
 const brass=new T.MeshStandardMaterial({color:0xb8913f,roughness:.3,metalness:.9,fog:false}),fr=1.6;
 [[0,h/2+fr/2,w+fr*2,fr],[0,-h/2-fr/2,w+fr*2,fr],[-w/2-fr/2,0,fr,h],[w/2+fr/2,0,fr,h]].forEach(([x,y,bw,bh])=>{
  const b=new T.Mesh(new T.BoxGeometry(bw,bh,3),brass);b.position.set(x,y,.5);S.add(b);});
 const mull=new T.Mesh(new T.BoxGeometry(.8,h,1.6),brass);mull.position.set(w*.17,0,0);S.add(mull);
 const sill=new T.Mesh(new T.BoxGeometry(w+12,1.6,16),new T.MeshStandardMaterial({color:0xece4d8,roughness:.25,metalness:.05,fog:false}));
 sill.position.set(0,-h/2-1.6,8);S.add(sill);
 S.add(new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:gradTex(T,'glassRefl',[[0,'rgba(255,220,170,0.10)'],[.45,'rgba(255,220,170,0)'],[1,'rgba(255,200,150,0.06)']],true),transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending})));
 const curtainMat=new T.MeshStandardMaterial({color:0x7a2e2a,roughness:.85,side:T.DoubleSide,fog:false});
 [-1,1].forEach(sd=>{const g=new T.PlaneGeometry(9,h+10,24,1),p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getX(i)*1.4)*1.2);g.computeVertexNormals();
  const c=new T.Mesh(g,curtainMat);c.position.set(sd*(w/2+1.5),0,10);S.add(c);});
 const lamp=new T.PointLight(0xffc88a,1.4,90);lamp.position.set(0,h*.4,40);S.add(lamp);
 let last=0;
 return {scene:S,update(t){const dt=t-last;last=t;
  swarm.update(t,Math.min(.05,Math.max(0,dt)));kelpMat.userData.time.value=t;mantaMat.userData.time.value=t;
  ct.offset.set(t*.012,t*.02);dome.material.uniforms.t.value=t;surfLayers[0].offset.set(t*.01,t*.006);surfLayers[1].offset.set(-t*.007,t*.009);floor.material.emissiveIntensity=.45+.15*Math.sin(t*1.7);
  rays.forEach((m,i)=>{m.material.opacity=.12+.08*Math.sin(t*.4+i*1.7);m.rotation.z=.32+Math.sin(t*.15+i)*.05;});
  const mx=-1+((t*.035)%1)*2;manta.position.set(mx*atDepth(w,220)*1.1,atDepth(h*.12,220)+Math.sin(t*.3)*8,-220);manta.rotation.set(Math.sin(t*.3)*.08,-.15,0);mantaObs.c.copy(manta.position);
  drift(bubbles,dt,.2,4.5);drift(motes,dt,.6,-.3);
 }};
}},
{id:'wasteland',name:'Wasteland · Ebenen bis zum Horizont',build(T,{w,h}){
 const S=new T.Scene();S.background=new T.Color(0xd9a275);
 S.add(new T.HemisphereLight(0xffd7a8,0x4a2a18,1.1));
 const sun=new T.DirectionalLight(0xffb06a,2.4);sun.position.set(-60,30,-40);S.add(sun);
 const rim=new T.DirectionalLight(0xffe2b8,.9);rim.position.set(20,20,60);S.add(rim);
 S.add(skyPlane(T,'skyWaste',900,w,h,[[0,'#3f5560'],[.38,'#b9785a'],[.62,'#f0a860'],[1,'#f6c48c']]));
 const sunDisc=halo(T,0xffd38a,atDepth(26,880),-880);sunDisc.position.set(atDepth(-w*.22,880),atDepth(h*.04,880),-880);sunDisc.material.opacity=.95;S.add(sunDisc);
 const layers=[[650,.0,.12,'#d29a72',false],[400,-.06,.26,'#b86a3e',true],[230,-.14,.27,'#8e4626',true],[120,-.26,.17,'#5e2f1a',true],[50,-.42,.08,'#2e1c12',false]];
 layers.forEach(([D,b,a,c,mesa],i)=>S.add(ridge(T,{D,base:b,amp:a,color:c,seed:11+i*5,mesa,w,h,freq:mesa?1.3:1.4})));
 // Power poles recede into the haze: the strongest depth cue for head movement.
 const poleMat=new T.MeshStandardMaterial({color:0x2a1d14,roughness:.9}),wire=[];
 for(let i=0;i<9;i++){
  const D=35+i*i*11,x=atDepth(w*.36,D)*(i%2?1:.92),yb=atDepth(-h*.42,D),H=atDepth(h*.62,D);
  const p=new T.Mesh(new T.BoxGeometry(1.1+D*.008,H,1.1+D*.008),poleMat);p.position.set(x,yb+H/2,-D);S.add(p);
  const bar=new T.Mesh(new T.BoxGeometry(8+D*.05,.8+D*.006,.8),poleMat);bar.position.set(x,yb+H*.94,-D);bar.rotation.z=i%3?.04:-.08;S.add(bar);
  wire.push(new T.Vector3(x-3-D*.02,yb+H*.94,-D));
 }
 const pts=[];for(let i=0;i<wire.length-1;i++)for(let k=0;k<=12;k++){const u=k/12,a=wire[i],b=wire[i+1];pts.push(new T.Vector3().lerpVectors(a,b,u).add(new T.Vector3(0,-Math.sin(u*Math.PI)*(2+i*1.5),0)));}
 S.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0x1c120c})));
 const {group,cubies}=buildCube(T,'waste',5,.3);group.position.set(-w*.12,-h*.04,-40);S.add(group);
 const shadow=new T.Mesh(new T.CircleGeometry(9,40),new T.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.28,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.set(group.position.x,atDepth(-h*.40,50)+atDepth(h*.04,50),-50);S.add(shadow);
 // Rusty fragments float in front of the glass.
 const debris=[],rm=new T.MeshStandardMaterial({color:0x4a2614,roughness:.8,metalness:.4}),r=rng(9);
 for(let i=0;i<9;i++){const d=new T.Mesh(new T.TetrahedronGeometry(.25+r()*.55),rm);d.position.set((r()-.5)*w*.9,(r()-.5)*h*.8,4+r()*22);d.userData.spin=r()+.3;S.add(d);debris.push(d);}
 const dust=particles(T,{count:420,w,h,zNear:30,zFar:-260,color:0xffd6a0,size:.55,opacity:.55,seed:3});S.add(dust);
 S.fog=new T.Fog(0xd9a275,120,700);
 let last=0;
 return {scene:S,update(t){const dt=t-last;last=t;
  group.rotation.y=t*.18;group.rotation.x=Math.sin(t*.3)*.18;group.position.y=-h*.04+Math.sin(t*.8)*1.2;
  debris.forEach((d,i)=>{d.rotation.x+=dt*d.userData.spin;d.rotation.y+=dt*.7;d.position.y+=Math.sin(t+i)*.01;});
  drift(dust,dt,4,-.6);
 }};
}},
{id:'eisnacht',name:'Eisnacht · Leuchtwürfel unter Polarlicht',build(T,{w,h}){
 const S=new T.Scene();S.background=new T.Color(0x02050c);
 S.add(new T.HemisphereLight(0x6f9cc8,0x050a12,.6));
 S.add(skyPlane(T,'skyEis',900,w,h,[[0,'#01030a'],[.55,'#06142a'],[.85,'#12304a'],[1,'#1d4560']]));
 const r=rng(42),star=new Float32Array(900*3);
 for(let i=0;i<900;i++){star[i*3]=(r()-.5)*atDepth(w+100,850)*1.5;star[i*3+1]=atDepth(h*(-.05+r()*.7),850);star[i*3+2]=-850;}
 const sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(star,3));
 S.add(new T.Points(sg,new T.PointsMaterial({color:0xdfefff,size:2.2,map:glowSprite(T),transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false})));
 // Aurora ribbons: vertex waves plus curtain stripes in the fragment shader.
 const ribbons=[];
 [[520,.20,0x06df69,0xab24ff],[640,.30,0x05d9f5,0x06df69],[760,.26,0x06df69,0x0864ff]].forEach(([D,y,a,b],i)=>{
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
   uniforms:{t:{value:0},ca:{value:new T.Color(a)},cb:{value:new T.Color(b)},seed:{value:i*3.1}},
   vertexShader:'uniform float t,seed;varying vec2 v;void main(){v=uv;vec3 p=position;p.z+=sin(p.x*.012+t*.4+seed)*60.;p.y+=sin(p.x*.02+t*.3+seed)*12.*uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
   fragmentShader:'uniform float t,seed;uniform vec3 ca,cb;varying vec2 v;void main(){float s=.55+.45*sin(v.x*90.+t*.9+seed+sin(v.x*23.+t*.4)*2.);float a=smoothstep(0.,.18,v.y)*pow(1.-v.y,1.6)*s;gl_FragColor=vec4(mix(ca,cb,v.y)*a*1.4,a);}'});
  const W=atDepth(w+100,D)*1.4,H=atDepth(h*.5,D),m=new T.Mesh(new T.PlaneGeometry(W,H,140,1),mat);
  m.position.set(0,atDepth(h*y,D),-D);S.add(m);ribbons.push(mat);
 });
 [[620,.0,.16,'#1f3d58'],[360,-.08,.2,'#142a40'],[180,-.2,.16,'#0d1b2a'],[70,-.38,.07,'#081320']].forEach(([D,b,a,c],i)=>S.add(ridge(T,{D,base:b,amp:a,color:c,seed:70+i*3,w,h,freq:1.8})));
 const {group,cubies}=buildCube(T,'glow',5,.4,17);group.position.set(0,-h*.06,-42);S.add(group);
 S.add(Object.assign(halo(T,0x2fd6ff,48,-58)).translateY(-h*.06));
 const light=new T.PointLight(0x7fd8ff,2.2,160);light.position.set(0,0,-10);S.add(light);
 const snow=particles(T,{count:600,w,h,zNear:35,zFar:-220,color:0xe9f8ff,size:.5,opacity:.85,seed:8});S.add(snow);
 S.fog=new T.FogExp2(0x02050c,.0018);
 let last=0;
 return {scene:S,update(t){const dt=t-last;last=t;
  ribbons.forEach(m=>m.uniforms.t.value=t);
  group.rotation.y=-t*.22;group.rotation.z=Math.sin(t*.25)*.15;group.position.y=-h*.06+Math.sin(t*.7)*1.5;
  cubies.forEach((c,i)=>c.material.forEach(m=>{if(m.emissiveMap)m.emissiveIntensity=1.3+.5*Math.sin(t*1.6);}));
  drift(snow,dt,-1.2,-3.5);
 }};
}},
{id:'explosion',name:'Explosion · Würfel bricht aus dem Bildschirm',build(T,{w,h}){
 const S=new T.Scene();S.background=new T.Color(0x07101a);
 S.add(new T.HemisphereLight(0x9fc4ff,0x050810,.7));
 const key=new T.DirectionalLight(0xffffff,1.2);key.position.set(-30,40,60);S.add(key);
 const grid=new T.GridHelper(900,90,0x1f6a8a,0x12324a);grid.position.set(0,-h*.5-2,-400);S.add(grid);
 const ceil=new T.GridHelper(900,90,0x2a1f5a,0x161236);ceil.position.set(0,h*.5+2,-400);S.add(ceil);
 const {group,cubies}=buildCube(T,'glow',5,.35,23);group.position.set(0,0,-28);S.add(group);
 const core=halo(T,0xffffff,40,-28);S.add(core);
 const light=new T.PointLight(0xffffff,2.5,140);light.position.set(0,0,-28);S.add(light);
 const sparks=particles(T,{count:350,w,h,zNear:40,zFar:-300,color:0x9fe8ff,size:.45,opacity:.7,seed:4});S.add(sparks);
 S.fog=new T.FogExp2(0x07101a,.004);
 let last=0;
 return {scene:S,update(t){const dt=t-last;last=t;
  // Hold closed, burst, hover apart, return: ease the explosion factor.
  const c=(t*.22)%1,e=c<.15?0:c<.4?(c-.15)/.25:c<.75?1:c<.95?1-(c-.75)/.2:0,f=e*e*(3-2*e);
  cubies.forEach(m=>{const hp=m.userData.home;m.position.set(hp.x*(1+f*2.4),hp.y*(1+f*1.8),hp.z*(1+f*4.6));
   m.rotation.set(m.userData.spin.x*f*3+t*.1*f,m.userData.spin.y*f*3,m.userData.spin.z*f*2);});
  group.rotation.y=t*.12*(1-f*.6);core.material.opacity=.25+f*.6;light.intensity=1.5+f*2.5;
  drift(sparks,dt,0,1.2);
 }};
}},
{id:'vault',name:'Vault-Tunnel · Zahnradringe in die Tiefe',build(T,{w,h}){
 const S=new T.Scene();S.background=new T.Color(0x060b12);
 S.add(new T.HemisphereLight(0x8fb4d8,0x0a0d12,.5));
 const R=Math.max(w,h)*.62,rings=[],yellow=new T.MeshStandardMaterial({color:0xd4ac47,roughness:.45,metalness:.6}),
  blue=new T.MeshStandardMaterial({color:0x366baf,roughness:.5,metalness:.5}),lamp=new T.MeshBasicMaterial({color:0xfff1c0});
 for(let i=0;i<14;i++){
  const z=-12-i*42,g=new T.Group(),mat=i%2?blue:yellow;
  g.add(new T.Mesh(new T.TorusGeometry(R,1.6,10,64),mat));
  for(let k=0;k<16;k++){const a=k/16*Math.PI*2,tooth=new T.Mesh(new T.BoxGeometry(3.2,3.2,3),mat);tooth.position.set(Math.cos(a)*(R+1.8),Math.sin(a)*(R+1.8),0);tooth.rotation.z=a;g.add(tooth);}
  for(let k=0;k<6;k++){const a=k/6*Math.PI*2+.26,l=new T.Mesh(new T.SphereGeometry(.7,10,8),lamp);l.position.set(Math.cos(a)*(R-1.8),Math.sin(a)*(R-1.8),0);g.add(l);}
  g.position.z=z;S.add(g);rings.push(g);
  if(i%3===0){const pl=new T.PointLight(i%2?0x6aa8ff:0xffc870,1.6,110);pl.position.set(0,R*.6,z);S.add(pl);}
 }
 const tube=new T.Mesh(new T.CylinderGeometry(R+4,R+4,620,48,1,true),new T.MeshStandardMaterial({color:0x0e131b,roughness:.95,side:T.BackSide}));
 tube.rotation.x=Math.PI/2;tube.position.z=-300;S.add(tube);
 const floorTex=canvasTex(T,'floor',256,(c,s)=>{c.fillStyle='#2b2f33';c.fillRect(0,0,s,s);c.fillStyle='#d4ac47';for(let i=0;i<8;i++){c.save();c.translate(i*32,0);c.transform(1,0,-.6,1,0,0);c.fillRect(0,0,16,26);c.restore();}
  c.strokeStyle='#1a1d20';c.lineWidth=3;for(let i=40;i<s;i+=36){c.beginPath();c.moveTo(0,i);c.lineTo(s,i);c.stroke();}});
 floorTex.wrapS=floorTex.wrapT=T.RepeatWrapping;floorTex.repeat.set(1,18);
 const floor=new T.Mesh(new T.PlaneGeometry(w*.8,620),new T.MeshStandardMaterial({map:floorTex,roughness:.7,metalness:.3}));
 floor.rotation.x=-Math.PI/2;floor.position.set(0,-h*.55,-300);S.add(floor);
 const doorTex=canvasTex(T,'door',512,(c,s)=>{c.fillStyle='#8a7330';c.beginPath();c.arc(s/2,s/2,s/2-4,0,7);c.fill();
  c.strokeStyle='#4d3f18';c.lineWidth=14;for(const r of [.46,.36,.2]){c.beginPath();c.arc(s/2,s/2,s*r,0,7);c.stroke();}
  c.fillStyle='#d4ac47';c.font='bold 120px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('27',s/2,s/2+6);
  c.fillStyle='#366baf';c.font='bold 38px Arial';c.fillText('VAULT',s/2,s/2-80);});
 const door=new T.Mesh(new T.CircleGeometry(R,64),new T.MeshStandardMaterial({map:doorTex,roughness:.5,metalness:.5}));door.position.z=-600;S.add(door);
 const doorLight=new T.PointLight(0xffd890,3,200);doorLight.position.set(0,0,-540);S.add(doorLight);
 const {group}=buildCube(T,'waste',5,.3,31);group.position.set(0,-h*.05,-70);S.add(group);
 const gl=new T.PointLight(0xffe0a8,1.4,60);gl.position.set(0,h*.2,-50);S.add(gl);
 const dust=particles(T,{count:300,w,h,zNear:30,zFar:-400,color:0xfff0c8,size:.4,opacity:.5,seed:12});S.add(dust);
 S.fog=new T.Fog(0x060b12,120,900);
 let last=0;
 return {scene:S,update(t){const dt=t-last;last=t;
  rings.forEach((g,i)=>g.rotation.z=(i%2?1:-1)*t*.08);
  group.rotation.y=t*.4;group.rotation.x=t*.21;group.position.y=-h*.05+Math.sin(t)*1;
  drift(dust,dt,.6,.8);
 }};
}},
{id:'luefter',name:'Lüfter · be quiet! Schaukasten',build(T,{w,h,renderer}){
 const S=new T.Scene();S.background=new T.Color(0xbfc8b4);
 S.add(new T.HemisphereLight(0xffffff,0x687459,1.3));
 const key=new T.DirectionalLight(0xffffff,1.8);key.position.set(-20,35,60);S.add(key);
 const fill=new T.DirectionalLight(0xffdbad,.7);fill.position.set(30,0,10);S.add(fill);
 const depth=65;
 function panel(a,b,x,y,z,rx,ry,color){const o=new T.Mesh(new T.PlaneGeometry(a,b),new T.MeshStandardMaterial({color,roughness:.95,side:T.DoubleSide}));o.position.set(x,y,z);o.rotation.set(rx,ry,0);S.add(o);}
 panel(w,h,0,0,-depth,0,0,0xaebc9e);panel(w,depth,0,-h/2,-depth/2,-Math.PI/2,0,0xd0d7c5);panel(w,depth,0,h/2,-depth/2,Math.PI/2,0,0xc6ceba);
 panel(depth,h,-w/2,0,-depth/2,0,Math.PI/2,0xbac6aa);panel(depth,h,w/2,0,-depth/2,0,-Math.PI/2,0xbac6aa);
 const points=[];
 for(const z of [0,-16,-32,-48,-64]){const a=[[-w/2,-h/2,z],[w/2,-h/2,z],[w/2,h/2,z],[-w/2,h/2,z]];for(let i=0;i<4;i++)points.push(new T.Vector3(...a[i]),new T.Vector3(...a[(i+1)%4]));}
 for(const x of [-w/2,0,w/2])points.push(new T.Vector3(x,-h/2,0),new T.Vector3(x,-h/2,-64));
 S.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0x637654})));
 fanModel=fanModel||window.createFanModel(T,renderer);fanModel.userData.keep=true;
 fanModel.scale.setScalar(Math.min(w*.64,h*.76)/120);fanModel.position.set(0,0,-25);fanModel.rotation.set(.06,-.18,0);S.add(fanModel);
 const post=new T.Mesh(new T.BoxGeometry(1.1,h,1.1),new T.MeshStandardMaterial({color:0x994519,roughness:.7}));post.position.set(-w*.30,0,-8);S.add(post);
 const disc=new T.Mesh(new T.CircleGeometry(Math.min(w,h)*.19,64),new T.MeshStandardMaterial({color:0xd5a964,roughness:.8}));disc.position.set(w*.23,h*.12,-64.8);S.add(disc);
 const ped=new T.Mesh(new T.BoxGeometry(w*.45,1.2,10),new T.MeshStandardMaterial({color:0x7b8a6b,roughness:.8}));ped.position.set(0,-h/2+.6,-25);S.add(ped);
 return {scene:S,update(){}};
}}
];
// Frees per-build geometry and materials; cached textures and the fan model survive.
function disposeScene(S){
 if(fanModel&&fanModel.parent===S)S.remove(fanModel);
 S.traverse(o=>{o.geometry?.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());});
}
window.windowScenes={list:scenes,dispose:disposeScene};
})();
