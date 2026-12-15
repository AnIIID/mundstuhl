import assert from 'node:assert/strict'

export default async ({cdp,goto,eval:ev,sleep,click})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(new URL('/web/ghoul.html',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/').href)
 for(let i=0;i<100&&await ev('play.disabled||!!busy');i++)await sleep(70)
 assert.ok(await ev('!play.disabled&&!busy&&!isNora'),await ev('statusNode.textContent'))
 const report={}
 for(const mode of ['photoView','depthView']){
  await click('#'+mode)
  const data=await ev('('+compare.toString()+')()')
  assert.ok(data.smile>1000&&data.lift>0&&data.muted===0,JSON.stringify(data))
  assert.ok(data.neighbors>0&&data.repeated===0&&data.label===data.lift.toFixed(1)+' px')
  if(data.speech!==null)assert.ok(data.speech>1000)
  report[mode]=data
 }
 return report
}

function compare(){
 stopIdle()
 const canvas=$('#face'),ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
 ctx.canvas.width=canvas.width;ctx.canvas.height=canvas.height
 const source=active.lab?schaedel.frame(active,.4):null
 const smile={gap:0,angle:0,width:10,tilt:0,corner:5,round:0,chin:1,cheek:1,brow:0,pitch:0,yaw:0,roll:0}
 function pixels(p,strength){
  preview=p
  sliders.cheek.value=strength
  sliders.cheek.oninput()
  ctx.drawImage(canvas,0,0)
  return new Uint32Array(ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer)
 }
 const diff=(a,b)=>a.reduce((n,x,i)=>n+(x!==b[i]),0)
 const off=pixels(smile,0),muted=render.cheekShift
 const on=pixels(smile,100),lift=render.cheekShift
 const label=sliders.cheek.parentElement.querySelector('.live').textContent
 $('#regulateSkin').click()
 const neighbors=diff(on,pixels(smile,100))
 $('#reset').click()
 const speech=source?diff(pixels(source,0),pixels(source,100)):null
 return {smile:diff(off,on),muted,lift,label,speech,neighbors,repeated:diff(on,pixels(smile,100))}
}
