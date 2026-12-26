import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {movie} from './ghul-mimik.mjs'
import {test as checkFace} from './ghul-ausdruck.mjs'

export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage});const startAudio=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){if(this.context instanceof AudioContext)this.disconnect();startAudio.apply(this,args)}"})
 const run=async(fn,arg='')=>{
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+fn.toString()+')('+arg+')',userGesture:true,awaitPromise:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  return result.value
 }
 const load=async id=>{
  await goto('http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1&stelle='+id)
  for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(60)
 }
 await load('kontext')
 const report=await run(sceneTest)
 assert.equal(report.scene[1],'mock',JSON.stringify(report))
 assert.equal(report.scene[3],'joy',JSON.stringify(report))
 assert.ok(report.during&&report.explicit&&report.restore)
 if(process.env.MUNDSTUHL_KONTEXT_VIDEO==='1')report.frames=await movie(run,pair,'ghul-kontext',2)
 report.more=await run(extraScenes)
 assert.deepEqual(report.more.neutral,[null,null])
 assert.deepEqual(report.more.danger,['fear','fear'])
 assert.ok(!report.more.rescue&&report.more.trapped)
 assert.ok(report.more.loss.every(mode=>mode==='sad')&&report.more.negation[0]!=='sad'&&report.more.before)
 report.edge=await run(edgeCases)
 assert.ok(report.edge.fallback&&report.edge.stale)
 if(!process.env.MUNDSTUHL_KURZ){
  await load('blick')
  const {contacts,lids,repeat,clock,error}=await run(checkFace,readFileSync('docs/ghul-ctc.json','utf8'))
  Object.assign(report,{contacts,lids,repeat,clock,error})
  assert.ok(repeat&&clock&&!error&&lids.every(l=>l.closed===0&&l.almost===0&&l.open===l.reopened))
  assert.ok(contacts.files===30&&contacts.closed===167&&contacts.touch===126&&contacts.hits>=86&&contacts.matched===113)
  writeFileSync('docs/'+(report.frames?'ghul-kontext':'ghul-kontext-pruefung')+'.json',JSON.stringify(report,null,1)+'\n')
 }
 return report
}
async function sceneTest(){
 const raw=words.value
 if(!raw.startsWith('Du hast die einzige'))throw Error('Testszene fehlt')
 const start=performance.now()
 const scene=await analyzeDraft(raw)
 if(!scene)throw Error('Ollama fehlt '+$('#sceneStatus').textContent)
 const ms=Math.round(performance.now()-start)
 const rules=directionScript(raw).lines.map(l=>l.mode)
 const explicit=directionScript('[wütend] Nein. [ruhig] Ja.', ['joy','sad']).lines.map(l=>l.mode).join()==='angry,'
 let saved
 saveTrial=async take=>{saved=take.scene}
 $('#generate').click()
 for(let n=0;n<600&&!saved;n++)await new Promise(r=>setTimeout(r,60))
 if(!saved)throw Error('Aufnahme fehlt '+statusNode.textContent)
 jump(0)
 const cues=actingCues(active)
 const cue=cues[1]
 const times=[cue.from+.23,cue.peak,cue.until-.34]
 const labels=times.map(t=>watchful(t,t).label)
 const during=labels.every(x=>x.startsWith('Spöttisch'))
 useContext.click()
 const compare=actingCues(active).map(c=>c.mode)
 useContext.click()
 const restore=compare.join()===rules.join()&&actingCues(active).map(c=>c.mode).join()===scene.join()
 return {raw,scene,ms,explicit,rules,restore,during,cues,labels}
}
async function extraScenes(){
 const check=raw=>readScene(directionScript(raw).lines,AbortSignal.timeout(22000))
 const cue=actingCues(active)[3]
 const t=cue.from+.23
 const before=t<cue.at&&watchful(t,t).label.startsWith('Fröhlich')
 return {before,neutral:await check('Sie sucht sieben Schuhe. Schöne Schiffe schwimmen im See.'),
  loss:await check('Unser Hund ist heute Nacht gestorben. Sein Körbchen ist leer.'),
  negation:await check('Ich bin nicht traurig. Ich bin erleichtert.'),
  rescue:await continuesSituation('Das Wasser steigt.','Aber das Boot hat uns erreicht.'),
  trapped:await continuesSituation('Das Wasser steigt.','Wir sitzen hier fest.'),
  danger:await check('Das Wasser steigt. Die Tür geht nicht mehr auf.')}
}
async function edgeCases(){
 const original=window.fetch
 const input=text=>{words.value=text;words.dispatchEvent(new Event('input'));return analyzeDraft(text)}
 try{
  window.fetch=async()=>{throw Error('Testausfall')}
  await input('Es reicht!')
  const fallback=$('#sceneStatus').textContent.includes('Ersatzregeln')&&$('#detected').value.includes('Wütend')
  let resolve
  window.fetch=()=>new Promise(r=>{resolve=r})
  const pending=input('Das war gestern.')
  await input('[traurig] Heute.')
  resolve(Response.json({message:{content:JSON.stringify({s1:{Mimik:'Fröhlich'}})}}))
  await pending
  const stale=$('#detected').value==='Traurig'
  return {fallback,stale}
 }finally{window.fetch=original}
}
function pair(first,end){
 const c=document.createElement('canvas'),pen=c.getContext('2d')
 c.width=1280;c.height=824
 const out=[]
 for(let i=first;i<end;i++){
  const t=Math.min(media.duration,i/25)
  for(const j of [0,1]){
   active.ignoreScene=!j
   actingCache.delete(active)
   $('#leather').checked=!!j
   paint(t,i/25)
   const x=j*640
   pen.drawImage($('#face'),57,69,1008,1166,x,0,640,740)
   pen.fillStyle='#141716';pen.fillRect(x,740,640,84)
   pen.fillStyle=j?'#c0f582':'#e3e7e5'
   pen.font='600 21px Segoe UI'
   pen.fillText((j?'Kontext und Lederjacke':'Textregeln und bisherige Jacke')+'    /    '+actingLabel.value.split(' · ')[0],x+20,774)
   pen.font='18px Segoe UI'
   const n=actingCues(active).findLastIndex(cue=>cue.from<=t)
   const line=directionScript(active.originalText).lines[n]?.line
   if(line&&i/25<media.duration)pen.fillText(line,x+20,805,600)
  }
  out.push(c.toDataURL('image/jpeg',.965))
 }
 return out
}
