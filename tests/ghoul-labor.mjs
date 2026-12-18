import assert from 'node:assert/strict'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'
export default async ({goto,eval:ev,sleep,click,cdp} )=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 const wait=async expr=>{
  for(let i=0;i<100;i++){
   if(await ev('!!('+expr+')'))return
   await sleep(60)
  }
  throw Error(expr+' · '+await ev('statusNode.textContent'))
 }
 await goto(base+'web/ghoul.html?studio=1')
 await wait('!play.disabled&&!busy')
 assert.ok(await ev('location.pathname==="/web/ghoul.html"&&!isNora&&!!active.lab?.D'))
 assert.equal(await ev('$("#reference").options.length'),7)
 assert.equal(await ev('(async()=> (await fetch("/_tools/riglabor/vergleich.js")).status)()'),404)
 await click('#skeleton')
 assert.ok(await ev('layers.rig&&!!render.bones'))
 const clips=[]
 for(let i=0;i<5;i++){
  await ev('$("#reference").value="'+i+'";$("#reference").onchange();void 0')
  await wait('active.lab?.B&&!busy&&!media.seeking')
  const clip=await ev('({name:active.label,n:active.lab.B.length,duration:media.duration,seekable:media.seekable.end(0)})')
  assert.equal(clip.n,clip.duration*25)
  assert.equal(clip.seekable,clip.duration)
  clips.push(clip)
 }
 assert.equal(new Set(clips.map(c=>c.name)).size,5)
 await ev('jump(13.28);void 0')
 await wait('media.currentTime===13.28&&!media.seeking')
 await click('#depthView')
 const data=await ev('('+compare.toString()+')()')
 assert.ok(data.sealed&&data.locked&&data.headMoves&&data.jawMoves&&data.overlay&&data.chin>1000,JSON.stringify(data))
 assert.equal(data.error<1e-8,true)
 assert.equal(await ev('lastFrame'),332)
 await click('#next')
 await wait('lastFrame===333')
 await click('#back')
 await wait('lastFrame===332')
 const pos=await ev('(()=>{media.muted=true;const r=play.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()')
 for(const type of ['mousePressed','mouseReleased']){
  await cdp('Input.dispatchMouseEvent',{type,...pos,button:'left',clickCount:1})
 }
 await wait('lastFrame>335')
 await ev('media.pause();$("#takes button:nth-child(2)").click();void 0')
 await wait('!busy&&active.lab?.D&&!active.lab.B')
 assert.ok(await ev('$("#gapChart").hidden&&!$("#transcript").hidden&&$("#driverMode").parentElement.hidden'))
 await goto(base+'web/ghoul.html?aufnahme=Diego0&modus=D&bild=332&tempo=.5&skelett=1&zoom=1')
 await wait('!busy&&lastFrame===332&&!media.seeking')
 assert.ok(await ev('active.label==="Diego · Deutsch"&&layers.rig&&media.playbackRate===.5&&view.zoom>1'))
 // Der Laborwinkel von 7,3° ist auf den Hebel des Porträts umgerechnet.
 assert.equal(await ev('$("#labFrame").value'),'#332 · Kiefer 3.6°')
 await goto(base+'mundstuhl.html')
 assert.ok(await ev('document.title.includes("Bewegungsprobe")'))
 return {clips,data}
}
function compare(){
 const change=m=>{
  $('#driverMode').value=m
  $('#driverMode').onchange()
  return {jaw:render.bones.jaw,neck:render.bones.neck,time:media.currentTime}
 }
 const b=change('B'),c=change('C'),d=change('D')
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const result={locked:[b,c,d].every(p=>p.time===13.28),
  headMoves:same(b.neck,c.neck)&&!same(c.neck,d.neck),
  jawMoves:!same(b.jaw,c.jaw)&&same(c.jaw,d.jaw),
  overlay:$('#overlay').getContext('2d').getImageData(0,0,1122,1402).data.some(Boolean)}
 const length=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
 const lengths=({neck,jaw})=>[length(neck[0],neck[1]),length(neck[1],neck[2]),...jaw.map(p=>length(p,jaw[0]))]
 result.error=Math.max(...lengths(b).map((v,i)=>Math.abs(v-lengths(d)[i])))
 change('B')
 const seal=active.lab.B.findIndex(u=>u[1]<.012&&u[0]>.02)
 const pose=schaedel.frame(active,seal/25)
 result.sealed=seal>=0&&pose.gap===0&&pose.angle>0
 // Verify skin displacement in the WebGL canvas without the skeleton layer.
 $('#skeleton').click()
 $('#photoView').click()
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
 ctx.canvas.width=200;ctx.canvas.height=74
 function pixels(angle){
  preview={...pose,angle,side:0,forward:0}
  paint()
  ctx.drawImage($('#face'),460,610,200,74,0,0,200,74)
  return new Uint32Array(ctx.getImageData(0,0,200,74).data.buffer)
 }
 const rest=pixels(0),open=pixels(.2)
 result.chin=open.reduce((n,x,i)=>n+(x!==rest[i]),0)
 preview=null
 paint()
 return result
}
