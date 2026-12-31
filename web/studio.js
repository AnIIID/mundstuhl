'use strict'
const $=s=>document.querySelector(s)
const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v))
const pressed=(button,on)=>button?.setAttribute('aria-pressed',String(on))
const seek=$('#seek'), words=$('#words'), play=$('#play'), statusNode=$('#status')
const sliders={}, layers={},settings={}
const voiceSelect=$('#voice')
function configureVoices(){
 const voiceKey=probeMode?'trialVoice':'voice'
 const linkVoice=new URLSearchParams(location.search).get('stimme')
 let preferred=probeMode&&qwenVoices.some(v=>qwenId(v)==='qwen:'+linkVoice)?'qwen:'+linkVoice:readLocal(voiceKey,probeMode?'piper':'')
 $('#wordSync').onchange=()=>prepareQwen()
 const describe=()=>{
  $('#syncRow').hidden=studioMode||!voiceSelect.value.startsWith('qwen:')
  updateSubmit()
  const piper=voiceSelect.value==='piper'
  if(probeMode)$('#voiceStyle').closest('.probeRow').hidden=!piper
  $('#effects').hidden=!piper&&!voiceSelect.value.startsWith('qwen:')
  if(piper){
   $('#audition').hidden=true
   $('#voiceHint').textContent=piperReady?'Thorsten · lokal bereit':'Beim ersten Text wird Piper geladen.'
   return
  }
  const neural=voiceSelect.value.startsWith('qwen:')
  $('#audition').hidden=!neural
  if(neural)return prepareQwen()
  $('#voiceHint').textContent=voiceSelect.value?'Live im Browser · Enter zum Abschicken':'Keine lokale deutsche Stimme gefunden.'
 }
 function refresh(){
  const voices=localVoices()
  voiceSelect.replaceChildren()
  voiceSelect.add(new Option('Piper · Thorsten','piper'))
  if(!probeMode&&!voices.length)voiceSelect.add(new Option('Keine Live-Stimme',''))
  if(!probeMode)for(const v of voices)voiceSelect.add(new Option('Live · '+v.name.split(' - ')[0],v.voiceURI))
  const group=document.createElement('optgroup')
  group.label='Qwen3-TTS · 0,6B · lokal'
  for(const name of qwenVoices)group.append(new Option('Qwen · '+name,qwenId(name)))
  voiceSelect.append(group)
  if([...voiceSelect.options].some(o=>o.value===preferred)&&preferred)voiceSelect.value=preferred
  else if(!probeMode&&preferred&&!voices.length)voiceSelect.value=''
  else if(studioMode)voiceSelect.value=voices[0]?.voiceURI||'piper'
  describe()
 }
 voiceSelect.onchange=()=>{
  if(waitingScene)stopAnalysis()
  preferred=voiceSelect.value
  saveLocal(voiceKey,preferred)
  describe()
 }
 $('#audition').onclick=()=>speakQwen('Hallo André. So klingt meine Stimme. Wie gefällt sie dir?',voiceSelect.value,true).catch(e=>notice(e.message,true))
 window.speechSynthesis?.addEventListener('voiceschanged',refresh)
 refresh()
}
let render,active,media,score,trackerReady,timer,preview,lastFrame=-1
let isNora=false,busy=null
function updateSubmit(){
 $('#generate').disabled=!render
}
const controls=[
 ['gap','Lippenöffnung'],['width','Breite'],['round','Rundung'],['tilt','Asymmetrie'],
 ['chin','Kiefer'],['cheek','Wangen'],['brow','Brauen'],
 ['blink','Blinzeln'],['lookX','Blick ↔'],['lookY','Blick ↕'],
 ['yaw','Drehen'],['pitch','Nicken'],['roll','Neigen'],['torso','Oberkörper']
]
function showActiveControls(){
 const available=controls.filter(([key])=>!isNora||key!=='torso')
 $('#activeCount').value=available.filter(([key])=>settings[key]).length+' / '+available.length
}
function notice(message,error=false){
 statusNode.textContent=statusNode.title=message
 statusNode.classList.toggle('error',error)
 if(!studioMode){
  $('#voiceHint').classList.toggle('error',error)
  if(error)$('#voiceHint').textContent=message
  if(probeMode&&error)$('#archiveHint').textContent=message
 }
}
const avatarIds=['ghoul','nora','vault','ghulfrau','fiete']
let avatarIndex=0
// Der Ghul und alle Figuren mit eigenen Ebenen spielen Mimik, Haare und Kleidung.
const figureId=()=>typeof figures!=='undefined'&&figures[avatarIds[avatarIndex]]?avatarIds[avatarIndex]:null
const isActor=()=>avatarIndex===0||!!figureId()
function selectAvatar(value,vault=false,female=false,figure=null){
 const next=figure?avatarIds.indexOf(figure):value?1:vault?2:female?3:0
 const changed=avatarIndex!==next
 if(changed){stopAnalysis();endLidTest();configureRig.end()}
 if(next!==0&&humanActive)$('#humanToggle').click()
 $('#humanToggle').disabled=next!==0
 if(next!==0&&skinV2Active)$('#layoutReset').click()
 if(value&&meshActive)$('#meshToggle').click()
 $('#meshToggle').disabled=value
 avatarIndex=next
 $('#garmentLabel').textContent=next===3?'Overall':next===4?'Pullover':'Lederjacke'
 $('#expressionRow').hidden=studioMode||!isActor()
 refreshDirections()
 isNora=value
 $('#v2Toggle').disabled=next!==0
 $('#skinOption').hidden=isNora||skinV2Active
 sliders.torso.parentElement.hidden=isNora
 showActiveControls()
 if(changed)configureRig.end(true)
 for(const [i,id] of avatarIds.entries())pressed($('#'+id),i===next)
 const name=$('#'+avatarIds[next]).textContent.trim()
 // Die Wahl folgt den Links, ohne den Standard für andere Tabs zu ändern.
 for(const id of ['standard','conversation','gnmLink']){
  const link=$('#'+id),url=new URL(link.href)
  if(next>=2)url.searchParams.set('figur',avatarIds[next])
  else url.searchParams.delete('figur')
  link.href=url.href
 }
 if(!studioMode){
  $('#liveAvatar').value=avatarIds[next]
  words.placeholder=next===4?'Was soll Fiete Funk sagen?':next===3?'Was soll die Ghul-Frau sagen?':next===2?'Was soll Vault Boy sagen?':'Was soll der Ghul sagen?'
 }
 $('.stage').setAttribute('aria-label',name)
 $('.subtitle').textContent=value?'Archiv · Nora':name
 if(probeMode){
  if(changed&&!$('#characterBox').hidden){
   saveLocal('lastActor',avatarIds[next])
   const url=new URL(location.href)
   url.searchParams.set('figur',avatarIds[next])
   history.replaceState(null,'',url)
   showCharacter()
  }
  $('#cast span').textContent=name
  $('#cast img').src=$('#'+avatarIds[next]+' img').src
 }
 document.title='Mundstuhl · '+name
 $('#portrait').classList.toggle('nora',value)
 if(changed){configureView.home();showShape();showEyes();learner.sync()}
 paint()
}
function progress(input){
 input.style.setProperty('--progress',100*input.value/input.max+'%')
}
// Ansicht und Rig haben getrennte Koordinaten. Beide Canvas-Elemente teilen
// dieselbe Transformation, damit die Trefferprüfung auch im Zoom stimmt.
const view={depth:false,yaw:30,pitch:-8,zoom:1,x:0,y:0}
const shapeKeys=['curve','earLeft','earRight']
const shapes=avatarIds.map(id=>{
 const shape={curve:100,earLeft:0,earRight:0},saved=readLocal(id+'Shape',{})
 for(const key of shapeKeys)if(Number.isFinite(saved?.[key])){
  shape[key]=key==='curve'?clamp(saved[key],0,140):clamp(saved[key],-100,100)
 }
 return shape
})
function showShape(){
 for(const key of shapeKeys){
  const el=$('#'+key)
  el.value=shapes[avatarIndex][key]
  el.previousElementSibling.value=el.value+' %'
  el.style.setProperty('--progress',100*(el.value-el.min)/(el.max-el.min)+'%')
 }
}
function configureView(){
 const stage=$('.stage'),portrait=$('#portrait'),zoom=$('#zoom')
 function transform(){
  const {width:w,height:h}=stage.getBoundingClientRect()
  const z=view.zoom
  const mx=w*(z-1)/2,my=h*(z-1)/2
  view.x=clamp(view.x,-mx,mx)
  view.y=clamp(view.y,-my,my)
  portrait.style.transform='translate('+view.x+'px,'+view.y+'px) scale('+z+')'
  zoom.textContent=Number(z.toFixed(2)).toLocaleString('de-DE')+'×'
  configureRig.positionGrip?.()
  pressed(zoom,z!==1)
  $('#smaller').disabled=z<=1
  $('#bigger').disabled=z>=8
 }
 function magnify(scale,x=0,y=0){
  const prev=view.zoom
  view.zoom=clamp(scale,1,8)
  view.x=x+(view.x-x)*view.zoom/prev
  view.y=y+(view.y-y)*view.zoom/prev
  transform()
 }
 function home(){
  view.zoom=1;view.x=view.y=0
  transform()
 }
 configureView.home=home
 function camera(){
  for(const [id,key] of [['orbit','yaw'],['elevation','pitch']]){
   const input=$('#'+id)
   input.value=view[key]
   input.previousElementSibling.value=input.value+'°'
   input.style.setProperty('--progress',100*(input.value-input.min)/(input.max-input.min)+'%')
  }
  paint()
 }
 function switchMode(depth){
  if(view.depth!==depth)home()
  view.depth=depth
  pressed($('#photoView'),!depth);pressed($('#depthView'),depth)
  $('#camera').hidden=!depth
  $('#viewHint').textContent=depth?'Ziehen zum Drehen · Umschalt + Ziehen zum Verschieben':'Mausrad zum Zoomen · Ziehen zum Verschieben'
  if(depth&&mode==='custom')configureRig.end()
  camera()
 }
 $('#photoView').onclick=()=>switchMode(false)
 $('#depthView').onclick=()=>switchMode(true)
 $('#orbit').oninput=e=>{view.yaw=+e.target.value;camera()}
 $('#elevation').oninput=e=>{view.pitch=+e.target.value;camera()}
 $('#frontView').onclick=()=>{view.yaw=view.pitch=0;camera()}
 $('#homeView').onclick=()=>{home();view.yaw=30;view.pitch=-8;switchMode(false)}
 $('#smaller').onclick=()=>magnify(view.zoom/1.3)
 $('#bigger').onclick=()=>magnify(view.zoom*1.3)
 zoom.onclick=()=>{
  if(view.zoom!==1)return home()
  if(probeMode){
   const sample=new URLSearchParams(location.search).get('stelle')
   if(sample==='nah'){
    const h=Math.min(portrait.clientHeight,portrait.clientWidth*1.25)
    const z=clamp(stage.clientWidth*1402/(h*742),1.1,2.06)
    return magnify(z,0,-.222*h*z/(z-1))
   }
   const hair=sample==='haar'
   return magnify(hair?1.86:2.35,0,-(hair?.46:.26)*Math.min(portrait.clientHeight,portrait.clientWidth*1.25))
  }
  magnify(isNora?1.38:1.7,0,portrait.clientHeight*(isNora?.07:-.19))
 }
 stage.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||drag||$('#overlay').classList.contains('dragging'))return
  e.preventDefault()
  const r=stage.getBoundingClientRect()
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?r.height:1)
  magnify(view.zoom*Math.exp(-clamp(delta,-400,400)*.00165),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)
 },{passive:false})
 let drag
 stage.onpointerdown=e=>{
  if(drag||e.target.closest('button'))return
  if($('#overlay').classList.contains('dragging')||e.button>1)return
  e.preventDefault()
  drag={...view,rotate:view.depth&&!e.shiftKey&&e.button===0,px:e.clientX,py:e.clientY,id:e.pointerId}
  stage.setPointerCapture(e.pointerId)
  stage.classList.add('moving')
 }
 stage.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return
  const dx=e.clientX-drag.px,dy=e.clientY-drag.py
  if(drag.rotate){
   view.yaw=clamp(Math.round(drag.yaw+dx*.32),-68,68)
   view.pitch=clamp(Math.round(drag.pitch+dy*.32),-35,35)
   camera()
  }else{
   view.x=drag.x+dx;view.y=drag.y+dy
   transform()
  }
 }
 stage.onlostpointercapture=stage.onpointercancel=e=>{
  if(drag?.id===e.pointerId){drag=null;stage.classList.remove('moving')}
 }
 new ResizeObserver(transform).observe(stage)
 for(const key of shapeKeys)$('#'+key).oninput=e=>{
  shapes[avatarIndex][key]=+e.target.value
  changed()
 }
 function changed(){
  saveLocal(avatarIds[avatarIndex]+'Shape',shapes[avatarIndex])
  showShape()
  paint()
 }
 $('#shapeReset').onclick=()=>{
  shapes[avatarIndex]={curve:100,earLeft:0,earRight:0}
  changed()
 }
 showShape()
 home()
}

function configure(){
 const compact=matchMedia('(max-width:1000px)')
 function pane(button,panel,show){
  panel.hidden=!show
  if(panel.id==='inspector'&&!show&&editing&&innerWidth>1000)configureRig.end()
  if(render)paint()
  button.setAttribute('aria-expanded',show)
 }
 const left=on=>pane($('#menu'),$('#library'),on)
 const right=on=>pane($('#config'),$('#inspector'),on)
 function layout(){left(studioMode&&!compact.matches);right(studioMode&&!compact.matches)}
 compact.onchange=layout
 layout()
 $('#menu').onclick=()=>{if(compact.matches)right(false);left($('#library').hidden)}
 $('#config').onclick=()=>{if(compact.matches)left(false);right($('#inspector').hidden)}
 $('.stage').onclick=()=>{if(compact.matches&&!editing)layout()}
 configureView()
 $('#vault').onclick=()=>selectAvatar(false,true)
 $('#ghulfrau').onclick=()=>selectAvatar(false,false,true)
 $('#fiete').onclick=()=>selectAvatar(false,false,false,'fiete')
 $('#ghoul').onclick=()=>selectAvatar(false)
 $('#nora').onclick=()=>selectAvatar(true)
 $('#nora img').src=noraProfile.portrait
 function tab(sound,edit=false){
  $('#editPanel').hidden=!edit
  $('#rigPanel').hidden=sound||edit
  $('#soundPanel').hidden=!sound
  pressed($('#soundTab'),sound);pressed($('#rigTab'),!sound&&!edit);pressed($('#editTab'),edit)
  configureRig.end()
  if(sound)$('#pairs [aria-pressed=true]')?.scrollIntoView({block:'nearest'})
 }
 $('#editTab').onclick=()=>{tab(false,true);configureRig.open()}
 $('#soundTab').onclick=()=>tab(true)
 $('#rigTab').onclick=()=>tab(false)
 for(const el of document.querySelectorAll('#layers input')){
  layers[el.id]=el.checked
  el.onchange=()=>{
   layers[el.id]=el.checked
   if(el.id==='rig')pressed($('#skeleton'),el.checked)
   if(el.id==='strain')$('#strainPanel').hidden=!el.checked
   paint()
  }
 }
 $('#skeleton').onclick=()=>$('#rig').click()
 let group=$('#controls')
 for(const [i,[key,label]] of controls.entries()){
  if(i===7||i===10){
   const h=document.createElement('h2')
   h.textContent=i===7?'Augen · automatisch':'Kopf und Körper'
   group=document.createElement('div')
   group.className='block parameterGroup'
   group.id=i===7?'eyes':'axes'
   group.append(h)
   if(i===7){
    const button=document.createElement('button')
    button.id='tuneEyes'
    button.textContent='Feinjustieren'
    button.onclick=()=>{
     if(compact.matches)right(false)
     left(true)
     $('#eyeTuning').open=true
     $('#eyeTuning summary').focus()
     $('#eyeTuning').scrollIntoView({block:'start'})
    }
    h.append(button)
   }
   $('#rigPanel').insertBefore(group,$('#motion'))
  }
  const row=document.createElement('label')
  row.innerHTML=label+'<output></output><input type="range" min="0" max="100" step="1" value="100">'
  group.append(row)
  const input=sliders[key]=row.lastChild
  input.id=key
  input.setAttribute('aria-label',label)
  motionMeter(key,label,row)
  input.oninput=refresh
 }
 const presets=[...document.querySelectorAll('#presets button')]
 function refresh(){
  for(const [key,input] of Object.entries(sliders)){
   input.previousElementSibling.value=input.value+' %'
   settings[key]=+input.value/100
   progress(input)
  }
  showActiveControls()
  for(const b of presets)pressed(b,controls.every(([k],i)=>settings[k]===+(i<+b.dataset.limit)))
  paint()
 }
 for(const b of presets)b.onclick=()=>{
  controls.forEach(([key],i)=>sliders[key].value=i<+b.dataset.limit?100:0)
  refresh()
 }
 $('#strainPanel').hidden=!layers.strain
 const limitStretch=$('#limitStretch')
 limitStretch.onchange=()=>paint()
 $('#jawSample').oninput=e=>previewJaw(+e.target.value)
 $('#jawReturn').onclick=()=>{preview=null;paint();startIdle()}
 const sideTrack=$('#sideTrack')
 sideTrack.onchange=()=>paint()
 const regulateSkin=$('#regulateSkin')
 regulateSkin.onchange=()=>paint()
 $('#reset').onclick=()=>{
  if(skinV2Active){
   $('#v2Gain').value=$('#v2Gain').defaultValue
   $('#v2Gain').oninput()
  }else{
   regulateSkin.checked=limitStretch.checked=true
   sideTrack.checked=false
  }
  if(preview?.jawSample!=null)preview=null
  presets[0].click()
 }
 refresh()
}

