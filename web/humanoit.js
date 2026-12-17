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

export async function loadHuman(file){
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
 const camera=new T.OrthographicCamera(-span*.5,span*.5,span*.5,-span*.5,span*.01,span*10)
 camera.position.z=span*3
 function draw(p,turn){
  const w=expression(p)
  for(const [array,i,id] of channels)array[i]=w[id]||0
  pivot.quaternion.copy(base).multiply(new T.Quaternion().setFromEuler(new T.Euler(p.pitch,p.yaw,-p.roll,'YXZ')))
  orbit.rotation.y=turn*Math.PI/180
  renderer.render(world,camera)
 }
 draw.canvas=canvas
 draw.label=label+' · '+names.size+' Gesichtsformen'
 draw.dispose=()=>{release(scene);renderer.dispose();canvas.remove()}
 return draw
}
