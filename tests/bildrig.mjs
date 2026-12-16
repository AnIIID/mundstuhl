// browser-script --acc --new --front, wie ghoul.mjs. Testdaten nur in diesem Tab.
import assert from 'node:assert/strict'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'
export default async ({goto,eval:ev,sleep,cdp,click})=>{
 await cdp('Emulation.setDeviceMetricsOverride',{width:1450,height:950,deviceScaleFactor:1,mobile:false})
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 async function load(){
  await goto(base+'web/ghoul.html')
  for(let i=0;i<100;i++){
   if(await ev('!play.disabled'))return
   await sleep(50)
  }
  throw Error(await ev('statusNode.textContent'))
 }
 await load()
 const report=await ev('('+check.toString()+')()')
 assert.equal(report.neck,0,JSON.stringify(report))
 assert.equal(report.noraNeck,0,JSON.stringify(report))
 assert.ok(report.blink>500&&report.noraBlink>300&&report.hair>1000&&report.chin>1000)
 assert.ok(report.eyeRepeat&&report.meters)
 async function drag(sel,dx,dy,offset=0){
  const pos=await ev(`(()=>{const el=$('${sel}');el.scrollIntoView({block:'nearest'});const r=el.getBoundingClientRect();return {x:r.x+r.width/2+(${offset}),y:r.y+r.height/2}})()`)
  const mouse=(type,x,y,buttons)=>cdp('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons,clickCount:1})
  await mouse('mousePressed',pos.x,pos.y,1)
  await mouse('mouseMoved',pos.x+dx,pos.y+dy,1)
  await mouse('mouseReleased',pos.x+dx,pos.y+dy,0)
 }
 const sizes=()=>ev(`['#library','#inspector','#transport','form','#sequence','#bas','#corpus'].map(s=>[$(s).offsetWidth,$(s).offsetHeight])`)
 await click('#soundTab')
 await click('#bas summary')
 const a=await sizes()
 await drag('#library + .grip',48,0)
 await drag('.grip:has(+#inspector)',-60,0)
 await drag('#libraryHeight',0,-65)
 await drag('.grip:has(+#transport)',0,-54)
 await drag('.grip:has(+form)',0,-32)
 const b=await sizes()
 for(const [i,d,amount] of [[0,0,48],[1,0,60],[0,1,-65],[2,1,54],[3,1,32]]){
  assert.ok(Math.abs(b[i][d]-a[i][d]-amount)<2,JSON.stringify({a,b,i,d}))
 }
 await drag('#sequence + .grip',0,-90)
 const c=await sizes()
 assert.ok(c[4][1]<b[4][1]-80&&c[5][1]>b[5][1]+80&&c[6][1]>b[6][1]+70&&c[6][1]<c[5][1],JSON.stringify({b,c}))
 report.sizes=c
 await click('#editTab')
 await click('[data-kind=joint]')
 await drag('#overlay',12,20)
 await click('[data-kind=pin]')
 await drag('#overlay',-10,0,-58)
 const before=await ev('rigs[0]')
 assert.equal(before.length,2,JSON.stringify(before))
 await click('#finishEdit')
 report.rig=await ev('('+checkTools.toString()+')()')
 assert.ok(report.rig.joint>40&&report.rig.pin>40,JSON.stringify(report))
 await load()
 assert.deepEqual(await ev('rigs[0]'),before)
 assert.deepEqual((await sizes()).slice(0,4),c.slice(0,4))
 await click('#editTab')
 await click('#removeNode')
 await click('#nora')
 assert.deepEqual(await ev('rigs.map(r=>r.length)'),[1,0,0])
 await click('#ghoul')
 await click('#removeNode')
 await click('#layoutReset')
 report.plates=await ev('('+checkPlates.toString()+')()')
 assert.deepEqual(report.plates,[[201,0,0],[0,201,0],[0,0,201]])
 return report
}
function check(){
 const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
 function draw(nora,gap,t,roll=0){
  if(isNora!==nora)selectAvatar(nora)
  preview={gap,tilt:0,width:0,brow:0,round:0,corner:0,chin:1.6,cheek:0,roll,yaw:0,pitch:0}
  paint(t)
  const face=$('#face')
  c.width=face.width;c.height=face.height
  ctx.drawImage(face,0,0)
  return new Uint32Array(ctx.getImageData(0,0,c.width,c.height).data.buffer)
 }
 function diff(a,b,y,h){
  const start=y*c.width
  return a.slice(start,start+h*c.width).reduce((n,v,i)=>n+(v!==b[start+i]),0)
 }
 const rest=draw(false,0,0),open=draw(false,24,0),blink=draw(false,0,1.32)
 const result={neck:diff(rest,open,725,110),chin:diff(rest,open,640,45),blink:diff(rest,blink,375,42),
  eyeRepeat:!diff(rest,draw(false,0,0),375,42),hair:diff(rest,draw(false,0,0,.06),100,68)}
 result.meters=$('#roll').value==='100'&&$('#roll').parentElement.querySelector('.live').textContent==='3.4°'
 const nora=draw(true,0,0)
 result.noraNeck=diff(nora,draw(true,24,0),455,57)
 result.noraBlink=diff(nora,draw(true,0,1.32),233,32)
 preview=null
 selectAvatar(false)
 return result
}
function checkTools(){
 const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
 c.width=1122;c.height=1402
 const nodes=rigs[0]
 function pixels(list){
  rigs[0]=list
  preview={gap:22,tilt:0,width:0,brow:0,round:0,corner:0,chin:1.6,cheek:0,roll:.06,yaw:.05,pitch:0}
  paint(0)
  ctx.drawImage($('#face'),0,0)
  return new Uint32Array(ctx.getImageData(0,0,1122,1402).data.buffer)
 }
 const a=pixels([]),b=pixels([nodes[0]]),d=pixels(nodes)
 preview=null
 const diff=(a,b)=>a.reduce((n,v,i)=>n+(v!==b[i]),0)
 return {joint:diff(a,b),pin:diff(b,d)}
}
async function checkPlates(){
 const c=document.createElement('canvas'),ctx=c.getContext('2d')
 c.width=400;c.height=500
 for(const [id,color,y] of [['basePlate','#c90000',0],['headPlate','#00c900',100],['hairPlate','#0000c9',200]]){
  ctx.clearRect(0,0,400,500)
  ctx.fillStyle=color;ctx.fillRect(0,y,400,500)
  const dt=new DataTransfer()
  dt.items.add(new File([await new Promise(r=>c.toBlob(r))],id+'.png',{type:'image/png'}))
  $('#'+id).files=dt.files
 }
 await $('#applyPlates').onclick()
 ctx.drawImage($('#face'),0,0,400,500)
 $('#clearPlates').click()
 return [50,150,300].map(y=>Array.from(ctx.getImageData(40,y,1,1).data.slice(0,3)))
}
