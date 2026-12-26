import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {test as checkFace} from './ghul-ausdruck.mjs'
import {movie} from './ghul-mimik.mjs'

export default async ({cdp,goto,sleep,eval:ev,screenshot})=>{
 const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/'
 const db='regie-test-'+Date.now()
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage});"+
  "const openTest=indexedDB.open.bind(indexedDB);indexedDB.open=()=>openTest('"+db+"',1);"+
  "const oldStart=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){if(this.context instanceof AudioContext)this.disconnect();oldStart.apply(this,args)}"})
 async function run(fn,arg=''){
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+fn.toString()+')('+arg+')',userGesture:true,awaitPromise:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  return result.value
 }
 async function load(where){
  await goto(new URL('web/ghoul.html?live=1&sprechprobe=1&stelle='+where,base).href)
  for(let i=0;i<200&&!await ev('!!active?.sections?.length&&media.currentTime>0');i++)await sleep(60)
 }
 await load('regie')
 const {sheet,...report}=await run(compare)
 const name=process.env.MUNDSTUHL_REGIE_NAME||'ghul-regie'
 writeFileSync('ergebnis/vergleich/'+name+'.png',Buffer.from(sheet.split(',')[1],'base64'))
 assert.ok(report.repeat&&report.eyes.every(r=>r.closed===0&&r.open>0))
 report.instant=await run(()=>{
  const player=media,stamp=media.currentTime
  const choose=id=>{
   const sel=$('#directions').children[1].lastChild
   sel.value=id
   sel.onchange()
   return actingLabel.value
  }
  const override=choose('angry'),restore=choose('auto')
  return {override,restore,still:media===player&&media.currentTime===stamp}
 })
 assert.ok(report.instant.still&&report.instant.override.includes('Wütend')&&report.instant.restore.includes('Misstrauisch'))
 report.examples=await run(()=>{
  const raw='[ruhig] Wer ist da? Ich bin nicht wütend. Ich habe Angst! Na toll. Ich warne dich. Schon wieder! Warum? [unbekannt] Hallo.'
  const script=directionScript(raw)
  if(!script.text.includes('[unbekannt]'))throw Error('Unbekannte Klammer entfernt')
  return script.lines.map(row=>row.mode)
 })
 assert.deepEqual(report.examples,[null,null,'fear','mock','threat','tired','curious',null])
 const scene='Wirklich? Wow, das ist unglaublich! [wütend] Jetzt hör mir zu! Das tut mir leid. Wir haben es geschafft!'
 for(const [width,height] of [[390,844],[1344,880]]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
  await load('mimik')
  const {x,y,h,overflow,button}=await run(()=>{
   const {x,y,width}=$('#textGrip').getBoundingClientRect()
   return {x:x+width/2,y:y+8,h:words.offsetHeight,overflow:$('form').scrollWidth-$('form').clientWidth,button:$('#generate').getBoundingClientRect().bottom}
  })
  await screenshot('D:/Projekte/mundstuhl/_tools/regie-'+width+'.png')
  report[width]={h,overflow,button}
  assert.ok(overflow<=1&&button<=height,JSON.stringify(report[width]))
  const mouse=(type,y,buttons)=>cdp('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons,clickCount:1})
  await mouse('mousePressed',y,1)
  await mouse('mouseMoved',y+60,1)
  const big=await ev('words.offsetHeight')
  await mouse('mouseMoved',y-14,1)
  await mouse('mouseReleased',y-14,0)
  const small=await ev('words.offsetHeight')
  Object.assign(report[width],{big,small})
  assert.ok(big>h&&small<h,JSON.stringify(report[width]))
 }
 await ev("words.focus();words.select()")
 await cdp('Input.insertText',{text:scene})
 const input=await run(()=>{
  $('#directionBox').open=true
  refreshDirections()
  const choices=()=>Array.from($('#directions').children,l=>l.lastChild.selectedOptions[0].textContent)
  const before=choices()
  const change=choice=>{
   const sel=$('#directions select')
   sel.value=choice
   sel.onchange()
   return words.value
  }
  return {before,edited:change('sad'),undo:change('auto')}
 })
 assert.equal(input.undo,scene)
 assert.equal(input.edited,'[traurig] '+scene)
 report.detected=input.before
 assert.deepEqual(input.before,['Auto · Misstrauisch','Auto · Überrascht','Wütend','Auto · Traurig','Auto · Fröhlich'])
 report.live=await run(speak)
 report.transition=await run(()=>{
  const t=actingCues(active)[1].peak
  const face=watchful(t,t)
  const previous=t-actingCues(active)[0].peak
  const u=clamp((1.55-previous)/1.08)
  const oldWeight=u*u*(3-2*u)
  return {at:t,oldOpen:6/(1+oldWeight),open:face.accent.open,blink:face.blink}
 })
 assert.ok(report.transition.open>5.99&&report.transition.oldOpen<report.transition.open)
 assert.deepEqual(report.live.cues.map(c=>c.mode),['doubt','shock','angry','sad','joy'])
 assert.ok(report.live.silent,JSON.stringify(report.live))
 if(process.env.MUNDSTUHL_REGIE_VIDEO==='1')report.frames=await movie(run,renderPair,'ghul-emotionsregie')
 if(process.env.MUNDSTUHL_REGIE_QWEN==='1'){
  report.qwen=await run(speak,"'qwen:ryan'")
  assert.ok(report.qwen.silent&&report.qwen.name==='Qwen · Ryan')
  assert.deepEqual(report.qwen.cues.map(c=>c.mode),report.live.cues.map(c=>c.mode))
  if(process.env.MUNDSTUHL_REGIE_VIDEO==='1')report.ryanFrames=await movie(run,renderPair,'ghul-emotionsregie-ryan')
 }
 await load('blick')
 const replay=await run(async()=>{
  const ex=$('#example')
  ex.value=$('#ownTrials').lastChild.value
  await ex.onchange()
  return {text:words.value,modes:actingCues(active).map(c=>c.mode)}
 })
 assert.equal(replay.text,scene)
 assert.deepEqual(replay.modes,report.live.cues.map(c=>c.mode))
 report.replay=true
 await load('blick')
 await ev("drama.value=160;drama.oninput()")
 const {contacts,lids,repeat,clock,error}=await run(checkFace,readFileSync('docs/ghul-ctc.json','utf8'))
 assert.ok(repeat&&clock&&!error&&contacts.closed===167&&contacts.touch===126&&contacts.hits>=86)
 Object.assign(report,{contacts,lids})
 await ev("trialDatabase.then(db=>{db.close();indexedDB.deleteDatabase(db.name)})")
 writeFileSync('docs/'+name+'.json',JSON.stringify(report,null,1)+'\n')
 return report
}

