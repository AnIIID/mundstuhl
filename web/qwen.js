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
 if(!studioMode)piperCall('',true).catch(()=>{})
 const ready=()=>'Qwen3-TTS · lokal bereit · '+(studioMode?'Neue Texte starten nach Tonabgleich':$('#wordSync').checked?'Tonabgleich je Abschnitt':'Direktstream')
 if(performance.now()<warmUntil){hint.textContent=ready();return}
 hint.textContent='Qwen3-TTS · Modell wird vorbereitet. Du kannst schon abschicken.'
 warming??=qwenRequest(id,'',AbortSignal.timeout(180000)).finally(()=>{warming=null})
 warming.then(()=>{
  warmUntil=performance.now()+270000
  if(voiceSelect.value===id)hint.textContent=ready()
 },e=>{if(voiceSelect.value===id)hint.textContent=e.message})
}

// Aus der aufgenommenen Energie eine ruhige Bewegung ableiten. Zeitbasis
// bleibt die Audiouhr, auch beim Zurückspulen und an PCM-Blockgrenzen.
function breathTrack(){
 const levels=[.68],flows=[0],envelope=[0]
 let energy=0,dt=0,quiet=0,level=levels[0],flow=0
 // 10-ms-Fenster für gehaltene Vokale. Eine Pause oder Rauschen
 // trennt die Stimme vom folgenden Atemzug, auch über Blockgrenzen.
 const voice=[0],breaks=[0]
 let previous=0,crossings=0,silent=0
 function append(data,hz){
  for(const sample of data){
   if((sample<0)!==(previous<0))crossings++
   previous=sample
   energy+=sample*sample/hz
   dt+=1/hz
   if(dt<.01-1e-8)continue
   const sound=energy/dt>.0035**2
   const voiced=energy/dt>.008**2&&crossings>0&&crossings<34
   silent=voiced?0:silent+1
   breaks.push(breaks.at(-1)+Number(silent===4))
   voice.push(voiced?clamp(Math.log(Math.sqrt(energy/dt)/.008)/3.4):0)
   crossings=0
   // Gedämpfter Pegel für hörbaren Vorlauf ohne zugeordnetes Wort.
   const amplitude=clamp((Math.sqrt(energy/dt)-.005)/.056)
   envelope.push(envelope.at(-1)*.86+amplitude*.14)
   quiet=sound?0:quiet+.01
   // Kurze Verschlüsse und Wortabstände lösen keinen Atemzug aus.
   const intake=quiet>.14&&quiet<.86
   const speed=sound?-.48*(level+.88):intake?3.7*(.94-level):0
   flow+=(speed-flow)*(sound&&flow>0?.48:.14)
   level=Math.max(-.9,Math.min(.96,level+flow*.01))
   levels.push(level)
   flows.push(Math.max(0,flow)/3.2)
   dt-=.01
   energy=0
  }
 }
 function at(t){
  const u=Math.min(levels.length-1,Math.max(0,t*100))
  const i=Math.floor(u),j=Math.ceil(u)
  const value=a=>a[i]+(a[j]-a[i])*(u-i)
  return {level:value(levels),amplitude:value(envelope),air:Math.min(1,value(flows))}
 }
 function vowel(t,anchor){
  const i=Math.floor(t*100),j=Math.round(anchor*100)
  if(i<0||i>=voice.length||j<0||j>=voice.length||breaks[i]!==breaks[j])return 0
  let sum=0,weight=0
  for(let k=-5;k<=11;k++){
   const v=voice[i+k]
   if(v==null)continue
   const w=Math.max(0,8-Math.abs(k-2.5-(t*100-i)))
   weight+=w
   if(v>0&&breaks[i+k]===breaks[j])sum+=w*(.55+.45*v)
  }
  return sum/weight
 }
 return {append,at,vowel}
}
// Die Audiouhr steht bei einem leeren Puffer still. Alle Blöcke bleiben für
// Spulen und Stimmenvergleiche verfügbar, ohne nochmals die GPU zu benutzen.
function pcmPlayer(ctx,estimate,conversation=false){
 // Ein abrupter Stopp mitten in einer Wellenform kann knacken.
 // Nur die abgebrochene Stimme ausblenden, ohne den gemeinsamen Bus zu dämpfen.
 let output
 const lungs=breathTrack()
 const blocks=[],sources=new Set()
 let detector,waiting=-1
 // Bei Unterlauf nur einmal neu ansetzen. Sonst zerfällt ein Wort bei
 // langsamer GPU in viele einzeln gestartete Pakete. Beim Satzende
 // auch einen kürzeren Vorrat freigeben. Die Lippen warten mit.
 function refill(final=false){
  if(waiting<0||!playing||(!final&&(length-position)/rate<1.6-1e-6))return
  origin=ctx.currentTime+.018
  const from=waiting
  waiting=-1
  for(let i=from;i<blocks.length;i++)schedule(blocks[i])
 }
 let length=0,lastSound=0,position=0,origin=0,rate=1,playing=false,complete=false,fresh=true
 function schedule(block){
  const skip=Math.max(0,position-block.at)
  if(skip>=block.buffer.duration)return
  const src=ctx.createBufferSource()
  src.buffer=block.buffer
  src.playbackRate.value=rate
  src.connect(output)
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
  breathAt:lungs.at,
  vowelAt:lungs.vowel,
  get bufferedTime(){return length},
  get speechEnd(){return lastSound},
  get completed(){return complete},
  get paused(){return !playing},
  get ended(){return complete&&!playing&&position>=length},
  get currentTime(){return playing&&waiting<0?Math.min(length,position+Math.max(0,ctx.currentTime-origin)*rate):position},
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
   waiting=-1
   playing=false
   const stop=ctx.currentTime+(conversation?.012:0)
   if(conversation&&sources.size){
    output.gain.setValueAtTime(1,ctx.currentTime)
    output.gain.linearRampToValueAtTime(0,stop)
   }
   for(const src of sources)src.stop(stop)
   sources.clear()
   this.onpause?.()
  },
  async play(){
   if(playing)return
   if(ctx.state!=='running')await ctx.resume()
   if(this.ended)position=0
   playing=true
   output=voiceBus(ctx)
   if(conversation){
    const channel=ctx.createGain()
    channel.connect(output)
    output=channel
   }
   origin=ctx.currentTime+.018
   for(const b of blocks)schedule(b)
   this.onplay?.()
  },
  append({pcm,rate:hz,samples}){
   if(samples)return this.addBuffer(samples,hz)

   const raw=atob(pcm)
   const data=new Float32Array(raw.length/2)
   for(let i=0;i<data.length;i++){
    const v=raw.charCodeAt(2*i)+256*raw.charCodeAt(2*i+1)
    data[i]=(v>=32768?v-65536:v)/32768
   }
   this.addBuffer(data,hz)
  },
  addBuffer(data,hz,trimmed=false){
   const buf=ctx.createBuffer(1,data.length,hz)
   buf.copyToChannel(data,0)
   // Qwen liefert oft erst einen fast stillen Block. Den Vorlauf bis
   // auf 35 ms entfernen und das Ende für die Zeichenanker festhalten.
   // Das gilt je Abschnitt: Dessen Lautmarken beginnen bei null.
   let buffer=buf
   if(fresh&&!trimmed){
    const onset=data.findIndex(x=>Math.abs(x)>.003)
    if(onset<0)return
    fresh=false
    const skip=Math.max(0,onset-Math.round(.035*hz))
    buffer=ctx.createBuffer(1,data.length-skip,hz)
    buffer.copyToChannel(data.subarray(skip),0)
   }
   const end=buffer.getChannelData(0).findLastIndex(x=>Math.abs(x)>.004)
   if(end>=0)lastSound=length+(end+1)/hz
   lungs.append(buffer.getChannelData(0),hz)
   detector?.append(buffer.getChannelData(0),hz)
   const block={at:length,buffer}
   blocks.push(block)
   if(playing&&waiting<0){
    const late=ctx.currentTime-origin-(length-position)/rate
    if(late>0&&conversation){
     position=length
     waiting=blocks.length-1
    }else{
     if(late>0){position=length;origin=ctx.currentTime+.012}
     schedule(block)
    }
   }
   length+=buffer.duration
   refill()
   return (buf.length-buffer.length)/hz
  },
  publishTo(target){
   target.section()
   for(const {buffer} of blocks)target.addBuffer(buffer.getChannelData(0),buffer.sampleRate,true)
  },
  async samples16k(from=0){
   // Exakt dieselben Blöcke und derselbe gekürzte Vorlauf wie bei play().
   const offline=new OfflineAudioContext(1,Math.ceil((length-from)*16000),16000)
   for(const {at,buffer} of blocks){
    if(at<from)continue
    const src=offline.createBufferSource()
    src.buffer=buffer
    src.connect(offline.destination)
    src.start(at-from)
   }
   return (await offline.startRendering()).getChannelData(0)
  },
  section(detect=false){
   fresh=true
   detector=detect?pauseDetector(.14):null
   return detector?.pauses
  },
  endSection(){refill(true)},
  seal(){refill(true);complete=true;finish()}
 }
 return player
}

