'use strict'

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
