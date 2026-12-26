import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

export default async ({cdp,goto,sleep,eval:ev} )=>{
 const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/'
 const url=new URL('web/ghoul.html?live=1&sprechprobe=1&stimme=ryan&stelle=zeit',base)
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
  Object.defineProperty(window,'localStorage',{value:sessionStorage})
  const openTest=indexedDB.open.bind(indexedDB)
  indexedDB.open=()=>openTest('kopie-${Date.now()}',1)
  const orig=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.context instanceof AudioContext)this.disconnect()
   orig.apply(this,args)
  }`})
 await goto(url.href)
 for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(60)
 const sizes=[]
 for(const [width,height] of [[390,844],[1344,880]]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
  await sleep(180)
  sizes.push(await ev(`[innerWidth,$('#generate').getBoundingClientRect().bottom,innerHeight,$('form').scrollWidth-$('form').clientWidth]`))
 }
 const path='ergebnis/vergleich/ghul-glatthaut-ryan'
 const info=JSON.parse(readFileSync(path+'.json'))
 const audio=readFileSync(path+'.wav').subarray(44).toString('base64')
 const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+test.toString()+')('+JSON.stringify(info)+','+JSON.stringify(audio)+')',userGesture:true,awaitPromise:true,returnByValue:true})
 assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
 const r=result.value
 assert.ok(r.same&&r.aligned&&r.trials===2&&r.original&&r.clicks&&r.preview&&r.fallback&&r.cancelled,JSON.stringify(r))
 assert.ok(sizes.every(([,bottom,h,overflow])=>bottom<=h&&overflow<=1),JSON.stringify(sizes))
 return {sizes,...r}
}
async function test(info,audio){
 const preview=words.value.split(/\bZeit\b/).length===3&&voiceSelect.value==='qwen:ryan'
 const samples=Float32Array.from(new Int16Array(Uint8Array.from(atob(audio),c=>c.charCodeAt(0)).buffer),x=>x/32768)
 const store=await trialStore('readwrite')
 const key='test original'
 await readTrial(store.add({...info,style:'klar',samples},key))
 const example=$('#example')
 $('#ownTrials').append(new Option('Original',key))
 example.value=key
 await example.onchange()
 if($('#fitTrial').hidden)throw Error('Kein Abgleich')
 await $('#fitTrial').onclick({currentTarget:$('#fitTrial')})
 const aligned=active.sections.every(s=>s.timing==='ctc-ipa')
 const trials=$('#ownTrials').children.length
 const after=await media.samples16k()
 const same=samples.length===after.length&&samples.every((v,i)=>Math.abs(v-after[i])<.00001)
 const jumps=[...document.querySelectorAll('#spoken button')].filter(b=>b.textContent==='Zeit').map(b=>{
  b.click()
  const t=media.currentTime
  media.pause()
  return t
 })
 const clicks=jumps.length===2&&Math.abs(jumps[0]-6.46)<.08&&Math.abs(jumps[1]-18.887)<.08
 example.value=key
 await example.onchange()
 const original=active.sections.every(s=>s.timing==='pairs')
 const previous=window.fetch
 const first=info.sections[0]
 const clip=audio.slice(0,4*Math.floor(first.duration*32000/6)*2)
 let pending
 const finish=new Promise(resolve=>pending=resolve)
 let hold=false
 window.fetch=async(url,options)=>{
  if(url==='/qwen')return new Response(JSON.stringify({pcm:clip,rate:16000})+'\n{"done":true}\n')
  if(url==='/align'){
   if(hold){pending();await new Promise(r=>options.signal.addEventListener('abort',r,{once:true}))}
   return new Response(null,{status:422})
  }
  return previous(url,options)
 }
 saveTrial=async()=>{}
 await speakQwen(first.part,'qwen:ryan',true)
 const fallback=active.sections[0].timing==='pairs'&&$('#voiceHint').textContent.includes('geschätzt')
 const before=active
 hold=true
 const job=speakQwen(first.part,'qwen:ryan',true)
 await finish
 $('#stop').click()
 await job
 const cancelled=active===before&&media.paused&&!streamRequest
 window.fetch=previous
 const db=await trialDatabase
 db.close()
 indexedDB.deleteDatabase(db.name)
 return {same,aligned,original,clicks,jumps,trials,preview,fallback,cancelled}
}
