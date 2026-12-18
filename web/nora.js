/* Alle Koordinaten in Pixeln des 512er Porträts. Ein gemeinsames Netz für
   Haut und Mund, nur die Texturkoordinaten unterscheiden sich. */
async function createNora(canvas,profile){
 const gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true,alpha:false})
 if(!gl)throw Error('WebGL 2 fehlt')
 const program=gl.createProgram()
 function shader(type,source){
  const s=gl.createShader(type)
  gl.shaderSource(s,'#version 300 es\n'+source)
  gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(program,s)
 }
 shader(gl.VERTEX_SHADER,`
 layout(location=0) in vec2 target;
 layout(location=1) in vec2 skin;
 layout(location=2) in vec2 lips;
 uniform vec2 center;
 out vec2 uv, patchUV;
 void main(){
   gl_Position=vec4((target/256.-1.)*vec2(1.,-1.),0.,1.);
   uv=skin/512.;
   patchUV=(lips-center)/vec2(160.,128.)+.5;
 }`)
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 in vec2 uv,patchUV;
 uniform sampler2D portrait, mouth;
 out vec4 color;
 void main(){
   float d=length((patchUV-.5)*vec2(2.15,2.1));
   color=mix(texture(mouth,patchUV),texture(portrait,uv),smoothstep(.72,.99,d));
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 gl.uniform2fv(gl.getUniformLocation(program,'center'),profile.center)
 gl.uniform1i(gl.getUniformLocation(program,'mouth'),1)
 const indices=[]
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const i=y*65+x
  indices.push(i,i+1,i+65,i+1,i+66,i+65)
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW)
 const buffers=[0,1,2].map(i=>{
  const b=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,b)
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,2,gl.FLOAT,false,0,0)
  return b
 })
 function upload(i,data){
  gl.bindBuffer(gl.ARRAY_BUFFER,buffers[i])
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)
 }
 async function texture(src){
  const im=new Image()
  im.src=src
  await im.decode()
  const t=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,t)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  return t
 }
 function mesh(encoded){
  const delta=new Int16Array(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)).buffer)
  return Float32Array.from(delta,(v,i)=>8*(i%2?Math.floor(i/130):(i/2)%65)+v/1024)
 }
 const samples=await Promise.all(profile.samples.map(async ([gap,width,img,data])=>
  ({gap,width,tex:await texture(img),xy:mesh(data)})))
 const shapes=profile.profiles.map(([gap,width,data])=>({gap,width,xy:mesh(data)}))
 await texture(profile.portrait)
 gl.activeTexture(gl.TEXTURE1)
 upload(1,samples[0].xy)
 const target=new Float32Array(samples[0].xy.length)
 function draw(best){
  upload(0,target)
  upload(2,best.xy)
  gl.bindTexture(gl.TEXTURE_2D,best.tex)
  gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
 }
 function speak(cues,t,strength,{opening=1,spread=1,chinGain=1,cheekGain=1}={}){
  const weights=new Float32Array(shapes.length)
  for(let j=-2;j<=2;j++){
   const code=cues.findLast(([start])=>start<=t+j*.04+1e-6)?.[1]??'X'
   weights[profile.codes.indexOf(code)]+=[1,4,6,4,1][j+2]/16
  }
  target.fill(0)
  let gap=0,width=0
  shapes.forEach((s,i)=>{
   const w=weights[i]
   if(!w)return
   gap+=w*s.gap
   width+=w*s.width
   for(let j=0;j<target.length;j++)target[j]+=w*s.xy[j]
  })
  const score=s=>(gap-s.gap)**2+.18*(width-s.width)**2
  const best=samples.reduce((a,b)=>score(a)<=score(b)?a:b)
  // Für die Gegenprobe nur die Umgebung des Mundes stilllegen.
  if(!strength||opening!==1||spread!==1||chinGain!==1||cheekGain!==1)for(let i=0;i<target.length;i+=2){
   const xy=samples[0].xy
   const r=Math.hypot((xy[i]-profile.center[0])/78,(xy[i+1]-profile.center[1])/56)
   const f=Math.max(0,Math.min(1,(r-.85)*3))
   const chin=Math.max(0,Math.min(1,(xy[i+1]-profile.center[1]-16)/40))
   const gain=strength?cheekGain+(chinGain-cheekGain)*chin:0
   for(let j=i;j<=i+1;j++)target[j]+=f*(1-gain)*(xy[j]-target[j])
   // Lokale Skalierung um die Lippenmitte, mit weichem Übergang zur Haut.
   const fade=Math.max(0,Math.min(1,(1.5-r)/.85))
   target[i]+=fade*(spread-1)*(target[i]-profile.center[0])
   target[i+1]+=fade*(opening-1)*(target[i+1]-profile.center[1])
  }
  draw(best)
 }

 // Stetige Geometrie zwischen Ruhe, B, D und maximaler Öffnung.
 // Nur eine Mundtextur je Bild. Keine Augenbewegung aus den Sprachfotos übernehmen.
 const rest=samples[0], wide=samples.reduce((a,b)=>a.gap>b.gap?a:b)
 const stops=[rest,shapes[profile.codes.indexOf('B')],shapes[profile.codes.indexOf('D')],wide]
 // Nachmessung am gerenderten Porträt: Die Fotos bei 4–5 px landen nach
 // der Verformung wieder im Verschluss. Die breiteren offenen Vorlagen
 // erhalten den Spalt besser. Die tatsächliche Breite steuert das Netz.
 const openPhotos=samples.filter(s=>s.gap>=8&&s.width>=rest.width)
 openPhotos.push(wide)
 const unit=v=>Math.max(0,Math.min(1,v))
 // Position des n?chstgelegenen Netzpunktes samt lokalem Versatz f?r Diagnoseebenen.
 speak.point=(x,y)=>{
  const i=2*(65*Math.round(unit(y/512)*64)+Math.round(unit(x/512)*64))
  return [x+target[i]-rest.xy[i],y+target[i+1]-rest.xy[i+1]]
 }
 function shapeAt(gap){
  const next=stops.findIndex((s,i)=>i>0&&gap<=s.gap)
  const a=stops[next-1],b=stops[next],f=unit((gap-a.gap)/(b.gap-a.gap))
  return {a,b,f}
 }
 speak.transfer=({gap,width,brow=0,tilt=0,chin=1,cheek=1,corner=0,round=0,tissue,jawWeight})=>{
  gap=Math.max(0,Math.min(wide.gap,gap))
  width=Math.max(rest.width-15,Math.min(rest.width+12,width))
  const {a,b,f}=shapeAt(gap)
  // Nur die äußeren Netzknoten nachführen. Der Texturwechsel im Mund
  // und der Lippenschluss hängen ausschließlich am aktuellen Laut.
  const outer=tissue&&cheek?shapeAt(Math.min(wide.gap,gap+Math.max(-4,Math.min(4,tissue.gap-gap)))):null
  const spread=width/(a.width+f*(b.width-a.width))-1
  const score=s=>Math.abs(gap-s.gap)
  const best=gap<3?rest:openPhotos.reduce((p,q)=>score(p)<=score(q)?p:q)
  for(let i=0;i<target.length;i+=2){
   const x=rest.xy[i]-profile.center[0],y=rest.xy[i+1]-profile.center[1]
   // Im Studio keine Restbewegung der Quellfotos in Haaren, Nase und Hals.
   const lower=jawWeight?unit((y+49+30*unit((Math.abs(x)-20)/32))/42)*
    unit((113-Math.abs(x))/36)*unit((84-y)/28):unit((y+85)/50)
   const lips=unit((1.65-Math.hypot(x/64,y/46))/.8)*(jawWeight?lower:1)
   const forehead=Math.exp(-((y+151)**2/580+x*x/10500))
   for(let j=i;j<=i+1;j++){
    let pose=a.xy[j]+f*(b.xy[j]-a.xy[j])
    if(outer){
     const delayed=outer.a.xy[j]+outer.f*(outer.b.xy[j]-outer.a.xy[j])
     pose+=(delayed-pose)*(1-lips)*cheek
    }
    target[j]=rest.xy[j]+lower*(pose-rest.xy[j])
   }
   const jaw=unit((y-10)/44)
   const gain=1+(1-lips)*((1-jaw)*(cheek-1)+jaw*(chin-1))*unit((y+70)/40)
   for(let j=i;j<=i+1;j++)target[j]=rest.xy[j]+gain*(target[j]-rest.xy[j])
   target[i]+=lips*(spread-round*.085)*x
   target[i+1]+=lips*(tilt*x/43-corner*Math.abs(x)/43)-forehead*brow
   // Im Studio trägt das gemeinsame 3D-Netz den Unterkiefer. Die
   // Mundfotos liefern dort nur die verbleibende weiche Bewegung.
   if(jawWeight){
    const fixed=jawWeight((rest.xy[i]-254)/.62,(rest.xy[i+1]-363)/.62)
    for(let j=i;j<=i+1;j++)target[j]+=fixed*(rest.xy[j]-target[j])
   }
  }
  draw(best)
 }
 return speak
}