// Augen und Kopf teilen ein seltenes Blickziel. Zeit in Sekunden seit
// Aufnahmebeginn, auch beim Spulen und über Abschnittsgrenzen hinweg.
const expression=$('#expression')
const ghoulActing=()=>expression.value==='ghoul'||expression.value==='alive'
const hairMode=$('#hairMode')
hairMode.onchange=()=>paint()
const speechBreath=$('#speechBreath'),breathState=$('#breathState')
speechBreath.onchange=()=>paint()
const drama=$('#drama')
const ripple=$('#ripple'),mood=$('#mood'),actingLabel=$('#actingLabel')
for(const [id,profile] of Object.entries(actingProfiles))mood.add(new Option(profile.name,id))
const useContext=$('#useContext')
let analysisJob=null,sceneTimer,submission=0,waitingScene=false
const sceneEnabled=()=>!studioMode&&isActor()&&ghoulActing()&&mood.value==='auto'&&useContext.checked
function stopAnalysis(){
 clearTimeout(sceneTimer)
 if(waitingScene){
  waitingScene=false
  $('#stop').hidden=true
  notice('Bereit')
 }
 analysisJob?.controller.abort()
 analysisJob=null
 submission++
}
function analyzeDraft(raw){
 if(!sceneEnabled())return
 if(analysisJob?.raw===raw)return analysisJob.ready
 const {lines}=directionScript(raw)
 if(!lines.some(l=>!l.explicit))return
 const job={raw,controller:new AbortController()}
 analysisJob=job
 job.ready=readScene(lines,AbortSignal.any([job.controller.signal,AbortSignal.timeout(22000)]))
 .then(scene=>{
  if(analysisJob!==job)return
  job.scene=scene
  return scene
 }).catch(()=>{job.failed=true}).finally(()=>{
  if(analysisJob===job&&words.value.trim()===raw)refreshDirections()
 })
 refreshDirections()
 return job.ready
}
function queueScene(){
 stopAnalysis()
 refreshDirections()
 const raw=words.value.trim()
 if(sceneEnabled()&&raw&&!sceneFor(raw))sceneTimer=setTimeout(()=>analyzeDraft(raw),720)
}
function sceneFor(raw){
 if(!useContext.checked)return
 if(analysisJob?.raw===raw&&analysisJob.scene)return analysisJob.scene
 if(raw===(active?.originalText??active?.text))return active?.scene
}
function configureDirections(){
 const grip=$('#textGrip')
 function height(px){
  const max=Math.max(180,Math.round(innerHeight*.75))
  const value=clamp(Math.round(px),64,max)
  words.style.height=value+'px'
  if(probeMode&&profileOptions)storeProfile()
 }
 grip.setAttribute('aria-valuemin',64)
 new ResizeObserver(()=>{
  grip.setAttribute('aria-valuenow',words.offsetHeight)
  grip.setAttribute('aria-valuemax',Math.max(180,Math.round(innerHeight*.75)))
 }).observe(words)
 grip.onpointerdown=e=>{
  if(e.button!==0)return
  e.preventDefault()
  const origin=e.clientY-words.offsetHeight
  grip.setPointerCapture(e.pointerId)
  grip.onpointermove=event=>height(event.clientY-origin)
 }
 grip.onlostpointercapture=()=>{grip.onpointermove=null}
 grip.onkeydown=e=>{
  if(!['ArrowUp','ArrowDown'].includes(e.key))return
  e.preventDefault()
  height(words.offsetHeight+(e.key==='ArrowDown'?28:-28))
 }
 words.addEventListener('input',e=>{
  if(e.loadedTrial){stopAnalysis();refreshDirections()}
  else queueScene()
 })
 useContext.onchange=()=>{
  if(active){actingCache.delete(active);active.ignoreScene=!useContext.checked}
  queueScene()
  paint()
 }
 $('#directionBox').ontoggle=refreshDirections
 $('#leather').onchange=()=>paint()
}
function refreshDirections(){
 const panel=$('#directionPanel')
 panel.hidden=studioMode
 if(studioMode)return
 const box=$('#directionBox')
 box.hidden=!isActor()
 $('#dramaRow').hidden=box.hidden||!ghoulActing()||mood.value==='off'
 if(box.hidden)return
 const raw=words.value.trim()
 const scene=sceneFor(raw)
 const job=analysisJob?.raw===raw?analysisJob:null
 const {lines,text}=directionScript(words.value,scene)
 $('#sceneStatus').textContent=!sceneEnabled()||!lines.some(l=>!l.explicit)?'':scene?'· Kontext':job?.failed?'· Ersatzregeln':job?'· liest …':'· Regeln'
 $('#sceneStatus').title=job?.failed?'Lokales Qwen nicht erreichbar oder Zeitlimit erreicht. Auswertung über deutsche Textregeln.':'Eine Leerzeile trennt Szenen.'
 // Bis zum nächsten Aufnehmen darf eine neue Regie denselben Ton nutzen.
 // Die gespeicherte Fassung und ein abweichender Entwurf bleiben getrennt.
 if(active?.text){
  const draft=text===active.text.trim()&&words.value!==(active.originalText??active.text)?words.value:undefined
  const draftScene=draft==null?undefined:scene
  if(active.directionDraft!==draft||active.draftScene!==draftScene||!!active.ignoreScene!==!useContext.checked||
    (scene&&draft==null&&text===active.text.trim()&&active.scene!==scene)){
   active.ignoreScene=!useContext.checked
   if(scene&&draft==null&&text===active.text.trim())active.scene=scene
   active.draftScene=draftScene
   active.directionDraft=draft
   actingCache.delete(active)
   paint()
  }
 }
 const name=id=>actingProfiles[id]?.name||'Ruhig'
 const summary=lines.slice(0,2).map(row=>name(row.mode)).join('  ·  ')
 $('#detected').value=mood.value==='auto'?(summary||'Text einfügen')+(lines.length>2?'  +'+(lines.length-2):''):
  mood.value==='off'?'Ohne Stimmung':'Fest · '+name(mood.value)
 if(!box.open)return
 $('#directionHint').textContent=!ghoulActing()?'Für die Satzregie „Ghul · Wachsam“ wählen.':
  mood.value!=='auto'?'Die globale Mimik übersteuert die Satzregie. Wähle „Automatisch · Text“.':
  'Eine Leerzeile trennt Szenen. Deine Wahl pro Satz und stumme Anweisungen wie [wütend] haben Vorrang.'
 const list=$('#directions')
 list.replaceChildren()
 for(const [i,row] of lines.entries()){
  const label=document.createElement('label'),snippet=document.createElement('span')
  snippet.textContent=(i+1)+' · '+row.line
  snippet.title=row.line
  const select=document.createElement('select')
  select.setAttribute('aria-label','Emotion für Satz '+(i+1))
  select.add(new Option('Auto · '+name(row.auto),'auto'))
  for(const id of ['neutral',...Object.keys(actingProfiles)])select.add(new Option(name(id),id))
  select.value=row.explicit?row.mode??'neutral':'auto'
  select.onchange=()=>{
   const tag=select.value==='auto'?'':'['+name(select.value).toLowerCase()+'] '
   const scroll=list.scrollTop
   words.setRangeText(tag,row.start,row.body,'preserve')
   words.dispatchEvent(new Event('input',{bubbles:true}))
   list.scrollTop=scroll
   list.children[i]?.querySelector('select').focus({preventScroll:true})
  }
  label.append(snippet,select)
  list.append(label)
 }
}
function updateFaceControls(){
 const enabled=ghoulActing()
 refreshDirections()
 $('#breathRow').hidden=expression.value!=='alive'
 $('#moodRow').hidden=!enabled
 $('#moodInfo').hidden=!enabled||mood.value==='off'
 $('#accentFrame').hidden=!probeMode
 $('#rippleRow').hidden=!enabled||!!(active?.text&&!active.sections)
 ripple.disabled=!['gewebe','druck'].includes(artMode)
 $('#rippleLevel').value=ripple.disabled?'E / F':ripple.value+' %'
 progress(ripple)
 paint()
}
function showDrama(){
 $('#dramaLevel').value=drama.value+' %'
 progress(drama)
}
drama.oninput=()=>{showDrama();paint()}
showDrama()
ripple.oninput=updateFaceControls
mood.onchange=expression.onchange=()=>{updateFaceControls();queueScene()}
const expressionSeed=text=>(text?.length||0)*13+(text?.charCodeAt(0)||0)
function quietFace(t,eyeTime,eyes,text){
 const smooth=x=>{x=clamp(x);return x*x*x*(10+x*(6*x-15))}
 const seed=expressionSeed(text)
 const index=Math.floor(t/5.6)
 const phase=t-index*5.6
 const id=seed+index
 const start=.38+.21*(id%6)
 const hold=.48+.19*(id%4)
 const x=phase-start
 // Erst fixieren, dann den Kopf nachführen. Weiche Rückkehr ohne
 // Dauerschwingung. Auch ganze Zeitfenster bleiben ruhig.
 const off=id%5===3
 const side=off?0:(id%3===0?-1:1)
 const gaze=side*(smooth(x/.095)-smooth((x-hold-.32)/.115))
 const follow=side*(smooth((x-.11)/.65)-smooth((x-hold-.55)/.86))
 const emphasis=!off&&id%3===1?smooth(x/.32)-smooth((x-.44)/.57):0
 const blink=quietBlink(eyeTime*1000,eyes,seed)
 return {blink,lookX:gaze*.14,lookY:0,yaw:.023*follow,roll:-.009*follow,
  pitch:.006*Math.abs(follow)-.004*emphasis,brow:.81*emphasis}
}
// Dieselbe Uhr für den Oberkörper, den Blick und die Haarwurzeln.
// In der Sprechpause läuft nur das freie Spiel weiter, der Text bleibt stehen.
let idleClock=null,entryPose=null,lastFace=null
function breathPose(t,clock){
 const idle=clock-t
 const sample=media.breathAt?.(t)
 if(!speechBreath.checked||!sample)return null
 if(idle<=0&&media.bufferedTime)return sample
 // Auch vor dem ersten Einsatz und nach dem Satz ruhig weiteratmen.
 // Der Übergang beginnt exakt auf dem letzten Wert der Aufnahme.
 const a=1.42*idle+.19*Math.sin(.82*idle)
 const u=clamp(idle/.84),w=u*u*(3-2*u)
 return {level:sample.level+w*(.77*Math.sin(a)-sample.level),
  air:sample.air+w*(.36*Math.max(0,Math.cos(a))-sample.air)}
}
function watchful(t,clock){
 // Nachgelieferte Sätze dürfen Blick und Lidschlag nicht neu auslosen.
 const seedText=active.firstLine??active.text
 const eyes=eyeProfiles[avatarIndex],seed=expressionSeed(seedText)
 const f=quietFace(clock,clock,eyes,seedText)
 const label=act(f,t,clock,active,mood.value,eyes,+drama.value/100)
 const [left,right]=f.brows||[0,0]
 const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
 const beat=(x,rise,hold,fall)=>ease(x/rise)-ease((x-rise-hold)/fall)
 // Erst hebt sich eine Braue, dann schaut er genauer hin.
 const cycle=Math.floor(clock/6.7),id=cycle+seed
 const phase=clock-cycle*6.7
 const x=phase-.62-.23*(id%5)
 const side=id%3===0?-1:1
 const free=1-clamp(Math.max(Math.abs(left),Math.abs(right))/2.1)
 const attention=free*(id%5===4?.38:1)
 const lift=attention*beat(x,.31,.34+.11*(id%4),.84)
 const check=attention*beat(x+.11,.12,.89,.16)
 const knit=attention*beat(x-1.42,.51,.28,1.05)
 const glance=attention*beat(x-.06,.58,.48,.96)
 const lungs=breathPose(t,clock)
 const breath=lungs?.level??Math.sin(1.51*clock+.28*Math.sin(.83*clock))
 if(lungs){
  f.breath=breath
  f.air=lungs.air
 }
 f.lookX+=side*.20*check
 f.lookY-=.085*check
 f.yaw+=side*.016*glance+.005*Math.sin(.94*clock)
 f.roll+=side*.007*glance+.0028*Math.sin(.79*clock)
 f.pitch+=.0045*breath-.005*lift+.004*knit
 f.brows=[1.54*left+(side<0?4.1:1.75)*lift-1.6*knit,
  1.54*right+(side>0?4.1:1.75)*lift-1.3*knit]
 f.knit=clamp(knit*.77-Math.min(0,left,right)*.36+(f.accent?.crease||0))
 f.blink+=(1-f.blink)*(.14*knit+.044*glance)
 f.lift=(f.lift||0)+1.85*glance-.85*knit
 // Beim ersten Ton die letzte Haltung kurz lösen. Ein manueller
 // Zeitsprung bleibt dagegen immer auf der reinen Medienuhr.
 if(entryPose&&clock<.62){
  const carry=1-ease(clock/(!active.conversation&&actingCues(active)[0]?.short ? .19 : .62))
  for(const key of ['yaw','pitch','roll','brow','knit','blink','lookX','lookY','lift']){
   f[key]+=carry*(entryPose[key]-f[key])
  }
  f.brows=f.brows.map((b,i)=>b+carry*(entryPose.brows[i]-b))
  if(active.conversation){
   for(const key of ['curl','gasp'])f[key]=(f[key]||0)*(1-carry)+(entryPose[key]||0)*carry
   if(entryPose.mouthAct)f.mouthAct=entryPose.mouthAct.map((v,i)=>v*carry+(f.mouthAct?.[i]||0)*(1-carry))
   if(entryPose.accent){
    f.accent={...f.accent}
    for(const [key,v] of Object.entries(entryPose.accent))f.accent[key]=v*carry+(f.accent[key]||0)*(1-carry)
   }
  }
  if(lungs&&entryPose.breath!=null){
   f.breath+=carry*(entryPose.breath-f.breath)
   f.air+=carry*(entryPose.air-f.air)
  }
  f.breathFrom={clock:entryPose.clock,carry}
 }
 f.label=label
 return f
}
// Nur die Kopfbewegung erneut abtasten, ohne Ton oder Player zu bewegen.
// Die Abtastung endet am angezeigten Bild, auch bei einem Sprung rückwärts.
function hairPose(clock,limit=clock,delay=0){
 const t=Math.min(clock,limit),alive=expression.value==='alive'
 let f={}
 const quiet=expression.value!=='old'
 if(alive)f=watchful(t,clock)
 else if(quiet){
  f=quietFace(t,t,eyeProfiles[avatarIndex],active.firstLine??active.text)
  if(ghoulActing())act(f,t,t,active,mood.value,eyeProfiles[avatarIndex])
 }else if(active.gestures)sampleHead(f,active.gestures,t)
 else{
  const section=active.sections?.findLast(s=>s.start<=t)
  f=speechPose(section??active,section?t-section.start:t,t)
 }
 if(tracking())attention.follow(f,delay)
 return {yaw:f.yaw*settings.yaw,pitch:f.pitch*settings.pitch,roll:f.roll*settings.roll,
  torso:(alive?.78:quiet?.28:1)*settings.torso,bodyTime:alive?clock:t,breathFrom:f.breathFrom,breath:f.breath}
}
// Schultergelenke treiben die Jacke. Verzögerte Abtastung der selben
// Körperpose bleibt beim Spulen, Pausieren und Abspielen reproduzierbar.
function jacketPose(clock,limit){
 const sample=delay=>torsoPose(hairPose(Math.max(0,clock-delay),limit,delay))
 const now=sample(0),early=sample(.08),late=sample(.23),tail=sample(.39)
 return [-1,1].map(side=>{
  const y=p=>p.dy+side*p.tilt
  const x=p=>p.dx+side*p.widen
  const swing=.67*(x(late)-x(now))+.33*(x(tail)-x(early))
  const bounce=.7*(y(late)-y(now))+.3*(y(tail)-y(early))
  const turn=early.tilt/335+side*.0025*early.widen
  // Schulterhub, Gewicht des Ärmels und Winkel des freien Kragens.
  return [x(early),y(early)-1.5*early.widen,turn,
   Math.max(-.052,Math.min(.052,(side*bounce-swing)*.011))]
 })
}
// Kein Wort-Trigger. Unregelmäßige Abstände, bei 25 Hz mindestens
// ein ganz geschlossenes Bild. Der zweite Schlag ist selten und optional.
function quietBlink(ms,eyes,seed){
 if(!eyes.rate)return 0
 const cycle=5100*100/eyes.rate
 const i=Math.floor(ms/cycle)
 const offsets=[0,3,1,5,4,2,5,1,4,0,2,3,1]
 const center=cycle*(.31+.064*(i===0?seed%6:offsets[(i+seed)%offsets.length]))
 const dt=ms-i*cycle-center
 const timing={...eyes,hold:Math.max(44,eyes.hold)}
 const delay=eyes.close+timing.hold+eyes.open+145
 const again=eyes.double&&(i+seed)%7===4&&center+delay+timing.hold+eyes.open<cycle
 return Math.max(sampleBlink(dt,timing),again?sampleBlink(dt-delay,timing):0)
}

