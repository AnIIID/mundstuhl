import assert from 'node:assert/strict'

const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/'
const voice=process.env.MUNDSTUHL_DIALOG||'piper'
const rescue=process.env.MUNDSTUHL_ERSATZ==='1'

// Optional auch den Ursprung jeder Replik prüfen. Nur die synthetischen Testfragen senden.
const model=process.env.MUNDSTUHL_TESTMODELL
export default async ({cdp,goto,eval:ev,sleep,click,screenshot})=>{
 if(model)assert.equal(new URL(base).hostname,'127.0.0.1')
 // Nur das physische Mikrofon und die Lautsprecher ersetzen.
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
  Object.defineProperty(window,'localStorage',{value:sessionStorage})
  if(!sessionStorage.getItem('testReload'))sessionStorage.clear()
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
  window.opens=[]
  navigator.mediaDevices.enumerateDevices=async()=>[
   {kind:'audioinput',deviceId:'default',label:'Standard · Stummer Eingang'},
   {kind:'audioinput',deviceId:'usb',label:'Mikrofon (Test USB rechts)'}
  ]
  navigator.mediaDevices.getUserMedia=async constraints=>{
   if(!constraints.audio.echoCancellation)throw Error('Echofilter fehlt')
   const id=constraints.audio.deviceId?.exact||'default'
   opens.push(id)
   if(id==='entfernt')throw new DOMException('Test','OverconstrainedError')
   if(id==='belegt')throw new DOMException('Test','NotReadableError')
   window.testCtx=new AudioContext({sampleRate:48000})
   await testCtx.resume()
   window.out=testCtx.createMediaStreamDestination()
   window.channels=testCtx.createChannelMerger(2)
   channels.connect(out)
   out.stream.getAudioTracks()[0].getSettings=()=>({deviceId:id})
   return out.stream
  }
  window.audioGaps=[]
  window.gapDetail=[]
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(at,skip=0,...rest){
   if(this.context===window.meter?.context){
    const end=at+(this.buffer.duration-skip)/this.playbackRate.value
    if(window.lastMedia===media&&at-lastEnd>.001){
     audioGaps.push(Math.round(1000*(at-lastEnd)))
     gapDetail.push([window.times?.length,active.sections.length,active.text])
    }
    window.lastMedia=media
    window.lastEnd=end
   }
   return start.call(this,at,skip,...rest)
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
 if(model){
  await ev(`(()=>{
   const select=$('#dialogModel')
   select.value=${JSON.stringify(model)}
   select.dispatchEvent(new Event('change'))
   if(select.value.endsWith(':free'))$('#allowDialog').click()
   if(select.value.endsWith(':free')&&${process.env.MUNDSTUHL_FRUEH==='1'})$('#earlyDialog').click()
   if(select.value.endsWith(':free')&&${process.env.MUNDSTUHL_SCHNELL==='1'})$('#fastDialog').click()
   window.origins=[]
   const original=dialogueLines
   dialogueLines=async function*(history,input,signal,cut,report,chosen,...rest){
    const labels=[]
    origins.push(labels)
    yield* original(history,input,signal,cut,label=>{
     if(labels.at(-1)!==label)labels.push(label)
     report(label)
    },chosen,...rest)
   }
  })()`)
  assert.equal(await ev('dialogSelection()'),model)
 }
 await ev(`window.before=active;window.trials=$('#example').length;words.value='Entwurf bleibt stehen';$('#drama').value=135;
 $('#rescueVoice').checked=${rescue}
 window.ask=async text=>{
  const {rate,samples}=typeof text==='string'?await piperCall(text,false,true):text
  const src=testCtx.createBufferSource()
  src.buffer=testCtx.createBuffer(1,samples.length,rate)
  src.buffer.copyToChannel(samples,0)
  // Auf dem ersten Kanal und dem Standardgerät bleibt es still.
  if(opens.at(-1)==='usb')src.connect(channels,0,1)
  const last=samples.findLastIndex(x=>Math.abs(x)>.01)
  window.stopAt=performance.now()+last/rate*1000
  src.start()
 }
 window.times=[]
 window.stages=[]
 const oldFetch=window.fetch
 window.fetch=(url,options)=>{
  if((String(url).includes('11434/api/chat')||String(url).endsWith('/openrouter'))&&JSON.parse(options.body).messages?.length)
   stages.push(['Anfrage',Math.round(performance.now()-window.stopAt)])
  return oldFetch(url,options)
 }
 const synth=speakQwen
 speakQwen=(...args)=>{
  stages.push(['Synthese',Math.round(performance.now()-window.stopAt)])
  return synth(...args)
 }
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
 await wait('$("#callStatus").classList.contains("error")&&$("#callStatus").textContent.includes("Kein Pegel")',8000)
 assert.equal(await ev('$("#micLevel").getAttribute("aria-valuenow")'),'0')
 await ev(`window.quiet=out.stream;$('#micDevice').value='usb';$('#micDevice').dispatchEvent(new Event('change'))`)
 await wait('$("#microphone").dataset.state==="ready"&&$("#micDevice").value==="usb"')
 assert.ok(await ev("quiet.getTracks().every(t=>t.readyState==='ended')"))
 await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:740,deviceScaleFactor:1,mobile:false})
 assert.ok(await ev("$('#micInput').hidden&&$('#callStatus').hidden"))
 await click('#micSettings',{until:'#micDevice'})
 assert.ok(await ev(`$('#micInput').getBoundingClientRect().right<=innerWidth&&
  $('#microphone').getBoundingClientRect().bottom<$('#micInput').getBoundingClientRect().top`))
 await click('#micSettings',{until:{hidden:'#micInput'}})
 await cdp('Emulation.clearDeviceMetricsOverride')
 assert.ok(await ev(`['form','#magnify','#viewTools','#transport','#cast'].every(s=>!$(s).offsetWidth)&&$('.stage').offsetHeight===innerHeight`))
 if(process.env.MUNDSTUHL_DIREKT)await ev("$('#wordSync').checked=false")
 await ev("ask('Hallo, ich heiße Martin. Wie heißt du?')")
 await wait('Number($("#micLevel").getAttribute("aria-valuenow"))>10')
 await wait('events.some(([,e])=>e.text?.includes("Martin"))')
 assert.ok(await ev("$('#callStatus').hidden"))
 await wait('times.length===1',60000)
 await wait('media.ended&&active.voice&&$("#microphone").dataset.state==="ready"',30000)
 const first=await ev('[active.voice.name,active.text,active.originalText,active.sections.map(s=>s.timing)]')
 await ev(`$('#micDevice').value='';$('#micDevice').dispatchEvent(new Event('change'))`)
 await wait('$("#microphone").dataset.state==="ready"&&$("#micDevice").value===""')
 await ev(`$('#micDevice').value='usb';$('#micDevice').dispatchEvent(new Event('change'))`)
 await wait('$("#microphone").dataset.state==="ready"&&$("#micDevice").value==="usb"')
 await ev("piperCall('Erzähl mir eine kleine Geschichte über die Wüste.',false,true).then(s=>{window.interject=s})")
 await ev("ask('Wie ist mein Name?')")
 await wait('times.length===2')
 const second=await ev('[active.voice.name,active.text]')
 assert.match(second[1],/Martin/i)
 await wait('media.currentTime>.25&&!media.paused')
 await ev("window.prior=media;ask(interject)")
 await wait('prior.paused&&$("#microphone").dataset.state==="hearing"')
 await wait('media!==prior&&!media.paused&&times.length===3')
 assert.ok(await ev("$('#callStatus').hidden&&!$('#callStatus').textContent&&$('#micInput').hidden"))
 await screenshot('D:/Projekte/mundstuhl/_tools/freisprechen.png')
 const interruption=await ev('[active.text,active.originalText]')
 assert.match(interruption[0],/^Ey, unterbrich mich nicht, Glatthaut!/)
 assert.match(interruption[1],/^\[genervt\]/)
 await wait('active.sections.length>=2')
 await wait('media.ended&&$("#microphone").dataset.state==="ready"',45000)
 const data=await ev('[times,events,errors,active.text,audioGaps]')
 assert.ok(data[3].length>50,'Nach dem Spruch auf die Frage eingehen')
 await click('#microphone',{until:{hidden:'body.inCall'}})
 await wait('!document.body.classList.contains("inCall")')
 assert.ok(await ev("$('#micInput').hidden&&$('#micLevel').getAttribute('aria-valuenow')==='0'"))
 assert.ok(await ev(`out.stream.getTracks().every(t=>t.readyState==='ended')&&active===before&&media.paused&&
  words.value==='Entwurf bleibt stehen'&&trials===$('#example').length&&$('#drama').value==='135'`))
 assert.deepEqual(data[2],[])
 assert.deepEqual(data[4],[],'Pufferunterlauf während der Antworten '+JSON.stringify(await ev('[times,gapDetail,window.origins]')))
 assert.ok(data[1].some(([,msg])=>msg.event==='partial'))
 assert.ok(data[1].filter(([,msg])=>msg.event==='end').length>=3)
 const chosen=await ev("voiceSelect.selectedOptions[0].textContent")
 for(const [name] of [first,second])assert.ok(name===chosen||rescue&&name==='Piper · Thorsten')
 assert.ok(!first[1].includes('['))
 assert.ok(!first[1].includes('unterbrich')&&!second[1].includes('unterbrich'))
 await cdp('Runtime.evaluate',{expression:"$('#microphone').click()",userGesture:true})
 await wait('$("#microphone").dataset.state==="ready"')
 assert.equal(await ev('opens.at(-1)'),'usb')
 await ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
 assert.ok(await ev("!document.body.classList.contains('inCall')&&out.stream.getTracks().every(t=>t.readyState==='ended')"))
 for(const unavailable of ['entfernt','belegt']){
  await ev(`saveLocal('micDevice','${unavailable}')`)
  await cdp('Runtime.evaluate',{expression:"$('#microphone').click()",userGesture:true})
  await wait('$("#microphone").dataset.state==="ready"')
  assert.deepEqual(await ev('opens.slice(-2)'),[unavailable,'default'])
  assert.equal(await ev('readLocal("micDevice")'),'')
  assert.ok(await ev('$("#callStatus").textContent.includes("Standardmikrofon aktiv")'))
  await ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
 }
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
 assert.deepEqual(await ev("errors"),[])
 const result={sizes,first,second,data,stages:await ev('stages'),origins:model?await ev('origins'):undefined}
 if(!model&&voice==='piper'){
  assert.ok(await ev("readLocal('memory.ghoul',{}).notes.some(n=>/Martin/.test(n.input))"))
  await ev("sessionStorage.setItem('testReload','1');saveLocal('micDevice','usb')")
  await goto(new URL('web/ghoul.html?live=1&sprechprobe=1',base).href)
  await wait('!$("#microphone").disabled')
  await cdp('Runtime.evaluate',{expression:"$('#microphone').click()",userGesture:true})
  await wait('$("#microphone").dataset.state==="ready"')
  await ev(`piperCall('Wie ist mein Name?',false,true).then(({rate,samples})=>{
   const src=testCtx.createBufferSource()
   src.buffer=testCtx.createBuffer(1,samples.length,rate)
   src.buffer.copyToChannel(samples,0)
   src.connect(channels,0,1)
   src.start()
  })`)
  await wait('media.ended&&active.voice&&$("#microphone").dataset.state==="ready"&&events.some(([,e])=>e.event==="end")')
  result.afterReload=await ev('active.text')
  assert.match(result.afterReload,/Martin/i)
  await click('#microphone')
  await ev("window.confirm=()=>true;$('#forget').click()")
  assert.equal(await ev("openMemory('ghoul',true,true).previous.length"),0)
 }
 return result
}
