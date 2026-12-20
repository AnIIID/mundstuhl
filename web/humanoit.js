import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const limit=x=>Math.max(0,Math.min(1,x||0))
const key=name=>name.replace(/[^a-z0-9]/gi,'').toLowerCase()

// Die Humanoit-Posen enthalten schon die Gelenkbewegung, auch an den Zähnen.
export function expression(p){
 const closed=['B','P','M'].includes(p.code)
 const rest=closed||p.code==='X'
 const gap=rest?0:limit(p.gap/24)
 const jaw=gap===0?0:limit(p.jawAngle/.15)
 const round=rest?0:limit(p.round)
 const w={
  jawopen:limit(.6*gap+.4*jaw),mouthclose:+closed,
  mouthpucker:round*(1-gap*.65),mouthfunnel:round*gap,
  mouthrolllower:p.code==='F'?.58:0,
  jawleft:limit(p.jawSide/6),jawright:limit(-p.jawSide/6),
  browinnerup:limit(p.brow/8)
 }
 for(const side of ['left','right']){
  const sign=side==='left'?1:-1
  const corner=(p.corner+sign*p.tilt)/8
  const gaze=sign*(p.lookX-p.yaw*2)
  Object.assign(w,{
   ['mouthpress'+side]:closed?(p.code==='M'?.38:.62):0,
   ['mouthstretch'+side]:rest?0:limit(p.width/12)*(1-round),
   ['mouthsmile'+side]:rest?0:limit(corner),
   ['mouthfrown'+side]:rest?0:limit(-corner),
   ['eyeblink'+side]:limit(p.blink),
   ['eyelookout'+side]:limit(gaze),
   ['eyelookin'+side]:limit(-gaze),
   ['eyelookdown'+side]:limit(p.lookY),
   ['eyelookup'+side]:limit(-p.lookY),
   ['browdown'+side]:limit(-p.brow/7)
  })
 }
 return w
}

function release(scene){
 const resources=new Set()
 scene.traverse(o=>{
  if(!o.isMesh)return
  resources.add(o.geometry)
  if(o.skeleton)resources.add(o.skeleton)
  for(const mat of [o.material].flat()){
   resources.add(mat)
   for(const v of Object.values(mat))if(v?.isTexture)resources.add(v)
  }
 })
 for(const r of resources){r.source?.data?.close?.();r.dispose()}
}

