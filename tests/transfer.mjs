// browser-script --acc --new --timeout 180000, MUNDSTUHL_URL auf das laufende Studio setzen.
import assert from 'node:assert/strict'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8764/'

export default async ({goto,eval:ev,sleep,click,cdp})=>{
 async function until(expression){
  for(let i=0;i<600;i++){
   if(await ev(expression))return
   await sleep(150)
  }
  throw Error('Zeitüberschreitung bei '+expression)
 }
 await goto(base)
 await until('typeof noraDraw==="function" && noraSound.readyState>=2')
 assert.equal(await ev('filmDialog.open && !noraCanvas.hidden'),true)
 await click('#films .transferLink')
 await until('typeof active!=="undefined" && active && (!$("fieldset").disabled || notice.hasAttribute("data-error"))')
 assert.equal(await ev('notice.hasAttribute("data-error")'),false,await ev('notice.textContent'))
 const report=await ev('('+checkMouth.toString()+')()')
 assert.equal(report.frames,96)
 assert.ok(report.closed>=15 && report.maxClosed<1.6 && report.meanError<2,JSON.stringify(report))
 assert.ok(report.open>35 && report.missed===0,JSON.stringify(report))

 await ev('seek.value=7;seek.dispatchEvent(new Event("input"));void 0')
 await until('!active.video.seeking && $("#clock").value.startsWith("Bild 8 /")')
 const pixels='$("#result").toDataURL()'
 await ev('window.seal='+pixels+';void 0')
 await click('#next')
 await until('!active.video.seeking && +seek.value===8')
 await click('#back')
 await until('!active.video.seeking && +seek.value===7')
 assert.ok(await ev('window.seal==='+pixels))
 await ev(`(()=>{
  window.shown=new Set([0])
  new MutationObserver(()=>shown.add(+seek.value)).observe($('#clock'),{childList:true})
 })()`)
 const pos=await ev('(()=>{active.video.volume=.01;$("#play").scrollIntoView();const b=$("#play").getBoundingClientRect();return {x:b.x+10,y:b.y+10}})()')
 async function toggle(){
  for(const type of ['mousePressed','mouseReleased']){
   await cdp('Input.dispatchMouseEvent',{type,...pos,button:'left',clickCount:1})
  }
 }
 await toggle()
 await sleep(450)
 assert.equal(await ev('active.video.muted || active.video.paused'),false,await ev('notice.textContent'))
 report.elapsed=await ev('active.video.currentTime')
 await until('active.video.ended && +seek.value===95')
 report.updatedFrames=await ev('shown.size')
 assert.ok(report.updatedFrames>=86,JSON.stringify(report))
 await toggle()
 await sleep(500)
 assert.ok(await ev('!active.video.paused && +seek.value<80'),await ev('[notice.textContent,active.video.currentTime,seek.value].join(" ")'))
 await toggle()
 assert.ok(await ev('active.video.paused'))
 await ev('$("#gain").value=0;$("#gain").dispatchEvent(new Event("input"));window.still='+pixels+';void 0')
 await click('#next')
 await until('!active.video.seeking')
 assert.ok(await ev('window.still==='+pixels))
 await ev('$("#gain").value=100')
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
 assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth'))

 // Dateiauswahl mit einem zweiten Film, auch während einer laufenden Analyse.
 await click('#demo')
 await ev(`(async()=>{
  const data=new DataTransfer()
  data.items.add(new File([await (await fetch('../ergebnis/morgen-nora-kontakt.mp4')).blob()],'zweiter.mp4',{type:'video/mp4'}))
  $('#file').files=data.files
  $('#file').dispatchEvent(new Event('change'))
 })()`)
 await until('!$("fieldset").disabled || notice.hasAttribute("data-error")')
 report.file=await ev('notice.textContent')
 assert.match(report.file,/zweiter.mp4 .*206 von 206/)
 return report
}

function checkMouth(){
 const frames=active.frames
 let sum=0,closed=0,maxClosed=0,open=0,missed=0
 for(const [i,f] of frames.entries()){
  paint(i)
  // Nur die gerenderten Pixel erneut vermessen. Ein Sollwert allein prüft keine Mundtextur.
  const actual=measure(tracker.detect($('#result')),512,512).gap
  sum+=Math.abs(actual-f.pose.gap)
  if(f.gap<1.6){
   closed++
   maxClosed=Math.max(maxClosed,actual)
  }
  if(f.gap>=8){
   open++
   if(actual<1.6)missed++
  }
 }
 paint(0)
 return {frames:frames.length,closed,maxClosed,open,missed,meanError:sum/frames.length}
}
