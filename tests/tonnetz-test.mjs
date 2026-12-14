// browser-script --acc --new --front. Prüft auch eine als Datei geladene WAV.
import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

export default async ({goto,sleep,eval:e,press})=>{
 await goto(new URL('../mundstuhl.html',import.meta.url).href)
 await sleep(600)
 await e("renderer.value='motion';switchRenderer()")
 const summary=await e('('+check.toString()+')()')
 const expected=(await readFile(new URL('../_tools/pred-a.txt',import.meta.url),'utf8')).trim().split(/\s+/).map(Number)
 const actual=await e("soundRig.infer(soundModel.examples[0]).flat()")
 const inference=Math.max(...actual.map((v,i)=>Math.abs(v-expected[i])))
 if(actual.length!==expected.length||!(inference<.0001))throw Error('Netzabweichung '+inference)
 await e('('+monitor.toString()+')()')
 await press('Enter')
 await sleep(1200)
 const playback=await e("({videoFrame,audio:audio.currentTime,clip:clip.currentTime,state:message.textContent,updates:window.framesSeen.size,last:window.lastObserved})")
 await e('endSpeech()')
 if(playback.audio<.7||playback.videoFrame<13||playback.updates<8)throw Error(JSON.stringify(playback))
 const url=new URL('../audio/qwen-de-a.wav',import.meta.url)
 const wav=await readFile(url)
 const pcm=execFileSync('ffmpeg',['-v','error','-i',fileURLToPath(url),'-ar','16000','-f','f32le','-'],{windowsHide:true})
 const fft=await e('('+verifyFFT.toString()+')("'+pcm.toString('base64')+'")')
 const uploaded=await e('('+upload.toString()+')("'+wav.toString('base64')+'")')
 return {summary,playback,inference,fft,uploaded}
}

function monitor(){
 audio.muted=true
 $('#toggle').focus()
 window.framesSeen=new Set()
 audio.addEventListener('play',()=>{
  const timer=setInterval(()=>{
   window.framesSeen.add(videoFrame)
   window.lastObserved=[audio.currentTime,clip.currentTime,videoFrame]
   if(audio.currentTime>1.15||audio.paused)clearInterval(timer)
  },12)
 },{once:true})
}

function verifyFFT(base64){
 const pcm=new Float32Array(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)).buffer)
 const rows=soundRig.spectrum(pcm)
 const max=Math.max(...rows.flatMap((r,i)=>Array.from(r,(v,j)=>Math.abs(v-soundModel.examples[0][i][j]))))
 if(max>.000006)throw Error('FFT '+max)
 return max
}

async function check(){
 const stats=[]
 const assert=(ok,note)=>{if(!ok)throw Error(note)}
 assert(renderer.value==='motion'&&$('#predictor').value==='sound','Startmodus')
 for(const s of samples){
  const n=s.sound.length,old=motionRig.plan(s,0,n,'arms')
  const result=motionRig.plan(s,0,n,'sound')
  const swapped=motionRig.plan({...s,sound:s.sound.slice().reverse()},0,n,'sound')
  const changes=other=>result.path.filter((v,k)=>v!==other.path[k]).length
  assert(changes(old)>0&&changes(swapped)>0,'Keine Wirkung der Tonspur')
  for(const [name,{path,goal}] of [['alt',old],['ton',result]]){
   let worst=0,delta=0,closed=0,freeze=0,next=0
   const gap=path.map(i=>motionData.features[i][0])
   for(let k=0;k<n;k++){
    assert(Number.isFinite(gap[k])&&Number.isFinite(goal[k][0]),'Ungültige Öffnung')
    if(!old.goal[k][0]){
     assert(seals.has(path[k]),'Kontakt fehlt bei '+k)
     closed++
    }
    if(!k)continue
    if(path[k]===path[k-1])freeze++
    if(path[k]===path[k-1]+1)next++
    const d=Math.abs(gap[k]-gap[k-1])
    if(d>delta){delta=d;worst=k}
   }
   stats.push({name,n,closed,delta,worst,freeze,next,mean:gap.reduce((a,b)=>a+b)/n,changed:changes(old),reversed:changes(swapped)})
  }
 }
 $('#atP').click()
 for(let j=0;j<100&&(clip.seeking||videoFrame!==42);j++)await new Promise(r=>setTimeout(r,20))
 assert(videoFrame===42,'Position P')
 for(const mode of ['sound','arms','sound']){
  $('#predictor').value=mode
  $('#predictor').onchange()
  const i=motionRig.plan(track,0,Math.ceil(audio.duration*25),mode).path[42]
  assert(seals.has(i)&&$('#sourceFrame').value.startsWith('Quelle '+i+' '),'Umschalten bei P')
 }
 jump(0)
 return stats
}

async function upload(base64){
 const file=new File([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],'probe.wav',{type:'audio/wav'})
 await $('#file').onchange({target:{files:[file]}})
 const result=track.sound
 if(!result||!track.file||track.marked)throw Error('Datei fehlt')
 // Der Browser resampelt 24 auf 16 kHz mit einem anderen Filter als FFmpeg.
 const errors=result.flatMap((r,i)=>r.map((v,j)=>Math.abs(v-samples[0].sound[i][j])))
 const max=Math.max(...errors),mean=errors.reduce((a,b)=>a+b)/errors.length
 const path=motionRig.plan(track,0,result.length,'sound').path
 if(mean>.2||max>1.5||new Set(path).size<5)throw Error('Dateianalyse prüfen '+max+' / '+mean)
 words.value='Ein eigener Satz'
 words.oninput()
 if(track)throw Error('Wechsel zur Live-Stimme')
 return {length:result.length,max,mean,photos:new Set(path).size}
}
