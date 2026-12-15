import assert from 'node:assert/strict'

export default async ({cdp,goto,eval:ev,sleep})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(new URL('/web/ghoul.html',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/').href)
 for(let i=0;i<100&&await ev('play.disabled||!!busy');i++)await sleep(70)
 const report=await ev('('+check.toString()+')()')
 for(const r of report){
  assert.equal(r.jacket,0,JSON.stringify(r))
  assert.equal(r.scarf,0)
  assert.ok(r.chin>2000&&r.neck>2000)
  assert.equal(r.jawOnly,0)
  assert.equal(r.replay,0)
 }
 return report
}

function check(){
 stopIdle()
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
 ctx.canvas.width=1122;ctx.canvas.height=1402
 function read(x,y,w,h){return new Uint32Array(ctx.getImageData(x,y,w,h).data.buffer)}
 function frame(direction,angle){
  preview={gap:angle*52,angle,width:0,round:0,tilt:0,corner:0,chin:1,cheek:1,brow:0,
   yaw:direction*.18,roll:direction*.105,pitch:direction*.15}
  paint(0)
  ctx.drawImage($('#face'),0,0)
  return [read(287,667,86,120),read(762,669,92,120),read(451,901,220,75),
   read(501,614,122,82),read(485,753,141,55)]
 }
 const diff=(a,b)=>a.reduce((n,x,i)=>n+(x!==b[i]),0)
 const rest=frame(0,0)
 return [-1,1].map(d=>{
  const a=frame(d,.36),b=frame(d,0),c=frame(d,.36)
  const change=a.map((r,i)=>diff(r,rest[i]))
  return {jacket:change[0]+change[1],scarf:change[2],chin:change[3],neck:change[4],
   jawOnly:diff(a[4],b[4]),replay:a.reduce((n,r,i)=>n+diff(r,c[i]),0)}
 })
}
