import assert from 'node:assert/strict'

// Das Studio bleibt lokal. Auch bei eingerichtetem Zugang kein echter Anbieteraufruf.
export default async ({cdp,goto,eval:ev,sleep,select,click,fill,screenshot})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:'('+mock.toString()+')()'})
 const url=new URL('web/ghoul.html?live=1&sprechprobe=1&figur=ghulfrau&stelle=charakter',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/')
 const wait=async expr=>{
  for(let i=0;i<200;i++){
   if(await ev('!!('+expr+')'))return
   await sleep(50)
  }
  throw Error(expr+' '+await ev("$('#roleResult').textContent"))
 }
 const trial=async mode=>{
  await ev('window.mode='+JSON.stringify(mode))
  await click('#testRole')
  await wait('!roleTrial')
  return ev("$('#roleResult').textContent")
 }
 await goto(url.href,{until:'#dialogModel'})
 await wait('!$("#microphone").disabled')
 const voice=await ev('voiceSelect.value')
 await select('#dialogModel','google/gemma-4-31b-it:free')
 await fill('#characterPrompt','Du bist Mira. Rede wie eine Seefahrerin.')
 await select('#answerLength','2')
 assert.match(await trial('ok'),/lokal.*\nLokal hier/)
 assert.equal(await ev('cloud.length'),0)
 await click('#allowDialog')
 await click('#favoriteModel')
 await click('#shareMemory')
 await click('#earlyDialog')
 await click('#rescueVoice')
 await select('#hairMode','air')
 await click('#initiative',{until:'#chatPanel:popover-open'})
 await select('#chatRate','often')
 await click('#chatAuto')
 await click('#chatFace')
 await ev("$('#chatPanel').hidePopover()")
 await goto(url.href,{until:'#dialogModel'})
 await wait('!$("#microphone").disabled')
 assert.ok(await ev(`dialogSelection()==='google/gemma-4-31b-it:free'&&$('#earlyDialog').checked&&$('#shareMemory').checked&&
  $('#favoriteModel').getAttribute('aria-pressed')==='true'&&$('#rescueVoice').checked&&$('#hairMode').value==='air'&&
  $('#chatRate').value==='often'&&$('#chatAuto').checked&&$('#chatFace').checked`))
 await ev("$('#chatAuto').click();$('#chatFace').click()")
 await select('#dialogModel','qwen3:8b')
 await click('#recallModel')
 assert.ok(await ev("$('#allowDialog').checked&&$('#earlyDialog').checked"))
 await ev("$('#fiete').click()")
 await wait("avatarIds[avatarIndex]==='fiete'")
 assert.ok(await ev("!$('#allowDialog').checked&&$('#recallModel').hidden&&!$('#chatAuto').checked"))
 await goto(new URL('/web/ghoul.html?live=1&sprechprobe=1&stelle=charakter',url).href,{until:'#dialogModel'})
 await wait('!$("#microphone").disabled')
 assert.equal(await ev('avatarIds[avatarIndex]'),'fiete')
 await ev("$('#ghulfrau').click()")
 await wait("avatarIds[avatarIndex]==='ghulfrau'")
 const good=await trial('ok')
 assert.match(good,/Gemma.*\nMoin! Der Anker sitzt\.$/)
 assert.equal(await ev('cloud.length'),1)
 assert.ok(await ev("cloud[0].messages[0].content.startsWith('Du bist Mira.')&&!JSON.stringify(cloud).includes('no_think')"))
 assert.equal(await ev('voiceSelect.value'),voice)
 for(const width of [390,320]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false})
  await sleep(100)
  assert.ok(await ev("document.querySelector('form').scrollWidth<=document.querySelector('form').clientWidth+1"))
  if(width===390)await screenshot('D:/Projekte/mundstuhl/_tools/rollenprobe.png')
 }
 await cdp('Emulation.clearDeviceMetricsOverride')
 assert.match(await trial('429'),/Anfragelimit.*\nLokal hier/)
 assert.match(await trial('shared'),/Anbieter ausgelastet.*\nLokal hier/)
 assert.match(await trial('bad'),/Unlesbare Antwort.*\nLokal hier/)
 assert.match(await trial('cut'),/\nMoin!$/)
 await ev("window.mode='hang'")
 await click('#testRole')
 await click('#testRole')
 await wait('window.aborted')
 assert.equal(await ev("$('#roleResult').textContent"),'')
 await select('#dialogModel','google/gemma-4-26b-a4b-it:free')
 assert.equal(await ev("$('#allowDialog').checked"),false)
 await click('#allowDialog')
 await ev("window.mode='ok';window.cloud=[];window.testLines=[];speakQwen=(...args)=>{testLines.push(args[0])};true")
 await cdp('Runtime.evaluate',{expression:"$('#microphone').click()",userGesture:true})
 await wait('window.ear?.onmessage')
 await ev("emit('ready');emit('start');emit('partial','Hallo?');emit('draft','Hallo?');emit('resume');emit('draft','Hallo Mira!')")
 assert.equal(await ev('cloud.length'),0)
 await ev("emit('end')")
 await wait('testLines.length')
 assert.equal(await ev('cloud.length'),1)
 assert.equal(await ev('cloud[0].messages.at(-1).content'),'Hallo Mira!')
 assert.equal(await ev('cloud[0].model'),'google/gemma-4-26b-a4b-it:free')
 assert.equal(await ev('testLines[0]'),'Moin!')
 await click('#microphone')
 await click('#earlyDialog')
 await ev(`window.heard=[]
  speakQwen=async (...args)=>{
   const turn=args.at(-1)
   await turn.release
   if(!turn.signal.aborted)heard.push(turn.input)
  }
  window.ear=null`)
 await cdp('Runtime.evaluate',{expression:"$('#microphone').click()",userGesture:true})
 await wait('window.ear?.onmessage')
 await ev("emit('ready');emit('start');emit('partial','Eine?');emit('draft','Eine Pause.',false)")
 assert.equal(await ev('cloud.length'),1)
 await ev("emit('resume');emit('draft','Eine Pause bitte.',true)")
 await wait('cloud.length===2')
 assert.deepEqual(await ev('heard'),[])
 await ev("emit('resume');emit('draft','Eine Pause bitte erst morgen.',true)")
 assert.equal(await ev('cloud.length'),2)
 await ev("emit('end')")
 await wait('heard.length')
 assert.deepEqual(await ev('heard'),['Eine Pause bitte erst morgen.'])
 await ev("emit('start');emit('draft','Eine gute Fahrt!',true)")
 await wait('cloud.length===4')
 await ev("emit('end')")
 await wait('heard.length===2')
 assert.equal(await ev('cloud.length'),4)
 assert.ok(await ev("$('#callStatus').hidden"))
 await click('#microphone')
 // Nach dem ersten Satz darf kein zweiter Sprecher einsetzen.
 const deadlines=await ev(`(async()=>{
  const results=[]
  for(const kind of ['hang','tail']){
   window.mode=kind
   const before=performance.now(),words=[]
   for await(const reply of dialogueLines([],'Wie spät ist es?',new AbortController().signal,null,()=>{},dialogSelection(),()=>{}))words.push(reply.text)
   results.push({kind,words,ms:Math.round(performance.now()-before)})
  }
  return results
 })()`)
 assert.deepEqual(deadlines.map(d=>d.words),[['Lokal hier.'],['Moin!']])
 assert.ok(deadlines[0].ms<4500&&deadlines[1].ms<3500,JSON.stringify(deadlines))
 await click('#fastDialog')
 await ev(`window.ear=null;window.aborted=false;window.mode='hang';window.answers=[]
  speakQwen=async (...args)=>{
   const turn=args.at(-1)
   await turn.release
   if(!turn.signal.aborted)answers.push(args[0])
  }`)
 await cdp('Runtime.evaluate',{expression:"$('#microphone').click()",userGesture:true})
 await wait('window.ear?.onmessage')
 await ev("emit('ready');emit('start');emit('draft','Wie spät ist es?',true);emit('end')")
 await wait('window.aborted&&answers.length')
 assert.deepEqual(await ev('answers'),['Lokal hier.'])
 await ev("window.mode='ok';emit('start');emit('draft','Wie spät ist es?',true);emit('end')")
 await wait('answers.length===2')
 assert.deepEqual(await ev('answers'),['Lokal hier.','Moin!'])
 await click('#microphone')
 await click('#allowDialog')
 assert.ok(await ev("$('#earlyChoice').hidden&&!$('#earlyDialog').checked&&!$('#fastDialog').checked"))
 await goto(url.href,{until:'#dialogModel'})
 await wait('!$("#microphone").disabled')
 assert.equal(await ev("$('#dialogModel').value"),'google/gemma-4-26b-a4b-it:free')
 assert.equal(await ev("$('#allowDialog').checked"),false)
 // Auf älteren Text darf genau die freigegebene Figur mit diesem Modell zugreifen.
 await ev(`openMemory('ghulfrau',true,true).record('Ich heiße Marlene.','Hallo!')
  $('#allowDialog').click()
  window.mode='ok';window.played=[]
  speakQwen=async (...args)=>{await args.at(-1).release;played.push(args[0])}`)
 for(const send of [false,true]){
  if(send)await click('#shareMemory')
  await ev('window.ear=null;played.length=0;cloud.length=0')
  await cdp('Runtime.evaluate',{expression:"$('#microphone').click()",userGesture:true})
  await wait("window.ear?.onmessage")
  await ev("emit('ready');emit('start');emit('draft','Wie heiße ich?');emit('end')")
  await wait('played.length')
  assert.equal(await ev("JSON.stringify(cloud.at(-1)).includes('Marlene')"),send)
  await click('#microphone')
 }
 await click('#characterReset')
 assert.ok(await ev("openMemory('ghulfrau',true,true).previous.length===1"))
 assert.ok(await ev("dialogSelection()==='qwen3:4b'&&$('#recallModel').hidden&&$('#chatRate').value==='normal'&&!$('#rescueVoice').checked"))
 return {good,deadlines,permission:'Freigabe, Favorit, Figurenwechsel, Widerruf, Standard',confirmed:1,early:'Korrektur, Wiederverwendung und Widerruf geprüft'}
}