function cancelStream(){
 streamRequest?.abort()
 streamRequest=null
}

// Nur zusammenhängende leise Abschnitte schließen. Kurze Konsonanten
// und Plosive bleiben der Lautspur überlassen.
function pauseDetector(min=.2){
 const pauses=[]
 let time=0,last=0
 return {pauses,append(samples,hz){
  const step=Math.max(1,Math.round(.01*hz))
  for(let i=0;i<samples.length;i+=step){
   const end=Math.min(samples.length,i+step)
   let power=0
   for(let j=i;j<end;j++)power+=samples[j]*samples[j]
   if(power>0.003**2*(end-i)){
    if(time-last>=min-1e-6)pauses.push([last,time])
    last=time+(end-i)/hz
   }
   time+=(end-i)/hz
  }
 },finish(){
  if(time-last>=.1-1e-6)pauses.push([last,time+.1])
  return pauses
 }}
}
function speechPauses(samples){
 const detector=pauseDetector()
 detector.append(samples,16000)
 return detector.finish()
}

async function alignQwen(take,signal){
 const player=take.media
 if(player.duration<.1||player.duration>90)throw Error('Tonabgleich für 0,1 bis 90 Sekunden.')
 const samples=await player.samples16k()
 signal.throwIfAborted()
 // Auch wenn die Zuordnung scheitert, kennt der Puffer die Sprechpausen.
 take.quiet=speechPauses(samples)
 if(!take.form||take.form.spoken.length>500)throw Error('Tonabgleich braucht bis zu 500 Zeichen in deutscher Sprechform.')
 const {marks,cues}=await alignSamples(take.form.spoken,samples,signal)
 signal.throwIfAborted()
 if(!marks?.length||!cues?.length)throw Error('Keine Zeitmarken erhalten.')
 Object.assign(take,{marks,cues,aligned:true,fallback:null,gestures:null})
}

