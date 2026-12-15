// Im Wegwerf-Tab mit browser-script --acc --new --front ausführen.
import assert from 'node:assert/strict'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'
export default async ({cdp,goto,eval:ev,sleep,click})=>{
 await cdp('Emulation.setDeviceMetricsOverride',{width:1450,height:950,deviceScaleFactor:1,mobile:false})
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 async function load(){
  await goto(base+'web/ghoul.html')
  for(let i=0;i<80&&await ev('play.disabled');i++)await sleep(80)
  assert.ok(await ev('!play.disabled'))
  await ev('stopIdle();void 0')
 }
 async function move(id,dx,dy){
  const pos=await ev('('+screenPoint.toString()+')('+JSON.stringify(id)+')')
  assert.ok(pos,'Kein Griff '+id)
  for(const [type,x,y] of [['mousePressed',pos.x,pos.y],['mouseMoved',pos.x+dx,pos.y+dy],['mouseReleased',pos.x+dx,pos.y+dy]]){
   await cdp('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1})
  }
 }
 const changes=()=>ev('corrections[+isNora].changes')
 const report={}
 await load()
 for(const name of ['ghoul','nora']){
  await click('#'+name)
  assert.deepEqual(await changes(),{})
  await click('#rigTab')
  await ev("$('#points').checked=true;$('#points').onchange();void 0")
  await move('f7',8,-5)
  assert.ok((await changes()).f7,JSON.stringify(await changes()))
  assert.equal(await ev('mode'), 'face')
  await click('#resetWarp')
  assert.deepEqual(await changes(),{})
  await click('#undoWarp')
  assert.ok((await changes()).f7)
  await click('#zoom')
  await move('neck',8,2)
  assert.ok((await changes()).neck)
  await click('#rigTab')
  await ev("$('#points').click();if(!layers.net)$('#net').click();void 0")
  await move('g666_534',6,1)
  assert.equal(await ev('mode'),'grid')
  const count=await ev('render.targets.length')
  assert.ok(count>400)
  await click('#driven')
  await move('g666_534',-4,5)
  const d=(await changes()).g666_534
  assert.ok(d[0]>0&&d[2]<0&&d[3]>0,JSON.stringify(d))
  await click('#finishEdit')
  const result=await ev('('+compare.toString()+')()')
  assert.equal(result.closed,0)
  for(const key of ['opened','permanent','pivot'])assert.ok(result[key]>50,JSON.stringify(result))
  report[name]={count,...result}
  await click('[data-kind=joint]')
  await move(null,0,0)
  const node=await ev('rigs[+isNora][0]')
  await click('#finishEdit')
  await move(0,10,5)
  assert.ok(await ev('rigs[+isNora][0].x>'+node.x))
  await click('#zoom')
  await click('#driven')
 }
 const before=await ev('corrections.map(c=>c.changes)')
 await load()
 assert.deepEqual(await ev('corrections.map(c=>c.changes)'),before)
 await click('#editTab')
 const pos=await ev("(()=>{const r=play.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()")
 for(const type of ['mousePressed','mouseReleased']){
  await cdp('Input.dispatchMouseEvent',{type,...pos,button:'left',clickCount:1})
 }
 await sleep(700)
 report.play=await ev('({time:media.currentTime,editing,status:statusNode.textContent})')
 assert.ok(report.play.time>0&&!report.play.editing,JSON.stringify(report.play))
 return report
}
function screenPoint(id){
 const el=$('#overlay'),r=el.getBoundingClientRect()
 const scale=Math.min(r.width/el.width,r.height/el.height)
 const q=id===null?{x:el.width*.53,y:el.height*.44}:
  render.targets.find(t=>typeof id==='number'?t.index===id:t.id===id)
 return q&&{x:r.x+r.width/2+(q.x-el.width/2)*scale,y:r.y+r.height/2+(q.y-el.height/2)*scale}
}
// Nur das WebGL-Bild lesen. Gezeichnete Hilfslinien dürfen den Test nicht bestehen lassen.
function compare(){
 const face=$('#face'),c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
 c.width=face.width;c.height=face.height
 const state=corrections[+isNora],saved=state.changes
 const d=saved.g666_534
 function pixels(changes,gap=0,roll=0){
  state.changes=changes
  preview={gap,tilt:0,width:0,brow:0,round:0,corner:0,chin:1.6,cheek:0,roll,yaw:0,pitch:0}
  paint(0)
  ctx.drawImage(face,0,0)
  return new Uint32Array(ctx.getImageData(0,0,c.width,c.height).data.buffer)
 }
 const diff=(a,b)=>a.reduce((n,v,i)=>n+(v!==b[i]),0)
 try{
  const staticOnly={...saved,g666_534:[d[0],d[1],0,0]}
  return {
   closed:diff(pixels(saved),pixels(staticOnly)),
   opened:diff(pixels(saved,18),pixels(staticOnly,18)),
   permanent:diff(pixels({f7:saved.f7}),pixels({})),
   pivot:diff(pixels({neck:saved.neck},0,.09),pixels({},0,.09))
  }
 }finally{state.changes=saved;preview=null;paint()}
}
