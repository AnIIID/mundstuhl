import assert from 'node:assert/strict'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'
export default async ({cdp,goto,eval:ev,sleep,click})=>{
 await cdp('Emulation.setDeviceMetricsOverride',{width:1450,height:950,deviceScaleFactor:1,mobile:false})
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 async function load(){
  await goto(base+'web/ghoul.html')
  for(let i=0;i<100&&await ev('play.disabled');i++)await sleep(70)
  assert.ok(await ev('!play.disabled'))
  await ev('stopIdle();void 0')
 }
 const mouse=(type,x,y,extra={})=>cdp('Input.dispatchMouseEvent',{type,x,y,...extra})
 async function drag(x,y,dx,dy){
  await mouse('mousePressed',x,y,{button:'left',clickCount:1,buttons:1})
  await mouse('mouseMoved',x+dx,y+dy,{button:'left',buttons:1})
  await mouse('mouseReleased',x+dx,y+dy,{button:'left',clickCount:1})
 }
 await load()
 const report={}
 for(const avatar of ['ghoul','nora']){
  await click('#'+avatar)
  await click('#homeView')
  await click('#editTab')
  const result=await ev('('+check.toString()+')()')
  for(const key of ['left','right']){
   assert.ok(result[key][0]>250&&result[key][1]===0,JSON.stringify(result))
  }
  assert.ok(result.depth&&result.shift>20&&result.error===0,JSON.stringify(result))
  const pos=async()=>ev(`(()=>{
   const el=$('#overlay'),r=el.getBoundingClientRect(),s=Math.min(r.width/el.width,r.height/el.height)
   const t=render.targets.find(t=>t.id==='f14')
   return [r.x+r.width/2+(t.x-el.width/2)*s,r.y+r.height/2+(t.y-el.height/2)*s]
  })()`)
  const [x,y]=await pos()
  await mouse('mouseWheel',x,y,{deltaX:0,deltaY:-300})
  await sleep(180)
  const [xx,yy]=await pos()
  assert.ok(await ev('view.zoom>1.5'))
  result.drift=Math.hypot(xx-x,yy-y)
  assert.ok(result.drift<2,JSON.stringify(result))
  await drag(xx,yy,7,3)
  result.ear=await ev('corrections[+isNora].changes.f14')
  assert.ok(result.ear?.[0]>0)
  await click('#rigTab')
  const old=await ev('view.x')
  await drag(701,391,24,16)
  assert.ok(Math.abs((await ev('view.x'))-old-24)<2)
  await click('#homeView')
  await click('#depthView')
  await click('#editTab')
  const [u,v]=await pos()
  const state=()=>ev("({zoom:view.zoom,cam:render.cameraScale,ear:corrections[+isNora].changes.f14,id:selected})")
  const before=await state()
  await drag(u,v,6,3)
  const [a,b]=await pos()
  result.dragError=Math.hypot(a-u-6,b-v-3)
  assert.ok(result.dragError<2,JSON.stringify({result,u,v,a,b,before,after:await state()}))
  await click('#rigTab')
  await drag(700,390,-95,42)
  result.camera=await ev('[view.yaw,view.pitch]')
  assert.ok(result.camera[0]<10&&result.camera[1]>0,JSON.stringify(result))
  await ev("$('#earLeft').value="+(avatar==='ghoul'?34:-40)+";$('#earLeft').dispatchEvent(new Event('input'));void 0")
  report[avatar]=result
 }
 await load()
 assert.deepEqual(await ev('shapes.slice(0,3).map(s=>s.earLeft)'),[34,-40,0])
 return report
}

function check(){
 const face=$('#face'),ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
 const gl=face.getContext('webgl2')
 const w=ctx.canvas.width=face.width,h=ctx.canvas.height=face.height
 function pixels(ear){
  const shape=shapes[+isNora]
  shape.earLeft=ear===1?80:0
  shape.earRight=ear===2?80:0
  paint(0)
  ctx.drawImage(face,0,0)
  return new Uint32Array(ctx.getImageData(0,0,w,h).data.buffer)
 }
 const rest=pixels(0)
 function compare(ear){
  const changed=pixels(ear),counts=[0,0]
  for(let i=0;i<rest.length;i++)if(rest[i]!==changed[i])counts[+(i%w<w/2!==(ear===1))]++
  return counts
 }
 const left=compare(1),right=compare(2)
 pixels(0)
 $('#depthView').click()
 const depth=gl.isEnabled(gl.DEPTH_TEST)
 const nose=curve=>{
  shapes[+isNora].curve=curve;paint(0)
  return render.targets.find(t=>t.id==='f4').x
 }
 const shift=nose(100)-nose(0)
 nose(100)
 $('#photoView').click()
 return {depth,shift,left,right,error:gl.getError()}
}
