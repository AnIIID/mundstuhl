'use strict'
// A bis F tauschen nur die Bewegung. Aufnahme und Medienuhr bleiben identisch.
const examples={rundung:'Sie und Schuh',kontakt:'Lippenschluss',frage:'Frage und Pause',
 karte:'Die Karte',umlaut:'Ü, Ö und F',zahlen:'Termin und Preis',einheiten:'Messwerte',
 kuerzel:'Abkürzungen',alltag:'Freier Satz'}
const schTrials={'sch-klar':'SCH · Piper bisher','sch-betont':'SCH · Piper betont',
 'sch-eric':'SCH · Qwen Eric','sch-ryan':'SCH · Qwen Ryan','sch-einzeln':'SCH · Einzellaut'}
let probeSequence=0,trialDatabase
function trialStore(mode){
 trialDatabase??=new Promise((resolve,reject)=>{
  const request=indexedDB.open('mundstuhl.sprechproben',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('takes')
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
 })
 return trialDatabase.then(db=>db.transaction('takes',mode).objectStore('takes'))
}
const readTrial=request=>new Promise((resolve,reject)=>{
 request.onsuccess=()=>resolve(request.result)
 request.onerror=()=>reject(request.error)
})
// Wortauswahl benutzt genau die Marken der wiedergegebenen Aufnahme.
function showSpoken(take){
 const box=$('#spoken')
 box.replaceChildren()
 const sections=take.sections
 if(!sections?.every(s=>s.part)){
  box.textContent=take.form?.spoken??take.text
  return
 }
 for(const s of sections){
  if(box.childNodes.length)box.append(' ')
  const tokens=sectionWords(s)
  if(!tokens){box.append(s.part);continue}
  const starts=s.marks.filter(m=>m[1]==='|')
  let pos=0
  for(const [j,token] of tokens.entries()){
   const index=s.part.indexOf(token,pos)
   const stamp=s.start+starts[j][0]
   const b=document.createElement('button')
   b.type='button'
   b.textContent=token
   b.title=clock(stamp)+' · mit kurzem Vorlauf abspielen'
   b.onclick=()=>{
    if(media!==take.media)return
    jump(Math.max(0,stamp-.5))
    play.click()
   }
   box.append(s.part.slice(pos,index),b)
   pos=index+token.length
  }
  box.append(s.part.slice(pos))
 }
}
function offerFit(take){
 $('#fitTrial').hidden=take.piper||!take.sections?.some(s=>s.timing==='pairs'&&s.part)
}
function prepareTrial(){
 $('#fitTrial').hidden=true
 probeSequence++
 $('#archiveHint').textContent='Neue Aufnahme läuft …'
 $('#spoken').textContent=''
 $('#heard').hidden=true
}
async function saveTrial(take){
 const seq=probeSequence
 const spoken=take.form?.spoken??take.text
 const {text,style}=take
 showSpoken(take)
 const voice=take.voice.name
 const aligned=!take.piper?' · '+timingLabel(take.sections):''
 const label=voice+aligned+' · '+new Date().toLocaleString('de-DE')+' · '+text.slice(0,40)
 const samples=await take.media.samples16k()
 const sections=take.sections.map(({part,marks,start,duration,timing})=>({part,marks,start,duration,timing}))
 const store=await trialStore('readwrite')
 const key=Date.now()+'-'+crypto.randomUUID()+' '+label
 const complete=new Promise((resolve,reject)=>{
  store.transaction.oncomplete=resolve
  store.transaction.onabort=()=>reject(store.transaction.error)
 })
 store.add({samples,sections,text,originalText:take.originalText,scene:take.scene,style,spoken,voice,piper:take.piper},key)
 await complete
 const option=new Option(label,key)
 $('#ownTrials').prepend(option)
 if(seq!==probeSequence)return
 $('#voiceStyle option[value=neu]').disabled=false
 option.selected=true
 offerFit(take)
 $('#archiveHint').textContent=take.form?.fallback?'Einfache Sprechform · im Browser gespeichert.':voice+aligned+' · in diesem Browser gespeichert'
}
function probeFrame(section,t,p){
 const {phones}=articulation.track(section.marks)
 const nearest=phones.reduce((a,b)=>Math.abs(a.at-t)<Math.abs(b.at-t)?a:b,{at:Infinity})
 const sound=Math.abs(nearest.at-t)<.12?nearest.ipa||nearest.code:'–'
 $('#phoneme').value=sound+'   ·   Spalt '+p.gap.toFixed(1)+
  (p.pressure!=null?'   ·   Druck '+Math.round(p.pressure*100)+' %':'   ·   rund '+Math.round(p.round*100)+' %')
}
function setupProbes(){
 document.body.classList.add('probes')
 $('#speechLab').hidden=false
 const label=document.createElement('label')
 label.htmlFor='voice'
 label.textContent='Neu sprechen mit'
 $('#speaker').prepend(label)
 const sample=new URLSearchParams(location.search).get('stelle')
 if(sample&&sample!=='charakter')$('#zoom').click()
 const example=$('#example'),style=$('#voiceStyle'),hint=$('#archiveHint')
 // Eingabe, Stimme und Aktion auch auf kleinen Bildschirmen zusammenhalten.
 $('#liveSyncHint').after(style.closest('.probeRow'),$('#writing'),words,$('#directionPanel'),$('#sendRow'),$('#speechLab'))
 const group=document.createElement('optgroup')
 group.label='Projektaufnahmen'
 for(const [key,title] of Object.entries(examples))group.append(new Option(title,key))
 for(const [key,title] of Object.entries(schTrials))group.append(new Option(title,key))
 const own=document.createElement('optgroup')
 own.label='Eigene Aufnahmen'
 own.id='ownTrials'
 example.append(group,own)
 trialStore('readonly').then(store=>readTrial(store.getAllKeys())).then(keys=>{
  for(const key of keys.reverse())own.append(new Option(key.slice(key.indexOf(' ')+1),key))
 }).catch(()=>hint.textContent='Eigene Aufnahmen können nicht gespeichert werden.')
 $('#generate span').textContent='Neu sprechen'
 $('#generate').title='Text mit gewählter Aussprache neu aufnehmen'
 const switchArt=mode=>{
  artMode=mode
  pressed($('#classic'),mode==='alt')
  pressed($('#anticipate'),mode==='vorlauf')
  pressed($('#contour'),mode==='kontur')
  pressed($('#contact'),mode==='kontakt')
  pressed($('#elastic'),mode==='gewebe')
  pressed($('#pressure'),mode==='druck')
  updateFaceControls()
 }
 $('#classic').onclick=()=>switchArt('alt')
 $('#anticipate').onclick=()=>switchArt('vorlauf')
 $('#contour').onclick=()=>switchArt('kontur')
 $('#contact').onclick=()=>switchArt('kontakt')
 $('#elastic').onclick=()=>switchArt('gewebe')
 $('#pressure').onclick=()=>switchArt('druck')
 $('#legacyTeeth').onchange=()=>paint()
 function freeze(codes,first=false){
  const times=(active?.sections||[]).flatMap(s=>articulation.track(s.marks).phones
   .filter(ph=>codes==='ʃ'?ph.ipa==='ʃ':codes.includes(ph.code)).map(ph=>s.start+Math.max(0,ph.at)))
  if(!times.length){
   hint.textContent='Kein passender Laut in dieser Aufnahme.'
   return
  }
  jump(first?times[0]:times.find(t=>t>media.currentTime+.001)??times[0])
 }
 function freezeBlink(){
  const eyes=eyeProfiles[avatarIndex],seed=expressionSeed(active.text)
  const quiet=isActor()&&expression.value!=='old'
  const times=[]
  let closed=false
  for(let ms=0;ms<media.duration*1000;ms+=5){
   const b=quiet?quietBlink(ms,eyes,seed):blinkAt(ms,eyes)
   if(b>=.999&&!closed)times.push(ms/1000)
   closed=b>=.999
  }
  if(!times.length){hint.textContent='Kein Lidschluss in dieser Aufnahme.';return}
  jump(times.find(t=>t>media.currentTime+.001)??times[0])
 }
 $('#blinkFrame').onclick=freezeBlink
 function accent(first=false){
  const times=actingCues(active).filter(c=>c.mode||mood.value!=='auto').map(c=>c.peak)
  if(!times.length){$('#archiveHint').textContent='Kein Textsignal. Wähle eine Stimmung.';return}
  jump(first?times[0]:times.find(t=>t>media.currentTime+.001)??times[0])
 }
 $('#accentFrame').onclick=()=>accent()
 function script(text){
  words.value=text
  words.dispatchEvent(new Event('input'))
  if(!ghoulActing())expression.value='alive'
  mood.value='auto'
  updateFaceControls()
  hint.textContent='Mit „Neu sprechen“ die Szene aufnehmen.'
  words.focus({preventScroll:true})
 }
 $('#sceneText').onclick=()=>script('Du willst wirklich da reingehen? Na klar, ein genialer Plan. Erzähl mir mehr. Schon wieder diese Geschichte. Ich warne dich. Bleib stehen!')
 $('#replyText').onclick=()=>script('Na gut. Ach ja? Na toll. Erzähl mal! Och nö. Ich warne dich! Na endlich! Wie bitte? Oh nein. Es reicht! Bloß nicht!')
 for(const button of document.querySelectorAll('#probeJump [data-phones]')){
  button.onclick=()=>freeze(button.dataset.phones)
 }
 function replay(){
  if(!media.paused||media.currentTime>0&&!media.ended)jump(0)
  play.click()
 }
 $('#restart').onclick=replay
 words.addEventListener('input',()=>{
  if(words.value!==(active?.originalText??active?.text)){
   if(active?.directionDraft!=null){
    hint.textContent='Neue Mimik am vorhandenen Ton. „Neu sprechen“ speichert eine eigene Aufnahme.'
    return
   }
   probeSequence++
   $('#voiceStyle option[value=neu]').disabled=false
   hint.textContent='„Neu sprechen“ speichert diesen Text im Browser.'
  }
 })
 const names={original:'Original',neu:'Nur Sprechform',klar:'Deutlich',hoch:'High'}
 let loaded
 async function load(autoplay,first){
  const seq=++probeSequence
  loaded=null
  $('#fitTrial').hidden=true
  cancelStream()
  media.pause()
  const key=example.value
  const comparison=Object.hasOwn(schTrials,key)
  const preset=comparison||Object.hasOwn(examples,key)
  const middle=['zahlen','einheiten','kuerzel'].includes(key)
  style.querySelector('[value=neu]').disabled=preset&&!comparison&&!middle
  if(preset&&!comparison&&!middle&&style.value==='neu')style.value='klar'
  const variant=style.value
  const draft=words.value
  const keepDraft=autoplay&&draft!==(active?.originalText??active?.text)
  const url='/ergebnis/vergleich/ghul-'+key+(comparison||variant==='original'?'':'-'+variant)
  hint.textContent='Aufnahme laden …'
  try{
   audioEngine??=new AudioContext()
   if(autoplay)await audioEngine.resume()
   if(seq!==probeSequence)return
   let trial
   if(preset){
    const [meta,wav]=await Promise.all([fetch(url+'.json'),fetch(url+'.wav')])
    if(!meta.ok||!wav.ok)throw Error('Aufnahme fehlt. Mundstuhl über die Startdatei öffnen.')
    trial=await meta.json()
    // Die Projektproben sind Mono-PCM mit festem 44-Byte-WAV-Kopf.
    const pcm=new Int16Array(await wav.arrayBuffer(),44)
    trial.samples=Float32Array.from(pcm,x=>x/32768)
    trial.style=trial.style||variant
   }else trial=await readTrial((await trialStore('readonly')).get(key))
   if(seq!==probeSequence)return
   const {sections,text,spoken,samples}=trial
   if(!comparison&&trial.piper!==false)style.value=trial.style
   const player=pcmPlayer(audioEngine,samples.length/16000)
   // Der gekürzte Vorlauf ist bereits Bestandteil der gespeicherten Marken.
   player.addBuffer(samples,16000,true)
   player.seal()
   for(const s of sections)s.cues=[[s.duration,'X']]
   const piper=trial.piper??true
   const take=liveTrack(spoken,{name:trial.voice||'Piper · Thorsten'})
   activate({...take,media:player,form:{spoken},text,originalText:trial.originalText,scene:trial.scene,sections,piper,qwen:true,style:trial.style})
   offerFit(active)
   loaded={key,player,variant:style.value}
   if(keepDraft)words.value=draft
   words.dispatchEvent(Object.assign(new Event('input'),{loadedTrial:!keepDraft}))
   $('#stop').hidden=true
   showSpoken(active)
   $('#heard').hidden=!trial.transcripts
   $('#heardSmall').textContent=trial.transcripts?.asr??''
   $('#heardTurbo').textContent=trial.transcripts?.turbo??''
   hint.textContent=(preset?'Projekt':'Browser')+' · '+take.voice.name+(!piper?' · '+timingLabel(sections):comparison?'':' · '+names[trial.style])+' · '+player.duration.toFixed(2).replace('.',',')+' s'
   if(autoplay)play.click()
   else if(first==='accent')accent(true)
   else if(first==='blink')freezeBlink()
   else if(first)freeze(first,true)
  }catch(e){if(seq===probeSequence)hint.textContent=e.message}
 }
 $('#fitTrial').onclick=async e=>{
  const button=e.currentTarget,source=active,seq=probeSequence
  button.disabled=true
  media.pause()
  hint.textContent='Wortzeiten am Ton messen …'
  try{
   const samples=await source.media.samples16k()
   if(active!==source||seq!==probeSequence)return
   const sections=[]
   let improved=0
   for(const s of source.sections){
    if(active!==source||seq!==probeSequence)return
    if(s.timing!=='pairs'||!s.part){sections.push(s);continue}
    hint.textContent='Tonabgleich · Abschnitt '+(sections.length+1)+'/'+source.sections.length
    const clip=samples.subarray(Math.round(s.start*16000),Math.round((s.start+s.duration)*16000))
    try{
     sections.push(await alignSection(s,clip,AbortSignal.timeout(90000)))
     improved++
    }catch(error){
     if(error.status===409||error.name==='TimeoutError')throw error
     sections.push(s)
    }
   }
   if(active!==source||seq!==probeSequence)return
   if(!improved)throw Error('Keine neuen Wortzeiten. Original bleibt erhalten.')
   const take={...source,sections}
   await saveTrial(take)
   if(active===source&&seq===probeSequence){
    const draft=words.value
    await load(false)
    if(seq+1===probeSequence&&draft!==(source.originalText??source.text)){
     words.value=draft
     words.dispatchEvent(new Event('input'))
    }
   }
  }catch(error){
   if(active===source&&seq===probeSequence)hint.textContent=error.message
  }finally{button.disabled=false}
 }
 example.onchange=()=>load(false)
 style.onchange=()=>{
  if(Object.hasOwn(examples,example.value)&&words.value===(active?.originalText??active?.text))load(false)
  else hint.textContent='Mit „Neu sprechen“ eine weitere Fassung erzeugen.'
 }
 // Bei derselben Probe die laufende Atembewegung in den Einsatz mitnehmen.
 $('#listen').onclick=()=>{
  if(loaded?.player===media&&loaded.key===example.value&&active.directionDraft!=null)return replay()
  if(loaded&&loaded.player===media&&loaded.key===example.value&&loaded.variant===style.value&&
     (active.originalText??active.text)===words.value&&idleClock!=null)return replay()
  return load(true)
 }
 $('#stop').addEventListener('click',()=>{probeSequence++;hint.textContent='Gestoppt'})
 setupCharacter()
 const first=new Map([['regie','accent'],['haar','accent'],['mimik','accent'],['blick','blink'],['skelett','A'],['biss','A'],['zahn','F'],['offen','A'],['druck','P']]).get(sample)
 if(sample==='regie')$('#directionBox').open=true
 if(sample==='skelett'&&!layers.rig)$('#skeleton').click()
 if(sample==='sch')example.value='sch-ryan'
 if(sample==='nah'||sample==='charakter')example.value='frage'
 if(first)example.value=first==='accent'?'frage':first==='F'?'umlaut':'kontakt'
 load(false,first).then(()=>{
  setupConversation()
  if(sample==='zeit')script("Du bist also wieder da, Glatthaut. Stehst einfach so vor meiner Tür, als hättest du den ganzen Tag Zeit. Na schön, wenn es unbedingt sein muss, erzähle ich dir eben noch was über die alte Welt, auch wenn mir der Staub schon wieder die Kehle zuklebt. Moment mal, warum schaust du eigentlich die ganze Zeit so nervös auf meine Kiste da hinten in der Ecke?")
  if(sample==='kontext'){
   $('#directionBox').open=true
   script("Du hast die einzige Kopie unserer Arbeit gelöscht. Das hast du ja großartig gemacht!\n\nDu hast das Kind aus dem Fluss gezogen und ihm das Leben gerettet. Das hast du ja großartig gemacht!")
  }
  if(sample==='reaktionen'&&words.value===(active?.originalText??active?.text))$('#replyText').click()
 })
}

// Das Mikrofon hat eine eigene Audiouhr. Der Browser resampelt auf 16 kHz,
// der Worklet liefert auch bei ausgelasteter WebGL-Bühne lückenlose 32 ms.
const micProcessor=String.raw`
class MouthInput extends AudioWorkletProcessor {
 constructor(){
  super()
  this.frames=[]
  this.energy=[]
  this.pos=0
 }
 process(inputs){
  // Mono ist nur ein Wunsch an den Treiber. Bei Stereo kann ausschließlich
  // rechts das Mikrofon liegen. Eine Summe könnte gegenphasigen Ton löschen.
  const channels=inputs[0]
  if(!channels.length)return true
  if(channels.length!==this.frames.length){
   this.frames=channels.map(()=>new Float32Array(512))
   this.energy=channels.map(()=>0)
   this.pos=0
  }
  for(let i=0;i<channels[0].length;i++){
   for(let c=0;c<channels.length;c++){
    const v=channels[c][i]
    this.frames[c][this.pos]=v
    this.energy[c]+=v*v
   }
   if(++this.pos===512){
    const best=this.energy.indexOf(Math.max(...this.energy))
    const pcm=new Int16Array(512)
    for(let j=0;j<512;j++)pcm[j]=Math.round(32767*Math.max(-1,Math.min(1,this.frames[best][j])))
    this.port.postMessage(pcm.buffer,[pcm.buffer])
    this.energy.fill(0)
    this.pos=0
   }
  }
  return true
 }
}
registerProcessor('mouth-input',MouthInput)`

async function routerDialog(model,messages,signal){
 const response=await fetch('/openrouter',{method:'POST',headers:{'Content-Type':'application/json'},
  credentials:'omit',redirect:'error',body:JSON.stringify({model,messages}),signal})
 if(!response.ok){
  if(response.status===429&&response.headers.get('X-Mundstuhl-Limit')==='shared')throw Error('Anbieter ausgelastet')
  const reason={401:'Schlüssel abgelehnt',403:'Zugriff abgelehnt',429:'Anfragelimit erreicht',503:'Schlüssel fehlt'}
  throw Error(reason[response.status]||'OpenRouter nicht verfügbar')
 }
 return response
}

async function localDialog(messages,signal,format,model='qwen3:4b'){
 const body={model,think:false,stream:true,keep_alive:'10m',format,
  options:{num_ctx:4096,num_predict:Math.max(150,65*(format?.maxItems||1)),temperature:avatarIndex===0?.48:.45},messages}
 const response=await fetch('http://127.0.0.1:11434/api/chat',{
  method:'POST',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json'},
  body:JSON.stringify(body),signal:AbortSignal.any([signal,AbortSignal.timeout(45000)])})
 if(!response.ok)throw Error('Lokales Qwen antwortet nicht. Ollama prüfen.')
 return response
}

// Die Replik gehört zum bestätigten Sprecherwechsel. Vorläufige
// Transkripte dürfen weder die Reihenfolge noch die Laune fortschalten.
const rostRetorts=[
 'Ey, unterbrich mich nicht, Glatthaut!',
 'Schon wieder? Ich war bei der guten Stelle!',
 'Lass mich doch mal ausreden!',
 'Ich hab noch drei Zähne. Lass mich die benutzen!',
 'Krieg ich auch mal Sendezeit?',
 'Meine Güte, du redest sogar dem Echo dazwischen!'
]
function rostRetort(input,cut){
 if(!cut||avatarIndex!==0)return ''
 // Kein Spruch bei einem Abbruchwunsch, einem Hilferuf oder einer Entschuldigung.
 if(/\b(?:stopp?|halt|ruhe|still|schluss|aufhören|hör auf|hilfe|notfall|entschuldige|sorry|tut mir leid)\b/iu.test(input))return ''
 return rostRetorts[cut.index%rostRetorts.length]
}
// Eigene kleine Erinnerungen für offene Erzählwünsche. Bei konkreten
// Fragen oder unbekannten Themen bleibt die Antwort beim Sprachmodell.
const rostStories=[
 ['bunker',[
  ['Ich hab mal Urlaub beantragt.','ruhig'],
  ['Der Aufseher sagt, erst wenn meine Ablösung da ist.','genervt'],
  ['Das war vor zweihundert Jahren.','ruhig'],
  ['Wenn du also wegen der Stelle hier bist, du bist eingestellt.','fröhlich']]],
 ['wüste',[
  ['Mitten in der Wüste stand ein Parkautomat.','interessiert'],
  ['Kein Auto, keine Straße, bloß dieser blöde Kasten.','misstrauisch'],
  ['Ich lehn mich fünf Minuten dran.','ruhig'],
  ['Komm ich wieder zu mir, hab ich eine Kralle am Fuß und einen Strafzettel am Ohr.','genervt']]],
 ['bunker',[
  ['Wir hatten eine Ratte im Vorratsraum.','ruhig'],
  ['Der Chef hat ihr eine Falle hingestellt.','interessiert'],
  ['Am nächsten Morgen lag meine Lohnabrechnung drin.','misstrauisch'],
  ['Seitdem verhandle ich direkt mit der Ratte.','spöttisch']]],
 ['wüste',[
  ['Ich hab mal Schatten verkauft.','spöttisch'],
  ['Ein Kronkorken für zehn Minuten unter meinem Sonnenschirm.','ruhig'],
  ['Lief prima, bis der erste Kunde mit meinem Schirm abgehauen ist.','genervt'],
  ['Heute vermiete ich nur noch den Schatten von meinem Kopf.','fröhlich']]],
 ['bunker',[
  ['Dienstags war immer Probealarm.','ruhig'],
  ['Als dann wirklich die Welt unterging, saßen wir alle brav im Schutzraum.','interessiert'],
  ['Nur der Hausmeister stand draußen und hat die Zeit gestoppt.','ruhig'],
  ['Ja, Glatthaut. Ich war der Hausmeister.','widerwillig']]]
]
function rostStory(input,history,previous=[]){
 const words=input.toLowerCase().replace(/\bgeschich(?:t)?\b/g,'geschichte')
  .replace(/\berzählen (?:wir|mir)\b/g,'erzähl mir').match(/\p{L}+/gu)||[]
 // Nur offene Wünsche. Schon ein zusätzlicher Eigenname oder ein
 // verneintes „keine Geschichte“ muss die freie Antwort durchlassen.
 const fillers=new Set('rost bitte kannst könntest du mir doch mal noch so eine ne kleine lustige andere kurze weitere aus über von vom dem der deinem den die'.split(' '))
 const request=words.filter(w=>!fillers.has(w)).join(' ')
 const subject=request.replace(/^erzähle?(?: |$)| erzählen$/u,'')
 if(subject===request||!/^(?:(?:geschichte|anekdote|was|etwas)(?: (?:bunker|vault|wüste|ödland))?)?$/u.test(subject))return
 const topic=subject.split(' ')[1]?.replace('vault','bunker').replace('ödland','wüste')
 return rostStories.find(([where,lines])=>(!topic||where===topic)&&
  !repeatedLine(lines[0][0],previous)&&!history.some(msg=>msg.role==='assistant'&&msg.content.includes(lines[0][0])))?.[1]
}

function heardPart(take,time){
 // Nur bereits gehörte Wörter der abgebrochenen Antwort zum Kontext geben.
 const heard=[]
 for(const s of take.sections||[]){
  if(s.start>=time)break
  if(s.start+s.duration<=time){heard.push(s.part);continue}
  const words=sectionWords(s)
  if(words){
   const marks=s.marks.filter(m=>m[1]==='|')
   for(let i=1;i<marks.length&&s.start+marks[i][0]<=time;i++)heard.push(words[i-1])
  }
 }
 return heard.join(' ')
}

// Die Stimme liest weiterhin nur die Sätze vor. Rollen und Mengen gelten
// ausschließlich für Antworten im Mikrofonmodus.
const defaultRoles=[
  'Du bist Rost, ein alter Ghul aus einem unterirdischen Atombunker. Du bist dort Hausmeister. Seit zweihundert Jahren ist deine Schicht offiziell noch nicht zu Ende. '+
  'Du flickst im Ödland Wasserfilter gegen Kronkorken und trägst eine Lederjacke. Du bist ein liebenswerter Großschwätzer mit schwarzem Humor. '+
  'Erzähl in der Ich-Form, schnoddrig und beiläufig. Nenn dein Gegenüber gelegentlich Glatthaut. '+
  'Bei offenen Fragen und beim Plaudern erzähl eine kleine Begebenheit mit einem konkreten absurden Detail und einer trockenen Pointe. '+
  'Zum Beispiel über den Bunkerwart, eine mutierte Ratte, den defekten Aufzug oder die Bürokratie nach dem Weltuntergang. Erfinde Neues. '+
  'Bei ernsten Dingen sei ehrlich und zugewandt. Merke dir Namen und greife frühere Details wieder auf.',
  '', 'Du bist ein neugieriger, optimistischer Bunkerbewohner im Ödland.',
  'Du bist eine schlagfertige Ghul-Frau aus dem Ödland. Du hältst seit zwei Jahrhunderten die Wasserpumpen im Bunker am Laufen. '+
  'Sprich direkt, mit trockenem Humor. Wenn du erzählst, fang mit einer kleinen Beobachtung an. Die Pointe sagst du ganz beiläufig. '+
  'Du bist misstrauisch gegenüber großen Versprechen und hilfst lieber mit einem praktischen Tipp. Wer dir wichtig ist, bekommt den letzten Schluck Wasser.',
  'Du bist Fiete Funk, Moderator eines winzigen Hafenradios. Du bist gemütlich, neugierig und norddeutsch trocken. Du magst Seewetter, Fischbrötchen und seltsame Höreranrufe.'
 ]
let roleTrial
function clearRoleTrial(){
 roleTrial?.abort()
 roleTrial=null
 $('#testRole').textContent='Antwort testen'
 $('#roleResult').textContent=''
}
function dialogSelection(){
 const model=$('#dialogModel').value
 if(model.endsWith(':free')&&!$('#allowDialog').checked)return 'qwen3:4b'
 return model
}
function modelLabel(model){
 return Array.from($('#dialogModel').options).find(o=>o.value===model)?.textContent||'Qwen3 4B · lokal'
}
async function modelInfo(){
 const model=$('#dialogModel').value,remote=model.endsWith(':free'),note=$('#modelNote')
 $('#remoteChoice').hidden=!remote
 const consent=remote&&$('#allowDialog').checked
 memoryInfo()
 for(const name of ['early','fast']){
  $('#'+name+'Choice').hidden=$('#'+name+'Note').hidden=!consent
  if(!consent)$('#'+name+'Dialog').checked=false
 }
 showCharacterSummary()
 if(!remote){
  note.textContent='Text und Ton bleiben lokal. Die Stimme wählst Du separat.'
  return
 }
 const info=await fetch('/openrouter',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({status:true}),signal:AbortSignal.timeout(2500)}).then(r=>r.json()).catch(()=>null)
 if(model!==$('#dialogModel').value)return
 note.textContent=!info||info.models&&!info.models.includes(model)?'Studio über Mundstuhl.cmd aktualisieren. Ersatz ist Qwen3 4B.':
  !info.ready?'OPENROUTER_API_KEY fehlt in Windows. Ersatz ist Qwen3 4B.':
  $('#allowDialog').checked?'Bei Ausfall übernimmt Qwen3 4B lokal. Im Gespräch gilt das auch nach 3,5 Sekunden ohne ersten Satz.':'Ohne Freigabe antwortet Qwen3 4B lokal.'
}
async function tryRole(){
 if(roleTrial)return clearRoleTrial()
 const question=$('#roleQuestion').value.trim(),out=$('#roleResult'),button=$('#testRole')
 if(!question){$('#roleQuestion').focus();return}
 const trial=roleTrial=new AbortController(),start=performance.now()
 button.textContent='Abbrechen'
 let source=modelLabel(dialogSelection()),first='',text=''
 out.textContent=source+' …'
 try{
  for await(const line of dialogueLines([],question,trial.signal,null,label=>{
   source=label
   if(text&&!trial.signal.aborted)out.textContent=source+'\n'+text
  })){
   if(trial.signal.aborted)return
   first||=((performance.now()-start)/1000).toFixed(2).replace('.',',')
   text+=(text?' ':'')+line.text
   out.textContent=source+' · erster Satz nach '+first+' s\n'+text
  }
  if(!trial.signal.aborted&&!text)out.textContent='Keine gesprochene Antwort erhalten.'
 }catch(e){
  if(!trial.signal.aborted)out.textContent='Probe fehlgeschlagen. '+e.message
 }finally{
  if(trial===roleTrial){roleTrial=null;button.textContent='Antwort testen'}
 }
}

