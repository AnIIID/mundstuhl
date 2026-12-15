const filmDialog=$('#films'), filmPlayer=$('#resultFilm'), filmChoice=$('#filmChoice')
const morningText=$('#words').value
let lastFilm, previewUrl, loading
const noraSound=$('#noraSound'), noraCanvas=$('#noraCanvas')
let noraDraw,noraReady,noraTake,noraTick,customNora
function filmClock(){return noraCanvas.hidden?filmPlayer:noraSound}
function paintNora(){
 if(!noraDraw||!noraTake||noraCanvas.hidden)return
 noraDraw(noraTake.cues,noraSound.currentTime,$('#skinMotion').checked)
 zoomContext.drawImage(noraCanvas,150,300,210,120,0,0,420,240)
 $('#filmFrame').value='Bild '+Math.floor(noraSound.currentTime*25+.0001)
}
function tickNora(){
 cancelAnimationFrame(noraTick)
 paintNora()
 if(!noraSound.paused)noraTick=requestAnimationFrame(tickNora)
}
noraSound.onplay=tickNora
noraSound.onseeked=noraSound.onpause=$('#skinMotion').onchange=paintNora
for(const button of document.querySelectorAll('[data-take^=profile]')){
 button.onclick=()=>{
  filmChoice.value=button.dataset.take
  selectFilm()
  if(narrowBench.matches&&filmChoice.value!=='profile-free')dockState(0,false)
 }
}
$('#speakNora').onclick=async()=>{
 const text=$('#noraText').value.trim()
 $('#speakNora').disabled=true
 const signal=loading.signal
 $('#filmCaption').textContent='Serena spricht …'
 try{
  const res=await fetch('/serena',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(text),signal})
  if(!res.ok)throw Error(res.status===409?'Serena ist belegt.':'Text prüfen und Zahlen ausschreiben.')
  const {wav,cues}=await res.json()
  if(signal.aborted)return
  customNora={text,cues,url:'data:audio/wav;base64,'+wav}
  selectFilm()
 }catch(e){if(!signal.aborted)$('#filmCaption').textContent=e.message}
 finally{$('#speakNora').disabled=false}
}
async function selectFilm(){
 const profile=filmChoice.value.startsWith('profile-')
 const free=filmChoice.value==='profile-free'
 const nora=filmChoice.value.startsWith('morgen-nora')||filmChoice.value==='profile-a'
 const keep=nora && filmPlayer.dataset.nora==='true' ? filmClock().currentTime : 0
 filmPlayer.dataset.nora=String(nora)
 filmPlayer.onloadedmetadata=()=>{
  filmPlayer.playbackRate=Number($('#filmSpeed').value)
  if(keep)filmPlayer.currentTime=keep
 }
 zoomContext.clearRect(0,0,420,240)
 $('#zoomTitle').textContent=nora?'MUNDDETAIL':'ÜBERSICHT'
 $('#shotName').textContent=filmChoice.selectedOptions[0].text.replace('Guten Morgen · ','')
 for(const button of document.querySelectorAll('[data-take]'))
  button.classList.toggle('active',button.dataset.take===filmChoice.value)
 loading?.abort()
 loading=new AbortController()
 if(previewUrl)URL.revokeObjectURL(previewUrl)
 filmPlayer.pause()
 filmPlayer.removeAttribute('src')
 filmPlayer.load()
 noraSound.pause()
 noraSound.removeAttribute('src')
 noraSound.load()
 noraCanvas.hidden=noraSound.hidden=$('#skinCheck').hidden=!profile
 filmPlayer.hidden=$('#saveFilm').hidden=profile
 $('#noraInput').hidden=!free
 const key=filmChoice.value, morning=key.includes('morgen')||key==='profile-a'
 const comparison=key.startsWith('vergleich/')
 const dental=key==='vergleich/morgen-nora-zahnlicht'
 $('#sides span').textContent=dental?'LINKS · DITTO ORIGINAL':'LINKS · BROWSER / KIEFER'
 $('#sides b').textContent=dental?'RECHTS · ZAHNLICHT':'RECHTS · WAN VACE / LIPPENSCHUTZ'
 $('#sides').hidden=!comparison
 $('#filmSteps').hidden=!morning
 $('#filmCaption').textContent=morning?morningText:key==='latest'?lastFilm.text:''
 if(profile){
  const signal=loading.signal
  $('#zoomTitle').textContent='MUNDDETAIL'
  noraTake=free?customNora:noraProfile.tracks[key==='profile-a'?0:1]
  $('#filmCaption').textContent=noraTake?.text||'Text eingeben und vertonen.'
  try{
   noraDraw=await (noraReady??=createNora(noraCanvas,noraProfile))
   if(signal.aborted)return
   if(!noraTake){
    noraDraw([[0,'X']],0,true)
    $('#filmFrame').value='Bereit'
    return
   }
   noraSound.onloadedmetadata=()=>{
    noraSound.playbackRate=Number($('#filmSpeed').value)
    if(keep)noraSound.currentTime=keep
    paintNora()
   }
   if(free||location.protocol==='file:')noraSound.src=free?noraTake.url:'audio/qwen-de-'+key.at(-1)+'.wav'
   else{
    const response=await fetch('audio/qwen-de-'+key.at(-1)+'.wav',{signal})
    if(!response.ok)throw Error('Aufnahme fehlt')
    const blob=await response.blob()
    if(signal.aborted)return
    noraSound.src=previewUrl=URL.createObjectURL(blob)
   }
   paintNora()
  }catch(e){if(!signal.aborted)$('#filmFrame').value=e.message}
  return
 }
 const url=key==='latest'?lastFilm.url:'ergebnis/'+key+'.mp4'
 $('#saveFilm').href=url
 $('#saveFilm').download=key==='latest'?lastFilm.name:key.split('/').pop()+'.mp4'
 $('#filmFrame').value='Lädt …'
 // Der lokale SimpleHTTPRequestHandler bietet keine Bytebereiche zum Spulen.
 if(key==='latest'||location.protocol==='file:'){filmPlayer.src=url;return}
 const {signal}=loading
 try{
  const response=await fetch(url,{signal})
  if(!response.ok)throw Error('Film nicht verfügbar')
  const blob=await response.blob()
  if(!signal.aborted)filmPlayer.src=previewUrl=URL.createObjectURL(blob)
 }catch(error){
  if(!signal.aborted)$('#filmFrame').value='Film fehlt · Studio über Mundstuhl.cmd öffnen'
 }
}
function showFilm(url,text,name){
 endSpeech('Pause')
 if(url){
  lastFilm={url,text,name}
  if(!filmChoice.querySelector('[value=latest]'))filmChoice.add(new Option('Letzter eigener Render','latest'))
  filmChoice.value='latest'
 }
 selectFilm()
 filmDialog.showModal()
}
$('#openFilms').onclick=()=>showFilm()
$('#closeFilms').onclick=()=>filmDialog.close()
filmDialog.onclose=()=>filmClock().pause()
filmChoice.onchange=selectFilm
filmPlayer.onerror=()=>{$('#filmFrame').value='Film fehlt · Studio über Mundstuhl.cmd öffnen'}
function currentFilmFrame(){
 return Math.min(Math.ceil(filmClock().duration*25)-1,Math.floor(filmClock().currentTime*25+.0001))
}
filmPlayer.ontimeupdate=()=>{
 if(filmPlayer.hidden)return
 if(Number.isFinite(filmClock().duration))$('#filmFrame').value='Bild '+currentFilmFrame()
}
for(const button of filmDialog.querySelectorAll('[data-frame],[data-step]')){
 button.onclick=()=>{
  if(!Number.isFinite(filmClock().duration))return
  filmClock().pause()
  const frame=button.dataset.frame??(currentFilmFrame()+Number(button.dataset.step))
  filmClock().currentTime=Math.max(0,Math.min(filmClock().duration-.02,frame/25+.001))
 }
}
const narrowBench=matchMedia('(max-width:850px)')
const docks=[[$('#library'),$('#libraryToggle')],[$('#inspector'),$('#inspectToggle')]]
function dockState(index,open){
 const [panel,button]=docks[index]
 panel.hidden=!open
 button.setAttribute('aria-expanded',String(open))
 button.classList.toggle('active',open)
}
function resetDocks(){
 docks.forEach((_,i)=>dockState(i,!narrowBench.matches))
}
docks.forEach(([panel,button],i)=>{
 button.onclick=()=>{
  if(narrowBench.matches)dockState(1-i,false)
  dockState(i,panel.hidden)
 }
})
resetDocks()
narrowBench.onchange=resetDocks
for(const [id,title] of [['kontakt','Zahnkontakt'],['zahnlicht','Zahnlicht'],['','Ditto Original']]){
 const button=document.createElement('button')
 button.textContent=title
 button.dataset.take='morgen-nora'+(id?'-'+id:'')
 button.onclick=()=>{
  filmChoice.value=button.dataset.take
  selectFilm()
  if(narrowBench.matches)dockState(0,false)
 }
 $('#noraTakes').append(button)
}
const zoomCanvas=$('#zoomFilm'), zoomContext=zoomCanvas.getContext('2d')
function drawDetail(){
 if(filmPlayer.hidden||filmPlayer.readyState<2)return
 if(filmChoice.value.startsWith('morgen-nora')){
  zoomContext.drawImage(filmPlayer,165,274,210,120,0,0,420,240)
 }else{
  const w=filmPlayer.videoWidth,h=filmPlayer.videoHeight,k=Math.min(420/w,240/h)
  zoomContext.clearRect(0,0,420,240)
  zoomContext.drawImage(filmPlayer,(420-w*k)/2,(240-h*k)/2,w*k,h*k)
 }
 $('#filmFrame').value='Bild '+currentFilmFrame()
}
function nextDetail(){
 drawDetail()
 filmPlayer.requestVideoFrameCallback(nextDetail)
}
if(filmPlayer.requestVideoFrameCallback)filmPlayer.requestVideoFrameCallback(nextDetail)
else filmPlayer.addEventListener('timeupdate',drawDetail)
filmPlayer.onseeked=drawDetail
filmPlayer.onloadeddata=drawDetail
$('#filmSpeed').onchange=()=>filmClock().playbackRate=Number($('#filmSpeed').value)
if(location.hash!=='#live')showFilm()
window.addEventListener('hashchange',()=>{
 if(location.hash==='#live')filmDialog.close()
 else if(!filmDialog.open)showFilm()
})