// CTC misst Schriftzeichen, eSpeak liefert die Lautfolge. Nur innerhalb
// desselben Worts interpolieren. Ein Bindestrich kann zwei CTC-Wörter
// trennen, die eSpeak als ein Kompositum spricht. Bei Binnenmajuskel
// kommt auch der umgekehrte Fall vor.
function sectionWords(s){
 const tokens=s.part?.match(/[a-zäöüß]+(?:-[a-zäöüß]+)*/gi)
 const count=s.marks.filter(m=>m[1]==='|').length
 const forms=tokens&&[tokens,tokens.flatMap(w=>w.split('-')),
  tokens.flatMap(w=>w.split(/(?<=[a-zäöüß])(?=[A-ZÄÖÜ])/)),
  tokens.flatMap(w=>w.split(/-|(?<=[a-zäöüß])(?=[A-ZÄÖÜ])/))]
 return forms?.find(a=>a.length===count)
}
function fitSection(s,letters){
 const groups=[]
 for(const [t,c] of letters){
  if(c==='|')continue
  if(!Number.isFinite(t)||t<0||t>s.duration+.001)throw Error('Ungültige Lautzeit.')
  groups.push([t,c])
 }
 const words=sectionWords(s)
 if(!words?.length)throw Error('Wortgrenzen weichen ab.')
 const marks=[]
 let offset=0,i=0
 for(const raw of words){
  if(s.marks[i++]?.[1]!=='|')throw Error('Wortanfang fehlt.')
  const phones=[]
  while(i<s.marks.length&&s.marks[i][1]!=='|')phones.push(s.marks[i++])
  const word=raw.toLowerCase().replaceAll('ß','ss').replaceAll('-','')
  const chars=groups.slice(offset,offset+word.length)
  offset+=word.length
  if(!phones.length||chars.map(m=>m[1]).join('')!==word)throw Error('Lautfolge passt nicht zum Text.')
  const anchors=[]
  let j=0
  for(const chunk of word.match(/sch|ch|ie|[aeiouäöü]h|([a-z])\1|./gu)){
   const end=j+chunk.length
   const t=chars.slice(j,end).reduce((a,b)=>a+b[0],0)/chunk.length
   // Im Anlaut /ts/ gehört der Z-Anker zum Zischen. Das kurze T
   // davor darf den Doppellaut ei nicht nach hinten schieben.
   if(j===0&&chunk==='z'&&phones[0][1]==='t'&&phones[1]?.[1]==='s'){
    anchors.push(Math.max(0,marks.at(-1)?.[0]??0,t-.045))
   }
   anchors.push(t)
   j=end
  }
  const push=(t,...rest)=>marks.push([+clamp(t,marks.at(-1)?.[0]??0,s.duration).toFixed(4),...rest])
  push(anchors[0]-.035,'|')
  for(const [k,[,ipa,code]] of phones.entries()){
   const x=phones.length===1?(anchors.length-1)/2:k*(anchors.length-1)/(phones.length-1)
   const a=anchors[Math.floor(x)],b=anchors[Math.ceil(x)]
   push(a+(b-a)*(x%1),ipa,code)
  }
 }
 if(offset!==groups.length)throw Error('Wortgrenzen weichen ab.')
 return {...s,marks,timing:'ctc-ipa',cues:[[s.duration,'X']]}
}

async function alignSection(section,samples,signal){
 // Der letzte PCM-Block kann vor Freigabe des Studio-Threads ankommen.
 for(let i=0;;i++){
  signal.throwIfAborted()
  try{
   const {marks}=await alignSamples(section.part,samples,signal)
   signal.throwIfAborted()
   return fitSection(section,marks)
  }catch(error){
   if(error.status!==409||i>=3)throw error
   await new Promise(resolve=>setTimeout(resolve,[100,300,800][i]))
  }
 }
}
// Maßgeblich ist der gemessene Zeitpunkt. Bei langsam gesprochenen Sätzen
// kann die Schätzung schon zu Ende sein, während ganze Wörter noch folgen.
function liveMarks(old,fitted,shown){
 return fitted.map((mark,i)=>{
  if(mark[0]>shown)return mark
  return old[i][0]<=shown?old[i]:[shown,...mark.slice(1)]
 })
}

function timingLabel(sections){
 const n=sections.filter(s=>s.timing==='ctc-ipa').length
 const total=sections.filter(s=>s.timing!=='sch').length
 return n===0?'Zeiten geschätzt':n===total?'Tonabgleich':n+'/'+total+' abgeglichen · Rest geschätzt'
}

