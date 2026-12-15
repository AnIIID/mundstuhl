import {standard,scoreFor,targets,simulate,sample,skinPoints} from './artikulation.mjs'

const $=id=>document.getElementById(id)
const on=id=>$(id).getAttribute('aria-pressed')==='true'
const press=(id,value)=>$(id).setAttribute('aria-pressed',String(value))
const number=(n,d=1)=>n.toFixed(d).replace('.',',')
const settings={...standard}
const eye={strength:100,x:0,y:0,width:100,height:100,slope:0}
const model={nodes:[],changes:{},regulate:true,shape:{curve:100,earLeft:0,earRight:0},
  eyes:{left:eye,right:eye},lookX:0,lookY:0,chin:1,cheek:1}
const metrics=[
  ['Lippenöffnung','px',0,24,p=>p.gap],
  ['Breite','px',-15,15,p=>p.width],
  ['Rundung','%',0,100,p=>p.round*100],
  ['Kiefer','°',0,23,p=>p.jawAngle*180/Math.PI],
  ['Wangenzug','px',0,14,p=>Math.max(Math.hypot(p.leftX,p.leftY),Math.hypot(p.rightX,p.rightY))]
]
const channels=[
  ['lips','Lippen',15,180,'ms'],['jaw','Kiefer',25,240,'ms'],['skin','Wangen',30,350,'ms'],
  ['coupling','Nachbarzug',0,100,'%'],['damping','Dämpfung',65,140,'%']
]
const takes=[]
let render,media,input,track,wordAt,pairAt,frame,selected=0

function notice(message) {
  $('status').hidden=!message
  $('status').textContent=message
}
window.notice=notice // Fehlermeldungen des lokalen Browser-Sprechers.
function configure() {
  for (const [i,[name,unit,min,max]] of metrics.entries()) {
    const row=document.createElement('button')
    row.className='metric'
    row.title=name+' auf der Zeitachse anzeigen'
    row.style.setProperty('--origin',-100*min/(max-min)+'%')
    row.innerHTML='<span class="name">'+name+'</span><output class="goal"></output><output class="actual"></output>'+
      '<span class="track"><i class="goal"></i><i class="actual"></i></span>'
    row.onclick=()=>selectMetric(i)
    for (const output of row.querySelectorAll('output')) {
      output.setAttribute('aria-label',(output.className==='goal'?'Ziel':'Ist')+' in '+unit)
    }
    $('meters').append(row)
    $('metric').add(new Option(name,i))
  }
  $('metric').onchange=()=>selectMetric(+$('metric').value)
  for (const [id,label,min,max] of channels) {
    const row=document.createElement('label')
    row.innerHTML=label+'<output></output><input type="range">'
    const slider=row.lastChild
    Object.assign(slider,{id,min,max})
    slider.setAttribute('aria-label',label)
    slider.oninput=()=>{
      settings[id]=+slider.value
      compute()
    }
    $('parameters').append(row)
  }
  $('defaults').onclick=()=>{Object.assign(settings,standard);compute()}
  for (const key of ['inertia','direct']) $(key).onclick=()=>{
    press('inertia',key==='inertia')
    press('direct',key==='direct')
    compute()
  }
  for (const key of ['photo','depth']) $(key).onclick=()=>{
    press('photo',key==='photo')
    press('depth',key==='depth')
    $('portrait').classList.toggle('depth',on('depth'))
    paint()
  }
  $('closeup').onclick=()=>{
    press('closeup',!on('closeup'))
    $('portrait').classList.toggle('close',on('closeup'))
    paint()
  }
  for (const id of ['rig','net','flow']) $(id).onchange=()=>paint()
  $('info').onclick=()=>{$('about').showModal();media?.pause()}
  selectMetric(0)
}

function selectMetric(i) {
  selected=i
  $('metric').value=i
  Array.from($('meters').children).forEach((el,k)=>el.setAttribute('aria-pressed',k===i))
  $('seek').setAttribute('aria-label','Abspielposition · '+metrics[i][0])
  if (track) drawChart()
}

function compute() {
  const direct=on('direct')
  for (const [id,,min,max,unit] of channels) {
    const slider=$(id)
    slider.disabled=direct && id!=='coupling'
    slider.value=settings[id]
    slider.previousElementSibling.value=settings[id]+' '+unit
    slider.style.setProperty('--v',100*(settings[id]-min)/(max-min)+'%')
  }
  $('defaults').disabled=channels.every(([id])=>standard[id]===settings[id])
  $('hint').textContent=direct?'Alle Gelenke erreichen ihr Ziel sofort. Der Nachbarzug bleibt aktiv.':
    input?.some(row=>row.contact)?'Lippen führen, Wangen folgen. Bei M, B und P schließen sich die Lippen zur Lautmarke.':
    'Die Wangen folgen dem Zug von Lippen und Kiefer. Wähle einen Messwert für den Kurvenvergleich.'
  if (!input) return
  track=simulate(input,direct?{...settings,lips:0,jaw:0,skin:0}:settings)
  drawChart()
  paint()
}

