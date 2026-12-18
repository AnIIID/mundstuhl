import assert from 'node:assert/strict'
const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'

export default async ({cdp,goto,eval:ev,sleep,select,click})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 const wait=async expr=>{
  for(let i=0;i<150;i++){
   if(await ev('!!('+expr+')'))return
   await sleep(60)
  }
  throw Error(expr+' · '+await ev('statusNode.textContent'))
 }
 await goto(base+'web/ghoul.html?live=1')
 await wait('active&&!$("#liveAvatar").disabled')
 await select('#liveAvatar','vault')
 await wait('avatarIndex===2')
 await click('#standard')
 await wait('studioMode&&active?.lab?.gnm&&!busy&&avatarIndex===2')
 const result=await ev('('+frames.toString()+')()')
 assert.equal(result.frames,60)
 assert.equal(result.wall,0)
 assert.equal(result.clipped,0)
 assert.ok(result.hair>10000&&result.lips>1000&&result.seal&&result.repeat&&result.collar>1000,JSON.stringify(result))
 await click('#conversation')
 await wait('!studioMode&&active&&avatarIndex===2&&$("#liveAvatar").value==="vault"')
 await select('#liveAvatar','ghoul')
 assert.ok(await ev('avatarIndex===0&&!$("#standard").href.includes("figur=")'))
 return result
}

function frames(){
 stopIdle()
 const c=$('#face'),ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
 ctx.canvas.width=c.width;ctx.canvas.height=980
 function pixels(t){
  paint(t)
  ctx.drawImage(c,0,0)
  return new Uint32Array(ctx.getImageData(0,0,c.width,980).data.buffer)
 }
 function diff(a,b,x,y,w,h){
  let n=0
  for(let j=y;j<y+h;j++)for(let i=j*c.width+x;i<j*c.width+x+w;i++)n+=a[i]!==b[i]
  return n
 }
 const start=pixels(0),{frames}=active.lab
 let wall=0,clipped=0,hair=0,lips=0,collar=0,seal=false
 const check=b=>{
  wall+=diff(start,b,0,0,240,840)+diff(start,b,880,0,242,840)+diff(start,b,240,0,640,40)
  clipped+=diff(start,b,240,40,640,18)
 }
 for(const [i,row] of frames.entries()){
  const t=(row.ms-frames[0].ms)/1000
  const b=pixels(t)
  if(i!==lastFrame)throw Error('Bild '+i)
  if(i===7)seal=schaedel.frame(active,t).gap===0
  if(i===47){
   $('#mp').click()
   lips=diff(b,pixels(t),460,520,200,100)
   $('#glr').click()
  }
  check(b)
 }
 // Die Probe enthält Mimik. Die maximalen Kopfposen getrennt dazugeben.
 for(const d of [1,-1])for(const s of [1,-1]){
  preview={...schaedel.frame(active,1.568),yaw:d*.18,pitch:s*.15,roll:d*.105}
  const b=pixels(.83)
  check(b)
  hair=Math.max(hair,diff(start,b,310,68,500,165))
  collar=Math.max(collar,diff(start,b,450,890,220,85))
 }
 preview=null
 const repeat=diff(start,pixels(0),0,0,c.width,840)===0
 return {frames:frames.length,wall,clipped,hair,lips,collar,seal,repeat}
}
