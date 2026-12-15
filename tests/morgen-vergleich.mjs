// browser-script --acc --front --timeout 120000. Erst die PNGs in _tools prüfen.
// Mit MUNDSTUHL_VERGLEICH=1 aus den geprüften Bildern das MP4 zusammensetzen.
import {spawnSync} from 'node:child_process'
import {writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const folder=root+'_tools/morgen-pruefung/'
export default async ({goto,eval:run,screenshot,sleep})=>{
 if(process.env.MUNDSTUHL_VERGLEICH==='1'){
  const filter='[0:v]format=yuv420p[left];[1:v]crop=540:600:0:60[right];'+
   '[left][right]hstack,split[heads][mouths];[mouths]split[l][r];'+
   '[l]crop=216:96:184:326,scale=540:240[a];[r]crop=216:96:724:326,scale=540:240[b];'+
   '[a][b]hstack[detail];[heads][detail]vstack,setsar=1,drawbox=x=538:y=0:w=4:h=ih:c=black:t=fill,pad=iw:ih+112:0:0:black[out]'
  const result=spawnSync('ffmpeg',['-v','error','-y','-framerate','25','-i',folder+'%d.png',
   '-i','ergebnis/morgen-v10-vace.mp4','-filter_complex',filter,'-map','[out]','-map','1:a',
   '-frames:v','206','-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-c:a','copy','-movflags','+faststart',
   'ergebnis/vergleich/morgen-kiefer-v10.mp4'],{cwd:root,encoding:'utf8'})
  if(result.status!==0)throw Error(result.stderr||result.error)
  return 'Vergleich exportiert'
 }
 mkdirSync(folder,{recursive:true})
 await goto('http://127.0.0.1:8768/')
 await sleep(600)
 await run("$('#jawMode').closest('details').open=true;if(!$('#jawMode').checked)$('#jawMode').click()")
 if(await run('Math.ceil(audio.duration*25)')!==206)throw Error('Aufnahme prüfen')
 for(let i=0;i<206;i++){
  const data=await run(`(async()=>{
   jump(${i}/25)
   await new Promise(r=>setTimeout(r,15))
   while(clip.seeking||clip.readyState<2)await new Promise(r=>setTimeout(r,5))
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   drawAt(${i}/25)
   if(videoFrame!==${i}||!$('#liquidFrame').textContent.includes('Kiefer'))throw Error('Bild prüfen: '+videoFrame)
   return screen.toDataURL().split(',')[1]
  })()`)
  writeFileSync(folder+i+'.png',Buffer.from(data,'base64'))
  if([10,42,49,78,101,124,147,195].includes(i))await screenshot(folder+'studio-'+i+'.png')
 }
 return '206 Bilder und acht Screenshots'
}