async function speak(voice='piper'){
 voiceSelect.value=voice
 voiceSelect.onchange?.()
 const raw=words.value
 const old=$('#ownTrials').childElementCount
 $('form').requestSubmit()
 for(let n=0;n<600&&$('#ownTrials').childElementCount===old;n++)await new Promise(r=>setTimeout(r,100))
 if($('#ownTrials').childElementCount===old)throw Error(statusNode.textContent+' / '+$('#archiveHint').textContent)
 media.pause()
 stopIdle()
 return {name:active.voice.name,spoken:active.form.spoken,cues:actingCues(active),silent:active.originalText===raw&&!active.form.spoken.includes('wütend')&&active.sections.every(s=>!s.part.includes('wütend'))}
}

function compare(){
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 const sheet=document.createElement('canvas'),pen=sheet.getContext('2d')
 sheet.width=1440;sheet.height=Math.ceil(Object.keys(actingProfiles).length/2)*254
 pen.fillStyle='#141716';pen.fillRect(0,0,sheet.width,sheet.height)
 pen.font='600 17px Segoe UI'
 const t=media.currentTime,eyes=[]
 const read=()=>{
  paint(t)
  const data=new Uint8Array(330*75*4)
  gl.readPixels(397,canvas.height-434,330,75,gl.RGBA,gl.UNSIGNED_BYTE,data)
  return data
 }
 const diff=(a,b)=>a.reduce((n,x,i)=>n+(i%4===0&&Math.abs(x-b[i])>4),0)
 const still=read()
 for(const [i,[id,p]] of Object.entries(actingProfiles).entries()){
  mood.value=id
  for(const [j,gain] of [0,100].entries()){
   drama.value=gain
   paint(t)
   const x=(i%2)*720+j*352+10,y=Math.floor(i/2)*254+8
   pen.fillStyle=j?'#c0f582':'#e3e7e5'
   pen.fillText(p.name+'   /   '+gain+' %',x+3,y+19)
   pen.drawImage(canvas,389,247,346,208,x,y+29,346,208)
  }
  drama.value=160
  $('#trackEyes').setAttribute('aria-pressed','true')
  function changed(hold){
   lidTest=hold?'hold':null
   gazeTarget.x=-.9
   const a=read()
   gazeTarget.x=.9
   return diff(a,read())
  }
  eyes.push({id,open:changed(false),closed:changed(true)})
  $('#trackEyes').setAttribute('aria-pressed','false')
  lidTest=null
  gazeTarget.x=0
 }
 mood.value='auto'
 drama.value=100
 return {sheet:sheet.toDataURL(),eyes,repeat:!diff(still,read())}
}
function renderPair(first,end){
 const c=document.createElement('canvas'),pen=c.getContext('2d')
 c.width=1200;c.height=630
 pen.fillStyle='#141716';pen.fillRect(0,0,c.width,c.height)
 pen.font='600 22px Segoe UI'
 const out=[]
 for(let i=first;i<end;i++){
  for(const j of [0,1]){
   drama.value=j*100
   paint(i/25)
   const x=600*j
   pen.drawImage($('#face'),312,186,500,475,x,0,600,570)
   pen.fillStyle='#141716';pen.fillRect(x,570,600,60)
   pen.fillStyle=j?'#c0f582':'#e3e7e5'
   pen.fillText((j?'100 %':'0 %')+'   /   '+actingLabel.value,x+22,609)
  }
  out.push(c.toDataURL('image/jpeg',.965))
 }
 return out
}
