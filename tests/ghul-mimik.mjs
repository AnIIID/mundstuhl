import {test as checkFace} from './ghul-ausdruck.mjs'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/'
 async function load(stelle){
  await goto(new URL('web/ghoul.html?live=1&sprechprobe=1&stelle='+stelle,base).href)
  for(let i=0;i<200&&!await ev('!!active?.sections?.length&&media.currentTime>0');i++)await sleep(60)
 }
 async function run(fn,arg=''){
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+fn.toString()+')('+arg+')',userGesture:true,awaitPromise:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  return result.value
 }
 await load('mimik')
 const {sheet,...report}=await run(compare)
 writeFileSync('ergebnis/vergleich/ghul-mimik.png',Buffer.from(sheet.split(',')[1],'base64'))
 if(process.env.MUNDSTUHL_MIMIK_VIDEO==='1')report.frames=await movie(run)
 await load('blick')
 const {contacts,lids,repeat,clock,error}=await run(checkFace,readFileSync('docs/ghul-ctc.json','utf8'))
 Object.assign(report,{contacts,lids,repeat,clock,error})
 writeFileSync('docs/ghul-mimik.json',JSON.stringify(report,null,1)+'\n')
 assert.ok(repeat&&clock&&!error&&report.seek&&report.switch)
 assert.ok(lids.every(l=>l.closed===0&&l.almost===0&&l.open===l.reopened))
 assert.ok(contacts.files===30&&contacts.closed===167&&contacts.touch===126&&contacts.hits>=86&&contacts.matched===113)
 assert.ok(report.lagMs>=20&&report.lagMs<=80&&report.motion.eye<.01&&report.motion.lip<.01)
 assert.ok(report.motion.low>1&&report.motion.high>.5&&report.motion.nose>.2&&report.motion.chin>.5)
 assert.ok(report.rest<.05&&report.maxSpeed<10&&report.maxTilt<2.6&&report.slowBlink)
 assert.deepEqual(report.cues.map(c=>c.mode),['doubt','mock','curious','tired','threat','threat'])
 assert.ok(Object.values(report.forced).every(row=>row.missed===0&&row.closed>0&&row.touch>0))
 return report
}

export async function compare(maximum=false){
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 const sheet=document.createElement('canvas'),pen=sheet.getContext('2d')
 sheet.width=1170;sheet.height=10+471*Math.ceil((1+Object.keys(actingProfiles).length)/3)
 pen.fillStyle='#141716';pen.fillRect(0,0,sheet.width,sheet.height)
 pen.font='600 18px Segoe UI';pen.fillStyle='#c0f582'
 const report={},round=x=>+x.toFixed(3),stamp=media.currentTime,player=media
 const select=id=>{mood.value=id;mood.onchange()}
 if(!actingLabel.value.includes('Wirklich'))throw Error('Akzent fehlt')
 $('#accentFrame').click()
 if(!actingLabel.value.includes('Interessiert'))throw Error('Zweiter Akzent fehlt')
 $('#accentFrame').click()
 for(const [i,id] of ['off',...Object.keys(actingProfiles)].entries()){
  select(id)
  const x=12+i%3*386,y=12+Math.floor(i/3)*471
  pen.fillText((actingProfiles[id]?.name||'Ohne Stimmung')+'    /    '+Math.round(stamp*1000)+' ms',x,y+21)
  pen.drawImage(canvas,377,281,370,423,x,y+34,370,423)
 }
 report.switch=media===player&&media.currentTime===stamp
 const stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
 const data=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4)
 function mesh(t){
  paint(t)
  gl.getBufferSubData(gl.ARRAY_BUFFER,0,data)
  return data.slice()
 }
 const still=mesh(stamp)
 mesh(.21)
 report.seek=mesh(stamp).every((x,i)=>x===still[i])
 select('off')
 $('#example').value='kontakt'
 await $('#example').onchange()
 stopIdle()
 const probes={eye:[475,396],low:[454,548],high:[452,482],nose:[526,499],chin:[562,650],lip:[562,574]}
 const indices={}
 for(const [key,[x,y]] of Object.entries(probes)){
  let best=Infinity
  for(let i=0;i<data.length;i+=stride){
   const d=Math.hypot(data[i+2]*canvas.width-x,data[i+3]*canvas.height-y)
   if(d<best){indices[key]=i;best=d}
  }
 }
 const motion=report.motion=Object.fromEntries(Object.keys(indices).map(k=>[k,0]))
 const rows=[]
 for(let i=0;i<110;i++){
  const t=i*.01
  ripple.value=0
  const base=mesh(t)
  ripple.value=100
  const wave=mesh(t),row={}
  for(const [key,n] of Object.entries(indices)){
   const dx=canvas.width*(wave[n]-base[n]),dy=canvas.height*(wave[n+1]-base[n+1])
   motion[key]=Math.max(motion[key],round(Math.hypot(dx,dy)))
   row[key]=dy
  }
  rows.push(row)
 }
 const lag=Array.from({length:21},(_,i)=>i-10)
 const correlation=d=>rows.slice(10,-10).reduce((s,r,i)=>s+r.low*rows[i+10+d].high,0)
 report.lagMs=lag.sort((a,b)=>correlation(b)-correlation(a))[0]*10
 report.rest=round(Math.max(...rows.slice(59,66).map(r=>Math.abs(r.low))))
 // Alle Regievarianten am identischen Ton und maximalem Nachlauf.
 report.forced={}
 if(maximum)drama.value=160
 ripple.value=160
 for(const id of ['kontakt','umlaut']){
  $('#example').value=id
  await $('#example').onchange()
  stopIdle()
  for(const mode of Object.keys(actingProfiles)){
   select(mode)
   const row=report.forced[mode]??={closed:0,touch:0,missed:0}
   for(const s of active.sections)for(const ph of articulation.track(s.marks).phones){
    const seal='MBP'.includes(ph.code)
    if(!seal&&!['f','v'].includes(ph.ipa))continue
    const frame=mesh(s.start+Math.max(0,ph.at))
    const program=gl.getParameter(gl.CURRENT_PROGRAM)
    const m=gl.getUniform(program,gl.getUniformLocation(program,'upperRow'))
    const top=new Map()
    let gap=0,lower=NaN
    for(let i=0;i<frame.length;i+=stride){
     const u=frame[i+4],v=frame[i+5]
     if(v<0||Math.abs(u)>1)continue
     const x=frame[i]*canvas.width,y=frame[i+1]*canvas.height
     if(!v)top.set(u,[x,y])
     else{
      const [a,b]=top.get(u)
      gap=Math.max(gap,Math.hypot(x-a,y-b))
      if(u===0)lower=x*m[1]+y*m[4]+m[7]
     }
    }
    if(seal?gap<.01:gap>1&&Math.abs(lower+1.2)<1.5)row[seal?'closed':'touch']++
    else row.missed++
   }
  }
 }
 ripple.value=100
 if(maximum)drama.value=100
 select('auto')
 $('#sceneText').click()
 const text=words.value
 const start=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(...args){
  if(this.context instanceof AudioContext)this.disconnect()
  return start.apply(this,args)
 }
 // Keine Testaufnahme im Archiv des Browserprofils ablegen.
 saveTrial=async()=>{}
 await speakQwen(text,'piper',true,null,text,'klar')
 media.pause()
 stopIdle()
 if(!media.completed||active.text!==text)throw Error(statusNode.textContent)
 report.text=text
 report.cues=actingCues(active).map(({mode,word,peak})=>({mode,word,peak:round(peak)}))
 const eyes=eyeProfiles[0],angles=180/Math.PI
 let last,maxSpeed=0,maxTilt=0
 for(let i=0;i<media.duration*100;i++){
  const t=i*.01,face=quietFace(t,t,eyes,text)
  act(face,t,t,active,'auto',eyes)
  maxTilt=Math.max(maxTilt,Math.abs(face.roll)*angles)
  if(last)maxSpeed=Math.max(maxSpeed,Math.hypot(face.yaw-last.yaw,face.pitch-last.pitch,face.roll-last.roll)*100*angles)
  last=face
 }
 report.maxSpeed=round(maxSpeed);report.maxTilt=round(maxTilt)
 const at=report.cues.find(c=>c.mode==='tired').peak+.05
 paint(at)
 const program=gl.getParameter(gl.CURRENT_PROGRAM)
 report.slowBlink=Array.from(gl.getUniform(program,gl.getUniformLocation(program,'lids'))).slice(0,2).every(v=>v===1)
 return {...report,sheet:sheet.toDataURL()}
}