// Gemeinsame Videovermessung. Im selben Skript belassen, damit bereits
// laufende Studios mit fester Freigabeliste den Transfer weiter laden.
async function openTracker(standalone,localOnly=false){
 const local='../_tools/transfer/node_modules/@mediapipe/tasks-vision'
 const remote='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21'
 const installed=!standalone&&
  (await fetch(local+'/vision_bundle.mjs',{method:'HEAD'})).ok&&
  (await fetch('../_tools/face_landmarker.task',{method:'HEAD'})).ok
 if(localOnly&&!installed)throw Error('Lokales Gesichtsmodell fehlt.')
 const base=installed?local:remote
 const model=installed?'../_tools/face_landmarker.task':
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
 const {FaceLandmarker,FilesetResolver}=await import(base+'/vision_bundle.mjs')

 const vision=await FilesetResolver.forVisionTasks(new URL(base+'/wasm',location.href).href)
 // Unabhängige Bilder, damit ein Clipwechsel keinen Zustand vom vorherigen Gesicht erbt.
 const tracker=await FaceLandmarker.createFromOptions(vision,{
  baseOptions:{modelAssetPath:model},runningMode:'IMAGE',numFaces:1,
  outputFaceBlendshapes:true,outputFacialTransformationMatrixes:true
 })
 return {tracker,connections:FaceLandmarker}
}

