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
 $('#zoom').click()
 const example=$('#example'),style=$('#voiceStyle'),hint=$('#archiveHint')
 // Eingabe, Stimme und Aktion auch auf kleinen Bildschirmen zusammenhalten.
 $('#syncRow').after(style.closest('.probeRow'),$('#writing'),words,$('#directionPanel'),$('#sendRow'),$('#speechLab'))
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
  const quiet=avatarIndex===0&&expression.value!=='old'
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
 const sample=new URLSearchParams(location.search).get('stelle')
 const first=new Map([['regie','accent'],['haar','accent'],['mimik','accent'],['blick','blink'],['skelett','A'],['biss','A'],['zahn','F'],['offen','A'],['druck','P']]).get(sample)
 if(sample==='regie')$('#directionBox').open=true
 if(sample==='skelett'&&!layers.rig)$('#skeleton').click()
 if(sample==='sch')example.value='sch-ryan'
 if(sample==='nah')example.value='frage'
 if(first)example.value=first==='accent'?'frage':first==='F'?'umlaut':'kontakt'
 load(false,first).then(()=>{
  if(sample==='zeit')script("Du bist also wieder da, Glatthaut. Stehst einfach so vor meiner Tür, als hättest du den ganzen Tag Zeit. Na schön, wenn es unbedingt sein muss, erzähle ich dir eben noch was über die alte Welt, auch wenn mir der Staub schon wieder die Kehle zuklebt. Moment mal, warum schaust du eigentlich die ganze Zeit so nervös auf meine Kiste da hinten in der Ecke?")
  if(sample==='kontext'){
   $('#directionBox').open=true
   script("Du hast die einzige Kopie unserer Arbeit gelöscht. Das hast du ja großartig gemacht!\n\nDu hast das Kind aus dem Fluss gezogen und ihm das Leben gerettet. Das hast du ja großartig gemacht!")
  }
  if(sample==='reaktionen'&&words.value===(active?.originalText??active?.text))$('#replyText').click()
 })
}