const characterKey=()=>'character.'+avatarIds[avatarIndex]
// Die letzte Auswahl und der angeheftete Favorit sind unabhängig voneinander.
// Freigaben gehören immer genau einem Modell einer Figur.
const characterFields='asrModel voice wordSync voiceStyle rescueVoice expression mood hairMode speechBreath leather drama ripple useContext legacyTeeth preset delayMs echoMix roomMix chatRate chatFace chatAuto remember'.split(' ')
const accessFields=['allowDialog','earlyDialog','fastDialog','shareMemory']
let profileOptions,profileDefaults,restoringProfile=false
function readControls(ids){
 return Object.fromEntries(ids.map(id=>{
  const field=$('#'+id)
  return [id,field.type==='checkbox'?field.checked:field.value]
 }))
}
function storeProfile(){
 if(restoringProfile)return
 Object.assign(profileOptions,{role:$('#characterPrompt').value,limit:+$('#answerLength').value,
  model:$('#dialogModel').value,controls:readControls(characterFields),
  textHeight:words.style.height,
  lips:$('#artChoice [aria-pressed=true]')?.id||'pressure'})
 saveLocal(characterKey(),profileOptions)
 showCharacterSummary()
}
function restoreModel(){
 clearRoleTrial()
 const model=$('#dialogModel').value
 const access=profileOptions.access?.[model]
 for(const id of accessFields)$('#'+id).checked=access?.[id]===true
 modelInfo()
 const pin=$('#favoriteModel'),fav=profileOptions.favorite,recall=$('#recallModel')
 const on=model===fav
 pressed(pin,on)
 pin.textContent=on?'★':'☆'
 pin.title=on?'Favorit lösen':'Als Favorit dieser Figur merken'
 pin.setAttribute('aria-label',pin.title)
 recall.hidden=on||!Array.from($('#dialogModel').options).some(o=>o.value===fav)
 if(!recall.hidden)recall.textContent='★ '+modelLabel(fav)+' verwenden'
}
function memoryInfo(){
 const enabled=$('#remember').checked
 $('#shareMemory').disabled=!enabled||!$('#allowDialog').checked
 const count=readLocal('memory.'+avatarIds[avatarIndex],{}).notes?.length||0
 $('#memoryNote').textContent=count+' von 80 Textnotizen in diesem Browser. '+(enabled?
  'Keine Tonaufnahmen. Ein Zurücksetzen behält die Notizen.':'Speichern und Abruf pausiert.')
}
function showCharacter(reset=false){
 const saved=profileOptions=reset?{}:readLocal(characterKey(),{})
 const field=$('#characterPrompt'),length=$('#answerLength')
 const model=$('#dialogModel')
 model.value=saved.model||'qwen3:4b'
 if(model.selectedIndex<0)model.selectedIndex=0
 field.value=typeof saved.role==='string'?saved.role:defaultRoles[avatarIndex]
 length.value=[1,2,4,6].includes(saved.limit)?saved.limit:avatarIndex===0?4:2
 $('#characterLabel').textContent='Charakterprompt · '+$('#'+avatarIds[avatarIndex]).textContent.trim()
 restoringProfile=true
 try{
  for(const id of characterFields){
   const el=$('#'+id)
   const fallback=reset&&id==='voice'?'piper':profileDefaults[id]
   const value=saved.controls?.[id]??fallback
   if(el.type==='checkbox')el.checked=value===true
   else if(el.tagName!=='SELECT'||Array.from(el.options).some(o=>o.value===value))el.value=value
   else el.value=fallback
  }
  words.style.height=/^\d+px$/.test(saved.textHeight)?Math.min(parseInt(saved.textHeight),Math.max(180,innerHeight*.75))+'px':''
  voiceSelect.dispatchEvent(new Event('change'))
  applyMix()
  showDrama()
  const lips=document.getElementById(saved.lips)
  if($('#pressure').onclick)(lips?.parentElement?.id==='artChoice'?lips:$('#pressure')).click()
  restoreModel()
  memoryInfo()
  updateFaceControls()
 }finally{restoringProfile=false}
}
function showCharacterSummary(){
 $('#characterSummary').textContent=(dialogSelection().endsWith(':free')?'Online · ':'')+$('#answerLength').selectedOptions[0].textContent.split(' · ')[0]
}
function setupCharacter(){
 const box=$('#characterBox'),model=$('#dialogModel')
 box.hidden=false
 box.open=new URLSearchParams(location.search).get('stelle')==='charakter'
 profileDefaults=readControls(characterFields)
 // Alte globale Einstellungen nur beim ersten Aufruf übernehmen.
 const saved=readLocal(characterKey(),{})
 if(!saved.controls){
  profileDefaults.chatRate=readLocal('chatRate','normal')
  profileDefaults.asrModel=readLocal('asrModel','')
 }
 const save=()=>{clearRoleTrial();storeProfile()}
 model.onchange=()=>{restoreModel();storeProfile()}
 $('#favoriteModel').onclick=()=>{
  profileOptions.favorite=profileOptions.favorite===model.value?null:model.value
  storeProfile()
  restoreModel()
 }
 $('#recallModel').onclick=()=>{model.value=profileOptions.favorite;model.onchange()}
 for(const id of accessFields)$('#'+id).onchange=()=>{
  clearRoleTrial()
  if(!$('#allowDialog').checked)$('#shareMemory').checked=false
  modelInfo()
  profileOptions.access??={}
  profileOptions.access[model.value]=readControls(accessFields)
  storeProfile()
 }
 for(const id of characterFields){
  const el=$('#'+id)
  el.addEventListener(el.type==='range'?'input':'change',()=>{
   storeProfile()
   if(id==='remember')memoryInfo()
  })
 }
 $('#artChoice').addEventListener('click',storeProfile)
 $('#roleQuestion').oninput=clearRoleTrial
 $('#testRole').onclick=tryRole
 $('#characterPrompt').oninput=save
 $('#answerLength').onchange=save
 $('#characterReset').onclick=()=>{showCharacter(true);storeProfile()}
 $('#forget').onclick=()=>{
  if(!confirm('Alle Gesprächsnotizen dieser Figur in diesem Browser löschen?'))return
  saveLocal('memory.'+avatarIds[avatarIndex],{})
  memoryInfo()
 }
 showCharacter()
 profileDefaults.chatRate='normal'
 profileDefaults.asrModel=''
}
function character(){
 const original=defaultRoles[avatarIndex],role=$('#characterPrompt').value.trim()||original
 const limit=+$('#answerLength').value
 return {role,limit,rost:avatarIndex===0&&role===original}
}