// Nur Text hat keine gemessene Kopfpose. Eine kleine, abschaltbare Bewegung
// folgt dem Einsatz der Wörter. Jede Position wird allein aus der Zeit berechnet.
function speechPose(data,t,headTime=t){
 const goal=lautRig.target(data,t)
 const [open,width,round,corner,jaw]=goal.pose
 const accent=data.marks.reduce((sum,[time,c],i)=>{
  if(c!=='|'&&i!==0)return sum
  const d=(t-time-.16)/.14
  return sum+Math.exp(-d*d)
 },0)
 const energy=clamp(open/55+accent*.4)
 return {code:goal.code,gap:goal[0],width:(width-98)*.68,round:round/100,
  tilt:energy*Math.sin(headTime*4)*.68,corner,chin:1+jaw/14,cheek:1,
  brow:accent*2.7,yaw:.042*Math.sin(2.4*headTime),pitch:.04*accent-.012*Math.sin(4*headTime),roll:.018*Math.sin(3*headTime)}
}
function videoPose(data,t){
 const i=clamp(Math.floor(t*25+.00001),0,data.frames.length-1)
 const f=data.frames[i]
 const code=data.marks?lautRig.target(data,t).code:null
 return {code,round:f.pose?.round||0,corner:0,chin:1,cheek:1,gap:0,width:0,tilt:0,brow:0,...f.head,...f.pose}
}
// Eigene Kieferkurve in Quellradiant. Zwischen zwei Lautzentren weich
// übergeben, längere Pausen auslaufen lassen. Kein Zustand vom letzten Bild.
const jawTargets={X:0,A:.225,E:.145,I:.082,O:.18,U:.09,H:.15,B:.035,P:.03,M:.03,F:.045,S:.05,T:.075}
function jawV2(source,t){
 if(source.angle!=null)return source.angle
 if(preview||!active.marks?.length||active.frames)
  return jawTargets[source.code]??source.gap*.01
 const {phones}=articulation.track(active.marks)
 let l=0,r=phones.length
 while(l<r){
  const i=(l+r)>>1
  if(phones[i].at<t)l=i+1
  else r=i
 }
 const a=phones[l-1],b=phones[l]
 const ease=x=>clamp(x)**2*(3-2*clamp(x))
 const from=jawTargets[a?.code]||0,to=jawTargets[b?.code]||0
 if(!a||!b||b.at-a.at>.28)
  return (a?from*ease(1-(t-a.at)/.14):0)+(b?to*ease(1-(b.at-t)/.11):0)
 return from+(to-from)*ease((t-a.at)/(b.at-a.at))
}
let artMode='druck'
// Ein CTC-Zeichen bezeichnet nur einen Zeitpunkt. Wenn der Vokal danach
// weiterklingt, muss der Mund die Form bis zum Ausklang halten. Das gilt
// auch in einer laufenden, noch nicht vollständig vermessenen Antwort.
function sustainVowel(section,local,p,t){
 if(!media.vowelAt||!section.marks.length)return
 const phones=articulation.track(section.marks).phones
 const smooth=x=>clamp(x)**2*(3-2*clamp(x))
 for(let i=0;i<phones.length;i++){
  const ph=phones[i]
  if(!'AEIOU'.includes(ph.code)||!ph.ipa||'əɐj'.includes(ph.ipa))continue
  const prev=phones[i-1],next=phones[i+1]
  const left=prev?.at??0,right=next?.at??Infinity
  if(local<left||local>right)continue
  // Bei einem verspäteten ersten Vokal (z.B. „Duuu“) ist der Einsatz
  // früher als der Anker. Nur eine durchgehende Stimme darf ihn vorziehen.
  const early=ph.at-left>.21&&prev?.code==='T'
  if(right-ph.at<.21&&!early)continue
  const anchor=section.start+ph.time
  // Ein langes Intervall kann auch nur die Pause nach einem kurzen A
  // sein. Erst verlängern, wenn der Ton das normale Ziel überdauert.
  if(!early&&prev?.ipa!==ph.ipa&&media.vowelAt(anchor+.135,anchor)<.46)continue
  const attack=early?left+.04:ph.at-.015
  const fadeIn=prev?.ipa===ph.ipa?1:smooth((local-attack)/.075)
  const fadeOut=next?.ipa===ph.ipa?1:smooth((right-local-.04)/.085)
  if(!fadeIn||!fadeOut)continue
  const strength=media.vowelAt(t,anchor)
  const end=section.duration??Infinity
  const w=fadeIn*fadeOut*smooth(strength/.68)*smooth((end-local)/.075)
  if(!w)continue
  const [height,width,curl]=lautRig.profile(ph.code)
  const force=.68+.32*strength
  const gap=Math.min(13,height*.215)*force
  const extra=Math.max(0,gap-p.gap)*w
  p.gap+=extra
  p.flank+=extra
  p.angle+=extra*.008
  p.round=Math.max(p.round,curl/100*w*(.85+.15*strength))
  p.width+=((width-98)*.68-p.width)*w
  return
 }
}
function driveLips(section,local,p,t){
 let gain=media.speechGain(t)
 if(section&&section.timing!=='letters'&&artMode!=='alt'){
  const elastic=artMode==='gewebe'||artMode==='druck'
  const contact=(elastic||artMode==='kontakt')&&isActor()
  articulation.anticipate(section,local,p,contact)
  if(elastic&&contact&&section.marks.length){
   articulation.elastic(section,local,p,learner.enabled(active)?learner.model:null,
    !skinV2Active&&$('#softTissue').checked,artMode==='druck')
   sustainVowel(section,local,p,t)
   // Der Pegel kann beim ersten hörbaren Sample schlagartig steigen.
   // Über 96 ms mitteln. Das Lautziel steuert den Verschluss selbst.
   for(let i=1;i<=6;i++)gain+=media.speechGain(t-i*.008)+media.speechGain(t+i*.008)
   gain/=13
   // Ein neuer Abschnitt kann mitten in einem Vokal beginnen.
   // Bei F/W am Start muss die Unterlippe die Zahnkante erreichen.
   const k=clamp(local/.075)
   p.angle*=Math.max(p.labiodental,k*k*(3-2*k))
   gain=Math.max(p.labiodental,gain)
   p.flank*=gain
   if(ghoulActing()&&+ripple.value&&!studioMode&&!p.v2){
    // Ende glätten, auch wenn mitten in einem Laut geschnitten wurde.
    const fade=clamp(((section.duration??Infinity)-local)/.15)
    const level=gain*fade*fade*(3-2*fade)*settings.cheek*ripple.value/100
    p.ripple=p.wave.map(x=>Math.tanh(x*1.35)*level)
   }
  }
  p.purse=artMode==='kontur'||artMode==='kontakt'||elastic
  if(contact)p.labiodental*=gain
  p.angle*=gain
  p.width*=gain
  p.round*=gain
  p.corner*=gain
 }
 if(p.v2)p.angle*=gain
 p.gap*=gain
 if(p.tissue)p.tissue.gap*=gain
 // Qwen kann vor dem ersten Wort hörbar ausatmen. Hier gibt es
 // noch keine Zielphoneme. Vor dem Anlaut vollständig ausblenden.
 if(section?.timing==='ctc-ipa'&&isActor()&&artMode==='druck'){
  const first=section.marks[1]?.[0]
  if(first>.5&&local<first-.2){
   const breath=media.breathAt(t).amplitude*clamp((first-local-.2)/.14)*clamp(local/.12)
   p.gap=5.6*breath
   p.flank=p.gap*.82
   p.round=.27*breath
   p.angle=.046*breath
   if(p.tissue)p.tissue.gap=p.gap
  }
 }
}
// Nur im Gespräch und außerhalb der Reichweite aller Lautziele.
// Stimmhafte Energie fängt fehlende oder verspätete Marken und Lachen ab.
// Ein echter Verschluss, Rauschen oder ein gehaltenes U behalten Vorrang.
function bridgeVoice(section,local,p,t){
 if(!section||active.piper||!media.vowelAt||!isActor()||!['gewebe','druck'].includes(artMode))return
 const phones=articulation.track(section.marks).phones
 let distance=Infinity
 for(const ph of phones)distance=Math.min(distance,Math.abs(ph.at-local))
 if(distance<.13)return
 const ease=x=>clamp(x)**2*(3-2*clamp(x))
 const strength=media.vowelAt(t,t)*ease((distance-.13)/.095)*ease(local/.07)*
  ease(((section.duration??Infinity)-local)/.09)
 if(strength<=0)return
 const open=(4+12*media.breathAt(t).amplitude)*strength
 const extra=Math.max(0,open-p.gap)
 p.gap+=extra
 p.flank=(p.flank??0)+extra*.86
 p.angle=(p.angle??0)+extra*.007
 if(p.tissue)p.tissue.gap=Math.max(p.tissue.gap,open)
}
// Der Ghul zieht das Kinn zur linken Bildseite und hält dort den
// Mundwinkel höher. Der Lippenspalt und die Zahnkontakte bleiben vorgegeben.
function ghoulJaw(p,section,t,drive){
 // Staunen verstärkt nur eine bereits offene Artikulation. Ein
 // Verschluss oder Zahnkontakt hat Vorrang, auch bei maximaler Mimik.
 if(p.gasp){
  const stretch=p.gasp*clamp((p.gap-1)/5)*(1-(p.labiodental||0))
  const more=Math.min(24-p.gap,stretch*p.gap)
  p.gap+=more
  if(p.flank!=null)p.flank+=more*.8
  p.sourceAngle+=more*.007*drive
  p.round=clamp(p.round+stretch*.55)
 }
 const edge=clamp(((section?.duration??Infinity)-t)/.16)
 // Seite und Stärke des Kieferzugs gehören zur Figur, nicht zum Laut.
 const own=(figureId()&&figures[figureId()].acting)||{side:-6.6,open:1,snarl:1,smirk:1}
 const pull=(p.jawPull??clamp(p.gap/16))*edge*edge*(3-2*edge)*drive
 const open=clamp((p.gap-3)/10)*(1-(p.labiodental||0))
 p.jawSide+=own.side*pull
 p.sourceAngle=clamp(p.sourceAngle+.024*own.open*pull*open,0,.39)
 p.tilt+=1.55*own.side/-6.6*pull*settings.tilt
 p.snarl=own.snarl*clamp(1.6*pull+(p.curl||0))*open*settings.tilt
 p.smirk=own.smirk*(p.lift||0)*settings.tilt
 if(p.mouthAct){
  // Bei großem Spalt sind die Wangen gespannt. Ein weiteres Senken
  // der Ecken würde die Zahnkante dreieckig freilegen.
  const stretch=clamp(p.gap/12)
  p.mouthAct=p.mouthAct.map((x,i)=>x*settings.tilt*(i<2&&x<0?1-.53*stretch:1))
 }
 if(p.curl)p.jawSide=clamp(p.jawSide+Math.sign(own.side)*2.5*p.curl*drive,-Math.abs(own.side)*drive,Math.abs(own.side)*drive)
}
function paint(t=media?.currentTime||0,eyeTime=t){
 if(arguments.length===0&&idleClock!=null)eyeTime=idleClock
 if(!render||!active)return
 const section=active.sections?.findLast(s=>s.start<=t)
 const local=section?t-section.start:t,voice=section??active
 const source=preview||(active.lab?schaedel.frame(active,t,skinV2Active):active.frames?videoPose(active,t):speechPose(voice,local,t))
 const p=Object.assign(eyePose(eyeTime),source)
 if(!preview&&!isNora&&active.gestures){
  const i=clamp(Math.floor(t*25+.00001),0,active.gestures.length-1)
  Object.assign(p,active.gestures[i])
  sampleHead(p,active.gestures,t)
 }
 if(eyeTime!==t&&!active.lab?.gnm)p.blink=eyePose(eyeTime).blink
 // Nur im Stillstand die neutrale Rig-Pose zeigen.
 const neutral=editing&&media.paused
 if(!preview&&!neutral&&learner.enabled(active)){
  const hit=articulation.apply(learner.model,voice,p,local,$('#useRhythm').checked&&!$('#useRhythm').disabled)
  if(!skinV2Active&&$('#softTissue').checked)articulation.soften(learner.model,voice,p,local)
  $('#transition').value=hit?hit.id.split('').join(' → ')+' · '+hit.n+' Beispiele':''
 }
 if(skinV2Active){
  p.v2={mode:$('#v2Mode').value,map:!$('#v2Key').hidden}
  if(!neutral&&p.jawSample==null)p.angle=jawV2(source,t)*$('#v2Gain').value/100
 }
 // Stille im bereits gepufferten Ton auch vor dem Satzende berücksichtigen.
 if(active.qwen&&!active.aligned&&!preview&&!neutral){
  driveLips(section,local,p,t)
  if(active.conversation)bridgeVoice(section,local,p,t)
 }
 // Die Blickrichtung des Sprechers ist kein Ziel im Raum des Betrachters.
 p.lookX=gazeTarget.x
 p.lookY=gazeTarget.y
 // Messspuren, manuelle Prüfposen und andere Figuren unangetastet lassen.
 const quiet=!studioMode&&isActor()&&!preview&&!neutral&&!humanActive&&expression.value!=='old'
 const alive=quiet&&expression.value==='alive'
 if(quiet){
  const face=alive?watchful(t,eyeTime):quietFace(t,eyeTime,eyeProfiles[avatarIndex],active.firstLine??active.text)
  if(ghoulActing()){
   const label=(alive?face.label:act(face,t,eyeTime,active,mood.value,eyeProfiles[avatarIndex],+drama.value/100))||'Ruhig'
   if(actingLabel.value!==label)actingLabel.value=label
  }
  if(!probeMode&&$('#trackEyes').getAttribute('aria-pressed')==='true'){
   face.lookX=gazeTarget.x
   face.lookY=gazeTarget.y
  }
  // Vor Skalierung durch die Rig-Regler sichern. Haar- und Jackenproben
  // dürfen diese zuletzt tatsächlich gezeigte Pose nicht überschreiben.
  if(alive)lastFace={...face,accent:face.accent&&{...face.accent},clock:eyeTime}
  Object.assign(p,face)
  p.quiet=true
 }
 if(tracking()&&!neutral&&!preview){
  const focus=attention.frame(performance.now(),active.conversation&&media.paused&&mood.value==='auto')
  if(active.conversation&&mood.value==='auto'){
   const gain=.64*clamp(+drama.value/100,0,1.4)
   const [left,right]=p.brows||[p.brow||0,p.brow||0]
   p.brows=[left+gain*focus.left,right+gain*focus.right]
   p.blink+=gain*focus.lid*(1-p.blink)
   p.lift=(p.lift||0)+gain*focus.lift
  }
  const free=1-.78*focus.weight
  p.lookX=free*p.lookX+.92*focus.x
  p.lookY=free*p.lookY+.82*focus.y
  attention.follow(p)
 }
 if(neutral){
  for(const [key] of controls)if(key!=='lookX'&&key!=='lookY')p[key]=0
  p.corner=0
 }
 const sample=!neutral&&p.jawSample!=null
 p.torso=neutral||isNora||sample?0:alive?.78:quiet?.28:1
 for(const [key] of controls)if(!sample||key!=='gap')p[key]*=settings[key]
 p.bodyTime=alive?eyeTime:t
 if(alive){
  if($('#leather').checked&&p.torso)p.leather=jacketPose(eyeTime,t)
  p.knit*=settings.brow
  const label=p.breath==null?'Freier Rhythmus':p.air>.08?'Einatmen':eyeTime===t&&media.speechGain?.(t)>.2?'Ausatmen':'Ruhe'
  if(breathState.value!==label)breathState.value=label
 }
 if(!studioMode&&isActor()&&!preview&&!neutral&&!humanActive&&!meshActive&&hairMode.value!=='fixed'){
  p.fineHair=hairMode.value==='fine'
  p.hair=hairMotion(eyeTime,u=>hairPose(u,t,eyeTime-u),hairMode.value==='air',p.fineHair)
 }
 p.regulate=$('#regulateSkin').checked
 p.limitStretch=$('#limitStretch').checked
 p.legacyTeeth=probeMode&&$('#legacyTeeth').checked
 p.figure=figureId()
 p.vault=avatarIndex===2
 p.eyes=eyeProfiles[avatarIndex]
 if(lidTest){
  p.blink=lidTest==='hold'?1:blinkAt(performance.now()-lidStart,p.eyes,true)
 }
 if(p.brows)p.brows=p.brows.map(x=>x*settings.brow)
 if(p.accent){
  const a=p.accent
  a.inner*=settings.brow
  a.outer*=settings.brow
  const rest=1-clamp(p.blink)
  a.open*=rest
  a.cheek*=rest
  // Zusätzliche Spannung kann einen echten Lidschlag nie wieder öffnen.
  p.perEye=[p.blink+rest*a.left,p.blink+rest*a.right]
 }
 p.corner*=settings.tilt
 if(p.tissue){
  for(const key of ['gap','width','round'])p.tissue[key]*=settings[key]
  p.tissue.corner*=settings.tilt
 }
 if(p.flank!=null)p.flank*=settings.gap
 p.gap=clamp(p.gap,0,24)
 p.width=clamp(p.width,-15,12)
 const drive=neutral?0:sample?1:settings.chin
 p.sourceAngle=p.angle==null?clamp(p.gap*p.chin*.009,0,.39):p.angle*drive
 if(p.v2)p.sourceAngle=clamp(p.sourceAngle,0,.39)
 p.jawSide=!p.v2&&$('#sideTrack').checked?(p.side||0)*drive:0
 if(quiet&&ghoulActing()&&!p.v2)ghoulJaw(p,section,local,drive)
 p.jawAngle=jawRotation(p.sourceAngle)
 if(sample||!$('#jawReturn').hidden){
  $('#jawReturn').hidden=!sample
  $('#jawSample').value=sample?p.jawSample:0
  progress($('#jawSample'))
  $('#jawReadout').value=sample?p.jawSample+' % · '+(p.jawAngle*180/Math.PI).toFixed(1).replace('.',',')+'°':'Aus'
 }
 p.nodes=rigs[avatarIndex]
 p.changes=corrections[avatarIndex].changes
 p.bindings=corrections[avatarIndex].bindings
 Object.assign(p,{mode,selected,driven,placing,view,shape:shapes[avatarIndex]})
 p.editing=neutral
 p.showRig=!$('#editPanel').hidden&&(editing||!$('#inspector').hidden)
 p.chosen=chosen
 p.link=link
 p.keepGrid=keepGrid
 p.hoverDock=hoverDock
 const lab=skinLabActive
 if(lab&&!isNora)p.skinLab={mode:$('#skinMode').value}
 const begin=lab||p.v2?performance.now():0
 if(humanActive){
  humanDraw?.(p,+$('#humanTurn').value)
 }else if(meshActive){
  meshDraw??=createBust()
  meshDraw(p)
 }else render(isNora,p,layers)
 if(active.conversation)return
 if(probeMode&&section)probeFrame(section,local,p)
 if(render.strain){
  const percent=v=>(Math.abs(v)*100).toFixed(1).replace('.',',')+' %'
  $('#compression').value=percent(render.strain.min)
  $('#extension').value=percent(render.strain.max)
  $('#chinStrain').value=percent(render.strain.chin)
 }
 if(lab||p.v2)showSkinStats(p.v2||p.skinLab,begin)
 if(eyeTime!==t){
  if(!$('#rigPanel').hidden&&!$('#inspector').hidden){
   meters.blink(p);meters.lookX(p);meters.lookY(p)
  }
  return
 }
 if(!$('#rigPanel').hidden&&!$('#inspector').hidden)for(const meter of Object.values(meters))meter(p)
 score(media.ended?Infinity:t,p.code,preview)
 $('#pose').value=['yaw','pitch','roll'].map((key,i)=>['Drehen','Nicken','Neigen'][i]+' '+(p[key]*180/Math.PI).toFixed(1)+'°').join(' · ')
 seek.value=t
 progress(seek)
 $('#clock').value=(active.voice&&!media.completed?'≈ ':'')+clock(t)+' / '+clock(media.duration)
 lastFrame=schaedel.indexAt(active.lab,t)
 schaedel.cursor(lastFrame,p.jawAngle)
}
function previewJaw(percent){
 if(!media)return
 media.pause()
 stopIdle()
 if(editing)configureRig.end()
 const t=percent/100
 preview={jawSample:percent,angle:.39*t,gap:24*t,width:0,round:0,tilt:0,corner:0,
  chin:1,cheek:1,brow:0,roll:0,yaw:0,pitch:0}
 paint()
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
 entryPose=null
 endLidTest()
 stopIdle()
 if(editing)configureRig.end()
 if(!media)return
 media.pause()
 preview=null
 media.currentTime=clamp(t,0,media.duration)
 paint(media.currentTime)
}
let frameCheck
function playing(on){
 resetSkinStats()
 if(on){
  endLidTest()
  if(!active.conversation&&idleClock!=null&&expression.value==='alive'&&media.currentTime<.62&&!studioMode&&isActor()){
   entryPose={...watchful(0,idleClock),clock:idleClock}
  }
  stopIdle()
 }
 clearInterval(frameCheck)
 cancelAnimationFrame(timer)
 play.setAttribute('aria-label',on?'Pause':'Abspielen')
 $('#play use').setAttribute('href',on?'#pause':'#start')
 let shown=-1
 function update(){
  const time=media.currentTime
  // Die Messwerte bleiben einzeln anwählbar. Dazwischen die
  // Kopfdrehung zur tatsächlichen Medienzeit darstellen.
  if(!media.seeking&&time!==shown){paint(time);shown=time}
 }
 function tick(){
  update()
  timer=requestAnimationFrame(tick)
 }
 if(!on)return
 if(active.conversation){
  // Chrome kann selbst bei sichtbarem Tab Bildtermine auslassen. Nur
  // dann nachziehen, dieselbe Audiouhr nutzen und nie Bilder nachholen.
  update()
  frameCheck=setInterval(()=>{
   if(!document.hidden&&!media.paused&&media.currentTime-shown>.040)update()
  },25)
 }
 timer=requestAnimationFrame(tick)
}
$('#stop').onclick=()=>{
 stopAnalysis()
 cancelStream()
 media?.pause()
 if(media?.duration)jump(0)
 notice('Gestoppt')
 $('#stop').hidden=true
}
play.onclick=()=>{
 if(editing)configureRig.end()
 if(!media.paused)return media.pause()
 preview=null
 if(media.ended||media.currentTime>=media.duration)media.currentTime=0
 media.play().catch(e=>notice(e.message,true))
}
$('#back').onclick=()=>jump(schaedel.timeAt(active?.lab,lastFrame-1))
$('#next').onclick=()=>jump(schaedel.timeAt(active?.lab,lastFrame+1))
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
 if(e.target.matches?.('button,input,textarea,select,summary')||e.ctrlKey||e.altKey||e.metaKey)return
 const b={Space:play,ArrowLeft:$('#back'),ArrowRight:$('#next')}[e.code]
 if(b){e.preventDefault();b.click()}
})

