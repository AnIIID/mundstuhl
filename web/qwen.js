'use strict'

const qwenVoices=['Serena','Ryan','Vivian','Aiden','Dylan','Eric','Ono Anna','Sohee','Uncle Fu']
const qwenId=name=>'qwen:'+name.toLowerCase().replace(' ','_')
let audioEngine,streamRequest,warming,warmUntil=0

async function qwenRequest(id,text,signal,receive){
 const response=await fetch('/qwen',{method:'POST',signal,headers:{'Content-Type':'application/json'},
  body:JSON.stringify({speaker:id.slice(5),text})}).catch(()=>{
   throw Error('Studio-Server nicht erreichbar. Links eine Live-Stimme wählen.')
  })
 if(!response.ok)throw Error(response.status===409?'Studio rechnet bereits.':'Qwen nicht verfügbar · Studio und GPU prüfen.')
 const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
 let pending=''
 try{
  while(true){
   const {value,done}=await reader.read()
   if(done)break
   pending+=value
   const lines=pending.split('\n')
   pending=lines.pop()
   for(const line of lines){
    signal.throwIfAborted()
    const msg=JSON.parse(line)
    if(msg.error)throw Error('Qwen konnte den Text nicht sprechen. GPU oder Live-Stimme prüfen.')
    if(msg.done)return
    if(msg.pcm)receive(msg)
   }
  }
  throw Error('Qwen-Stream vorzeitig beendet.')
 }finally{reader.cancel().catch(()=>{})}
}

function prepareQwen(){
 const id=voiceSelect.value,hint=$('#voiceHint')
 if(!id.startsWith('qwen:'))return
 const ready='Qwen3-TTS · lokal bereit · Buchstabenzeiten geschätzt'
 if(performance.now()<warmUntil){hint.textContent=ready;return}
 hint.textContent='Qwen3-TTS · Modell wird vorbereitet. Du kannst schon abschicken.'
 warming??=qwenRequest(id,'',AbortSignal.timeout(60000)).finally(()=>{warming=null})
 warming.then(()=>{
  warmUntil=performance.now()+270000
  if(voiceSelect.value===id)hint.textContent=ready
 },e=>{if(voiceSelect.value===id)hint.textContent=e.message})
}

// Die Audiouhr steht bei einem leeren Puffer still. Alle Blöcke bleiben für
// Spulen und Stimmenvergleiche verfügbar, ohne nochmals die GPU zu benutzen.
function pcmPlayer(ctx,estimate){
 const blocks=[],sources=new Set()
 let length=0,lastSound=0,position=0,origin=0,rate=1,playing=false,complete=false
 function schedule(block){
  const skip=Math.max(0,position-block.at)
  if(skip>=block.buffer.duration)return
  const src=ctx.createBufferSource()
  src.buffer=block.buffer
  src.playbackRate.value=rate
  src.connect(ctx.destination)
  sources.add(src)
  const when=origin+(block.at+skip-position)/rate
  src.start(when,skip)
  src.onended=()=>{
   if(sources.delete(src))finish()
  }
 }
 function finish(){
  if(!playing||!complete||sources.size)return
  player.pause()
  position=length
  if(player.loop){position=0;player.play()}
  else player.onended?.()
 }
 const player={
  loop:false,
  get duration(){return complete?length:Math.max(length,estimate)},
  get bufferedTime(){return length},
  get speechEnd(){return lastSound},
  get completed(){return complete},
  get paused(){return !playing},
  get ended(){return complete&&!playing&&position>=length},
  get currentTime(){return playing?Math.min(length,position+Math.max(0,ctx.currentTime-origin)*rate):position},
  set currentTime(t){this.pause();position=clamp(t,0,length)},
  get playbackRate(){return rate},
  set playbackRate(v){
   if(rate===v)return
   const resume=playing
   this.pause();rate=v
   if(resume)this.play()
  },
  pause(){
   if(!playing)return
   position=this.currentTime
   playing=false
   for(const src of sources)src.stop()
   sources.clear()
   this.onpause?.()
  },
  async play(){
   if(playing)return
   if(ctx.state!=='running')await ctx.resume()
   if(this.ended)position=0
   playing=true
   origin=ctx.currentTime+.018
   for(const b of blocks)schedule(b)
   this.onplay?.()
  },
  append({pcm,rate:hz}){
   const raw=atob(pcm)
   const buf=ctx.createBuffer(1,raw.length/2,hz)
   const data=buf.getChannelData(0)
   for(let i=0;i<data.length;i++){
    const v=raw.charCodeAt(2*i)+256*raw.charCodeAt(2*i+1)
    data[i]=(v>=32768?v-65536:v)/32768
   }
   // Qwen liefert oft erst einen fast stillen Block. Den Vorlauf bis
   // auf 35 ms entfernen und das Ende für die Zeichenanker festhalten.
   let buffer=buf
   if(!length){
    const onset=data.findIndex(x=>Math.abs(x)>.003)
    if(onset<0)return
    const skip=Math.max(0,onset-Math.round(.035*hz))
    buffer=ctx.createBuffer(1,data.length-skip,hz)
    buffer.copyToChannel(data.subarray(skip),0)
   }
   const end=buffer.getChannelData(0).findLastIndex(x=>Math.abs(x)>.004)
   if(end>=0)lastSound=length+(end+1)/hz
   const block={at:length,buffer}
   blocks.push(block)
   if(playing){
    const late=ctx.currentTime-origin-(length-position)/rate
    if(late>0)origin+=late+.012
    schedule(block)
   }
   length+=buffer.duration
  },
  seal(){complete=true;finish()}
 }
 return player
}

function cancelStream(){
 streamRequest?.abort()
 streamRequest=null
}

async function speakQwen(text,id,audition=false){
 const name=qwenVoices.find(v=>qwenId(v)===id)
 const take=liveTrack(text,{name:'Qwen · '+name})
 const estimate=take.media.duration
 audioEngine??=new AudioContext()
 const ready=audioEngine.resume()
 cancelStream()
 busy?.abort()
 media?.pause()
 const request=streamRequest=new AbortController()
 const player=take.media=pcmPlayer(audioEngine,estimate)
 take.qwen=true
 notice('Qwen · '+name+' lädt …')
 try{
  await ready
  function start(){
   if(active!==take){
    const draft=words.value
    activate(take)
    if(audition||draft.trim()!==text)words.value=draft
    play.click()
   }
   seek.max=player.duration
  }
  await qwenRequest(id,text,request.signal,msg=>{
   warmUntil=performance.now()+270000
   player.append(msg)
   if(player.bufferedTime>=.18)start()
  })
  request.signal.throwIfAborted()
  if(!player.bufferedTime)throw Error('Qwen hat keinen Ton geliefert.')
  start()
  player.seal()
  // Vorläufige Zeichenanker auf die endgültige Audiolänge skalieren.
  take.marks=take.marks.map(([t,c])=>[t*(player.speechEnd||player.duration)/(estimate-.22),c])
  take.cues=[[player.duration,'X']]
  schaedel.match(take)
  register(take,name+' · '+text)
  if(active===take){
   pressed(take.button,true)
   score=buildScore(take)
   seek.max=player.duration
   paint()
  }
 }catch(e){
  player.pause()
  if(player.bufferedTime)player.seal()
  if(!request.signal.aborted)notice(e.message,true)
 }finally{
  if(streamRequest===request)streamRequest=null
 }
}
