import assert from 'node:assert/strict'

export default async ({cdp,goto,click,eval:ev,sleep})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(new URL('/web/ghoul.html?live=1',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/').href)
 for(let i=0;i<100&&!await ev('!!active');i++)await sleep(50)
 assert.ok(await ev("!studioMode&&!words.value&&!media.duration&&!takes.children.length&&typeof paarTest==='undefined'&&!noraProfile.tracks"))
 await ev("voiceSelect.value='piper';voiceSelect.onchange();void 0")
 const {result:{value:results}}=await cdp('Runtime.evaluate',{expression:'('+probe.toString()+')()',userGesture:true,awaitPromise:true,returnByValue:true})
 assert.ok(results.streaming&&results.samples===3&&results.dry&&results.timing,JSON.stringify(results))
 return results
}

async function probe(){
 const original=piperCall,start=performance.now()
 let samples=0,firstMs,streaming=false
 piperCall=async (...args)=>{
  const block=await original(...args)
  if(++samples===1)firstMs=Math.round(performance.now()-start)
  if(active.piper&&!media.completed&&!media.paused&&media.currentTime>0)streaming=true
  return block
 }
 words.value='Ich lese das jetzt vor. Dein Text entsteht direkt im Browser. Das ist der dritte Satz.'
 document.querySelector('form').requestSubmit()
 while(streamRequest)await new Promise(r=>setTimeout(r,25))
 piperCall=original
 const timing=active.sections.length===3&&active.sections.every(s=>s.timing==='piper'&&s.marks.at(-1)[0]<=s.duration)
 const old=bus
 bus=null
 const ctx=new OfflineAudioContext(1,24000,48000)
 const src=ctx.createBufferSource()
 src.buffer=ctx.createBuffer(1,4800,48000)
 src.buffer.getChannelData(0)[3840]=.5
 src.connect(voiceBus(ctx))
 src.start()
 bus=old
 const data=(await ctx.startRendering()).getChannelData(0)
 return {firstMs,samples,streaming,dry:!data.slice(9000).some(Boolean),timing}

}