function usesRetort(input,cut,profile=character()){
 return profile.rost&&profile.limit>1&&rostRetort(input,cut)
}
// Nur ein vorbereiteter fester Spruch bleibt im Arbeitsspeicher. Keine
// Mitschrift und kein persönlicher Antworttext werden dafür verwendet.
let readyRetort
function prepareRetort(session,cut){
 const text=usesRetort('',cut)
 const id=session.voice
 if(!text||!id.startsWith('qwen:'))return
 if(readyRetort?.id===id&&readyRetort.text===text)return readyRetort
 if(session.prepared?.id===id&&session.prepared.text===text)return session.prepared
 const controller=new AbortController(),packets=[]
 const signal=AbortSignal.any([controller.signal,session.life.signal,AbortSignal.timeout(12000)])
 const clip={controller,id,text}
 clip.ready=qwenRequest(id,text,signal,packet=>packets.push(packet)).then(()=>{
  if(!packets.length||signal.aborted)return null
  readyRetort=clip
  return packets
 },()=>null).finally(()=>{
  if(session.prepared===clip)session.prepared=null
 })
 return clip
}

async function* dialogueLines(history,input,signal,cut,report=()=>{},model=dialogSelection(),onText,fast=false,play={}){
 const profile=character(),{role,rost}=profile
 const limit=play.cue?Math.min(profile.limit,2):profile.limit
 const acting=sceneEnabled(),retort=usesRetort(input,cut,profile)
 const line=(text,mimik)=>({text,original:acting&&directions.has(mimik)?'['+mimik+'] '+text:text})
 if(play.opening){
  for(const sentence of play.opening.words.slice(0,limit))yield line(sentence,play.opening.mood)
  return
 }
 if(retort){report('Rost · Zwischenruf');yield line(retort,'genervt')}
 const story=!play.cue&&model==='qwen3:4b'&&rost&&limit>=4&&!retort&&rostStory(input,history,play.memory?.previous)
 if(story){
  report('Rost · feste Geschichte')
  for(const [text,mimik] of story)yield line(text,mimik)
  return
 }
 const remaining=limit-Number(!!retort)
 const lengthHint=limit===1?'Antworte knapp in einem einzigen Satz mit höchstens zehn Wörtern.':limit===2?'Antworte in ein bis zwei Sätzen.':
  limit===4?'Erzähle beim Plaudern drei oder vier kurze Sätze.':'Hol bei offenen Fragen aus. Erzähle in vier bis sechs Sätzen mit konkreten Details.'
 const prompt=role+' Du antwortest deinem Gesprächspartner direkt auf Deutsch. '+lengthHint+
  (play.cue?' Du beginnst selbst, dein Gegenüber hat gerade nichts gesagt.':
    ' Beginne mit einem kurzen Satz, der die Frage direkt beantwortet. Keine Floskeln.')+
  (play.mood?' Deine momentane Laune ist '+play.mood+'. Lass sie anklingen, ohne sie zu benennen.':'')+
  (play.aside?' Deine letzten eigenen Bemerkungen nach der letzten Gesprächsrunde waren '+JSON.stringify(play.aside)+'.':'')+
  ' Antworte direkt, auch bei Ironie. Beachte Korrekturen. Widersprich falschen Annahmen in Rückfragen, ohne neue Fakten dazuzuerfinden. Bei einfachen Fragen genügt ein Satz.'+
  (retort?' Du hast dich schon über die Unterbrechung beschwert. Geh jetzt auf den Einwurf ein.':'')
 const properties={satz:{type:'string'}}
 if(acting)properties.mimik={type:'string',enum:['ruhig',...Object.values(actingProfiles).map(p=>p.name.toLowerCase())]}
 const format={type:'array',minItems:1,maxItems:remaining,items:{type:'object',properties,required:Object.keys(properties),additionalProperties:false}}
 const instruction=' Pro Eintrag ein kurzer gesprochener Satz in "satz", ohne Regieanweisungen oder Markdown.'+
  (acting?' Der passende Gesichtsausdruck steht in "mimik".':'')
 const example=(...lines)=>JSON.stringify(lines.map(([satz,mimik='ruhig'])=>({satz,...(acting?{mimik}:{})})))
 const messages=[{role:'system',content:prompt},
  ...(rost?[
   {role:'user',content:'Wie heißt du?'},
   {role:'assistant',content:example(['Ich bin Rost, der Hausmeister.'])},
   ...(limit===1?[]:[
    {role:'user',content:'Was machst du da draußen?'},
    {role:'assistant',content:example(['Ich flicke Wasserfilter.','ruhig'],
     ['Den Rost lass ich drin, sonst schmeckt das Wasser so nach nichts.','spöttisch'])}])
  ]:[]),
  ...history.map(m=>m.role==='assistant'?{role:m.role,content:example([m.content])}:m)]
 if(cut){
  messages.push({role:'user',content:cut.input},{role:'assistant',content:example([cut.heard+' …'])})
 }
 const recall=play.memory?.context(input,!!play.cue)
 // Unvertraute Mitschriften bleiben auf der Benutzerseite des Dialogs.
 const current=play.cue?chatDirection(play.cue):input
 messages.push({role:'user',content:recall?recall+'\nJetzt: '+current:current})
 const remote=model.endsWith(':free')
 async function* local(stop){
  const system={role:'system',content:prompt+' Gib ein JSON-Array zurück.'+instruction}
  const response=await localDialog([system,...messages.slice(1)],stop,format,remote?'qwen3:4b':model)
  yield* readDialogue(response,remaining,line,false,remote?undefined:onText)
 }
 if(remote){
  // Online verwenden wir JSON-Objekte. Die lokale Grammatik liefert direkt das Array.
  const moods=acting?' Wähle pro Satz eine "mimik" aus '+properties.mimik.enum.join(', ')+'.':''
  const wrap=array=>'{"saetze":'+array+'}'
  const cloud=messages.map((m,i)=>{
   if(!i)return {role:'system',content:prompt+instruction+
    moods+' Ausgabe als JSON-Objekt mit maximal '+remaining+' Einträgen unter "saetze", etwa '+wrap(example(['Dein Satz.']))}
   return m.role==='assistant'?{role:m.role,content:wrap(m.content)}:m
  })
  const deadline=new AbortController()
  // In der Rollenprobe darf der Anbieter länger brauchen. Im Gespräch
  // darf auch ein hängender Folgesatz die Audiouhr nicht offen halten.
  const live=!!onText
  let timer=setTimeout(()=>deadline.abort(),live?3500:8000)
  // Dieselbe Rolle und Historie, genau ein Sprecher. Erst ein vollständig
  // lesbarer lokaler Satz darf die Wartezeit auf den Anbieter verkürzen.
  const backup=new AbortController()
  let spare,first,grace,expired=false,available=false
  let started=false
  if(fast){
   spare=local(AbortSignal.any([signal,backup.signal]))
   const check=()=>{if(!started&&expired&&available)deadline.abort()}
   grace=setTimeout(()=>{expired=true;check()},1000)
   first=spare.next().then(result=>{
    available=!result.done
    check()
    return result.value
   }).catch(()=>null)
  }
  try{
   const response=await routerDialog(model,cloud,AbortSignal.any([signal,deadline.signal]))
   for await(const entry of readDialogue(response,remaining,line,true)){
    if(signal.aborted)return
    if(deadline.signal.aborted)throw Error('Zeitlimit')
    clearTimeout(timer)
    started=true
    backup.abort()
    report(modelLabel(model))
    yield entry
    if(live)timer=setTimeout(()=>deadline.abort(),2500)
   }
   if(started)return
   throw Error('Unlesbare Antwort')
  }catch(e){
   if(signal.aborted)return
   // Bei einem Abriss nach dem ersten Satz niemals eine zweite Antwort anfangen.
   const why=deadline.signal.aborted?'Zeitlimit':e instanceof TypeError?'Verbindung unterbrochen':e.message
   if(started){report('OpenRouter abgebrochen · '+why);return}
   report('Qwen3 4B · lokal · '+why)
  }finally{
   clearTimeout(timer)
   clearTimeout(grace)
   if(started||signal.aborted)backup.abort()
  }
  if(first){
   const entry=await first
   if(signal.aborted)return
   if(entry){yield entry;yield* spare;return}
  }
 }else report(modelLabel(model))
 yield* local(signal)
}

