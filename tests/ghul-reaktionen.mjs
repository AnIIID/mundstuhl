import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {movie,compare} from './ghul-mimik.mjs'

export default async ({cdp,goto,sleep,eval:ev})=>{
 const name=process.env.MUNDSTUHL_REAKTION_NAME||'ghul-kurzreaktionen'
 const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/'
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage});"+
  "const startAudio=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){if(this.context instanceof AudioContext)this.disconnect();startAudio.apply(this,args)}"})
 async function run(fn,arg=''){
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+fn.toString()+')('+arg+')',userGesture:true,awaitPromise:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  return result.value
 }
 async function load(where){
  await goto(new URL('web/ghoul.html?live=1&sprechprobe=1&stelle='+where,base).href)
  for(let i=0;i<180&&!await ev('!!active?.sections?.length');i++)await sleep(60)
 }
 await load('reaktionen')
 const voice=process.env.MUNDSTUHL_REAKTION_QWEN==='1'?'qwen:ryan':'piper'
 const {sheet,...report}=await run(reactions,JSON.stringify(voice))
 writeFileSync('ergebnis/vergleich/'+name+'.png',Buffer.from(sheet.split(',')[1],'base64'))
 assert.deepEqual(report.cues.map(c=>c.mode),report.expected)
 assert.deepEqual(report.modes,['reluctant','doubt','reluctant','joy','angry','reluctant',null,null,null,null])
 assert.ok(report.early>report.late+4&&report.late<0)
 assert.ok(report.atZero&&report.same)
 if(process.env.MUNDSTUHL_REAKTION_VIDEO==='1')report.frames=await movie(run,pair,name)
 report.single=await run(single,JSON.stringify(voice))
 assert.ok(report.single.every(s=>s.peak>0&&s.peak<s.duration&&s.mode===s.label))
 await load('mimik')
 const {forced}=await run(compare,'true')
 report.forced=forced
 writeFileSync('docs/'+name+'.json',JSON.stringify(report,null,1)+'\n')
 assert.ok(Object.values(forced).every(row=>row.missed===0&&row.closed>0&&row.touch>0))
 return report
}

async function reactions(voice){
 const text=words.value
 if(!text.startsWith('Na gut.'))throw Error('Beispieltext fehlt')
 const modes=directionScript('Na gut … Na gut? Na gut, das ist wunderbar! [wütend] Na gut! [widerwillig] Ja. [ruhig] Na gut! Das war gut. Na, guten Morgen. Ich bin nicht froh.').lines.map(r=>r.mode)
 const expected=['reluctant','doubt','mock','curious','tired','threat','joy','shock','sad','angry','fear']
 const canvas=$('#face'),sheet=document.createElement('canvas'),pen=sheet.getContext('2d')
 sheet.width=4*332;sheet.height=3*435
 pen.fillStyle='#141716';pen.fillRect(0,0,sheet.width,sheet.height)
 pen.font='600 17px Segoe UI';pen.fillStyle='#c0f582'
 const draw=(i,name,t)=>{
  const x=i%4*332,y=Math.floor(i/4)*435
  paint(t)
  pen.drawImage(canvas,399,245,326,390,x+3,y+3,326,390)
  pen.fillText(name,x+11,y+420)
 }
 jump(0)
 const player=media
 mood.value='threat';mood.onchange()
 const atZero=watchful(0,0).mouthAct?.[0]<-7&&watchful(0,0).blink>.1&&$('#detected').value==='Fest · Bedrohlich'
 draw(0,'Bedrohlich   /   0:00',0)
 const same=media===player&&media.currentTime===0
 mood.value='auto';mood.onchange()
 saveTrial=async()=>{}
 await speakQwen(text,voice,true,null,text,'klar')
 jump(0)
 if(!media.completed||active.text!==text)throw Error(statusNode.textContent)
 const cues=actingCues(active)
 const first=cues[0],earlyTime=first.at+.14
 const early=watchful(earlyTime,earlyTime).mouthAct[0],late=watchful(first.peak,first.peak).mouthAct[0]
 for(const [i,c] of cues.entries())draw(i+1,actingProfiles[c.mode]?.name+'   /   '+c.word,c.peak)
 const edited=directionScript('Na gut [fröhlich] dann machen wir das.')
 if(edited.lines[1]?.mode!=='joy'||edited.text!=='Na gut dann machen wir das.')throw Error('Regie nach Na gut')
 return {sheet:sheet.toDataURL(),voice:active.voice.name,text,modes,atZero,same,expected,cues,early,late}
}

async function single(voice){
 const rows=[]
 for(const [text,mode] of [['Na gut.','reluctant'],['Na gut?','doubt'],['Na gut, dann freue ich mich.','reluctant']]){
  words.value=text
  words.dispatchEvent(new Event('input'))
  await speakQwen(text,voice,true,null,text,'klar')
  jump(0)
  const cues=actingCues(active),{peak}=cues[0]
  $('#accentFrame').click()
  if(media.currentTime!==peak||!actingLabel.value.includes(actingProfiles[mode].name))throw Error('Akzent fehlt bei '+text)
  if(text.includes(',')&&cues[1]?.mode!=='joy')throw Error('Folgesatz fehlt')
  rows.push({text,mode,label:cues[0].mode,peak,duration:media.duration})
 }
 return rows
}

function pair(first,end){
 const c=document.createElement('canvas'),pen=c.getContext('2d')
 c.width=1080;c.height=640
 pen.fillStyle='#141716';pen.fillRect(0,0,c.width,c.height)
 pen.font='600 21px Segoe UI'
 const out=[]
 for(let i=first;i<end;i++){
  for(const j of [0,1]){
   drama.value=j*100
   paint(i/25)
   const x=540*j
   pen.drawImage($('#face'),337,178,450,480,x,0,540,576)
   pen.fillStyle='#141716';pen.fillRect(x,576,540,64)
   pen.fillStyle=j?'#c0f582':'#e3e7e5'
   pen.fillText(j?'100 %   /   '+actingLabel.value:'0 %   /   Grundmimik',x+21,616)
  }
  out.push(c.toDataURL('image/jpeg',.965))
 }
 return out
}
