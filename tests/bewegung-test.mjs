// Mit browser-script --acc --new starten. Ausschließlich lokale Videos, stumm.
import {writeFile} from 'node:fs/promises'
export default async ({goto,eval:e,sleep,press})=>{
 await goto(new URL('../mundstuhl.html',import.meta.url).href)
 await sleep(600)
 await e("renderer.value='motion';switchRenderer()")
 await e("$('#predictor').value='arms';$('#predictor').onchange()")
 const {png,...summary}=await e('('+checkMotion.toString()+')()')
 await writeFile(new URL('../ergebnis/vergleich/bewegungsvergleich.png',import.meta.url),Buffer.from(png.split(',')[1],'base64'))
 await e("$('#toggle').focus()")
 await press('Enter')
 await sleep(1200)
 const playback=await e('({videoFrame,audio:audio.currentTime,clip:clip.currentTime,state:message.textContent})')
 await e("endSpeech('Pause')")
 if(playback.audio<=.95||playback.videoFrame<=17)throw Error('Wiedergabe prüfen '+JSON.stringify(playback))
 return {...summary,playback}
}

async function checkMotion(){
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 const assert=(ok,note)=>{if(!ok)throw Error(note)}
 assert(renderer.value==='motion'&&$('#sourceFrame').value,'Bewegungskarte nicht bereit')
 const sheet=document.createElement('canvas'),g=sheet.getContext('2d')
 sheet.width=1440;sheet.height=4*261
 g.fillStyle='#141618';g.fillRect(0,0,sheet.width,sheet.height)
 g.fillStyle='#c5ed97';g.font='17px system-ui'
 const ref=document.createElement('canvas'),r=ref.getContext('2d',{willReadFrequently:true})
 ref.width=540;ref.height=600
 const stats=[],f=motionData.features
 let nose=0
 async function seekTo(k){
  jump(k/25)
  for(let i=0;i<100;i++){
   await wait(20)
   if(!clip.seeking&&videoFrame===k)return
  }
  throw Error('Spulen auf Bild '+k+' fehlgeschlagen '+[videoFrame,clip.seeking,audio.currentTime,clip.currentTime,audio.duration,seek.max])
 }
 function snapshot(k,row,col,label){
  const [x,y]=skullTrack[k].map(Math.round)
  g.fillText(label+' · '+(k/25).toFixed(2).replace('.',',')+' s',col*240+10,row*261+21)
  g.drawImage(screen,x-110,y-103,220,220,col*240+3,row*261+29,233,230)
  if(renderer.value==='motion'){
   r.drawImage(clip,0,60,540,600,0,0,540,600)
   const a=r.getImageData(x-21,y-28,42,26).data,b=out.getImageData(x-21,y-28,42,26).data
   for(let j=0;j<a.length;j++)nose=Math.max(nose,Math.abs(a[j]-b[j]))
  }
 }
 for(const s of samples){
  if(s!==track){
   $('#second').click()
   await wait(100)
   for(let j=0;j<100&&(audio.readyState<1||clip.seeking);j++)await wait(30)
  }
  const n=Math.ceil(audio.duration*25),runs={}
  for(const mode of ['hold','linear','arms']){
   const start=performance.now()
   const {path,goal}=motionRig.plan(s,0,n,mode)
   const ms=performance.now()-start
   runs[mode]=path
   let gap=0,rough=0,worst=0,delta=0,changed=0,next=0
   for(let k=0;k<n;k++){
    const a=f[path[k]][0]
    assert(goal[k][0]!==0||seals.has(path[k]),'Lippenschluss fehlt')
    gap+=Math.abs(a-goal[k][0])
    if(path[k]!==runs.hold[k])changed++
    if(!k)continue
    if(path[k]===path[k-1]+1)next++
    const d=Math.abs(a-f[path[k-1]][0])
    if(d>delta){delta=d;worst=k}
    if(k>1)rough+=Math.abs(a-2*f[path[k-1]][0]+f[path[k-2]][0])
   }
   stats.push({n,mode,ms,gap:gap/n,rough:rough/(n-2),worst,delta,changed,next})
  }
  const a=s===samples[0],start=a?40:Math.max(0,Math.min(n-6,stats.at(-1).worst-3))
  for(let k=start;k<start+6;k++){
   await seekTo(k)
   if(a){
    renderer.value='original';switchRenderer();snapshot(k,0,k-start,'Original A')
    renderer.value='skin';switchRenderer();snapshot(k,1,k-start,'Gesichtsnetz')
    renderer.value='motion';switchRenderer()
   }
   const id=runs.arms[k]
   assert($('#sourceFrame').value.startsWith('Quelle '+id+' '),'Falsches Quellbild')
   snapshot(k,a?2:3,k-start,(a?'Netz A':'Netz B')+' / '+id)
  }
 }
 assert(nose<=2,'Abweichung an der Nase '+nose)
 const testFrames=[]
 for(const mode of ['hold','linear','arms']){
  $('#predictor').value=mode
  $('#predictor').onchange()
  testFrames.push($('#sourceFrame').value)
 }
 const pixels=()=>out.getImageData(0,0,540,600).data
 const original=pixels()
 $('#vectors').click()
 const marked=pixels()
 assert(marked.some((v,i)=>v!==original[i]),'Bewegungsanzeige fehlt')
 $('#vectors').click()
 assert(pixels().every((v,i)=>v===original[i]),'Punkte blieben sichtbar')
 $('#options').click()
 assert(!$('#mapSettings').hidden&&$('#manualControls').hidden,'Falsche Einstellungen')
 $('#manualMode').click()
 assert(renderer.value==='skin'&&!$('#manualControls').hidden,'Manuelle Bedienung fehlt')
 renderer.value='motion';switchRenderer()
 $('#writing').click()
 audio.muted=true
 await seekTo(12)
 return {png:sheet.toDataURL(),nose,stats,testFrames}
}
