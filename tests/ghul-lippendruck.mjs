import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'

export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1&stelle=druck',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/').href)
 for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(60)
 const marks=readFileSync('docs/ghul-ctc.json','utf8')
 assert.ok(await ev("artMode==='druck'&&media.currentTime>0&&!$('#legacyTeeth').checked"))
 const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+test.toString()+')('+marks+')',awaitPromise:true,returnByValue:true})
 assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
 const {sheet,...report}=result.value
 writeFileSync('ergebnis/vergleich/ghul-lippendruck.png',Buffer.from(sheet.split(',')[1],'base64'))
 writeFileSync('docs/ghul-lippendruck.json',JSON.stringify(report,null,1)+'\n')
 assert.ok(report.files===30&&report.mbp===167&&report.fv===126&&report.matched===113)
 for(const m of [report.D,report.E,report.F]){
  assert.ok(m.closed===report.mbp&&m.touch===report.fv&&m.hits>m.shifted,JSON.stringify(m))
 }
 assert.ok(report.F.p95<report.D.p95&&report.F.peak<report.D.peak&&report.F.accel95<report.D.accel95)
 assert.ok(report.F.vowelMean>report.D.vowelMean*.75&&report.F.hits>=report.D.hits)
 assert.ok(report.F.meshPeak<report.D.meshPeak)
 assert.ok(report.repeat&&report.clock&&!report.error&&report.pressure.P>report.pressure.B&&report.pressure.B>report.pressure.M)
 return report
}

async function test(marks){
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 const sheet=document.createElement('canvas'),pen=sheet.getContext('2d')
 sheet.width=1330;sheet.height=570
 pen.fillStyle='#141716';pen.fillRect(0,0,sheet.width,sheet.height)
 pen.font='bold 18px Segoe UI'
 const out={files:0,mbp:0,fv:0,matched:0,clock:true,repeat:true,pressure:{}}
 const times=[.892,.922,.952,.992,1.022,1.052]
 const round=x=>+x.toFixed(3)
 const pct=(a,r)=>a.sort((x,y)=>x-y)[Math.floor((a.length-1)*r)]
 // 25 Hz wie die Referenzvideos. Kein identischer Text, Vergleich nur
 // der Verteilungen. Zwischen Aufnahmen keine Differenz bilden.
 function motion(clips){
  const first=[],second=[]
  for(const a of clips){
   for(let i=1;i<a.length;i++){
    first.push(Math.abs(a[i]-a[i-1]))
    if(i>1)second.push(Math.abs(a[i]-2*a[i-1]+a[i-2]))
   }
  }
  return {steps:first.length,p95:round(pct(first,.95)),accel95:round(pct(second,.95))}
 }
 out.teachers=schaedel.teachers().map(c=>({id:c.key,...motion([c.rows.map(r=>clamp(r.gap,0,24))])}))
 const pose=(s,t)=>{
  const p=speechPose(s,t)
  if(learner.enabled(active)){
   articulation.apply(learner.model,s,p,t)
   articulation.soften(learner.model,s,p,t)
  }
  driveLips(s,t,p,t+s.start)
  return p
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
 for(const [j,key] of ['D','E','F'].entries()){
  const m=out[key]={touch:0,hits:0,shifted:0,closed:0,misses:[],papa:[]}
  const steps=[],changes=[],vowels=[],clips=[]
  const clock=media.currentTime,player=media
  $(['#contact','#elastic','#pressure'][j]).click()
  out.clock&&=media===player&&media.currentTime===clock
  for(const [id,ref] of Object.entries(marks)){
   const [,name,style='original']=id.split('-')
   $('#example').value=name
   $('#voiceStyle').value=style
   await $('#example').onchange()
   if(active.style!==style||!$('#archiveHint').textContent.startsWith('Projekt'))throw Error(id)
   stopIdle()
   if(!j)out.files++
   for(const [letter,,at] of ref.contacts){
    const t=at-(letter==='m'?.022:.052)
    if(t<0||t+.18>=media.duration)continue
    if(!j)out.matched++
    if(frame(t).gap<1)m.hits++
    if(frame(t+.18).gap<1)m.shifted++
   }
   for(const section of active.sections){
    const {phones}=articulation.track(section.marks)
    for(const ph of phones){
     const dt=Math.max(0,ph.at),t=section.start+dt
     if('MBP'.includes(ph.code)){
      if(!j)out.mbp++
      if(frame(t).gap<.01)m.closed++
      else m.misses.push([id,t,ph.ipa,'offen'])
      if(j===2&&id==='ghul-kontakt-klar'&&out.pressure[ph.code]==null)
       out.pressure[ph.code]=round(pose(section,dt).pressure)
     }
     if('AEIOU'.includes(ph.code))vowels.push(pose(section,dt).gap)
     if(ph.ipa==='f'||ph.ipa==='v'){
      if(!j)out.fv++
      const {gap,lower}=frame(t)
      if(gap>1&&Math.abs(lower+1.2)<1.5)m.touch++
      else m.misses.push([id,round(t),ph.ipa,round(gap),round(lower)])
     }
    }
   }
   // Auch die Pegelkorrektur und den Sprung zum Folgeabschnitt erfassen.
   const samples=[]
   clips.push(samples)
   let last,delta
   for(let i=0;i<media.duration*100;i++){
    const t=i/100,s=active.sections.findLast(x=>x.start<=t)
    const {gap}=pose(s,t-s.start)
    if(!Number.isFinite(gap))throw Error(id)
    if(i%4===0)samples.push(gap)
    if(i>0)steps.push(Math.abs(gap-last))
    if(i>1)changes.push(Math.abs(gap-last-delta))
    delta=gap-last
    last=gap
   }
   if(id==='ghul-kontakt-klar'){
    // Direkte Messung der Naht im WebGL-Puffer bei „Mama, Papa“.
    const gaps=Array.from({length:121},(_,i)=>frame(i/100).gap)
    m.meshPeak=round(Math.max(...gaps.slice(1).map((x,i)=>Math.abs(x-gaps[i]))))
    const y=49+j*171
    pen.fillStyle='#c0f582';pen.fillText(['D · Kontakt','E · Gewebe','F · Druck'][j],14,y+64)
    for(const [i,t] of times.entries()){
     const x=150+i*195
     const {gap}=frame(t)
     m.papa.push(round(gap))
     pen.fillStyle='#f0f3f0'
     pen.fillText(Math.round(t*1000)+' ms',x,y-12)
     pen.drawImage(canvas,466,526,192,104,x,y,192,104)
    }
    out.repeat&&=round(frame(times[1]).gap)===m.papa[1]
    if(j===2){
     pen.fillStyle='#f0f3f0'
     pen.fillText('„Papa“   /   zweites P   ·   Thorsten   /   Deutlich   ·   gleiche Aufnahme und Kamera',14,546)
    }
   }
  }
  m.hz25=motion(clips)
  m.samples=steps.length
  m.p95=round(pct(steps,.95))
  m.peak=round(steps.at(-1))
  m.accel95=round(pct(changes,.95))
  m.vowelMean=round(vowels.reduce((a,b)=>a+b)/vowels.length)
 }
 return {...out,error:gl.getError(),sheet:sheet.toDataURL()}
}