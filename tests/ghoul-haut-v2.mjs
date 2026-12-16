import assert from 'node:assert/strict'

export default async ({cdp,goto,eval:ev,sleep})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 const page='/web/ghoul.html?aufnahme=Diego1&modus=B&bild=429&haut=2&dehnung=1'
 await goto(new URL(page,process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/').href)
 for(let i=0;i<100&&await ev('play.disabled||!!busy||media.seeking');i++)await sleep(70)
 assert.ok(await ev("skinV2Active&&!skinLabActive&&active.key==='Diego1'&&lastFrame===429"))
 const probe=await ev('('+check.toString()+')()')
 assert.ok(Object.values(probe).every(Boolean),JSON.stringify(probe))
 const clip=await ev('('+compare.toString()+')()')
 assert.ok(clip.v2.median<clip.standard.median&&clip.v2.median<clip.rig.median,JSON.stringify(clip))
 assert.ok(clip.v2.chin<1e-10&&clip.v2.drop>clip.standard.drop)
 const playback=await ev('('+playbackTest.toString()+')()')
 assert.ok(playback.continued&&playback.frames>0&&playback.elapsed>1.5,JSON.stringify(playback))
 const text=await ev('('+textTest.toString()+')()')
 assert.ok(text.A>text.I&&text.I>text.M&&text.M>0&&text.rest===0&&text.off===0,JSON.stringify(text))
 return {probe,clip,playback,text}
}

function check(){
 stopIdle()
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 function mesh(){
  const data=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4)
  gl.getBufferSubData(gl.ARRAY_BUFFER,0,data)
  return data
 }
 const equal=(a,b)=>a.every((v,i)=>v===b[i])
 const closed=data=>{
  const seen=new Map(),stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
  for(let i=0;i<data.length;i+=stride){
   if(data[i+5]>=0)continue
   const key=data[i+2]+','+data[i+3],j=seen.get(key)
   if(j!=null&&[0,1,6].some(k=>data[i+k]!==data[j+k]))return false
   seen.set(key,i)
  }
  return true
 }
 const result={}
 const ref=mesh(),before=canvas.toDataURL()
 $('#v2Map').click()
 result.map=before!==canvas.toDataURL()
 $('#v2Map').click()
 $('#labToggle').click()
 const lab=mesh()
 $('#layoutReset').click()
 const base=mesh()
 $('#sideTrack').click()
 $('#v2Toggle').click()
 result.repeat=equal(ref,mesh())&&$('#sideTrack').parentElement.hidden
 $('#depthView').click()
 previewJaw(0)
 result.rest=closed(mesh())&&render.strain.max<1e-10
 previewJaw(100)
 result.open=!closed(mesh())&&render.bones.motion[1]>30&&render.strain.chin<1e-10
 preview={...preview,gap:0,side:12,angle:.2}
 paint()
 result.contact=closed(mesh())&&render.bones.motion[0]===0&&render.bones.motion[1]>10
 $('#jawReturn').click()
 $('#photoView').click()
 sliders.gap.value=0;sliders.gap.oninput()
 result.independent=render.bones.motion[1]>10&&closed(mesh())
 $('#layoutReset').click()
 result.controls=sliders.gap.value==='100'&&$('#sideTrack').checked&&!$('#sideTrack').parentElement.hidden
 $('#sideTrack').click()
 result.standard=equal(base,mesh())
 $('#labToggle').click()
 result.lab=equal(lab,mesh())
 $('#v2Toggle').click()
 result.saved=sliders.gap.value==='0'
 sliders.gap.value=100;sliders.gap.oninput()
 $('#layoutReset').click()
 return result
}

function compare(){
 stopIdle()
 const frames=active.lab.B.length
 function measure(){
  const peaks=[],drops=[]
  let chin=0
  for(let i=0;i<frames;i++){
   paint(i/25)
   const s=render.strain
   if(!Number.isFinite(s.max+s.min)||s.edges!==6735)throw Error('Messfläche bei Bild '+i)
   peaks.push(Math.max(-s.min,s.max))
   drops.push(render.bones.motion[1])
   chin=Math.max(chin,s.chin)
  }
  const median=a=>{
   a.sort((x,y)=>x-y)
   return (a[Math.floor((frames-1)/2)]+a[Math.floor(frames/2)])/2
  }
  return {median:median(peaks),p95:peaks[Math.ceil(frames*.95)-1],max:peaks.at(-1),drop:median(drops),chin}
 }
 const standard=measure()
 $('#v2Toggle').click()
 $('#v2Mode').value='rig'
 const rig=measure()
 $('#v2Mode').value='mimic'
 const v2=measure()
 $('#strain').click()
 return {frames,standard,rig,v2}
}

async function playbackTest(){
 media.muted=true
 await media.play()
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const start=media.currentTime
 let continued=true
 for(const button of ['#labToggle','#layoutReset','#v2Toggle']){
  const t=media.currentTime
  $(button).click()
  await wait(240)
  continued&&=!media.paused&&media.currentTime>t
 }
 const first=performance.now()
 let frames=0,last=seek.value
 while(performance.now()-first<2200){
  await new Promise(requestAnimationFrame)
  if(last!==seek.value){last=seek.value;frames++}
 }
 const elapsed=media.currentTime-start,stats=$('#v2Live').textContent
 media.pause()
 return {elapsed,continued,frames,stats}
}

function textTest(){
 // Die lokale Lautspur ohne Lautsprecherausgabe abtasten.
 activate(liveTrack('Mia.',{name:'Probe'}))
 sliders.gap.value=0;sliders.gap.oninput()
 const result={}
 for(const {at,code} of lautRig.phonemes(active.marks)){
  paint(at)
  result[code]=render.bones.motion[1]
 }
 paint(media.duration)
 result.rest=render.bones.motion[1]
 $('#v2Gain').value=0;$('#v2Gain').oninput()
 paint(.1)
 result.off=render.bones.motion[1]
 return result
}
