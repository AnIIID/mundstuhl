import assert from 'node:assert/strict'
import {movie} from './ghul-mimik.mjs'
import {writeFileSync} from 'node:fs'

export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1&figur=ghulfrau',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/').href)
 for(let i=0;i<200&&!await ev('!!active?.sections?.length&&!busy&&figureId()==="ghulfrau"');i++)await sleep(60)
 async function run(fn,arg=''){
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+fn.toString()+')('+arg+')',awaitPromise:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  return result.value
 }
 const info=await run(async()=>{
  $('#example').value='frage'
  await $('#example').onchange()
  stopIdle()
  expression.value='alive';hairMode.value='fine'
  paint(.5)
  return {id:figureId(),duration:media.duration,body:render.bones.torso,pose:jacketPose(.5,.5),sheet:$('#face').toDataURL('image/jpeg',.98)}
 })
 assert.equal(info.id,'ghulfrau')
 const name='ghulfrau-stoff-'+(process.env.VARIANTE||'neu')
 writeFileSync('_tools/'+name+'.jpg',Buffer.from(info.sheet.split(',')[1],'base64'))
 delete info.sheet
 info.hair=await run(checkHair)
 assert.ok(info.hair.max.every(n=>n>.5),JSON.stringify(info))
 assert.ok(info.hair.maxArea<1.85&&info.hair.minArea>.35&&info.hair.face===0&&info.hair.freeze,JSON.stringify(info))
 if(process.env.VARIANTE)info.frames=await movie(run,frame,name,3)
 return info
}
function checkHair(){
 const gl=$('#face').getContext('webgl2')
 const stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
 const data=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4)
 const elements=new Uint16Array(gl.getBufferParameter(gl.ELEMENT_ARRAY_BUFFER,gl.BUFFER_SIZE)/2)
 gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,elements)
 const frame=(mode,time)=>{
  hairMode.value=mode
  paint(Math.min(time,media.duration),time)
  gl.getBufferSubData(gl.ARRAY_BUFFER,0,data)
  return data.slice()
 }
 const area=(a,i,j,k)=>(a[j]-a[i])*(a[k+1]-a[i+1])-(a[j+1]-a[i+1])*(a[k]-a[i])
 const max=[0,0,0,0,0]
 let minArea=1,maxArea=1,face=0
 const first=frame('fine',.66)
 for(let n=0;n<159;n++){
  const a=frame('fixed',n/25),b=frame('fine',n/25)
  for(let i=0;i<b.length;i+=stride){
   const x=a[i+2]*1122,y=a[i+3]*1402
   const d=Math.hypot((a[i]-b[i])*1122,(a[i+1]-b[i+1])*1402)
   if(!d)continue
   if(x>368&&x<765&&y>340&&y<715)face=Math.max(face,d)
   const region=y<124?0:x<360?(y>610?4:1):x>763?2:3
   max[region]=Math.max(max[region],d)
  }
  for(let i=0;i<elements.length;i+=3){
   const j=elements[i]*stride,k=elements[i+1]*stride,l=elements[i+2]*stride
   if(a[j]===b[j]&&a[k]===b[k]&&a[l]===b[l]&&a[j+1]===b[j+1]&&a[k+1]===b[k+1]&&a[l+1]===b[l+1])continue
   const ratio=area(b,j,k,l)/area(a,j,k,l)
   minArea=Math.min(minArea,ratio);maxArea=Math.max(maxArea,ratio)
  }
 }
 for(const mode of ['air','inertia'])if(!frame(mode,.4).every(Number.isFinite))throw Error(mode)
 const again=frame('fine',.66)
 return {max,minArea,maxArea,face,freeze:first.every((v,i)=>again[i]===v)}
}
function frame(first,end){
 const out=[]
 for(let i=first;i<end;i++){
  paint(Math.min(media.duration,i/25),i/25)
  out.push($('#face').toDataURL('image/jpeg',.96))
 }
 return out
}