// Zeiten der Synthese (Thorsten) oder deutsche Lautdauern aus dem
// Paartraining. Qwen gibt nur PCM aus. Basis für den Direktstream und Rückfall.
// rest: Qwen setzt nach Satzzeichen mitten im Abschnitt rund eine halbe
// Sekunde ab (Median 0,48 s). Piper schreibt dort nur das Zeichen.
function soundTrack(symbols,durations,trim=0,rest=0){
 const measured=durations?.length===symbols.length
 const marks=[[0,'|']],breaks=[]
 const groups={B:'b',P:'p',M:'m',H:'h',A:'aɑɐ',E:'eɛə',I:'iɪj',O:'oɔøœ',U:'uʊyʏ',F:'fv',S:'szʃʒç'}
 let time=-trim,pause=0
 for(const [i,c] of symbols.entries()){
  const key=i===0?'^'+c:c+(symbols[i+1]??'$')
  let dt=measured?durations[i]:(lautZeiten.pair[key]??lautZeiten.single[c]??4)*.016
  // Piper liefert nach Satzenden oft kein Leerzeichen. Eine Grenze pro
  // Zeichengruppe, erst am Ende der Pause und nie hinter dem letzten Wort.
  if(' .!?:;,'.includes(c)){
   if('.!?:;'.includes(c))pause=rest
   if(c===',')pause=Math.max(pause,rest*.5)
   if(i+1<symbols.length&&!' .!?:;,'.includes(symbols[i+1])){
    if(!measured&&pause){
     breaks.push({from:time,to:time+dt+pause,weak:pause<rest})
     dt+=pause
    }
    marks.push([Math.max(0,time+dt),'|'])
    pause=0
   }
  }else if(/\p{L}/u.test(c)&&!['ˈ','ˌ','ː'].includes(c)){
   const code=Object.keys(groups).find(k=>groups[k].includes(c))??'T'
   marks.push([Math.max(0,time+dt/2),c,code])
  }
  time+=dt
 }
 return {marks,duration:time,measured,breaks}
}

// Qwen variiert das Tempo auch für identische Texte. Nur Pausen zwischen
// zwei hörbaren Einsätzen nutzen. Ein Komma wird oft ohne Pause gesprochen.
function fitSpeechPauses(track,pauses,end){
 if(!pauses?.length||!track.breaks?.length)return
 const anchors=[[0,0]]
 // Nicht jedes Zeichen erzeugt Stille. Passende Grenzen in Reihenfolge
 // suchen, unsichere Atempausen überspringen, nie zurückspringen.
 let rate=end?end/track.duration:1
 for(const [start,stop] of pauses){
  const [prev,at]=anchors.at(-1)
  let best,error=.65
  for(const b of track.breaks){
   if(b.from<=prev)continue
   const scale=(start-at)/(b.from-prev)
   if(scale<.3||scale>4)continue
   const delta=Math.abs(stop-(at+rate*(b.to-prev)))+(b.weak?.14:0)
   if(delta<error){best=b;error=delta}
  }
  if(!best)continue
  anchors.push([best.from,start],[best.to,stop])
  if(!end)rate=clamp(stop/best.to,.65,2)
 }
 const [last,actual]=anchors.at(-1)
 const finish=end??actual+(track.duration-last)*rate
 if(!last||finish<=actual||last>=track.duration)return
 anchors.push([track.duration,finish])
 let i=1
 const marks=track.marks.map(([time,...rest])=>{
  while(time>anchors[i][0]&&i<anchors.length-1)i++
  const [a,start]=anchors[i-1],[b,stop]=anchors[i]
  return [start+(time-a)/(b-a)*(stop-start),...rest]
 })
 return {marks,duration:finish}
}

// Vor kleingeschriebenen Folgewörtern lässt eSpeak den Punkt sonst
// bisweilen aus. Nur die Lautanalyse teilen, Qwen behält den Satzverbund.
async function sectionPhones(part,signal){
 const symbols=[]
 for(const sentence of speechParts(part,Infinity)){
  signal.throwIfAborted()
  const phones=await piperCall(sentence,true)
  symbols.push(...phones.symbols)
  const end=sentence.at(-1)
  if('.!?'.includes(end)&&!'.!?'.includes(symbols.at(-1)))symbols.push(end)
 }
 return symbols
}

