import assert from 'node:assert/strict'

export default async ({cdp,goto,eval:ev,sleep})=>{
 const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/'
 await goto(new URL('/web/ghoul.html?haut=3&aufnahme=Diego1',base).href)
 for(let i=0;i<100&&await ev('!meshDraw||vault.disabled||!media||!!busy');i++)await sleep(80)
 const {result:{value:result}}=await cdp('Runtime.evaluate',{expression:'('+probe.toString()+')()',userGesture:true,awaitPromise:true,returnByValue:true})
 assert.ok(Object.values(result).every(Boolean),JSON.stringify(result))
 return result
}

async function probe(){
 const gl=bust.getContext('webgl2')
 function sample(){
  const bytes=new Uint8Array(400*400*4)
  gl.readPixels(360,710,400,400,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
  return bytes.reduce((sum,n)=>sum+n,0)
 }
 const start=meshActive&&!!meshDraw
 const checks={}
 for(const id of ['ghoul','vault']){
  $('#'+id).click()
  previewJaw(0)
  const rest=sample()
  previewJaw(100)
  const open=sample()
  checks[id]=rest!==open
  meshTongue.value=100
  paint()
  checks[id+'Tongue']=sample()!==open
  meshTongue.value=0
  meshTurn.value=50
  paint()
  checks[id+'Orbit']=sample()!==open
  meshFront.click()
 }
 meshStyle.selectedIndex=2
 meshBones.click()
 const net=sample()
 meshBones.click()
 const bones=sample()!==net
 meshStyle.selectedIndex=0
 jawReturn.click()
 media.muted=true
 const before=media.currentTime
 await media.play()
 await new Promise(resolve=>setTimeout(resolve,900))
 media.pause()
 const playback=media.currentTime>before&&meshActive
 ghoul.click()
 v2Toggle.click()
 const v2=skinV2Active&&!meshActive&&bust.offsetWidth===0
 meshToggle.click()
 return {start,...checks,bones,playback,v2,back:meshActive&&!skinV2Active,webgl:!gl.getError()}
}
