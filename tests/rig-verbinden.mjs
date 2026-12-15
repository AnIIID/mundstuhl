// Im Wegwerf-Tab mit browser-script --acc --new --front ausführen.
import assert from 'node:assert/strict'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'
export default async ({cdp,goto,eval:ev,click,sleep,press})=>{
 await cdp('Emulation.setDeviceMetricsOverride',{width:1540,height:940,deviceScaleFactor:1,mobile:false})
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 async function load(){
  await goto(base+'web/ghoul.html')
  for(let i=0;i<100&&await ev('play.disabled');i++)await sleep(80)
  assert.ok(await ev('!play.disabled'),await ev('statusNode.textContent'))
 }
 const nodes=()=>ev('rigs[+isNora]')
 const screen=p=>ev('('+screenPoint.toString()+')('+JSON.stringify(p)+')')
 const mouse=(type,p,button='left')=>cdp('Input.dispatchMouseEvent',{type,...p,button,
  buttons:type==='mouseReleased'?0:button==='right'?2:1,clickCount:1})
 async function drag(from,to=from,button='left'){
  const start=await screen(from),end=await screen(to)
  await mouse('mousePressed',start,button)
  if(typeof from==='string'&&from.startsWith('[data-kind')){
   // Ein nativer Drag braucht eine Bewegung über die Startschwelle und ein dragover am Ziel.
   await mouse('mouseMoved',{x:start.x-20,y:start.y})
   await mouse('mouseMoved',end)
  }
  await mouse('mouseMoved',end,button)
  await mouse('mouseReleased',end,button)
 }
 async function menu(i,option){
  await drag(i,i,'right')
  assert.ok(await ev("$('#rigMenu').matches(':popover-open') && chosen==="+i))
  await click(option)
  assert.ok(await ev("!$('#rigMenu').matches(':popover-open')"),option)
 }
 await load()
 const report={}
 // Die vorgegebenen Griffe bleiben beim Setzen und Verbinden erhalten.
 await click('#ghoul')
 await click('#skeleton')
 await click('#editTab')
 const ids=()=>ev('render.targets.filter(t=>t.id).map(t=>t.id)')
 const target=id=>ev('(()=>{const t=render.targets.find(t=>t.id==="'+id+'");return [t.x,t.y]})()')
 const face=await ids()
 assert.ok(face.includes('body0')&&face.includes('f10'))
 await click('[data-kind=follow]')
 assert.deepEqual(await ids(),face)
 await drag(await target('f10'),[355,642])
 assert.equal((await nodes())[0]?.dock,'f10')
 assert.match(await ev("$('#nodeLink').textContent"),/Mundwinkel links/)
 assert.deepEqual(await ids(),face)
 await drag(0,await target('body0'))
 assert.equal((await nodes())[0].dock,'body0')
 await menu(0,'#detachNode')
 assert.equal((await nodes())[0].dock,undefined)
 await click('#undoNode')
 assert.equal((await nodes())[0].dock,'body0')
 await click('#undoNode')
 assert.equal((await nodes())[0].dock,'f10')
 await drag('[data-kind=joint]',await target('body1'))
 assert.equal((await nodes())[1].dock,'body1')
 await drag(1,[903,757])
 assert.ok((await nodes())[1].y<770)
 assert.equal((await nodes())[1].dock,'body1')
 await click('[data-mode=grid]')
 const grid=await ids()
 await click('[data-kind=follow]')
 const all=await ids()
 assert.ok(grid.length>500&&grid.every(id=>all.includes(id))&&face.every(id=>all.includes(id)))
 await drag(await target('g666_534'),[789,659])
 assert.equal((await nodes())[2].dock,'g666_534')
 await drag('#linkGrip',await target('f9'))
 assert.equal((await nodes())[2].dock,'f9')
 assert.deepEqual(await ev('corrections[0].changes'),{})
 const linked=await nodes()
 await load()
 assert.deepEqual(await nodes(),linked)
 const changed=await ev('('+dockEffect.toString()+')()')
 assert.ok(changed.moving>500&&changed.rest===0,JSON.stringify(changed))
 report.docks={face:face.length,grid:grid.length,...changed}
 // Vor dem bisherigen Kettentest nur die im Test-Tab erzeugten Punkte entfernen.
 await ev("rigs[0]=[];saveLocal('ghoulRig',[]);configureRig.end(true);void 0")
 for(const [name,a,b,c] of [
  ['ghoul',[720,817],[940,960],[900,1160]],
  ['nora',[166,194],[301,209],[310,324]]
 ]){
  await click('#'+name)
  await click('#editTab')
  await click('[data-mode=custom]')
  assert.deepEqual(await nodes(),[])
  await drag('[data-kind=joint]',a)
  assert.equal((await nodes())[0]?.kind,'joint','Punkt aus der Leiste ziehen')
  await drag([b[0]-30,b[1]-20])
  await drag(1,b)
  const before=await nodes()
  assert.ok(Math.abs(before[1].x-b[0])<2)
  await drag(0,1)
  assert.deepEqual(await nodes(),[before[0],{...before[1],parent:0}])
  await drag(1,1,'right')
  await drag([a[0]-80,a[1]+35])
  assert.ok(await ev("!$('#rigMenu').matches(':popover-open')"))
  assert.equal((await nodes()).length,2,'Menü schließen setzt keinen Punkt')
  await menu(1,'[data-type=pin]')
  assert.equal((await nodes())[1].kind,'pin')
  await menu(1,'[data-type=follow]')
  await drag('#linkGrip',c)
  const chain=await nodes()
  assert.deepEqual(chain.map(n=>[n.kind,n.parent]),[['joint',undefined],['follow',0],['follow',1]])
  await drag('radius',[c[0],c[1]+77])
  assert.ok(Math.abs((await nodes())[2].radius-77)<=1,'Radius am Kreis ziehen')
  await click('#undoNode')
  await drag('radius',[c[0],c[1]+20])
  assert.ok((await nodes())[2].radius<=21)
  await drag('radius',[c[0],c[1]+50])
  assert.ok(Math.abs((await nodes())[2].radius-50)<=1,'Kleinen Radius wieder aufziehen')
  await click('#undoNode')
  await click('#undoNode')
  assert.deepEqual(await nodes(),chain)
  await drag(2,0)
  assert.deepEqual(await nodes(),chain,'Kreis verhindert')
  assert.ok(await ev("$('#viewHint').textContent.includes('Kreis')"))
  await drag(0,2)
  assert.deepEqual((await nodes()).map(n=>n.parent),[undefined,0,0],'Zweiter Ast')
  await click('#undoNode')
  await menu(2,'#detachNode')
  assert.equal((await nodes())[2].parent,undefined)
  await menu(1,'#startLink')
  await drag(2)
  assert.deepEqual(await nodes(),chain)
  await mouse('mousePressed',await screen(0))
  await mouse('mouseMoved',await screen(b))
  await press('Escape')
  await mouse('mouseReleased',await screen(b))
  assert.deepEqual(await nodes(),chain)
  await menu(0,'#deleteNode')
  assert.deepEqual((await nodes()).map(n=>n.parent),[undefined,0])
  await click('#undoNode')
  assert.deepEqual(await nodes(),chain)
  await click('#finishEdit')
  const result=await ev('('+effect.toString()+')()')
  assert.equal(result.rest,0)
  assert.ok(result.tip>100&&result.anchor<result.tip*.4,JSON.stringify(result))
  report[name]=result
 }
 const saved=await ev('rigs')
 await load()
 assert.deepEqual(await ev('rigs'),saved)
 await click('#editTab')
 await click('[data-mode=custom]')
 await click('#bigger')
 await drag(0,[690,770])
 const moved=(await nodes())[0]
 assert.ok(Math.abs(moved.x-690)<2&&Math.abs(moved.y-770)<2,JSON.stringify(moved))
 await click('#undoNode')
 assert.deepEqual(await ev('rigs'),saved)
 return report
}
function screenPoint(p){
 if(typeof p==='string'&&p!=='radius'){
  const el=$(p)
  el.scrollIntoView({block:'nearest'})
  const r=el.getBoundingClientRect()
  return {x:r.x+r.width/2,y:r.y+r.height/2}
 }
 const q=typeof p==='number'?rigs[+isNora][p]:p==='radius'?render.radiusGrip:{x:p[0],y:p[1]}
 const el=$('#overlay'),r=el.getBoundingClientRect(),s=Math.min(r.width/el.width,r.height/el.height)
 return {x:r.x+r.width/2+(q.x-el.width/2)*s,y:r.y+r.height/2+(q.y-el.height/2)*s}
}
function dockEffect(){
 const saved=rigs[0],node=saved[0]
 const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
 c.width=c.height=48
 function pixels(dock,open){
  rigs[0]=[{...node,dock}]
  preview={gap:open,tilt:0,width:open*.5,brow:0,round:0,corner:open*.25,chin:1,cheek:0,roll:0,yaw:0,pitch:0}
  paint(0)
  ctx.drawImage($('#face'),node.x-24,node.y-24,48,48,0,0,48,48)
  return new Uint32Array(ctx.getImageData(0,0,48,48).data.buffer)
 }
 function diff(open){
  const a=pixels(node.dock,open),b=pixels(undefined,open)
  return a.reduce((n,v,i)=>n+(v!==b[i]),0)
 }
 try{return {moving:diff(18),rest:diff(0)}}
 finally{rigs[0]=saved;preview=null;paint()}
}
// Nur das WebGL-Bild am Ende der Kette lesen, außerhalb des ersten Gelenkradius.
function effect(){
 const index=+isNora,saved=rigs[index],tip=saved[2]
 const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
 c.width=c.height=32
 function pixels(nodes,gap){
  rigs[index]=nodes
  preview={gap,tilt:0,width:0,brow:0,round:0,corner:0,chin:1.6,cheek:0,roll:0,yaw:0,pitch:0}
  paint(0)
  ctx.drawImage($('#face'),tip.x-16,tip.y-16,32,32,0,0,32,32)
  return new Uint32Array(ctx.getImageData(0,0,32,32).data.buffer)
 }
 const diff=(a,b)=>a.reduce((n,v,i)=>n+(v!==b[i]),0)
 try{
  const detached=[saved[0],saved[1],{...tip,parent:undefined}]
  const pinned=[saved[0],{...saved[1],kind:'pin'},tip]
  const baseline=pixels(detached,18)
  return {rest:diff(pixels(saved,0),pixels(detached,0)),tip:diff(pixels(saved,18),baseline),
   anchor:diff(pixels(pinned,18),baseline)}
 }finally{rigs[index]=saved;preview=null;paint()}
}
