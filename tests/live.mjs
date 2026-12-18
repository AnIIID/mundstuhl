// Im isolierten Chrome nach dem Laden die Verbindung des Test-Tabs trennen.
import assert from 'node:assert/strict'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'
export default async ({goto,eval:ev,sleep,fill,cdp} )=>{
 const until=async expr=>{
  for(let i=0;i<100;i++){
   if(await ev('!!('+expr+')'))return
   await sleep(50)
  }
  throw Error(expr+' · '+await ev('JSON.stringify([statusNode.textContent,window.events])'))
 }
 const enter=async()=>{
  for(const type of ['keyDown','keyUp']){
   await cdp('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13})
  }
 }
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(base+'web/ghoul.html')
 await until('!play.disabled&&localVoices().length')
 assert.equal(await ev('$("#generate").textContent.trim()'),'Abschicken')
 const voices=await ev('localVoices().map(v=>v.name)')
 // Direkt aus einem noch ladenden Video in eine Live-Äußerung wechseln.
 await ev('$("#takes button:nth-child(3)").click();void 0')
 await until('statusNode.textContent.startsWith("Gesicht ·")')
 assert.ok(await ev('busy&&!$("#generate").disabled'))
 await cdp('Network.enable',{})
 await cdp('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
 await ev('('+instrument.toString()+')()')
 await fill('#words','Hallo André! Wie geht es dir?')
 const pos=await ev('(()=>{const r=$("#generate").getBoundingClientRect();return {x:r.x+10,y:r.y+10}})()')
 for(const type of ['mousePressed','mouseReleased']){
  await cdp('Input.dispatchMouseEvent',{type,...pos,button:'left',clickCount:1})
 }
 await until('events[0]?.words.length>=2')
 assert.ok(await ev('!busy&&!navigator.onLine&&active.voice&&active.text.startsWith("Hallo")'))
 await until('seen.includes("André")')
 assert.ok(await ev('seen.includes("Hallo")&&openings.size>2&&$("#pairs").children.length>0'))
 await ev('$("#nora").click();voiceSelect.value=localVoices().at(-1).voiceURI;voiceSelect.onchange();words.focus()')
 await fill('#words','Grüße aus Köln, wir testen die neue Stimme.')
 await enter()
 await until('events[1]?.words.length>=2')
 assert.equal(await ev('events[1].voice'),voices.at(-1))
 assert.ok(await ev('isNora&&!media.paused&&active.text.startsWith("Grüße")&&!statusNode.classList.contains("error")'))
 await ev('play.click();void 0')
 assert.ok(await ev('media.paused'))
 await ev('$("#transcript button:nth-of-type(3)").click();void 0')
 assert.equal(await ev('$(".spoken")?.textContent'),'Köln')
 await ev('play.click();void 0')
 await until('events[2]?.words.length')
 assert.ok(await ev('events[2].text.startsWith("Köln")'))
 await ev('$("#speed").value="1.5";$("#speed").onchange();void 0')
 await until('events[3]?.words.length')
 assert.equal(await ev('events[3].rate'),1.5)
 await ev('words.value="Ende.";$("#generate").click();void 0')
 await until('events[4]?.words.length&&media.ended')
 assert.ok(await ev('media.paused&&!$(".spoken")&&$("#play").getAttribute("aria-label")==="Abspielen"'))
 assert.equal(await ev('requests'),0)
 // Eine entfernte Stimme darf bei leerer lokaler Liste nie zum Einsatz kommen.
 await ev(`speechSynthesis.getVoices=()=>[{name:"Cloud",voiceURI:"remote",localService:false,lang:"de-DE"}]
 speechSynthesis.dispatchEvent(new Event('voiceschanged'))
 $("#generate").click();void 0`)
 assert.ok(await ev('events.length===5&&requests===0&&statusNode.textContent.includes("Keine lokale")'))
 await ev('voiceSelect.value="qwen:serena";$("#generate").click();void 0')
 await until('!busy&&statusNode.textContent.includes("Studio-Server nicht erreichbar")')
 return ev('({offline:!navigator.onLine,voices:events.map(e=>e.voice),start:events.map(e=>e.start),firstWord:events.map(e=>e.words[0]),seen,openings:openings.size})')
}

function instrument(){
 window.requests=0
 window.events=[]
 window.seen=[]
 window.openings=new Set()
 const send=window.fetch
 window.fetch=(...args)=>{window.requests++;return send(...args)}
 const speak=speechSynthesis.speak.bind(speechSynthesis)
 let t
 document.addEventListener('submit',()=>{t=performance.now()},true)
 speechSynthesis.speak=u=>{
  const event={text:u.text,voice:u.voice.name,rate:u.rate,words:[]}
  events.push(event)
  u.volume=.01
  const start=t??performance.now()
  t=null
  u.addEventListener('start',()=>event.start=Math.round(performance.now()-start))
  u.addEventListener('boundary',e=>{
   if(e.name==='word')event.words.push(Math.round(performance.now()-start))
  })
  speak(u)
 }
 // Beim Figurenwechsel braucht das Rig auch die Methoden des Renderers.
 render=new Proxy(render,{apply(draw,self,args){
  if(active.voice)openings.add(Math.round(args[1].gap))
  return Reflect.apply(draw,self,args)
 }})
 setInterval(()=>{
  const word=$('.spoken')?.textContent
  if(active.voice&&word&&seen.at(-1)!==word)seen.push(word)
 },20)
}
