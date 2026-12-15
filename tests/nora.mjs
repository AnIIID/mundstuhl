import fs from 'node:fs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const dir=fileURLToPath(new URL('../_tools/noracheck/',import.meta.url))
fs.mkdirSync(dir,{recursive:true})
export default async ({goto,sleep,eval:ev})=>{
 await goto('http://127.0.0.1:8772/')
 for(let j=0;j<50&&!await ev('noraSound.seekable.length && noraSound.seekable.end(0)>7.8');j++)await sleep(100)
 await ev('document.querySelector("[data-frame=\'195\']").click()')
 await sleep(250)
 const pos=await ev('[noraSound.currentTime,noraSound.seekable.end(0)]')
 assert.ok(Math.abs(pos[0]-7.801)<.002)
 // Der Vergleichsfilm hinkt zwei Bilder hinterher.
 for(const i of [0,...Array.from({length:51},(_,j)=>j+155)]){
  const pic=await ev('(()=>{noraDraw(noraTake.cues,'+(i-2)/25+',true);return noraCanvas.toDataURL().split(",")[1]})()')
  fs.writeFileSync(dir+i+'.png',Buffer.from(pic,'base64'))
 }
 await ev('paintNora()')
 return pos
}
