'use strict'

// Regie auf der Medienuhr. In neuen Streams gehört der Text zum Abschnitt.
// Alte Projektproben rekonstruieren dieselbe Teilung aus der Sprechform.
const actingProfiles={
 reluctant:{name:'Widerwillig',left:2.1,right:-.7,lid:.17,tilt:.025,nod:.023,focus:.75,curl:0,lift:-2},
 doubt:{name:'Misstrauisch',left:2.9,right:-1.6,lid:.24,tilt:-.021,nod:.006,focus:.95,curl:.16,lift:-.6},
 mock:{name:'Spöttisch',left:3.5,right:.3,lid:.13,tilt:.025,nod:-.006,focus:.65,curl:.88,lift:8.5},
 curious:{name:'Interessiert',left:2.1,right:1.55,lid:0,tilt:-.032,nod:-.009,focus:.76,curl:0,lift:1.4},
 tired:{name:'Genervt',left:-1.1,right:-.7,lid:.30,tilt:.012,nod:.013,focus:.44,curl:0,lift:-2.3},
 threat:{name:'Bedrohlich',left:-2.3,right:-2,lid:.21,tilt:0,nod:.016,focus:1,curl:.32,lift:-1.5},
 joy:{name:'Fröhlich',left:1.55,right:2,lid:.14,tilt:.012,nod:-.006,focus:.68,curl:.24,lift:6},
 shock:{name:'Überrascht',left:3.3,right:3.1,lid:0,tilt:-.007,nod:-.013,focus:1,curl:0,lift:.8},
 sad:{name:'Traurig',left:.8,right:.6,lid:.21,tilt:.009,nod:.017,focus:.46,curl:0,lift:-4},
 angry:{name:'Wütend',left:-2.2,right:-2.45,lid:.12,tilt:-.006,nod:.01,focus:1,curl:.25,lift:-2},
 fear:{name:'Ängstlich',left:2.6,right:1.9,lid:0,tilt:.014,nod:-.008,focus:.88,curl:0,lift:-2}
}
// Zusatzbewegungen in Porträtpixeln. Die inneren Brauen ziehen bei
// Sorge hoch und bei Wut nach unten. Enge Lider links und rechts getrennt.
const accents={
 reluctant:{inner:4,outer:-3,squeezeL:.08,squeezeR:.21,glance:.27,crease:.25},
 doubt:{inner:-3,outer:2,squeezeL:.04,squeezeR:.21,crease:.34},
 mock:{inner:-2,outer:3.6,squeezeR:.22},
 curious:{inner:2,outer:1,open:3.2},
 tired:{inner:1,outer:-3,squeezeL:.18,squeezeR:.13,glance:.17},
 threat:{inner:-5,outer:3,squeezeL:.19,squeezeR:.19,crease:.55,glance:-.27},
 joy:{inner:-1,outer:2.8,squeezeL:.11,squeezeR:.13,cheek:4},
 shock:{inner:2.8,outer:2,open:6},
 sad:{inner:12,outer:-8,crease:.42,glance:.55},
 angry:{inner:-10,outer:7,crease:.8,open:2.5,cheek:2},
 fear:{inner:10,outer:-5,crease:.65,open:3.5,glance:-.18,side:.46}
}
// In Porträtpixeln zusätzlich zur Grundmimik. Mundwinkel unabhängig
// heben, seitlich spannen, Lippenrot stauchen und Wangen hochziehen.
const mouthAccents={
 //             links rechts Breite Druck Wange
 reluctant:      [-12,  4, -5,  3,  0],
 doubt:          [  7,-10, -3,  2,  2],
 mock:           [ 12, -6,  7,  1,  5],
 curious:        [  6,  6, -6, -2,  3],
 tired:          [ -5,-11,  4,  3, -2],
 threat:         [-10, -8, -4,  3,  4],
 joy:            [ 13, 16, 11,  0, 10],
 shock:          [ -5, -5,-13, -4,  0],
 sad:            [-12,-15, -3, -1, -4],
 angry:          [ -8,-10, 10,  4,  7],
 fear:           [ -9, -6, 13, -2,  1]
}
const directions=new Map([['ruhig',null],['neutral',null],['freude','joy'],['angst','fear'],['wut','angry'],
 ...Object.entries(actingProfiles).map(([id,p])=>[p.name.toLowerCase(),id])])
