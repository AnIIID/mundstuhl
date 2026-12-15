const filmDialog=$('#films'), filmPlayer=$('#resultFilm'), filmChoice=$('#filmChoice')
const morningText=$('#words').value
let lastFilm, previewUrl, loading
async function selectFilm(){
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
if(location.hash==='#filme')showFilm()
window.addEventListener('hashchange',()=>{if(location.hash==='#filme'&&!filmDialog.open)showFilm()})
