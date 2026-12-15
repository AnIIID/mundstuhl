// Arbeitsraum des Ghouls in Porträtpixeln. Drehungen in Radiant.
// Die Tiefen sind ein Relief für kleine Drehungen vor einer festen Kamera.
async function createHead(canvas,overlay){
 const gl=canvas.getContext('webgl2',{alpha:false,preserveDrawingBuffer:true})
 if(!gl)throw Error('WebGL 2 ist nicht verfügbar.')
 const pen=overlay.getContext('2d')
 const program=gl.createProgram()
 function attach(type,body){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,'#version 300 es\n'+body)
  gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(program,shader)
 }
 attach(gl.VERTEX_SHADER,`
 layout(location=0) in vec2 target;
 layout(location=1) in vec2 skin;
 layout(location=2) in vec2 inside;
 out vec2 uv,oral;
 void main(){
  gl_Position=vec4((target-0.5)*vec2(2.,-2.),0.,1.);
  uv=skin;
  oral=inside;
 }`)
 attach(gl.FRAGMENT_SHADER,`
 precision highp float;
 in vec2 uv,oral;
 uniform sampler2D face;
 uniform float gap;
 out vec4 color;
 void main(){
  if(oral.y<0.){color=texture(face,uv);return;}
  // Oberkiefer bleibt oben, der untere Zahnbogen und die Zunge folgen dem Kinn.
  float x=oral.x, d=abs(x), y=oral.y;
  float space=gap*max(0.,1.-d*d);
  float lower=(1.-y)*space, upper=y*space;
  float edge=smoothstep(.0,.24,min(y,1.-y))*(1.-smoothstep(.48,1.,d));
  float tongue=smoothstep(.48,.89,y)*(1.-smoothstep(.28,.65,d));
  vec3 c=vec3(.069,.024,.016)+tongue*vec3(.29,.086,.055);
  float side=step(.49,y);
  float u=x*mix(4.3,5.1,side)+side*.34;
  float tooth=fract(u)-.5;
  float stain=fract(sin(floor(u)*31.7+side)*41.3);
  float depth=mix(upper,lower,side);
  float rim=mix(10.5,6.0,side)-stain*2.7-7.*tooth*tooth-5.*d;
  float visible=smoothstep(4.,15.,gap)*(1.-smoothstep(rim-.6,rim+.7,depth));
  vec3 enamel=vec3(.76,.575,.37)*(.95-.32*side-.2*stain-.9*tooth*tooth);
  c=mix(c,enamel,visible*(1.-smoothstep(.404,.50,abs(tooth))));
  color=vec4(mix(vec3(.108,.039,.023),c,.18+.82*edge),1.);
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const aperture=gl.getUniformLocation(program,'gap')
 const image=new Image()
 image.src='../quelle/ghoul-lederjacke.png'
 await image.decode()
 const photo=document.createElement('canvas')
 photo.width=photo.height=512
 const nora=await createNora(photo,noraProfile)
 function texture(source){
  const handle=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,handle)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
  return handle
 }
 const ghoulTexture=texture(image), noraTexture=texture(photo)
 const unit=t=>clamp(t,0,1)
 function smooth(t){const u=unit(t);return u*u*(3-2*u)}
 const bell=(x,y)=>Math.exp(-x*x-y*y)
 // Die geschlossene Lippenkante läuft durch diese Stützstellen.
 const edge=[578,576,574,573,574,574,575,576,579]
 function seam(x){
  const f=clamp((x-486)/19,0,7.999),i=Math.floor(f)
  return (edge[i]+(edge[i+1]-edge[i])*(f-i)-574)*smooth((103-Math.abs(x-562))/27)
 }
 const fixed=[[260,815],[862,815],[561,866]]
 const neck=[561,691], skull=[561,416]
 const anchors=[[393,452],[476,395],[644,395],[740,452],[568,481],[462,350],[660,350],
  [444,532],[684,532],[561,674],[488,574],[636,574],[562,574,-1],[562,574,1]]
 const axis=(n,a,b,step)=>{
  const v=[]
  for(let i=0;i<a;i+=12)v.push(i)
  for(let i=a;i<=b;i+=step)v.push(i)
  for(let i=b+12;i<n;i+=12)v.push(i)
  return [...v,n]
 }
 // Gemeinsamer Raum, Nora hat eine andere Bildgröße und eine engere Kadrierung.
 function grid(isNora){
  const w=isNora?512:1122,h=isNora?512:1402,k=isNora ? .62 : 1
  const ox=isNora?254-562*k:0,oy=isNora?363-574*k:0
  const xs=isNora?axis(w,184,324,5):axis(w,442,682,4)
  const ys=isNora?axis(h,300,420,5):axis(h,502,646,4)
  const cut=isNora?-1:ys.indexOf(574)
  if(cut>=0)ys.splice(cut,0,574)
  const vertices=[],indices=[],cols=xs.length
  function vertex(x,y,side,oral=-1){
   const u=(x-ox)/k,v=(y-oy)/k
   const sy=v+(isNora?0:seam(u)*smooth(1-Math.abs(v-574)/62))
   const dx=u-561,dy=sy-408
   const mask=smooth((1.36-Math.hypot(dx/273,dy/342))/.49)*
    smooth((v-(isNora?4:40))/115)*smooth((765-v)/137)*smooth((812-v-Math.abs(dx)*.54)/105)
   const z=smooth((691-v)/150)*(75+124*bell(dx/192,dy/234)+57*bell(dx/63,(sy-480)/79))
   vertices.push({u,v:sy,localY:v-574,side,mask,z,s: x/w,t:(sy*k+oy)/h,oral})
  }
  function quad(i,n){indices.push(i,i+1,i+n,i+1,i+n+1,i+n)}
  ys.forEach((y,j)=>xs.forEach((x,i)=>{
   vertex(x,y,j<=cut?-1:1)
   if(i+1<cols&&j+1<ys.length&&j!==cut)quad(j*cols+i,cols)
  }))
  if(!isNora){
   const offset=vertices.length
   for(const side of [-1,1])xs.forEach(x=>vertex(x,574,side,(side+1)/2))
   for(let i=0;i<cols-1;i++)quad(offset+i,cols)
  }
  return {w,h,k,ox,oy,vertices,indices:new Uint16Array(indices),cols,xs,ys,cut}
 }
 const models=[grid(false),grid(true)]
 const buffer=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 for(let i=0;i<3;i++){
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,2,gl.FLOAT,false,24,i*8)
 }
 let model,stream
 function nearest(values,x){
  let a=0,b=values.length-1
  while(a+1<b){
   const mid=(a+b)>>1
   if(values[mid]<x)a=mid
   else b=mid
  }
  return x-values[a]<values[b]-x?a:b
 }
 function render(isNora,p,layers){
  const m=models[+isNora]
  if(model!==m){
   model=m
   overlay.width=canvas.width=m.w
   overlay.height=canvas.height=m.h
   gl.viewport(0,0,m.w,m.h)
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.indices,gl.STATIC_DRAW)
   stream=new Float32Array(m.vertices.length*6)
  }
  const {w,h,k,ox,oy}=m
  const {roll,yaw,pitch,gap,width,tilt,brow,chin,cheek,corner,round}=p
  if(isNora){
   nora.transfer({gap,width:noraProfile.samples[0][1]+width,tilt,brow,chin,cheek,corner,round})
   gl.bindTexture(gl.TEXTURE_2D,noraTexture)
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,photo)
  }else gl.bindTexture(gl.TEXTURE_2D,ghoulTexture)
  const ca=Math.cos(roll),sa=Math.sin(roll),cy=Math.cos(yaw),sy=Math.sin(yaw)
  const cp=Math.cos(pitch),sp=Math.sin(pitch)
  const opening=gap*1.72
  // Die Lippen werden an der Naht getrennt. Wangen und Kiefer fallen weich zum Hals ab.
  function project(v){
   const x=v.u-562,y=v.localY
   if(!isNora&&Math.abs(x)<235&&Math.abs(y)<310){
    const lips=smooth((1.55-Math.hypot(x/86,y/58))/.74)
    const aperture=Math.max(0,1-(x/74)**2)
    const lower=y>0||y===0&&v.side>0
    const jaw=smooth((y+6)/65)*smooth((207-y)/112)*smooth((183-Math.abs(x))/95)
    const cheekArea=bell((Math.abs(x)-111)/53,(y+23)/68)
    v.tx+=x*(width/88-.085*round)*lips+Math.sign(x)*cheek*cheekArea*gap*.20
    v.ty+=opening*aperture*(lower ? .78 : -.22)*smooth(1-Math.abs(y)/(lower?109:50))+
     jaw*chin*opening*.51+cheekArea*cheek*gap*.16+
     lips*(tilt*x/46-corner*1.4*Math.abs(x)/74)-brow*1.9*bell((Math.abs(x)-94)/67,(y+224)/34)
   }
   const dx=v.tx-561,dy=v.ty-691
   const a=dx*cy+v.z*sy
   const b=dy*cp+(v.z*cy-dx*sy)*sp
   v.x=(v.tx+v.mask*(ca*a-sa*b-dx))*k+ox
   v.y=(v.ty+v.mask*(sa*a+ca*b-dy))*k+oy
  }
  let i=0
  for(const v of m.vertices){
   v.tx=v.u;v.ty=v.v
   project(v)
   stream[i++]=v.x/w;stream[i++]=v.y/h
   stream[i++]=v.s;stream[i++]=v.t
   stream[i++]=(v.u-562)/74;stream[i++]=v.oral
  }
  gl.bufferData(gl.ARRAY_BUFFER,stream,gl.DYNAMIC_DRAW)
  gl.uniform1f(aperture,opening)
  gl.drawElements(gl.TRIANGLES,m.indices.length,gl.UNSIGNED_SHORT,0)
  pen.clearRect(0,0,w,h)
  if(!Object.values(layers).some(Boolean))return
  // Für Nora zuerst die realen Positionen aus ihrem eigenen 65×65-Netz abfragen.
  function at([u,v,side]){
   let x=u*k+ox,y=v*k+oy
   if(isNora)[x,y]=nora.point(x,y)
   const col=nearest(m.xs,x)
   let row=nearest(m.ys,y)
   if(!isNora&&side)row=m.cut+(side>0?1:0)
   const best=m.vertices[row*m.cols+col]
   if(!isNora&&side)y=best.t*h
   return [best.x+x-best.s*w,best.y+y-best.t*h]
  }
  pen.lineJoin=pen.lineCap='round'
  function path(points,color,size){
   pen.beginPath()
   for(const [x,y] of points)pen.lineTo(x,y)
   pen.strokeStyle=color;pen.lineWidth=k*size;pen.stroke()
  }
  function dot([x,y],color,r=5){
   pen.beginPath();pen.arc(x,y,r*k,0,Math.PI*2)
   pen.fillStyle=color;pen.fill()
   pen.strokeStyle='#151712';pen.lineWidth=1.6*k;pen.stroke()
  }
  if(layers.net||layers.flow){
   const rows=[]
   for(let y=126;y<773;y+=24){
    const row=[]
    for(let x=282;x<841;x+=24){
     if(Math.hypot((x-561)/290,(y-421)/353)>1)continue
     const key=(x-282)/24
     const q=at([x,y])
     if(layers.net){
      const prev=rows.at(-1)
      if(row[key-1])path([row[key-1],q],'#a2fff897',1.45)
      if(prev?.[key])path([prev[key],q],'#a2fff897',1.45)
     }
     if(layers.flow){
      const start=[x*k+ox,y*k+oy]
      if(Math.hypot(start[0]-q[0],start[1]-q[1])>1.3*k){
       path([start,q],'#ffd464',2.4);dot(q,'#ffb34e',3.6)
      }
     }
     row[key]=q
    }
    rows.push(row)
   }
  }
  if(layers.rig){
   const root=fixed.map(([x,y])=>[x*k+ox,y*k+oy])
   const head=at(skull),pivot=[561*k+ox,691*k+oy]
   path([root[0],root[2],root[1]],'#fbe5b9',4)
   path([root[2],pivot,head,at([561,220])],'#fbe5b9',4)
   path([at([405,418]),head,at([717,418])],'#a7f2ce',4)
   path([head,at([568,481])],'#ff966b',5)
   for(const q of [...root,head,pivot])dot(q,'#ffce67',10)
  }
  if(layers.points)for(const a of anchors)dot(at(a),'#acff81',7)
 }
 return render
}
