import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'

export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1&stelle=blick',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/').href)
 for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(60)
 const marks=readFileSync('docs/ghul-ctc.json','utf8')
 const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+test.toString()+')('+marks+')',awaitPromise:true,returnByValue:true})
 assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
 const {sheet,...report}=result.value
 writeFileSync('ergebnis/vergleich/ghul-ausdruck.png',Buffer.from(sheet.split(',')[1],'base64'))
 writeFileSync('docs/ghul-ausdruck.json',JSON.stringify(report,null,1)+'\n')
 const {before,after,lids,contacts,blink}=report
 assert.ok(!report.error&&report.repeat&&report.clock)
 assert.ok(after.pitchPeak<before.pitchPeak/2&&after.browPeak<before.browPeak/2&&after.eyeTravel<before.eyeTravel*.55)
 const {old,ghoul}=report.corpus
 assert.ok(ghoul.pitch<.4&&ghoul.brow<1&&ghoul.speed<6&&ghoul.speed<old.speed)
 assert.ok(after.headSpeed<6&&after.headSpeed>0&&after.slide>3&&after.slide<=6.61)
 assert.ok(blink.complete25===blink.count&&blink.count>8&&blink.count<24&&blink.zeroRate)
 for(const eye of lids){
  assert.ok(eye.open>100&&eye.almost===0&&eye.closed===0&&eye.reopened===eye.open&&eye.half>0&&eye.half<eye.open)
 }
 assert.ok(contacts.files===30&&contacts.closed===167&&contacts.touch===126&&contacts.matched===113&&contacts.hits>=86&&contacts.hits>contacts.shifted)
 return report
}

