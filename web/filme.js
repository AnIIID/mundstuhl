const filmDialog=$('#films'), filmPlayer=$('#resultFilm'), filmChoice=$('#filmChoice')
const morningText=$('#words').value
let lastFilm, previewUrl, loading
async function selectFilm(){
 const nora=filmChoice.value.startsWith('morgen-nora')
 const keep=nora && filmPlayer.dataset.nora==='true' ? filmPlayer.currentTime : 0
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
 const key=filmChoice.value, morning=key.includes('morgen')
 const comparison=key.startsWith('vergleich/')
 const dental=key==='vergleich/morgen-nora-zahnlicht'
 $('#sides span').textContent=dental?'LINKS · DITTO ORIGINAL':'LINKS · BROWSER / KIEFER'
 $('#sides b').textContent=dental?'RECHTS · ZAHNLICHT':'RECHTS · WAN VACE / LIPPENSCHUTZ'
 $('#sides').hidden=!comparison
 $('#filmSteps').hidden=!morning
 $('#filmCaption').textContent=morning?morningText:key==='latest'?lastFilm.text:''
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
filmDialog.onclose=()=>filmPlayer.pause()
filmChoice.onchange=selectFilm
filmPlayer.onerror=()=>{$('#filmFrame').value='Film fehlt · Studio über Mundstuhl.cmd öffnen'}
function currentFilmFrame(){
 return Math.min(Math.ceil(filmPlayer.duration*25)-1,Math.floor(filmPlayer.currentTime*25+.0001))
}
filmPlayer.ontimeupdate=()=>{
 if(Number.isFinite(filmPlayer.duration))$('#filmFrame').value='Bild '+currentFilmFrame()
}
for(const button of filmDialog.querySelectorAll('[data-frame],[data-step]')){
 button.onclick=()=>{
  if(!Number.isFinite(filmPlayer.duration))return
  filmPlayer.pause()
  const frame=button.dataset.frame??(currentFilmFrame()+Number(button.dataset.step))
  filmPlayer.currentTime=Math.max(0,Math.min(filmPlayer.duration-.02,frame/25+.001))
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
 if(filmPlayer.readyState<2)return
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
$('#filmSpeed').onchange=()=>filmPlayer.playbackRate=Number($('#filmSpeed').value)
if(location.hash!=='#live')showFilm()
window.addEventListener('hashchange',()=>{
 if(location.hash==='#live')filmDialog.close()
 else if(!filmDialog.open)showFilm()
})
