import assert from 'node:assert/strict'

export default async ({cdp,goto,eval:ev,sleep})=>{
 const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'
 await goto(new URL('/web/ghoul.html?haut=4&aufnahme=Diego1',base).href)
 for(let i=0;i<120&&await ev('!humanDraw||vault.disabled||!media||!!busy');i++)await sleep(100)
 const {result,exceptionDetails}=await cdp('Runtime.evaluate',{
  expression:'('+probe.toString()+')()',userGesture:true,awaitPromise:true,returnByValue:true
 })
 assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
 const r=result.value
 for(const [name,value] of Object.entries(r.checks))assert.ok(value,name+' '+JSON.stringify(r))
 return r
}

async function probe(){
 const {expression}=await import('./humanoit.js')
 const gl=humanDraw.canvas.getContext('webgl2')
 function sample(){
  const data=new Uint8Array(300*200*4)
  gl.readPixels(450,350,300,200,gl.RGBA,gl.UNSIGNED_BYTE,data)
  return data.reduce((s,n)=>s+n,0)
 }
 const checks={start:humanActive&&active.lab&&media.duration>0}
 const pixels={}
 for(const button of document.querySelectorAll('#humanSounds button')){
  button.click()
  pixels[button.textContent]=sample()
 }
 checks.vowels=pixels.A>0&&new Set([pixels.A,pixels.O,pixels.U]).size===3
 checks.closure=['M','B','P'].every(code=>{
  const w=expression({code,gap:12,jawAngle:.1})
  return !w.jawopen&&w.mouthpressleft>0&&w.mouthpressright>0&&pixels[code]!==pixels.A
 })
 checks.silent=!expression({gap:0,jawAngle:.12}).jawopen&&!expression({code:'X',gap:4,jawAngle:.12}).jawopen
 previewJaw(0)
 const rest=sample()
 previewJaw(100)
 const open=sample()
 checks.jaw=rest!==open
 humanTurn.value=35
 paint()
 checks.turn=sample()!==open
 humanFront.click()
 jawReturn.click()
 // Das Prüfmodell hat zwei getrennte Ringe mit je 201 Punkten entlang der Naht.
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
 const {Vector3}=await import('three')
 const {scene}=await new GLTFLoader().loadAsync('/_tools/ghoul-probe.glb')
 const [,upper,lower]=scene.getObjectByName('GhoulHead').children
 const gaps={}
 for(const code of ['A','M','B','P']){
  previewSound(code)
  const w=expression({...preview,jawAngle:jawRotation(preview.gap*.009)})
  for(const part of [upper,lower]){
   for(const [name,index] of Object.entries(part.morphTargetDictionary)){
    part.morphTargetInfluences[index]=w[name.toLowerCase()]||0
   }
  }
  const u=new Vector3(),l=new Vector3()
  let max=0
  for(let i=83;i<=117;i++){
   upper.getVertexPosition(upper.geometry.attributes.position.count-201+i,u)
   lower.getVertexPosition(i,l)
   max=Math.max(max,u.distanceTo(l)*1000)
  }
  gaps[code]=+max.toFixed(4)
 }
 checks.contact=gaps.A>5&&Math.max(gaps.M,gaps.B,gaps.P)<.01
 jump(0)
 const original=media
 media.muted=true
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 await media.play()
 await wait(600)
 const t=media.currentTime
 meshToggle.click()
 checks.mesh=meshActive&&!humanActive&&!humanDraw.canvas.offsetWidth
 await wait(300)
 humanToggle.click()
 await wait(600)
 media.pause()
 checks.sameAudio=media===original&&t>0&&media.currentTime>t&&humanActive&&!meshActive
 checks.webgl=!gl.getError()
 vault.click()
 checks.vault=!humanActive&&humanToggle.disabled
 ghoul.click()
 humanToggle.click()
 checks.return=humanActive&&!humanToggle.disabled
 return {checks,label:humanDraw.label,probeGapMM:gaps,pixels,seconds:media.currentTime}
}
