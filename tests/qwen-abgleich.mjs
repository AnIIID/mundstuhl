import assert from 'node:assert/strict'

const text='Die Bewegung wird jetzt entlang der verbundenen Segmente auf die Haut übertragen. Bei Verzweigungen zählt eine Drehung im überlappenden Bereich nur einmal. Als Nächstes ergänze ich die Bedienung und die Rücknahme, damit Du auch eine versehentliche Verbindung schnell lösen kannst.'
export default async ({cdp,goto,eval:ev,sleep})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto((process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/')+'web/ghoul.html')
 for(let i=0;i<100&&await ev('play.disabled||!!busy');i++)await sleep(60)
 assert.ok(await ev('!play.disabled&&!$("#syncVoice")'))
 await cdp('Runtime.evaluate',{expression:'('+check.toString()+')('+JSON.stringify(text)+');void 0',userGesture:true})
 for(let i=0;i<500&&await ev('!!streamRequest');i++)await sleep(200)
 assert.ok(await ev('window.first&&media.completed&&active.aligned'))
 await ev('media.pause();void 0')
 for(let i=0;i<500&&await ev('!!busy');i++)await sleep(200)
 const report=await ev('('+measure.toString()+')()')
 assert.ok(report.aligned&&report.first&&report.count>200&&report.delta>.05,JSON.stringify(report))
 assert.equal(report.gap,0)
 assert.equal(report.changed,false)
 report.fallback=await ev('('+fallback.toString()+')()')
 assert.ok(report.fallback.estimated&&report.fallback.quick&&report.fallback.underflow,JSON.stringify(report))
 return report
}

async function fallback(){
 // Störungen am Studio und am Puffer ohne zweiten GPU-Lauf simulieren.
 const pcm=btoa(String.fromCharCode(0,20).repeat(8000))
 const msg={pcm,rate:16000}
 const original=window.fetch
 let quick=false
 window.fetch=async (url,...args)=>{
  if(url==='/align')return new Response(null,{status:422})
  if(url==='/qwen')return new Response([msg,msg,{done:true}].map(m=>JSON.stringify(m)+'\n').join(''))
  return original(url,...args)
 }
 try{
  await speakQwen('Probe','qwen:ryan')
  $('#align').click()
  while(busy)await new Promise(resolve=>setTimeout(resolve,10))
  const estimated=!!active.fallback&&!active.aligned&&media.duration===1&&active.marks.at(-1)[0]<=1
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   if(!media.completed)quick=true
   start.apply(this,args)
  }
  await speakQwen('Sofort','qwen:ryan',true)
  media.pause()
  const ctx={currentTime:0,state:'running',createBuffer:(...args)=>audioEngine.createBuffer(...args),
   createBufferSource:()=>({connect(){},start(){},stop(){},playbackRate:{}})}
  const player=pcmPlayer(ctx,2)
  player.append(msg)
  await player.play()
  ctx.currentTime=.8
  const before=player.currentTime
  player.append(msg)
  const underflow=player.currentTime===before&&before===.5
  return {estimated,quick,underflow}
 }finally{window.fetch=original}
}
function check(text){
 const start=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(...args){
  if(this.context instanceof AudioContext){
   window.first??=!!active.aligned&&media.completed
   this.disconnect()
  }
  start.apply(this,args)
 }
 speakQwen(text,'qwen:ryan')
}
function measure(){
 if(!active.aligned)return {error:active.fallback||statusNode.textContent}
 const duration=media.duration
 const estimate=liveTrack(active.text,active.voice)
 const times=estimate.marks.filter(m=>m[1]!=='|').map(m=>m[0]*media.speechEnd/(estimate.media.duration-.22))
 const marks=active.marks.filter(m=>m[1]!=='|')
 const delta=Math.max(...marks.map(([t],i)=>Math.abs(t-times[i])))
 const gestures=active.gestures
 jump(duration*.75)
 jump(duration)
 return {first:window.first,aligned:active.aligned,count:marks.length,duration,delta,
  pauses:active.quiet.length,gap:speechPose(active,duration).gap,changed:gestures!==active.gestures}
}
