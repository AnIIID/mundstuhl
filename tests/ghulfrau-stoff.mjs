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
 if(process.env.VARIANTE)info.frames=await movie(run,frame,name,3)
 return info
}
function frame(first,end){
 const out=[]
 for(let i=first;i<end;i++){
  paint(Math.min(media.duration,i/25),i/25)
  out.push($('#face').toDataURL('image/jpeg',.96))
 }
 return out
}