// Das Studio ordnet Buchstaben dem Original zu. In der Konversation zuerst
// die ganze Sprechform auflösen, damit z.B. ein Datum nicht drei Sätze wird.
let speechLibrary
async function liveSpeech(text){
 // nrmlz lässt bei negativen Dezimalzahlen teils nur einen Bindestrich
 // zurück. Vor dem Zerlegen schützen, aber Bereiche wie 3-5 erhalten.
 // Einzelnes SCH als Laut vor der Abkürzungsauflösung schützen.
 const signed=text.replace(/(?<![\p{L}\d])sch+(?![\p{L}\d])/giu,'sch').replace(/\b(minus\s+)[-−](?=\d)/giu,'$1')
  .replace(/(^|[\s(:=])[-−](?=\d)/gu,'$1minus ')
 const plain=germanSpeech(signed,Infinity)
 if(!/[\d€%°−@]|[A-ZÄÖÜ]{2,}|(?:www\.|https?:\/\/)/u.test(signed))return plain
 try{
  speechLibrary??=import('./nrmlz.js').then(async lib=>{await lib.default();return lib})
  const lib=await speechLibrary
  const expanded=lib.normalize('de',signed)
  const form=germanSpeech(expanded,Infinity)
  if(form)return form
 }catch{speechLibrary=null}
 return plain&&{...plain,fallback:true}
}

// Rauschanteile am gemessenen Piper-Zeitpunkt hervorheben. Ein weiches
// Fenster begrenzt die Anhebung auf maximal 4 dB. Vokale bleiben in Ruhe.
function emphasizeSch(samples,hz,marks){
 const hop=Math.round(.005*hz),w=Math.ceil(samples.length/hop)
 const gains=new Float32Array(w+1)
 for(const [t,c] of marks){
  if(c!=='ʃ')continue
  const center=t*hz/hop
  for(let k=Math.max(0,Math.floor(center)-24);k<=Math.min(w,center+18);k++){
   let rms=0,rough=0
   for(let j=Math.max(1,(k-1)*hop);j<Math.min(samples.length,(k+1)*hop);j++){
    rms+=samples[j]**2
    rough+=(samples[j]-samples[j-1])**2
   }
   const noise=clamp((rough/(rms+1e-6)-.16)/.48)
   const edge=clamp(Math.min(k-center+24,center+18-k)/8)
   gains[k]=Math.max(gains[k],.58*noise*edge)
  }
 }
 for(let j=0;j<samples.length;j++){
  const k=Math.floor(j/hop)
  const gain=gains[k]+(gains[k+1]-gains[k])*(j/hop-k)
  if(gain)samples[j]=clamp(samples[j]*(1+gain),-1,1)
 }
}
// Der stimmlose Einzellaut stammt für beide Stimmen aus der archivierten
// Thorsten-Probe. Ein eigenes Segment verhindert das Buchstabieren.
const schOnly=/^sch[.,;:!?-]*$/i
function spokenParts(text,limit,min){
 return text.split(/(?<!\S)(sch[.,;:!?-]*)(?!\S)/i).flatMap((part,i)=>
  i%2?[part]:speechParts(part.trim(),limit,min))
}
async function isolatedSch(signal){
 const res=await fetch('/ergebnis/vergleich/ghul-sch-einzeln.wav',{signal})
 if(!res.ok)throw Error('SCH-Probe fehlt. Mundstuhl-Studio aktualisieren.')
 const samples=Float32Array.from(new Int16Array(await res.arrayBuffer(),44),x=>x/32768)
 return {samples,rate:16000}
}
async function speakQwen(text,id,audition=false,sent=null,originalText=text,style='klar',scene,dialog){
 const piper=id==='piper'
 const name=piper?'Thorsten':qwenVoices.find(v=>qwenId(v)===id)
 audioEngine??=new AudioContext()
 const ready=audioEngine.resume()
 cancelStream()
 busy?.abort()
 media?.pause()
 const stream=streamRequest=new AbortController()
 let player
 if(!studioMode)$('#stop').hidden=false
 notice((piper?'Piper · ':'Qwen · ')+name+' lädt …')
 try{
  await ready
  const clear=piper&&!studioMode&&['klar','hoch'].includes(style)
  const form=studioMode||style==='original'?germanSpeech(text,Infinity):await liveSpeech(text)
  stream.signal.throwIfAborted()
  const spoken=form?.spoken??text
  const direct=audition||piper||!studioMode||spoken.length>500
  const align=!studioMode&&!piper&&$('#wordSync').checked
  const sync=align&&!dialog
  const take={...liveTrack(spoken,{name:piper?'Piper · Thorsten':'Qwen · '+name}),text,form,originalText,scene,qwen:true,piper,sent,style}
  if(dialog)Object.assign(take,{conversation:true,firstLine:text})
  player=take.media=pcmPlayer(audioEngine,take.media.duration,!!dialog)
  if(!studioMode)take.sections=[]
  // Im Gespräch darf die Synthese schon in der Denkpause anlaufen.
  // Erst ein bestätigtes Satzende gibt das vorbereitete Audio frei.
  let queued=false
  // Die Antwortgeschwindigkeit hängt stark von der gemeinsamen GPU ab.
  // Die ersten Lieferintervalle beobachten. Ein langsamer Start
  // soll nicht die gesamte Geschichte blockieren. Auch spätere Blöcke
  // zählen für die Reserve, einschließlich der Kosten für Satzwechsel.
  let slow=false
  const deliveries=[]
  const speed=+$('#speed').value
  function readyForSpeech(){
   if(!dialog||piper||queued)return true
   const at=performance.now()
   deliveries.push({at,length:player.bufferedTime})
   // Die letzten drei Abstände zeigen auch die Erholung nach einem
   // teuren Modellwechsel. Alte Wartezeit nicht auf jeden Satz umlegen.
   if(deliveries.length>4)deliveries.shift()
   const reserveNow=player.bufferedTime/speed
   if(deliveries.length<2||reserveNow<.60)return false
   const first=deliveries[0]
   const produced=(player.bufferedTime-first.length)/speed
   const cost=(at-first.at)/(produced*1000)
   if(deliveries.length===2)return cost<=.68
   if(cost<=.90&&(!slow||reserveNow>=1.6))return true
   slow=true
   // Bei knapper Leistung etwa eine Satzlänge vorhalten, dazu den
   // beobachteten Rückstand für die nächsten zwölf Sekunden Sprache.
   const reserve=2.2+12*Math.max(0,cost-1)
   return player.bufferedTime/speed>=reserve
  }
  function start(){
   if(!dialog)return publish()
   if(queued)return
   queued=true
   dialog.release.then(()=>{
    if(!dialog.signal.aborted&&!stream.signal.aborted)publish()
   }).catch(dialog.fail)
  }
  function publish(){
   if(active!==take){
    const draft=words.value
    activate(take)
    if(!dialog&&(audition||draft.trim()!==originalText)){
     words.value=draft
     learner.coverage()
    }
    if(dialog){
     player.loop=false
     dialog.started(take)
     player.play().catch(dialog.fail)
    }else play.click()
   }
   seek.max=player.duration
  }
  if(!piper&&warming&&!schOnly.test(spoken))await warming
  stream.signal.throwIfAborted()
  const split=studioMode?speechParts:spokenParts
  const parts=direct?split(spoken,piper?(clear?130:75):110,piper?0:55):[spoken]
  const finished=[]
  if(sync)$('#voiceHint').textContent=name+' · Ersten Abschnitt sprechen und abgleichen …'
  // Eine gemeinsame Audiouhr für den ersten Satz und nachgelieferte Sätze.
  for(let partIndex=0;partIndex<parts.length||dialog;partIndex++){
   if(partIndex===parts.length){
    const next=await dialog.next()
    stream.signal.throwIfAborted()
    if(!next)break
    const more=style==='original'?germanSpeech(next.text,Infinity):await liveSpeech(next.text)
    stream.signal.throwIfAborted()
    const spokenNext=more?.spoken??next.text
    parts.push(...split(spokenNext,piper?(clear?130:75):110,piper?0:55))
    take.form={spoken:(take.form?.spoken??take.text)+' '+spokenNext}
    take.text+=' '+next.text
    take.originalText+=' '+next.original
    actingCache.delete(take)
   }
   const part=parts[partIndex]
   stream.signal.throwIfAborted()
   const startTime=player.bufferedTime
   const rough=liveTrack(part,take.voice)
   let track={marks:rough.marks,duration:rough.media.duration-.22}
   const section={part,start:startTime,marks:track.marks,cues:rough.cues}
   if(!studioMode&&schOnly.test(part)){
    const msg=await isolatedSch(stream.signal)
    stream.signal.throwIfAborted()
    player.section()
    player.addBuffer(msg.samples,msg.rate,true)
    const duration=msg.samples.length/msg.rate
    section.marks=[[0,'|'],[.075,'ʃ','S'],[.155,'ʃ','S'],[.235,'ʃ','S']]
    Object.assign(section,{timing:'sch',duration,cues:[[duration,'X']]})
    take.sections.push(section)
    finished.push([startTime,'|'],[startTime+.155,'ʃ','S'])
    if(parts.length===1){take.voice={name:'SCH · Einzellaut'};take.piper=true}
    start()
    continue
   }
   if(!studioMode&&!piper){
    const symbols=await sectionPhones(part,stream.signal).catch(()=>null)
    stream.signal.throwIfAborted()
    if(symbols?.length)track=soundTrack(symbols,null,0,.45)
   }
   // Fertige Blöcke erst mit gültiger Mundspur an die laufende
   // Audiouhr hängen. Auch bei Pufferleerlauf läuft kein Wort voraus.
   const buffer=sync?pcmPlayer(audioEngine,0):player
   const base=buffer.bufferedTime
   const pauses=buffer.section(!!track.breaks?.length)
   let seen=0,estimateEnd=track.duration
   function adjust(end){
    const fitted=fitSpeechPauses(track,pauses,end)
    if(!fitted)return false
    const elapsed=player.currentTime-startTime
    // Die Zeitachse der Mundformen hängt im Cache an cues.
    section.marks=liveMarks(section.marks,fitted.marks,elapsed)
    estimateEnd=fitted.duration
    section.cues=[[estimateEnd,'X']]
    return true
   }
   function receive(msg){
    stream.signal.throwIfAborted()
    if(!piper)warmUntil=performance.now()+270000
    const skip=buffer.append(msg)||0
    if(buffer.bufferedTime===base)return
    if(take.sections&&!section.timing){
     if(piper&&msg.symbols)track=soundTrack(msg.symbols,msg.durations,skip)
     section.marks=track.marks
     section.timing=track.measured?'piper':track.marks===rough.marks?'letters':'pairs'
     if(!sync)take.sections.push(section)
    }
    if(!sync&&pauses&&pauses.length>seen){
     seen=pauses.length
     adjust()
    }
    // Konter und Antwort teilen die GPU. Der vorbereitete Konter
    // muss vollständig sein, bevor er die nächste Synthese überbrückt.
    if(direct&&!sync&&!(partIndex===0&&dialog?.clip)&&readyForSpeech())start()
   }
   if(piper){
    // Die deutsche eSpeak-Stimme liest „Megabyte“ sonst als „Megabüte“.
    const input=clear?part.replace(/\b(kilo|mega|giga|tera)byte(s?)\b/gi,'$1bait$2'):part
    const msg=await piperCall(input,false,clear,style==='hoch')
    if(clear&&msg.durations.length&&msg.symbols.includes('ʃ')){
     emphasizeSch(msg.samples,msg.rate,soundTrack(msg.symbols,msg.durations,0).marks)
    }
    receive(msg)
    // Kurze Antworten sollen nicht mit dem nächsten Satz verschmelzen.
    // Die Pause zählt zur Medienzeit und verschiebt alle folgenden Anker.
    if(clear&&partIndex<parts.length-1&&/[.!?]$/.test(part)){
     const tail=player.bufferedTime-player.speechEnd
     const extra=Math.round((.25-tail)*16000)
     if(extra>0)player.addBuffer(new Float32Array(extra),16000)
    }
   }else{
    const clip=dialog?.clip
    const packets=partIndex===0&&clip?.id===id&&clip.text===part?await clip.ready:null
    stream.signal.throwIfAborted()
    if(packets){
     for(const packet of packets)receive(packet)
     // Eine vollständige längere Replik deckt den Start des nächsten
     // GPU-Auftrags bereits ab. Kurze Konter brauchen dessen Vorrat.
     if((buffer.bufferedTime-base)/speed>=2.4)start()
    }else await qwenRequest(id,part,stream.signal,receive)
   }
   stream.signal.throwIfAborted()
   if(buffer.bufferedTime<=base)throw Error('Stimme hat keinen Ton geliefert.')
   buffer.endSection()
   const length=buffer.bufferedTime-base
   // Jede Passage beginnt am tatsächlichen Ende der vorherigen.
   // Die Korrektur muss auch bei bereits abgelaufener Schätzung greifen.
   const end=buffer.speechEnd>base?buffer.speechEnd-base:length
   const elapsed=Math.max(0,player.currentTime-startTime)
   // Ein vollständiger einzelner Satz braucht keinen weiteren Vorrat.
   // Das folgende Generator-Ergebnis ist bereits parallel angefordert.
   if(dialog&&!queued&&partIndex===parts.length-1&&dialog.last?.())start()
   const needsScale=!track.measured&&!adjust(end)
   if(needsScale&&dialog&&track.duration>0&&end>estimateEnd+.24&&elapsed>estimateEnd*.65){
    // Wenig Restspur oder komplett verbraucht. Über die volle Dauer
    // schätzen, statt den letzten Konsonanten sekundenlang zu dehnen.
    const fitted=track.marks.map(([t,...rest])=>[t*end/track.duration,...rest])
    section.marks=liveMarks(section.marks,fitted,elapsed)
    section.cues=[[length,'X']]
   }else if(needsScale&&elapsed<estimateEnd){
    const scale=(end-elapsed)/(estimateEnd-elapsed)
    section.marks=section.marks.map(([t,...rest])=>[t<=elapsed?t:elapsed+(t-elapsed)*Math.max(0,scale),...rest])
    section.cues=[[length,'X']]
   }
   section.duration=length
   if(align&&dialog&&section.timing==='pairs'&&((player.bufferedTime-player.currentTime)/speed>.95||slow&&!queued)){
    // Während des Gesprächs nie den ersten Ton auf CTC warten lassen.
    // Bereits gezeigte Lautziele bleiben stehen. Nur den Rest korrigieren.
    // CTC und Synthese teilen sich die GPU. Bei knapper Reserve
    // bekommt die Stimme Vorrang. Nur diesen Abschnitt resampeln.
    const samples=await player.samples16k(startTime)
    stream.signal.throwIfAborted()
    try{
     const fitted=await alignSection(section,samples,AbortSignal.any([stream.signal,AbortSignal.timeout(600)]))
     const shown=player.paused?-1:player.currentTime-startTime+.045
     if(shown<length){
      section.marks=liveMarks(section.marks,fitted.marks,shown)
      section.cues=fitted.cues
      section.timing=shown>0?'live-ctc':'ctc-ipa'
     }
    }catch{stream.signal.throwIfAborted()}
   }
   if(sync){
    let fitted=section
    if(section.timing==='pairs'){
     try{
      fitted=await alignSection(section,await buffer.samples16k(),stream.signal)
     }catch(error){
      stream.signal.throwIfAborted()
      console.warn('Tonabgleich Abschnitt '+(partIndex+1),error.message)
     }
    }
    stream.signal.throwIfAborted()
    take.sections.push(fitted)
    buffer.publishTo(player)
    start()
    $('#voiceHint').textContent=name+' · '+timingLabel(take.sections)+' · '+(partIndex+1)+'/'+parts.length
   }
   for(const [time,c] of rough.marks)finished.push([startTime+time*end/(rough.media.duration-.22),c])
  }
  player.seal()
  take.marks=finished
  take.cues=[[player.duration,'X']]
  if(!direct){
   notice('Wörter und Lippen am Ton ausrichten …')
   try{
    await alignQwen(take,stream.signal)
   }catch(error){
    stream.signal.throwIfAborted()
    take.fallback='Zeitmarken geschätzt · '+error.message
   }
   stream.signal.throwIfAborted()
  }
  if(active!==take)start()
  if(dialog){if(!piper)dialog.idle?.();return}
  if(probeMode)saveTrial(take).catch(()=>$('#archiveHint').textContent='Browser-Speicher nicht verfügbar. Aufnahme nur bis zum nächsten Text verfügbar.')
  register(take,name+' · '+text)
  if(active===take){
   pressed(take.button,true)
   score=buildScore(take)
   showTiming(take)
   seek.max=player.duration
   paint()
  }
 }catch(e){
  player?.pause()
  if(player?.bufferedTime)player.seal()
  if(!stream.signal.aborted){
   if(dialog)return dialog.fail(e)
   $('#stop').hidden=true
   notice(piper&&style==='hoch'&&!player?.bufferedTime?'High konnte nicht starten. Wähle Deutlich oder prüfe das lokale High-Modell. '+e.message:e.message,true)
  }
 }finally{
  if(streamRequest===stream)streamRequest=null
 }
}

let piperWorker,piperReady=false,requestId=0
const pendingSpeech=new Map()
function piperCall(text,onlyPhones=false,clear=false,high=false){
 if(!piperWorker){
  piperWorker=new Worker('piper.js?v=3')
  piperWorker.onerror=()=>{
   for(const task of pendingSpeech.values())task.reject(Error('Piper fehlt. Lokale Installation prüfen.'))
   pendingSpeech.clear()
   piperWorker.terminate()
   piperWorker=null
   piperReady=false
  }
  piperWorker.onmessage=({data})=>{
   const task=pendingSpeech.get(data.id)
   pendingSpeech.delete(data.id)
   if(data.error)return task.reject(Error(data.error))
   piperReady=data.ready
   task.resolve(data)
  }
 }
 return new Promise((resolve,reject)=>{
  const id=++requestId
  pendingSpeech.set(id,{resolve,reject})
  piperWorker.postMessage({id,text,onlyPhones,clear,high})
 })
}
let bus
const effectInputs=['delayMs','echoMix','roomMix'].map(id=>document.getElementById(id))
function applyMix(){
 const [delay,echo,room]=effectInputs.map((el,i)=>{
  el.previousElementSibling.value=el.value+(i?' %':' ms')
  return +el.value
 })
 if(!bus)return
 const now=bus.ctx.currentTime
 for(const [param,value] of [[bus.delay.delayTime,delay/1000],[bus.echo.gain,echo/100],[bus.room.gain,room/100]]){
  param.setTargetAtTime(value,now,.012)
 }
}
for(const input of effectInputs)input.oninput=()=>{
 document.getElementById('preset').selectedIndex=4
 applyMix()
}
{
 document.getElementById('preset').selectedIndex=0
 effectInputs[1].value=effectInputs[2].value=0
}
document.getElementById('preset').onchange=e=>{
 const values=[[172,0,0],[172,58,12],[13,86,24],[85,24,90]][e.target.selectedIndex]
 if(values)effectInputs.forEach((el,i)=>el.value=values[i])
 applyMix()
}
applyMix()
function voiceBus(ctx){
 if(bus)return bus.input
 const input=ctx.createGain(),delay=ctx.createDelay(),echo=ctx.createGain(),room=ctx.createGain()
 const limiter=ctx.createDynamicsCompressor(),hall=ctx.createConvolver()
 limiter.threshold.value=-8
 limiter.ratio.value=12
 const impulse=ctx.createBuffer(2,ctx.sampleRate*2,ctx.sampleRate)
 for(let channel=0;channel<2;channel++){
  const data=impulse.getChannelData(channel)
  for(let i=0;i<data.length;i++)data[i]=(2*Math.random()-1)*Math.pow(1-i/data.length,4)
 }
 hall.buffer=impulse
 echo.gain.value=room.gain.value=0
 input.connect(limiter).connect(ctx.destination)
 input.connect(delay).connect(echo).connect(limiter)
 input.connect(hall).connect(room).connect(limiter)
 bus={ctx,input,delay,echo,room}
 applyMix()
 return input
}
async function askGroq(text){
 cancelStream()
 media?.pause()
 const request=streamRequest=new AbortController()
 const state=$('#answerState')
 state.textContent='Groq antwortet …'
 try{
  const result=await fetch('/antwort',{method:'POST',signal:request.signal,
   headers:{'Content-Type':'application/json'},body:JSON.stringify(text)})
  if(!result.ok)throw Error(result.status===503?'Groq fehlt · GROQ_API_KEY und GROQ_MODEL am Studio setzen.':'Groq nicht erreichbar.')
  const answer=await result.json()
  request.signal.throwIfAborted()
  if(!answer)throw Error('Leere Antwort')
  state.textContent=answer
  deliver(answer,answer,performance.now())
 }catch(e){
  if(!request.signal.aborted)state.textContent=e.message
 }finally{
  if(streamRequest===request)streamRequest=null
 }
}
