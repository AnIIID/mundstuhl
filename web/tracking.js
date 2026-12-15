async function openTracker(standalone){
 const local='../_tools/transfer/node_modules/@mediapipe/tasks-vision'
 const remote='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21'
 const installed=!standalone&&
  (await fetch(local+'/vision_bundle.mjs',{method:'HEAD'})).ok&&
  (await fetch('../_tools/face_landmarker.task',{method:'HEAD'})).ok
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
 const brow=result.faceBlendshapes[0].categories.find(c=>c.categoryName==='browInnerUp').score
 // Die ersten drei Spalten des MediaPipe-Modells beschreiben die Kopfrotation.
 // Roll direkt an der Augenlinie in Bildkoordinaten messen.
 const m=result.facialTransformationMatrixes?.[0]?.data
 const yaw=m?Math.atan2(m[8],m[10]):0
 const pitch=m?Math.atan2(m[9],Math.hypot(m[8],m[10])):0
 return {xy,distance,gap,width,tilt,brow,yaw,pitch,roll:Math.atan2(y,x)}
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
  f.pose={gap:f.gap<1.6?0:smooth('gap'),width:smooth('width')-width,
   tilt:clamp(smooth('tilt')-tilt,-4,4),brow:clamp((smooth('brow')-brow)*10,-4,7)}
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
