// browser-script --acc --new --timeout 180000, MUNDSTUHL_URL auf das Studio setzen.
import assert from 'node:assert/strict'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'
export default async ({goto,eval:ev,sleep,click,cdp} )=>{
 const until=async expr=>{
  for(let i=0;i<600;i++){
   const result=await ev('document.querySelector("#status").classList.contains("error") ? document.querySelector("#status").textContent : !!('+expr+')')
   if(typeof result==='string')throw Error(result)
   if(result)return
   await sleep(180)
  }
  throw Error(expr)
 }
 await goto(base+'web/ghoul.html?studio=1')
 await until('!play.disabled')
 const report=await ev('('+check.toString()+')()')
 assert.equal(report.positions,32)
 assert.equal(report.fixed,0)
 assert.ok(report.head>2000&&report.lips>200)
 assert.ok(report.repeat&&report.marked&&report.overlay&&report.strain&&report.one,JSON.stringify(report))
 await until('!media.seeking')
 await ev('media.volume=.01;void 0')
 const pos=await ev('(()=>{const b=play.getBoundingClientRect();return {x:b.x+12,y:b.y+12}})()')
 for(const type of ['mousePressed','mouseReleased']){
  await cdp('Input.dispatchMouseEvent',{type,...pos,button:'left',clickCount:1})
 }
 await sleep(700)
 report.play=await ev('[media.currentTime,$("#transcript .spoken")?.textContent,$("#transcript .letter")?.textContent]')
 assert.ok(report.play[0]>.25,JSON.stringify([report,await ev('[media.paused,media.error,statusNode.textContent,media.readyState]')]))
 await ev('media.pause();$("#nora").click();$("#next").click();void 0')
 assert.equal(await ev('$("#face").width'),512)
 await ev('$("#ghoul").click();$("#takes button:last-child").click();void 0')
 await until('active.frames && !busy')
 report.video=await ev('({frames:active.found,angles:["yaw","pitch","roll"].map(k=>Math.max(...active.frames.map(f=>Math.abs(f.pose[k])))),marks:active.marks.length})')
 assert.equal(report.video.frames,96)
 assert.ok(report.video.angles.every(d=>d>0))
 await ev('jump(.36);void 0')
 await until('!media.seeking')
 assert.equal(await ev('$("#transcript .spoken")?.textContent'),'Morgen')
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
 assert.ok(await ev('innerWidth>=document.documentElement.scrollWidth && $("#library").hidden && $("#inspector").hidden'))
 await click('#config')
 assert.ok(await ev('!$("#inspector").hidden'))
 return report
}
function check(){
 const read=(x,y,w,h,layer='#face')=>{
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  const ctx=c.getContext('2d')
  ctx.drawImage($(layer),x,y,w,h,0,0,w,h)
  return new Uint32Array(ctx.getImageData(0,0,w,h).data.buffer)
 }
 const diff=(a,b)=>a.reduce((n,v,i)=>n+(v!==b[i]),0)
 const fixed=()=>[...read(0,0,1122,40),...read(1092,0,30,1402),...read(0,0,30,1402),...read(0,1350,1122,52)]
 const lips=()=>read(485,545,154,65),head=()=>read(380,225,370,210)
 const start=fixed(),h=head()
 jump(.3525)
 const closed=lips()
 const marked=$('#transcript .letter')?.textContent==='M'
 jump(.15)
 const report={positions:$('#pairs').children.length,fixed:diff(start,fixed()),head:diff(h,head()),lips:diff(closed,lips()),marked}
 jump(.3525)
 report.repeat=!diff(closed,lips())
 for(const el of document.querySelectorAll('#layers input')){
  el.click()
  // Die Dehnungsfarben liegen direkt auf der Haut im WebGL-Bild.
  if(el.id==='strain')report.strain=diff(closed,lips())>1000&&!!render.strain
  else report.overlay=(report.overlay??true)&&read(200,100,710,800,'#overlay').some(Boolean)
  el.click()
 }
 $('[data-limit="1"]').click()
 const same=head()
 jump(.15)
 report.one=!diff(same,head())&&$('#activeCount').value==='1 / 14'
 $('#reset').click()
 jump(0)
 return report
}
