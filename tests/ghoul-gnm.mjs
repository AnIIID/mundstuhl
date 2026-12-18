import assert from 'node:assert/strict'

const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'
export default async ({cdp,goto,eval:ev,sleep,click,select})=>{
 const wait=async expr=>{
  for(let i=0;i<150;i++){
   if(await ev('!!('+expr+')'))return
   await sleep(60)
  }
  throw Error(expr+' · '+await ev('statusNode.textContent'))
 }
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(base+'web/ghoul.html?aufnahme=DiegoGNM&bild=47&zoom=1&tempo=.5')
 await wait('active?.lab?.gnm&&!busy&&!media.seeking')
 assert.equal(await ev('lastFrame'),47)
 assert.equal(await ev('media.duration'),2.002)
 assert.equal(await ev('media.playbackRate'),.5)
 assert.equal(await ev('$("#gnmTime").value'),'16,583 s')
 assert.equal(await ev('$("#glr output").value'),'12,52 px')
 assert.equal(await ev('$("#mp output").value'),'2,40 px')
 assert.equal(await ev('$("#reference").value'),'DiegoGNM')
 assert.equal(await ev('schaedel.teachers().some(t=>t.key===active.key)'),false)
 const check=await ev('('+probe.toString()+')()')
 assert.equal(check.frames,60)
 assert.ok(check.changed>1000&&check.repeat===0&&check.locked&&check.seal&&check.rig,JSON.stringify(check))
 await click('#gnmSeal')
 await wait('lastFrame===7&&!media.seeking')
 assert.equal(await ev('$("#gnmTime").value'),'15,248 s')
 await click('#next')
 await wait('lastFrame===8&&!media.seeking')
 assert.equal(await ev('$("#gnmTime").value'),'15,282 s')
 await click('#back')
 await wait('lastFrame===7&&!media.seeking')
 await click('#gnmOpen')
 await wait('lastFrame===47&&!media.seeking')
 await ev('media.muted=true')
 await ev('play.click()')
 await wait('!media.paused&&lastFrame>48')
 await wait('media.ended&&lastFrame===59')
 await ev('play.click()')
 await wait('!media.paused&&lastFrame<30')
 await click('#play')
 await click('#playlist')
 await ev('$("#labor").open=true')
 await select('#reference','0')
 await wait('active?.lab?.B&&!busy&&!media.seeking')
 assert.ok(await ev('$("#gnm").hidden&&!$("#gapLegend").hidden&&$("#hz").textContent==="25 FPS"'))
 await click('#next')
 await wait('lastFrame===1&&media.currentTime===.04')
 await select('#reference','DiegoGNM')
 await wait('active?.lab?.gnm&&!busy&&!media.seeking')
 assert.equal(await ev('$("#glr").getAttribute("aria-pressed")'),'true')
 for(const path of ['gnm/diego-expressions.npy','riglabor/Diego.webm']){
  assert.equal(await ev('(async()=> (await fetch("/_tools/'+path+'")).status)()'),404)
 }
 await click('#experiments')
 await click('#meshToggle')
 await click('#gnmOpen')
 await wait('meshActive&&lastFrame===47&&!media.seeking')
 const mesh=await ev('('+meshProbe.toString()+')()')
 assert.ok(mesh)
 await cdp('Network.enable',{})
 await cdp('Network.setBlockedURLs',{urls:['*diego-labor.json*']})
 await goto(base+'web/ghoul.html?aufnahme=DiegoGNM')
 await wait('!busy&&active&&!play.disabled')
 assert.ok(await ev('!active.lab?.gnm&&$("#gnm").hidden&&statusNode.textContent.includes("GNM-Probe fehlt")'))
 return {...check,mesh,fallback:true}
}

function meshProbe(){
 const gl=$('#bust').getContext('webgl2')
 const bytes=new Uint8Array(400*400*4)
 function sample(){
  paint()
  gl.readPixels(360,710,400,400,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
  return bytes.reduce((sum,n)=>sum+n,0)
 }
 const before=sample()
 $('#mp').click()
 const other=sample()
 $('#glr').click()
 return before!==other&&before===sample()&&!gl.getError()
}

function probe(){
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
 ctx.canvas.width=200;ctx.canvas.height=100
 function pixels(){
  paint()
  ctx.drawImage($('#face'),460,520,200,100,0,0,200,100)
  return new Uint32Array(ctx.getImageData(0,0,200,100).data.buffer)
 }
 const diff=(a,b)=>a.reduce((n,x,i)=>n+(x!==b[i]),0)
 const jaw=()=>JSON.stringify(render.bones.jaw)
 const start=media.currentTime,open=pixels(),initial=jaw()
 $('#mp').click()
 const changed=diff(open,pixels()),locked=initial===jaw()&&media.currentTime===start
 $('#glr').click()
 const repeat=diff(open,pixels())
 const {frames}=active.lab
 let seal=false,rig=false
 for(const [i,row] of frames.entries()){
  const t=(row.ms-frames[0].ms)/1000
  paint(t)
  const p=schaedel.frame(active,t)
  if(i===7){
   seal=p.gap===0&&p.angle>0
   rig=jaw()!==initial
  }
  if(lastFrame!==i||!Object.values(p).every(Number.isFinite)||Math.abs(p.angle-1.35*row.jaw)>1e-6)
   throw Error('Bild '+i)
 }
 paint()
 return {frames:frames.length,changed,repeat,locked,seal,rig}
}
