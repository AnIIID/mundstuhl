import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

export default async ({cdp,goto,sleep,eval:ev,screenshot})=>{
 const url=new URL('web/ghoul.html?live=1&sprechprobe=1&stelle=sch&stimme=ryan',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/')
 const id='sch-test-'+Date.now()
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
  Object.defineProperty(window,'localStorage',{value:sessionStorage})
  const openTest=indexedDB.open.bind(indexedDB)
  indexedDB.open=()=>openTest('${id}',1)
  const startTest=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.context instanceof AudioContext)this.disconnect()
   startTest.apply(this,args)
  }`})
 async function run(fn){
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+fn.toString()+')()',awaitPromise:true,userGesture:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  return result.value
 }
 await goto(url.href)
 for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(60)
 const report=await run(check)
 assert.equal(report.voices,9)
 assert.ok(report.off&&report.deterministic&&report.silentShort&&report.resume&&report.exhale)
 for(const [width,height] of [[390,844],[1344,880]]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
  await goto(url.href)
  for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(60)
  await sleep(350)
  const ok=await ev("document.querySelector('form').scrollWidth<=document.querySelector('form').clientWidth+1&&$('#generate').getBoundingClientRect().bottom<=innerHeight&&voiceSelect.offsetWidth>0")
  await screenshot('D:/Projekte/mundstuhl/_tools/sch-'+width+'.png')
  assert.ok(ok,'Überlauf '+width)
 }
 report.live=await run(talk)
 assert.equal(report.live[0].voice,'Qwen · Ryan')
 assert.equal(report.live[0].timing,'pairs')
 assert.equal(report.live[1].sound,'|ʃʃʃ')
 assert.equal(report.live[2].sound.match(/ʃ/g).length,3)
 assert.equal(report.live[2].timing,'piper')
 url.searchParams.delete('stimme')
 await goto(url.href)
 for(let i=0;i<160&&!await ev('!!active?.sections?.length&&document.querySelectorAll("#ownTrials option").length===4');i++)await sleep(60)
 report.replay=await run(async ()=>{
  const example=$('#example')
  example.value=$('#ownTrials').children[2].value
  await example.onchange()
  const aligned=active.sections[0].timing==='ctc-ipa'
  const corrected=await media.samples16k()
  example.value=$('#ownTrials').lastChild.value
  await example.onchange()
  const raw=await media.samples16k()
  const same=corrected.length===raw.length&&raw.every((x,j)=>Math.abs(x-corrected[j])<.00001)
  const name=active.voice.name,duration=media.duration
  $('#listen').click()
  await new Promise(r=>setTimeout(r,350))
  const playing=media.currentTime>0&&!media.paused
  $('#stop').click()
  const db=await trialDatabase
  db.close()
  indexedDB.deleteDatabase(db.name)
  return {name,duration,playing,piper:active.piper,aligned,same}
 })
 assert.equal(report.replay.name,report.live[0].voice)
 assert.ok(report.replay.aligned&&report.replay.same&&report.replay.playing&&!report.replay.piper&&Math.abs(report.replay.duration-report.live[0].duration)<.001)
 writeFileSync('docs/ghul-stimme.json',JSON.stringify(report,null,1)+'\n')
 return report
}
async function check(){
 if(voiceSelect.value!=='qwen:ryan'||active.voice.name!=='Qwen · Ryan')throw Error('Einstieg fehlt')
 const r={voices:voiceSelect.querySelectorAll('optgroup option').length,archive:[]}
 for(const key of Object.keys(schTrials)){
  $('#example').value=key
  await $('#example').onchange()
  if(!$('#archiveHint').textContent.startsWith('Projekt'))throw Error(key)
  $('[data-phones="ʃ"]').click()
  if(!$('#phoneme').value.startsWith('ʃ'))throw Error('Standbild '+key)
  r.archive.push([key,media.duration,media.currentTime])
 }
 $('#example').value='sch-ryan'
 await $('#example').onchange()
 jump(1.48)
 const first=render.bones.torso.dy
 $('#speechBreath').click()
 r.off=Math.abs(render.bones.torso.dy-first)>.1
 $('#speechBreath').click()
 jump(.1);jump(1.48)
 r.deterministic=first===render.bones.torso.dy
 r.ryan=[0,1.48,1.7,3.2,3.6].map(t=>[t,+media.breathAt(t).level.toFixed(3)])
 const track=breathTrack()
 const tone=new Float32Array(16000).fill(.1)
 track.append(tone,16000)
 track.append(new Float32Array(1600),16000)
 track.append(tone,16000)
 track.append(new Float32Array(8000),16000)
 track.append(tone,16000)
 r.silentShort=track.at(1.10).air===0
 r.resume=track.at(2.6).level>track.at(2.1).level+.4
 r.exhale=track.at(3.6).level<track.at(2.6).level-.3
 r.levels=[0,1,1.1,2.1,2.6,3.6].map(t=>[t,+track.at(t).level.toFixed(3)])
 jump(0)
 return r
}
async function talk(){
 $('#wordSync').checked=false // Gegenprobe im Direktstream
 const out=[]
 for(const text of ['Schau mal, die Schuhe stehen schon im Schrank.','SCH','Schule, Fisch und Tisch.']){
  if(out.length===2){voiceSelect.value='piper';voiceSelect.onchange()}
  words.value=text
  words.dispatchEvent(new Event('input'))
  $('#generate').click()
  for(let i=0;i<4000&&$('#ownTrials').children.length<=(out.length?out.length+1:0);i++){
   await new Promise(r=>setTimeout(r,50))
   if(!streamRequest&&statusNode.classList.contains('error'))throw Error($('#archiveHint').textContent)
  }
  if(active.text!==text||!media.completed)throw Error('Aufnahme fehlt '+$('#archiveHint').textContent)
  media.pause()
  if(out.length===0){
   const before=await media.samples16k()
   if($('#fitTrial').hidden)throw Error('Tonabgleich fehlt')
   const originalFetch=window.fetch
   let conflict=true
   window.fetch=(url,options)=>{
    if(url==='/align'&&conflict){conflict=false;return Promise.resolve(new Response(null,{status:409}))}
    return originalFetch(url,options)
   }
   try{await $('#fitTrial').onclick({currentTarget:$('#fitTrial')})}finally{window.fetch=originalFetch}
   if(active.sections[0].timing!=='ctc-ipa'||$('#ownTrials').children.length!==2)throw Error($('#archiveHint').textContent)
   const after=await media.samples16k()
   if(before.length!==after.length||!before.every((x,j)=>Math.abs(x-after[j])<.00001))throw Error('Ton beim Abgleich verändert')
   $('#example').value=$('#ownTrials').lastChild.value
   await $('#example').onchange()
  }
  out.push({text,alignedCopyChecked:out.length===0,voice:active.voice.name,duration:media.duration,timing:active.sections[0].timing,
   sound:active.sections.flatMap(s=>s.marks.map(m=>m[1])).join('')})
 }
 return out
}