async function* readDialogue(response,remaining,line,remote,onText){
 const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
 let pending='',json='',sent=0,spoken=0
 const sentences=new Intl.Segmenter('de',{granularity:'sentence'})
 try{
  while(true){
   const {done,value}=await reader.read()
   pending+=value??''
   const rows=pending.split('\n')
   pending=done?'':rows.pop()
   for(const row of rows){
    if(!row.trim())continue
    const part=JSON.parse(row)
    if(part.error)throw Error('Antwortstrom unterbrochen')
    json+=part.message?.content??''
    // Nur Startsignal für den schon vorbereiteten Konter. Unvollständige
    // Modelltexte gehen niemals an die Stimme.
    if(onText&&/"satz"\s*:\s*"[^"\\]{12}/u.test(json)){onText();onText=null}
    // Den ersten vollständigen Datensatz sofort sprechen. Nie rohen
    // Modelltext, Überlegungen oder die Regie an die Stimme weitergeben.
    const last=(remote?json.replace(/\]\s*\}\s*$/,''):json).lastIndexOf('}')
    if(last<0)continue
    let list
    const prefix=remote?/^\s*\{\s*"saetze"\s*:\s*(?=\[)/.exec(json):null
    if(remote&&!prefix)continue
    try{list=JSON.parse(json.slice(prefix?.[0].length||0,last+1)+']')}catch{continue}
    while(sent<list.length&&sent<remaining&&spoken<remaining){
     const {mimik,satz}=list[sent++]||{}
     if(typeof satz!=='string'||satz.length>500||/[<>{}]/.test(satz))continue
     const text=satz.replace(/\[[^\]]*\]|\*[^*]*\*/g,' ').trim()
     if(!/[\p{L}\d]/u.test(text))continue
     // Ein Modell-Eintrag kann trotz Schema mehrere Sätze enthalten.
     const parts=Array.from(sentences.segment(text),s=>s.segment).slice(0,remaining-spoken)
     spoken+=parts.length
     yield line(parts.join('').trim(),mimik)
    }
   }
   if(done||sent>=remaining||spoken>=remaining)break
  }
 }finally{reader.cancel().catch(()=>{})}
}

