import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

// Das Testporträt bewegt sich im Kamerabild, keine echten Geräte.
export default async ({cdp,goto,eval:ev,sleep,click})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
  Object.defineProperty(window,'localStorage',{value:sessionStorage})
  sessionStorage.clear()
  window.errors=[]
  window.addEventListener('error',e=>errors.push(e.message))
  window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
  window.opens=0
  navigator.mediaDevices.getUserMedia=async opt=>{
   if(opt.audio)throw Error('Mikrofon nicht erwartet')
   if(++opens===2)throw new DOMException('Test','NotAllowedError')
   return window.videoStream=fixture.captureStream(15)
  }
 `})
 const until=async expr=>{
  for(let i=0;i<100;i++){
   if(await ev('!!('+expr+')'))return
   await sleep(95)
  }
  throw Error(expr+' '+JSON.stringify(await ev('[errors,opens,$("#gazeState").textContent,window.pose]')))
 }
 await goto(new URL('/web/ghoul.html?live=1&sprechprobe=1',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/').href)
 await until('!$("#microphone").disabled&&!$("#fiete").disabled')
 await ev('('+fixtureSetup.toString()+')()')
 assert.equal(await ev('opens'),0)
 await click('#trackEyes')
 await until('attention.present(performance.now())&&pose.x>.2')
 const report={}
 for(const id of ['ghoul','ghulfrau','fiete','vault']){
  await click('#cast',{until:'#characters'})
  await click('#'+id,{until:{hidden:'#characters'}})
  const positions=[]
  if(id==='ghoul')await ev(`(()=>{
   const c=document.createElement('canvas')
   c.width=1080;c.height=500
   window.sheet=c.getContext('2d')
   window.capturePose=column=>{
    // Selbe Medienzeit und Mimik, nur das gemessene Blickziel ändert sich.
    paint(0,.1)
    sheet.drawImage($('#face'),291,178,540,500,column*540,0,540,500)
   }
  })()`)
  for(const side of [0,240]){
   await ev('fixtureX='+side)
   await until(side?'pose.x<-.2&&pose.yaw<-.025':'pose.x>.2&&pose.yaw>.025')
   positions.push(await ev('pose'))
   if(id==='ghoul'){
    await sleep(900)
    await ev('capturePose('+(side?0:1)+')')
   }
  }
  if(id==='ghoul'&&process.env.MUNDSTUHL_BILDER){
   const image=await ev('sheet.canvas.toDataURL().split(",")[1]')
   writeFileSync(new URL('../ergebnis/vergleich/ghul-blickkontakt.png',import.meta.url),Buffer.from(image,'base64'))
  }
  report[id]=positions
  assert.ok(positions[0].yaw>positions[1].yaw)
 }
 await ev('fixtureX=900')
 await until('attention.absent(performance.now())&&Math.abs(pose.yaw)<.008')
 await click('#trackEyes')
 assert.equal(await ev("videoStream.getVideoTracks()[0].readyState"),'ended')
 await click('#trackEyes')
 await until('opens===2&&!tracking()&&$("#gazeState").textContent.includes("blockiert")')
 assert.deepEqual(await ev('errors'),[])
 return report
}

export async function fixtureSetup(){
 window.fixture=document.createElement('canvas')
 fixture.width=640;fixture.height=400
 const camera=fixture.getContext('2d')
 const face=new Image()
 face.src=noraProfile.portrait
 await face.decode()
 window.fixtureX=0
 setInterval(()=>{camera.fillStyle='#444';camera.fillRect(0,0,640,400);camera.drawImage(face,fixtureX,0,400,400)},62)
 render=new Proxy(render,{apply(target,ctx,args){
  const p=args[1]
  window.pose={x:p.lookX,y:p.lookY,yaw:p.parallax?.yaw||0,neck:p.yaw}
  return Reflect.apply(target,ctx,args)
 }})
}
