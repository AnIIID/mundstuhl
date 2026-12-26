// browser-script --acc --new --front. Änderungen bleiben im Wegwerf-Tab.
import assert from 'node:assert/strict'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'
export default async ({cdp,goto,eval:ev,sleep,click})=>{
 await cdp('Emulation.setDeviceMetricsOverride',{width:1450,height:950,deviceScaleFactor:1,mobile:false})
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 async function load(){
  await goto(base+'web/ghoul.html')
  for(let i=0;i<80&&await ev('play.disabled');i++)await sleep(80)
  assert.ok(await ev('!play.disabled'),await ev('statusNode.textContent'))
  await ev('stopIdle();('+capture.toString()+')()')
 }
 async function point(id){
  const pos=await ev('('+screenPoint.toString()+')('+JSON.stringify(id)+')')
  assert.ok(pos,id)
  return pos
 }
 async function move([x,y],dx=0,dy=0){
  for(const [type,u,v] of [['mousePressed',x,y],['mouseMoved',x+dx,y+dy],['mouseReleased',x+dx,y+dy]]){
   await cdp('Input.dispatchMouseEvent',{type,x:u,y:v,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1})
  }
 }
 const state=()=>ev('({bindings:corrections[+isNora].bindings,changes:corrections[+isNora].changes})')
 const report={}
 await load()
 for(const name of ['ghoul','nora']){
  await click('#'+name)
  await click('#homeView')
  await click('#editTab')
  await click('#zoom')
  await ev('window.rest=pixels();void 0')
  await move(await point('f7'),7,2)
  const original=await state()
  assert.ok(original.changes.f7)
  await click('#placeAnchor')
  const [x,y]=await point('f7')
  await move([x,y],-51,-39)
  const [a,b]=await point('f7')
  const error=Math.hypot(a-x+51,b-y+39)
  assert.ok(error<2,JSON.stringify({name,x,y,a,b,error,state:await state()}))
  assert.equal(await ev('diff(rest,pixels()).total'),0)
  await click('#undoWarp')
  assert.deepEqual(await state(),original)
  // Bei Nora liegt nach dem Rückgängigmachen f15 am früheren Ziel.
  // Auf freie Haut klicken, damit f7 ausgewählt bleibt.
  await move(name==='nora'?[a-28,b+15]:[a,b])
  assert.ok((await state()).bindings.f7)
  await click('#pullSkin')
  await move(await point('f7'),5,4)
  const effect=await ev('diff(rest,pixels())')
  assert.ok(effect.total>200&&effect.x< (name==='ghoul'?399:161),JSON.stringify(effect))
  await click('#placeAnchor')
  await click('#resetWarp')
  assert.deepEqual(await state(),{bindings:{},changes:{}})
  await click('#undoWarp')
  assert.ok((await state()).changes.f7)
  await click('#depthView')
  await click('[data-mode=grid]')
  const [u,v]=await point('g570_414')
  await move([u,v],36,27)
  const [c,d]=await point('g570_414')
  const depthError=Math.hypot(c-u-36,d-v-27)
  assert.ok(depthError<2,JSON.stringify({name,u,v,c,d,depthError,state:await state()}))
  report[name]={error,effect,depthError}
 }
 const snapshot=()=>ev('corrections.map(({bindings,changes})=>({bindings,changes}))')
 const saved=await snapshot()
 await load()
 assert.deepEqual(await snapshot(),saved)
 await click('#rigTab')
 await click('#tuneEyes')
 assert.ok(await ev("$('#eyeTuning').open"))
 const slide=(key,value)=>ev(`(()=>{const input=$('#lid-${key}');input.value=${value};input.dispatchEvent(new Event('input'))})()`)
 for(const name of ['ghoul','nora']){
  await click('#'+name)
  await click('#editTab')
  await click('#eyeLeft')
  await ev('window.openEyes=pixels();void 0')
  await click('#holdLids')
  const delta=()=>ev('diff(openEyes,pixels())')
  const both=await delta()
  assert.ok(both.left>250&&both.total-both.left>250,JSON.stringify(both))
  await slide('strength',0)
  const right=await delta()
  assert.equal(right.left,0)
  assert.equal(right.total,both.total-both.left)
  await click('#eyeRight')
  await slide('strength',0)
  assert.equal((await delta()).total,0)
  await click('#eyeLeft')
  await slide('strength',100)
  const left=await delta()
  assert.equal(left.left,left.total)
  await ev('window.before=pixels();void 0')
  for(const key of ['x','y','width','height','slope']){
   await slide(key,{x:2,y:-2,width:106,height:95,slope:-9}[key])
   const impact=await ev('diff(before,pixels())')
   assert.ok(impact.total>100&&impact.left===impact.total,JSON.stringify({key,impact}))
   await ev('window.before=pixels();void 0')
  }
  await slide('hold',100)
  await slide('close',120)
  await slide('open',200)
  const rhythm=await ev('[1.26,1.32,1.42,1.52,5.23].map(t=>eyePose(t).blink)')
  assert.deepEqual(rhythm,[.5,1,1,.5,1])
  await click('#doubleBlink')
  assert.equal(await ev('eyePose(5.23).blink'),0)
  await slide('rate',0)
  assert.equal(await ev('eyePose(1.32).blink'),0)
  await slide('rate',name==='ghoul'?200:100)
  assert.equal(await ev('eyePose('+(name==='ghoul'?.66:1.32)+').blink'),1)
  await click('#blinkTest')
  assert.equal(await ev('lidTest'),'blink')
  await click('#holdLids')
  await ev('jump(0);void 0')
  assert.equal(await ev('lidTest'),'')
  await click('#editTab')
  await click('#placeAnchor')
  await move(await point('f1'),-23,12)
  await click('#holdLids')
  const center=await delta()
  assert.ok(center.x<left.x-10,JSON.stringify({left,center}))
  report[name].eyes={left,right,center,rhythm}
 }
 const profiles=await ev('eyeProfiles')
 await load()
 assert.deepEqual(await ev('eyeProfiles'),profiles)
 await click('#eyeTuning summary')
 await click('#resetEyes')
 assert.ok(await ev('eyeProfiles[0].right.strength===100&&eyeProfiles[1].right.strength===0'))
 await click('#holdLids')
 await ev('media.muted=true;void 0')
 const pos=await ev('(()=>{const r=play.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
 await move(pos)
 await sleep(500)
 assert.ok(await ev('!lidTest&&!media.paused&&media.currentTime>0'))
 return report
}
function screenPoint(id){
 const el=$('#overlay'),r=el.getBoundingClientRect()
 const scale=Math.min(r.width/el.width,r.height/el.height)
 const q=render.targets.find(t=>t.id===id)
 return q&&[r.x+r.width/2+(q.x-el.width/2)*scale,r.y+r.height/2+(q.y-el.height/2)*scale]
}
function capture(){
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
 const face=$('#face')
 window.pixels=()=>{
  const w=ctx.canvas.width=face.width,h=ctx.canvas.height=face.height
  ctx.drawImage(face,0,0)
  return new Uint32Array(ctx.getImageData(0,0,w,h).data.buffer)
 }
 window.diff=(a,b)=>{
  let total=0,x=0,left=0
  for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
   total++;x+=i%face.width
   if(i%face.width<face.width/2)left++
  }
  return {total,left,x:Math.round(x/(total||1))}
 }
}
