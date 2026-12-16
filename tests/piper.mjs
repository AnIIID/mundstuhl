import assert from 'node:assert/strict'

export default async ({cdp,goto,click,eval:ev,sleep})=>{
 await goto(process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/')
 for(let i=0;i<100&&!await ev('entry.open');i++)await sleep(50)
 assert.ok(await ev("entry.open&&meshActive&&!words.value&&!media.duration&&!takes.children.length&&typeof paarTest==='undefined'&&!noraProfile.tracks"))
 await click('#loadVoice')
 for(let i=0;i<150&&await ev('entry.open');i++)await sleep(100)
 assert.ok(await ev("piperReady&&voice.value==='piper'"),await ev('entryState.textContent'))
 const {result:{value:results}}=await cdp('Runtime.evaluate',{expression:'('+probe.toString()+')()',userGesture:true,awaitPromise:true,returnByValue:true})
 assert.ok(results.streaming&&results.samples===3&&results.delay===172,JSON.stringify(results))
 return results
}

async function probe(){
 const original=piperCall,start=performance.now()
 let samples=0,firstMs,streaming=false
 piperCall=async text=>{
  const block=await original(text)
  if(++samples===1)firstMs=Math.round(performance.now()-start)
  if(active.piper&&!media.completed&&!media.paused&&media.currentTime>0)streaming=true
  return block
 }
 words.value='Ich lese das jetzt vor. Dein Text entsteht direkt im Browser. Das ist der dritte Satz.'
 document.querySelector('form').requestSubmit()
 while(streamRequest)await new Promise(r=>setTimeout(r,25))
 piperCall=original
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
 const peak=i=>data.indexOf(Math.max(...data.slice(i,i+5000)),i)
 return {firstMs,samples,streaming,delay:(peak(9000)-peak(1000))/48}
}
