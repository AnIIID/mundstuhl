import assert from 'node:assert/strict'

const text='Die Bewegung wird jetzt entlang der verbundenen Segmente auf die Haut übertragen. Bei Verzweigungen zählt eine Drehung im überlappenden Bereich nur einmal. Als Nächstes ergänze ich die Bedienung und die Rücknahme, damit Du auch eine versehentliche Verbindung schnell lösen kannst.'
export default async ({cdp,goto,eval:ev,sleep})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto((process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/')+'web/ghoul.html')
 for(let i=0;i<100&&await ev('play.disabled||!!busy');i++)await sleep(60)
 assert.ok(await ev('!play.disabled&&$("#syncVoice").checked'))
 await cdp('Runtime.evaluate',{expression:'('+check.toString()+')('+JSON.stringify(text)+');void 0',userGesture:true})
 for(let i=0;i<500&&await ev('!!streamRequest');i++)await sleep(200)
 const report=await ev('('+measure.toString()+')()')
 assert.ok(report.aligned&&report.first&&report.count>200&&report.delta>.05,JSON.stringify(report))
 assert.equal(report.gap,0)
 assert.equal(report.changed,false)
 return report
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
