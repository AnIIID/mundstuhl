const clip=$('#clip'), screen=$('#face'), out=screen.getContext('2d')
const words=$('#words'), speak=$('#speak'), message=$('#status')
const synth=window.speechSynthesis
let session=null, videoFrame=0, showComparison=true
new IntersectionObserver(([entry])=>{showComparison=entry.isIntersecting}).observe($('#variants'))
// Weiche elliptische Maske im Koordinatensystem des Referenzfotos.
const patch=document.createElement('canvas')
patch.width=180;patch.height=116
const brush=patch.getContext('2d')
brush.scale(90,58)
const feather=brush.createRadialGradient(1,1,.65,1,1,1)
feather.addColorStop(0,'black');feather.addColorStop(1,'transparent')
function present(identity){
 if(clip.readyState<2)return
 const [x,y,angle,scale]=tracking[videoFrame]
 out.drawImage(clip,0,60,540,600,0,0,540,600)
 if(!identity){
  brush.globalCompositeOperation='copy'
  brush.drawImage(face,208,296,180,116,0,0,2,2)
  brush.globalCompositeOperation='destination-in'
  brush.fillStyle=feather;brush.fillRect(0,0,2,2)
  out.save();out.translate(x,y);out.rotate(angle);out.scale(scale,scale)
  out.drawImage(patch,-90,-58);out.restore()
 }
 zoom.drawImage(screen,x-80,y-36,160,80,0,0,600,300)
}
function ready(){
 if(!source||clip.readyState<2)return
 speak.disabled=!words.value.trim()
 if(!session){message.textContent='Bereit · Video ohne Originalton';render()}
}
clip.onloadeddata=ready
clip.onerror=()=>message.textContent='Das Quellvideo konnte nicht geladen werden.'
for(const tab of ['writing','options']){
 $('#'+tab).onclick=()=>{
  $('#scriptPanel').hidden=tab==='options'
  $('#settings').hidden=tab==='writing'
  for(const id of ['writing','options']){
   $('#'+id).classList.toggle('active',id===tab)
   $('#'+id).setAttribute('aria-pressed',id===tab)
  }
 }
}
const sample=()=>samples.find(s=>s.text===words.value.trim())
function update(){
 $('#count').textContent=words.value.length+' / 500'
 $('#mode').textContent=sample()?'Beispielaufnahme · Mundformen nach Tonspur':'Eigener Text · Lautzeiten geschätzt'
 speak.disabled=!source||clip.readyState<2||!words.value.trim()
}
words.oninput=()=>{endSpeech();update()}
;['first','second'].forEach((id,i)=>$('#'+id).onclick=()=>{
 words.value=samples[i].text;words.oninput()
})
$('#first').click()
synth?.getVoices()

const shapes={A:poses.M,X:poses.M,B:[23,99,4,1,-3,75,0],C:[58,100,6,2,-1,88,0],
 D:poses.A,E:poses.O,F:poses.U,G:[12,96,0,0,-4,88,0],H:poses.I}
function estimate(text){
 const cues=[],anchors=new Map()
 let t=0
 for(const m of text.toLowerCase().matchAll(/[a-zäöüß]+|\d+|[.,!?:;]/g)){
  anchors.set(m.index,t)
  for(const [letter] of m[0].matchAll(/sch|ch|ei|ie|eu|au|./g)){
   const code=/[.,!?:;]/.test(letter)?'X':/[mbp]/.test(letter)?'A':
    /[fv]/.test(letter)?'G':/au|[uü]|sch/.test(letter)?'F':/[oö]/.test(letter)?'E':
    /i/.test(letter)?'H':letter==='a'?'D':letter==='e'?'C':'B'
   cues.push([t,code])
   t+=code==='X'?.22:/[aeiouäöü]/.test(letter)?.098:.059
  }
 }
 cues.push([t,'X'])
 return {cues,anchors}
}
function poseAt(cues,t){
 let i=0
 while(i+1<cues.length&&cues[i+1][0]<=t)i++
 const next=cues[i+1],a=shapes[cues[i][1]]
 if(!next)return a.slice()
 const k=clamp(1-(next[0]-t)/Math.min(.075,(next[0]-cues[i][0])*.8))
 return a.map((v,j)=>v+(shapes[next[1]][j]-v)*k*k*(3-2*k))
}
function endSpeech(note='Gestoppt'){
 const s=session
 if(!s)return
 session=null
 $('#halt').hidden=true
 clearTimeout(s.animation)
 clip.pause()
 if(s.audio)s.audio.pause()
 else synth.cancel()
 message.textContent=note
 speak.textContent='▶ Sprechen'
}
function playFrame(s){
 if(session!==s)return
 const t=s.audio?s.audio.currentTime:(performance.now()-s.origin)/1000
 videoFrame=Math.min(tracking.length-1,Math.floor(clip.currentTime*25))
 values=poseAt(s.cues,t)
 render()
 s.animation=setTimeout(()=>playFrame(s),30)
}
$('#halt').onclick=()=>speak.click()
speak.onclick=()=>{
 if(session){endSpeech();choose(poses.M);return}
 stop()
 const text=words.value.trim(),demo=sample()
 const s=session=demo?{cues:demo.cues,audio:new Audio(demo.src)}:estimate(text)
 $('#halt').hidden=false
 speak.textContent='■ Stopp'
 message.textContent='Starte Wiedergabe …'
 const fail=err=>{if(session===s)endSpeech('Wiedergabe fehlgeschlagen. '+(err.message||err.error||'Prüfe die Mediendateien.'))}
 const finish=()=>{if(session===s){endSpeech('Fertig');choose(poses.M)}}
 function startClip(){
  if(session!==s)return
  clip.play().catch(fail)
  s.origin=performance.now()
  message.textContent=demo?'Beispielaufnahme läuft':s.voice.name+' · geschätzte Lautzeiten'
  playFrame(s)
 }
 clip.currentTime=0
 if(demo){
  s.audio.onended=finish;s.audio.onerror=fail
  s.audio.play().then(startClip).catch(fail)
 }else{
  s.voice=synth?.getVoices().find(v=>v.localService&&v.lang.startsWith('de'))
  if(!s.voice){$('#halt').hidden=true;session=null;speak.textContent='▶ Sprechen';message.textContent='Keine lokale deutsche Stimme verfügbar. Wähle einen Beispielsatz.';return}
  const u=s.utterance=new SpeechSynthesisUtterance(text)
  u.voice=s.voice;u.lang=s.voice.lang
  u.onstart=startClip;u.onend=finish;u.onerror=fail
  u.onboundary=e=>{
   if(e.name==='word'&&s.anchors.has(e.charIndex))
    s.origin=performance.now()-1000*s.anchors.get(e.charIndex)
  }
  synth.speak(u)
 }
}
window.addEventListener('pagehide',()=>endSpeech())
photo.src=portrait
