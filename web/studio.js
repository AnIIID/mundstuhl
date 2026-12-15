'use strict'
const $=s=>document.querySelector(s)
const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v))
const pressed=(button,on)=>button?.setAttribute('aria-pressed',String(on))
const seek=$('#seek'), words=$('#words'), play=$('#play'), statusNode=$('#status')
const sliders={}, layers={},settings={}
const voiceSelect=$('#voice')
function configureVoices(){
 const describe=()=>{
  updateSubmit()
  $('#voiceHint').textContent=voiceSelect.value==='serena'?'Aufnahme mit Zeitmarken. Dauert länger und benötigt den Studio-Server.':
   voiceSelect.value?'Live im Browser · Enter zum Abschicken':'Keine lokale deutsche Stimme gefunden.'
 }
 function refresh(){
  const last=voiceSelect.value
  const voices=localVoices()
  voiceSelect.replaceChildren()
  if(!voices.length)voiceSelect.add(new Option('Keine Live-Stimme',''))
  for(const v of voices)voiceSelect.add(new Option('Live · '+v.name.split(' - ')[0],v.voiceURI))
  voiceSelect.add(new Option('Aufnahme · Serena','serena'))
  if(last&&[...voiceSelect.options].some(o=>o.value===last))voiceSelect.value=last
  describe()
 }
 voiceSelect.onchange=describe
 window.speechSynthesis?.addEventListener('voiceschanged',refresh)
 refresh()
}
let render,active,media,score,trackerReady,timer,preview,lastFrame=-1
let isNora=false,busy=null
function updateSubmit(){
 $('#generate').disabled=!render||!!busy&&voiceSelect.value==='serena'
}
const controls=[
 ['gap','Lippenöffnung'],['width','Breite'],['round','Rundung'],['tilt','Asymmetrie'],
 ['chin','Kiefer'],['cheek','Wangen'],['brow','Brauen'],
 ['yaw','Drehen'],['pitch','Nicken'],['roll','Neigen']
]
function notice(message,error=false){
 statusNode.textContent=statusNode.title=message
 statusNode.classList.toggle('error',error)
}
function selectAvatar(value){
 isNora=value
 pressed($('#ghoul'),!value);pressed($('#nora'),value)
 $('#model').textContent=value?'NO / 02':'GH / 01'
 $('#portrait').classList.toggle('nora',value)
 $('#zoom').textContent=$('#portrait').classList.contains('closeup')?(isNora?'1,38×':'1,7×'):'1×'
 paint()
}
function progress(input){
 input.style.setProperty('--progress',100*input.value/input.max+'%')
}
function configure(){
 const compact=matchMedia('(max-width:1000px)')
 function pane(button,panel,show){
  panel.hidden=!show
  button.setAttribute('aria-expanded',show)
 }
 const left=on=>pane($('#menu'),$('#library'),on)
 const right=on=>pane($('#config'),$('#inspector'),on)
 function layout(){left(!compact.matches);right(!compact.matches)}
 compact.onchange=layout
 layout()
 $('#menu').onclick=()=>{if(compact.matches)right(false);left($('#library').hidden)}
 $('#config').onclick=()=>{if(compact.matches)left(false);right($('#inspector').hidden)}
 $('.stage').onclick=()=>{if(compact.matches)layout()}
 $('#zoom').onclick=()=>{
  pressed($('#zoom'),$('#portrait').classList.toggle('closeup'))
  selectAvatar(isNora)
 }
 $('#ghoul').onclick=()=>selectAvatar(false)
 $('#nora').onclick=()=>selectAvatar(true)
 $('#nora img').src=noraProfile.portrait
 function tab(sound){
  $('#rigPanel').hidden=sound
  $('#soundPanel').hidden=!sound
  pressed($('#soundTab'),sound);pressed($('#rigTab'),!sound)
  if(sound)$('#pairs [aria-pressed=true]')?.scrollIntoView({block:'nearest'})
 }
 $('#soundTab').onclick=()=>tab(true)
 $('#rigTab').onclick=()=>tab(false)
 for(const el of document.querySelectorAll('#layers input')){
  layers[el.id]=el.checked
  el.onchange=()=>{layers[el.id]=el.checked;paint()}
 }
 for(const [i,[key,label]] of controls.entries()){
  if(i===7){
   const h=document.createElement('h2')
   h.textContent='Kopfachsen'
   $('#controls').append(h)
  }
  const row=document.createElement('label')
  row.innerHTML=label+'<output></output><input type="range" min="0" max="100" step="1" value="100">'
  $('#controls').append(row)
  const input=sliders[key]=row.lastChild
  input.id=key
  input.oninput=refresh
 }
 const presets=[...document.querySelectorAll('#presets button')]
 function refresh(){
  for(const [key,input] of Object.entries(sliders)){
   input.previousElementSibling.value=input.value+' %'
   settings[key]=+input.value/100
   progress(input)
  }
  $('#activeCount').value=Object.values(settings).filter(Boolean).length+' / '+controls.length
  for(const b of presets)pressed(b,controls.every(([k],i)=>settings[k]===+(i<+b.dataset.limit)))
  paint()
 }
 for(const b of presets)b.onclick=()=>{
  controls.forEach(([key],i)=>sliders[key].value=i<+b.dataset.limit?100:0)
  refresh()
 }
 $('#reset').onclick=()=>presets[0].click()
 refresh()
}

