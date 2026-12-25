import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/').href)
 for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(60)
 const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+test.toString()+')()',awaitPromise:true,returnByValue:true})
 assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
 const {sheet,...report}=result.value
 writeFileSync('ergebnis/vergleich/ghul-zahnreihen.png',Buffer.from(sheet.split(',')[1],'base64'))
 writeFileSync('docs/ghul-zahnreihen.json',JSON.stringify(report,null,1)+'\n')
 assert.ok(report.projections===54&&report.maxDiff===0)
 assert.ok(report.distortion<1e-8&&report.shift>10&&report.error===0)
 assert.ok(report.closed&&report.edges[1].every(x=>x===report.edges[1][0])&&report.edges[1][0]>0,JSON.stringify(report))
 assert.ok(report.lower.every(({anchor,edge})=>edge!=null&&Math.abs(edge-anchor)<2.5))
 assert.ok(new Set(report.edges[0]).size>1)
 return report
}

async function test(){
 stopIdle()
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 const sheet=document.createElement('canvas'),pen=sheet.getContext('2d',{willReadFrequently:true})
 sheet.width=1170;sheet.height=736
 pen.fillStyle='#141716';pen.fillRect(0,0,sheet.width,sheet.height)
 pen.font='bold 17px Segoe UI'
 const out={edges:[[],[]],lower:[],distortion:0,shift:0,closed:false}
 $('#contour').click()
 const original=$('#legacyTeeth')
 const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
 const base={angle:.065,width:0,round:0,tilt:0,corner:0,chin:1,cheek:1,brow:0,roll:0,yaw:0,pitch:0,purse:true,jawSample:0}
 for(let i=0;i<=40;i++){
  const rig=skullRig({...base,shape:{curve:100},jawAngle:i*.005,jawSide:Math.sin(i)*4},561,691,392,448,739,458)
  for(const [a,b,c] of rig.dentalPlanes)
   out.distortion=Math.max(out.distortion,Math.abs(dist(a,b)-16),Math.abs(dist(a,c)-16),Math.abs(dist(b,c)-Math.sqrt(512)))
  out.distortion=Math.max(out.distortion,dist(rig.teeth[0],[561,576,183]),
   Math.abs(dist(rig.teeth[1],rig.jaw[2])-Math.hypot(83,8)))
  out.shift=Math.max(out.shift,rig.toothDrop)
 }
 const show=(i,j,title,label)=>{
  const x=156+i*251,y=40+j*171
  pen.fillStyle='#eff4ef';pen.fillText(title,x,y-10)
  pen.fillStyle='#c0f582';pen.fillText(label,12,y+74)
  pen.drawImage(canvas,466,526,192,104,x,y,246,133)
 }
 for(let j=0;j<2;j++){
  original.checked=!j
  for(const [i,gap] of [13,16,20,24].entries()){
   preview={...base,gap,width:[0,8,-8,3][i]}
   paint(0)
   show(i,j,'Spalt '+gap,j?'Starr':'Bisher')
   // Unterkante des rechten Schneidezahns im ruhenden Kopf.
   const pixels=new Uint8Array(4*32)
   gl.readPixels(569,canvas.height-590,1,32,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   let edge=0
   for(let y=0;y<32;y++)if(pixels[4*y+1]>80){edge=589-y;break}
   out.edges[j].push(edge)
  }
  preview={...base,gap:0}
  paint(0)
  const hash=canvas.toDataURL()
  original.checked=!original.checked
  paint(0)
  out.closed=hash===canvas.toDataURL()
 }
 original.checked=false
 for(const angle of [0,.03,.06]){
  preview={...base,gap:24,angle}
  paint(0)
  const pixels=new Uint8Array(4*28)
  gl.readPixels(564,canvas.height-605,1,28,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  const i=Array.from({length:28},(_,i)=>pixels[(27-i)*4+1]).findIndex(g=>g>58)
  out.lower.push({anchor:render.bones.teeth[1][1],edge:i<0?null:i+577})
 }
 preview=null
 $('#example').value='umlaut'
 await $('#example').onchange()
 stopIdle()
 const phones=articulation.track(active.sections[0].marks).phones
 for(const [i,code] of ['F','U','E','P'].entries()){
  const ph=phones.find(p=>p.code===code)
  for(let j=0;j<2;j++){
   original.checked=!j
   paint(Math.max(0,ph.at))
   show(i,j+2,'/'+ph.ipa+'/   '+Math.round(ph.at*1000)+' ms',j?'Starr':'Bisher')
  }
 }
 // Auch mit Kopfneigung und Reliefkamera dürfen Lippenparameter
 // die beiden Projektionen im laufenden Shader nicht verändern.
 const program=gl.getParameter(gl.CURRENT_PROGRAM)
 const read=name=>Array.from(gl.getUniform(program,gl.getUniformLocation(program,name)))
 out.projections=out.maxDiff=0
 for(const depth of [false,true])for(const yaw of [-25,0,25])for(const angle of [0,.16,.29]){
  Object.assign(view,{depth,yaw,pitch:8})
  let first
  for(const [width,gap,round] of [[-12,9,.9],[0,20,0],[12,24,.4]]){
   preview={...base,angle,gap,width,round,tilt:1,corner:1,roll:.04,yaw:.07,pitch:.06}
   paint(0)
   const mat=[...read('upperRow'),...read('lowerRow')]
   if(!mat.every(Number.isFinite)||!mat[0]||!mat[9])throw Error('Projektion')
   first??=mat
   out.maxDiff=Math.max(out.maxDiff,...mat.map((v,i)=>Math.abs(v-first[i])))
   out.projections++
  }
 }
 return {...out,error:gl.getError(),sheet:sheet.toDataURL()}
}
