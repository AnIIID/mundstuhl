import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const path=f=>new URL('../ergebnis/vergleich/ghoul-humanoit'+f,import.meta.url)
export default async ({goto,eval:run,click,cdp,screenshot})=>{
 await goto(path('.html').href)
 const check=async()=>assert.equal(await run(`(async()=>{
  await Promise.all([...document.images].map(img=>img.decode()))
  const visible=[...document.querySelectorAll('figure')].filter(f=>f.offsetWidth)
  return visible.every(f=>f.offsetWidth>125)&&document.documentElement.scrollWidth<=innerWidth
 })()`),true)
 try{
  await cdp('Emulation.setDeviceMetricsOverride',{width:1540,height:890,deviceScaleFactor:1,mobile:false})
  await check()
  await screenshot(fileURLToPath(path('-clay.png')))
  for(const shade of [2,1]){
   await click('#shade button:nth-child('+shade+')')
   await check()
   assert.equal(await run("document.querySelector('#model').src.includes('ghoul-clay-')"),shade===1)
   if(shade===2)await screenshot(fileURLToPath(path('-gesicht.png')))
   for(const id of ['areas','modes','angles']){
    const n=await run(`document.querySelectorAll('#${id} button').length`)
    for(let i=n;i>=1;i--){
     await click('#'+id+' button:nth-child('+i+')')
     await check()
     if(shade===2&&id==='areas'&&i===5)await screenshot(fileURLToPath(path('-nase.png')))
    }
   }
   await click('#areas button:nth-child(2)')
   await check()
  }
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
  await check()
  await click('#modes button:nth-child(2)')
  await check()
  assert.equal(await run("document.querySelector('input').hidden"),false)
 }finally{
  await cdp('Emulation.clearDeviceMetricsOverride',{})
 }
 return 'Clay und Studio, Front, Details, Schieber, Differenz, weitere Blickwinkel und Mobilansicht geprüft'
}