function activate(take){
 endLidTest()
 if(editing)configureRig.end()
 if(media){
  media.pause()
  media.onplay=media.onpause=media.onended=media.onseeked=null
 }
 stopIdle()
 entryPose=take.conversation&&expression.value==='alive'&&isActor()?lastFace:null
 lastFace=null
 active=take
 if(!take.gestures)schaedel.match(take)
 schaedel.sync()
 preview=null
 media=take.media
 playing(false)
 media.onplay=()=>{
  if(media.paused)return
  if(take.conversation)return playing(true)
  if(take.voice)notice('Live · '+take.voice.name.split(' - ')[0])
  playing(true)
  if(!studioMode)$('#stop').hidden=false
  paint()
  if(take.sent!=null){
   const elapsed=Math.round(performance.now()-take.sent)
   if(take.voice.name==='SCH · Einzellaut')$('#voiceHint').textContent='SCH · stimmlose Einzelprobe'
   else if(take.piper)$('#voiceHint').textContent='Thorsten · Start nach '+elapsed+' ms'
   else if(!studioMode&&take.qwen)$('#voiceHint').textContent=take.voice.name+' · Start nach '+elapsed+' ms'
   if(skinLabActive)$('#speechLive').textContent=(take.piper?'Piper':take.qwen?'Qwen-Stream':'Browserstimme')+' · Start bis zum ersten Bild '+elapsed+' ms · '+(take.aligned?'Ton abgeglichen':'Lautzeiten geschätzt')
   take.sent=null
  }
 }
 media.onpause=()=>{
  if(take.conversation)return playing(false)
  if(take.voice)notice(media.ended?'Bereit':'Pause')
  playing(false)
  paint()
 }
 // Der Anruf hat keine Zeitleiste. Weder das alte Bild beim Stoppen
 // noch zwei Zwischenbilder beim Sprechbeginn synchron rendern.
 if(take.conversation){
  media.onended=startIdle
  media.playbackRate=+$('#speed').value
  if(!take.voice){
   startIdle()
   if(!idleFrame)paint()
  }
  return
 }
 media.onseeked=()=>paint()
 media.onended=()=>{$('#stop').hidden=true;notice('Bereit');paint();startIdle()}
 media.loop=$('#repeat').getAttribute('aria-pressed')==='true'
 media.playbackRate=+$('#speed').value
 media.currentTime=0
 seek.max=media.duration
 $('#preview').replaceChildren(...(take.frames?[media]:[]))
 $('#rippleRow').hidden=!ghoulActing()||!!(take.text&&!take.sections)
 for(const b of $('#takes').children)pressed(b,b===take.button)
 score=buildScore(take)
 words.value=take.originalText??take.text??''
 learner.sync()
 showTiming(take)
 play.disabled=false
 paint()
 notice('Bereit')
 startIdle()
}
function showTiming(take){
 const retry=take.qwen&&take.media.completed&&!take.aligned&&take.form?.spoken.length<=500&&take.media.duration<=90
 $('#align').hidden=!take.file&&!retry
 $('#align').textContent=retry?'Ton abgleichen':'Text zuordnen'
 $('#align').title=retry?'Gespeicherten Ton ohne neue Sprachausgabe am ursprünglichen Text ausrichten':'Eingegebenen Text am Videoton ausrichten'
 $('#source').textContent=take.lab?.B||take.lab?.gnm?take.label+' · Originalton':take.frames?take.found+' / '+take.frames.length+' Bilder erkannt · Originalton':
  take.aligned?take.voice.name+' · Text am Ton ausgerichtet':
  take.sections?.length&&take.sections.every(s=>s.timing==='piper')?'Thorsten · Lautzeiten aus Piper':
  take.sections?.length&&!take.piper?take.voice.name+' · '+timingLabel(take.sections):
  take.voice?take.voice.name+' · Live · Zeitangaben geschätzt':'Serena · Deutsch · '+clock(media.duration)
 $('#motion').textContent=take.lab?.gnm?'GNM steuert Kiefer, Mundform, Brauen und Lider. Die Konturwahl ändert nur den Lippenspalt. Kopfpose neutral.':
 take.lab?'Die Kalibrierung steuert das Gesicht. Skelett zeigt Schädel, Hals, Kiefer und Zahnanker.':take.frames?'Kopf und Mimik aus dem Video. Bei Lücken bleibt die Kopfpose erhalten.':
 take.aligned?'Qwen3-TTS · Lokaler Tonabgleich. Mundformen aus Buchstaben.':
 take.piper?'Piper · Lautzeiten aus Piper':take.sections?.length?'Qwen3-TTS · '+timingLabel(take.sections):take.qwen?take.fallback||'Qwen3-TTS · Zeitmarken geschätzt. Springen ist bis zum geladenen Ton möglich.':
 take.voice?'Beim Fortsetzen oder Ändern des Tempos setzt die Stimme am Wortanfang ein.':
 take.gestures?'Kiefer und Kopf folgen ähnlichen Bewegungen aus der Kalibrierung.':'Kopf und Brauen folgen einem synthetischen Rhythmus.'
 if(take.fallback)$('#source').textContent=take.voice.name+' · '+take.fallback
}
function register(take,name){
 if(!studioMode)return
 const b=take.button=document.createElement('button')
 b.innerHTML='<svg><use href="#'+(take.frames||take.demo?'film':'bars')+'"/></svg><span></span>'
 b.lastChild.textContent=name
 b.title=take.text||name
 b.onclick=()=>run(async signal=>{
  if(!take.media)await prepare(take,signal)
  signal.throwIfAborted()
  activate(take)
  $('#recordings').hidePopover()
 })
 $('#takes').append(b)
 return b
}
async function run(fn){
 if(busy)return
 cancelStream()
 const controller=busy=new AbortController()
 media?.pause()
 const locked=document.querySelectorAll('#import,#align,#takes button,#reference:not(:disabled)')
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
 let url=take.file?URL.createObjectURL(take.file):null
 try{
  // Der lokale HTTP-Server liefert keine Bytebereiche. Die kurzen Ausschnitte
  // als Blob laden, damit der Browser auch vor dem ersten Start spulen kann.
  if(take.url){
   const response=await fetch(take.url,{signal})
   if(!response.ok)throw Error('Laborton fehlt. Studioexport erneuern.')
   url=URL.createObjectURL(await response.blob())
  }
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
 if(!response.ok)throw Object.assign(Error(({400:'Deutsche Sprechform und Tonlänge prüfen.',409:'Studio rechnet bereits.',422:'Text und Ton prüfen.'})[response.status]||'Studiofehler '+response.status),{status:response.status})
 return response.json()
}
words.onkeydown=e=>{
 if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
  e.preventDefault()
  if(!e.repeat&&!$('#generate').disabled)$('form').requestSubmit()
 }
}
// Nur im Labor laden. Die Stimme und die Mundspur bekommen denselben Text.
let normalizeGerman
const normalizeDE=$('#normalizeDE'),normalizeStatus=$('#normalizeStatus')
normalizeDE.onchange=async()=>{
 normalizeStatus.textContent=''
 if(!normalizeDE.checked||normalizeGerman)return
 normalizeDE.disabled=true
 normalizeStatus.textContent='Aussprache wird geladen …'
 try{
  const lib=await import('./nrmlz.js')
  await lib.default()
  lib.normalize('de','Hallo.')
  normalizeGerman=text=>lib.normalize('de',text)
  normalizeStatus.textContent='Bereit'
 }catch{
  normalizeDE.checked=false
  normalizeStatus.textContent='nrmlz nicht verfügbar. Studio neu starten und Seite neu laden.'
 }finally{normalizeDE.disabled=false}
}
$('form').onsubmit=e=>{
 e.preventDefault()
 const originalText=words.value.trim()
 if(!originalText)return words.focus()
 let text=studioMode?originalText:directionScript(originalText).text
 if(!text)return notice('Ergänze nach der Regieanweisung noch einen Sprechtext.',true)
 if(!render)return
 const sent=skinLabActive||!studioMode?performance.now():null
 if(skinLabActive&&normalizeDE.checked){
  if(!normalizeGerman)return notice('Aussprache lädt noch. Bitte gleich erneut starten.')
  try{text=normalizeGerman(originalText).trim()}
  catch{return notice('Aussprache fehlgeschlagen. nrmlz deaktivieren und erneut starten.',true)}
  normalizeStatus.textContent=text
  if(!text)return notice('Die Sprechform ist leer.',true)
 }
 if(skinLabActive)$('#speechLive').textContent='Warte auf Sprachstart …'
 if($('#askGroq').checked){
  if(text.length>500)return notice('Groq-Fragen sind auf 500 Zeichen begrenzt. Zum Vorlesen Groq abwählen.',true)
  askGroq(text).catch(e=>notice(e.message,true))
  return
 }
 deliver(text,originalText,sent)
}
async function deliver(text,originalText,sent){
 const ticket=++submission
 const selectedVoice=voiceSelect.value
 let scene=sceneFor(originalText)
 if(sceneEnabled()&&!scene){
  clearTimeout(sceneTimer)
  const pending=analyzeDraft(originalText)
  if(pending){
   cancelStream()
   media?.pause()
   $('#stop').hidden=false
   waitingScene=true
   notice('Qwen liest die Szene …')
   scene=await pending
   if(ticket!==submission)return
   waitingScene=false
   if(selectedVoice!==voiceSelect.value)return
  }
 }
 if(voiceSelect.value==='piper'||voiceSelect.value.startsWith('qwen:')){
  if(probeMode)prepareTrial()
  speakQwen(text,voiceSelect.value,!studioMode||voiceSelect.value==='piper',sent,originalText,probeMode&&voiceSelect.value==='piper'?$('#voiceStyle').value:'klar',scene).catch(e=>notice(e.message,true))
  return
 }
 const voice=localVoices().find(v=>v.voiceURI===voiceSelect.value)
 if(!voice)return notice('Keine lokale deutsche Stimme. Bitte eine deutsche Systemstimme installieren.',true)
 try{
  const form=germanSpeech(text,Infinity,true)
  const take=liveTrack(form?.spoken??text,voice)
  Object.assign(take,{text,form})
  take.scene=scene
  take.originalText=originalText
  take.sent=sent
  cancelStream()
  // Der neue Text hat Vorrang vor noch ladenden Videos oder Aufnahmen.
  busy?.abort()
  register(take,text)
  activate(take)
  play.click()
 }catch(e){notice(e.message,true)}
 return
}
function alignSamples(text,samples,signal){
 const pcm=new Int16Array(samples.length)
 for(let i=0;i<pcm.length;i++)pcm[i]=32767*clamp(samples[i],-1,1)
 let binary=''
 const bytes=new Uint8Array(pcm.buffer)
 for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384))
 return request('/align',{text,pcm:btoa(binary)},signal)
}
$('#align').onclick=()=>run(async signal=>{
 if(active.qwen){
  const take=active,draft=words.value,t=media.currentTime
  notice('Lippen am vorhandenen Ton ausrichten …')
  await alignQwen(take,signal)
  signal.throwIfAborted()
  activate(take)
  words.value=draft
  learner.coverage()
  jump(t)
  return
 }
 const text=words.value.trim()
 if(!text){words.focus();throw Error('Wortlaut eingeben.')}
 if(media.duration>90)throw Error('Für den Textabgleich maximal 90 Sekunden.')
 const form=germanSpeech(text)
 if(!form)throw Error('Bis zu 500 Zeichen in deutscher Sprechform eingeben.')
 notice('Text am Originalton ausrichten …')
 const ctx=new OfflineAudioContext(1,1,16000)
 const buffer=await ctx.decodeAudioData(await active.file.arrayBuffer())
 signal.throwIfAborted()
 const timing=await alignSamples(form.spoken,buffer.getChannelData(0),signal)
 signal.throwIfAborted()
 Object.assign(active,{text,form,marked:true},timing)
 activate(active)
})
const learner=(()=>{
 const key='articulation.v1'
 const use=$('#useArt'),rhythm=$('#useRhythm'),soft=$('#softTissue')
 const saved=readLocal(key,null)
 let model=saved?.model||articulation.empty(),examples=[],automatic=!saved
 const eligible=take=>take?.marks?.length&&!take.frames&&!take.lab?.B
 const enabled=take=>eligible(take)&&use.checked&&model.clips.length>0
 function coverage(){
  const out=$('#pairCoverage')
  out.textContent=''
  if(!studioMode||!model.clips.length||!words.value.trim())return
  // Entwurf nur zählen. Ohne Videomessung entstehen keine Lernziele.
  const letters=germanSpeech(words.value)?.spoken.toLowerCase().replaceAll('ß','ss').match(/[a-zäöü]+/g)
  if(!letters)return
  const phones=lautRig.phonemes([...letters.join('|')].map((c,i)=>[i*.06,c]))
  const ids=new Set(phones.slice(1).map((p,i)=>phones[i].code+p.code))
  if(!ids.size)return
  const rare=[...ids].filter(id=>(model.pairs[id]?.n||0)<3)
  out.textContent='Textentwurf · '+(ids.size-rare.length)+' von '+ids.size+' Paaren mindestens dreimal gelernt.'+
   (rare.length?' Zum Üben z. B. '+rare.slice(0,3).map(id=>id.split('').join('→')).join(', ')+'.':'')
 }
 function sync(){
  // Erst beim ersten eigenen Text. Ein abgeschaltetes oder zurückgesetztes
  // Modell bleibt auch beim nächsten Start aus. Text ist kein Lehrer.
  if(automatic&&eligible(active)&&!active.lab&&!active.demo&&examples.length){
   automatic=false
   for(const clip of examples)articulation.learn(model,clip)
   use.checked=model.clips.length>0
   save()
  }
  coverage()
  const trained=model.clips.length>0
  use.disabled=$('#forgetArt').disabled=!trained
  soft.disabled=!use.checked
  rhythm.disabled=!use.checked||!Object.keys(model.rhythm).length
  $('#learnExamples').disabled=examples.every(e=>model.clips.includes(e.key))
  $('#learnExamples').textContent=examples.length?'Aus '+examples.length+' Aufnahmen lernen':'Keine Laborzeitmarken'
  $('#learnVideo').hidden=!active?.file
  $('#learnVideo').disabled=!active?.marked||model.clips.includes(active?.learnKey)
  const pairs=Object.values(model.pairs)
  $('#learning summary').textContent=enabled(active)?'Lernmodus aktiv · '+pairs.length+' Lautpaare':'Lernmodus · Lautpaare'
  $('#learnInfo').textContent=trained?model.clips.length+' Clips · '+pairs.length+' Lautpaare · '+
   pairs.reduce((n,u)=>n+u.n,0)+' Übergänge':
   automatic&&examples.length?'Lernt beim ersten eigenen Text aus '+examples.length+' vermessenen Aufnahmen.':'Mundformen und Tempo aus Videos lernen.'
  $('#learnState').textContent=
   active?.file&&!active.marked?'Erst Text zuordnen.':
   !eligible(active)?'Video und Laborvergleich bleiben unverändert.':
   enabled(active)?'Lernwerte aktiv · '+(active.voice&&!active.aligned?'geschätzte Zeiten':'am Ton ausgerichtet'):
   'Grundbewegung aktiv'
  $('#transition').value=''
 }
 function save(){
  saveLocal(key,{model,on:use.checked,head:rhythm.checked,soft:soft.checked})
 }
 function change(){
  automatic=false
  sync()
  save()
  paint()
 }
 function train(clips){
  let count=0
  for(const clip of clips)if(articulation.learn(model,clip))count++
  if(count)use.checked=true
  notice(count?count+' Aufnahme(n) gelernt':'Bereits gelernt oder zu wenige Messwerte.',!count)
  change()
 }
 function init(){
  words.addEventListener('input',coverage)
  examples=schaedel.teachers()
  use.checked=!!saved?.on&&!!model.clips.length
  rhythm.checked=!!saved?.head
  soft.checked=saved?.soft??true
  // Ältere Lernstände enthalten die Übergänge, aber noch keine Geschwindigkeiten.
  if(!model.rates)for(const e of examples)if(model.clips.includes(e.key))articulation.learnRates(model,e.rows)
  use.onchange=rhythm.onchange=soft.onchange=change
  $('#learnExamples').onclick=()=>train(examples)
  $('#learnVideo').onclick=async()=>{
   const take=active
   if(!take?.file||!take.marked)return
   try{
    const digest=await crypto.subtle.digest('SHA-256',await take.file.arrayBuffer())
    if(active!==take)return
    take.learnKey=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
    train([{key:take.learnKey,marks:take.marks,rows:take.frames.map(f=>f.pose)}])
   }catch(e){notice('Video konnte nicht gelernt werden. '+e.message,true)}
  }
  $('#forgetArt').onclick=()=>{
   model=articulation.empty()
   use.checked=rhythm.checked=false
   change()
  }
  sync()
 }
 return {get model(){return model},init,sync,enabled,coverage}
})()

