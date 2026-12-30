import assert from 'node:assert/strict'
const voice=process.env.MUNDSTUHL_DIALOG||'qwen:aiden'
const delayed=process.env.MUNDSTUHL_LANGSAM==='1'
const rescue=delayed&&process.env.MUNDSTUHL_ERSATZ==='1'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/'
export default async ({cdp,goto,eval:ev,sleep})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
  Object.defineProperty(window,'localStorage',{value:sessionStorage})
  localStorage.setItem('mundstuhl.trialVoice',JSON.stringify('${voice}'))
  window.errors=[]
  window.addEventListener('error',e=>errors.push(e.message))
  window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
  navigator.mediaDevices.enumerateDevices=async()=>[]
  navigator.mediaDevices.getUserMedia=async()=>new AudioContext().createMediaStreamDestination().stream
  window.WebSocket=class{
   constructor(){window.ws=this;setTimeout(()=>this.msg('ready'),100)}
   msg(event,text){this.onmessage({data:JSON.stringify({event,text})})}
   send(){}
   close(){}
  }
  window.starts=[]
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(at,skip=0,...rest){
   if(this.context instanceof AudioContext&&window.received&&!window.atStart)window.atStart=received
   if(this.context instanceof AudioContext)starts.push([at,at+(this.buffer.duration-skip)/this.playbackRate.value,this.context.currentTime])
   return start.call(this,at,skip,...rest)
  }
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(dest,...args){
   if(this instanceof DynamicsCompressorNode&&dest===this.context.destination){
    const mute=this.context.createGain()
    mute.gain.value=0
    mute.connect(dest)
    return connect.call(this,mute)
   }
   return connect.call(this,dest,...args)
  }`})
 const wait=async (expr,ms=60000)=>{
  const end=Date.now()+ms
  do{
   if(await ev('!!('+expr+')'))return
   await sleep(45)
  }while(Date.now()<end)
  throw Error(expr+' '+JSON.stringify(await ev('[errors,$("#callStatus").textContent,active?.text,starts]')))
 }
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1',base).href)
 await wait('!$("#microphone").disabled')
 await ev(`
 if(${delayed}){
  if(document.querySelector('#rescueRow').hidden)throw Error('Ersatzstimme fehlt')
  document.querySelector('#rescueVoice').checked=${rescue}
  // Fünf echte PCM-Pakete je Satz, aber langsamer als die Audiouhr.
  // Nur im isolierten Tab den GPU-Dienst ersetzen.
  $('#wordSync').checked=false
  window.received=0
  qwenRequest=async(id,text,signal,receive)=>{
   if(!text)return
   const samples=Float32Array.from({length:3200},(_,i)=>.05*Math.cos(2*Math.PI*180*i/16000))
   for(let i=0;i<5;i++){
    await new Promise(resolve=>setTimeout(resolve,260))
    signal.throwIfAborted()
    received++
    receive({samples,rate:16000})
   }
  }
 }
 window.originalLines=dialogueLines
 dialogueLines=async function*(){
  for(const text of ['Klar, Glatthaut.','Im Bunker hatte ich eine zahme Ratte.','Die hat mir die Miete erhöht.'])
   yield {text,original:'[spöttisch] '+text}
 }
 window.poses=[]
 const draw=render
 render=Object.assign(function(n,p,...args){
  poses.push([performance.now(),p.yaw,p.pitch,p.roll,p.breath,media.currentTime,active.text])
  return draw(n,p,...args)
 },draw)
 undefined`)
 await cdp('Runtime.evaluate',{expression:"$('#microphone').click()",userGesture:true})
 await wait('$("#microphone").dataset.state==="ready"')
 if(delayed)await wait('!warming')
 await sleep(2400)
 await ev("window.begin=performance.now();ws.msg('start');ws.msg('draft','Erzähl mal.');ws.msg('end')")
 await wait('starts.length&&media.ended&&$("#microphone").dataset.state==="ready"')
 await sleep(250)
 const result=await ev(`(()=>{
  const frames=poses
  const gaps=starts.slice(1).map(([at],i)=>Math.round(1000*(at-starts[i][1])))
  const i=frames.findIndex(f=>f[0]>begin&&f[6])
  const diff=frames.slice(i).map((f,j)=>[f[0]-frames[i+j-1][0],Math.hypot(...f.slice(1,4).map((v,k)=>(v-frames[i+j-1][k+1])*180/Math.PI)),Math.abs(f[4]-frames[i+j-1][4]),f[5]])
  const max=(k,rows=diff)=>+Math.max(...rows.map(d=>d[k])).toFixed(3)
  return {atStart:window.atStart,voice:active.voice.name,sections:active.sections.map(s=>s.timing),blocks:starts.length,gaps:gaps.filter(g=>g>1),
   firstMs:Math.round(frames[i][0]-begin),startAngle:max(1,diff.slice(0,4)),startBreath:max(2,diff.slice(0,4)),
   maxAngle:max(1),frameMs:max(0),over50:diff.filter(d=>d[0]>50).length,frames:diff.length,errors}
 })()`)
 if(rescue){
  assert.equal(result.voice,'Piper · Thorsten')
  assert.ok(result.atStart>0&&result.atStart<15,JSON.stringify(result))
  assert.equal(await ev('active.text'),'Klar, Glatthaut. Im Bunker hatte ich eine zahme Ratte. Die hat mir die Miete erhöht.')
  assert.equal(await ev('voiceSelect.value'),voice)
 }else if(delayed)assert.equal(result.atStart,15)
 if(voice==='piper'){
  // Gleicher Sprachausgang, kontrollierte Sprechgrenzen statt Modellzufall.
  const checks=await ev(`(()=>{
   dialogueLines=originalLines
   const first=rostStory('Erzähl mir eine Geschichte aus dem Bunker.',[])
   const next=rostStory('Erzähl mir noch eine Geschichte aus dem Bunker.',[{role:'assistant',content:first[0][0]}])
   const variants=['Erzählen wir eine kleine Geschichte über die Wüste.', 'Erzähl mir eine kleine Geschich über die Wüste.', 'Kannst du mir eine Geschichte aus der Wüste erzählen?']
   const desert=variants.every(request=>rostStory(request,[])?.[0][0].includes('Parkautomat'))
   const stop=['Stopp!','Hör auf!','Hilfe!','Sorry!'].every(text=>!rostRetort(text,{index:0}))
   return [first!==next,!!next,desert,stop,!rostStory('Erzähl mir eine Geschichte über meinen Hund.',[]),
    !rostStory('Erzähl mir keine Geschichte.',[]),
    heardPart({sections:[{part:'Du bist nett.',start:0,marks:[[0,'|'],[.2,'|'],[.4,'|']]}]},.34)]
  })()`)
  assert.deepEqual(checks,[true,true,true,true,true,true,'Du'])
  await ev(`window.say=text=>{ws.msg('start');ws.msg('draft',text);ws.msg('end')}
   say('Erzähl mir was aus dem Bunker.')`)
  await wait('!media.paused&&media.currentTime>.4')
  await ev(`ws.msg('start');ws.msg('draft','Erzähl mir eine Geschichte.');ws.msg('resume')`)
  await sleep(350)
  assert.ok(await ev("media.paused"))
  await ev(`ws.msg('draft','Erzähl mir was aus der Wüste.');ws.msg('end')`)
  await wait('!media.paused&&media.currentTime>.4')
  assert.ok(await ev('active.text.startsWith(rostRetorts[0])'))
  await ev("say('Erzähl mir was aus dem Bunker.')")
  await wait('!media.paused&&media.currentTime>.4')
  assert.ok(await ev('active.text.startsWith(rostRetorts[1])'))
  await ev("ws.msg('start');ws.msg('empty');say('Erzähl mir was aus der Wüste.')")
  await wait('!media.paused&&media.currentTime>.3')
  assert.ok(await ev('active.text.startsWith("Mitten in der Wüste")'))
  result.interruptions=checks
 }
 await ev("$('#microphone').click()")
 assert.deepEqual(await ev('errors'),[])
 assert.deepEqual(result.errors,[])
 assert.equal(result.sections.length,3)
 assert.deepEqual(result.gaps,[],'Lücken im Web-Audio-Zeitplan')
 assert.ok(result.startBreath<.4,'Atmung beim Sprechbeginn')
 assert.ok(result.startAngle<.18,'Kopf beim Sprechbeginn '+JSON.stringify(result))
 return result
}
