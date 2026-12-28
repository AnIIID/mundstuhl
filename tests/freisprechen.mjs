import assert from 'node:assert/strict'

const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/'
const voice=process.env.MUNDSTUHL_DIALOG||'piper'

export default async ({cdp,goto,eval:ev,sleep,click,screenshot})=>{
 // Nur das physische Mikrofon und die Lautsprecher ersetzen.
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
  Object.defineProperty(window,'localStorage',{value:sessionStorage})
  localStorage.setItem('mundstuhl.trialVoice',JSON.stringify('${voice}'))
  window.errors=[]
  window.events=[]
  window.addEventListener('error',e=>errors.push(e.message))
  window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
  window.WebSocket=class extends WebSocket{
   constructor(...args){
    super(...args)
    this.addEventListener('message',e=>events.push([performance.now(),JSON.parse(e.data)]))
   }
  }
  navigator.mediaDevices.getUserMedia=async constraints=>{
   if(!constraints.audio.echoCancellation)throw Error('Echofilter fehlt')
   window.testCtx=new AudioContext({sampleRate:16000})
   await testCtx.resume()
   window.out=testCtx.createMediaStreamDestination()
   return out.stream
  }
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
  }`})
 const wait=async (expr,timeout=30000)=>{
  const limit=Date.now()+timeout
  do{
   if(await ev('!!('+expr+')'))return
   await sleep(50)
  }while(Date.now()<limit)
  throw Error(expr+' '+JSON.stringify(await ev('[errors,events,window.times,active?.text,media?.currentTime,media?.paused,window.meter?.context.state,$("#callStatus").textContent,$("#voiceHint").textContent,$("#microphone").dataset.state]')))
 }
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1',base).href)
 await wait('!$("#microphone").disabled')
 const sizes=[]
 for(const width of [1440,390,320]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height:840,deviceScaleFactor:1,mobile:false})
  const ok=await ev(`(()=>{
   const rect=s=>$(s).getBoundingClientRect()
   const mic=rect('#microphone')
   return Math.abs(mic.left+mic.width/2-innerWidth/2)<1&&rect('#cast').right<mic.left&&
    !rect('#modes').width&&rect('#generate').width>100&&document.body.scrollWidth<=innerWidth
  })()`)
  assert.ok(ok,'Fenster '+width)
  sizes.push(width)
 }
 await cdp('Emulation.clearDeviceMetricsOverride')
 for(const id of ['ghulfrau','vault','ghoul']){
  await click('#cast',{until:'#characters:popover-open'})
  await click('#'+id,{until:{hidden:'#characters'}})
  assert.equal(await ev('avatarIds[avatarIndex]'),id)
 }
 await ev(`window.before=active;window.trials=$('#example').length;words.value='Entwurf bleibt stehen';$('#drama').value=135;
 window.ask=async text=>{
  const {rate,samples}=await piperCall(text,false,true)
  const src=testCtx.createBufferSource()
  src.buffer=testCtx.createBuffer(1,samples.length,rate)
  src.buffer.copyToChannel(samples,0)
  src.connect(out)
  const last=samples.findLastIndex(x=>Math.abs(x)>.01)
  window.stopAt=performance.now()+last/rate*1000
  src.start()
 }
 window.times=[]
 const vals=new Float32Array(256)
 setInterval(()=>{
  if(!window.meter||!window.stopAt||window.seen===stopAt||performance.now()<stopAt||$('#microphone').dataset.state!=='talking')return
  meter.getFloatTimeDomainData(vals)
  if(vals.some(x=>Math.abs(x)>.004)){
   times.push(Math.round(performance.now()-stopAt))
   window.seen=stopAt
  }
 },8)`)
 await cdp('Runtime.evaluate',{expression:"$('#microphone').click()",userGesture:true})
 await wait('$("#microphone").dataset.state==="ready"',50000)
 assert.ok(await ev(`['form','#magnify','#viewTools','#transport','#cast'].every(s=>!$(s).offsetWidth)&&$('.stage').offsetHeight===innerHeight`))
 if(process.env.MUNDSTUHL_DIREKT)await ev("$('#wordSync').checked=false")
 await ev("ask('Hallo, ich heiße Martin. Wie heißt du?')")
 await wait('times.length===1',60000)
 await wait('media.ended&&active.voice&&$("#microphone").dataset.state==="ready"',30000)
 const first=await ev('[active.voice.name,active.text,active.originalText,active.sections.map(s=>s.timing)]')
 await ev("ask('Wie ist mein Name?')")
 await wait('times.length===2')
 const second=await ev('[active.voice.name,active.text]')
 await ev("window.prior=media;ask('Erzähl mir eine kleine Geschichte über die Wüste.')")
 await wait('prior.paused&&$("#microphone").dataset.state==="hearing"')
 await wait('media!==prior&&!media.paused&&times.length===3')
 await screenshot('D:/Projekte/mundstuhl/_tools/freisprechen.png')
 const data=await ev('[times,events,errors,active.text]')
 await click('#microphone',{until:{hidden:'body.inCall'}})
 await wait('!document.body.classList.contains("inCall")')
 assert.ok(await ev(`out.stream.getTracks().every(t=>t.readyState==='ended')&&active===before&&media.paused&&
  words.value==='Entwurf bleibt stehen'&&trials===$('#example').length&&$('#drama').value==='135'`))
 assert.deepEqual(data[2],[])
 assert.ok(data[1].some(([,msg])=>msg.event==='partial'))
 assert.ok(data[1].filter(([,msg])=>msg.event==='end').length>=3)
 assert.equal(first[0],await ev("voiceSelect.selectedOptions[0].textContent"))
 assert.equal(second[0],first[0])
 assert.ok(!first[1].includes('['))
 await cdp('Runtime.evaluate',{expression:"$('#microphone').click()",userGesture:true})
 await wait('$("#microphone").dataset.state==="ready"')
 await ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
 assert.ok(await ev("!document.body.classList.contains('inCall')&&out.stream.getTracks().every(t=>t.readyState==='ended')"))
 await ev(`navigator.mediaDevices.getUserMedia=async()=>{
  window.pendingStream=testCtx.createMediaStreamDestination().stream
  await new Promise(resolve=>window.releaseMic=resolve)
  return pendingStream
 }`)
 await cdp('Runtime.evaluate',{expression:"$('#microphone').click()",userGesture:true})
 await wait('typeof window.releaseMic==="function"')
 await ev(`Object.defineProperty(document,'hidden',{value:true,configurable:true})
 document.dispatchEvent(new Event('visibilitychange'))
 delete document.hidden
 releaseMic()`)
 await wait("pendingStream.getTracks().every(t=>t.readyState==='ended')")
 assert.ok(await ev("active===before&&!document.body.classList.contains('inCall')"))
 await ev("navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Test','NotAllowedError')};undefined")
 await click('#microphone',{until:'#callStatus.error'})
 assert.equal(await ev('document.body.classList.contains("inCall")'),false)
 return {sizes,first,second,data}
}
