import assert from 'node:assert/strict'
import {readFileSync,writeFileSync as save} from 'node:fs'

const writeFileSync=process.env.MUNDSTUHL_NUR_PRUEFEN==='1'?()=>{}:save

export default async ({cdp,goto,eval:ev,sleep,click} )=>{
 const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'
 const wait=async expr=>{
  for(let i=0;i<300;i++){
   if(await ev('!!('+expr+')'))return
   await sleep(60)
  }
  throw Error(expr+' '+await ev("document.querySelector('#archiveHint')?.textContent"))
 }
 // Keine fremden Aufnahmen oder Studioeinstellungen lesen bzw. verändern.
 const db='test-proben-'+Date.now()
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
  Object.defineProperty(window,'localStorage',{value:sessionStorage})
  const openTest=indexedDB.open.bind(indexedDB)
  indexedDB.open=(name,version)=>openTest('${db}',version)
  const startTest=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.context instanceof AudioContext)this.disconnect()
   startTest.apply(this,args)
  }`})
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1',base).href)
 await wait('active?.sections?.length&&media.completed')
 const call=async fn=>{
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+fn.toString()+')()',awaitPromise:true,userGesture:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  return result.value
 }
 const forms=await call(async()=>{
  const texts=['−4,5 °C','-5,2%','Bei −5 °C fahren wir mit 30 km/h noch 2,5 km bis zum Ziel.',
   '007','A3','35 %','am 1. Mai','die KI und USB','99,99 €','www.beispiel.de','mein.name@beispiel.de',
   'Ruf mich an: 0176 12345678.','minus −4,5 °C','Hallo!Wie geht’s?Schön...Ja.']
  return Promise.all(texts.map(async text=>[text,(await liveSpeech(text))?.spoken]))
 })
 for(const [i,target] of ['minus vier Komma fünf Grad Celsius','minus fünf Komma zwei Prozent',
   'dreißig Kilometer pro Stunde','null null sieben','ah drei','fünfunddreißig Prozent',
   'ersten Mai','uh ess beh','Euro neunundneunzig','Punkt beispiel Punkt','name at beispiel',
   'null eins sieben sechs','minus vier Komma fünf','Hallo! Wie gehts? Schön. Ja.'].entries()){
  assert.ok(forms[i][1].includes(target)&&!forms[i][1].includes('minus minus'),forms[i][0])
 }
 writeFileSync('docs/ghul-sprechformen.json',JSON.stringify(forms,null,1)+'\n')
 const ctc=JSON.parse(readFileSync('docs/ghul-ctc.json','utf8'))
 await ev('window.audioMarks='+JSON.stringify(ctc)+';void 0')
 // Historische Vergleichstafel inklusive der ursprünglichen Zahnzeichnung.
 await ev("$('#legacyTeeth').click()")
 const result=await call(verify)
 await ev("$('#legacyTeeth').click();$('#contact').click()")
 const {sheet,...report}=result
 writeFileSync('ergebnis/vergleich/ghul-lautvergleich.png',Buffer.from(sheet.split(',')[1],'base64'))
 writeFileSync('docs/ghul-bild.json',JSON.stringify(report,null,1)+'\n')
 assert.equal(report.files,30)
 assert.ok(report.contacts>90&&report.open>10&&report.missed.length===0,JSON.stringify(report))
 assert.ok(report.round[1][1]>report.round[1][0]+.1&&report.round[1][3]>.45)
 assert.ok(report.repeat&&report.clock)
 assert.ok(report.width[2][3]<report.width[1][3]-20)
 assert.ok(report.sync>=report.baseline&&report.sync>report.shifted&&report.rest>0&&report.restMax<.1,JSON.stringify(report))
 const trial=await call(async()=>{
  const text='Beim nächsten Mal fahren wir um 14:30 Uhr mit dem Bus. Bitte warte!'
  const style=$('#voiceStyle')
  style.value='klar'
  words.value=text
  words.dispatchEvent(new Event('input'))
  $('#generate').click()
  for(let i=0;i<400&&!$('#ownTrials').children.length;i++)await new Promise(r=>setTimeout(r,40))
  if(active.text!==text||!$('#ownTrials').children.length)throw Error($('#archiveHint').textContent)
  const time=media.currentTime,player=media
  $('#classic').click()
  await new Promise(r=>setTimeout(r,200))
  $('#anticipate').click()
  $('#contour').click()
  $('#contact').click()
  $('#elastic').click()
  $('#pressure').click()
  if(artMode!=='druck'||!$('#phoneme').value.includes('Druck'))throw Error('Druckkurve fehlt')
  $('#legacyTeeth').click()
  $('#legacyTeeth').click()
  const rolling=media===player&&media.currentTime>time&&!media.paused
  media.pause()
  return {text,spoken:active.form.spoken,rolling,duration:media.duration}
 })
 assert.ok(trial.rolling&&trial.spoken.includes('Uhr')&&!trial.spoken.includes('14:30'),JSON.stringify(trial))
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1',base).href)
 await wait('active?.sections?.length&&$("#ownTrials").children.length')
 const replay=await call(async()=>{
  const sel=$('#example')
  sel.value=$('#ownTrials').firstChild.value
  await sel.onchange()
  $('#restart').click()
  await new Promise(r=>setTimeout(r,150))
  const playing=media.currentTime>0
  $('#stop').click()
  const store=await trialDatabase
  store.close()
  indexedDB.deleteDatabase(store.name)
  return {text:active.text,duration:media.duration,playing,stopped:media.paused&&!media.currentTime}
 })
 assert.ok(replay.stopped&&replay.playing&&replay.text===trial.text&&Math.abs(trial.duration-replay.duration)<.0001)
 return {report,trial,replay}
}

async function verify(){
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 const sheet=document.createElement('canvas'),pen=sheet.getContext('2d')
 sheet.width=1060;sheet.height=565
 pen.fillStyle='#141716';pen.fillRect(0,0,sheet.width,sheet.height)
 pen.font='bold 18px Segoe UI'
 const probe={files:0,contacts:0,missed:[],open:0,baseline:0,baselineShifted:0,sync:0,shifted:0,matched:0,rest:0,restMax:0,round:[[],[],[]],width:[[],[],[]],repeat:true,clock:true}
 const entry=$('#example'),style=$('#voiceStyle')
 function mesh(t){
  paint(t)
  const data=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4)
  gl.getBufferSubData(gl.ARRAY_BUFFER,0,data)
  const stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
  const top=new Map()
  let gap=0,n=0,lo=Infinity,hi=-Infinity
  for(let i=0;i<data.length;i+=stride){
   if(data[i+5]<0||Math.abs(data[i+4])>1)continue
   const x=data[i+4]
   if(data[i+5]===0)top.set(x,i)
   else{
    const j=top.get(x)
    const opening=Math.hypot((data[i]-data[j])*canvas.width,(data[i+1]-data[j+1])*canvas.height)
    gap=Math.max(gap,opening)
    if(opening>=1){lo=Math.min(lo,data[i]);hi=Math.max(hi,data[i])}
    n++
   }
  }
  if(n<8||!Number.isFinite(gap))throw Error('Keine Lippenkante')
  mesh.width=Math.round(Math.max(0,hi-lo)*canvas.width)
  return gap
 }
 for(const key of Object.keys(examples)){
  entry.value=key
  for(const name of ['klar','original','hoch','neu']){
   if(name==='neu'&&!['zahlen','einheiten','kuerzel'].includes(key))continue
   style.value=name
   await entry.onchange()
   if(active.style!==name||!$('#archiveHint').textContent.startsWith('Projekt'))throw Error(key+' '+name)
   stopIdle()
   probe.files++
   if($('#heard').hidden||!$('#heardTurbo').textContent)throw Error('Mitschrift fehlt')
   const {sections}=active
   const ref=window.audioMarks['ghul-'+key+(name==='original'?'':'-'+name)]
   // Gleiche Aufnahme, identisches Kriterium. Einmal an extern ermittelten
   // Ankern, einmal absichtlich 180 ms versetzt. Randfälle paarweise auslassen.
   for(const [letter,,at] of ref.contacts){
    const target=at-(letter==='m'?.022:.052)
    if(target<0||target+.18>=media.duration)continue
    probe.matched++
    artMode='alt'
    if(mesh(target)<1)probe.baseline++
    if(mesh(target+.18)<1)probe.baselineShifted++
    artMode='kontur'
    if(mesh(target)<1)probe.sync++
    if(mesh(target+.18)<1)probe.shifted++
   }
   for(const s of sections.slice(1)){
    if(media.speechGain(s.start-.11)===0){
     probe.rest++
     probe.restMax=Math.max(probe.restMax,mesh(s.start-.11))
    }
   }
   for(const [i,s] of sections.entries()){
    if(s.timing!=='piper'||Math.abs(s.start+s.duration-(sections[i+1]?.start??media.duration))>.0001)probe.clock=false
    const {phones}=articulation.track(s.marks)
    for(const ph of phones){
     if(!'MPB'.includes(ph.code))continue
     const t=s.start+Math.max(0,ph.at)
     const gap=mesh(t)
     probe.contacts++
     if(gap>.01)probe.missed.push([key,name,ph.ipa,t,gap])
    }
    const vowel=phones.find(p=>p.code==='A')
    if(vowel)probe.open=Math.max(probe.open,mesh(s.start+vowel.at))
   }
   if(key==='rundung'&&name==='klar'){
    const phones=articulation.track(sections[0].marks).phones.filter(p=>p.code==='S').slice(0,4)
    const player=media
    for(const [mode,button] of ['#classic','#anticipate','#contour'].entries()){
     $(button).click()
     pen.fillStyle='#c0f582'
     pen.fillText(['A · Bisher','B · Vorlauf','C · Kontur'][mode],18,121+mode*165)
     for(const [j,ph] of phones.entries()){
      const t=Math.max(0,ph.at)
      jump(t)
      mesh(t)
      probe.width[mode].push(mesh.width)
      const x=150+j*225
      if(!mode){
       pen.fillStyle='#fff'
       pen.fillText(['Sie','sucht','sieben','Schuhe'][j]+'   /'+ph.ipa+'/   '+Math.round(t*1000)+' ms',x,32)
      }
      pen.drawImage(canvas,446,505,232,144,x,49+mode*165,219,136)
      const round=Number($('#phoneme').value.match(/rund (\d+)/)[1])/100
      probe.round[mode].push(round)
     }
     if(media!==player)probe.clock=false
    }
    const hash=()=>{paint(.36);return canvas.toDataURL()}
    const first=hash()
    paint(.72)
    probe.repeat=first===hash()
   }
  }
 }
 return {...probe,sheet:sheet.toDataURL()}
}