const portalMode=new URLSearchParams(location.search).get('portal')==='1'&&studioMode
function configureModes(){
 if(portalMode){
  document.body.classList.add('portal')
  for(const id of ['centerPortal','expandPortal','portalTip'])$('#'+id).hidden=false
  $('#centerPortal').onclick=()=>humanDraw?.portal?.center()
  $('#expandPortal').onclick=()=>$('.stage').requestFullscreen().catch(()=>notice('Vollbild nicht verfügbar',true))
 }
 const params=new URLSearchParams(location.search)
 const current=probeMode?'#experiments':portalMode?"#portal":!studioMode?'#conversation':!params.size||params.get('aufnahme')==='DiegoGNM'?'#standard':'#experiments'
 $(current).setAttribute('aria-current','page')
 const menu=$('#experimentsMenu')
 menu.onclick=()=>menu.hidePopover()
 if(studioMode)return
 if(probeMode){
  const cast=$('#cast'),characters=$('#characters')
  cast.hidden=$('#microphone').hidden=false
  characters.append($('#library .block'))
  characters.querySelector('h2').textContent='Figur wählen'
  characters.addEventListener('click',e=>{
   if(e.target.closest('button'))characters.hidePopover()
  })
  cast.querySelector('span').textContent=$('#ghoul').textContent
  cast.querySelector('img').src=$('#ghoul img').src
 }
 $('#layoutReset').hidden=true
 for(const [id,query] of Object.entries({labToggle:'labor=1',v2Toggle:'haut=2',meshToggle:'haut=3',humanToggle:'haut=4'})){
  const button=$('#'+id)
  const link=document.createElement('a')
  link.textContent=button.textContent
  link.href='?studio=1&'+query
  button.hidden=true
  button.after(link)
 }
 $('#speaker').append(voiceSelect,$('#voiceHint'))
 $('#liveAvatar').onchange=e=>selectAvatar(false,e.target.value==='vault',e.target.value==='ghulfrau',e.target.value==='fiete'?'fiete':null)
 voiceSelect.setAttribute('aria-label','Stimme')
 $('#generate span').textContent='Sprechen'
 $('#generate').title='Sprechen mit Enter'
 $('#words').placeholder='Was soll der Ghul sagen?'
 const count=()=>$('#count').textContent=words.value.length.toLocaleString('de-DE')+' Zeichen'
 words.addEventListener('input',count)
 configureDirections()
 count()
}
// Körper, Kopf und Kulisse gemeinsam laden, sonst bliebe ein leerer Kopf stehen.
async function loadFigure(id){
 const images=await Promise.all(figures[id].layers.map(async name=>{
  const image=new Image()
  image.src='../quelle/ebenen/'+name+'.webp'
  await image.decode()
  return image
 }))
 render.loadFigure(id,images)
}
async function init(){
 configureModes()
 configure()
 configureRig()
 configureEyes()
 configureTracking()
 configureLayout()
 configureVoices()
 showCorpus()
 lautRig.loadProfiles()
 render=await createHead($('#face'),$('#overlay'))
 for(const [index,nodes] of rigs.entries()){
  for(const node of nodes)if(node.dock&&(!render.dockName(node.dock)||index===1&&node.dock.startsWith('body')))delete node.dock
 }
 configureRig.end(true)
 configurePlates()
 const vault=$('#vault')
 const womanReady=loadFigure('ghulfrau').then(()=>{
  $('#ghulfrau').disabled=false
  $('#liveAvatar option[value=ghulfrau]').disabled=false
  $('#liveAvatar').disabled=false
 }).catch(()=>notice('Ghul-Frau konnte nicht geladen werden',true))
 const fieteReady=loadFigure('fiete').then(()=>{
  $('#fiete').disabled=false
  $('#liveAvatar option[value=fiete]').disabled=false
 }).catch(()=>notice('Fiete Funk konnte nicht geladen werden',true))
 const requestedActor=new URLSearchParams(location.search).get('figur')||(probeMode&&readLocal('lastActor','ghoul'))
 const requestedVault=requestedActor==='vault'
 const ready=vault.querySelector('img').decode().then(()=>{
  render.loadVault(vault.querySelector('img'))
  vault.disabled=false
  $('#liveAvatar').disabled=false
 }).catch(()=>notice('Vault Boy konnte nicht geladen werden',true))
 await schaedel.load()
 learner.init()
 if(requestedActor==='ghulfrau'){
  await womanReady
  if(!$('#ghulfrau').disabled)selectAvatar(false,false,true)
 }
 if(requestedActor==='fiete'){
  await fieteReady
  if(!$('#fiete').disabled)selectAvatar(false,false,false,'fiete')
 }
 if(requestedVault){
  await ready
  if(!vault.disabled)selectAvatar(false,true)
 }
 $('#expressionRow').hidden=studioMode||!isActor()
 updateFaceControls()
 if(studioMode){
  const first=register({...paarTest[0],lab:schaedel.sentences[0]},'Guten Morgen')
  register({...paarTest[1],lab:schaedel.sentences[1]},'Wir probieren')
  register({...paarTest[0],demo:true},'Video · Guten Morgen')
  await schaedel.start(first)
 }else{
  const idle=pcmPlayer(null,0)
  idle.seal()
  activate({media:idle,text:'',marks:[],cues:[[0,'X']],gestures:null})
  play.disabled=true
  $('#source').textContent='Live · bereit für Deinen Text'
  $('#motion').textContent='Figur wählen und Text eingeben'
  updateSubmit()
  if(probeMode){setupProbes();$('#trackEyes').disabled=false}
  else words.focus()
 }
 if(studioMode&&new URLSearchParams(location.search).get('labor')==='1')$('#labToggle').click()
 if(!skinV2Active&&new URLSearchParams(location.search).get('haut')==='2')$('#v2Toggle').click()
 if((portalMode||new URLSearchParams(location.search).get('haut')==='4')&&!humanActive)$('#humanToggle').click()
 if(new URLSearchParams(location.search).get('haut')==='3'&&!meshActive)$('#meshToggle').click()
}

// Breiten und Höhen in CSS-Pixeln. Beim Verkleinern des Fensters nur die Anzeige begrenzen.
function readLocal(key,fallback){
 try{return JSON.parse(localStorage.getItem('mundstuhl.'+key))??fallback}catch{return fallback}
}
function saveLocal(key,value){
 try{localStorage.setItem('mundstuhl.'+key,JSON.stringify(value))}
 catch{notice('Speichern im Browser nicht möglich.',true)}
}
let meshDraw,meshActive=false
let humanDraw,humanActive=false,humanRequest=0
async function openHuman(file){
 const request=++humanRequest
 const info=$('#humanInfo')
 info.textContent='Gesichtsformen laden …'
 try{
  const {loadHuman}=await import('./humanoit.js?v=2')
  const draw=await loadHuman(file,portalMode)
  if(request!==humanRequest){draw.dispose();return}
  humanDraw?.dispose()
  humanDraw=draw
  $('#portrait').append(draw.canvas)
  info.textContent=draw.label
  paint()
 }catch(error){
  if(request===humanRequest)info.textContent=(humanDraw?humanDraw.label+' · ':'')+error.message
 }
}
let skinStats,skinLabActive=false,skinV2Active=false
function resetSkinStats(){
 skinStats={start:0,n:0,skin:0,cpu:0}
}
function showSkinStats(sample,begin){
 const out=$(skinV2Active?'#v2Live':'#skinLive')
 $('#benchSkin').hidden=!sample
 if(!sample){out.textContent='Wangenversuch nur beim Ghoul';return}
 const s=skinStats
 const first=!s.start
 if(first)s.start=begin
 s.skin+=sample.ms
 s.cpu+=performance.now()-begin
 s.n++
 const elapsed=begin-s.start
 const paused=!media||media.paused
 if(first||elapsed>=600||paused){
  const fps=paused?'Pause':elapsed?Math.round((s.n-(s.continued?0:1))*1000/elapsed)+' FPS':'Messung …'
  const points=skinV2Active?'':' · '+sample.count+' Punkte'
  if(skinV2Active)out.title=sample.count+' Punkte · CPU-Zeit ohne GPU und Spracherzeugung'
  out.textContent=fps+points+' · Haut '+(s.skin/s.n).toFixed(2)+' ms · Render-CPU inkl. Haut '+(s.cpu/s.n).toFixed(2)+' ms'
  if(paused)resetSkinStats()
  else if(elapsed>=600)skinStats={start:begin,continued:true,n:0,skin:0,cpu:0}
 }
}
async function compareSkin(){
 const button=$('#benchSkin'),out=$('#skinResult')
 if(!render)return
 button.disabled=true
 try{
  const solve=render.makeTestSkin()
  const modes=['base','xpbd','volume'],times=modes.map(()=>[])
  for(let i=-15;i<100;i++){
   if($('#skinLab').hidden)return
   if(i%5===0){
    out.textContent=i<0?'Aufwärmen …':'Vergleich · '+i+' / 100'
    await new Promise(requestAnimationFrame)
   }
   const t=i*Math.PI/25,a=(1+Math.sin(t))/2
   const bones={jaw:[null,null,[561,662+24*a,172-6*a]]}
   const pose={cheek:1,width:10*Math.cos(t),tilt:2*Math.sin(2*t),corner:4*a,round:a}
   for(let j=0;j<3;j++){
    const k=(i+j+15)%3
    pose.skinLab={mode:modes[k]}
    if(!Number.isFinite(solve(pose,bones)))throw Error('Ungültige Verformung')
    if(i>=0)times[k].push(pose.skinLab.ms)
   }
  }
  out.textContent='100 Testposen · Haut in ms (Median / P95) · '+times.map((values,k)=>{
   values.sort((a,b)=>a-b)
   return ['Original','XPBD','+ Dicke'][k]+' '+values[49].toFixed(2)+' / '+values[94].toFixed(2)
  }).join(' · ')
 }catch(error){out.textContent=error.message}
 finally{button.disabled=false;resetSkinStats()}
}

