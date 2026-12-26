import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {test as checkFace} from './ghul-ausdruck.mjs'
import {movie} from './ghul-mimik.mjs'

export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 async function load(sample){
  await goto(new URL('web/ghoul.html?live=1&sprechprobe=1&stelle='+sample,process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/').href)
  for(let i=0;i<200&&!await ev('!!active?.sections?.length&&!busy');i++)await sleep(60)
 }
 async function run(fn,arg=''){
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+fn.toString()+')('+arg+')',userGesture:true,awaitPromise:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  return result.value
 }
 await load('nah')
 assert.ok(await ev("expression.value==='alive'&&hairMode.value==='fine'&&idleTimer&&media.currentTime===0"))
 const report=await run(measure)
 if(process.env.MUNDSTUHL_NAH_VIDEO==='1')report.videoFrames=await movie(run,pair,'ghul-nahaufnahme',6)
 await load('blick')
 const {contacts,lids,repeat,clock,error}=await run(checkFace,readFileSync('docs/ghul-ctc.json','utf8'))
 Object.assign(report,{contacts,lids,repeat,clock,error})
 writeFileSync('docs/ghul-nahaufnahme.json',JSON.stringify(report,null,1)+'\n')
 assert.ok(!error&&repeat&&clock&&report.freeze&&report.idle&&report.settled&&report.seek)
 assert.ok(report.nape.every(x=>x>1)&&report.idleNape.every(x=>x>.25),JSON.stringify(report))
 assert.ok(report.minArea>.4&&report.maxArea<1.6&&report.brow>4&&report.forehead>2,JSON.stringify(report))
 assert.ok(report.protected.every(x=>!x),JSON.stringify(report))
 assert.ok(lids.every(l=>l.closed===0&&l.almost===0&&l.open===l.reopened))
 assert.ok(contacts.files===30&&contacts.closed===167&&contacts.touch===126&&contacts.hits>=86)
 return report
}

async function measure(){
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 const stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
 const data=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4)
 const elements=new Uint16Array(gl.getBufferParameter(gl.ELEMENT_ARRAY_BUFFER,gl.BUFFER_SIZE)/2)
 gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,elements)
 function frame(t,clock,mode){
  hairMode.value=mode
  paint(t,clock)
  gl.getBufferSubData(gl.ARRAY_BUFFER,0,data)
  return data.slice()
 }
 const area=(a,i,j,k)=>(a[j]-a[i])*(a[k+1]-a[i+1])-(a[j+1]-a[i+1])*(a[k]-a[i])
 const dist=(a,b,i)=>Math.hypot((a[i]-b[i])*1122,(a[i+1]-b[i+1])*1402)
 function pixels(x,y,w,h){
  const values=new Uint8Array(w*h*4)
  gl.readPixels(x,canvas.height-y-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,values)
  return values
 }
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 const initial=pixels(390,198,340,270)
 await wait(480)
 const idle=media.currentTime===0&&pixels(390,198,340,270).some((v,i)=>initial[i]!==v)
 $('#accentFrame').click()
 const stamp=media.currentTime,still=pixels(202,48,700,660)
 await wait(240)
 const freeze=stamp>0&&!idleTimer&&pixels(202,48,700,660).every((v,i)=>still[i]===v)
 jump(.1);jump(stamp)
 const seek=pixels(202,48,700,660).every((v,i)=>still[i]===v)
 // Gegenprobe mit alter, stillstehender Kopfpose, identischer Hintergrund und fester Blick.
 expression.value='ghoul'
 const rest=frame(0,1.3,'fine')
 const a=pixels(225,290,170,290),b=pixels(732,290,170,290)
 const restAgain=frame(0,3.8,'fine')
 const sameMesh=rest.every((x,i)=>restAgain[i]===x)
 // Bei Alpha-Blending kann der letzte 8-Bit-Rundungsschritt abweichen.
 let delta=0
 const compare=(before,after)=>before.forEach((v,i)=>{delta=Math.max(delta,Math.abs(v-after[i]))})
 compare(a,pixels(225,290,170,290))
 compare(b,pixels(732,290,170,290))
 const settled=sameMesh&&delta<=1
 expression.value='alive'
 const nape=[0,0],idleNape=[0,0]
 const areas=[[0,0,1122,46],[597,146,50,24],[438,335,253,343],[326,399,48,67],[751,399,37,62]]
 const changed=areas.map(()=>0)
 let minArea=1,maxArea=1,brow=0,forehead=0
 const frames=Math.ceil(media.duration*25)
 for(let f=0;f<frames+150;f++){
  const clock=f/25,t=Math.min(clock,media.duration)
  const fixed=frame(t,clock,'fixed')
  const before=areas.map(rect=>pixels(...rect))
  const fine=frame(t,clock,'fine')
  areas.forEach((rect,j)=>{
   const after=pixels(...rect)
   for(let i=0;i<after.length;i+=4)if(after[i]!==before[j][i]||after[i+1]!==before[j][i+1]||after[i+2]!==before[j][i+2])changed[j]++
  })
  for(let i=0;i<fixed.length&&fixed[i+3]*1402<575;i+=stride){
   const x=fixed[i+2]*1122,y=fixed[i+3]*1402
   if(y<532||Math.abs(x-560)<185||Math.abs(x-560)>235)continue
   const j=+(x>560),max=f<frames?nape:idleNape
   if(f<frames||clock>media.duration+1)max[j]=Math.max(max[j],dist(fixed,fine,i))
  }
  for(let i=0;i<elements.length;i+=3){
   const a=elements[i]*stride,b=elements[i+1]*stride,c=elements[i+2]*stride
   if(fixed[a+3]*1402>590)break
   const den=area(fixed,a,b,c)
   if(!den)continue
   const ratio=area(fine,a,b,c)/den
   minArea=Math.min(minArea,ratio);maxArea=Math.max(maxArea,ratio)
  }
  if(f%4===0){
   const gain=settings.brow
   settings.brow=0
   const relaxed=frame(t,clock,'fine')
   settings.brow=gain
   for(let i=0;i<fixed.length&&fixed[i+3]*1402<374;i+=stride){
    const y=fixed[i+3]*1402
    if(y>=335)brow=Math.max(brow,dist(relaxed,fine,i))
    if(y>=235&&y<=315)forehead=Math.max(forehead,dist(relaxed,fine,i))
   }
  }
 }
 const round=x=>+x.toFixed(3)
 return {text:active.text,frames,idleFrames:150,idle,freeze,seek,settled,sameMesh,delta,protected:changed,
  nape:nape.map(round),idleNape:idleNape.map(round),minArea:round(minArea),maxArea:round(maxArea),brow:round(brow),forehead:round(forehead)}
}

function pair(first,end){
 const c=document.createElement('canvas'),pen=c.getContext('2d')
 c.width=1480;c.height=736
 const frames=[]
 for(let i=first;i<end;i++){
  const clock=i/25,t=Math.min(clock,media.duration)
  for(const j of [0,1]){
   expression.value=j?'alive':'ghoul'
   hairMode.value=j?'fine':'air'
   paint(t,clock)
   const x=j*740
   pen.drawImage($('#face'),190,38,740,680,x,0,740,680)
   pen.fillStyle='#141716';pen.fillRect(x,680,740,56)
   pen.font='600 21px Segoe UI';pen.fillStyle=j?'#c0f582':'#e3e7e5'
   pen.fillText(j?'Wachsam   /   Feine Strähnen':'Schiefer Biss   /   Mit Luftzug',x+24,716)
   pen.font='18px Segoe UI'
   pen.fillText(clock>t?'Sprechpause':'„Frage und Pause“',x+550,716)
  }
  frames.push(c.toDataURL('image/jpeg',.98))
 }
 return frames
}