function drawChart() {
  const [,,min,max,read]=metrics[selected]
  const x=t=>(t*1200/media.duration).toFixed(2)
  const y=p=>(96-92*clamp((read(p)-min)/(max-min))).toFixed(2)
  let target='',actual='',contacts='',start=null
  for (const row of track) {
    const pos=x(row.t)
    target+=(target?'L':'M')+pos+','+y(row.goal)
    actual+=(actual?'L':'M')+pos+','+y(row.pose)
    if (row.contact) start??=pos
    if (start!=null && (!row.contact || row===track.at(-1))) {
      contacts+='M'+start+',0H'+pos+'V100H'+start+'Z'
      start=null
    }
  }
  $('contacts').setAttribute('d',contacts)
  $('targetLine').setAttribute('d',target)
  $('motionLine').setAttribute('d',actual)
}

function paint() {
  if (!media || !track) return
  const t=media.currentTime
  const {pose,goal,contact}=sample(track,t)
  const layers={rig:$('rig').checked,net:$('net').checked,flow:$('flow').checked}
  render(false,{...model,...pose,cheeks:skinPoints(pose),view:{depth:on('depth'),yaw:30,pitch:-6}},layers)
  for (const [i,[,unit,min,max,read]] of metrics.entries()) {
    const row=$('meters').children[i]
    for (const [j,p] of [goal,pose].entries()) {
      const v=read(p)
      const box=row.children[j+1]
      const text=number(v,unit==='%'?0:1)+(unit==='°'?'':' ')+unit
      if (box.value!==text) box.value=text
      row.lastChild.children[j].style.setProperty('--pos',100*clamp((v-min)/(max-min))+'%')
    }
  }
  $('seal').hidden=!contact
  $('word').textContent=wordAt(t)
  $('pair').textContent=pairAt(t)
  $('seek').value=t
  $('clock').value=number(t,2)+' / '+number(media.duration,2)+' s'
  $('cursor').style.left=100*t/media.duration+'%'
}

function strip(id,items,note) {
  const row=$(id)
  row.replaceChildren()
  if (note) {
    const hint=document.createElement('span')
    hint.className='note'
    hint.textContent=note
    row.append(hint)
  }
  for (const [start,,label] of items) {
    const b=document.createElement('button')
    b.textContent=label
    b.onclick=()=>jump(start)
    row.append(b)
  }
  row.scrollLeft=0
  row.onwheel=e=>{
    if (row.scrollWidth<=row.clientWidth || Math.abs(e.deltaX)>=Math.abs(e.deltaY)) return
    const before=row.scrollLeft
    row.scrollLeft+=e.deltaY
    if (row.scrollLeft!==before) e.preventDefault()
  }
  let active
  return t=>{
    // Audio.currentTime rundet auf Mikrosekunden, CTC-Zeiten sind Gleitkommazahlen.
    const i=items.findLastIndex(([a,b])=>t>=a-.000001 && t<=b+.000001)
    const el=i<0?null:row.children[i+Number(!!note)]
    if (active!==el) {
      active?.removeAttribute('aria-current')
      active=el
      if (el) {
        el.setAttribute('aria-current','true')
        const x=el.getBoundingClientRect().left-row.getBoundingClientRect().left
        if (x<0 || x+el.offsetWidth>row.clientWidth) row.scrollLeft+=x-(row.clientWidth-el.offsetWidth)/2
      }
    }
    return el?.textContent || ''
  }
}

function wordsFor(take) {
  const words=[]
  let word
  for (const [time,c] of take.marks || []) {
    if (c==='|') {word=null;continue}
    if (!word) {word=[time,time+.13,c];words.push(word)}
    else {word[1]=time+.13;word[2]+=c}
  }
  const text=take.text?.match(/[\p{L}\p{M}\p{N}]+[.,!?]?/gu)
  if (text?.length===words.length) words.forEach((w,i)=>w[2]=text[i])
  return words
}

function playing() {
  cancelAnimationFrame(frame)
  const active=!media.paused
  $('play').setAttribute('aria-label',active?'Pause':'Abspielen')
  $('play').firstChild.firstChild.setAttribute('href',active?'#pause':'#start')
  function tick() {
    paint()
    if (!media.paused) frame=requestAnimationFrame(tick)
  }
  tick()
}

function jump(time) {
  if (!media) return
  media.pause()
  media.currentTime=clamp(time,0,media.duration)
  paint()
}

