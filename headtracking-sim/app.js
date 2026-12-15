/* Screen plane z=0. The view translates; it never looks at the object.
 * Off-axis frustum keeps screen-plane points fixed under head movement.
 * Webcam mode measures the eye midpoint in cm: iris diameter (≈11.7 mm) gives depth,
 * the camera's horizontal field of view turns pixels into centimetres. */
'use strict';
const $=id=>document.getElementById(id);
const stage=$('stage'),status=$('status'),video=$('preview');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// MediaPipe (WASM ~10 MB, Modell ~4 MB) vom CDN: das Repo hält schwere Modelle aus Git heraus.
const IRIS_CM=1.17,LEAD=.04;
let renderer,camera,current=null,sceneIndex=0;
let mode='mouse',stream=null,landmarker=null,starting=false,session=0;
let measured=null,lastSeen=0,lastVideoTime=-1,lost=false;
let frozen=false,pendingCenter=false,failures=0;
const neutral={x:0,y:0,z:65},target={...neutral},eye={...neutral},offset={x:0,y:0};
let bounds={width:52,height:30};
const saved=JSON.parse(localStorage.getItem('kopffenster')||'{}');
function remember(){localStorage.setItem('kopffenster',JSON.stringify({width:$('width').value,fov:$('fov').value,gain:$('gain').value,offset}));}
function say(message){status.textContent=message;}
function stopCamera(message='Webcam aus. Mausmodus bereit.'){
 session++;stream?.getTracks().forEach(t=>t.stop());stream=null;
 video.srcObject=null;video.hidden=true;mode='mouse';measured=null;
 starting=false;$('webcam').disabled=false;$('webcam').textContent='Webcam starten';
 $('center').disabled=true;Object.assign(target,neutral);if(message)say(message);
}
// One Euro filter: strong smoothing when still, low lag on fast moves. v is the smoothed velocity per second.
function oneEuro(minCutoff,beta){
 let x=null,dx=0,t=0;const alpha=(c,dt)=>1/(1+1/(2*Math.PI*c*dt));
 return {get v(){return dx;},reset(){x=null;dx=0;},filter(v,now){
  if(x===null){x=v;t=now;return v;}
  const dt=Math.max(.001,(now-t)/1000);t=now;
  dx+=((v-x)/dt-dx)*alpha(1,dt);
  x+=(v-x)*alpha(minCutoff+beta*Math.abs(dx),dt);return x;
 }};
}
// Depth comes from a ~10 px iris and is the noisiest axis, so it gets the stiffest filter.
// Lower cutoffs than the textbook values: still head = calm image; beta lets real moves through.
const filters={x:oneEuro(.5,.025),y:oneEuro(.5,.025),z:oneEuro(.12,.006)};
const dist=(a,b,W,H)=>Math.hypot((a.x-b.x)*W,(a.y-b.y)*H);
// Landmarks 468–472 and 473–477: iris centre plus four ring points per eye.
function eyeFromLandmarks(lm,W,H){
 const iris=c=>Math.max(dist(lm[c+1],lm[c+3],W,H),dist(lm[c+2],lm[c+4],W,H));
 const d=(iris(468)+iris(473))/2;if(d<2)return null;
 const f=W/2/Math.tan(Number($('fov').value)*Math.PI/360),Z=f*IRIS_CM/d;
 const px=(lm[468].x+lm[473].x)/2*W-W/2,py=(lm[468].y+lm[473].y)/2*H-H/2;
 // Camera sits on the top bezel; the raw frame is unmirrored, so image-left is the viewer's right.
 return {x:-px*Z/f,y:bounds.height/2+1.5-py*Z/f,z:Z};
}
function applyEye(raw,now){
 const m={x:filters.x.filter(raw.x,now),y:filters.y.filter(raw.y,now),z:filters.z.filter(raw.z,now)};
 const first=!measured;measured=m;lastSeen=now;
 if(pendingCenter){offset.x=-m.x;offset.y=-m.y;pendingCenter=false;remember();say('Mitte gesetzt. Abstand bleibt gemessen.');}
 else if(first)say('Augen erkannt. Abstand '+m.z.toFixed(0)+' cm. Stimmt das nicht, Kamerawinkel anpassen.');
}
async function startCamera(){
 if(starting||mode==='webcam')return;
 if(!navigator.mediaDevices?.getUserMedia){say('Webcam braucht localhost oder HTTPS. Öffne diese Seite über den lokalen Testlink. Mausmodus bleibt nutzbar.');return;}
 starting=true;const token=++session;$('webcam').disabled=true;say('Webcam und Augenerkennung werden gestartet …');
 let acquired=null;
 try{
  acquired=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:60},facingMode:'user'},audio:false});
  if(token!==session){acquired.getTracks().forEach(t=>t.stop());return;}
  stream=acquired;video.srcObject=stream;await video.play();
  if(!landmarker){
   const {FilesetResolver,FaceLandmarker}=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');
   const vision=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');
   const opts=delegate=>({baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',delegate},runningMode:'VIDEO',numFaces:1,minFaceDetectionConfidence:.6,minTrackingConfidence:.6});
   try{landmarker=await FaceLandmarker.createFromOptions(vision,opts('GPU'));}
   catch{landmarker=await FaceLandmarker.createFromOptions(vision,opts('CPU'));}
  }
  if(token!==session){acquired.getTracks().forEach(t=>t.stop());return;}
  mode='webcam';measured=null;Object.values(filters).forEach(f=>f.reset());lastSeen=performance.now();lastVideoTime=-1;failures=0;lost=false;
  video.hidden=false;$('center').disabled=false;$('webcam').textContent='Webcam stoppen';
  say('Suche Augen. Schau zum Bildschirm.');
  $('tip').textContent='Abstand wird über die Iris gemessen. „Mitte kalibrieren“, wenn du mittig sitzt und das Bild trotzdem schief steht.';
 }catch(error){
  if(token!==session)return;
  stopCamera(false);
  const messages={NotAllowedError:'Kamerazugriff abgelehnt. Erlaube die Kamera im Browser und starte erneut.',NotFoundError:'Keine Webcam gefunden. Schließe eine Kamera an und starte erneut.',NotReadableError:'Webcam ist belegt oder nicht lesbar. Schließe andere Kamera-Apps und starte erneut.'};
  say((messages[error.name]||'Tracking konnte nicht starten: '+error.message)+' Mausmodus bleibt nutzbar.');
 }finally{if(token===session){starting=false;$('webcam').disabled=false;}}
}
function track(now){
 if(mode!=='webcam'||video.readyState<2||video.currentTime===lastVideoTime)return;
 lastVideoTime=video.currentTime;
 try{
  const lm=landmarker.detectForVideo(video,now).faceLandmarks[0];
  const raw=lm&&lm.length>477&&eyeFromLandmarks(lm,video.videoWidth,video.videoHeight);
  if(raw){applyEye(raw,now);failures=0;if(lost){lost=false;say('Augen wieder erkannt. Tracking aktiv.');}}
  else if(now-lastSeen>850&&!lost){lost=true;say('Keine Augen sichtbar. Position gehalten; schau wieder zur Kamera.');}
 }catch(error){if(++failures>2)stopCamera('Trackingfehler. Webcam gestoppt; Mausmodus ist wieder aktiv.');}
}
// Measured eye plus velocity times (age of the sample + render lead), so the image does not trail the head.
function webcamTarget(now){
 if(!measured)return;
 const gain=Number($('gain').value),ahead=lost?0:clamp((now-lastSeen)/1000+LEAD,0,.06);
 // Prediction multiplies velocity noise; below ~8 cm/s it is jitter, not motion, so it is ignored. Depth gets none.
 const lead=v=>Math.sign(v)*Math.max(0,Math.abs(v)-8)*ahead;
 target.x=clamp((measured.x+offset.x+lead(filters.x.v))*gain,-60,60);
 target.y=clamp((measured.y+offset.y+lead(filters.y.v))*gain,-40,40);
 target.z=clamp(measured.z,25,200);
}
function buildScene(){
 if(current){window.windowScenes.dispose(current.scene);current=null;}
 const entry=window.windowScenes.list[sceneIndex];
 current=entry.build(THREE,{w:bounds.width,h:bounds.height,renderer});
 stage.setAttribute('aria-label','Räumliches Fenster: '+entry.name+'. Mit Maus oder Webcam steuerbar.');
}
function showScene(i){
 const n=window.windowScenes.list.length;sceneIndex=(i+n)%n;$('scene').value=String(sceneIndex);buildScene();
}
function resize(){
 if(!renderer)return;
 renderer.setSize(stage.clientWidth,stage.clientHeight);
 bounds.width=Number($('width').value);bounds.height=bounds.width*stage.clientHeight/stage.clientWidth;
 buildScene();
}
function projectView(position){
 camera.position.set(position.x,position.y,position.z);
 camera.rotation.set(0,0,0);
 const near=.5,far=3000,ratio=near/position.z;
 camera.projectionMatrix.makePerspective((-bounds.width/2-position.x)*ratio,(bounds.width/2-position.x)*ratio,(bounds.height/2-position.y)*ratio,(-bounds.height/2-position.y)*ratio,near,far);
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 camera.updateMatrixWorld(true);
}
function setup(){
 renderer=new THREE.WebGLRenderer({antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputEncoding=THREE.sRGBEncoding;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
 stage.prepend(renderer.domElement);
 camera=new THREE.PerspectiveCamera();
 const select=$('scene');
 window.windowScenes.list.forEach((s,i)=>select.add(new Option((i+1)+' · '+s.name,String(i))));
 select.onchange=()=>showScene(Number(select.value));
 new ResizeObserver(resize).observe(stage);resize();
 let previous=performance.now();
 function frame(now){
  requestAnimationFrame(frame);
  track(now);
  if(mode==='webcam')webcamTarget(now);
  const dt=Math.min(.1,(now-previous)/1000);previous=now;
  // Webcam gets a short extra glide (60 ms) against residual jitter; the mouse a longer one.
  const mix=1-Math.exp(-dt/(mode==='webcam'?.06:.09));
  const desired=frozen?neutral:target;
  for(const k of ['x','y','z'])eye[k]+=(desired[k]-eye[k])*mix;
  current.update(now/1000);projectView(eye);renderer.render(current.scene,camera);
  $('readout').textContent='x '+eye.x.toFixed(0)+' · y '+eye.y.toFixed(0)+' · Abstand '+eye.z.toFixed(0)+' cm'+(mode==='webcam'?' (Iris)':'');
 }
 requestAnimationFrame(frame);
 // Read-only diagnostics support numerical projection checks, without webcam access.
 window.windowDemo={get scene(){return current.scene;},get sceneId(){return window.windowScenes.list[sceneIndex].id;},camera,renderer,get bounds(){return {...bounds};},get eye(){return {...eye};},get mode(){return mode;},get tracking(){return {measured,offset:{...offset}};},eyeFromLandmarks};
}
stage.addEventListener('pointermove',e=>{
 if(mode!=='mouse')return;const r=stage.getBoundingClientRect(),gain=Number($('gain').value);
 target.x=((e.clientX-r.left)/r.width-.5)*50*gain;target.y=(.5-(e.clientY-r.top)/r.height)*40*gain;
 $('tip').textContent='Maus steuert den Blickpunkt. Mit Webcam folgt er deinen Augen.';
});
stage.addEventListener('pointerleave',()=>{if(mode==='mouse')Object.assign(target,neutral);});
document.addEventListener('keydown',e=>{
 if(e.target.matches?.('input,select'))return;
 const n=Number(e.key);if(n>=1&&n<=window.windowScenes.list.length){showScene(n-1);return;}
 if(e.key==='PageDown'||e.key==='n'){showScene(sceneIndex+1);return;}
});
stage.addEventListener('keydown',e=>{
 if(mode!=='mouse')return;const steps={ArrowLeft:['x',-3],ArrowRight:['x',3],ArrowUp:['y',3],ArrowDown:['y',-3]};
 if(steps[e.key]){e.preventDefault();const [k,d]=steps[e.key];target[k]=clamp(target[k]+d,-30,30);}
});
$('webcam').onclick=()=>mode==='webcam'?stopCamera():startCamera();
$('center').onclick=()=>{pendingCenter=true;say('Setz dich mittig vor den Bildschirm. Die nächste Messung wird deine Mitte.');};
$('compare').onclick=()=>{frozen=!frozen;$('compare').setAttribute('aria-pressed',String(frozen));$('compare').textContent=frozen?'Perspektive wieder freigeben':'Perspektive einfrieren';};
$('next').onclick=()=>showScene(sceneIndex+1);
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen();}catch{say('Vollbild hier nicht verfügbar. Öffne den lokalen Link im Browser.');}};
$('gain').oninput=()=>{$('gainValue').textContent=Number($('gain').value).toFixed(1)+'×';remember();};
$('width').oninput=()=>{$('widthValue').textContent=$('width').value+' cm';remember();resize();};
$('fov').oninput=()=>{$('fovValue').textContent=$('fov').value+'°';remember();};
for(const k of ['width','fov','gain'])if(saved[k]){$(k).value=saved[k];$(k).dispatchEvent(new Event('input'));}
if(saved.offset)Object.assign(offset,saved.offset);
window.addEventListener('pagehide',()=>{stopCamera(false);landmarker?.close();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(stream||starting))stopCamera('Webcam nach Tabwechsel gestoppt. Zum Fortsetzen erneut starten.');});
try{setup();}catch(error){say('3D konnte nicht starten: '+error.message);$('webcam').disabled=true;}
