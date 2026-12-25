import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'

export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/').href)
 for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(60)
 const marks=readFileSync('docs/ghul-ctc.json','utf8')
 await ev("$('#contact').click()")
 assert.ok(await ev("artMode==='kontakt'&&!$('#legacyTeeth').checked"))
 const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+test.toString()+')('+marks+')',awaitPromise:true,returnByValue:true})
 assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
 const {sheet,...report}=result.value
 writeFileSync('ergebnis/vergleich/ghul-kontakt.png',Buffer.from(sheet.split(',')[1],'base64'))
 writeFileSync('docs/ghul-kontakt.json',JSON.stringify(report,null,1)+'\n')
 assert.ok(report.files===30&&report.mbp===167&&report.closed===report.mbp&&report.clock)
 assert.ok(report.matched===113&&report.D.hits>report.D.shifted&&report.D.touch===report.fv&&report.D.touch>report.C.touch&&report.D.hits>=report.C.hits)
 assert.equal(report.error,0)
 return report
}

async function test(marks){
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 const sheet=document.createElement('canvas'),pen=sheet.getContext('2d')
 sheet.width=1170;sheet.height=400
 pen.fillStyle='#141716';pen.fillRect(0,0,sheet.width,sheet.height)
 pen.font='bold 17px Segoe UI'
 const out={files:0,mbp:0,closed:0,fv:0,matched:0,clock:true,teachers:[]}
 // Aus den menschlichen Videos stammen nur Buchstabenzeiten und der
 // gemessene Spalt. Pro Person mit den beiden anderen trainieren.
 const clips=schaedel.teachers()
 for(const clip of clips){
  const model=articulation.empty()
  for(const other of clips)if(other!==clip)articulation.learn(model,other)
  const {rows,marks}=clip
  const take={marks,cues:[[rows.length/25,'X']]}
  const {phones}=articulation.track(marks)
  // Nur die Übergänge um B/M/P bewerten. IPA ist hier nicht vorhanden.
  const stops=phones.filter(p=>'MBP'.includes(p.code))
  const proxy={marks:phones.map(ph=>[ph.time,ph.code==='F'?'f':ph.code.toLowerCase(),ph.code])}
  const record={key:clip.key,frames:0,C:0,D:0}
  rows.forEach((row,i)=>{
   const t=i/25
   if(!stops.some(ph=>Math.abs(t-ph.time)<=.12))return
   const base=speechPose(take,t)
   articulation.apply(model,take,base,t)
   articulation.soften(model,take,base,t)
   record.frames++
   for(const mode of ['C','D']){
    const p={...base}
    articulation.anticipate(proxy,t,p,mode==='D')
    record[mode]+=Math.abs(p.gap-clamp(row.gap,0,24))
   }
  })
  for(const mode of ['C','D'])record[mode]/=record.frames
  out.teachers.push(record)
 }
 const show=(i,j,title,t)=>{
  const x=156+i*251,y=46+j*171
  pen.fillStyle='#eff4ef';pen.fillText(title+'   '+Math.round(t*1000)+' ms',x,y-10)
  pen.fillStyle='#c0f582';pen.fillText(j?'D · Kontakt':'C · Kontur',12,y+74)
  pen.drawImage(canvas,466,526,192,104,x,y,246,133)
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
 for(const [j,key] of ['C','D'].entries()){
  const m=out[key]={touch:0,hits:0,shifted:0,misses:[],peak10ms:0,papa:[],huepfen:[]}
  $(j?'#contact':'#contour').click()
  for(const [id,ref] of Object.entries(marks)){
   const [,name,style='original']=id.split('-')
   $('#example').value=name
   $('#voiceStyle').value=style
   await $('#example').onchange()
   if(active.style!==style||!$('#archiveHint').textContent.startsWith('Projekt'))throw Error(id)
   stopIdle()
   if(j)out.files++
   for(const [letter,,at] of ref.contacts){
    const t=at-(letter==='m'?.022:.052)
    if(t<0||t+.18>=media.duration)continue
    if(j)out.matched++
    if(frame(t).gap<1)m.hits++
    if(frame(t+.18).gap<1)m.shifted++
   }
   for(const section of active.sections){
    const {phones}=articulation.track(section.marks)
    for(const ph of phones){
     const t=section.start+Math.max(0,ph.at)
     if(j&&'MBP'.includes(ph.code)){
      out.mbp++
      if(frame(t).gap<.01)out.closed++
     }
     if(ph.ipa==='f'||ph.ipa==='v'){
      if(j)out.fv++
      const {gap,lower}=frame(t)
      if(gap>1&&Math.abs(lower+1.2)<1.5)m.touch++
      else if(j)m.misses.push([id,ph.ipa,Math.round(t*1000),gap,lower])
     }
    }
    // Zeitauflösung 10 ms für die berechnete Spaltkurve.
    let last
    for(let i=0;i<100*section.duration;i++){
     const t=i/100,p=speechPose(section,t)
     if(learner.enabled(active)){
      articulation.apply(learner.model,section,p,t)
      articulation.soften(learner.model,section,p,t)
     }
     articulation.anticipate(section,t,p,!!j)
     if(i)m.peak10ms=Math.max(m.peak10ms,Math.abs(p.gap-last))
     last=p.gap
    }
   }
   if(id==='ghul-kontakt-klar'||id==='ghul-umlaut-klar'){
    const papa=id==='ghul-kontakt-klar',at=papa?.952:1.124
    for(let i=-9;i<=0;i++)(papa?m.papa:m.huepfen).push(+frame(at+i*.01).gap.toFixed(2))
   }
   if(id==='ghul-umlaut-klar'){
    const player=media
    jump(0)
    $('#probeJump button').click()
    const first=media.currentTime
    $('#probeJump button').click()
    if(!media.paused||first<=0||media.currentTime<=first)throw Error('Standbild')
    if(!j)$('#contour').click()
    for(const [i,t] of [.250,.694,1.614,1.826].entries()){
     jump(t)
     frame(t)
     show(i,j,['f · fünf','F · Füchse','w · zwölf','f · zwölf'][i],t)
    }
    $('#contact').click()
    $('#legacyTeeth').click()
    $('#legacyTeeth').click()
    $(j?'#contact':'#contour').click()
    out.clock&&=media===player&&Math.abs(media.currentTime-1.826)<.001
   }
  }
 }
 return {...out,error:gl.getError(),sheet:sheet.toDataURL()}
}
