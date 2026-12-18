import assert from 'node:assert/strict'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'

export default async ({cdp,goto,sleep,eval:ev,click})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 async function wait(expr){
  for(let i=0;i<600;i++){
   if(await ev('!!('+expr+')'))return
   await sleep(100)
  }
  throw Error(expr+' · '+await ev('statusNode.textContent'))
 }
 async function open(){
  await goto(base+'web/ghoul.html?studio=1')
  await wait('!busy&&!play.disabled')
 }
 await open()
 await ev("$('#learning').open=true")
 assert.equal(await ev('schaedel.teachers().length'),3)
 const transfer=await ev('('+measureTransfer.toString()+')()')
 for(const r of transfer){
  assert.ok(r.hits>0&&r.contacts===r.seals)
  assert.ok(r.mae[2]<r.mae[0]&&r.mae[2]<r.mae[11])
 }
 await click('#learnExamples')
 const draft=await ev(`(()=>{
  const before=JSON.stringify(learner.model)
  words.value='Ba Bi Bu Papa Mama Bäcker Blumen Brot Musik Mund Lippe'
  words.dispatchEvent(new Event('input'))
  return {coverage:$('#pairCoverage').textContent,unchanged:JSON.stringify(learner.model)===before}
 })()`)
 assert.ok(draft.unchanged&&draft.coverage.includes('Textentwurf'))
 const result=await ev('('+compare.toString()+')()')
 assert.ok(result.active&&result.jaw>0&&result.head>0&&result.same&&result.count===3,JSON.stringify(result))
 await open()
 assert.ok(await ev('learner.enabled(active)&&learner.model.clips.length===3&&$("#learnExamples").disabled'))
 // Das Video dient nur dem Test des Importwegs. Es geht nicht in die
 // Messung an den getrennten Wikitongues-Sprechern ein.
 await ev(`(async()=>{
  const video=await (await fetch('/lehrer/morgen.mp4')).blob()
  const list=new DataTransfer()
  list.items.add(new File([video],'probe.mp4',{type:'video/mp4'}))
  $('#file').files=list.files
  $('#file').dispatchEvent(new Event('change'))
 })()`)
 await wait('!busy')
 assert.ok(await ev('!!active.file&&$("#learnVideo").disabled'))
 await ev('words.value=paarTest[0].text;$("#align").click()')
 await wait('!busy')
 assert.ok(await ev('active.marked&&!$("#learnVideo").disabled'),await ev('statusNode.textContent'))
 const video=await ev(`(async()=>{
  await $('#learnVideo').onclick()
  await $('#learnVideo').onclick()
  return {clips:learner.model.clips.length,found:active.found,disabled:$('#learnVideo').disabled,
   recorded:JSON.stringify(learner.model).includes(active.text),applied:!!learner.enabled(active)}
 })()`)
 assert.ok(video.clips===4&&video.disabled&&!video.applied&&!video.recorded)
 await ev("$('#forgetArt').click()")
 await open()
 assert.ok(await ev('!learner.enabled(active)&&!learner.model.clips.length'))
 return {transfer,result,video,draft}
}

function compare(){
 stopIdle()
 const get=()=>{
  paint(.16)
  return JSON.stringify(render.bones.jaw)
 }
 const jaw=get(),head=JSON.stringify(render.bones.neck)
 $('#useRhythm').click()
 const motion=JSON.stringify(render.bones.neck)
 $('#useRhythm').click()
 $('#useArt').click()
 const old=get()
 $('#useArt').click()
 paint(2)
 return {active:learner.enabled(active),jaw:+(jaw!==old),head:+(head!==motion),
  same:jaw===get(),count:learner.model.clips.length}
}

function measureTransfer(){
 const clips=schaedel.teachers()
 return clips.map(test=>{
  const model=articulation.empty()
  for(const clip of clips)if(test!==clip)articulation.learn(model,clip)
  const {marks,rows}=test,take={marks,cues:[[rows.length/25,'X']]}
  const totals=[0,0,0,0,0,0,0,0,0,0,0,0]
  // Kontrollmodell mit denselben Übergangszeiten und nur einem Mittelwert.
  const units=Object.values(model.single)
  const mean=units.reduce((s,u)=>s+u.n*u.w[0],0)/units.reduce((s,u)=>s+u.n,0)
  const flat=structuredClone(model)
  for(const u of Object.values(flat.single))u.w[0]=mean
  let seals=0,contacts=0,hits=0
  rows.forEach((row,i)=>{
   const t=i/25,goal=lautRig.target(take,t)
   const base=speechPose(take,t)
   const one={...base},pair={...base}
   articulation.apply(model,take,one,t,false,false)
   const hit=articulation.apply(model,take,pair,t,true)
   const constant={...base}
   articulation.apply(flat,take,constant,t,false,false)
   totals[11]+=Math.abs(constant.gap-clamp(row.gap,0,24))
   if(hit?.n)hits++
   if(goal[0]===0){
    contacts++
    if(pair.gap===0)seals++
   }
   for(const [j,p] of [base,one,pair].entries()){
    totals[j]+=Math.abs(p.gap-clamp(row.gap,0,24))
    totals[j+3]+=Math.abs(clamp(p.width,-15,12)-clamp(row.width,-15,12))
    totals[j+6]+=Math.abs((p.angle??p.gap*.009)-row.angle)*180/Math.PI
   }
   for(const k of ['pitch','yaw','roll']){
    const trend=([rows[Math.max(0,i-8)],rows[Math.min(rows.length-1,i+8)]]).reduce((s,r)=>s+r[k]/2,0)
    totals[9]+=Math.abs(row[k]-trend)*60/Math.PI
    totals[10]+=Math.abs(row[k]-trend-pair[k])*60/Math.PI
   }
  })
  return {test:test.key,n:rows.length,hits,seals,contacts,mae:totals.map(x=>+(x/rows.length).toFixed(4))}
 })
}