export async function loadHuman(file,portalMode=false){
 let bytes,label
 if(file){
  bytes=await file.arrayBuffer()
  label=file.name
 }else{
  let res=await fetch('/_tools/ghoul-humanoit.glb',{method:'HEAD'})
  const probe=!res.ok
  res=await fetch(probe?'/_tools/ghoul-probe.glb':'/_tools/ghoul-humanoit.glb')
  if(!res.ok)throw Error('Lokale GLB mit Gesichtsformen auswählen.')
  bytes=await res.arrayBuffer()
  label=probe?'Ghul · Mundstuhl-Prüfmodell':'Ghul · Humanoit'
 }
 // Nur eingebettete Ressourcen. Ein ausgewähltes Modell darf kein Netz nachladen.
 const manager=new T.LoadingManager()
 manager.setURLModifier(url=>{
  if(url.startsWith('blob:')||url.startsWith('data:'))return url
  throw Error('Bitte Texturen in die GLB einbetten.')
 })
 const {scene}=await new GLTFLoader(manager).parseAsync(bytes,'')
 const channels=[],names=new Set()
 let head
 scene.traverse(o=>{
  if(o.name.toLowerCase()==='head'&&o.isBone)head=o
  for(const [name,index] of Object.entries(o.morphTargetDictionary||{})){
   const id=key(name)
   names.add(id)
   channels.push([o.morphTargetInfluences,index,id])
  }
 })
 if(!names.has('jawopen')){
  release(scene)
  throw Error('Kieferpose fehlt. In Humanoit „Joints and shapes“ exportieren.')
 }
 const canvas=document.createElement('canvas')
 canvas.id='human'
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 renderer.setSize(1200,1200,false)
 const world=new T.Scene(),orbit=new T.Group()
 world.add(orbit,new T.HemisphereLight(0xfff6e8,0xceb49f,1.35))
 for(const [x,y,z,tint,power] of [[2,3,4,0xffe6cd,1.45],[-2,1,-1,0xffaf55,2.1]]){
  const light=new T.DirectionalLight(tint,power)
  light.position.set(x,y,z)
  world.add(light)
 }
 orbit.add(scene)
 const box=new T.Box3().setFromObject(scene,true)
 const height=box.max.y-box.min.y
 const center=box.getCenter(new T.Vector3())
 const bust=scene.getObjectByName('GhoulHead')
 const span=head?height*.29:bust?height*.69:height*1.04
 if(bust)center.y=box.max.y-span*.45
 if(head){
  head.getWorldPosition(center)
  center.y-=span*.18
 }
 scene.position.sub(center)
 const pivot=head||bust||scene
 const base=pivot.quaternion.clone()
 const portal=portalMode?createPortal(world,orbit,renderer,span):null
 const camera=new T.OrthographicCamera(-span*.5,span*.5,span*.5,-span*.5,span*.01,span*10)
 camera.position.z=span*3
 function draw(p,turn){
  const w=expression(p)
  for(const [array,i,id] of channels)array[i]=w[id]||0
  pivot.quaternion.copy(base).multiply(new T.Quaternion().setFromEuler(new T.Euler(p.pitch,p.yaw,-p.roll,'YXZ')))
  orbit.rotation.y=turn*Math.PI/180
  if(!portal)renderer.render(world,camera)
 }
 draw.portal=portal
 draw.canvas=canvas
 draw.label=label+' · '+names.size+' Gesichtsformen'
 draw.dispose=()=>{portal?.dispose();release(world);renderer.dispose();canvas.remove()}
 return draw
}

