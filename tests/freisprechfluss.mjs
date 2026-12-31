import assert from 'node:assert/strict'

// Die private OBS-Aufnahme bleibt außen vor. Die Testspur hat eine stark
// unterschätzte Dauer sowie eine echte Pause.
export default async function({cdp,goto,sleep,eval:ev}){
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/').href)
 for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(50)
 const {result,exceptionDetails}=await cdp('Runtime.evaluate',{
  expression:'('+probe.toString()+')()',awaitPromise:true,userGesture:true,returnByValue:true})
 assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
 const r=result.value
 assert.deepEqual(r.times,[0,.08,.54,.79,1.34])
 assert.ok(r.vowel>6&&r.late>5&&r.unmarked>2,JSON.stringify(r))
 assert.ok(r.mbp<.1&&r.silence<.1,JSON.stringify(r))
 assert.ok(r.frames>=6&&r.afterStop===0,JSON.stringify(r))
 return r
}

async function probe(){
 const ctx=audioEngine??=new AudioContext()
 await ctx.resume()
 const player=pcmPlayer(ctx,0,true)
 const samples=Float32Array.from({length:32000},(_,i)=>
  i>14720&&i<19200?0:.12*Math.sin(i*2*Math.PI*180/16000))
 player.addBuffer(samples,16000,true)
 player.seal()
 const old=[[0,'|'],[.08,'d','T'],[.17,'a','A'],[.22,'m','M'],[.29,'a','A']]
 const fitted=old.map(([, ...rest],i)=>[[0,.09,.54,.79,1.34][i],...rest])
 const marks=liveMarks(old,fitted,.37)
 const section={start:0,marks,cues:[[2,'X']],duration:2,timing:'live-ctc',part:'Dama'}
 activate({...liveTrack(section.part,{name:'Probe'}),media:player,sections:[section],qwen:true,conversation:true})
 stopIdle()
 let gap,frames=0
 const draw=render
 render=Object.assign(function(n,p,...args){
  gap=p.gap
  frames++
  return draw(n,p,...args)
 },draw)
 const measure=t=>{paint(t);return +gap.toFixed(2)}
 const report={times:marks.map(m=>m[0]),vowel:measure(.52),late:measure(1.33),
  mbp:measure(.768),silence:measure(1.06)}
 // Noch kein Tonabgleich. Die geschätzten Marken sind alle abgelaufen.
 section.marks=old
 section.cues=[[2,'X']]
 report.unmarked=measure(1.55)
 const raf=window.requestAnimationFrame
 const bus=voiceBus
 try{
  // Bei ausgefallenen Bildterminen muss die Medienuhr weiter antreiben.
  window.requestAnimationFrame=()=>0
  voiceBus=()=>{const mute=ctx.createGain();mute.gain.value=0;mute.connect(ctx.destination);return mute}
  frames=0
  await player.play()
  await new Promise(resolve=>setTimeout(resolve,750))
  report.frames=frames
  player.pause()
  await new Promise(resolve=>setTimeout(resolve,160))
  report.afterStop=frames-report.frames
 }finally{
  player.pause()
  window.requestAnimationFrame=raf
  voiceBus=bus
  render=draw
 }
 return report
}