function transport() {
  $('play').onclick=()=>{
    if (!media.paused) return media.pause()
    if (media.currentTime>=media.duration) jump(0)
    media.play().catch(e=>notice(e.message))
  }
  $('back').onclick=()=>{if(media) jump(media.currentTime-.04)}
  $('next').onclick=()=>{if(media) jump(media.currentTime+.04)}
  $('loop').onclick=()=>{
    press('loop',!on('loop'))
    if (media) media.loop=on('loop')
  }
  $('speed').onchange=()=>{if(media) media.playbackRate=+$('speed').value}
  let resume=false
  $('seek').onpointerdown=()=>{resume=media && !media.paused}
  $('seek').oninput=()=>jump(+$('seek').value)
  $('seek').onchange=()=>{
    if (resume && media?.paused) $('play').click()
    resume=false
  }
  $('seek').onpointercancel=()=>{resume=false}
  document.addEventListener('keydown',e=>{
    if (e.target.matches('button,input,textarea,select') || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return
    const id={ArrowLeft:'back',ArrowRight:'next',Space:'play'}[e.code]
    if (id) {e.preventDefault();$(id).click()}
  })
}

async function prepare(take) {
  if (take.media) return take.media
  const el=new Audio()
  let url
  if (take.wav) url='data:audio/wav;base64,'+take.wav
  else {
    const response=await fetch('/labor/'+take.audio)
    if (!response.ok) throw Error('Laborton fehlt.')
    url=URL.createObjectURL(await response.blob())
  }
  await new Promise((resolve,reject)=>{
    el.onloadedmetadata=resolve
    el.onerror=()=>reject(Error('Ton kann nicht geladen werden.'))
    el.src=url
  })
  take.media=el
  return el
}

async function activate(i) {
  media?.pause()
  $('play').disabled=$('take').disabled=$('custom').disabled=true
  try {
    const take=takes[i]
    const player=await prepare(take)
    const frames=take.lab?take.lab.D.map((_,k)=>schaedel.frame({lab:take.lab},k/25)):[]
    const score=scoreFor(take,lautRig)
    input=targets(score,player.duration,lautRig,frames)
    const guess=score.curated?'':take.voice?'Zeit geschätzt':take.marks?.length?'Automatisch erkannt':'Tonspur ohne Text'
    wordAt=strip('words',wordsFor(take),guess)
    pairAt=strip('pairs',score.pairs,score.curated?'Lautpaare':score.pairs.length?'Formpaare':'Keine Lautmarken')
    if (media) media.onplay=media.onpause=media.onended=media.onseeked=null
    media=player
    media.loop=on('loop')
    media.playbackRate=+$('speed').value
    media.currentTime=0
    media.onplay=media.onpause=media.onended=playing
    media.onseeked=()=>paint()
    $('take').value=i
    $('seek').max=media.duration
    compute()
    playing()
    notice('')
  } catch(e) {
    notice(e.message)
    console.error(e)
  } finally {
    $('play').disabled=!media
    $('take').disabled=$('custom').disabled=false
  }
}

function voices() {
  const list=localVoices()
  const select=$('voice')
  select.replaceChildren(...list.map(v=>new Option(v.name,v.voiceURI)))
  if (!list.length) select.add(new Option('Keine lokale deutsche Stimme verfügbar',''))
  $('loadText').disabled=!list.length
}
function customText() {
  $('custom').onclick=()=>{
    media?.pause()
    voices()
    $('phrase').returnValue=''
    $('phrase').showModal()
  }
  window.speechSynthesis?.addEventListener('voiceschanged',voices)
  $('phrase').onclose=()=>{
    if ($('phrase').returnValue!=='load') return
    try {
      const voice=localVoices().find(v=>v.voiceURI===$('voice').value)
      if (!voice) throw Error('Keine lokale Stimme verfügbar.')
      const take=liveTrack($('sentence').value.trim(),voice)
      takes.push(take)
      $('take').add(new Option(take.text,takes.length-1))
      activate(takes.length-1)
    } catch(e) {notice(e.message)}
  }
}

async function load() {
  lautRig.loadProfiles()
  configure()
  transport()
  customText()
  render=await createHead($('face'),$('overlay'))
  const response=await fetch('/labor/motion.json')
  const data=response.ok?await response.json():null
  const lab=data?.fps===25?data:null
  for (const [i,take] of paarTest.entries()) {
    const bytes=Uint8Array.from(atob(take.wav),c=>c.charCodeAt(0))
    const digest=await crypto.subtle.digest('SHA-256',bytes)
    const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
    const saved=lab?.sentences.find(s=>s.hash===hash)
    takes.push({...take,label:['Guten Morgen','Wir probieren'][i],
      lab:saved?{D:saved.D,mean:lab.speakers.Diego.mean}:null})
  }
  for (const [name,speaker] of Object.entries(lab?.speakers || {})) {
    for (const clip of speaker.clips) {
      takes.push({label:name+' · '+clip.label,audio:clip.audio,marks:clip.letterTimes,
        lab:{D:clip.D,mean:speaker.mean}})
    }
  }
  $('take').replaceChildren(...takes.map((take,i)=>new Option(take.label,i)))
  $('take').onchange=()=>activate(+$('take').value)
  await activate(0)
  // Eine Vergleichsstelle teilen, ohne beim Öffnen Ton zu starten.
  const params=new URLSearchParams(location.search)
  const tempo=Number(params.get('tempo'))
  const speed=Array.from($('speed').options).find(o=>+o.value===tempo)
  if (speed) {speed.selected=true;$('speed').onchange()}
  if (params.get('nah')==='1') $('closeup').click()
  const time=Number(params.get('zeit'))
  if (time>0 && Number.isFinite(time)) jump(time)
}
load().catch(e=>{notice(e.message);console.error(e)})
