// browser-script --acc --new --front --timeout 180000
import assert from 'node:assert/strict'

export default async ({cdp,goto,eval:ev,sleep})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 const url='/web/ghoul.html?aufnahme=Diego1&modus=B&bild=629&dehnung=1'
 await goto(new URL(url,process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/').href)
 for(let i=0;i<100&&await ev('play.disabled||!!busy');i++)await sleep(70)
 assert.ok(await ev("active.key==='Diego1'&&layers.strain&&!$('#strainPanel').hidden&&lastFrame===629"))
 const data=await ev('('+check.toString()+')()')
 for(const row of data.frames){
  assert.ok(row.stable.max<row.free.max,JSON.stringify(row))
  assert.ok(row.stable.min<0&&row.stable.chin<1e-10)
  assert.deepEqual(row.stable,row.orbit)
  assert.deepEqual(row.stable,row.repeat)
  assert.ok(row.heat>1000&&row.replay===0)
 }
 for(const test of data.rigs){
  assert.ok(test.core>50&&test.error<.001&&test.corrected<.001,JSON.stringify(test))
  assert.ok(test.restCorrection<1e-10&&test.openCorrection<1e-10)
  assert.ok(test.lift>20&&test.shift>6,JSON.stringify(test))
  assert.ok(test.arc<.001&&test.back>10&&test.lateral===0,JSON.stringify(test))
  assert.equal(test.forward,0)
  assert.ok(test.seam<.001&&test.rest<1e-10)
 }
 assert.ok(data.sealed&&data.contact&&data.reset)
 const clip=await ev('('+compareClip.toString()+')()')
 assert.ok(clip.chin<1e-10&&clip.stable.median<clip.free.median&&clip.stable.peak<clip.free.peak,JSON.stringify(clip))
 // Die isolierte Probe pausiert die Spur und lässt die Medienzeit stehen.
 await goto(new URL(url+'&skelett=1&relief=1&kieferprobe=75',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/').href)
 for(let i=0;i<100&&await ev('play.disabled||!!busy');i++)await sleep(70)
 const probe=await ev('('+sampleJaw.toString()+')()')
 assert.ok(probe.start&&probe.returned&&probe.drift===0&&probe.drop>30&&probe.back>30,JSON.stringify(probe))
 return {...data,clip,probe}
}

function sampleJaw(){
 const time=media.currentTime
 const start=media.paused&&layers.rig&&view.depth&&lastFrame===629&&preview?.jawSample===75
 const draw=percent=>{
  $('#jawSample').value=percent
  $('#jawSample').dispatchEvent(new Event('input'))
  return render.bones.jaw
 }
 const a=draw(0),b=draw(100)
 const drift=Math.max(...[0,4].flatMap(i=>a[i].map((x,j)=>Math.abs(x-b[i][j]))))
 const drop=b[2][1]-a[2][1],back=a[2][2]-b[2][2]
 $('#jawReturn').click()
 const returned=media.paused&&media.currentTime===time&&!preview&&$('#jawReturn').hidden&&lastFrame===629
 return {start,returned,drift,drop,back}
}

function check(){
 stopIdle()
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
 ctx.canvas.width=440;ctx.canvas.height=300
 function pixels(){
  ctx.drawImage(canvas,340,420,440,300,0,0,440,300)
  return new Uint32Array(ctx.getImageData(0,0,440,300).data.buffer)
 }
 const diff=(a,b)=>a.reduce((n,x,i)=>n+(x!==b[i]),0)
 function frame(i){
  preview=schaedel.frame(active,i/25)
  $('#photoView').click()
  paint(i/25)
  const stable=render.strain,on=pixels()
  $('#strain').click()
  paint(i/25)
  const heat=diff(on,pixels())
  $('#strain').click()
  $('#limitStretch').click()
  paint(i/25)
  const free=render.strain
  $('#limitStretch').click()
  $('#depthView').click()
  view.yaw=-41;view.pitch=19
  paint(i/25)
  const orbit=render.strain
  preview=null;paint(0)
  $('#photoView').click()
  preview=schaedel.frame(active,i/25);paint(i/25)
  const repeat=render.strain
  return {i,stable,free,orbit,repeat,heat,replay:diff(on,pixels())}
 }
 const frames=[629,682].map(frame)
 const neutral={gap:0,angle:0,width:0,round:0,corner:0,tilt:0,chin:1,cheek:1,brow:0,roll:0,yaw:0,pitch:0}
 // Das an WebGL gelieferte Dreiecksnetz unabhängig von der Anzeige messen.
 function read(p){
  preview={...neutral,...p}
  paint(0)
  const stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
  const buffer=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4)
  gl.getBufferSubData(gl.ARRAY_BUFFER,0,buffer)
  const points=[],seam=new Map()
  let contact=0
  for(let i=0;i<buffer.length;i+=stride){
   if(buffer[i+5]>=0)continue
   const xyz=[buffer[i]*canvas.width,buffer[i+1]*canvas.height,buffer[i+6]]
   if(buffer[i+12]===1)points.push(xyz)
   const key=buffer[i+2]+','+buffer[i+3]
   if(seam.has(key))contact=Math.max(contact,distance(xyz,seam.get(key)))
   else seam.set(key,xyz)
  }
  return {points,contact,buffer}
 }
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
 function rig(nora){
  selectAvatar(nora)
  $('#depthView').click()
  view.yaw=view.pitch=0
  const a=read({})
  const rest=render.strain.max
  const pose={angle:.32,side:10,tilt:2,width:12,corner:5,round:.7,cheeks:[-9,6,9,10]}
  // Ohne aktive Mimik darf weder die Seitenspur noch die Relaxation
  // einen einzigen Hautpunkt horizontal verschieben.
  const pure=read({angle:.32,gap:18,side:10})
  let lateral=0
  const stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
  for(let i=13;i<a.buffer.length;i+=stride)lateral=Math.max(lateral,Math.abs(a.buffer[i]-pure.buffer[i]))
  const scale=render.cameraScale*(nora ? .62 : 1),angle=jawRotation(.32)
  const back=(a.points[0][2]-pure.points[0][2])/scale
  // Unabhängig vom Drehpunkt muss jeder Vektor des Kinns genau um
  // den angezeigten Winkel drehen. Bloße Translation reicht nicht.
  const relativePoint=(r,i)=>r.points[i].map((x,j)=>x-r.points[0][j])
  const arc=Math.max(...a.points.map((_,i)=>{
   const [x,y,z]=relativePoint(a,i),c=Math.cos(angle),s=Math.sin(angle)
   return distance(relativePoint(pure,i),[x,c*y+s*z,c*z-s*y])
  }))
  $('#sideTrack').click()
  const b=read(pose),c=read({...pose,forward:31})
  const d=read({...pose,gap:20,roll:.105,pitch:-.15,yaw:.18})
  const delta=b.points[0].map((v,i)=>v-a.points[0][i])
  const relative=(arr,i)=>distance(arr[i],arr[0])
  const error=Math.max(...a.points.map((_,i)=>Math.abs(relative(a.points,i)-relative(d.points,i))))
  // Ruheform, animierter Griff und ein eigenes Gelenk am Kinn.
  const state=corrections[avatarIndex],saved=state.changes
  state.changes={f9:[4,-3,11,16],f0:[2,1,-7,4]}
  rigs[avatarIndex].push({kind:'joint',driver:'chin',angle:18,radius:nora?48:85,
   x:nora?254:562,y:nora?420:655})
  const e=read({}),restCorrection=render.strain.chin
  const f=read({...pose,gap:18}),openCorrection=render.strain.chin
  const corrected=Math.max(...e.points.map((_,i)=>Math.abs(relative(e.points,i)-relative(f.points,i))))
  state.changes=saved
  rigs[avatarIndex].pop()
  $('#sideTrack').click()
  return {nora,core:a.points.length,rest,seam:b.contact,error,corrected,restCorrection,openCorrection,
   shift:delta[0],lift:(pure.points[0][1]-a.points[0][1])/scale,forward:diff(b.buffer,c.buffer),lateral,back,arc}
 }
 const models=[rig(false),rig(true)]
 selectAvatar(false)
 const sealed=read({angle:.25,side:-9,round:.9}).contact<.001
 const contact=read({angle:.25,side:-9,gap:18,round:.9}).contact>20
 $('#limitStretch').click()
 $('#reset').click()
 const reset=$('#limitStretch').checked&&$('#chinStrain').value==='0,0 %'
 return {frames,rigs:models,sealed,contact,reset}
}

function compareClip(){
 preview=null
 $('#photoView').click()
 const frames=active.lab.B.length
 let chin=0,improved=0,worse=0
 function read(enabled){
  $('#limitStretch').checked=enabled
  return Array.from({length:frames},(_,i)=>{
   paint(i/25)
   const s=render.strain
   chin=Math.max(chin,s.chin)
   return Math.max(-s.min,s.max)
  })
 }
 const free=read(false),stable=read(true)
 for(let i=0;i<frames;i++){
  const delta=stable[i]-free[i]
  if(delta< -1e-5)improved++
  if(delta>1e-5)worse++
 }
 function summary(values){
  values.sort((a,b)=>a-b)
  return {median:(values[Math.floor((frames-1)/2)]+values[Math.floor(frames/2)])/2,
   p95:values[Math.ceil(.95*frames)-1],peak:values.at(-1)}
 }
 return {frames,chin,improved,worse,free:summary(free),stable:summary(stable)}
}