// Nur Text hat keine gemessene Kopfpose. Eine kleine, abschaltbare Bewegung
// folgt dem Einsatz der Wörter. Jede Position wird allein aus der Zeit berechnet.
function speechPose(data,t){
 const goal=lautRig.target(data,t)
 const [open,width,round,corner,jaw]=goal.pose
 const accent=data.marks.reduce((sum,[time,c],i)=>{
  if(c!=='|'&&i!==0)return sum
  const d=(t-time-.16)/.14
  return sum+Math.exp(-d*d)
 },0)
 const energy=clamp(open/55+accent*.4)
 return {code:goal.code,gap:goal[0],width:(width-98)*.68,round:round/100,
  tilt:energy*Math.sin(t*4)*.68,corner,chin:1+jaw/14,cheek:1,
  brow:accent*2.7,yaw:.042*Math.sin(2.4*t),pitch:.04*accent-.012*Math.sin(4*t),roll:.018*Math.sin(3*t)}
}
function videoPose(data,t){
 const i=clamp(Math.floor(t*25+.00001),0,data.frames.length-1)
 const f=data.frames[i]
 const code=data.marks?lautRig.target(data,t).code:null
 return {code,round:f.pose?.round||0,corner:0,chin:1,cheek:1,gap:0,width:0,tilt:0,brow:0,...f.head,...f.pose}
}
function paint(t=media?.currentTime||0){
 if(!render||!active)return
 const p=preview?{...preview}:active.frames?videoPose(active,t):speechPose(active,t)
 for(const [key] of controls)p[key]*=settings[key]
 p.corner*=settings.tilt
 p.gap=clamp(p.gap,0,24)
 p.width=clamp(p.width,-15,12)
 render(isNora,p,layers)
 score(media.ended?Infinity:t,p.code,preview)
 $('#pose').value=['yaw','pitch','roll'].map((key,i)=>['Drehen','Nicken','Neigen'][i]+' '+(p[key]*180/Math.PI).toFixed(1)+'°').join(' · ')
 seek.value=t
 progress(seek)
 $('#clock').value=(active.voice?'≈ ':'')+clock(t)+' / '+clock(media.duration)
 lastFrame=Math.floor(t*25+.00001)
}
function previewSound(code){
 if(!media)return
 media.pause()
 // Das Profil direkt abrufen, ohne neue Lautfolge zu schätzen.
 const p=lautRig.profile(code)
 preview={code,gap:p[0]*.215,width:(p[1]-98)*.68,round:p[2]/100,corner:p[3],
  tilt:0,chin:1,cheek:1,brow:0,roll:0,yaw:0,pitch:0}
 paint()
 notice('Standbild · '+lautRig.labels[code])
}
function clock(t){
 const cs=Math.round(t*100)
 return Math.floor(cs/6000)+':'+(cs%6000/100).toFixed(2).padStart(5,'0')
}
function jump(t){
 if(!media)return
 media.pause()
 preview=null
 media.currentTime=clamp(t,0,media.duration)
 paint(media.currentTime)
}
function playing(on){
 clearInterval(timer)
 play.setAttribute('aria-label',on?'Pause':'Abspielen')
 $('#play use').setAttribute('href',on?'#pause':'#start')
 if(on)timer=setInterval(()=>{
  if(!media.seeking&&lastFrame!==Math.floor(media.currentTime*25+.00001))paint()
 },15)
}
play.onclick=()=>{
 if(!media.paused)return media.pause()
 preview=null
 if(media.ended||media.currentTime>=media.duration)media.currentTime=0
 media.play().catch(e=>notice(e.message,true))
}
$('#back').onclick=()=>jump((lastFrame-1)/25)
$('#next').onclick=()=>jump((lastFrame+1)/25)
let resume=false
seek.onpointerdown=()=>{resume=media&&!media.paused}
seek.onpointercancel=()=>{resume=false}
seek.oninput=()=>jump(+seek.value)
seek.onchange=()=>{if(resume&&media?.paused)play.click();resume=false}
$('#speed').onchange=()=>{if(media)media.playbackRate=+$('#speed').value}
$('#repeat').onclick=e=>{
 const on=e.currentTarget.getAttribute('aria-pressed')!=='true'
 pressed(e.currentTarget,on)
 if(media)media.loop=on
}
document.addEventListener('keydown',e=>{
 if(e.target.matches('button,input,textarea,select,summary')||e.ctrlKey||e.altKey||e.metaKey)return
 const b={Space:play,ArrowLeft:$('#back'),ArrowRight:$('#next')}[e.code]
 if(b){e.preventDefault();b.click()}
})

