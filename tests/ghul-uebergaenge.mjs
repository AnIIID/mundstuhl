import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto('http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1')
 for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(60)
 const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+capture.toString()+')()',awaitPromise:true,returnByValue:true})
 assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
 const {sheet,body,...report}=result.value
 const name='ghul-uebergaenge'+(process.env.MUNDSTUHL_ALT||'')
 for(const [suffix,img] of [['',sheet],['-jacke',body]])writeFileSync('ergebnis/vergleich/'+name+suffix+'.png',Buffer.from(img.split(',')[1],'base64'))
 assert.deepEqual(report.enamel.slice(0,4),[0,0,0,0])
 assert.ok(report.enamel[4]>100&&report.enamel[5]>report.enamel[4])
 assert.ok(report.iris.at(-1)===0&&report.iris.every((x,i,a)=>!i||x<a[i-1]))
 assert.ok(report.repeat===0&&report.zone[0]===0&&report.zone.slice(1).every(n=>n>1000)&&report.angle>.001)
 writeFileSync('docs/'+name+'.json',JSON.stringify(report,null,1)+'\n')
 return report
}
function capture(){
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 const sheet=document.createElement('canvas'),pen=sheet.getContext('2d')
 sheet.width=1152;sheet.height=6*146
 const body=document.createElement('canvas')
 body.width=561;body.height=701
 jump(0)
 mood.value='threat';mood.onchange()
 paint(0)
 body.getContext('2d').drawImage(canvas,0,0,561,701)
 const draw=i=>{
  pen.drawImage(canvas,416,369,116,54,0,i*146,313,146)
  pen.drawImage(canvas,465,548,196,68,314,i*146,421,146)
  pen.drawImage(canvas,585,366,140,60,736,i*146,340,146)
 }
 draw(0)
 for(const [i,b] of [.08,.32,.6,.85,1].entries()){
  preview={angle:0,gap:[0,.3,1,6,19][i],width:0,round:0,tilt:0,corner:0,chin:1,cheek:1,brow:0,roll:0,yaw:0,pitch:0,blink:b}
  paint(0)
  draw(i+1)
 }
 const read=(x,y,w,h)=>{
  const data=new Uint8Array(4*w*h)
  gl.readPixels(x,canvas.height-y-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
  return data
 }
 const diff=(a,b)=>a.reduce((n,x,i)=>n+(i%4===0&&Math.abs(x-b[i])>4),0)
 const enamel=[]
 const original=gl.uniformMatrix3fv
 try{
  for(const gap of [0,.2,.5,1,6,19]){
   preview.gap=gap
   gl.uniformMatrix3fv=original
   paint(0)
   const visible=read(461,532,200,100)
   gl.uniformMatrix3fv=function(loc,tr,a){
    const displaced=[...a]
    displaced[6]+=800
    original.call(this,loc,tr,displaced)
   }
   paint(0)
   enamel.push(diff(visible,read(461,532,200,100)))
  }
 }finally{gl.uniformMatrix3fv=original}
 const iris=[]
 for(let i=0;i<=20;i++){
  preview.blink=i/20
  gazeTarget.x=-.8;paint(0)
  const left=read(410,350,300,90)
  gazeTarget.x=.8;paint(0)
  iris.push(diff(left,read(410,350,300,90)))
 }
 gazeTarget.x=0
 preview=null
 const panels=[],zone=[0,0,0,0,0]
 for(let i=0;i<32;i++){
  const t=i*.125
  const pose=jacketPose(t,0)
  panels.push(...pose.map(v=>v[3]))
  $('#leather').checked=false;paint(0,t)
  const base=read(0,0,1122,1402)
  $('#leather').checked=true;paint(0,t)
  const after=read(0,0,1122,1402)
  for(let j=0;j<base.length;j+=4){
   if(Math.abs(base[j]-after[j])<=4)continue
   const x=j/4%1122,y=1401-Math.floor(j/4/1122)
   const k=y<535||x<26||x>1096||y>1340?0:y<870?(x<561?1:2):(x<561?3:4)
   zone[k]++
  }
 }
 const still=read(0,0,1122,1402)
 paint(0,.15);paint(0,31*.125)
 const repeat=diff(still,read(0,0,1122,1402))
 return {zone,repeat,angle:Math.max(...panels.map(Math.abs)),enamel,iris,sheet:sheet.toDataURL(),body:body.toDataURL(),eyes:eyeProfiles[0],gl:gl.getContextAttributes(),text:active.text}
}