// Portalebene z=0. Eine Einheit entspricht dem Bildausschnitt der Büste.
function createPortal(world,orbit,renderer,span){
 const canvas=renderer.domElement
 const camera=new T.PerspectiveCamera()
 orbit.scale.setScalar(1/span)
 orbit.position.set(0,-.04,-.83)
 world.background=new T.Color(0x101d20)
 world.fog=new T.FogExp2(0x183036,.115)
 const cube=new T.BoxGeometry()
 const steel=0x46534e,black=0x202929,rust=0x965232,brass=0xc18a40
 const materials=new Map()
 function block(x,y,z,w,h,d,color,lit=false){
  const key=color+':'+lit
  if(!materials.has(key))materials.set(key,lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.72,metalness:.35}))
  const mesh=new T.Mesh(cube,materials.get(key))
  mesh.position.set(x,y,z)
  mesh.scale.set(w,h,d)
  world.add(mesh)
  return mesh
 }
 function pipe(x,y,z,r,len,color){
  const m=new T.Mesh(new T.CylinderGeometry(r,r,len,20),new T.MeshStandardMaterial({color,metalness:.42}))
  m.rotation.x=Math.PI/2
  m.position.set(x,y,z)
  world.add(m)
 }
 function light(x,y,z,color,intensity){
  const l=new T.PointLight(color,intensity,4)
  l.position.set(x,y,z)
  world.add(l)
 }
 for(let i=0;i<8;i++){
  const z=-.45-i*1.1
  for(const s of [-1,1]){
   block(s*1.54,0,z,.1,2.6,1.09,steel)
   block(0,s*1.24,z,3.1,.08,1.09,black)
   block(s*1.34,0,z,.22,2.4,.15,black)
   block(s*1.21,0,z,.05,2.4,.19,steel)
   block(s*1.175,.1,z,.03,.64,.06,0x68e4d6,true)
   for(const t of [-1,1]){
    block(s*1.08,t*.96,z,.18,.72,.16,steel).rotation.z=s*t*Math.PI/4
    block(s*.78,t*1.11,z,.55,.045,.36,0xffd692,true)
   }
   for(const [j,c] of [rust,brass,steel].entries()){
    const y=.53+j*.136
    if(i===0)pipe(s*1.06,y,-4.4,.056,8.8,c)
    pipe(s*1.06,y,z,.07,.07,black)
   }
  }
  block(0,1.14,z,2.5,.15,.15,steel)
  block(0,-1.15,z,2.5,.12,.12,steel)
 }
 block(0,0,-8.7,3,3,.1,steel)
 for(const s of [-1,1]){
  block(s*.86,-.18,-1.72,.44,1.22,.55,black)
  block(s*.86,.04,-1.42,.39,.39,.06,steel)
  block(s*.86,.04,-1.38,.32,.28,.03,0x123a31,true)
  for(let i=0;i<9;i++){
   const w=.08+.2*Math.abs(Math.cos(i*13))
   block(s*.86-.14+w/2,.14-i*.024,-1.36,w,.007,.01,0x77ed92,true)
   block(s*.86,-.42+i*.021,-1.43,.31,.009,.05,steel)
  }
  for(let j=0;j<5;j++)block(s*.86-.14+j*.07,-.21,-1.42,.033,.026,.07,j%2?brass:0xff5922,true)
  block(s*.69,0,-.12,.08,2,.1,black)
  block(s*.65,0,-.1,.012,2,.04,brass)
 }
 // Bedienpult verdeckt den unteren Schnitt der Büste.
 block(0,-.68,-.34,3,.62,.22,black)
 block(0,-.382,-.32,3,.05,.22,steel)
 for(let i=-16;i<=16;i++)block(i*.085,-.42,-.22,.039,.045,.01,brass).rotation.z=-.42
 light(0,.68,-1.6,0xffa143,2)
 light(0,.1,-3,0x37edff,5)
 light(-.7,.45,-.25,0xffb677,.45)
 const eye=new T.Vector3(0,0,1.25),target=eye.clone()
 let reference,tracking=false,lastSeen=0,frame,previous=0
 const bound=(x,max)=>Math.max(-max,Math.min(max,x))
 function center(){
  reference=null
  target.set(0,0,1.25)
 }
 function track(face,aspect){
  tracking=true
  if(!face)return
  const a=face[468]||face[33],b=face[473]||face[263]
  const x=(a.x+b.x)/2,y=(a.y+b.y)/2
  const gap=Math.hypot(a.x-b.x,(a.y-b.y)/aspect)
  reference??={x,y,gap}
  lastSeen=performance.now()
  target.set(bound((reference.x-x)*.13/gap,.44),bound((reference.y-y)*.13/gap/aspect,.28),1.25+bound(1.25*(reference.gap/gap-1),.43))
 }
 canvas.onpointermove=e=>{
  if(tracking)return
  const r=canvas.getBoundingClientRect()
  target.set(((e.clientX-r.left)/r.width-.5)*.81,(.5-(e.clientY-r.top)/r.height)*.48,1.25)
 }
 canvas.onpointerleave=()=>{if(!tracking)center()}
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
 const observer=new ResizeObserver(()=>{
  if(canvas.clientWidth)renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
 })
 observer.observe(canvas)
 function render(now){
  frame=requestAnimationFrame(render)
  if(!canvas.clientHeight||!canvas.clientWidth)return
  if(tracking&&now-lastSeen>700)target.set(0,0,1.25)
  eye.lerp(target,1-Math.exp(-(now-previous)/75))
  previous=now
  const ratio=canvas.clientWidth/canvas.clientHeight
  const h=Math.max(.405,.35/ratio),w=h*ratio,k=.05/eye.z
  camera.position.copy(eye)
  camera.projectionMatrix.makePerspective((-w-eye.x)*k,(w-eye.x)*k,(h-eye.y)*k,(-h-eye.y)*k,.05,15)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  renderer.render(world,camera)
 }
 frame=requestAnimationFrame(render)
 return {track,center,stop(){tracking=false;center()},dispose(){cancelAnimationFrame(frame);observer.disconnect()}}
}