function activate(take){
 if(media){
  media.pause()
  media.onplay=media.onpause=media.onended=media.onseeked=null
 }
 active=take
 preview=null
 media=take.media
 playing(false)
 media.onplay=()=>{
  if(media.paused)return
  if(take.voice)notice('Live · '+take.voice.name.split(' - ')[0])
  playing(true)
  paint()
 }
 media.onpause=()=>{
  if(take.voice)notice(media.ended?'Bereit':'Pause')
  playing(false)
  paint()
 }
 media.onended=media.onseeked=()=>paint()
 media.loop=$('#repeat').getAttribute('aria-pressed')==='true'
 media.playbackRate=+$('#speed').value
 media.currentTime=0
 seek.max=media.duration
 $('#preview').replaceChildren(...(take.frames?[media]:[]))
 for(const b of $('#takes').children)pressed(b,b===take.button)
 score=buildScore(take)
 words.value=take.text||''
 $('#align').hidden=!take.file
 $('#source').textContent=take.frames?take.found+' / '+take.frames.length+' Bilder erkannt · Originalton':
  take.voice?take.voice.name+' · Live · Zeitangaben geschätzt':'Serena · Deutsch · '+clock(media.duration)
 $('#motion').textContent=take.frames?'Kopf und Mimik aus dem Video. Bei Lücken bleibt die Kopfpose erhalten.':
 take.voice?'Beim Fortsetzen oder Ändern des Tempos setzt die Stimme am Wortanfang ein.':
 'Kopf und Brauen folgen einem synthetischen Rhythmus. „Gesicht“ schaltet die drei Kopfachsen aus.'
 play.disabled=false
 paint()
 notice('Bereit')
}
function register(take,name){
 const b=take.button=document.createElement('button')
 b.innerHTML='<svg><use href="#'+(take.frames||take.demo?'film':'bars')+'"/></svg><span></span>'
 b.lastChild.textContent=name
 b.title=take.text||name
 b.onclick=()=>run(async signal=>{
  if(!take.media)await prepare(take,signal)
  signal.throwIfAborted()
  activate(take)
 })
 $('#takes').append(b)
 return b
}
async function run(fn){
 if(busy)return
 const controller=busy=new AbortController()
 media?.pause()
 const locked=document.querySelectorAll('#import,#align,#takes button')
 locked.forEach(el=>el.disabled=true)
 updateSubmit()
 try{await fn(controller.signal)}
 catch(e){if(!controller.signal.aborted)notice(e.message,true)}
 finally{
  busy=null
  locked.forEach(el=>el.disabled=false)
  updateSubmit()
 }
}
async function prepare(take,signal){
 signal.throwIfAborted()
 const video=take.demo||take.file
 const el=document.createElement(video?'video':'audio')
 el.preload='auto'
 el.playsInline=true
 const url=take.file?URL.createObjectURL(take.file):null
 try{
  el.src=url||(video?'../lehrer/morgen.mp4':'data:audio/wav;base64,'+take.wav)
  await wait(el,'loadeddata',signal)
  if(!Number.isFinite(el.duration)||!el.duration)throw Error('Keine gültige Laufzeit.')
  if(video){
   notice('Gesichtsmodell laden …')
   const {tracker}=await (trackerReady??=openTracker(false).catch(e=>{trackerReady=null;throw e}))
   signal.throwIfAborted()
   const frames=[],count=Math.ceil(el.duration*25-1e-6)
   for(let i=0;i<count;i++){
    if(i){
     el.currentTime=i/25
     await wait(el,'seeked',signal)
    }
    const f=measure(tracker.detect(el),el.videoWidth,el.videoHeight)
    frames.push(f&&{...f,xy:null})
    if(i%4===0)notice('Gesicht · '+(i+1)+' / '+count)
   }
   take.found=calibrate(frames)
   let head=frames.find(Boolean).pose
   take.frames=frames.map(f=>{
    if(f){head=f.pose;return {pose:head}}
    return {head:{yaw:head.yaw,pitch:head.pitch,roll:head.roll}}
   })
  }
  take.media=el
 }catch(e){
  if(url)URL.revokeObjectURL(url)
  throw e
 }
}
$('#import').onclick=()=>$('#file').click()
$('#file').onchange=e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 run(async signal=>{
  const take={file}
  await prepare(take,signal)
  signal.throwIfAborted()
  register(take,file.name)
  activate(take)
 })
}
async function request(path,data,signal){
 const response=await fetch(path,{signal,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  .catch(()=>{throw Error('Studio-Server nicht erreichbar. Für neue Texte links eine Live-Stimme wählen.')})
 if(!response.ok)throw Error(({400:'Deutschen Text ohne Ziffern eingeben.',409:'Studio rechnet bereits.',422:'Text und Ton prüfen.'})[response.status]||'Studiofehler '+response.status)
 return response.json()
}
words.onkeydown=e=>{
 if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
  e.preventDefault()
  if(!e.repeat&&!$('#generate').disabled)$('form').requestSubmit()
 }
}
$('form').onsubmit=e=>{
 e.preventDefault()
 const text=words.value.trim()
 if(!text)return words.focus()
 if(!render)return
 if(voiceSelect.value!=='serena'){
  const voice=localVoices().find(v=>v.voiceURI===voiceSelect.value)
  if(!voice)return notice('Keine lokale deutsche Stimme. Bitte eine deutsche Systemstimme installieren.',true)
  try{
   const take=liveTrack(text,voice)
   // Der neue Text hat Vorrang vor noch ladenden Videos oder Aufnahmen.
   busy?.abort()
   register(take,text)
   activate(take)
   play.click()
  }catch(e){notice(e.message,true)}
  return
 }
 run(async signal=>{
  notice('Serena erzeugt Sprache und Zeitmarken …')
  const take={text,...await request('/serena',text,signal)}
  await prepare(take,signal)
  signal.throwIfAborted()
  register(take,text)
  if(words.value.trim()===text)activate(take)
  else notice('Neue Aufnahme links verfügbar')
 })
}
$('#align').onclick=()=>run(async signal=>{
 const text=words.value.trim()
 if(!text){words.focus();throw Error('Wortlaut eingeben.')}
 if(media.duration>90)throw Error('Für den Textabgleich maximal 90 Sekunden.')
 notice('Text am Originalton ausrichten …')
 const ctx=new OfflineAudioContext(1,1,16000)
 const buffer=await ctx.decodeAudioData(await active.file.arrayBuffer())
 signal.throwIfAborted()
 const samples=buffer.getChannelData(0)
 const pcm=new Int16Array(buffer.length)
 for(let i=0;i<pcm.length;i++)pcm[i]=32767*clamp(samples[i],-1,1)
 let binary=''
 const bytes=new Uint8Array(pcm.buffer)
 for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384))
 const timing=await request('/align',{text,pcm:btoa(binary)},signal)
 signal.throwIfAborted()
 Object.assign(active,{text},timing)
 activate(active)
})
async function init(){
 configure()
 configureVoices()
 showCorpus()
 lautRig.loadProfiles()
 render=await createHead($('#face'),$('#overlay'))
 register({...paarTest[0]},'Guten Morgen').click()
 register({...paarTest[1]},'Wir probieren')
 register({...paarTest[0],demo:true},'Video · Guten Morgen')
}
window.addEventListener('pagehide',()=>media?.pause())
init().catch(e=>notice(e.message,true))
