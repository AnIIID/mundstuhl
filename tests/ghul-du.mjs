import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'

export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/').href)
 for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(60)
 const cases=JSON.parse(readFileSync(new URL('./ghul-du.json',import.meta.url)))
 const results=[]
 for(const {path,section} of cases){
  const pcm=readFileSync(path).subarray(44).toString('base64')
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{
   expression:'('+measure.toString()+')('+JSON.stringify(section)+',"'+pcm+'")',returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  const {gaps,silent,estimate}=result.value
  assert.ok(gaps.every(Number.isFinite)&&Math.max(...gaps)>4,path)
  if(section.timing==='ctc-ipa'&&section.part==='Du.'){
   assert.ok(gaps.slice(4,24).every(g=>g>3)&&gaps.slice(26).every(g=>g<.5),JSON.stringify(gaps))
   assert.ok(estimate.slice(4,23).every(g=>g>3),JSON.stringify(estimate))
   assert.ok(silent<.5,'Nach der Pause nicht erneut öffnen')
   if(process.env.MUNDSTUHL_BILDER==='1'){
    const frames=await ev('duFilm()')
    const ff=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','25','-i','pipe:0',
     '-i',path,'-pix_fmt','yuv420p','-c:v','libx264','-crf','16','-c:a','aac','-movflags','+faststart',
     'ergebnis/vergleich/ghul-du.mp4'],{input:Buffer.concat(frames.map(x=>Buffer.from(x,'base64'))),windowsHide:true})
    assert.equal(ff.status,0,ff.stderr?.toString())
   }
  }
  if(section.timing==='ctc-ipa'&&section.part==='Duuu!')assert.ok(gaps.slice(3,22).every(g=>g>3))
  results.push({path,mid:gaps[10],silent,estimate})
 }
 return results
}

function measure(s,pcm){
 const raw=Uint8Array.from(atob(pcm),c=>c.charCodeAt(0))
 const data=Float32Array.from(new Int16Array(raw.buffer),x=>x/32768)
 const player=pcmPlayer(audioEngine??=new AudioContext(),0)
 for(let i=0;i<data.length;i+=2048)player.addBuffer(data.subarray(i,i+2048),16000,true)
 player.seal()
 s.cues=[[s.duration,'X']]
 activate({...liveTrack(s.part,{name:'Probe'}),media:player,sections:[s],qwen:true,piper:s.timing==='piper'})
 stopIdle()
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 function frame(t){
  paint(t)
  const points=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4)
  gl.getBufferSubData(gl.ARRAY_BUFFER,0,points)
  const stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
  let gap=0
  const top=new Map()
  for(let i=0;i<points.length;i+=stride){
   const u=points[i+4],v=points[i+5]
   if(v<0||Math.abs(u)>1)continue
   const x=points[i]*canvas.width,y=points[i+1]*canvas.height
   if(!v)top.set(u,[x,y])
   else if(top.has(u)){
    const [a,b]=top.get(u)
    gap=Math.max(gap,Math.hypot(x-a,y-b))
   }
  }
  return +gap.toFixed(2)
 }
 const gaps=[]
 for(let i=0;i/20<player.duration;i++)gaps.push(frame(i/20))
 if(s.timing!=='ctc-ipa'||s.part!=='Du.')return {gaps}
 const take=active
 const rawMarks=s.marks
 const rough=soundTrack(['d','u','ː','.'],null,0,.45)
 s.marks=rough.marks.map(([time,...rest])=>[time*player.speechEnd/rough.duration,...rest])
 s.cues=[[s.duration,'X']]
 s.timing='pairs'
 const estimate=gaps.map((_,i)=>frame(i/20))
 s.marks=rawMarks
 s.cues=[[s.duration,'X']]
 s.timing='ctc-ipa'
 const interrupted=pcmPlayer(audioEngine,0)
 interrupted.addBuffer(data.slice().fill(0,6400,9600),16000,true)
 interrupted.seal()
 activate({...take,media:interrupted})
 const silent=frame(.85)
 activate(take)
 stopIdle()
 window.duFilm=()=>{
  const sheet=document.createElement('canvas'),pen=sheet.getContext('2d')
  sheet.width=960;sheet.height=474
  const normal=player.vowelAt
  return Array.from({length:Math.ceil(player.duration*25)},(_,i)=>{
   pen.fillStyle='#141716'
   pen.fillRect(0,0,960,474)
   for(const [j,label] of ['Bisher','Gehaltenes U'].entries()){
    player.vowelAt=j?normal:null
    paint(i/25)
    pen.drawImage(canvas,390,392,340,306,j*480,42,480,432)
    pen.fillStyle=j?'#c0f582':'#ffffff'
    pen.font='600 20px Segoe UI'
    pen.fillText(label,j*480+20,29)
   }
   return sheet.toDataURL('image/jpeg',.97).split(',')[1]
  })
 }
 return {gaps,estimate,silent}
}