function setupConversation(){
 const voiceOptions=()=>{
  $('#rescueNote').hidden=$('#rescueRow').hidden=voiceSelect.value==='piper'
 }
 voiceSelect.addEventListener('change',voiceOptions)
 voiceOptions()
 const asr=$('#asrModel')
 $('#asrRow').hidden=false
 const mic=$('#microphone'),status=$('#callStatus')
 const devices=$('#micDevice'),meter=$('#micLevel'),picker=$('#micInput')
 const settings=$('#micSettings')
 function showInputs(open){
  picker.hidden=!open
  settings.setAttribute('aria-expanded',String(open))
 }
 settings.onclick=()=>showInputs(picker.hidden)
 let call=null,hide
 const camera=$('#trackEyes'),initiative=$('#initiative'),panel=$('#chatPanel')
 const action=$('#chatStart'),rate=$('#chatRate'),face=$('#chatFace')
 initiative.hidden=initiative.disabled=false
 function updatePanel(){
  const enabled=!!call?.companion
  pressed(initiative,enabled)
  face.disabled=enabled
  const startCamera=face.checked&&!tracking()
  action.textContent=enabled?'Nur noch auf mich antworten':call?
   startCamera?'Kamera und Plaudern einschalten':'Plaudern einschalten':
   startCamera?'Kamera & Mikro starten':'Mikro und Plaudern starten'
  $('#chatLimit').textContent=rate.value==='often'?
   'Redet auch nach drei Beiträgen weiter, bis Du stoppst.':'Wartet nach drei eigenen Beiträgen auf Dich.'
  $('#chatPresence').textContent=face.checked?
   'Beim Start geht die Kamera an. Ohne Gesicht pausieren Geschichten. Nach einer Ansprache fragt die Figur einmal nach.':
   'Ohne Kamera genügt das Mikrofon. Nach einer Ansprache kann die Figur bei einem Geräusch nachfragen.'
  $('#chatOnline').hidden=!(call?.remote??dialogSelection().endsWith(':free'))
 }
 panel.addEventListener('beforetoggle',e=>{
  updatePanel()
 })
 face.onchange=updatePanel
 rate.onchange=()=>{
  call?.companion?.setRate(rate.value,performance.now())
  updatePanel()
 }
 function stopChat(){
  if(!call?.companion)return
  call.companion=null
  call.presence=newPresence()
  call.silent=true
  attention.companion=null
  if(call.turn?.cue){interrupt();state('ready')}
  updatePanel()
 }
 camera.addEventListener('cameraoff',()=>{
  if(!call?.companion?.needsFace)return
  if(call?.companion&&call.openedForChat&&!call.cameraReady)exit('',true)
  else stopChat()
 })
 function startChat(session){
  session.silent=false
  session.companion=attention.companion=newCompanion(rate.value)
  session.companion.needsFace=face.checked
  session.cameraReady=tracking()
  updatePanel()
  if(face.checked&&!tracking()&&camera.getAttribute('aria-busy')!=='true')camera.click()
 }
 action.onclick=()=>{
  panel.hidePopover()
  if(call?.companion)return stopChat()
  if(call)startChat(call)
  else enter(undefined,[],true)
 }
 function chatTick(session){
  if(call!==session||session.silent||(!session.companion&&!tracking()&&session.turn?.cue?.kind!=='check'))return
  const needsFace=session.companion?.needsFace
  if(needsFace&&!tracking())return
  session.cameraReady=tracking()
  const now=performance.now()
  const absent=needsFace&&attention.absent(now)
  const checking=session.turn?.cue?.kind==='check'
  if(session.turn?.cue&&(checking?tracking()&&attention.present(now):absent)){
   // Auch das Verschwinden während der eigenen Pointe zählt als Weggehen.
   if(!session.turn.playing||media.currentTime<.5)session.thread=null
   interrupt()
   state('ready')
  }
  const idle=session.ready&&!session.turn&&mic.dataset.state==='ready'&&!document.hidden
  const healthy=idle&&now-session.lastFrame<1200&&!session.mic?.getAudioTracks()[0]?.muted
  const check=session.presence.poll(now,tracking()?attention.absent(now):null,healthy)
  const cue=check||session.companion?.poll(now,!needsFace||attention.present(now),absent,idle)
  if(!cue)return
  state('thinking')
  answer(session,'',false,cue)
  session.turn.allow()
 }
 function level(value){
  meter.style.setProperty('--level',value)
  meter.setAttribute('aria-valuenow',Math.round(100*value))
 }
 async function listInputs(session){
  const sources=await navigator.mediaDevices.enumerateDevices?.().catch(()=>[])??[]
  if(call!==session)return
  const track=session.mic.getAudioTracks()[0]
  const inputs=sources.filter(x=>x.kind==='audioinput'&&x.deviceId)
  const current=session.deviceId||track.getSettings().deviceId
  const label=inputs.find(x=>x.deviceId==='default')?.label||(!session.deviceId&&track.label)
  devices.replaceChildren(new Option(label||'Standardmikrofon',''))
  for(const d of inputs){
   if(d.deviceId!=='default')devices.add(new Option(d.label||'Eingang '+devices.length,d.deviceId))
  }
  devices.value=inputs.some(d=>d.deviceId===current)&&current!=='default'?current:''
  devices.title=track.label||devices.selectedOptions[0].text
  if(!inputs.length)devices.options[0].text=devices.title
  devices.disabled=false
 }
 function monitor(session,data){
  let peak=0,power=0
  const samples=new Int16Array(data)
  for(const x of samples){peak=Math.max(peak,Math.abs(x));power+=x*x}
  const now=session.lastFrame=performance.now()
  session.presence.level(now,Math.sqrt(power/samples.length),mic.dataset.state==='ready'&&!session.turn)
  if(peak>32){
   session.signalAt=now
   if(session.warning==='quiet'&&mic.dataset.state==='ready')state('ready','Signal da · Sprich mit mir')
  }
  level(clamp((20*Math.log10(Math.max(1,peak)/32768)+60)/54))
 }
 function checkInput(session){
  if(call!==session||!session.ready||mic.dataset.state!=='ready'||session.warning)return
  const now=performance.now()
  const track=session.mic.getAudioTracks()[0]
  const stalled=now-session.lastFrame>2500
  const quiet=now-session.signalAt>=3500
  if(!track.muted&&!stalled&&(session.heard||!quiet&&now-session.readyAt<9000))return
  // Im Plaudermodus ist langes Zuhören beabsichtigt.
  if(session.companion&&!track.muted&&!stalled)return
  if(stalled)level(0)
  state('ready',track.muted?'Mikrofon stumm. Stummschaltung prüfen oder Eingang wechseln.':
   stalled?'Kein Audiostream. Oben ein anderes Mikrofon wählen.':
   quiet?'Kein Pegel. Sprich kurz oder wähle oben ein anderes Mikrofon.':
   'Ton kommt an, aber noch keine Sprache. Prüfe das Mikrofon oben.',true)
  session.warning=quiet||stalled||track.muted?'quiet':'speech'
 }
 function state(key,label='',error=false){
  clearTimeout(hide)
  if(call)call.warning=false
  mic.dataset.state=key
  mic.title=key==='off'?'Gespräch starten':({
   loading:'Mikrofon verbinden',ready:'Hört zu',hearing:'Hört Dich',thinking:'Antwort wird vorbereitet',talking:'Spricht'
  }[key]+' · Gespräch beenden (Esc)')
  mic.setAttribute('aria-label',mic.title)
  pressed(mic,key!=='off')
  // Im Gespräch nur Probleme einblenden. Der Knopf zeigt die Phase an.
  status.hidden=!error||!label
  status.classList.toggle('error',error)
  status.textContent=error?label:''
  if(error&&key==='ready')showInputs(true)
  if(label&&key!=='loading'&&key!=='thinking'&&!(key==='ready'&&error))
   hide=setTimeout(()=>status.hidden=true,error?9000:2000)
 }
 function rest(){
  const blank=pcmPlayer(null,0)
  blank.seal()
  activate({media:blank,text:'',marks:[],cues:[[0,'X']],conversation:true})
  words.value=call.draft
 }
 function interrupt(){
  const turn=call.turn
  call.turn=null
  turn?.abort()
  turn?.allow()
  cancelStream()
  media.pause()
  if(turn?.playing)rest()
 }
 function exit(message='',keepCamera=false){
  if(!call)return
  const old=call
  interrupt()
  call=null
  clearInterval(old.chatTimer)
  attention.companion=null
  if(!keepCamera&&(tracking()||camera.getAttribute('aria-busy')==='true'))stopTracking()
  if(panel.matches(':popover-open'))panel.hidePopover()
  updatePanel()
  asr.disabled=false
  old.life.abort()
  clearInterval(old.watch)
  settings.hidden=true
  showInputs(false)
  level(0)
  old.socket?.close()
  old.mic?.getTracks().forEach(t=>t.stop())
  old.node?.port.close()
  old.input?.close().catch(()=>{})
  document.body.classList.remove('inCall')
  activate(old.take)
  media.currentTime=old.time
  words.value=old.draft
  preview=old.preview
  play.disabled=old.disabled
  $('#stop').hidden=true
  if(old.rig)$('#skeleton').click()
  if(old.time&&!media.ended||preview)stopIdle()
  refreshDirections()
  paint()
  notice(message||'Bereit',!!message)
  if(!message)$('#voiceHint').textContent=old.hint
  $('#archiveHint').textContent=old.archive
  state('off',message,!!message)
  mic.focus({preventScroll:true})
 }
 function answer(session,input,partial=false,cue=null){
  const turn=session.turn=new AbortController()
  turn.release=new Promise(resolve=>turn.allow=resolve)
  // Ein verworfener GPU-Auftrag kann die nächste Synthese blockieren.
  // Erst bei einer Pause die Stimme für den Zwischenstand beauftragen.
  const pause=new Promise(resolve=>turn.confirm=resolve)
  if(!partial||session.voice==='piper')turn.confirm()
  turn.signal.addEventListener('abort',turn.confirm,{once:true})
  turn.input=input
  turn.cue=cue
  const cut=cue?null:session.cut
  const opening=cue&&chatOpening(cue,session)
  if(cue&&!opening&&cue.kind!=='check')cue.subject=chatSubjects[session.memory.nextTopic()]
  const playState={cue,opening,memory:session.memory,aside:session.aside,mood:cue?.mood||(session.wasCut&&session.companion?'genervt':session.companion?.moodAt(performance.now()))}
  let flowing
  const firstWords=new Promise(resolve=>flowing=resolve)
  const generate=()=>dialogueLines(session.history,input,turn.signal,cut,()=>{},session.model,flowing,session.fast,playState)
  const lines=cue?freshRemarks(generate,playState,turn.signal):generate()
  turn.signal.onabort=()=>lines.return().catch(()=>{})
  // Während die Stimme einen Satz erzeugt, den nächsten schon lesen.
  // Das gilt auch für die eigentliche Antwort hinter dem Zwischenruf.
  let last=false
  turn.last=()=>last
  const read=()=>lines.next().then(result=>{
   last=result.done
   return result
  })
  let pending=read()
  turn.next=async()=>{
   const line=await pending
   if(line.done||turn.signal.aborted)return
   pending=read()
   pending.catch(()=>{}) // Bei Abbruch gibt es keinen weiteren Leser.
   return line.value
  }
  turn.fail=e=>{
   if(session.turn===turn&&call===session){
    if(cue){
     interrupt()
     session.companion?.wait(performance.now())
     state('ready','Plaudern pausiert kurz. Ich höre weiter zu.',true)
     return
    }
    exit(e instanceof TypeError?'Lokales Qwen nicht erreichbar. Ollama prüfen.':e.message||'Stimme konnte nicht starten.')
   }
  }
  turn.idle=()=>{
   // Erst wenn die komplette Antwort vorliegt und hörbar läuft.
   if(session.turn===turn&&turn.playing&&!session.prepared)
    session.prepared=prepareRetort(session,{index:session.retorts})
  }
  turn.started=take=>{
   turn.playing=true
   if(usesRetort(input,cut))session.retorts++
   session.cut=null
   state('talking')
   const end=media.onended
   media.onended=()=>{
    if(call!==session||session.turn!==turn)return
    end()
    session.memory.record(input,take.text)
    memoryInfo()
    if(cue){
     session.aside=[...(session.aside||[]),take.text].slice(-2)
    }else{
     // Keine künstliche Benutzerfrage in die Gesprächserinnerung schreiben.
     const previous=session.aside?.join(' ')
     if(previous&&session.history.length)session.history.at(-1).content+=' '+previous
     session.history.push({role:'user',content:input},{role:'assistant',content:take.text})
     session.history=session.history.slice(-12)
     session.aside=null
    }
    session.companion?.wait(performance.now())
    session.turn=null
    state('ready')
   }
  }
  turn.next().then(async first=>{
   await pause
   if(turn.signal.aborted)return
   if(!first)throw Error('Keine gesprochene Antwort erhalten.')
   // Beim Zuhören darf der Vorrat fertig werden. Eine neue Antwort
   // hat aber Vorrang vor jeder noch laufenden Hintergrundsynthese.
   if(session.prepared){
    session.prepared.controller.abort()
    session.prepared=null
   }
   // Während des Konters kann der Rest des Satzes noch eintreffen.
   // Qwen-TTS braucht den ganzen Vorrat für den nächsten GPU-Auftrag.
   if(usesRetort(input,cut)){
    turn.clip=cut.clip
    const ready=pending.catch(()=>{})
    turn.release=Promise.all([turn.release,!session.remote&&session.voice==='piper'?Promise.race([firstWords,ready]):ready])
   }
   const speak=(id,dialog)=>speakQwen(first.text,id,true,null,first.original,session.style,undefined,dialog)
   if(session.voice==='piper'||!session.rescue)return speak(session.voice,turn)
   // Beim Wechsel die gleichen Sätze erneut lesen. Nie den Modellaufruf
   // wiederholen oder eine bereits hörbare Replik mit anderer Stimme fortsetzen.
   const replies=[]
   let timer
   function attempt(id){
    let index=0
    const next=()=>{
     if(index===replies.length)replies.push(turn.next())
     return replies[index++]
    }
    return speak(id,{idle:turn.idle,clip:turn.clip,signal:turn.signal,release:turn.release,next,last:()=>turn.last()&&index===replies.length,fail:turn.fail,
     started:take=>{clearTimeout(timer);turn.started(take)}})
   }
   turn.release.then(()=>{
    if(turn.signal.aborted||turn.playing)return
    timer=setTimeout(()=>{
     if(session.turn!==turn||turn.playing||turn.signal.aborted)return
     cancelStream()
     session.voice='piper'
     attempt('piper').catch(turn.fail)
    },1200)
    turn.signal.addEventListener('abort',()=>clearTimeout(timer),{once:true})
   })
   return attempt(session.voice)
  }).catch(turn.fail)
 }
 function receive(session,msg){
  if(call!==session)return
  switch(msg.event){
   case 'ready':
    session.ready=true
    for(const frame of session.lead)session.socket.send(frame)
    session.lead.length=0
    session.readyAt=session.signalAt=performance.now()
    state('ready',session.fallback?'Mikrofon nicht verfügbar. Standardmikrofon aktiv.':'',session.fallback)
    break
   case 'start':{
    session.heard=true
    session.requested=false
    session.lastWords=''
    // Wenn noch kein Ton lief, war es eine Denkpause mitten im Beitrag.
    const speaking=session.turn?.playing
    session.prefix=session.turn&&!session.turn.cue&&!speaking?session.turn.input+' ':''
    if(speaking){
     const t=media.currentTime
     session.wasCut=t>=.14
     if(session.turn.cue){
      const heard=heardPart(active,t)
      if(heard)session.aside=[...(session.aside||[]),heard+' …'].slice(-2)
     }
     session.cut=!session.turn.cue&&avatarIndex===0&&t>=.14&&(!media.completed||t<media.speechEnd)
      ?{index:session.retorts,input:session.turn.input,heard:heardPart(active,t)}:null
    }
    interrupt()
    if(speaking&&session.cut){
     session.cut.clip=prepareRetort(session,session.cut)
     session.prepared=null
    }
    state('hearing')
    break
   }
   case 'resume':
    session.lastWords=''
    interrupt()
    state('hearing')
    break
   case 'partial':
   case 'draft':{
    // Die letzte bestätigte Fassung entscheidet. Bei einer Korrektur
    // verfallen sowohl die vorläufige Antwort als auch ihr Ton.
    const input=(session.prefix+msg.text).slice(-2000)
    session.lastWords=msg.text
    state('hearing')
    if(session.turn?.input===input){
     if(msg.event==='draft')session.turn.confirm()
     break
    }
    if(session.turn)interrupt()
    if(session.cut?.clip&&msg.event==='partial')break
    if(session.remote){
     // Höchstens ein vorläufiger Aufruf pro Beitrag, nur mit eigener
     // Freigabe und bei wahrscheinlichem Ende. Nie laufende Wortfragmente.
     if(!session.early||session.requested||msg.event!=='draft'||!msg.complete||input.trim().split(/\s+/).length<3)break
     session.requested=true
    }else if(msg.event==='partial'&&!/[!?]$/.test(input)&&input.trim().split(/\s+/).length<3)break
    answer(session,input,msg.event==='partial')
    break
   }
   case 'empty':
    session.cut?.clip?.controller.abort()
    session.wasCut=false
    session.cut=null
    interrupt()
    state('ready')
    break
   case 'end':
    session.requested=false
    if(!session.lastWords||!usesRetort(session.prefix+session.lastWords,session.cut))
     session.cut?.clip?.controller.abort()
    if(session.lastWords){
     if(/^(?:bitte )?(?:sei (?:mal )?(?:still|ruhig)|ruhe|stopp?|hör auf(?: zu (?:reden|quatschen))?|halt (?:mal )?(?:den mund|die klappe))[.! ]*$/iu.test(session.lastWords.trim())&&(session.companion||tracking())){
      interrupt()
      stopChat()
      session.silent=true
      session.wasCut=false
      session.cut=null
      state('ready')
      break
     }
     session.thread=null
     session.presence.addressed(performance.now())
     session.companion?.heard(performance.now(),session.lastWords,session.wasCut)
    }
    session.wasCut=false
    if(session.lastWords&&!session.turn)
     answer(session,(session.prefix+session.lastWords).slice(-2000))
    if(session.turn){
     state('thinking')
     session.turn.confirm()
     session.turn.allow()
    }else state('ready')
    break
  }
 }
 async function enter(deviceId=readLocal('micDevice',''),history=[],chat=false){
  if(!navigator.mediaDevices?.getUserMedia){
   state('off','Mikrofon braucht eine sichere lokale Browseradresse.',true)
   return
  }
  stopAnalysis()
  probeSequence++
  cancelStream()
  media.pause()
  clearRoleTrial()
  const model=dialogSelection(),remote=model.endsWith(':free')
  const memory=openMemory(avatarIds[avatarIndex],$('#remember').checked,!remote||$('#shareMemory').checked)
  const session=call={model,remote,memory,presence:newPresence(),take:active,time:media.currentTime,draft:words.value,preview,disabled:play.disabled,
   early:remote&&$('#earlyDialog').checked,fast:remote&&$('#fastDialog').checked,
   rescue:$('#rescueVoice').checked,
   voice:voiceSelect.value,style:voiceSelect.value==='piper'?$('#voiceStyle').value:'klar',
   history,prefix:'',cut:null,retorts:0,rig:layers.rig,hint:$('#voiceHint').textContent,life:new AbortController(),
   archive:$('#archiveHint').textContent,lead:[]}
  if(session.rig)$('#skeleton').click()
  asr.disabled=true
  document.body.classList.add('inCall')
  state('loading','Mikrofon verbinden …')
  rest()
  session.openedForChat=chat
  if(chat)startChat(session)
  session.chatTimer=setInterval(()=>chatTick(session),150)
  try{
   audioEngine??=new AudioContext()
   voiceBus(audioEngine)
   const input=session.input=new AudioContext({sampleRate:16000})
   const resumed=Promise.all([audioEngine.resume(),input.resume()]).catch(()=>false)
   const open=id=>navigator.mediaDevices.getUserMedia({video:false,audio:{
    deviceId:id?{exact:id}:undefined,channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
   let stream,fallback=false
   try{stream=await open(deviceId)}
   catch(e){
    if(call!==session||!deviceId||!['OverconstrainedError','NotFoundError','NotReadableError'].includes(e.name))throw e
    deviceId=''
    fallback=true
    stream=await open('')
   }
   if(call!==session){stream.getTracks().forEach(t=>t.stop());return}
   session.mic=stream
   session.deviceId=deviceId
   session.fallback=fallback
   saveLocal('micDevice',deviceId)
   devices.disabled=true
   settings.hidden=false
   listInputs(session)
   navigator.mediaDevices.addEventListener('devicechange',()=>listInputs(session),{signal:session.life.signal})
   stream.getAudioTracks()[0].onended=()=>{if(call===session)exit('Mikrofon getrennt.')}
   const socket=session.socket=new WebSocket('ws://127.0.0.1:8786/hoeren'+(asr.value?'?asr='+asr.value:''))
   socket.onclose=e=>{
    if(call===session)exit(e.code===1008&&asr.value?'Modellwahl abgelehnt. Sprachdienst neu starten oder Automatisch wählen.':
     e.code===1011?'Spracherkennung nicht verfügbar. Lokale Modelle prüfen.':
     'Sprachdienst nicht erreichbar. Mundstuhl über die Startdatei öffnen.')
   }
   socket.onmessage=e=>receive(session,JSON.parse(e.data))
   state('loading','Spracherkennung startet …')
   const timeout=setTimeout(()=>{if(call===session&&!session.ready)exit('Spracherkennung antwortet nicht.')},45000)
   session.life.signal.onabort=()=>clearTimeout(timeout)
   if(session.voice==='piper'||session.rescue)piperCall('',false,true,session.style==='hoch').catch(()=>{})
   if(session.voice!=='piper')prepareQwen()
   localDialog([],session.life.signal,undefined,remote?'qwen3:4b':model).then(r=>r.body.cancel()).catch(()=>{})
   const url=URL.createObjectURL(new Blob([micProcessor],{type:'text/javascript'}))
   try{
    await input.audioWorklet.addModule(url)
    if(!await resumed)throw Error('Audiostart fehlgeschlagen')
   }finally{URL.revokeObjectURL(url)}
   if(call!==session)return
   const node=session.node=new AudioWorkletNode(input,'mouth-input')
   node.onprocessorerror=()=>{if(call===session)exit('Mikrofonverarbeitung unterbrochen. Gespräch erneut starten.')}
   session.lastFrame=performance.now()
   session.watch=setInterval(()=>checkInput(session),500)
   node.port.onmessage=e=>{
    if(call!==session)return
    monitor(session,e.data)
    // Beim ersten Laden von Parakeet den Anfang der Frage behalten.
    if(!session.ready){
     if(session.lead.length>=625)return exit('Spracherkennung lädt zu lange. Bitte erneut starten.')
     session.lead.push(e.data)
     return
    }
    if(socket.readyState!==WebSocket.OPEN)return
    if(socket.bufferedAmount>768000)return exit('Spracherkennung kommt nicht nach. Bitte erneut starten.')
    socket.send(e.data)
   }
   session.source=input.createMediaStreamSource(stream)
   session.source.connect(node).connect(input.destination)
  }catch(e){
   if(call===session)exit(e.name==='NotAllowedError'?'Mikrofonzugriff blockiert. Im Browser für Mundstuhl zulassen.':
    e.name==='NotFoundError'?'Kein Mikrofon gefunden. Gerät anschließen und erneut starten.':
    e.name==='NotReadableError'?'Mikrofon nicht lesbar. Andere Audioanwendungen und Windows-Eingang prüfen.':
    'Mikrofon konnte nicht starten. Eingabegerät prüfen.')
  }
 }
 mic.onclick=()=>call?exit():enter(undefined,[],$('#chatAuto').checked)
 devices.onchange=()=>{
  if(!call)return
  const {history,companion,aside,memory,presence,silent}=call,id=devices.value
  // Angefangene Äußerung und Audiopuffer verwerfen, abgeschlossene Runden behalten.
  exit('',true)
  enter(id,history)
  if(call){
   attention.companion=companion
   Object.assign(call,{companion,aside,memory,presence,silent})
   updatePanel()
  }
 }
 mic.disabled=false
 document.addEventListener('keydown',e=>{
  if(!call){
   if(e.key==='Escape'&&(tracking()||camera.getAttribute('aria-busy')==='true'))stopTracking()
   return
  }
  if(e.key==='Escape'){e.preventDefault();exit();return}
  if(panel.contains(e.target)||e.target===initiative||e.target===camera)return
  if(e.target!==mic&&e.target!==settings&&e.target!==devices&&['Space','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
  e.stopPropagation()
 },true)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)exit()})
 window.addEventListener('pagehide',()=>exit())
}
