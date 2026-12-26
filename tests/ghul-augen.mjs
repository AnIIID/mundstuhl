import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(new URL('web/ghoul.html?live=1&sprechprobe=1',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/').href)
 for(let i=0;i<200&&!await ev('!!active?.sections?.length');i++)await sleep(60)
 const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+capture.toString()+')()',awaitPromise:true,returnByValue:true})
 assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
 const {sheet,...report}=result.value
 const name='ghul-augen'
 assert.equal(report.closed,0)
 for(const [i,drop] of report.drop.entries()){
  assert.ok(drop<15&&report.previousDrop[i]>20,JSON.stringify(report))
 }
 writeFileSync('docs/'+name+'.json',JSON.stringify(report,null,1)+'\n')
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
 const read=()=>{
  const data=new Uint8Array(275*50*4)
  gl.readPixels(424,canvas.height-421,275,50,gl.RGBA,gl.UNSIGNED_BYTE,data)
  return data
 }
 function measure(data){
  return [476,647].map(cx=>{
   const row=y=>{
    let total=0
    for(let x=cx-6;x<cx+6;x++){
     const i=4*((420-y)*275+x-424)
     total+=.213*data[i]+.715*data[i+1]+.072*data[i+2]
    }
    return Math.round(total/12)
   }
   // Bei Blick nach unten lag der mitgedrehte Lidschatten oberhalb
   // der Pupille als waagerechtes dunkles Band im inneren Irisring.
   // Helligkeitsabfall von der oberen zur unteren Zeile.
   return row(389)-row(392)
  })
 }
 let drop,previousDrop,closed
 for(const [i,[x,y,b]] of poses.entries()){
  gazeTarget.x=x;gazeTarget.y=y;preview.blink=b
  paint(0)
  draw(canvas,i+1)
  if(y===1){
   const program=gl.getParameter(gl.CURRENT_PROGRAM)
   drop=measure(read())
   const eyes=gl.getUniformLocation(program,'ghoulEyes')
   if(!gl.getUniform(program,eyes))throw Error('Ghul-Augen nicht aktiv')
   const put=gl.uniform1i
   try{
    // Gegenprobe mit demselben allgemeinen Fotomodus wie vor der Korrektur.
    gl.uniform1i=function(loc,value){
     put.call(this,loc,value)
     if(this.getParameter(this.CURRENT_PROGRAM)===program)put.call(this,eyes,0)
    }
    paint(0)
    previousDrop=measure(read())
   }finally{gl.uniform1i=put}
  }
  if(b===1){
   const shut=read()
   gazeTarget.x=1;gazeTarget.y=-1;paint(0)
   closed=read().reduce((n,v,i)=>n+(v!==shut[i]),0)
  }
 }
 return {drop,previousDrop,closed,sheet:sheet.toDataURL()}
}