// Deutsche Satzsignale. Mehrwortsignale vor Fragezeichen, kein Jubel bei „nicht froh“.
const signals=[
 ['threat',/vorsicht|drohe|achtung|stopp|warnung|wage|verschwinde|bereuen|letzte chance|pass auf|bleib stehen|warne dich|zu spät/],
 ['fear',/angst|ängstlich|fürchte|unheimlich|gruselig|panik|erschrocken|hilfe|zittern/],
 ['angry',/wütend|wut|sauer|zornig|hasse|verdammt|frechheit|unerhört|sch(luss jetzt|weig)|halt den mund/],
 ['tired',/genug|genervt|nervt|schon wieder|endlich ruhe|reicht|immer dasselbe|lass mich|ruhe jetzt|müde/],
 ['mock',/na klar|na toll|ach was|wie genial|genialer plan|bravo|wie lustig|ganz bestimmt|scherzkeks|haha/],
 ['sad',/traurig|schade|tut mir leid|weine|vermiss\p{L}*|verloren|enttäuscht|einsam|unglücklich|leider|schrecklich/],
 ['shock',/was zum|wie bitte|oh wow|wow|überrascht|unglaublich|unfassbar|meine güte|das gibt[’']?s doch nicht/],
 ['joy',/freu(?:e|en|t|de|dig|st)?|fröhlich|froh|glücklich|wunderbar|fantastisch|geschafft|herrlich|hurra|juhu|danke|großartig|genial|toll|super|liebe|lachen|schön/],
 ['doubt',/wirklich|ernsthaft|sicher|verdächtig|misstrau\p{L}*|seltsam|glaubst|zweifel\p{L}*|traue|komisch/],
 ['curious',/interessant|erzähl\p{L}*|neugierig|zeig|warum|wieso|weshalb|wie genau|hör mal|spannend/]
].map(([mode,re])=>[mode,new RegExp('(?<![\\p{L}\\p{N}])(?:'+re.source+')(?![\\p{L}\\p{N}])','gu')])
// Kurze Antworten nur als ganze Wendung erkennen. „Na gut“ darf
// z.B. nicht auf „Na, guten Morgen“ oder „Das war gut“ anspringen.
const replies=[
 ['reluctant',/^(?:(?:na|ja|also),? gut|na (?:schön|dann|ja)|gut dann|meinetwegen|wenn es sein muss|von mir aus|naja|tja|mach doch|wie du meinst|was soll[’']?s)$/u],
 ['doubt',/^(?:ach ja|aha|soso|so so|echt|im ernst|dein ernst|wie jetzt|hä|hm+|na und)$/u],
 ['mock',/^(?:ach nee|ach ne|na sicher|ist klar|ja ja|jaja|na sowas|na toll|na klar)$/u],
 ['curious',/^(?:und dann|na los|und|erzähl mal|ach so)$/u],
 ['tired',/^(?:oh mann|ach mann|och(?: nö)?|puh|uff|oh je|nicht schon wieder|mein gott|mir egal)$/u],
 ['threat',/^(?:wag es nicht|wehe|keinen schritt weiter|halt|pass bloß auf)$/u],
 ['angry',/^(?:jetzt reicht[’']?s|es reicht|schluss|mist|verdammt noch mal|hör auf)$/u],
 ['sad',/^(?:ach schade|oh nein|wie schade|zu schade|leider nicht)$/u],
 ['fear',/^(?:oh gott|bloß nicht|hilfe|au weia)$/u],
 ['shock',/^(?:oh|oha|hoppla|was|bitte was|wie bitte|echt jetzt|krass|wahnsinn)$/u],
 ['joy',/^(?:na endlich|na also|klasse|prima|jawohl|jawoll|yes|perfekt|wunderbar|juhu)$/u]
]
function replyMode(line){
 const s=line.toLowerCase().trim().replace(/^[„"»“]+|[.,;:!?…“”"«»–—]+$/gu,'').replace(/\s+/gu,' ').trim()
 if(/^(?:na gut|na schön|ach so|ja|bitte|sicher)$/u.test(s)&&line.includes('?'))return 'doubt'
 if(line.includes('!')&&/^(ja|nein)$/u.test(s))return s==='ja'?'joy':'angry'
 return replies.find(([,re])=>re.test(s))?.[0]
}
function interpretLine(line){
 const text=line.toLowerCase()
 const reply=replyMode(line)
 if(reply)return {mode:reply,offset:0}
 for(const [mode,pattern] of signals){
  for(const found of text.matchAll(pattern)){
   if(/(?:nicht|kein(?:e|en)?|nie|ohne)(?: mehr| so| besonders)?\s+$/u.test(text.slice(0,found.index)))continue
   return {mode,offset:found.index}
  }
 }
 const mode=/\?!|!\?/.test(text)?'shock':text.includes('?')?'curious':
  /[😡🤬]/u.test(text)?'angry':/[😢😭💔]/u.test(text)?'sad':/[😂😊🥳❤️]/u.test(text)?'joy':null
 return {mode,offset:0}
}
const wordPattern=/[\p{L}\p{N}]+/gu
function directionScript(raw){
 const lines=[]
 // Gleiche Länge für die Offsets im Editor. Unbekannte Klammern bleiben Text.
 const masked=raw.replace(/\b(?:z\.\s*b|d\.\s*h|u\.\s*a|bzw|dr|prof)\.|\.(?=\d)/giu,s=>s.replaceAll('.','·'))
  // Einleitende Reaktion getrennt vom Folgesatz spielen. Die echte
  // Interpunktion bleibt in raw für die Stimme und im Texteditor erhalten.
  .replace(/(^|[.!?…\n])([^,;:!?.…\n–—]+)([,;:–—])(?=\s+\S)/gu,
   (all,sep,intro)=>replyMode(intro.replace(/^\s*\[[^\]]+\]\s*/u,''))?all.slice(0,-1)+'…':all)
  .replace(/(^|[.!?…\n])(\s*(?:\[[^\]\n]+\]\s*)?(?:na|also|ja)\s+gut)[ \t](?=\s*(?:\[[^\]\n]+\]\s*)?(?:dann|ich|wir|du|aber|also)\b)/giu,'$1$2…')
 let text='',last=0
 for(const m of masked.matchAll(/[^\r\n.!?…]+(?:[.!?…]+[“”"»)]*)?/gu)){
  const start=m.index+m[0].search(/\S|$/)
  const end=m.index+m[0].length
  const segment=raw.slice(start,end)
  const tag=/^\[([^\]\n]+)\][ \t]*/u.exec(segment)
  const key=tag?.[1].trim().toLowerCase()
  const explicit=directions.has(key)
  const body=start+(explicit?tag[0].length:0)
  if(explicit){
   text+=raw.slice(last,start)
   last=body
  }
  const line=raw.slice(body,end)
  if(!/[\p{L}\p{N}]/u.test(line))continue
  const auto=interpretLine(line)
  const phrase=replyMode(line)?line.trim().replace(/[,;:–—]$/u,'').trim():null
  lines.push({start,body,line,phrase,explicit,mode:explicit?directions.get(key):auto.mode,
   offset:explicit&&directions.get(key)!==auto.mode?0:auto.offset,auto:auto.mode})
 }
 return {lines,text:(text+raw.slice(last)).trim()}
}
// Die Sprechform kann Zahlen expandieren und Qwen mehrere Sätze bündeln.
// Auf Wörter der gesamten Aufnahme abbilden, erst dann auf Abschnittszeiten.
function directedWords(take,spoken){
 const {lines}=directionScript(take.directionDraft??take.originalText??take.text??spoken)
 const spokenLines=directionScript(spoken).lines
 if(spokenLines.length===lines.length){
  let base=0
  return lines.map(({line,mode,offset,phrase},i)=>{
   const words=spokenLines[i].line.toLowerCase().match(wordPattern)
   const anchor=line.slice(offset).toLowerCase().match(wordPattern)?.[0]
   const index=base+Math.max(0,words.indexOf(anchor))
   base+=words.length
   return {mode,index,count:words.length,phrase}
  })
 }
 const tokens=spoken.toLowerCase().match(wordPattern)||[]
 let cursor=0
 return lines.map(({line,mode,offset,phrase:label})=>{
  const phrase=(germanSpeech(line,Infinity)?.spoken||line).toLowerCase().match(wordPattern)||[]
  const anchor=line.slice(offset).toLowerCase().match(wordPattern)?.[0]
  const index=Math.max(0,phrase.indexOf(anchor))
  const begin=cursor
  let target=begin+index
  for(const [i,word] of phrase.entries()){
   const next=tokens.slice(cursor,cursor+10).indexOf(word)
   if(next<0)continue
   cursor+=next
   if(i===index)target=cursor
   cursor++
  }
  if(cursor===begin)cursor+=phrase.length
  return {mode,index:Math.min(target,cursor-1),count:phrase.length,phrase:label}
 })
}
const actingCache=new WeakMap()
function actingCues(take){
 const sections=take.sections||[take]
 const saved=actingCache.get(take)
 if(saved&&saved.refs.length===sections.length&&sections.every((s,i)=>s.marks===saved.refs[i]))return saved.cues
 const spoken=take.form?.spoken||take.text||''
 const parts=take.sections?speechParts(spoken,['klar','hoch'].includes(take.style)?130:75):[spoken]
 const cues=[],targets=saved?.targets??directedWords(take,spoken)
 let base=0,n=0
 for(const [i,s] of sections.entries()){
  const part=s.part??parts[i]
  if(!part)continue
  const times=s.marks?.filter(m=>m[1]==='|').map(m=>m[0])||[]
  const words=part.match(wordPattern)||[]
  while(n<targets.length&&targets[n].index<base+words.length){
   const {mode,index,count,phrase}=targets[n++]
   if(!times.length||index<base)continue
   const start=k=>(s.start||0)+times[Math.floor((k-base)*times.length/words.length)]
   const at=start(index)
   const pair=mode==='reluctant'&&phrase&&count===2&&index+1<base+words.length
   const peak=pair?start(index+1)+.12:at+.19
   cues.push({mode,word:phrase||words[index-base],at,peak,short:count<=3})
  }
  base+=words.length
 }
 actingCache.set(take,{refs:sections.map(s=>s.marks),cues,targets})
 return cues
}
function act(face,t,eyeTime,take,choice,eyes,extra=0){
 if(choice==='off'||!take.text)return
 const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
 const end=take.media.completed===false?Infinity:take.media.duration
 const forced=choice!=='auto'
 // Eine fest gewählte Haltung gilt auch am stehenden Bild bei 0:00.
 // Kurze Antworten müssen vor dem ersten Vokal schon erkennbar sein.
 const cues=actingCues(take)
 const onset=cues[0]?.short&&cues[0].mode ? .14 : .32
 const fade=forced?1:ease(t/onset)*ease((end-t)/Math.min(.41,end*.28||.41))
 const weights={}
 let strongest=0,label='',slowBlink=0,lastBlink=-Infinity,hesitation=0
 if(forced)weights[choice]=.9
 for(const [index,cue] of cues.entries()){
  const id=forced?choice:cue.mode
  if(!id)continue
  const tiredBlink=id==='tired'&&cue.peak-lastBlink>=3.2
  if(tiredBlink)lastBlink=cue.peak
  const dt=t-cue.peak
  const rise=id==='reluctant'?Math.max(.52,cue.peak-cue.at+.27):.52
  if(dt< -rise||dt>1.55)continue
  // Bei schnellen Antworten den alten Akzent bis zum nächsten lösen.
  // Sonst zieht z.B. Misstrauen das obere Lid noch beim Staunen herunter.
  const next=cues[index+1]
  const release=!forced&&next&&next.mode!==id?ease((next.peak-t)/.52):1
  const weight=ease((dt+rise)/(id==='reluctant' ? .4 : rise))*ease((1.55-dt)/1.08)*release
  if(id==='reluctant')hesitation=Math.max(hesitation,weight*ease(-dt/.29))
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
 if(extra&&Object.keys(weights).length&&fade){
  const accent=key=>Object.entries(weights).reduce((sum,[id,w])=>sum+(accents[id][key]||0)*w,0)*fade*extra/total
  face.accent={strength:clamp(extra*fade*Math.max(...Object.values(weights))),inner:accent('inner'),outer:accent('outer'),crease:accent('crease'),
   open:accent('open'),cheek:accent('cheek'),left:accent('squeezeL'),right:accent('squeezeR')}
  face.lookX+=accent('side')
  face.lookY+=accent('glance')
  face.brows=face.brows.map(b=>b*(1+.78*extra))
  const gain=fade*(extra<=1?extra:1+.55*(extra-1))/total
  face.gasp=((weights.shock||0)*.62+(weights.fear||0)*.19)*gain
  face.mouthAct=Array.from({length:5},(_,i)=>Object.entries(weights).reduce(
    (sum,[id,w])=>sum+mouthAccents[id][i]*w,0)*gain)
  // Erst die Antwort abwägen, dann den Blick senken und nachgeben.
  if(hesitation){
   const h=hesitation*gain
   face.lookX+=.44*h
   face.lookY-=.38*h
   face.pitch-=.033*h
   face.brows[0]+=2.6*h
   face.mouthAct[0]+=16*h
   face.mouthAct[1]-=11*h
  }
 }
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
