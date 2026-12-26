import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto('http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1')
 for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(60)
 const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+capture.toString()+')()',awaitPromise:true,returnByValue:true})
 assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
 const {sheet,...report}=result.value
 const name='ghul-augen'+(process.env.MUNDSTUHL_ALT||'')
 writeFileSync('ergebnis/vergleich/'+name+'.png',Buffer.from(sheet.split(',')[1],'base64'))
 return report
}

async function capture(){
 const canvas=$('#face'),gl=canvas.getContext('webgl2')
 const sheet=document.createElement('canvas'),pen=sheet.getContext('2d')
 const photo=new Image()
 photo.src='../quelle/ghoul-lederjacke.png'
 await photo.decode()
 const poses=[[0,0,0],[-1,0,0],[1,0,0],[0,-1,0],[0,1,0],[0,0,.4],[0,0,.75],[0,0,1]]
 sheet.width=1100;sheet.height=200*(1+poses.length)
 const draw=(source,i)=>pen.drawImage(source,424,371,275,50,0,i*200,1100,200)
 draw(photo,0)
 jump(0)
 preview={angle:0,gap:12,width:0,round:0,tilt:0,corner:0,chin:1,cheek:1,brow:0,roll:0,yaw:0,pitch:0,blink:0}
 const info=[]
 for(const [i,[x,y,b]] of poses.entries()){
  gazeTarget.x=x;gazeTarget.y=y;preview.blink=b
  paint(0)
  draw(canvas,i+1)
  const program=gl.getParameter(gl.CURRENT_PROGRAM)
  const uniform=name=>Array.from(gl.getUniform(program,gl.getUniformLocation(program,name)))
  info.push([uniform('gaze'),uniform('lids'),uniform('eyeLeft')])
 }
 return {info,sheet:sheet.toDataURL()}
}
