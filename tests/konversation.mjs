import assert from 'node:assert/strict'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'

export default async ({cdp,goto,eval:ev,sleep,click})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 const wait=async expr=>{
  for(let i=0;i<150;i++){
   if(await ev('!!('+expr+')'))return
   await sleep(60)
  }
  throw Error(expr)
 }
 await goto(new URL('web/ghoul.html?aufnahme=DiegoGNM',base).href)
 await wait('active?.lab?.gnm&&!busy')
 await click('#conversation')
 await wait('!studioMode&&active&&!$("#generate").disabled')
 const sizes=[]
 for(const width of [1440,768,390,320]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height:800,deviceScaleFactor:1,mobile:false})
  const fits=await ev(`(()=>{
   const rect=s=>$(s).getBoundingClientRect()
   const w=rect('#words'),p=rect('.stage'),t=rect('#transport')
   return (innerWidth>700?w.x>=p.right:w.y>=t.bottom)&&t.y>=p.bottom-1&&
     w.width>100&&w.height>75&&rect('#generate').bottom<=innerHeight+1&&
     !rect('#inspector').width&&!rect('#library').width&&!rect('#gazeControl').width&&
     ['header','#transport','form'].every(s=>$(s).scrollWidth<=$(s).clientWidth+1)
  })()`)
  assert.ok(fits,'Layout '+width)
  sizes.push(width)
 }
 await cdp('Emulation.clearDeviceMetricsOverride')
 const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+longText.toString()+')()',userGesture:true,awaitPromise:true,returnByValue:true})
 assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
 const r=result.value
 assert.ok(r.duration>40&&r.parts===45&&r.size>1000&&r.stream&&r.clock&&r.stopped&&r.replaced&&r.contacts>30&&r.leaks===0,JSON.stringify(r))
 let eric
 if(process.env.MUNDSTUHL_ERIC==='1'){
  const run=await cdp('Runtime.evaluate',{expression:'('+streamEric.toString()+')()',userGesture:true,awaitPromise:true,returnByValue:true})
  assert.ok(!run.exceptionDetails,run.exceptionDetails?.exception?.description)
  eric=run.result.value
  assert.ok(eric.startsEarly&&eric.size>500&&eric.requests===11&&eric.pairs&&eric.duration>10,JSON.stringify(eric))
 }
 await click('#experiments')
 await click('#experimentsMenu a[href*="haut=3"]')
 await wait('studioMode&&meshActive&&!busy')
 return {sizes,...r,eric}
}

async function streamEric(){
 $('#wordSync').checked=false // Gegenprobe im Direktstream
 const text=('Morgen früh fahren wir gemeinsam mit dem Zug nach München. Beim Bäcker kaufen wir fünf frische Brötchen und einen Kaffee. ').repeat(5)+'Am Abend sind wir wieder da.'
 const original=window.fetch
 const parts=[]
 window.fetch=(url,options)=>{
  if(url==='/align')throw Error('Unerwarteter Tonabgleich')
  if(url==='/qwen')parts.push(JSON.parse(options.body).text)
  return original(url,options)
 }
 voiceSelect.value='qwen:eric'
 voiceSelect.onchange()
 words.value=text
 const start=performance.now()
 $('form').requestSubmit()
 while(streamRequest&&!active.voice.name.includes('Eric'))await new Promise(r=>setTimeout(r,20))
 const firstMs=Math.round(performance.now()-start)
 const startsEarly=!!streamRequest&&!media.completed
 while(streamRequest)await new Promise(r=>setTimeout(r,100))
 const duration=media.duration
 $('#stop').click()
 const pairs=active.sections.length===11&&active.sections.every(s=>s.timing==='pairs')
 if(parts.filter(Boolean).join(' ')!==text)throw Error('Sprechtext unvollständig')
 return {size:text.length,firstMs,startsEarly,requests:parts.filter(Boolean).length,pairs,duration}
}

async function longText(){
 const orig=AudioBufferSourceNode.prototype.start
 let stream=false
 AudioBufferSourceNode.prototype.start=function(...args){
  this.disconnect()
  if(!media.completed)stream=true
  orig.apply(this,args)
 }
 const sentence='Mia bringt fünf bunte Blumen zum Marktplatz. '
 const text=sentence.repeat(45).trim()
 words.value=text
 words.dispatchEvent(new Event('input'))
 const size=words.value.length
 await speakQwen(text,'piper',true)
 if(!active.sections)throw Error(statusNode.textContent)
 const {sections}=active
 const duration=media.duration
 const clock=sections.every((s,i)=>s.timing==='piper'&&s.marks.at(-1)[0]<s.duration&&
  Math.abs(s.start+s.duration-(sections[i+1]?.start??duration))<1e-6)
 let contacts=0,leaks=0
 for(const s of sections){
  for(const {at,code} of lautRig.phonemes(s.marks)){
   if(!'MPB'.includes(code)||at<0)continue
   const p=speechPose(s,at)
   articulation.apply(learner.model,s,p,at)
   articulation.soften(learner.model,s,p,at)
   contacts++
   if(p.gap!==0)leaks++
  }
 }
 jump(sections.at(-1).start+.1)
 play.click()
 $('#stop').click()
 const stopped=media.paused&&media.currentTime===0
 const pending=speakQwen(text,'piper',true)
 await new Promise(resolve=>setTimeout(resolve,35))
 await speakQwen('Bis bald.','piper',true)
 await pending
 const replaced=active.text==='Bis bald.'&&media.completed&&!streamRequest&&active.sections.length===1
 $('#stop').click()
 return {duration,size,parts:sections.length,stream,clock,contacts,leaks,stopped,replaced}
}
