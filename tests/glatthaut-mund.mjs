import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {movie} from './ghul-mimik.mjs'
import {test as checkFace} from './ghul-ausdruck.mjs'

export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/'
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1&stelle=blick',base).href)
 for(let i=0;i<200&&!await ev('!!active?.sections?.length&&media.currentTime>0');i++)await sleep(60)
 const run=async(fn,arg='')=>{
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+fn.toString()+')('+arg+')',userGesture:true,awaitPromise:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  return result.value
 }
 const {contacts}=await run(checkFace,readFileSync('docs/ghul-ctc.json','utf8'))
 assert.ok(contacts.closed===167&&contacts.touch===126&&contacts.hits>=86)
 const report={contacts}
 for(const name of ['thorsten','ryan']){
  const file='ghul-glatthaut-'+name
  const path='ergebnis/vergleich/'+file
  const info=JSON.parse(readFileSync(path+'.json'))
  const refs=JSON.parse(readFileSync('docs/'+file+'-ctc.json'))
  const wav=readFileSync(path+'.wav').subarray(44)
  const pcm=[],clips=[]
  let offset=0
  for(const [index,from,duration] of name==='ryan'?[[1,5.22,3.8],[3,16.3,5.6],[15,76.16,6.12]]:[[1,3.2,2.2],[4,13.4,2]]){
   const section=info.sections[index]
   pcm.push(wav.subarray(Math.round(from*16000)*2,Math.round((from+duration)*16000)*2))
   clips.push({section,refs:refs[index],from,duration,offset})
   offset+=duration
  }
  report[name]=await run(compare,JSON.stringify({name,clips,data:Buffer.concat(pcm).toString('base64')}))
  if(name==='ryan'){
   report.lead=await ev('window.lead')
   const [a,b,c,d]=report.lead.map(x=>x[1])
   assert.ok(a>b+2&&c>d+2,JSON.stringify(report.lead))
  }
  if(name==='ryan'&&process.env.MUNDSTUHL_VIDEO==='1')report.frames=await movie(run,pair,'ghul-wortzeiten')
 }
 writeFileSync('docs/ghul-zeit-mund.json',JSON.stringify(report,null,1)+'\n')
 const peaks=report.ryan.map(row=>row.map(r=>r.peak[0]))
 for(const [i,[start,end]] of [[7060,7340],[19500,19640]].entries()){
  assert.ok(peaks[i][0]<start&&peaks[i][1]>=start&&peaks[i][1]<end)
 }
 return {contacts,peaks,lead:report.lead,frames:report.frames}
}

async function compare({name,clips,data}){
 const player=pcmPlayer(audioEngine,0)
 const samples=Float32Array.from(new Int16Array(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer),x=>x/32768)
 player.addBuffer(samples,16000,true)
 player.seal()
 const old=[],aligned=[]
 for(const {section:s,refs,offset,from} of clips){
  s.cues=[[s.duration,'X']]
  s.start+=offset-from
  old.push(s)
  aligned.push(fitSection(s,refs))
 }
 const text=old.map(s=>s.part).join(' ')
 activate({...liveTrack(text,{name}),text,form:{spoken:text},media:player,qwen:true,piper:name==='thorsten',sections:old})
 stopIdle()
 mood.value='off'
 window.compareTracks=[old,aligned]
 window.ranges=clips
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 function gap(t){
  paint(t)
  const stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
  const data=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4)
  gl.getBufferSubData(gl.ARRAY_BUFFER,0,data)
  const top=new Map()
  let max=0
  for(let i=0;i<data.length;i+=stride){
   const u=data[i+4],v=data[i+5]
   if(v<0||Math.abs(u)>1)continue
   const x=data[i]*canvas.width,y=data[i+1]*canvas.height
   if(!v)top.set(u,[x,y])
   else{
    const [a,b]=top.get(u)
    max=Math.max(max,Math.hypot(x-a,y-b))
   }
  }
  return +max.toFixed(2)
 }
 if(name==='ryan'){
  const {offset,from}=clips[2]
  active.sections=[aligned[2]]
  const lead=[76.5,77.4,77.9,78.8].map(t=>[t,gap(t+offset-from)])
  window.lead=lead
 }
 const windows=name==='ryan'?[[6870,7330],[19310,19640]]:[[4850,5090],[14700,14910]]
 return windows.map(([first,last],i)=>{
  const {offset,from}=clips[i]
  return (name==='ryan'?[old,aligned]:[old]).map(track=>{
   active.sections=[track[i]]
   const points=[]
   for(let ms=first;ms<=last;ms+=10)points.push([ms,gap(ms/1000+offset-from)])
   const peak=points.reduce((a,b)=>a[1]>b[1]?a:b)
   if(peak[1]<2)throw Error('Mund bleibt geschlossen')
   return {peak,points}
  })
 })
}

function pair(first,end){
 const c=document.createElement('canvas'),pen=c.getContext('2d')
 c.width=1200;c.height=684
 const out=[]
 for(let i=first;i<end;i++){
  const t=i/25,n=ranges.findLastIndex(r=>t>=r.offset)
  const {from,offset}=ranges[n]
  for(const j of [0,1]){
   active.sections=[compareTracks[j][n]]
   paint(t)
   const x=j*600
   pen.drawImage($('#face'),312,238,500,500,x,0,600,600)
   pen.fillStyle='#141716';pen.fillRect(x,600,600,84)
   pen.fillStyle=j?'#c0f582':'#e3e7e5'
   pen.font='600 22px Segoe UI'
   pen.fillText(j?'Ryan   /   am Ton ausgerichtet':'Ryan   /   bisherige Schätzung',x+21,633)
   pen.font='18px Segoe UI'
   pen.fillText(['… den ganzen Tag Zeit.','… die ganze Zeit so nervös …','Was zum Teufel …'][n],x+21,663)
   pen.fillText(clock(t+from-offset),x+499,663)
  }
  out.push(c.toDataURL('image/jpeg',.965))
 }
 return out
}