// Optionaler A/B-Export. Beide Bilder entstehen aus demselben Tonpuffer.
export async function movie(run,render=renderPair,name='ghul-mimik-szene',tail=0){
 const {samples,frames}=await run(async()=>{
  const pcm=Int16Array.from(await media.samples16k(),x=>Math.round(clamp(x,-1,1)*32767))
  const bytes=new Uint8Array(pcm.buffer)
  let raw=''
  for(let i=0;i<bytes.length;i+=16000)raw+=String.fromCharCode(...bytes.subarray(i,i+16000))
  return {samples:btoa(raw),frames:Math.ceil(media.duration*25)}
 })
 const count=frames+tail*25
 const audio='_tools/ghul-mimik-'+process.pid+'.pcm'
 writeFileSync(audio,Buffer.concat([Buffer.from(samples,'base64'),Buffer.alloc(tail*32000)]),{flag:'wx'})
 try{
  const enc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','s16le','-ar','16000','-ac','1','-i',audio,
   '-f','image2pipe','-framerate','25','-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-crf','15','-pix_fmt','yuv420p',
   '-c:a','aac','-b:a','96k','-movflags','+faststart','ergebnis/vergleich/'+name+'.mp4'],
   {windowsHide:true,stdio:['pipe','ignore','inherit']})
  const done=once(enc,'close')
  try{
   for(let i=0;i<count;i+=4){
    const batch=await run(render,i+','+Math.min(i+4,count))
    for(const frame of batch)if(!enc.stdin.write(Buffer.from(frame.split(',')[1],'base64')))await once(enc.stdin,'drain')
   }
  }finally{enc.stdin.end()}
  if((await done)[0]!==0)throw Error('Fehler beim Videoexport')
 }finally{unlinkSync(audio)}
 return count
}
function renderPair(first,end){
 const c=document.createElement('canvas'),pen=c.getContext('2d')
 c.width=1200;c.height=720
 pen.fillStyle='#141716';pen.fillRect(0,0,c.width,c.height)
 pen.font='600 22px Segoe UI'
 const out=[]
 for(let i=first;i<end;i++){
  for(const j of [0,1]){
   mood.value=j?'auto':'off'
   ripple.value=j?100:0
   paint(i/25)
   const x=600*j
   pen.drawImage($('#face'),262,105,600,660,x,0,600,660)
   pen.fillStyle='#141716';pen.fillRect(x,660,600,60)
   pen.fillStyle=j?'#c0f582':'#e3e7e5'
   pen.fillText(j?'Mit Nachlauf   /   '+actingLabel.value:'Schiefer Biss   /   ohne Nachlauf und Stimmung',x+23,699)
  }
  out.push(c.toDataURL('image/jpeg',.965))
 }
 return out
}
