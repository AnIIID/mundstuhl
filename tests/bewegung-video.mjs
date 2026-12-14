// browser-script --acc --new --timeout 120000. Die echte Browserfläche wird
// für die direkte Sichtprüfung bildweise mit der jeweiligen Tonspur verknüpft.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'

export default async ({goto,eval:e,sleep})=>{
 await goto(new URL('../mundstuhl.html',import.meta.url).href)
 await sleep(600)
 const liquid=process.env.MUNDSTUHL_LIQUID==='1'
 if(!liquid)await e("renderer.value='motion';switchRenderer()")
 const sound=liquid||process.env.MUNDSTUHL_TON==='1'
 if(!sound)await e("$('#predictor').value='arms';$('#predictor').onchange()")
 const frames=[]
 for(const key of ['a','b']){
  if(key==='b')await e("$('#second').click()")
  await sleep(300)
  const n=await e('Math.ceil(audio.duration*25)')
  if(sound&&!await e("$('#predictor').value==='sound'&&track.sound?.length"))throw Error('Tonnetz fehlt')
  if(!n)throw Error('Keine Tonspur')
  const enc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe',
   '-framerate','25','-vcodec','png','-i','pipe:0','-i','audio/qwen-de-'+key+'.wav',
   '-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k',
   '-movflags','+faststart','ergebnis/vergleich/'+(liquid?'lautprofil-':sound?'tonnetz-':'bewegung-')+key+'.mp4'],
   {cwd:fileURLToPath(new URL('..',import.meta.url)),windowsHide:true,stdio:['pipe','ignore','inherit']})
  const done=once(enc,'close')
  try{
   for(let i=0;i<n;i+=6){
    const batch=await e('('+capture.toString()+')('+i+','+Math.min(i+6,n)+','+liquid+')')
    for(const frame of batch){
     if(!enc.stdin.write(Buffer.from(frame.split(',')[1],'base64')))await once(enc.stdin,'drain')
    }
   }
  }finally{enc.stdin.end()}
  if((await done)[0]!==0)throw Error('Videoexport fehlgeschlagen')
  frames.push(n)
 }
 return frames
}

async function capture(start,end,liquid){
 if(liquid){
  if(renderer.value!=='liquid'||$('#unwarped').checked)throw Error('Verflüssigen fehlt')
 }else
 if(renderer.value!=='motion'||!$('#sourceFrame').value.startsWith('Quelle'))throw Error('Bewegungskarte fehlt')
 const frames=[]
 for(let k=start;k<end;k++){
  // seeked kann eintreffen, bevor VideoFrame das neue Bild liefert.
  for(const fraction of [.25,.5,.75]){
   const done=new Promise(resolve=>clip.addEventListener('seeked',resolve,{once:true}))
   clip.currentTime=(k+fraction)/25
   await done
   drawAt(k/25)
   if(videoFrame===k&&!clip.seeking)break
   await new Promise(resolve=>setTimeout(resolve,30))
  }
  if(videoFrame!==k||clip.seeking)throw Error('Falscher Zeitstempel bei '+k+' / '+videoFrame)
  frames.push(screen.toDataURL())
 }
 return frames
}
