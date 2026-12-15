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
  deform(videoFrame,scale)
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
 update()
 if(!session){message.textContent='Bereit · Video ohne Originalton';drawAt(audio.currentTime)}
}
clip.onloadeddata=ready
clip.onerror=()=>message.textContent='Das Quellvideo konnte nicht geladen werden.'
for(const tab of ['writing','options']){
 $('#'+tab).onclick=()=>{
  if(tab==='options'&&['natural','original'].includes(renderer.value)){
   renderer.value=$('#skinError').hidden?'skin':'legacy';switchRenderer()
  }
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
 $('#mode').textContent=track?.file?(track.marked?'Eigene Aufnahme · Lautmarken':'Eigene Aufnahme'):sample()?'Beispielaufnahme · Mundformen nach Tonspur':'Eigener Text · Lautzeiten geschätzt'
 speak.disabled=!source||clip.readyState<2||(!track&&!words.value.trim())
}
const takes=$('#takes'), renderVoice=$('#serena'), voiceState=$('#voiceState')
const localStudio=['http://127.0.0.1:8764','http://127.0.0.1:8766','http://127.0.0.1:8767','http://127.0.0.1:8768'].includes(location.origin)
if(!localStudio){
 renderVoice.hidden=true
 voiceState.textContent='Für freie Texte mit Serena das Mundstuhl über Mundstuhl.cmd starten.'
}
let filmUrl
const filmButton=$('#film')
filmButton.hidden=$('#vaceOption').hidden=!localStudio
filmButton.onclick=async()=>{
 const text=words.value.trim()
 if(!text){words.focus();return}
 filmButton.disabled=renderVoice.disabled=true
 const vace=$('#vace').checked
 voiceState.textContent=vace?'Serena und Wan VACE rendern. Bitte dieses Fenster geöffnet lassen.':'Serena spricht. Der Film mit der Originalsprecherin wird gerendert …'
 try{
  const response=await fetch(vace?'/film-vace':'/film',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(text)})
  if(!response.ok)throw Error(response.status===400?'Bitte Zahlen ausschreiben und deutschen Text verwenden.':response.status===409?'Serena ist gerade belegt.':response.status===503?'Bitte ComfyUI auf Port 8188 starten.':'Film konnte nicht erstellt werden. Prüfe die lokale Installation.')
  const link=document.createElement('a')
  if(filmUrl)URL.revokeObjectURL(filmUrl)
  link.href=filmUrl=URL.createObjectURL(await response.blob())
  link.download=vace?'Mundstuhl-Serena-VACE.mp4':'Mundstuhl-Serena.mp4'
  link.textContent='MP4 herunterladen'
  voiceState.replaceChildren(link)
  showFilm(filmUrl, text, link.download)
  link.click()
 }catch(err){voiceState.textContent=err.message}
 finally{filmButton.disabled=renderVoice.disabled=false}
}
const recordings=[]
// Nur anhaltende Stille als Pause werten. Kurze Verschlüsse und leise
// Konsonanten bleiben unter der Kontrolle der Buchstabenzeiten.
async function quietIntervals(blob){
 const ctx=new OfflineAudioContext(1,1,16000)
 const x=(await ctx.decodeAudioData(await blob.arrayBuffer())).getChannelData(0)
 const levels=[]
 for(let i=0;i<x.length;i+=160){
  let sum=0
  for(const v of x.subarray(i,i+160))sum+=v*v
  levels.push(Math.sqrt(sum/160))
 }
 const threshold=levels.slice().sort((a,b)=>a-b)[Math.floor(levels.length*.95)]*.035
 const gaps=[]
 let start=0
 for(let i=0;i<=levels.length;i++){
  if(levels[i]<threshold)continue
  if(i-start>=16)gaps.push([start/100,i/100])
  start=i+1
 }
 return gaps
}
function useTake(take){
 endSpeech()
 words.value=take.text
 loadTrack({...take,src:URL.createObjectURL(take.blob)})
 update()
}
takes.onchange=()=>{if(takes.value)useTake(recordings[+takes.value])}
words.oninput=()=>{takes.value='';endSpeech();loadTrack(sample());update()}
renderVoice.onclick=async()=>{
 const text=words.value.trim(), previous=track
 filmButton.disabled=renderVoice.disabled=true
 voiceState.textContent='Serena spricht und berechnet die Zeitmarken …'
 try{
  const res=await fetch('/serena',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(text)})
  if(!res.ok)throw Error(res.status===400?'Bitte Zahlen ausschreiben und deutschen Text mit Satzzeichen verwenden.':res.status===409?'Serena ist gerade belegt.':'Vertonung fehlgeschlagen. Prüfe das Serverprotokoll.')
  const {wav,marks,cues}=await res.json()
  const blob=new Blob([Uint8Array.from(atob(wav),c=>c.charCodeAt(0))],{type:'audio/wav'})
  const n=recordings.length+1
  const take={text,marks,cues,bursts:marks.filter(([,c])=>c==='p'||c==='b'),blob,file:'Serena-'+n+'.wav',marked:true}
  take.quiet=await quietIntervals(blob).catch(()=>[])
  recordings.push(take)
  takes.add(new Option(n+' · '+text.slice(0,48),String(n-1)))
  takes.hidden=false
  if(words.value.trim()===text&&track===previous){
   takes.value=String(n-1)
   useTake(take)
  }
  voiceState.textContent='Serena · Aufnahme '+n+' bereit. Die Auswahl bleibt bis zum Neuladen erhalten.'
 }catch(e){voiceState.textContent=e.message}
 finally{filmButton.disabled=renderVoice.disabled=false}
}
;['first','second'].forEach((id,i)=>$('#'+id).onclick=()=>{
 words.value=samples[i].text;words.oninput()
})