function configureLayout(){
 let panelKey='panels',sizes=readLocal(panelKey,{})
 const handles=[]
 function handle(el,title,axis=1,sign=1,after=true){
  const side=axis&&el.matches('aside')
  const grip=document.createElement('div')
  const prop=axis?'height':'width',coord=axis?'clientY':'clientX'
  const key=side?el.id+'Height':el.id||'form'
  const pair=key==='sequence'
  grip.className='grip '+(axis?'across':'upright')
  grip.setAttribute('role','separator')
  grip.setAttribute('aria-label',title)
  grip.setAttribute('aria-orientation',axis?'horizontal':'vertical')
  grip.title=title+' · Ziehen oder Pfeiltasten · Doppelklick für Standard'
  grip.tabIndex=0
  if(side){
   grip.id=key
   $('main').append(grip)
  }else el[after?'after':'before'](grip)
  const min=side?220:axis?({transport:112,form:54,bas:125,params:145,sequence:75}[key]||52):key==='library'?200:285
  function limit(){
   if(side)return $('main').clientHeight-12
   if(!axis)return innerWidth<=1000?innerWidth-24:innerWidth*.5-(key==='library'?220:138)
   if(key==='transport'||key==='form')return Math.max(min,($('section').clientHeight-180)*.5)
   return Math.max(min,innerHeight-180)
  }
  function apply(){
   const value=typeof sizes[key]==='number'?clamp(sizes[key],min,limit()):null
   el.style[prop]=value===null?'':value+'px'
   if(side)grip.style.top=value===null?'calc(100% - 12px)':value+'px'
   if(!axis)document.documentElement.style.setProperty(key==='library'?'--leftWidth':'--rightWidth',el.style.width)
   grip.setAttribute('aria-valuemin',min)
   grip.setAttribute('aria-valuemax',Math.round(limit()))
   grip.setAttribute('aria-valuenow',Math.round(value??el.getBoundingClientRect()[prop]))
  }
  function reset(){
   delete sizes[key]
   if(pair)delete sizes.bas
   update()
  }
  let drag
  function start(e){
   drag={at:e[coord]||0,size:el.getBoundingClientRect()[prop],bas:$('#bas').offsetHeight}
  }
  function change(delta){
   const next=clamp(drag.size+delta*sign,min,limit())
   sizes[key]=next
   if(pair&&$('#bas').open)sizes.bas=Math.max(125,drag.bas+drag.size-next)
   update()
  }
  grip.onpointerdown=e=>{
   if(e.button)return
   e.preventDefault()
   start(e)
   grip.setPointerCapture(e.pointerId)
  }
  grip.onpointermove=e=>{if(drag&&grip.hasPointerCapture(e.pointerId))change(e[coord]-drag.at)}
  grip.onlostpointercapture=()=>{drag=null}
  grip.ondblclick=reset
  grip.onkeydown=e=>{
   const d=(axis?{ArrowUp:-1,ArrowDown:1}:{ArrowLeft:-1,ArrowRight:1})[e.key]
   if(e.key==='Home')reset()
   if(!d)return
   e.stopPropagation();e.preventDefault()
   start(e);change(d*(e.shiftKey?40:10));drag=null
  }
  handles.push(apply)
 }
 function update(){
  handles.forEach(fn=>fn())
  saveLocal(panelKey,sizes)
 }
 if(studioMode){
 handle($('#library'),'Breite der Bibliothek',0)
 handle($('#inspector'),'Breite der Einstellungen',0,-1,false)
 handle($('#library'),'Höhe der Bibliothek')
 handle($('#inspector'),'Höhe der Einstellungen')
 handle($('#transport'),'Höhe der Wiedergabe',1,-1,false)
 handle($('form'),'Höhe der Texteingabe',1,-1,false)
 for(const el of document.querySelectorAll('.block,#bas,#guide,#rigInfo')){
  handle(el,el.querySelector('h2,summary').textContent.trim()+' anpassen')
 }
 }
 const voices={}
 let otherControls
 function switchLayout(key){
  voices[panelKey]=voiceSelect.value
  // Im Versuch auch die Bewegungsregler unabhängig bedienen. Standard
  // und Echtzeitlabor teilen sich weiterhin ihre bisherigen Werte.
  const swap=skinV2Active!==(key==='v2Panels')
  if(swap){
   const current={}
   for(const [name,input] of Object.entries(sliders)){
    current[name]=input.value
    if(otherControls)input.value=otherControls[name]
   }
   otherControls=current
  }
  panelKey=key
  humanActive=key==='humanPanels'
  if(humanActive){
   if(!$('#editPanel').hidden)$('#rigTab').click()
   if(view.depth)$('#photoView').click()
  }
  document.body.classList.toggle('showHuman',humanActive)
  $('#humanSounds').hidden=!humanActive
  $('#humanPanel').hidden=!humanActive
  $('#portrait').classList.toggle('human',humanActive)
  pressed($('#humanToggle'),humanActive)
  if(humanActive&&!humanDraw)openHuman()
  meshActive=key==='meshPanels'
  $('#meshPanel').hidden=!meshActive
  $('#portrait').classList.toggle('bust',meshActive)
  pressed($('#meshToggle'),meshActive)
  skinLabActive=key==='labPanels'
  skinV2Active=key==='v2Panels'
  $('#normalizeOption').hidden=!skinLabActive
  voiceSelect.value=voices[key]||voiceSelect.value
  if(!voiceSelect.value)
   voiceSelect.value=localVoices()[0]?.voiceURI||qwenId(qwenVoices[0])
  voiceSelect.onchange()
  sizes=readLocal(panelKey,{})
  $('#skinLab').hidden=!skinLabActive
  $('#skinV2').hidden=!skinV2Active
  $('#hz').hidden=skinV2Active
  for(const id of ['sideTrack','limitStretch','softTissue'])$('#'+id).closest('label').hidden=skinV2Active
  $('#skinOption').hidden=isNora||skinV2Active
  $('#useArtLabel').textContent=skinV2Active?'Mundformen':'Mund und Kiefer'
  pressed($('#labToggle'),skinLabActive)
  pressed($('#v2Toggle'),skinV2Active)
  $('#layoutReset').title=key==='panels'?'Größen der Bereiche zurücksetzen':'Zurück zum Standardlayout'
  resize()
  resetSkinStats()
  if(swap)sliders.gap.oninput()
  else paint()
 }
 $('#humanToggle').onclick=()=>switchLayout(humanActive?'panels':'humanPanels')
 for(const button of document.querySelectorAll('#humanSounds button')){
  button.onclick=()=>previewSound(button.textContent)
 }
 $('#humanOpen').onclick=()=>$('#humanFile').click()
 $('#humanFile').onchange=e=>{
  const file=e.target.files[0]
  if(file)openHuman(file)
  e.target.value=''
 }
 $('#humanFront').onclick=()=>{$('#humanTurn').value=0;paint()}
 $('#humanTurn').oninput=()=>paint()
 $('#meshToggle').onclick=()=>switchLayout(meshActive?'panels':'meshPanels')
 $('#meshPanel').oninput=()=>paint()
 $('#meshFront').onclick=()=>{$('#meshTurn').value=0;paint()}
 $('#labToggle').onclick=()=>switchLayout(skinLabActive?'panels':'labPanels')
 $('#v2Toggle').onclick=()=>switchLayout(skinV2Active?'panels':'v2Panels')
 $('#v2Map').onclick=()=>{
  $('#v2Key').hidden=!$('#v2Key').hidden
  pressed($('#v2Map'),!$('#v2Key').hidden)
  resetSkinStats();paint()
 }
 const gain=$('#v2Gain')
 gain.oninput=()=>{
  $('#v2Percent').value=gain.value+' %'
  progress(gain)
  resetSkinStats();paint()
 }
 gain.oninput()
 $('#v2Mode').onchange=()=>{resetSkinStats();paint()}
 $('#skinMode').onchange=()=>{resetSkinStats();paint()}
 $('#benchSkin').onclick=compareSkin
 $('#layoutReset').onclick=()=>{
  if(panelKey!=='panels')return switchLayout('panels')
  for(const key of Object.keys(sizes))delete sizes[key]
  update()
 }
 const resize=()=>handles.forEach(fn=>fn())
 window.addEventListener('resize',resize)
 resize()
}

const meters={}
function motionMeter(key,label,row){
 const live=document.createElement('span')
 live.className='live'
 live.title=label+' · momentaner Wert nach Anwendung der Stärke'
 const bar=document.createElement('i')
 bar.className='activity'
 row.prepend(live)
 row.append(bar)
 const ranges={gap:24,width:15,round:1,tilt:4,chin:35,cheek:5,brow:7,torso:10,yaw:12,pitch:12,roll:6,blink:1,lookX:1,lookY:1}
 const angle=['yaw','pitch','roll'].includes(key)
 const percent=['round','blink','lookX','lookY'].includes(key)
 const signed=!['gap','round','chin','cheek','blink'].includes(key)
 bar.classList.toggle('signed',signed)
 meters[key]=p=>{
  const v=key==='torso'?(render.bones?.torso.dy||0):angle?p[key]*180/Math.PI:key==='chin'?p.jawAngle*180/Math.PI:key==='cheek'?(render.cheekShift??p.cheek*p.gap*.2):p[key]
  if(key==='torso')live.title='Brustbein · vertikale Bewegung in Porträtpixeln'
  if(key==='cheek')live.title=isNora?'Wangen · geschätzter Zug':'Wangen · größter lokaler Hautversatz in Porträtpixeln'
  const formatted=percent?Math.round(v*100)+' %':v.toFixed(1)+(angle||key==='chin'?'°':' px')
  if(live.textContent!==formatted)live.textContent=formatted
  const range=key==='cheek'&&!isNora?15:ranges[key]
  const ratio=clamp(v/range,-1,1)
  bar.style.setProperty('--pos',(signed?50+ratio*50:ratio*100)+'%')
 }
}

// Das Lid wird in Bildpixeln auf die jeweilige Vorlage kalibriert.
const lidFields=[
 ['strength','Lidschluss',0,100,100,'%'],['x','Lage ↔',-22,22,0,'px'],
 ['y','Lage ↕',-16,16,0,'px'],['width','Breite',60,150,100,'%'],
 ['height','Höhe',50,170,100,'%'],['slope','Schräglage',-55,55,0,'%']
]
const timingFields=[
 ['rate','Häufigkeit',0,200,100,'%'],['close','Schließen',40,250,85,'ms'],
 ['hold','Geschlossen',0,200,0,'ms'],['open','Öffnen',50,400,150,'ms']
]
function eyeProfile(saved){
 const read=(fields,data)=>Object.fromEntries(fields.map(([key,,min,max,initial])=>
  [key,Number.isFinite(data?.[key])?clamp(data[key],min,max):initial]))
 return {...read(timingFields,saved),double:saved?.double!==false,
  left:read(lidFields,saved?.left),right:read(lidFields,saved?.right)}
}
const eyeProfiles=avatarIds.map(id=>eyeProfile(readLocal(id+'Eyes',{})))
let eyeSide='left',lidTest='',lidStart,lidTimer
function endLidTest(){
 lidTest=''
 clearInterval(lidTimer)
 pressed($('#blinkTest'),false)
 pressed($('#holdLids'),false)
}
function showEyes(){
 const eyes=eyeProfiles[avatarIndex]
 pressed($('#eyeLeft'),eyeSide==='left')
 pressed($('#eyeRight'),eyeSide==='right')
 $('#doubleBlink').checked=eyes.double
 for(const fields of [lidFields,timingFields]){
  const group=fields===lidFields?eyes[eyeSide]:eyes
  for(const [key,,min,max,,unit] of fields){
   const el=$('#lid-'+key)
   el.value=group[key]
   el.previousElementSibling.value=el.value+' '+unit
   el.style.setProperty('--progress',100*(el.value-min)/(max-min)+'%')
  }
 }
}
function configureEyes(){
 function update(){
  saveLocal(avatarIds[avatarIndex]+'Eyes',eyeProfiles[avatarIndex])
  showEyes()
  paint()
 }
 for(const fields of [lidFields,timingFields]){
  const local=fields===lidFields
  for(const [key,label,min,max] of fields){
   const row=document.createElement('label')
   row.innerHTML=label+'<output></output><input type="range" id="lid-'+key+'" min="'+min+'" max="'+max+'">'
   row.lastChild.setAttribute('aria-label',label)
   row.lastChild.oninput=e=>{
    const eyes=eyeProfiles[avatarIndex]
    const group=local?eyes[eyeSide]:eyes
    group[key]=+e.target.value
    if(key==='rate'&&lidTest==='blink')lidStart=performance.now()
    update()
   }
   $(local?'#lidControls':'#timingControls').append(row)
  }
 }
 $('#eyeLeft').onclick=()=>{eyeSide='left';showEyes()}
 $('#eyeRight').onclick=()=>{eyeSide='right';showEyes()}
 $('#doubleBlink').onchange=e=>{eyeProfiles[avatarIndex].double=e.target.checked;update()}
 $('#resetEyes').onclick=()=>{eyeProfiles[avatarIndex]=eyeProfile();update()}
 function test(kind){
  const done=kind===lidTest
  endLidTest()
  if(!done){
   stopIdle()
   lidTest=kind
   pressed($(kind==='hold'?'#holdLids':'#blinkTest'),true)
   lidStart=performance.now()
   if(kind==='blink')lidTimer=setInterval(()=>paint(),32)
  }else if(!media?.currentTime||media.ended)startIdle()
  paint()
 }
 $('#blinkTest').onclick=()=>test('blink')
 $('#holdLids').onclick=()=>test('hold')
 $('#eyeTuning').ontoggle=e=>{if(!e.target.open&&lidTest)test(lidTest)}
 showEyes()
}
function sampleBlink(ms,eyes){
 const s=clamp(ms<0?1+ms/eyes.close:1-Math.max(0,ms-eyes.hold)/eyes.open)
 return s*s*(3-2*s)
}
// Die Medienzeit bestimmt auch beim Rückwärtsspulen die gleiche Lidstellung.
// Der Abstand der beiden Schläge lässt Zeit zum vollständigen Öffnen.
function blinkAt(ms,eyes,test=false){
 const rate=eyes.rate/100
 if(!rate)return 0
 const cycle=9400/rate
 const first=4760/rate
 const second=first+Math.max(320,eyes.close+eyes.hold+eyes.open+50)
 const now=(ms+(test?first-eyes.close-120:0))%cycle
 // Auch der Ausklang eines langen Schlags am Ende des Zyklus zählt.
 const last=8350/rate
 return Math.max(sampleBlink(now-1320/rate,eyes),sampleBlink(now-first,eyes),
  eyes.double?sampleBlink(now-second,eyes):0,
  sampleBlink(now-last,eyes),sampleBlink(now+cycle-last,eyes))
}
function eyePose(t){
 return {blink:blinkAt(t*1000,eyeProfiles[avatarIndex]),lookX:0,lookY:0}
}

