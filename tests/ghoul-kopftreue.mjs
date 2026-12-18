import assert from 'node:assert/strict'

export default async ({cdp,goto,eval:ev,sleep})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(new URL('/web/ghoul.html?live=1',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/').href)
 for(let i=0;i<100&&await ev('!render||!active||$("#vault").disabled');i++)await sleep(70)
 const rows=await ev('('+check.toString()+')()')
 for(const r of rows){
  assert.ok(r.points>500&&r.travel>10&&r.drift<.001,JSON.stringify(r))
  assert.ok(r.jaw>10&&r.brow>2&&r.leak<.001,JSON.stringify(r))
 }
 return rows
}

function check(){
 stopIdle()
 const c=$('#face'),gl=c.getContext('webgl2')
 function frame(p){
  preview={angle:0,gap:0,width:0,round:0,tilt:0,corner:0,chin:1,cheek:1,brow:0,
   yaw:0,pitch:0,roll:0,blink:0,...p}
  paint(.83)
  const stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
  const b=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4)
  gl.getBufferSubData(gl.ARRAY_BUFFER,0,b)
  const points=[]
  for(let i=0;i<b.length;i+=stride){
   if(b[i+5]>=0)continue
   const x=b[i+2]*c.width,y=b[i+3]*c.height
   const u=isNora?(x-254)/.62+562:x,v=isNora?(y-363)/.62+574:y
   const dx=Math.abs(u-561)
   if(dx<280&&v>=120&&v<=530||dx<140&&v>=55&&v<=660||dx<177&&v>=530&&v<=580)
    points.push({x:b[i]*c.width,y:b[i+1]*c.height,dx,v})
  }
  return points
 }
 return ['ghoul','vault','nora','v2'].map(id=>{
  selectAvatar(id==='nora',id==='vault')
  if(id==='v2')$('#v2Toggle').click()
  const rest=frame({}),speak={angle:.34,gap:19,width:8,round:.5,corner:3,tilt:2,brow:5,blink:1}
  const talking=frame(speak)
  let drift=0,travel=0,leak=0,jaw=0,brow=0
  for(let i=0;i<rest.length;i++){
   const {x,y,v,dx}=rest[i],d=Math.hypot(x-talking[i].x,y-talking[i].y)
   if(v<270||dx>220||v<495&&dx<20&&v>435)leak=Math.max(leak,d)
   if(v>625&&dx<50)jaw=Math.max(jaw,d)
   if(v>320&&v<380)brow=Math.max(brow,d)
  }
  // Ein einziger Versatz plus Neigung muss die gesamte Pose erklären,
  // auch bei zusätzlicher Bewegung von Brustkorb, Lippen und Brauen.
  for(const d of [-1,1])for(const roll of [0,d*.105])for(const pose of [{},speak]){
   const ref=pose===speak?talking:rest
   const moved=frame({...pose,yaw:d*.18,pitch:-d*.15,roll})
   const co=Math.cos(roll),si=Math.sin(roll)
   const shift=ref.map(({x,y},i)=>[moved[i].x-co*x+si*y,moved[i].y-si*x-co*y])
   const [tx,ty]=shift[0]
   for(const [x,y] of shift)drift=Math.max(drift,Math.hypot(x-tx,y-ty))
   if(!roll)travel=Math.max(travel,Math.hypot(tx,ty))
  }
  return {id,points:rest.length,travel,drift,leak,jaw,brow}
 })
}
