import {writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const path=f=>fileURLToPath(new URL('../'+f,import.meta.url))
const angles={front:'front',dreiviertel:'threeQuarter',links:'left',rechts:'right',hinten:'back'}
const prefix=process.env.GH_RUN||'probe'
const views=process.env.GH_ALL?Object.keys(angles):['front','dreiviertel']
const camera='select[aria-label="Camera angle"]'
export default async ({cdp,eval:run,sleep,url,select,title,goto})=>{
 const editor='http://localhost:5848/editor'
 if(await url()!==editor)await goto(editor)
 assert.equal(await url(),editor)
 for(let i=0;i<60&&!await run("!!document.querySelector('canvas')");i++)await sleep(250)
 assert.match(prefix,/^[a-z0-9-]+$/i)
 if(!process.env.GH_CURRENT){
  const count=()=>run(`document.querySelectorAll('button[title*="Ghoul"],button[aria-label*="Ghoul"]').length`)
  const before=await count()
  await run(`{if(document.querySelector('dialog[open]'))throw Error('Dialog offen')
   const file=document.createElement('input'); file.type='file'; file.id='gh-file'; file.hidden=true; document.body.append(file)}`)
  const {root}=await cdp('DOM.getDocument',{})
  const {nodeId}=await cdp('DOM.querySelector',{nodeId:root.nodeId,selector:'#gh-file'})
  await cdp('DOM.setFileInputFiles',{nodeId,files:[path('ergebnis/ghoul-lederjacke.humanoit')]})
  await run(`{const f=document.querySelector('#gh-file'),dt=new DataTransfer()
   dt.items.add(f.files[0]);f.remove();window.dispatchEvent(new DragEvent('drop',{dataTransfer:dt}))}`)
  for(let i=0;i<100&&await count()<=before;i++){
   await sleep(400)
   const dialog=await run("document.querySelector('dialog[open]')?.innerText.slice(0,240)")
   if(dialog)throw Error(dialog)
  }
  assert.ok(await count()>before,'Import fehlt')
  await sleep(2600)
 }
 assert.match(await title(),/Ghoul/)
 const mode=process.env.GH_CLAY?'clay':'studio'
 await run(`document.querySelector('button[data-id="${mode}"][aria-pressed="false"]')?.click()`)
 await sleep(600)
 assert.equal(await run(`document.querySelector('button[data-id="${mode}"]').getAttribute('aria-pressed')`),'true')
 const result=[]
 try{
  await cdp('Emulation.setDeviceMetricsOverride',{width:2630,height:1546,deviceScaleFactor:1,mobile:false})
  await sleep(1050)
  for(const name of views){
   await select(camera,angles[name])
   await sleep(1400)
   const data=await run(`(()=>{
    const c=document.querySelector('canvas'),out=document.createElement('canvas')
    if(c.height!==1402||c.width<1122)throw Error([c.width,c.height])
    out.width=1122;out.height=c.height
    const g=out.getContext('2d')
    g.fillStyle='#23230f';g.fillRect(0,0,out.width,out.height)
    g.drawImage(c,Math.round((1122-c.width)/2),0)
    return out.toDataURL().split(',')[1]
   })()`)
   const buf=Buffer.from(data,'base64')
   assert.ok(buf.length>200000)
   writeFileSync(path('_tools/'+prefix+'-'+name+'.png'),buf)
   result.push([name,buf.length])
  }
 }finally{
  await cdp('Emulation.clearDeviceMetricsOverride',{})
  await select(camera,'front')
 }
 return result
}
