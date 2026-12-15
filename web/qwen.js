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
 const ready=()=>'Qwen3-TTS · lokal bereit · '+(!skinLabActive&&$('#syncVoice').checked?'Tonabgleich braucht Vorlauf':'Sofortstart mit geschätzten Zeiten')
 if(performance.now()<warmUntil){hint.textContent=ready();return}
 hint.textContent='Qwen3-TTS · Modell wird vorbereitet. Du kannst schon abschicken.'
 warming??=qwenRequest(id,'',AbortSignal.timeout(60000)).finally(()=>{warming=null})
 warming.then(()=>{
  warmUntil=performance.now()+270000
  if(voiceSelect.value===id)hint.textContent=ready()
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
  // 100 ms um die Audiouhr. Kurze Verschlusslaute bleiben am Lippenrig.
  speechGain(t){
   let power=0,n=0
   for(let i=blocks.length-1;i>=0;i--){
    const {at,buffer}=blocks[i]
    if(at+buffer.duration<t-.05)break
    if(at>t+.05)continue
    const data=buffer.getChannelData(0),hz=buffer.sampleRate
    const end=Math.min(data.length,Math.ceil((t+.05-at)*hz))
    for(let j=Math.max(0,Math.floor((t-.05-at)*hz));j<end;j+=4){
     power+=data[j]*data[j];n++
    }
   }
   return Math.min(1,Math.sqrt(power/Math.max(1,n))/.003)
  },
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
    // Bei Unterlauf bis zum Neustart am letzten Sample stehen bleiben.
    if(late>0){position=length;origin=ctx.currentTime+.012}
    schedule(block)
   }
   length+=buffer.duration
  },
  async samples16k(){
   // Exakt dieselben Blöcke und derselbe gekürzte Vorlauf wie bei play().
   const offline=new OfflineAudioContext(1,Math.ceil(length*16000),16000)
   for(const {at,buffer} of blocks){
    const src=offline.createBufferSource()
    src.buffer=buffer
    src.connect(offline.destination)
    src.start(at)
   }
   return (await offline.startRendering()).getChannelData(0)
  },
  seal(){complete=true;finish()}
 }
 return player
}

function cancelStream(){
 streamRequest?.abort()
 streamRequest=null
}

// Nur zusammenhängende leise Abschnitte schließen. Kurze Konsonanten
// und Plosive bleiben der Lautspur überlassen.
function speechPauses(samples){
 const quiet=[]
 let start=0
 for(let i=0;i<samples.length;i+=160){
  const end=Math.min(samples.length,i+160)
  let power=0
  for(let j=i;j<end;j++)power+=samples[j]*samples[j]
  if(power>0.003**2*(end-i)){
   if(i-start>=3200)quiet.push([start/16000,i/16000])
   start=end
  }
 }
 if(samples.length-start>=1600)quiet.push([start/16000,samples.length/16000+.1])
 return quiet
}

async function alignQwen(take,signal){
 const player=take.media
 if(player.duration<.1||player.duration>90)throw Error('Tonabgleich für 0,1 bis 90 Sekunden.')
 const samples=await player.samples16k()
 signal.throwIfAborted()
 // Auch wenn die Zuordnung scheitert, kennt der Puffer die Sprechpausen.
 take.quiet=speechPauses(samples)
 if(!take.form)throw Error('Tonabgleich braucht bis zu 500 Zeichen in deutscher Sprechform.')
 const {marks,cues}=await alignSamples(take.form.spoken,samples,signal)
 signal.throwIfAborted()
 if(!marks?.length||!cues?.length)throw Error('Keine Zeitmarken erhalten.')
 Object.assign(take,{marks,cues,aligned:true,fallback:null,gestures:null})
}

async function speakQwen(text,id,audition=false,sent=null,originalText=text){
 const sync=sent==null&&!audition&&$('#syncVoice').checked
 const name=qwenVoices.find(v=>qwenId(v)===id)
 const form=germanSpeech(text),spoken=form?.spoken??text
 const take={...liveTrack(spoken,{name:'Qwen · '+name}),text,form,originalText}
 const estimate=take.media.duration
 audioEngine??=new AudioContext()
 const ready=audioEngine.resume()
 cancelStream()
 busy?.abort()
 media?.pause()
 const stream=streamRequest=new AbortController()
 const player=take.media=pcmPlayer(audioEngine,estimate)
 take.qwen=true
 take.sent=sent
 notice('Qwen · '+name+' lädt …')
 try{
  await ready
  function start(){
   if(active!==take){
    const draft=words.value
    activate(take)
    if(audition||draft.trim()!==originalText){
     words.value=draft
     learner.coverage()
    }
    play.click()
   }
   seek.max=player.duration
  }
  if(sent!=null&&warming)await warming
  stream.signal.throwIfAborted()
  await qwenRequest(id,spoken,stream.signal,msg=>{
   warmUntil=performance.now()+270000
   player.append(msg)
   if(!sync&&player.bufferedTime>=.18)start()
   if(sync)notice(name+' · '+clock(player.bufferedTime)+' Ton erzeugt …')
  })
  stream.signal.throwIfAborted()
  if(!player.bufferedTime)throw Error('Qwen hat keinen Ton geliefert.')
  player.seal()
  if(sync){
   notice('Lippen am Ton ausrichten …')
   // Der Studio-Server gibt das Sprachmodell für den CTC-Lauf frei.
   warmUntil=0
   if(voiceSelect.value===id)$('#voiceHint').textContent='Qwen3-TTS · Modell lädt beim nächsten Text neu'
   try{await alignQwen(take,stream.signal)}
   catch(error){
    stream.signal.throwIfAborted()
    take.fallback=error.message+' Zeitangaben geschätzt.'
   }
  }
  if(!take.aligned){
   take.marks=take.marks.map(([t,c])=>[t*(player.speechEnd||player.duration)/(estimate-.22),c])
   take.cues=[[player.duration,'X']]
  }
  // Keine neue Kopfspur mitten im Satz einsetzen.
  if(active!==take)start()
  if(take.fallback)notice(take.fallback)
  register(take,name+' · '+text)
  if(active===take){
   pressed(take.button,true)
   if(!sync)score=buildScore(take)
   showTiming(take)
   seek.max=player.duration
   paint()
  }
 }catch(e){
  player.pause()
  if(player.bufferedTime)player.seal()
  if(!stream.signal.aborted)notice(e.message,true)
 }finally{
  if(streamRequest===stream)streamRequest=null
 }
}
