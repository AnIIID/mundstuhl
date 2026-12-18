import assert from 'node:assert/strict'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'
export default async ({cdp,goto,eval:ev,sleep,select,click,fill})=>{
 const until=async (expr,ms=12000)=>{
  const end=Date.now()+ms
  while(Date.now()<end){
   if(await ev('!!('+expr+')'))return
   await sleep(60)
  }
  throw Error(expr+' · '+await ev('[statusNode.textContent,$("#voiceHint").textContent].join(" / ")'))
 }
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(base+'web/ghoul.html')
 await until('!play.disabled')
 assert.equal(await ev('voiceSelect.querySelectorAll("optgroup option").length'),9)
 await select('#voice','qwen:ryan')
 await until('$("#voiceHint").textContent.includes("lokal bereit")',65000)
 await ev(`window.log=[]
 const originalStart=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(...args){
  const samples=this.buffer.getChannelData(0)
  log.push([Math.round(performance.now()-window.t0),Math.max(...samples.map(Math.abs)),active.voice.name,!!streamRequest])
  if(!(this.context instanceof OfflineAudioContext))this.disconnect()
  originalStart.apply(this,args)
 };void 0`)
 const initial=await ev('$("#takes").children.length')
 await fill('#words','Dieser Entwurf bleibt stehen.')
 await ev('window.t0=performance.now();$("#audition").click();void 0')
 await until('media.bufferedTime>0 && media.currentTime>.06 && !media.completed')
 assert.equal(await ev('words.value'),'Dieser Entwurf bleibt stehen.')
 const first=await ev('log[0]')
 await select('#voice','qwen:vivian')
 await fill('#words','Guten Morgen, wie geht es dir heute?')
 await ev('window.t0=performance.now();$("#generate").click();void 0')
 await until('active.voice?.name.includes("Vivian")&&!media.paused&&media.currentTime>.05&&$(".spoken")')
 const second=await ev('log.find(x=>x[2].includes("Vivian"))')
 await until('media.completed&&!streamRequest')
 const result=await ev('({firstBlock:log[0],duration:media.duration,peak:Math.max(...log.map(x=>x[1])),blocks:log.length,buttons:$("#takes").children.length})')
 assert.ok(result.duration>1&&result.peak>.01&&result.blocks>3&&first[3]&&second[3])
 assert.equal(result.buttons,initial+1)
 await ev('jump(.5);void 0')
 assert.ok(await ev('media.currentTime===.5 && media.paused'))
 await click('#play')
 await until('media.currentTime>.6')
 await until('media.ended&&media.paused')
 return {first,second,...result}
}