const gazeTarget={x:0,y:0}
const attention=createAttention()
let stopTracking
const tracking=()=>probeMode&&$('#trackEyes').getAttribute('aria-pressed')==='true'
function trackPosition(face){
 // Frontkamera spiegeln. Iriszentren sind das Blickziel, nicht die
 // Blickrichtung der aufgenommenen Person.
 const a=face?.[468]??face?.[33],b=face?.[473]??face?.[263]
 if(!a||!b||!Number.isFinite(a.x+a.y+b.x+b.y)||Math.abs(b.x-a.x)<.035)return null
 const dead=v=>Math.sign(v)*clamp((Math.abs(v)-.025)/.32)
 return {x:dead(.5-(a.x+b.x)/2),y:dead((a.y+b.y)/2-.44)}
}
function configureTracking(){
 const button=$('#trackEyes'),info=$('#gazeState')
 if(probeMode){
  $('#microphone').after($('#gazeControl'))
  stopTracking=stop
  button.disabled=true
 }
 let session=null
 function stop(message='Kamera aus · Blick nach vorn.'){
  const current=session
  session=null
  if(current){
   clearTimeout(current.timer)
   current.worker?.terminate()
   current.cancelStart?.()
   for(const track of current.stream?.getTracks()||[])track.stop()
   current.video.srcObject=null
  }
  attention.reset()
  gazeTarget.x=gazeTarget.y=0
  humanDraw?.portal?.stop()
  cameraState('off')
  info.textContent=message
  info.classList.toggle('problem',probeMode&&message!=='Kamera aus · Blick nach vorn.')
  info.onclick=()=>info.classList.remove('problem')
  button.dispatchEvent(new Event('cameraoff'))
  if(media?.paused)paint()
 }
 function scan(current,worker){
  const video=current.video
  const fail=()=>{if(current===session)stop('Erkennung unterbrochen · Kamera aus.')}
  async function next(){
   if(current!==session)return
   if(video.readyState<2||video.currentTime===current.stamp){
    if(performance.now()-current.updated>2400)return fail()
    current.timer=setTimeout(next,80)
    return
   }
   current.stamp=video.currentTime
   current.updated=performance.now()
   try{
    const frame=await createImageBitmap(video)
    if(current!==session)return frame.close()
    current.timer=setTimeout(fail,2500)
    worker.postMessage(frame,[frame])
   }catch{fail()}
  }
  current.updated=performance.now()
  worker.onerror=fail
  worker.onmessage=({data})=>{
   if(current!==session)return
   clearTimeout(current.timer)
   if(data==='fehler')return fail()
   const point=data&&trackPosition({33:data[0],263:data[1]})
   const now=performance.now()
   attention.face(point,now)
   const visible=!attention.absent(now)
   const label=visible?'Blickkontakt · Bild bleibt lokal.':'Kamera an · Suche Gesicht …'
   if(info.textContent!==label)info.textContent=label
   button.classList.toggle('found',visible)
   if(media?.paused&&!idleTimer&&!idleFrame)paint()
   current.timer=setTimeout(next,Math.max(10,77-(now-current.updated)))
  }
  next()
 }
 function sample(current,tracker){
  if(current!==session)return
  try{
   const video=current.video
   const face=video.readyState>=2?tracker.detect(video).faceLandmarks[0]:null
   const target=trackPosition(face)
   if(humanActive)humanDraw?.portal?.track(target?face:null,video.videoWidth/video.videoHeight)
   const status=target?'Kamera an · Folgt Deiner Augenposition lokal.':'Kamera an · Keine Augen erkannt. Blick nach vorn.'
   if(info.textContent!==status)info.textContent=status
   let moved=false
   for(const key of ['x','y']){
    const d=(target?.[key]||0)-gazeTarget[key]
    if(Math.abs(d)<.003)continue
    gazeTarget[key]+=d*.36
    moved=true
   }
   // Die laufende Augenuhr malt schon mit der aktuellen Lidstellung.
   if(moved&&media?.paused&&!idleTimer&&!idleFrame)paint()
   current.timer=setTimeout(()=>sample(current,tracker),portalMode?32:80)
  }catch{stop('Erkennung unterbrochen · Kamera aus.')}
 }
 function cameraState(state){
  const on=state==='on'
  if(!on)button.classList.remove('found')
  pressed(button,on)
  button.setAttribute('aria-busy',String(state==='starting'))
  button.title=on?'Kamera ausschalten':state==='starting'?'Kamerastart abbrechen':'Kamera einschalten · lokale Blicksteuerung ohne Ton'
  button.setAttribute('aria-label',button.title)
 }
 cameraState('off')
 button.onclick=async e=>{
  e.stopPropagation()
  if(session)return stop()
  const video=document.createElement('video')
  video.muted=video.playsInline=true
  const current=session={video}
  info.classList.remove('problem')
  cameraState('starting')
  info.textContent='Lokale Erkennung wird vorbereitet …'
  try{
   // Nur die lokale Installation verwenden, auch wenn der Videoimport
   // für ein anderes Video bereits ein Modell vom CDN geladen hat.
   const worker=probeMode?await openEyeWorker(current):null
   if(current!==session)return
   const {tracker}=worker?{}:await (localTracker??=openTracker(false,true).catch(e=>{localTracker=null;throw e}))
   if(current!==session)return
   info.textContent='Warte auf Kamerafreigabe …'
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:480},height:{ideal:360}},audio:false})
   if(current!==session){stream.getTracks().forEach(t=>t.stop());return}
   current.stream=stream
   for(const track of stream.getVideoTracks())track.onended=()=>{
    if(current===session)stop('Kameraverbindung beendet.')
   }
   video.srcObject=stream
   info.textContent='Warte auf Kamerabild …'
   await video.play()
   if(current!==session)return
   cameraState('on')
   humanDraw?.portal?.center()
   if(worker)scan(current,worker)
   else sample(current,tracker)
  }catch(e){
   if(current!==session)return
   const errors={
    NotAllowedError:'Kamera blockiert. Prüfe die Kamerafreigabe für diese Seite.',
    NotFoundError:'Keine Kamera gefunden.',
    NotReadableError:'Kamera nicht lesbar. Prüfe, ob eine andere App sie belegt.'
   }
   stop(errors[e.name]||'Kamera oder lokales Gesichtsmodell nicht verfügbar.')
  }
 }
 let localTracker
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&session)stop()})
 window.addEventListener('pagehide',()=>{if(session)stop()})
}