function mock(){
 Object.defineProperty(window,'localStorage',{value:sessionStorage})
 window.cloud=[]
 const real=window.fetch
 const line=content=>JSON.stringify({message:{content}})+'\n'
 window.fetch=async (url,options)=>{
  if(String(url).includes('11434/api/chat'))return new Response(line('[{"satz":"Lokal hier."}]'))
  if(!String(url).endsWith('/openrouter'))return real(url,options)
  const data=JSON.parse(options.body)
  if(data.status)return Response.json({ready:true})
  cloud.push(data)
  if(window.mode==='hang')return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>{
   window.aborted=true
   reject(options.signal.reason)
  }))
  if(window.mode==='shared')return new Response('',{status:429,headers:{'X-Mundstuhl-Limit':'shared'}})
  if(window.mode==='429')return new Response('',{status:429})
  if(window.mode==='bad')return new Response(line('Nicht sprechen!'))
  const first=line('{"saetze":[{"mimik":"ruhig","satz":"Moin!"}')
  const rest=window.mode==='cut'?'{"error":true}\n':line(',{"satz":"Der Anker sitzt."}]}')
  return new Response(new ReadableStream({start(c){
   const push=s=>c.enqueue(new TextEncoder().encode(s))
   push(first.slice(0,7))
   push(first.slice(7))
   if(window.mode==='tail'){
    options.signal.addEventListener('abort',()=>c.error(options.signal.reason),{once:true})
    return
   }
   push(rest)
   c.close()
  }}))
 }
 window.WebSocket=class{
  constructor(){window.ear=this}
  send(){}
  close(){}
 }
 window.emit=(event,text,complete)=>ear.onmessage({data:JSON.stringify({event,text,complete})})
 navigator.mediaDevices.getUserMedia=async()=>new AudioContext().createMediaStreamDestination().stream
 navigator.mediaDevices.enumerateDevices=async()=>[]
}
