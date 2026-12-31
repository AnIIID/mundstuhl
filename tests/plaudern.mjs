import assert from 'node:assert/strict'
import {fixtureSetup} from './blickkontakt.mjs'

export default async ({cdp,goto,eval:ev,sleep,click,screenshot})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
  Object.defineProperty(window,'localStorage',{value:sessionStorage})
  sessionStorage.clear()
  window.errors=[]
  window.requests=[]
  window.addEventListener('error',e=>errors.push(e.message))
  window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
  const send=window.fetch
  window.fetch=(url,options)=>{
   if(String(url).includes('/api/chat')&&options?.body)requests.push(JSON.parse(options.body).messages)
   if(String(url).includes('openrouter'))throw Error('Kein Online-Modell im Test')
   return send(url,options)
  }
  window.starts=[]
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(dest,...args){
   if(dest===this.context.destination&&this instanceof DynamicsCompressorNode){
    window.meter=this.context.createAnalyser()
    meter.fftSize=256
    const mute=this.context.createGain()
    mute.gain.value=0
    meter.connect(mute).connect(dest)
    return connect.call(this,meter)
   }
   return connect.call(this,dest,...args)
  }
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.context===window.meter?.context)starts.push(active.text)
   return start.apply(this,args)
  }
  navigator.mediaDevices.enumerateDevices=async()=>[]
  window.videoRequests=0
  navigator.mediaDevices.getUserMedia=async opt=>{
   if(opt.video){
    videoRequests++
    if(window.deny)throw new DOMException('Test','NotAllowedError')
    return window.videoStream=fixture.captureStream(15)
   }
   window.ctx=new AudioContext()
   await ctx.resume()
   window.out=ctx.createMediaStreamDestination()
   return out.stream
  }
  window.ask=async text=>{
   const {rate,samples}=await piperCall(text,false,true)
   const source=ctx.createBufferSource()
   source.buffer=ctx.createBuffer(1,samples.length,rate)
   source.buffer.copyToChannel(samples,0)
   source.connect(out)
   source.start()
  }
 `})
 const until=async (expr,seconds=25)=>{
  const limit=Date.now()+seconds*1000
  while(Date.now()<limit){
   if(await ev('!!('+expr+')'))return
   await sleep(90)
  }
  throw Error(expr+' '+JSON.stringify(await ev('[errors,starts,window.pose,$("#gazeState").textContent,$("#microphone").dataset.state,$("#callStatus").textContent,requests.at(-1)?.at(-1)]')))
 }
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/').href)
 await until('!$("#initiative").disabled')
 await ev('('+fixtureSetup.toString()+')()')
 const options=async()=>click('#initiative',{until:'#chatPanel:popover-open'})
 for(const width of [320,390,1440]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height:840,deviceScaleFactor:1,mobile:false})
  await options()
  assert.ok(await ev(`(()=>{
   const [a,b,c,d,e]=['#cast','#microphone','#trackEyes','#initiative','#chatPanel'].map(s=>$(s).getBoundingClientRect())
   return a.right<b.left&&b.right<c.left&&c.right<d.left&&d.right<innerWidth&&e.left>=0&&e.right<=innerWidth
  })()`))
  if(process.env.MUNDSTUHL_BILDER)await screenshot('D:/Projekte/mundstuhl/_tools/chat'+width+'.png')
  await ev('$("#chatPanel").hidePopover()')
 }
 await cdp('Emulation.clearDeviceMetricsOverride')
 await ev("fixtureX=900")
 await options()
 await ev("$('#chatRate').value='often';$('#chatRate').dispatchEvent(new Event('change'))")
 await click('#chatFace')
 await click('#chatStart')
 const ready='$("#microphone").dataset.state==="ready"'
 const talking='$("#microphone").dataset.state==="talking"'
 await until('tracking()&&'+ready,45)
 await sleep(2400)
 assert.equal(await ev('starts.length'),0)
 await ev('fixtureX=0')
 await until(talking+'&&media.currentTime>.8')
 const first=await ev('active.text')
 await ev('fixtureX=900')
 await until(ready,6)
 await sleep(4600)
 await ev('fixtureX=240')
 await until(talking,36)
 const second=await ev('active.text')
 assert.ok(await ev('rostAfterthought.includes(active.text)'))
 await ev('ask("Wie heißt du und was machst du hier eigentlich?")')
 await until('$("#microphone").dataset.state==="hearing"',9)
 await until(talking+'&&active.text!=='+JSON.stringify(second))
 const reply=await ev('active.text')
 const input=await ev('requests.at(-1).at(-1).content')
 assert.ok(input.length>3&&!input.includes('Regie')&&!input.includes('ergreifst'))
 await until(ready,45)
 assert.ok(await ev("readLocal('memory.ghoul',{}).notes.some(n=>n.input)"))
 await ev('fixtureX=900')
 await until(talking,15)
 const check=await ev('active.text')
 assert.match(check,/noch da|Glatthaut/)
 await until(ready)
 const entries=await ev('starts.length')
 await sleep(7400)
 assert.equal(await ev('starts.length'),entries)
 await options()
 await click('#chatStart')
 assert.equal(await ev('$("#initiative").getAttribute("aria-pressed")'),'false')
 await ev('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}))')
 const released='out.stream.getTracks()[0].readyState==="ended"&&!tracking()&&videoStream.getTracks()[0].readyState==="ended"'
 await until(released)
 await ev('window.deny=true')
 await options()
 assert.equal(await ev('$("#chatFace").checked'),true)
 await click('#chatStart')
 await until('$("#gazeState").textContent.includes("blockiert")&&!document.body.classList.contains("inCall")')
 await until(released)
 const cameras=await ev('videoRequests')
 await options()
 await click('#chatFace')
 assert.equal(await ev('$("#chatFace").checked'),false)
 await click('#chatAuto')
 await ev("$('#chatPanel').hidePopover()")
 await click('#microphone')
 await until(talking,45)
 const alone=await ev('active.text')
 assert.notEqual(alone,first)
 await until(ready)
 const start=Date.now()
 await until(talking,30)
 const wait=Date.now()-start
 assert.ok(wait>11500&&wait<27000,String(wait))
 assert.ok(await ev('rostAfterthought.includes(active.text)'))
 await ev('ask("Sei still.")')
 await until(ready+'&&$("#initiative").getAttribute("aria-pressed")==="false"',12)
 assert.equal(await ev('videoRequests'),cameras)
 await ev('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}))')
 await until(released)
 assert.deepEqual(await ev('errors'),[])
 return {first,second,input,reply,check,alone,wait,tracksReleased:true}
}