const nodeNames={pin:'Ankerpunkt',joint:'Gelenk',follow:'Folgepunkt'}
function canConnect(nodes,from,to){
 for(let i=from;i!=null;i=nodes[i].parent)if(i===to)return false
 return true
}
const rigs=avatarIds.map(id=>id+'Rig').map(key=>{
 const saved=readLocal(key,[])
 if(!Array.isArray(saved)||saved.some(n=>!n||!Object.hasOwn(nodeNames,n.kind)))return []
 // Alte Einzelpunkte bleiben gültig. Nur geprüfte Kanten wieder einsetzen.
 const nodes=saved.map(n=>({...n}))
 nodes.forEach(n=>delete n.parent)
 saved.forEach(({parent},i)=>{
  if(Number.isInteger(parent)&&nodes[parent]&&canConnect(nodes,parent,i)){
   nodes[i].parent=parent
   delete nodes[i].dock
  }else if(typeof nodes[i].dock!=='string')delete nodes[i].dock
 })
 return nodes
})
let link=null,keepGrid=false,hoverDock=null
let tool='',chosen=-1,editing=false
// Die vier Werte je Griff sind dx/dy im Ruhebild und zusätzlich bei 18 px Öffnung.
const corrections=avatarIds.map(name=>{
 const key=name+'Warp1',changes=readLocal(key,{})
 const safe={}
 for(const [id,d] of Object.entries(changes)){
  if(/^(f\d+|g\d+_\d+|head|neck)$/.test(id)&&Array.isArray(d)&&d.length===4&&
   d.every(v=>Number.isFinite(v)&&Math.abs(v)<=48))safe[id]=d
 }
 const bindings={}
 for(const [id,p] of Object.entries(readLocal(key+'Anchors',{}))){
  if(/^(f\d+|g\d+_\d+|head|neck)$/.test(id)&&Array.isArray(p)&&p.length===2&&
   p.every(v=>Number.isFinite(v)&&Math.abs(v)<1500))bindings[id]=p
 }
 return {key,changes:safe,bindings,history:[]}
})
let mode='face',selected='',driven=false,placing=false
function configureRig(){
 const overlay=$('#overlay')
 const list=$('#nodeList'),anchors=$('#anchorList')
 anchors.onchange=()=>{selected=anchors.value;update()}
 const tools=[...document.querySelectorAll('#rigTools button')]
 const modes=[...document.querySelectorAll('#rigModes button')]
 const menu=$('#rigMenu'),grip=$('#linkGrip'),hint=$('#viewHint')
 const histories=avatarIds.map(()=>[])
 const history=()=>histories[avatarIndex]
 const nodes=()=>rigs[avatarIndex]
 const state=()=>corrections[avatarIndex]
 let drag
 function info(){
  const target=render?.targets?.find(t=>t.id===selected)
  const d=state().changes[selected]||[0,0,0,0]
  const i=driven?2:0
  $('#delta').value=target?target.label+' · '+d[i]+' / '+d[i+1]+' px':
   Object.keys(state().changes).length+' korrigierte Punkte'
  if(placing)$('#delta').value=target?target.label+' · '+Math.round(target.x)+' / '+Math.round(target.y)+' px':
   Object.keys(state().bindings).length+' versetzte Anker'
  $('#undoWarp').disabled=!state().history.length
  $('#resetWarp').disabled=placing?!state().bindings[selected]:!d[i]&&!d[i+1]
  $('#resetWarp').textContent=placing?'Anker zurücksetzen':'Punkt zurücksetzen'
 }
 function custom(){
  return editing&&mode==='custom'&&!view.depth
 }
 function showGesture(){
  const dock=render?.dockName(link?.dock||hoverDock)
  hint.classList.toggle('linking',!!link||!!dock)
  hint.textContent=dock?'Andocken · '+dock:link?.error||(link?link.to!=null?'Mit Punkt '+(link.to+1)+' verbinden':'Ziel wählen oder Folgepunkt setzen · Esc bricht ab':
   custom()?'Rechtsklick für Optionen · Umschalt + Ziehen verschiebt das Bild':
   view.depth?'Ziehen zum Drehen · Umschalt + Ziehen zum Verschieben':'Mausrad zum Zoomen · Ziehen zum Verschieben')
 }
 configureRig.positionGrip=()=>{
  grip.hidden=true
  if(!custom()||drag||link||!nodes()[chosen])return
  const node=nodes()[chosen],r=overlay.getBoundingClientRect(),stage=$('.stage').getBoundingClientRect()
  const scale=Math.min(r.width/overlay.width,r.height/overlay.height)
  const x=r.left-stage.left+r.width/2+(node.x-overlay.width/2)*scale
  const y=r.top-stage.top+r.height/2+(node.y-overlay.height/2)*scale
  if(x<0||x>stage.width||y<0||y>stage.height)return
  const offset=Math.max(24,22*scale*(isNora?.62:1)+12)
  // Den Plusgriff bei dicht gesetzten Punkten auf eine freie Seite legen.
  const dx=x+offset+12<stage.width?offset:-offset,dy=y<35?16:-16
  const side=[[dx,dy],[dx,-dy],[-dx,dy],[-dx,-dy]].find(([u,v])=>
   x+u>=12&&x+u<=stage.width-12&&y+v>=12&&y+v<=stage.height-12&&
   nodes().every(n=>Math.hypot((n.x-node.x)*scale-u,(n.y-node.y)*scale-v)>22))
  if(!side)return
  grip.style.left=x+side[0]-12+'px'
  grip.style.top=y+side[1]-12+'px'
  grip.hidden=false
 }
 function update(save=false){
  const node=nodes()[chosen]
  $('#nodeCount').value=nodes().length
  list.replaceChildren(...nodes().map((n,i)=>new Option(nodeNames[n.kind]+' '+(i+1)+' · '+n.x+' / '+n.y,i)))
  list.disabled=!nodes().length
  list.selectedIndex=chosen
  $('#nodeFields').hidden=!node
  $('#nodeOptions').disabled=!node
  $('#undoNode').disabled=!history().length
  if(node){
   $('#jointFields').hidden=node.kind!=='joint'
   const children=nodes().flatMap((n,i)=>n.parent===chosen?[i+1]:[])
   const links=[]
   if(node.dock&&render)links.push('Angedockt · '+render.dockName(node.dock))
   if(node.parent!=null)links.push('Von Punkt '+(node.parent+1))
   if(children.length)links.push('Zu '+(children.length===1?'Punkt ':'Punkten ')+children.join(', '))
   $('#nodeLink').textContent=links.join(' · ')||'Noch nicht verbunden'
   for(const k of ['radius','driver','angle'])$('#'+k).value=node[k]
   $('#radiusValue').value=node.radius+' px'
   $('#angleValue').value=node.angle+'°'
  }
  $('#editState').value=editing?'Bearbeiten':'Vorschau'
  $('#nodeHint').textContent=placing?'Anker an die neue Stelle ziehen oder auswählen und ins Bild klicken. Umschalt + Ziehen verschiebt die Ansicht.':mode==='grid'?'Türkise Kreuzungen ziehen. Die Haut folgt weich im Umkreis. Für Details ins Bild zoomen.':
   mode==='face'?'Gesicht und Kiefer ziehen. Für einen neuen Ast ein Werkzeug wählen und vom gewünschten Punkt aus ziehen.':
   (tool?nodeNames[tool]+' setzen. ':'')+'Von einem Griff aus ziehen oder eigenen Punkt auf einen Griff ziehen. Plus verlängert den Ast. Rechtsklick öffnet das Menü.'
  $('#deform').hidden=mode==='custom'
  pressed($('#placeAnchor'),placing)
  pressed($('#pullSkin'),!placing)
  anchors.hidden=!placing
  if(placing&&render){
   if(anchors.dataset.mode!==mode){
    anchors.dataset.mode=mode
    anchors.replaceChildren(new Option('Anker auswählen …',''),...render.grips[mode].map(h=>new Option(h.label,h.id)))
   }
   anchors.value=selected
  }
  $('#driveLabel').hidden=placing
  $('#driven').checked=driven
  $('#warpHelp').textContent=placing?'Beim Versetzen entfallen beide Korrekturen dieses Punkts. Zurück stellt sie wieder her.':driven?'Beim Bearbeiten siehst Du die volle Korrektur. Beim Sprechen wächst sie mit der Öffnung.':
   'Die Korrektur bleibt auch in Ruhe sichtbar.'
  modes.forEach(b=>pressed(b,b.dataset.mode===mode))
  tools.forEach(b=>pressed(b,b.dataset.kind===tool))
  overlay.classList.toggle('editing',!$('#editPanel').hidden)
  if(!drag)overlay.style.cursor=link?'crosshair':''
  showGesture()
  configureRig.positionGrip()
  $('#finishEdit').disabled=!editing
  if(save)saveLocal(avatarIds[avatarIndex]+'Rig',nodes())
  paint()
  info()
 }
 function edit(next,kind='',hide=true){
  if(drag)finish(true)
  closeMenu()
  link=null
  hoverDock=null
  if(next!=='custom'||mode!=='custom')keepGrid=mode==='grid'&&next==='custom'
  if(mode!==next)selected=''
  if(next==='custom')placing=false
  if(next==='custom'&&view.depth)$('#photoView').click()
  mode=next
  stopIdle()
  editing=true;tool=kind
  update()
  if(hide&&innerWidth<=1000){
   $('#inspector').hidden=true
   $('#config').setAttribute('aria-expanded','false')
  }
 }
 configureRig.end=(reset=false)=>{
  if(drag)finish(true)
  closeMenu()
  link=null
  editing=false;tool='';placing=false;hoverDock=null
  if(reset){chosen=nodes().length-1;selected=''}
  update()
 }
 configureRig.open=()=>edit('face','',false)
 $('#finishEdit').onclick=()=>configureRig.end()
 for(const b of modes)b.onclick=()=>edit(b.dataset.mode)
 for(const b of tools)b.onclick=()=>edit('custom',b.dataset.kind)
 $('#placeAnchor').onclick=()=>{placing=true;edit(mode)}
 $('#pullSkin').onclick=()=>{placing=false;edit(mode)}
 $('#driven').onchange=e=>{driven=e.target.checked;edit(mode)}
 list.onchange=()=>{chosen=list.selectedIndex;edit('custom')}
 function snapshot(){
  return {nodes:nodes().map(n=>({...n})),chosen}
 }
 function record(before){
  if(JSON.stringify(before.nodes)===JSON.stringify(nodes()))return update()
  history().push(before)
  if(history().length>60)history().shift()
  update(true)
 }
 function changeNode(change){
  if(drag||!nodes()[chosen])return
  const before=snapshot()
  change(nodes()[chosen])
  link=null
  closeMenu()
  record(before)
 }
 function dockNode(node,id){
  delete node.parent
  node.dock=id
 }
 function addNode(kind,p,target){
  if(nodes().length>=32){
   notice('Maximal 32 eigene Punkte pro Figur.',true)
   return false
  }
  const {x,y}=target||p
  chosen=nodes().push({kind,x:Math.round(x),y:Math.round(y),driver:'chin',radius:isNora?52:90,angle:12})-1
  if(target?.id)dockNode(nodes()[chosen],target.id)
  return true
 }
 $('#undoNode').onclick=()=>{
  if(drag||!history().length)return
  const last=history().pop()
  rigs[avatarIndex]=last.nodes
  chosen=last.chosen
  edit('custom','',false)
  saveLocal(avatarIds[avatarIndex]+'Rig',nodes())
 }
 for(const k of ['radius','driver','angle']){
  const input=$('#'+k)
  let before
  input.oninput=e=>{
   if(drag||!nodes()[chosen])return
   before??=snapshot()
   nodes()[chosen][k]=k==='driver'?e.target.value:+e.target.value
   update(true)
  }
  input.onchange=()=>{
   if(before)record(before)
   before=null
  }
 }
 $('#removeNode').onclick=$('#deleteNode').onclick=()=>changeNode(()=>{
  nodes().splice(chosen,1)
  for(const n of nodes()){
   if(n.parent===chosen)delete n.parent
   else if(n.parent>chosen)n.parent--
  }
  chosen=Math.min(chosen,nodes().length-1)
 })
 function closeMenu(){
  if(menu.matches(':popover-open'))menu.hidePopover()
 }
 function openMenu(i,x,y){
  if(drag||!nodes()[i])return
  chosen=i
  if($('#editPanel').hidden)$('#editTab').click()
  edit('custom',tool,false)
  const node=nodes()[i]
  $('#rigTitle').textContent='Punkt '+(i+1)
  for(const b of menu.querySelectorAll('[data-type]'))pressed(b,node.kind===b.dataset.type)
  $('#detachNode').hidden=node.parent==null&&!node.dock
  if(node.dock)$('#detachNode').textContent='Von „'+render.dockName(node.dock)+'“ trennen'
  if(node.parent!=null)$('#detachNode').textContent='Von Punkt '+(node.parent+1)+' trennen'
  menu.showPopover()
  menu.style.left=clamp(x+12,6,innerWidth-menu.offsetWidth-6)+'px'
  menu.style.top=clamp(y-12,6,innerHeight-menu.offsetHeight-6)+'px'
  menu.querySelector('[aria-pressed=true]').focus({preventScroll:true})
 }
 $('#nodeOptions').onclick=e=>{
  const r=e.currentTarget.getBoundingClientRect()
  openMenu(chosen,r.left,r.bottom)
 }
 for(const b of menu.querySelectorAll('[data-type]'))b.onclick=()=>changeNode(node=>{node.kind=b.dataset.type})
 $('#detachNode').onclick=()=>changeNode(node=>{delete node.parent;delete node.dock})
 function startLink(){
  closeMenu()
  const {x,y}=nodes()[chosen]
  link={from:chosen,x,y}
  update()
 }
 $('#startLink').onclick=startLink
 grip.onclick=e=>{if(!e.detail&&custom())startLink()}
 function aim(p,target){
  const from=chosen,to=target?.index,dock=target?.id
  const error=to!=null&&!canConnect(nodes(),from,to)?'Nicht möglich · Die Verbindung würde einen Kreis bilden.':''
  link={from,x:p.x,y:p.y,to,dock,error}
  showGesture()
 }
 function connect(){
  const {from,to,dock,x,y,error}=link
  link=null
  if(error)return error
  if(dock)return dockNode(nodes()[from],dock)
  if(to!=null)chosen=to
  else if(!inside({x,y})||!addNode('follow',{x,y}))return
  delete nodes()[chosen].dock
  nodes()[chosen].parent=from
 }
 // Die Werkzeugleiste unterstützt sowohl Klicks als auch natives Drag & Drop.
 const mime='application/x-mundstuhl-point'
 for(const b of tools)b.ondragstart=e=>{
  e.dataTransfer.setData(mime,b.dataset.kind)
  e.dataTransfer.effectAllowed='copy'
 }
 overlay.ondragover=e=>{
  if(!drag&&!view.depth&&inside(position(e))&&e.dataTransfer.types.includes(mime)){
   e.preventDefault()
   e.dataTransfer.dropEffect='copy'
   hover(position(e))
  }
 }
 overlay.ondragleave=()=>hover(null)
 overlay.ondrop=e=>{
  const kind=e.dataTransfer.getData(mime),p=position(e)
  if(drag||view.depth||!inside(p)||!Object.hasOwn(nodeNames,kind))return
  e.preventDefault()
  const before=snapshot()
  const target=hit(p,12)
  edit('custom',kind)
  if(addNode(kind,p,target?.id?target:null)){
   if(target?.index!=null)nodes()[chosen].parent=target.index
   record(before)
  }
 }
 function set(id,d){
  if(d.some(Boolean))state().changes[id]=d
  else delete state().changes[id]
 }
 function bind(id,point){
  if(point)state().bindings[id]=point
  else delete state().bindings[id]
 }
 function persist(){
  const {key,changes,bindings}=state()
  saveLocal(key,changes)
  saveLocal(key+'Anchors',bindings)
 }
 function commit(id,before,origin=state().bindings[id]||null){
  const {changes,bindings,history}=state()
  const after=changes[id]||[0,0,0,0]
  if(before.every((v,i)=>v===after[i])&&origin===(bindings[id]||null))return
  history.push({id,before,origin,driven,placing})
  if(history.length>60)history.shift()
  persist()
 }
 $('#undoWarp').onclick=()=>{
  const entry=state().history.pop()
  if(!entry)return
  set(entry.id,entry.before)
  bind(entry.id,entry.origin)
  persist()
  placing=entry.placing
  driven=entry.driven
  edit(entry.id.startsWith('g')?'grid':'face','',false)
  selected=entry.id
  update()
 }
 $('#resetWarp').onclick=()=>{
  const before=state().changes[selected]
  if(placing){
   const origin=state().bindings[selected]
   bind(selected,null)
   set(selected,[])
   commit(selected,before||[0,0,0,0],origin)
   return update()
  }
  if(!before)return
  const d=before.slice()
  d.fill(0,driven?2:0,driven?4:2)
  set(selected,d)
  commit(selected,before)
  update()
 }
 function position(e){
  const r=overlay.getBoundingClientRect()
  const scale=Math.min(r.width/overlay.width,r.height/overlay.height)
  return {x:Math.round((e.clientX-r.left-r.width/2)/scale+overlay.width/2),
   y:Math.round((e.clientY-r.top-r.height/2)/scale+overlay.height/2),scale}
 }
 function onRadius(p,t){
  const g=render.radiusGrip
  if(!g||link)return false
  const d=Math.hypot(g.x-p.x,g.y-p.y)
  return d*p.scale<Math.max(10,10*p.scale)&&(!t||d<Math.hypot(t.x-p.x,t.y-p.y))
 }
 function inside(p){
  return p.x>=0&&p.y>=0&&p.x<overlay.width&&p.y<overlay.height
 }
 function hit(p,tolerance,except){
  if(custom())tolerance=Math.max(tolerance,18*p.scale*(isNora?.62:1))
  let best
  for(const t of render.targets){
   if(except!=null&&t.index===except)continue
   const grid=t.id?.startsWith('g')
   const distance=Math.hypot(t.x-p.x,t.y-p.y)*p.scale+(grid&&($('#editPanel').hidden||custom())?2:0)
   if(custom()&&grid&&distance>Math.max(6,7*p.scale))continue
   if(custom()&&t.index!=null&&best?.id&&distance<=tolerance+1){best=t;tolerance=distance;continue}
   if(distance<tolerance){tolerance=distance;best=t}
  }
  return best
 }
 function hover(p){
  const id=p?hit(p,12)?.id:null
  if(id===hoverDock)return
  hoverDock=id
  showGesture()
  paint()
 }
 overlay.onpointerleave=()=>{if(!drag&&hoverDock)hover(null)}
 overlay.oncontextmenu=e=>{
  if(!render?.targets||view.depth||e.shiftKey)return
  const p=position(e),t=hit(p,14)
  if(t?.index==null)return
  e.preventDefault()
  openMenu(t.index,e.clientX,e.clientY)
 }
 function capture(e,p){
  Object.assign(drag,{p,pointer:e.pointerId})
  e.stopPropagation()
  overlay.setPointerCapture(e.pointerId)
  overlay.style.cursor=''
  overlay.classList.add('dragging')
 }
 grip.onpointerdown=e=>{
  if(e.button!==0||drag||!custom())return
  drag={connect:true,grip:true,before:snapshot()}
  capture(e,position(e))
  startLink()
 }
 overlay.onpointerdown=e=>{
  if(!render?.targets||e.button!==0||drag||e.shiftKey)return
  if(menu.matches(':popover-open')){
   e.stopPropagation()
   return closeMenu()
  }
  const p=position(e)
  if(!inside(p))return
  const t=hit(p,e.pointerType==='touch'?18:12)
  const body=t?.id?.startsWith('body')
  const drop=placing&&!t&&selected
  if(placing&&t?.index!==undefined)return
  if((!t&&!custom()&&!drop)||(view.depth&&t?.index!==undefined))return
  if($('#editPanel').hidden){
   const next=t.index!==undefined?'custom':t.id.startsWith('g')?'grid':'face'
   $('#editTab').click()
   if(mode!==next)edit(next,'',false)
  }else if((t?.index!=null||body)&&!custom())edit('custom','',false)
  else if(!editing)edit(mode,'',false)
  hoverDock=null
  if((t?.id&&!custom())||drop){
   selected=t?.id||selected
   drag={id:selected,before:state().changes[selected]||[0,0,0,0],origin:state().bindings[selected]||null}
  }else{
   const before=snapshot()
   if(link){
    aim(p,t)
    drag={connect:true,before}
   }else if(onRadius(p,t)){
    drag={radius:true,node:nodes()[chosen],before}
   }else{
    if(t?.index!=null)chosen=t.index
    else if(!addNode(tool||(t?'follow':'joint'),p,t))return
    const node=nodes()[chosen]
    drag={node,added:t?.index==null,before,x:node.x,y:node.y}
   }
   selected=''
  }
  capture(e,p)
  if(drop)relocate(p)
  update()
 }
 function relocate(p){
  const {id,before}=drag
  if(!drag.moved&&before.some(Boolean)){
   set(id,[])
   paint()
  }
  const point=render.pick(p.x,p.y)
  if(point){
   bind(id,point)
   drag.moved=true
  }else if(!drag.moved)set(id,before)
 }
 overlay.onpointermove=e=>{
  if(!render?.targets)return
  const p=position(e)
  if(!drag){
   const t=hit(p,12)
   overlay.style.cursor=e.shiftKey?'grab':link?'crosshair':onRadius(p,t)?'ns-resize':t?'grab':''
   if(link){
    aim(p,t)
    paint()
   }else if(custom())hover(p)
   return
  }
  if(e.pointerId!==drag.pointer)return
  const dx=p.x-drag.p.x,dy=p.y-drag.p.y
  const {node,id,before}=drag
  if(drag.connect){
   if(Math.hypot(dx,dy)*p.scale>3)drag.moved=true
   aim(p,hit(p,16))
  }else if(placing){
   if(!drag.moved&&Math.hypot(dx,dy)*p.scale<2)return
   relocate(p)
  }else if(drag.radius){
   if(Math.hypot(dx,dy)*p.scale<2)return
   node.radius=clamp(Math.round(Math.hypot(node.x-p.x,node.y-p.y)),20,200)
   $('#radius').value=node.radius
   $('#radiusValue').value=node.radius+' px'
  }else if(node){
   const target=(!drag.added||!node.dock)&&Math.hypot(dx,dy)*p.scale>3&&hit(p,14,chosen)
   if(target&&(!drag.added||target.id)){
    // Beim Einrasten bleibt der Startpunkt an seiner ursprünglichen Stelle.
    node.x=drag.x;node.y=drag.y
    aim(p,target)
   }else{
    if(link){link=null;showGesture()}
    node.x=clamp(drag.x+dx,0,overlay.width-1)
    node.y=clamp(drag.y+dy,0,overlay.height-1)
   }
  }else{
   const i=driven?2:0,d=before.slice()
   const yaw=view.depth?view.yaw*Math.PI/180:0,pitch=view.depth?view.pitch*Math.PI/180:0
   const scale3d=render.cameraScale||1
   const x=d[i]+dx/(scale3d*Math.cos(yaw))
   const y=d[i+1]+(dy+dx*Math.tan(yaw)*Math.sin(pitch))/(scale3d*Math.cos(pitch))
   // Begrenze den Zug relativ zum Radius, damit ein einzelner Griff das Netz nicht umklappt.
   const limit=(id==='neck'?48:id.startsWith('g')?19:33)*(isNora ? .62 : 1)
   const scale=Math.min(1,limit/(Math.hypot(x,y)||1))
   d[i]=Math.round(x*scale);d[i+1]=Math.round(y*scale)
   set(id,d)
  }
  paint()
  info()
 }
 function finish(cancel){
  const {id,before,origin,grip,moved,pointer}=drag
  drag=null
  overlay.classList.remove('dragging')
  if(overlay.hasPointerCapture(pointer))overlay.releasePointerCapture(pointer)
  if(id){
   if(cancel){set(id,before);bind(id,origin)}
   else commit(id,before,origin)
   return update()
  }
  let warning
  if(cancel){
   rigs[avatarIndex]=before.nodes
   chosen=before.chosen
   link=null
  }else if(link&&(!grip||moved))warning=connect()
  record(before)
  if(warning)hint.textContent=warning
 }
 document.addEventListener('keydown',e=>{
  if($('#editPanel').hidden)return
  if(e.key==='Escape'&&drag)return finish(true)
  if(e.key==='Escape'&&link){link=null;return update()}
  if(e.target.matches?.('input,textarea'))return
  if(e.key==='Escape'&&placing)$('#pullSkin').click()
  else if(!drag&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
   e.preventDefault()
   $(mode==='custom'?'#undoNode':'#undoWarp').click()
  }
 })
 overlay.onpointerup=e=>{
  if(drag?.pointer!==e.pointerId)return
  if(drag.connect||drag.node)overlay.onpointermove(e)
  finish(false)
 }
 overlay.onlostpointercapture=overlay.onpointercancel=e=>{if(drag?.pointer===e.pointerId)finish(true)}
 configureRig.end(true)
}

// Keine Ruhelosigkeit beim Einzelbildvergleich. Nur vor dem ersten Start
// und nach dem Aussprechen darf die Augenuhr unabhängig vom Ton laufen.
let idleTimer,idleFrame
function stopIdle(){
 cancelAnimationFrame(idleFrame)
 idleFrame=null
 clearInterval(idleTimer)
 idleTimer=null
 idleClock=null
}
function startIdle(){
 stopIdle()
 if(lidTest||!$('#idle').checked||!media?.paused||preview||editing)return
 const continueBlink=media.ended&&!studioMode&&isActor()&&expression.value!=='old'
 const origin=performance.now()+(continueBlink||!studioMode&&isActor()&&expression.value==='alive'?0:900)
 function tick(){
  if(!media.paused||editing||preview)return stopIdle()
  if(performance.now()>=origin&&!document.hidden&&!busy&&(settings.blink||settings.lookX||settings.lookY)){
   idleClock=media.currentTime+(performance.now()-origin)/1000
   paint(media.currentTime,idleClock)
  }
 }
 if(active.conversation){
  let due=0
  const next=now=>{
   idleFrame=requestAnimationFrame(next)
   if(now+2<due)return
   due=Math.max(now-2,due)+1000/30
   tick()
  }
  idleFrame=requestAnimationFrame(next)
 }else idleTimer=setInterval(tick,40)
}
$('#idle').onchange=()=>{
 if($('#idle').checked&&(media?.currentTime===0||media?.ended))startIdle()
 else{stopIdle();paint()}
}

function configurePlates(){
 $('#copyPrompt').onclick=async()=>{
  const text=$('#platePrompt')
  try{
   await navigator.clipboard.writeText(text.value)
   notice('Vorlage kopiert')
  }catch{ text.select();notice('Vorlage markiert · Strg + C zum Kopieren') }
 }
 const hint=$('#plateHint')
 $('#applyPlates').onclick=async()=>{
  const files=['basePlate','headPlate','hairPlate'].map(id=>$('#'+id).files[0])
  if(!files[0]||!files[1])return hint.textContent='Bitte Körper und Kopf wählen.'
  const bitmaps=[]
  try{
   for(const file of files.filter(Boolean)){
    if(file.type!=='image/png')throw Error('PNG-Dateien verwenden.')
    const bitmap=await createImageBitmap(file)
    bitmaps.push(bitmap)
    if(bitmap.width!==bitmaps[0].width||bitmap.height!==bitmaps[0].height||
     Math.abs(bitmap.width/bitmap.height-.8)>.005||bitmap.height>4096)
     throw Error('Gleiche Bildmaße in 4∶5 bis 4096 px Höhe erforderlich.')
    const c=document.createElement('canvas')
    c.width=c.height=128
    const ctx=c.getContext('2d')
    ctx.drawImage(bitmap,0,0,128,128)
    const rgba=ctx.getImageData(0,0,128,128).data
    let clear=false,solid=false
    for(let i=3;i<rgba.length;i+=4){clear||=rgba[i]<8;solid||=rgba[i]>127}
    if(!solid||(bitmaps.length===1?clear:!clear))throw Error('Körper deckend, Kopf und Haare mit echtem Alphakanal liefern.')
   }
   render.plates(bitmaps)
   selectAvatar(false)
   hint.textContent=bitmaps.length+' Ebenen aktiv · nur in diesem Tab'
  }catch(e){hint.textContent=e.message}
  finally{bitmaps.forEach(im=>im.close())}
 }
 $('#clearPlates').onclick=()=>{
  render.plates([])
  for(const el of document.querySelectorAll('#plates input'))el.value=''
  hint.textContent='Original aktiv'
  paint()
 }
}

window.addEventListener('pagehide',()=>{cancelStream();stopIdle();media?.pause()})
init().catch(e=>notice(e.message,true))