export async function test(marks){
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 const sheet=document.createElement('canvas'),pen=sheet.getContext('2d')
 sheet.width=1230;sheet.height=888
 pen.fillStyle='#141716';pen.fillRect(0,0,sheet.width,sheet.height)
 pen.font='bold 18px Segoe UI'
 const out={},round=v=>+v.toFixed(3)
 const player=media,stamp=media.currentTime,eyes=eyeProfiles[0]
 const variant=expression.value
 if(!ghoulActing()||stamp===0)throw Error('Standbild fehlt')
 const overlay=$('#overlay')
 const visible=()=>overlay.getContext('2d').getImageData(370,300,380,420).data.some(v=>v>0)
 if(!$('#skeleton').offsetWidth||visible())throw Error('Skelett-Ausgangslage')
 $('#skeleton').click()
 if(!layers.rig||!visible())throw Error('Skelett fehlt')
 $('#skeleton').click()
 if(layers.rig||visible())throw Error('Skelett bleibt sichtbar')
 const pick=value=>{expression.value=value;expression.onchange()}
 const lids=()=>{
  const program=gl.getParameter(gl.CURRENT_PROGRAM)
  return Array.from(gl.getUniform(program,gl.getUniformLocation(program,'lids'))).slice(0,2)
 }
 paint(stamp)
 if(lids().some(x=>x!==1))throw Error('Lider nicht geschlossen')
 for(const [i,t] of [stamp-.09,stamp-.043,stamp,stamp+.119,stamp+.21].entries()){
  paint(t)
  const x=15+i*242
  pen.fillStyle='#c0f582'
  pen.fillText(Math.round(t*1000)+' ms    ·    '+Math.round(lids()[0]*100)+' %',x,32)
  pen.drawImage(canvas,413,354,295,91,x,48,233,72)
 }
 const titles=['Worttakt','Ruhiger Blick','Ghul · Schiefer Biss']
 for(const [i,mode] of ['old','quiet','ghoul'].entries()){
  const x=14+i*405
  pick(mode)
  paint(1.77)
  pen.fillStyle='#f0f3f0';pen.fillText(titles[i]+'    /    1770 ms',x,161)
  pen.drawImage(canvas,363,265,396,460,x,176,396,460)
  paint(2.88)
  pen.fillText('Biss    /    2880 ms',x,675)
  pen.drawImage(canvas,451,526,220,103,x,690,396,185)
 }
 out.clock=player===media&&media.currentTime===stamp
 const read=(x,y,w,h)=>{
  const data=new Uint8Array(w*h*4)
  gl.readPixels(x,canvas.height-y-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
  return data
 }
 const a=read(400,310,320,380)
 paint(.32);paint(2.88)
 const pixels=read(400,310,320,380)
 out.repeat=a.every((v,i)=>v===pixels[i])
 function changed(side,blink){
  preview={angle:0,gap:0,width:0,round:0,tilt:0,corner:0,chin:1,cheek:1,brow:0,roll:0,yaw:0,pitch:0,blink}
  const move=x=>{gazeTarget.x=x;paint(0);return read(side,372,90,48)}
  const one=move(-.9),two=move(.9)
  let n=0
  for(let i=0;i<one.length;i+=4)if(Math.abs(one[i]-two[i])>4)n++
  return n
 }
 out.lids=[431,602].map(x=>({open:changed(x,0),half:changed(x,.5),almost:changed(x,.999),closed:changed(x,1),reopened:changed(x,0)}))
 preview=null;gazeTarget.x=0
 const seed=expressionSeed(active.text)
 const sequence=step=>{
  let count=0,last=0
  for(let t=0;t<60000;t+=step){
   const b=quietBlink(t,eyes,seed)
   if(b===1&&last!==1)count++
   last=b
  }
  return count
 }
 out.blink={count:sequence(1),complete25:sequence(40),zeroRate:quietBlink(stamp*1000,{...eyes,rate:0},seed)===0}
 const peak=(p,q)=>Math.max(Math.abs(p),Math.abs(q))
 function measure(rows){
  let pitchPeak=0,browPeak=0,headSpeed=0,eyeTravel=0,slide=0
  rows.forEach(({pitch,brow,yaw,roll,eye,side},i)=>{
   pitchPeak=peak(pitchPeak,pitch)
   browPeak=peak(browPeak,brow)
   slide=peak(slide,side)
   if(i){
    const prev=rows[i-1]
    headSpeed=Math.max(headSpeed,Math.hypot(yaw-prev.yaw,pitch-prev.pitch,roll-prev.roll)*25)
    if(eye)eyeTravel+=Math.abs(eye-prev.eye)
   }
  })
  return {pitchPeak:round(pitchPeak*180/Math.PI),browPeak:round(browPeak),headSpeed:round(headSpeed*180/Math.PI),slide:round(slide),eyeTravel:rows[0].eye==null?undefined:round(eyeTravel)}
 }
 out.teachers=schaedel.teachers().map(c=>({id:c.key,...measure(c.rows)}))
 for(const mode of ['old','ghoul']){
  pick(mode)
  const rows=[]
  for(let i=0;i<media.duration*25;i++){
   const t=i/25,s=active.sections.findLast(q=>q.start<=t)
   paint(t)
   const p=mode==='old'?speechPose(s,t-s.start,t):quietFace(t,t,eyes,active.text)
   const bones=render.bones
   rows.push({...p,eye:bones.head([561,396,140])[1],side:bones.motion[0]})
  }
  out[mode==='old'?'before':'after']=measure(rows)
 }
 function frame(t){
  paint(t)
  const data=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4)
  gl.getBufferSubData(gl.ARRAY_BUFFER,0,data)
  const program=gl.getParameter(gl.CURRENT_PROGRAM)
  const matrix=gl.getUniform(program,gl.getUniformLocation(program,'upperRow'))
  const stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
  let gap=0,lower=NaN
  const top=new Map()
  for(let i=0;i<data.length;i+=stride){
   const u=data[i+4],v=data[i+5]
   if(v<0||Math.abs(u)>1)continue
   const x=data[i]*canvas.width,y=data[i+1]*canvas.height
   if(!v)top.set(u,[x,y])
   else{
    const [a,b]=top.get(u)
    gap=Math.max(gap,Math.hypot(x-a,y-b))
    if(u===0)lower=x*matrix[1]+y*matrix[4]+matrix[7]
   }
  }
  if(!Number.isFinite(lower))throw Error('Lippenmitte fehlt')
  return {gap,lower}
 }

 pick(variant)
 const corpus=out.corpus={frames:0,old:{pitch:0,brow:0,speed:0},ghoul:{pitch:0,brow:0,speed:0}}
 const m=out.contacts={files:0,closed:0,touch:0,matched:0,hits:0,shifted:0}
 for(const [id,ref] of Object.entries(marks)){
  const [,name,style='original']=id.split('-')
  $('#example').value=name
  $('#voiceStyle').value=style
  await $('#example').onchange()
  if(active.style!==style||!$('#archiveHint').textContent.startsWith('Projekt'))throw Error(id)
  stopIdle()
  m.files++
  for(const mode of ['old','ghoul']){
   const rows=[]
   for(let i=0;i<media.duration*25;i++){
    const t=i/25,s=active.sections.findLast(q=>q.start<=t)
    const p=mode==='old'?speechPose(s,t-s.start,t):quietFace(t,t,eyes,active.text)
    rows.push({...p,side:0})
   }
   if(mode==='old')corpus.frames+=rows.length
   const {pitchPeak,browPeak,headSpeed}=measure(rows)
   const r=corpus[mode]
   r.pitch=Math.max(r.pitch,pitchPeak)
   r.brow=Math.max(r.brow,browPeak)
   r.speed=Math.max(r.speed,headSpeed)
  }
  for(const [letter,,at] of ref.contacts){
   const t=at-(letter==='m'?.022:.052)
   if(t<0||t+.18>=media.duration)continue
   m.matched++
   if(frame(t).gap<1)m.hits++
   if(frame(t+.18).gap<1)m.shifted++
  }
  for(const s of active.sections)for(const ph of articulation.track(s.marks).phones){
   const t=s.start+Math.max(0,ph.at)
   if('MBP'.includes(ph.code)&&frame(t).gap<.01)m.closed++
   if(ph.ipa==='f'||ph.ipa==='v'){
    const {gap,lower}=frame(t)
    if(gap>1&&Math.abs(lower+1.2)<1.5)m.touch++
   }
  }
 }
 return {...out,error:gl.getError(),sheet:sheet.toDataURL()}
}
