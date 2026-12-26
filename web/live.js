'use strict'

// Regie auf der Medienuhr. In neuen Streams gehört der Text zum Abschnitt.
// Alte Projektproben rekonstruieren dieselbe Teilung aus der Sprechform.
const actingProfiles={
 doubt:{name:'Misstrauisch',left:2.9,right:-1.6,lid:.24,tilt:-.021,nod:.006,focus:.95,curl:.16,lift:-.6},
 mock:{name:'Spöttisch',left:3.5,right:.3,lid:.13,tilt:.025,nod:-.006,focus:.65,curl:.88,lift:8.5},
 curious:{name:'Interessiert',left:2.1,right:1.55,lid:0,tilt:-.032,nod:-.009,focus:.76,curl:0,lift:1.4},
 tired:{name:'Genervt',left:-1.1,right:-.7,lid:.30,tilt:.012,nod:.013,focus:.44,curl:0,lift:-2.3},
 threat:{name:'Bedrohlich',left:-2.3,right:-2,lid:.21,tilt:0,nod:.016,focus:1,curl:.32,lift:-1.5}
}
function interpretLine(line){
 const text=line.toLowerCase()
 const rules=[
  ['threat',/\b(?:vorsicht|drohe|achtung|stopp|warnung|wage|verschwinde|bereuen|letzte chance|pass auf|bleib stehen|warne dich|zu spät)\b/u],
  ['tired',/\b(?:genug|genervt|nervt|schon wieder|endlich|reicht|immer dasselbe|lass mich|ruhe jetzt)\b/u],
  ['mock',/\b(?:na klar|na toll|ach was|wie genial|genial|bravo|wie lustig|ganz bestimmt|scherzkeks)\b/u],
  ['doubt',/\b(?:wirklich|ernsthaft|sicher|verdächtig|misstrau\w*|seltsam|glaubst|zweifel\w*|traue|komisch)\b/u],
  ['curious',/\b(?:interessant|erzähl|neugierig|zeig|warum|wieso|weshalb|wie genau|hör mal|spannend)\b/u]
 ]
 for(const [mode,pattern] of rules){
  const found=pattern.exec(text)
  if(found)return {mode,offset:found.index}
 }
 return {mode:text.includes('?')?'curious':null,offset:0}
}
const actingCache=new WeakMap()
function actingCues(take){
 const sections=take.sections||[take]
 const saved=actingCache.get(take)
 if(saved&&saved.refs.length===sections.length&&sections.every((s,i)=>s.marks===saved.refs[i]))return saved.cues
 const spoken=take.form?.spoken||take.text||''
 const parts=take.sections?speechParts(spoken,['klar','hoch'].includes(take.style)?130:75):[spoken]
 const cues=[]
 for(const [i,s] of sections.entries()){
  const part=s.part??parts[i]
  if(!part||!s.marks?.length)continue
  const times=s.marks.filter(m=>m[1]==='|').map(m=>m[0])
  const words=[...part.matchAll(/[\p{L}\p{N}]+/gu)]
  const at=index=>(s.start||0)+(times[Math.floor(index*times.length/words.length)]??0)
  for(const sentence of part.matchAll(/[^.!?…]+[.!?…]*/gu)){
   const line=sentence[0]
   const {mode,offset}=interpretLine(line)
   const index=words.findIndex(w=>w.index>=sentence.index+offset)
   if(index<0||words[index].index>=sentence.index+line.length)continue
   const word=words[index][0]
   cues.push({mode,word,at:at(index),peak:at(index)+.19})
  }
 }
 actingCache.set(take,{refs:sections.map(s=>s.marks),cues})
 return cues
}
function act(face,t,eyeTime,take,choice,eyes){
 if(choice==='off'||!take.text)return
 const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
 const end=take.media.completed===false?Infinity:take.media.duration
 const fade=ease(t/.32)*ease((end-t)/.41)
 const forced=choice!=='auto'
 const weights={}
 let strongest=0,label='',slowBlink=0,lastBlink=-Infinity
 if(forced)weights[choice]=.65
 for(const cue of actingCues(take)){
  const id=forced?choice:cue.mode
  if(!id)continue
  const tiredBlink=id==='tired'&&cue.peak-lastBlink>=3.2
  if(tiredBlink)lastBlink=cue.peak
  const dt=t-cue.peak
  if(dt<-.52||dt>1.55)continue
  const weight=ease((dt+.52)/.52)*ease((1.55-dt)/1.08)
  weights[id]=Math.max(weights[id]||0,weight)
  if(weight>strongest){
   strongest=weight
   label=actingProfiles[id].name+' · „'+cue.word+'“'
  }
  // Ein langsamer Lidschlag am Akzent. Die normalen Lidschläge
  // bleiben vollständig. Keine zusätzlichen Schläge bei Rate null.
  if(tiredBlink&&eyes.rate&&cue.peak+.51<end){
   slowBlink=Math.max(slowBlink,sampleBlink((eyeTime-cue.peak)*1000,{close:110,hold:108,open:225}))
  }
 }
 const total=Math.max(1,Object.values(weights).reduce((a,b)=>a+b,0))
 const mix=key=>Object.entries(weights).reduce((sum,[id,w])=>sum+actingProfiles[id][key]*w,0)*fade/total
 const focus=mix('focus')
 face.lookX*=1-focus
 face.yaw*=1-.88*focus
 face.roll=face.roll*(1-focus)+mix('tilt')
 face.pitch=face.pitch*(1-focus)+mix('nod')
 face.brow*=1-focus
 face.brows=[mix('left'),mix('right')]
 const blink=Math.max(face.blink,slowBlink)
 face.blink=blink+(1-blink)*mix('lid')
 face.curl=mix('curl')
 face.lift=mix('lift')
 return fade*strongest>.12?label:forced?actingProfiles[choice].name:'Ruhig'
}


