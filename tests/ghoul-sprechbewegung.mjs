import assert from 'node:assert/strict'

// Lokale CTC-Antworten nachbilden. Die GPU-Gegenprobe ist qwen-abgleich.mjs.
export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 const open=async()=>{
  await goto(new URL('web/ghoul.html?studio=1',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/').href)
  for(let i=0;i<200&&await ev('play.disabled||!!busy');i++)await sleep(60)
  assert.ok(await ev('!play.disabled&&!busy'))
 }
 await open()
 const transfer=await ev('('+validate.toString()+')()')
 for(const {stats:[base,pairs,soft]} of transfer){
  assert.ok(soft.gap<base.gap&&soft.width<base.width&&soft.contact===base.contact)
  assert.ok(soft.speed<pairs.speed&&soft.widthSpeed<pairs.widthSpeed&&soft.peak>12)
 }
 const run=await cdp('Runtime.evaluate',{expression:'('+exercise.toString()+')()',userGesture:true,awaitPromise:true,returnByValue:true})
 assert.ok(!run.exceptionDetails,run.exceptionDetails?.exception?.description)
 const result=run.result.value
 assert.ok(result.retry&&result.ready&&result.normalized&&result.mapping&&result.draft,JSON.stringify(result))
 assert.ok(result.clips===3&&result.same&&result.cnt>0&&result.fail===0,JSON.stringify(result))
 for(const avatar of result.avatars)assert.ok(avatar.learned&&avatar.changed&&avatar.repeated,JSON.stringify(result))
 await open()
 assert.ok(await ev('!learner.model.clips.length'))
 const off=await ev(`(()=>{activate(liveTrack('Ein anderer Text.',{name:'Probe'}));return !learner.enabled(active)&&!learner.model.clips.length})()`)
 assert.ok(off)
 return {result,transfer}
}

async function exercise(){
 const text='Mia bringt 31,5% mehr Öl und 007 Bilder.'
 const spoken='Mia bringt einunddreißig Komma fünf Prozent mehr Öl und null null sieben Bilder.'
 const original=window.fetch
 const requests=[]
 const pcm=btoa(String.fromCharCode(0,20).repeat(16000))
 const marks=[...spoken.toLowerCase().replaceAll('ß','ss').match(/[a-zäöü]+/g).join('|')].map((c,i)=>[.12+i*.07,c])
 const message=[...Array(6).fill({pcm,rate:16000}),{done:true}].map(m=>JSON.stringify(m)+'\n').join('')
 const start=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(...args){
  if(this.context instanceof AudioContext)this.disconnect()
  start.apply(this,args)
 }
 window.fetch=async (url,options)=>{
  if(url!=='/qwen'&&url!=='/align')return original(url,options)
  requests.push([url,JSON.parse(options.body).text])
  if(url==='/qwen')return new Response(message)
  return requests.length===2?new Response(null,{status:422}):Response.json({marks,cues:[[6,'X']]})
 }
 try{
  await speakQwen(text,'qwen:ryan',true)
  media.pause()
  jump(2)
  // Der Stream startet mit geschätzten Zeiten. Erst der manuelle
  // Abgleich erhält die simulierte 422, der zweite Versuch die Marken.
  const estimated=requests.length===1&&!active.aligned&&!$('#align').hidden
  await $('#align').onclick()
  const retry=estimated&&statusNode.classList.contains('error')&&!active.aligned&&
   !$('#align').hidden&&!$('#align').disabled&&learner.enabled(active)
  const model=JSON.stringify(learner.model)
  words.value='Anderer Entwurf'
  await $('#align').onclick()
  const draft=words.value==='Anderer Entwurf'&&media.currentTime===2
  const ready=!!active.aligned&&$('#align').hidden&&$('#softTissue').checked
  const normalized=requests.length===3&&requests.every(([,s])=>s===spoken)
  const wordsInScore=[...document.querySelectorAll('#transcript button')]
  const mapping=$('#transcript').textContent===text&&wordsInScore.at(-1).textContent==='Bilder'&&
   +wordsInScore.at(-1).dataset.time===marks.at(-6)[0]&&wordsInScore.some(b=>b.title.includes('einunddreißig'))
  const stops=lautRig.phonemes(marks).filter(x=>'MBP'.includes(x.code))
  let fail=0
  for(const {at} of stops){
   for(const t of [at,Math.max(0,Math.round(at*25)/25)]){
    const p=speechPose(active,t)
    articulation.apply(learner.model,active,p,t)
    articulation.soften(learner.model,active,p,t)
    if(p.gap>1e-6)fail++
   }
  }
  const avatars=[false,true].map(nora=>{
   selectAvatar(nora)
   const canvas=$('#face'),ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
   const read=t=>{
    jump(t)
    ctx.drawImage(canvas,...(nora?[142,284]:[448,494]),220,140,0,0,220,140)
    return new Uint32Array(ctx.getImageData(0,0,220,140).data.buffer)
   }
   const first=read(.6)
   $('#softTissue').click()
   const direct=read(.6)
   $('#softTissue').click()
   read(3)
   const last=read(.6)
   return {learned:learner.enabled(active),changed:first.some((v,i)=>v!==direct[i]),repeated:first.every((v,i)=>v===last[i])}
  })
  const same=JSON.stringify(learner.model)===model&&!model.includes(text)
  const clips=learner.model.clips.length
  $('#forgetArt').click()
  return {retry,ready,normalized,mapping,draft,cnt:stops.length,fail,avatars,same,clips}
 }finally{
  window.fetch=original
  AudioBufferSourceNode.prototype.start=start
 }
}

function validate(){
 const clips=schaedel.teachers()
 return clips.map(test=>{
  const model=articulation.empty()
  for(const clip of clips)if(test!==clip)articulation.learn(model,clip)
  const {marks,rows}=test,take={marks,cues:[[rows.length/25,'X']]}
  const stats=['base','pairs','soft'].map(()=>({gap:0,width:0,round:0,angle:0,speed:0,widthSpeed:0,opening:0,peak:0,contact:0}))
  let last=[]
  rows.forEach((row,i)=>{
   const t=i/25,base=speechPose(take,t),p={...base}
   articulation.apply(model,take,p,t)
   const soft={...p}
   articulation.soften(model,take,soft,t)
   const all=[base,p,soft]
   all.forEach((v,j)=>{
    const u=stats[j]
    u.gap+=Math.abs(v.gap-clamp(row.gap,0,24))/rows.length
    u.width+=Math.abs(clamp(v.width,-15,12)-clamp(row.width,-15,12))/rows.length
    u.round+=Math.abs(v.round-row.round)/rows.length
    u.angle+=Math.abs((v.angle??v.gap*.009)-row.angle)*180/Math.PI/rows.length
    if(i){
     u.speed=Math.max(u.speed,Math.abs(last[j].gap-v.gap))
     u.widthSpeed=Math.max(u.widthSpeed,Math.abs(last[j].width-v.width))
    }
    u.opening+=v.gap/rows.length
    u.peak=Math.max(u.peak,v.gap)
    if(base.gap===0&&v.gap===0)u.contact++
   })
   last=all
  })
  return {speaker:test.key,frames:rows.length,stats:stats.map(s=>Object.fromEntries(Object.entries(s).map(([k,v])=>[k,+v.toFixed(4)])))}
 })
}
