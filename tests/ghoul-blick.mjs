import assert from 'node:assert/strict'

// Das lokale Modell bekommt nur einen bewegten Bildausschnitt aus dem Studio.
export default async ({cdp,goto,eval:ev,sleep,click})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
  Object.defineProperty(window,'localStorage',{value:sessionStorage})
  window.calls=0
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async opts=>{
   calls++
   window.opts=opts
   if(calls===2)throw new DOMException('Test','NotAllowedError')
   return window.fakeStream=fixture.captureStream(12)
  }})
 `})
 const until=async expr=>{
  for(let i=0;i<130;i++){
   if(await ev('!!('+expr+')'))return
   await sleep(70)
  }
  throw Error(expr+' '+await ev('[statusNode.textContent,$("#gazeState").textContent,gazeTarget]'))
 }
 await goto((process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/')+'web/ghoul.html?aufnahme=Diego1&modus=B&bild=661')
 await until('!play.disabled&&!busy&&!media.seeking')
 const report=await ev('('+check.toString()+')()')
 assert.ok(report.forward&&report.open>300&&report.shut===0&&report.repeat===0,JSON.stringify(report))
 assert.equal(await ev('calls'),0)
 await click('#trackEyes')
 await until('gazeTarget.x>.18')
 report.left=await ev('gazeTarget.x')
 assert.equal(await ev('opts.audio'),false)
 await ev('fixtureX=240;void 0')
 await until('gazeTarget.x<-.18')
 report.right=await ev('gazeTarget.x')
 await ev('fixtureX=900;void 0')
 await until('Math.abs(gazeTarget.x)<.03')
 await click('#trackEyes')
 assert.ok(await ev('fakeStream.getVideoTracks()[0].readyState==="ended"&&!gazeTarget.x&&!gazeTarget.y'))
 await click('#trackEyes')
 await until('calls===2&&$("#trackEyes").getAttribute("aria-pressed")==="false"')
 assert.equal(await ev('media.currentTime'),661/25)
 return report
}
async function check(){
 stopIdle()
 const forward=[.6,1.3,3.8,5.5,6.8].every(t=>!eyePose(t).lookX&&!eyePose(t).lookY)
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
 ctx.canvas.width=300;ctx.canvas.height=80
 function pixels(x,blink){
  preview={...schaedel.frame(active,661/25),blink,yaw:0,roll:0,pitch:0}
  gazeTarget.x=x
  paint()
  ctx.drawImage($('#face'),410,360,300,80,0,0,300,80)
  return new Uint32Array(ctx.getImageData(0,0,300,80).data.buffer)
 }
 const diff=(a,b)=>a.reduce((n,x,i)=>n+(x!==b[i]),0)
 const neutral=pixels(0,0),open=diff(neutral,pixels(1,0))
 const shut=diff(pixels(1,1),pixels(-1,1))
 const repeat=diff(neutral,pixels(0,0))
 preview=null
 paint()
 window.fixture=document.createElement('canvas')
 fixture.width=640;fixture.height=400
 const camera=fixture.getContext('2d')
 const face=new Image()
 face.src=noraProfile.portrait
 await face.decode()
 window.fixtureX=0
 setInterval(()=>{camera.fillStyle='#444';camera.fillRect(0,0,640,400);camera.drawImage(face,fixtureX,0,400,400)},70)
 return {open,shut,repeat,forward}
}