synth?.getVoices()

const shapes={A:poses.M,X:poses.M,B:[23,99,4,1,-3,75,0],C:[58,100,6,2,-1,88,0],
 D:poses.A,E:poses.O,F:poses.U,G:[12,96,0,0,-4,88,0],H:poses.I}
function estimate(text){
 const cues=[],anchors=new Map(),bursts=[],marks=[]
 let t=0
 for(const m of text.toLowerCase().matchAll(/[a-zäöüß]+|\d+|[.,!?:;]/g)){
  anchors.set(m.index,t)
  marks.push([t,'|'])
  for(const [letter] of m[0].matchAll(/sch|ch|ei|ie|eu|au|./g)){
   const code=/[.,!?:;]/.test(letter)?'X':/[mbp]/.test(letter)?'A':
    /[fv]/.test(letter)?'G':/au|[uü]|sch/.test(letter)?'F':/[oö]/.test(letter)?'E':
    /i/.test(letter)?'H':letter==='a'?'D':letter==='e'?'C':'B'
   if(letter==='p'||letter==='b')bursts.push([t,letter])
   if(code!=='X')for(const [j,c] of [...letter].entries())marks.push([t+.035+j*.023,c])
   cues.push([t,code])
   t+=code==='X'?.22:/[aeiouäöü]/.test(letter)?.098:.059
  }
 }
 cues.push([t,'X'])
 return {cues,anchors,bursts,marks}
}
function poseAt(cues,t,i=0){
 while(i+1<cues.length&&cues[i+1][0]<=t)i++
 const next=cues[i+1],a=shapes[cues[i][1]]
 if(!next)return a.slice()
 const k=clamp(1-(next[0]-t)/Math.min(.075,(next[0]-cues[i][0])*.8))
 return a.map((v,j)=>v+(shapes[next[1]][j]-v)*k*k*(3-2*k))
}
const audio=$('#sound'),seek=$('#seek'),solo=$('#solo'),speed=$('#speed')
let track=null,dragging=false,resume=false
const clock=t=>Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0')
const transcript=$('#transcript')
let shownMarks, textFrames=[], highlighted=null
function buildTranscript(data){
 shownMarks=data?.marks
 textFrames=[]
 highlighted=null
 transcript.replaceChildren()
 transcript.scrollTop=0
 transcript.hidden=!shownMarks
 if(!shownMarks)return
 const raw=shownMarks.map(([,c])=>c).join('').replaceAll('|',' ').trim()
 const letters=str=>str.toLowerCase().replace(/[^a-zäöüß0-9]/g,'')
 const text=data.text&&letters(data.text)===letters(raw)?data.text:raw
 const nodes=[]
 for(const part of text.split(/([a-zäöüß0-9]+)/i)){
  if(!letters(part)){transcript.append(part);continue}
  const word=document.createElement('span')
  transcript.append(word)
  for(const c of part){
   const char=document.createElement('span')
   char.textContent=c
   word.append(char)
   nodes.push({word,char})
  }
 }
 let index=0
 // CTC-Zeitpunkte sind Anker. Die Grenze liegt zwischen zwei Ankern.
 // Worttrenner halten die Anzeige in Sprechpausen frei.
 shownMarks.forEach(([time,c],i)=>{
  const node=c==='|'?null:nodes[index++]
  if(node&&!data.utterance)node.char.dataset.time=time
  const previous=shownMarks[i-1]?.[0]??time-.12
  textFrames.push({start:Math.max(time-.1,(previous+time)/2),end:time+.14,node})
 })
}
function followText(data,t){
 if(data?.marks!==shownMarks)buildTranscript(data)
 const frame=textFrames.findLast(f=>f.start<=t)
 const next=frame&&t<frame.end&&t<(data?.utterance?Infinity:audio.duration)?frame.node:null
 if(next===highlighted)return
 highlighted?.word.classList.remove('current')
 highlighted?.char.classList.remove('letter')
 highlighted=next
 if(!next)return
 next.word.classList.add('current')
 next.char.classList.add('letter')
 const box=transcript.getBoundingClientRect(),r=next.char.getBoundingClientRect()
 if(r.top<box.top||r.bottom>box.bottom)transcript.scrollTop+=r.top-box.top-(box.height-r.height)/2
}
transcript.onclick=e=>{
 if(track&&e.target.dataset.time){
  endSpeech('Einzelbild')
  jump(+e.target.dataset.time)
 }
}
function syncUI(){
 const live=session?.utterance
 const d=live?session.cues.at(-1)[0]:track?audio.duration:clip.duration
 const t=live?(session.origin?(performance.now()-session.origin)*live.rate/1000:0):track?audio.currentTime:clip.currentTime
 followText(live?session:track,t)
 window.showPair?.(track,t)
 window.updateDiagnosis?.(live?session:track,t)
 seek.max=Number.isFinite(d)?d:1
 if(!dragging)seek.value=t
 $('#time').value=clock(t)+' / '+clock(+seek.max)
 $('#toggle').textContent=session?'Ⅱ Pause':track?'▶ Start':'▶ Video'
 for(const id of ['seek','prev','next','toggle','speed'])$('#'+id).disabled=!!live
 $('#halt').hidden=!session
 speak.textContent=session?'■ Stopp':track&&!sample()?'▶ Aufnahme starten':'▶ Sprechen'
}
function endSpeech(note='Gestoppt'){
 lautRig.cancel()
 cancelAnimationFrame(probeFrame)
 if(note!=='Pause'){puff=0;$('#phase').value=''}
 const s=session
 if(!s)return
 session=null
 clearTimeout(s.timer)
 cancelAnimationFrame(s.animation)
 clip.pause()
 if(s.utterance)synth.cancel()
 if(!audio.paused)audio.pause()
 message.textContent=note
 syncUI()
}
function loadTrack(next){
 if(track?.file)URL.revokeObjectURL(track.src)
 track=next
 $('#atH').hidden=$('#atB').hidden=$('#showHabe').hidden=$('#slowP').hidden=$('#liquidP').hidden=$('#atP').hidden=$('#inspect').hidden=track!==samples[0]
 $("#marks").disabled=!track?.file
 audio.hidden=$('#download').hidden=solo.parentElement.hidden=!track
 solo.checked=false
 if(track){
  audio.defaultPlaybackRate=+speed.value
  audio.src=track.src
  $('#download').href=track.src
  $('#download').download=track.file||('qwen-de-'+(track===samples[0]?'a':'b')+'.wav')
 }else{audio.removeAttribute('src');audio.load()}
 $('#info').textContent=track?.file|| (track?'Spulen und Tempo gelten für Ton und Bild.':'Wähle eine Aufnahme für die gemeinsame Zeitleiste.')
 if(clip.readyState>=1)clip.currentTime=0
 syncUI()
}
// Anker während der Wiedergabe an die tatsächlich präsentierten Bilder binden.
let presentedTime=-1
function frameShown(now,metadata){
 presentedTime=metadata.mediaTime
 if(session&&!session.audio&&renderer.value==='liquid'&&!(track&&solo.checked)){
  const t=session.utterance?(now-session.origin)*session.utterance.rate/1000:audio.currentTime
  drawAt(Math.max(0,t))
 }
 clip.requestVideoFrameCallback(frameShown)
}
clip.requestVideoFrameCallback?.(frameShown)
function drawAt(t){
 const seen=session&&Math.abs(presentedTime-clip.currentTime)<.08?presentedTime:clip.currentTime
 videoFrame=Math.min(tracking.length-1,Math.floor((seen+.0001)*25))
 const data=track||session
 if(renderer.value==='liquid'){liquidRig.draw(data,t);return}
 if(renderer.value==='motion'){motionRig.draw(data,t);return}
 if(renderer.value==='original'||(natural.selected&&!data?.cues)){present(true);return}
 if(natural.selected&&data?.cues){
  if(!data.path){
   const duration=track?audio.duration:data.cues.at(-1)[0]+1
   if(!Number.isFinite(duration)||duration<=0)return
   data.path=planMouth(data,duration)
  }
  drawNatural(data,t)
  return
 }
 if(track)articulation(track,t)
 if(source)render()
}
clip.onseeked=()=>{update();if(!session&&!(track&&solo.checked))drawAt(audio.currentTime)}
clip.onloadedmetadata=syncUI
audio.onloadedmetadata=()=>{audio.playbackRate=+speed.value;syncUI();drawAt(audio.currentTime)}
audio.onratechange=()=>{
 if(!track)return
 clip.playbackRate=audio.playbackRate
 if(![...speed.options].some(o=>+o.value===audio.playbackRate))
  speed.add(new Option(audio.playbackRate+'×',audio.playbackRate))
 speed.value=[...speed.options].find(o=>+o.value===audio.playbackRate).value
}
speed.onchange=()=>{clip.playbackRate=audio.playbackRate=+speed.value}
function align(t){
 if(!clip.duration)return
 // Bei exakten Framegrenzen kann der Decoder sonst auf das vorige Bild
 // abrunden (8,04 s → Bild 200). Nur die Videoposition minimal vorziehen.
 clip.currentTime=Math.min(clip.duration-.00001,t%clip.duration+.00001)
}
function jump(t){
 const at=Math.min(+seek.max,Math.max(0,t))
 if(track)audio.currentTime=at
 if(!track||!solo.checked)align(at)
 syncUI()
}
audio.onseeking=()=>{if(track&&!solo.checked)align(audio.currentTime);syncUI()}
seek.onpointerdown=()=>{dragging=true;resume=!!session;endSpeech('Pause')}
seek.oninput=()=>{lautRig.cancel();jump(+seek.value)}
function release(){
 if(!dragging)return
 dragging=false
 if(resume)startMedia()
 syncUI()
}
window.addEventListener('pointerup',release)
window.addEventListener('pointercancel',release)
for(const [id,n] of [['prev',-1],['next',1]])$('#'+id).onclick=()=>{
 endSpeech('Einzelbild');jump(+seek.value+n/25)
}
function fail(err){endSpeech('Wiedergabe fehlgeschlagen');message.textContent=err.message||err.error||'Datei nicht abspielbar'}
function animate(s){
 if(s!==session)return
 lautRig.sampleEnd()
 if(s!==session)return
 const t=s.utterance?(performance.now()-s.origin)*s.utterance.rate/1000:audio.currentTime
 if(!track||!solo.checked){
  if(track&&clip.duration&&!clip.seeking){
   // Kurz vor und nach dem Schleifenende liegen die Bilder dicht beieinander.
   const delta=Math.abs(t%clip.duration-clip.currentTime)
   if(Math.min(delta,clip.duration-delta)>.085&&performance.now()>(s.nextSync??0)){
    align(t)
    s.nextSync=performance.now()+350
   }
  }
  if(s.utterance)articulation(s,t)
  const tick=Math.floor(t*25)
  const liquid=renderer.value==='liquid'
  const drivenByVideo=liquid&&!s.audio&&clip.requestVideoFrameCallback
  if(!drivenByVideo&&(liquid?tick!==s.tick:
    (!natural.selected&&renderer.value!=='motion')||tick!==s.tick||videoFrame!==Math.floor(clip.currentTime*25))){
   drawAt(t)
   s.tick=tick
  }
 }
 syncUI()
 // In verdeckten Fenstern kann Chrome requestAnimationFrame stark drosseln.
 if(natural.selected)s.timer=setTimeout(()=>animate(s),15)
 else s.animation=requestAnimationFrame(()=>animate(s))
}
function run(s){
 if(session!==s)return
 s.origin=performance.now()
 if(track&&!solo.checked)align(audio.currentTime)
 if(!track||!solo.checked)clip.play().catch(e=>{if(session===s)fail(e)})
 message.textContent=s.utterance?s.voice.name+' · geschätzte Lautzeiten':track&&solo.checked?'Nur Ton':'Wiedergabe'
 animate(s)
}
audio.onplay=()=>{
 if(!track||audio.paused)return
 if(!lautRig.preview)stop()
 run(session={audio})
}
audio.onpause=()=>{
 if(audio.paused&&session?.audio){endSpeech(audio.ended?'Fertig':'Pause');syncUI()}
}
audio.onerror=()=>{if(track)fail(new Error('Audioformat nicht lesbar.'))}
solo.onchange=()=>{
 if(solo.checked)clip.pause()
 else{
  align(audio.currentTime)
  if(session?.audio)clip.play().catch(fail)
 }
}
function startMedia(){
 stop()
 if(track)audio.play().catch(e=>{if(e.name!=='AbortError')fail(e)})
 else run(session={})
}
$('#toggle').onclick=()=>session?endSpeech('Pause'):startMedia()
$('#halt').onclick=()=>endSpeech()
speak.onclick=()=>{
 if(session){endSpeech();return}
 stop()
 if(track){jump(0);startMedia();return}
 const voice=synth?.getVoices().find(v=>v.localService&&v.lang.startsWith('de'))
 if(!voice){message.textContent='Keine lokale deutsche Stimme verfügbar.';return}
 const text=words.value.trim(),u=new SpeechSynthesisUtterance(text)
 const s=session={...estimate(text),text,voice,utterance:u}
 u.voice=voice;u.lang=voice.lang;u.rate=+speed.value
 u.onstart=()=>run(s)
 u.onend=()=>{if(session===s){endSpeech('Fertig');choose(poses.M)}}
 u.onerror=e=>{if(session===s)fail(e)}
 u.onboundary=e=>{
  if(e.name==='word'&&s.anchors.has(e.charIndex))s.origin=performance.now()-1000*s.anchors.get(e.charIndex)/u.rate
 }
 clip.currentTime=0;syncUI();synth.speak(u)
}
// Eigene Dateien liefern Spektren sowie den Pegel für Pausen und ältere Modi.
$('#file').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 takes.value=''
 e.target.value=''
 stop()
 const next={src:URL.createObjectURL(file),file:file.name,cues:[[0,'X']]}
 loadTrack(next)
 $('#mode').textContent='Eigene Aufnahme · analysiere Ton …'
 speak.disabled=false
 try{
  const ctx=new OfflineAudioContext(1,1,16000)
  const buffer=await ctx.decodeAudioData(await file.arrayBuffer())
  if(track!==next)return
  const x=buffer.getChannelData(0).slice(),levels=[]
  for(let c=1;c<buffer.numberOfChannels;c++){
   const ch=buffer.getChannelData(c)
   for(let i=0;i<x.length;i++)x[i]+=ch[i]
  }
  const spectrum=soundRig.spectrum(x)
  next.sound=soundRig.prepare(spectrum)
  next.probs=lautRig.infer(spectrum)
  if(next.marked){
   next.cues=next.cues.slice()
   if(!solo.checked)drawAt(audio.currentTime)
   return
  }
  for(let i=0;i<x.length;i+=640){
   let sum=0
   for(let j=i;j<Math.min(x.length,i+640);j++)sum+=x[j]*x[j]
   levels.push(Math.sqrt(sum/640))
  }
  const peak=Math.max(.001,levels.slice().sort((a,b)=>a-b)[Math.floor(levels.length*.95)])
  next.path=null
  next.cues=levels.map((a,i)=>{
   const v=((levels[i-1]||0)+2*a+(levels[i+1]||0))/(4*peak)
   return [i*.04,v<.055?'X':v<.32?'B':v<.78?'C':'D']
  })
  $('#mode').textContent='Eigene Aufnahme · ohne Lautmarken'
  if(!solo.checked)drawAt(audio.currentTime)
 }catch{if(track===next)$('#mode').textContent='Keine Tonanalyse möglich.'}
}
const renderer=$('#renderer')
function switchRenderer(){
 lautRig.cancel()
 for(const svg of document.querySelectorAll('.pullMap'))svg.style.display='none'
 const legacy=renderer.value==='legacy', skin=renderer.value==='skin', motion=renderer.value==='motion'
 $('#motionTools').hidden=$('#mapSettings').hidden=!motion
 const liquid=renderer.value==='liquid'
 const comparing=liquid&&$('#comparePose').checked
 for(const card of document.querySelectorAll('.poseCard'))card.hidden=!comparing
 $('#depthCard').hidden=comparing
 $('#poseInfo').hidden=!comparing
 $('#mouthPair').classList.toggle('compare',liquid)
 $('#liquidTools').hidden=$('#liquidSettings').hidden=!liquid
 $('#manualControls').hidden=motion||liquid
 for(const id of ['#edgeControls','#toothControls','#lines','#legacyNote','#vergleich'])$(id).hidden=!legacy
 $('#meshTools').hidden=$('#meshNote').hidden=ranges[5].parentElement.hidden=!skin
 $('#rigType').textContent=skin?'Kiefer & Haut':'Foto 304'
 $('#skeleton').style.display='none'
 if(!skin&&!legacy&&!motion&&!liquid)$('#writing').click()
 if(!session&&source){
  if(running)stop()
  drawAt(audio.currentTime)
 }
}
renderer.onchange=switchRenderer
$('#pins').onchange=()=>render()
$('#inspect').onclick=()=>{
 stop()
 if(track!==samples[0])return
 solo.checked=false
 const inspect=()=>jump(1.68)
 if(audio.readyState>=1)inspect()
 else audio.addEventListener('loadedmetadata',inspect,{once:true})
}
clip.src=localFilm
$('#manualMode').onclick=()=>{renderer.value='skin';switchRenderer()}
$('#atP').onclick=()=>$('#inspect').click()
lautRig.init()
skinRig.init()
motionRig.init()
liquidRig.init()
switchRenderer()
$('#first').click()
window.addEventListener('pagehide',()=>endSpeech())
photo.src=portrait
atlas.src='daten/sprecherin.webp'

$('#comparePose').onchange=switchRenderer
$('#focusPose').onclick=()=>{
 endSpeech()
 $('#unwarped').checked=false
 $('#strength').value=100
 $('#strength').dispatchEvent(new Event('input'))
 $('#comparePose').checked=true
 switchRenderer()
 const focus=()=>jump(5.88)
 if(track===samples[0]&&audio.readyState){solo.checked=false;focus()}
 else{
  $('#first').click()
  audio.addEventListener('loadedmetadata',focus,{once:true})
 }
}
for(const i of [0,1]){
 const btn=$('#probe'+i), take=poseData.probes[i]
 btn.hidden=!take
 btn.onclick=()=>{
  endSpeech()
  words.value=take.text
  takes.value=''
  loadTrack({...take,file:'Serena-Probe-'+(i+1)+'.wav',marked:true,
   bursts:take.marks.filter(([,c])=>c==='p'||c==='b')})
  update()
 }
}
