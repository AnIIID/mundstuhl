import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {test as checkFace} from './ghul-ausdruck.mjs'
import {movie} from './ghul-mimik.mjs'

export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 async function load(sample){
  await goto(new URL('web/ghoul.html?live=1&sprechprobe=1&stelle='+sample,process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/').href)
  for(let i=0;i<200&&!await ev('!!active?.sections?.length&&media.currentTime>0');i++)await sleep(60)
 }
 async function run(fn,arg=''){
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+fn.toString()+')('+arg+')',userGesture:true,awaitPromise:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  return result.value
 }
 await load('haar')
 const report=await run(compare)
 assert.ok(report.repeat&&report.clock&&!report.error&&report.idleWind&&report.settled)
 assert.ok(report.lag<0&&report.rest===0&&report.inertia>1&&report.wind>1,JSON.stringify(report))
 assert.ok(report.left>3&&report.right>2&&report.minArea>.45&&report.maxArea<1.6,JSON.stringify(report))
 assert.equal(report.protectedPixels,0,JSON.stringify(report))
 if(process.env.MUNDSTUHL_HAAR_VIDEO==='1')report.videoFrames=await movie(run,pair,'ghul-haare-frage')
 await load('blick')
 const {contacts,lids,error}=await run(checkFace,readFileSync('docs/ghul-ctc.json','utf8'))
 assert.ok(!error&&lids.every(l=>l.closed===0&&l.almost===0&&l.open===l.reopened))
 assert.ok(contacts.files===30&&contacts.closed===167&&contacts.touch===126&&contacts.hits>=86)
 Object.assign(report,{contacts,lids})
 writeFileSync('docs/ghul-haare.json',JSON.stringify(report,null,1)+'\n')
 return report
}

function compare(){
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 const player=media,stamp=media.currentTime
 expression.value='ghoul';hairMode.value='air';paint(stamp)
 if(!stamp)throw Error('Standbild fehlt')
 const stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
 const data=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4)
 function frame(t,mode){
  hairMode.value=mode
  paint(t)
  gl.getBufferSubData(gl.ARRAY_BUFFER,0,data)
  return data.slice()
 }
 function read(x,y,w,h){
  const pixels=new Uint8Array(w*h*4)
  gl.readPixels(x,canvas.height-h-y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  return pixels
 }
 const save=read(0,0,1122,720)
 hairMode.value='fixed';hairMode.onchange()
 paint(.1)
 hairMode.value='air';hairMode.onchange()
 const repeat=read(0,0,1122,720).every((v,i)=>v===save[i])
 const clock=media===player&&media.currentTime===stamp
 // Die Augenuhr läuft nur vor und nach dem Sprechen weiter. Der Ausschnitt
 // neben dem linken Ohr darf dann nur mit eingeschaltetem Luftzug wandern.
 function idle(mode){
  hairMode.value=mode
  const end=media.duration
  paint(end,end+1.1)
  const a=read(210,172,111,308)
  paint(end,end+1.75)
  return read(210,172,111,308).some((v,i)=>v!==a[i])
 }
 const idleWind=idle('air'),settled=!idle('inertia')
 // Testimpuls bei sonst ruhigem Kopf, ohne Luftzug oder Atmung.
 const impulse=t=>({yaw:t>=.2?.04:0,pitch:0,roll:0,torso:0})
 const lag=hairMotion(.24,impulse,false)[0].x
 const rest=Math.max(...hairMotion(1.3,impulse,false).map(v=>Math.abs(v.x)))
 const diff=(a,b,i)=>Math.hypot((a[i]-b[i])*1122,(a[i+1]-b[i+1])*1402)
 const area=(a,i,j,k)=>(a[j]-a[i])*(a[k+1]-a[i+1])-(a[j+1]-a[i+1])*(a[k]-a[i])
 let left=0,right=0,inertia=0,wind=0,minArea=1,maxArea=1
 const changed=[0,0,0,0,0]
 const elements=new Uint16Array(gl.getBufferParameter(gl.ELEMENT_ARRAY_BUFFER,gl.BUFFER_SIZE)/2)
 gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,elements)
 const frames=Math.ceil(media.duration*25)
 for(let f=0;f<frames;f++){
  const t=f/25
  const fixed=frame(t,'fixed')
  const protectedAreas=[[0,0,1122,46],[597,146,50,24],[438,335,253,343],[326,399,48,67],[751,399,37,62]]
  const pixels=protectedAreas.map(rect=>read(...rect))
  const follow=frame(t,'inertia'),air=frame(t,'air')
  pixels.forEach((prev,j)=>{
   const next=read(...protectedAreas[j])
   for(let i=0;i<next.length;i+=4)if(next[i]!==prev[i]||next[i+1]!==prev[i+1]||next[i+2]!==prev[i+2])changed[j]++
  })
  for(let i=0;i<air.length&&air[i+3]*1402<580;i+=stride){
   inertia=Math.max(inertia,diff(fixed,follow,i))
   wind=Math.max(wind,diff(air,follow,i))
   if(air[i+2]<.5)left=Math.max(left,diff(air,fixed,i))
   else right=Math.max(right,diff(air,fixed,i))
  }
  // Orientierte Dreiecksfläche relativ zum starren Kopf, ohne Mundnaht.
  for(let i=0;i<elements.length;i+=3){
   const a=elements[i]*stride,b=elements[i+1]*stride,c=elements[i+2]*stride
   if(fixed[a+3]*1402>550)break
   const ratio=area(air,a,b,c)/area(fixed,a,b,c)
   minArea=Math.min(minArea,ratio);maxArea=Math.max(maxArea,ratio)
  }
 }
 const values={lag,rest,left,right,inertia,wind,minArea,maxArea}
 for(const key in values)values[key]=+values[key].toFixed(4)
 return {text:active.text,frames,repeat,clock,idleWind,settled,changed,protectedPixels:changed.reduce((a,b)=>a+b),...values,error:gl.getError()}
}

function pair(first,end){
 const c=document.createElement('canvas'),pen=c.getContext('2d')
 c.width=1400;c.height=776
 const out=[]
 for(let i=first;i<end;i++){
  for(const j of [0,1]){
   hairMode.value=j?'air':'fixed'
   paint(i/25)
   const x=j*700
   pen.drawImage($('#face'),211,34,700,720,x,0,700,720)
   pen.fillStyle='#141716';pen.fillRect(x,720,700,56)
   pen.font='600 21px Segoe UI';pen.fillStyle=j?'#c0f582':'#e3e7e5'
   pen.fillText(j?'Nachlauf + Luftzug':'Starr',x+24,756)
  }
  out.push(c.toDataURL('image/jpeg',.97))
 }
 return out
}