// Nur die installierten deutschen Stimmen anbieten. Ohne explizite Stimme
// könnte der Browser auf einen entfernten Standarddienst ausweichen.
function localVoices(){
 return (window.speechSynthesis?.getVoices()||[]).filter(v=>v.localService&&/^de(?:[-_]|$)/i.test(v.lang))
}

// Immer nach der Zahlenaussprache teilen. Nur ein überlanges Einzelwort
// braucht eine harte Grenze. Satzzeichen bleiben beim vorigen Abschnitt.
// Unter min Zeichen bleibt ein Satzende offen: Qwen spricht Kurzsätze als
// Einzelanfrage gedehnt und mit eigener Stille davor und danach.
function speechParts(text,limit,min=0){
 const parts=[]
 let part=''
 function flush(){
  if(/[\p{L}\p{N}]/u.test(part))parts.push(part)
  part=''
 }
 for(let word of text.split(/\s+/u)){
  if(!word)continue
  if(part&&part.length+1+word.length>limit)flush()
  while(word.length>limit){
   const end=/[\uD800-\uDBFF]/.test(word[limit-1])?limit-1:limit
   part=word.slice(0,end)
   flush()
   word=word.slice(end)
  }
  part+=(part?' ':'')+word
  if(part.length>=min&&/[.!?…][“”"»)]*$/u.test(word)||part.length>=limit/2&&/[,;:]$/.test(word))flush()
 }
 flush()
 return parts
}

// Die Zeitachse ist für die Navigation fest. Während der Wiedergabe verankert
// jedes gemeldete Wort die Uhr neu. charIndex zählt UTF-16-Codeeinheiten.
function liveTrack(text,voice){
 const marks=[],segments=[]
 let t=0,last=0
 for(const m of text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)){
  const gap=text.slice(last,m.index)
  if(segments.length)t+=/[.!?…]/.test(gap)?.55:/[,;:–—\n]/.test(gap)?.28:.065
  const segment={start:t,index:m.index}
  segments.push(segment)
  marks.push([t,'|'])
  for(const char of m[0]){
   const c=char.toLowerCase()
   const dt=/[aeiouäöüy]/.test(c)?.092:/\p{N}/u.test(c)?.23:.055
   marks.push([t+dt/2,c])
   t+=dt
  }
  segment.end=t
  last=m.index+m[0].length
 }
 if(!segments.length)throw Error('Bitte Wörter oder Zahlen eingeben. Satzzeichen allein haben keinen Sprechlaut.')
 const duration=t+.22
 const media=livePlayer(text,voice,segments,duration)
 return {text,voice,media,marks,cues:[[duration,'X']]}
}

// Web Speech liefert keinen Audio-Puffer. Für Sprünge und Tempowechsel
// kann die Stimme deshalb nur am Wortanfang neu einsetzen.
function livePlayer(text,voice,segments,duration){
 const synth=window.speechSynthesis
 let utterance,origin,position=0,rate=1,limit=duration
 const player={
  duration,loop:false,
  get paused(){return !utterance},
  get ended(){return !utterance&&position>=duration},
  get currentTime(){
   if(origin==null)return position
   const t=position+Math.max(0,performance.now()-origin)*rate/1000
   // Bei unvollständigen Wortmeldungen nach einer kurzen Wartezeit
   // weiterlaufen, sonst hält ein einzelnes ausgelassenes Wort alles an.
   return Math.min(duration,t,Math.max(limit,t-.65))
  },
  set currentTime(t){this.pause();position=t},
  get playbackRate(){return rate},
  set playbackRate(v){
   if(rate===v)return
   const resume=!this.paused
   this.pause()
   rate=v
   if(resume)this.play()
  },
  pause(){
   if(!utterance)return
   position=this.currentTime
   // Späte Ereignisse einer abgebrochenen Äußerung dürfen den nächsten
   // Satz weder anhalten noch seine Markierungen verschieben.
   utterance=origin=null
   synth.cancel()
   this.onpause?.()
  },
  async play(){
   if(utterance)return
   if(this.ended)position=0
   const first=segments.findLast(s=>s.start<=position)
   const start=segments.indexOf(first)
   let end=start+1
   while(end<segments.length&&segments[end].index-first.index<200){
    if(/[.!?…]\s+$/u.test(text.slice(segments[end-1].index,segments[end].index)))break
    end++
   }
   const nextPart=segments[end]
   const u=new SpeechSynthesisUtterance(text.slice(first.index,nextPart?.index))
   u.lang=voice.lang
   u.voice=voice
   u.rate=rate
   position=first.start
   limit=duration
   utterance=u
   u.onstart=()=>{
    if(utterance!==u)return
    // Chrome meldet start bereits vor dem ersten gesprochenen Wort.
    // Gibt es gar keine Wortmeldungen, läuft die Schätzung selbständig.
    origin=performance.now()+100
    this.onplay?.()
   }
   u.onboundary=e=>{
    if(utterance!==u||e.name!=='word')return
    const i=segments.findIndex(s=>s.index===first.index+e.charIndex)
    if(i<0)return
    position=segments[i].start
    origin=performance.now()
    // Die nächste Markierung erst mit dem nächsten Wort freigeben.
    const next=segments[i+1]
    limit=next?Math.min(next.start-.01,segments[i].end+.18):duration
   }
   u.onend=()=>{
    if(utterance!==u)return
    utterance=origin=null
    if(nextPart){position=nextPart.start;return this.play()}
    position=duration
    if(this.loop)return this.play()
    this.onpause?.()
    this.onended?.()
   }
   u.onerror=e=>{
    if(utterance!==u)return
    utterance=origin=null
    this.onpause?.()
    notice(e.error==='not-allowed'?'Zum Sprechen auf Play klicken.':'Lokale Stimme nicht verfügbar. Bitte andere Stimme wählen.',true)
   }
   try{synth.speak(u)}
   catch(error){utterance=null;throw error}
  }
 }
 return player
}