function measure(result,w,h){
 const face=result.faceLandmarks[0]
 if(!face)return null
 const xy=new Float32Array(face.length*2)
 face.forEach(({x,y},i)=>{xy[2*i]=x*w;xy[2*i+1]=y*h})
 const dx=(a,b)=>xy[b*2]-xy[a*2],dy=(a,b)=>xy[b*2+1]-xy[a*2+1]
 const x=dx(33,263),y=dy(33,263),distance=Math.hypot(x,y)
 if(distance<8)return null
 // Senkrecht und parallel zur Augenachse, in Pixeln von Noras 512er Porträt.
 const scale=145/(distance*distance)
 const vertical=(a,b)=>(dy(a,b)*x-dx(a,b)*y)*scale
 const gap=Math.max(0,vertical(13,14))
 const width=(dx(61,291)*x+dy(61,291)*y)*scale
 const tilt=vertical(61,291)/2
 const shape=name=>result.faceBlendshapes[0].categories.find(c=>c.categoryName===name)?.score||0
 const brow=shape('browInnerUp'),round=shape('mouthPucker')
 // Die ersten drei Spalten des MediaPipe-Modells beschreiben die Kopfrotation.
 // Roll direkt an der Augenlinie in Bildkoordinaten messen.
 const m=result.facialTransformationMatrixes?.[0]?.data
 const yaw=m?Math.atan2(m[8],m[10]):0
 const pitch=m?Math.atan2(-m[9],Math.hypot(m[8],m[10])):0
 return {xy,distance,gap,width,tilt,brow,round,yaw,pitch,roll:Math.atan2(y,x),
  angle:shape('jawOpen')*.46,side:(shape('jawLeft')-shape('jawRight'))*13,forward:shape('jawForward')*23}
}

function calibrate(frames){
 const found=frames.filter(Boolean)
 if(!found.length)throw Error('Kein Gesicht erkannt. Wähle einen hellen, frontalen Clip.')
 const median=key=>found.map(f=>f[key]).sort((a,b)=>a-b)[Math.floor(found.length/2)]
 const width=median('width'),tilt=median('tilt'),brow=median('brow')
 // Keine Glättung über Erkennungslücken. Ein kurzer Verschluss bleibt geschlossen.
 frames.forEach((f,i)=>{
  if(!f)return
  const smooth=k=>((frames[i-1]||f)[k]+4*f[k]+(frames[i+1]||f)[k])/6
  f.pose={angle:clamp(smooth('angle'),0,.39),side:smooth('side'),forward:smooth('forward'),
   gap:f.gap<1.6?0:smooth('gap'),width:smooth('width')-width,
   round:smooth('round'),tilt:clamp(smooth('tilt')-tilt,-4,4),brow:clamp((smooth('brow')-brow)*10,-4,7)}
 })
 // Median als Ruhelage. Filter in beide Zeitrichtungen, unabhaengig von der Abspielrichtung.
 for(const axis of ['yaw','pitch','roll']){
  const center=median(axis), limit=axis==='roll' ? .105 : .21
  const values=found.map(f=>{
   const d=f[axis]-center
   return clamp(Math.atan2(Math.sin(d),Math.cos(d)),-limit,limit)
  })
  found.forEach((f,i)=>{
   let v=0
   for(let j=-3;j<=3;j++)v+=(4-Math.abs(j))*values[clamp(i+j,0,values.length-1)]
   f.pose[axis]=v/16
  })
 }
 return found.length
}

function wait(video,event,signal){
 return new Promise((resolve,reject)=>{
  const listeners=new AbortController()
  const opts={signal:listeners.signal}
  function finish(error){
   listeners.abort()
   if(error)reject(error)
   else resolve()
  }
  signal.addEventListener('abort',()=>finish(signal.reason),opts)
  video.addEventListener(event,()=>finish(),opts)
  video.addEventListener('error',()=>finish(Error('Video nicht lesbar. Versuche MP4 mit H.264.')),opts)
 })
}
