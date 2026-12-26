import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

export default async ({cdp,goto,sleep,eval:ev})=>{
 const text=readFileSync('tests/glatthaut.txt','utf8').trim()
 const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/'
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
  Object.defineProperty(window,'localStorage',{value:sessionStorage})
  const openTest=indexedDB.open.bind(indexedDB)
  indexedDB.open=()=>openTest('glatthaut-${Date.now()}',1)
  const orig=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.context instanceof AudioContext)this.disconnect()
   orig.apply(this,args)
  }`})
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1&stimme=ryan',base).href)
 for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(60)
 const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+test.toString()+')('+JSON.stringify(text)+')',userGesture:true,awaitPromise:true,returnByValue:true})
 assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
 const report=result.value
 writeFileSync('docs/ghul-glatthaut-live.json',JSON.stringify(report,null,1)+'\n')
 assert.ok(report.same&&report.startsEarly&&report.monotone&&report.complete&&report.aligned===report.count,JSON.stringify(report))
 return report
}

async function test(text){
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 if(voiceSelect.value!=='qwen:ryan'||!$('#wordSync').checked||$('#syncRow').hidden)throw Error('Stimme oder Tonabgleich fehlt')
 const then=performance.now()
 const run=speakQwen(text,voiceSelect.value,true,then)
 while(streamRequest&&active.text!==text)await wait(40)
 const firstMs=Math.round(performance.now()-then)
 const startsEarly=!!streamRequest&&!media.completed&&active.sections.length===1
 await run
 if(!media.completed||active.text!==text)throw Error(statusNode.textContent)
 const {sections}=active
 const complete=sections.map(s=>s.part).join(' ')===text
 const aligned=sections.filter(s=>s.timing==='ctc-ipa').length
 const monotone=sections.every((s,i)=>s.marks.every(([t],j)=>t>=0&&t<=s.duration+.001&&(!j||t>=s.marks[j-1][0]))&&
  Math.abs(s.start+s.duration-(sections[i+1]?.start??media.duration))<.0001)
 const stoppedAt=media.currentTime
 const duration=media.duration
 media.pause()
 for(let i=0;i<200&&!$('#ownTrials').children.length;i++)await wait(50)
 const before=await media.samples16k()
 await $('#example').onchange()
 const after=await media.samples16k()
 const same=before.length===after.length&&before.every((x,i)=>Math.abs(x-after[i])<.00001)&&
  JSON.stringify(active.sections.map(s=>s.marks))===JSON.stringify(sections.map(s=>s.marks))
 for(const s of sections.filter(s=>s.part.includes('Zeit')).reverse())jump(s.start+.12)
 const db=await trialDatabase
 db.close()
 indexedDB.deleteDatabase(db.name)
 return {count:sections.length,aligned,firstMs,startsEarly,monotone,duration,stoppedAt,complete,same,
  fallback:sections.filter(s=>s.timing!=='ctc-ipa').map(s=>s.part)}
}
