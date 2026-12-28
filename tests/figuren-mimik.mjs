// Jede Stimmung aller Figuren zum selben Zeitpunkt, dazu Grenzhaltungen.
// Misst den Hub der Gesichtspunkte gegen „Ohne Stimmung“ im Rigmaßstab.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

const names=(process.env.FIGUR||'ghoul,ghulfrau,fiete').split(',')
export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 const all={}
 for(const id of names){
  await goto(new URL('web/ghoul.html?live=1&sprechprobe=1&stelle=mimik'+(id==='ghoul'?'':'&figur='+id),process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/').href)
  for(let i=0;i<200&&!await ev(`!!active?.sections?.length&&media.currentTime>0&&avatarIds[avatarIndex]==='${id}'`);i++)await sleep(60)
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+test.toString()+')('+JSON.stringify(id)+')',awaitPromise:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  const {sheet,...r}=result.value
  writeFileSync('ergebnis/vergleich/figur-'+id+'-mimik.jpg',Buffer.from(sheet.split(',')[1],'base64'))
  all[id]=r
 }
 for(const [id,r] of Object.entries(all)){
  assert.equal(r.glError,0,id)
  for(const [mode,v] of Object.entries(r.moods))assert.ok(v>.5,id+' '+mode+' '+v)
 }
 if(!process.env.FIGUR)writeFileSync('docs/figuren-mimik.json',JSON.stringify(all,null,1)+'\n')
 return all
}

async function test(id){
 stopIdle()
 const canvas=$('#face'),gl=canvas.getContext('webgl2'),fig=id==='ghoul'?null:figures[id],k=fig?.k||1
 const stamp=media.currentTime,modes=['off',...Object.keys(actingProfiles)]
 const stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
 const data=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4)
 const mesh=()=>{gl.getBufferSubData(gl.ARRAY_BUFFER,0,data);return data.slice()}
 const base={angle:0,gap:0,width:0,round:0,tilt:0,corner:0,chin:1,cheek:1,brow:0,roll:0,yaw:0,pitch:0,blink:0,purse:true}
 const poses={'Augen zu':{blink:1},'Augen halb':{blink:.5},'Blick links':{x:-1},'Blick rechts':{x:1},'Mund weit':{gap:24,angle:.3},'Kopf links':{yaw:-.17},'Kopf rechts':{yaw:.17}}
 const total=modes.length+Object.keys(poses).length
 const s=document.createElement('canvas'),pen=s.getContext('2d'),w=400,h=460
 s.width=5*w;s.height=Math.ceil(total/5)*h
 pen.font='600 20px Segoe UI'
 const [cx,cy]=fig?fig.mouth:[562,574],crop=Math.min(400*k*1.15,620)
 let i=0
 const add=name=>{
  const x=i%5*w,y=Math.floor(i++/5)*h
  pen.drawImage(canvas,cx-crop/2,cy-crop*.78,crop,crop*1.075,x,y+30,w,h-30)
  pen.fillStyle='#141716';pen.fillRect(x,y,w,30)
  pen.fillStyle='#c0f582';pen.fillText(name,x+8,y+22)
 }
 const out={stamp,moods:{}}
 let still
 for(const mode of modes){
  mood.value=mode;mood.onchange();paint(stamp)
  const now=mesh()
  add(actingProfiles[mode]?.name||'Ohne Stimmung')
  if(mode==='off'){still=now;continue}
  let max=0
  for(let j=0;j<now.length;j+=stride){
   const u=now[j+2]*1122,v=now[j+3]*1402
   if(Math.abs(u-cx)>150*k||v<cy-240*k||v>cy+90*k)continue
   max=Math.max(max,Math.hypot((now[j]-still[j])*1122,(now[j+1]-still[j+1])*1402)/k)
  }
  out.moods[mode]=+max.toFixed(2)
 }
 mood.value='off';mood.onchange()
 for(const [name,{x=0,...p}] of Object.entries(poses)){
  gazeTarget.x=x;gazeTarget.y=0;preview={...base,...p};paint(0);add(name)
 }
 preview=null;gazeTarget.x=0
 out.glError=gl.getError()
 out.sheet=s.toDataURL('image/jpeg',.92)
 return out
}
