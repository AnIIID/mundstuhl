import assert from 'node:assert/strict'

// Das Studio mit festem Szenario vergleichen. Nur lokal, keine Cloud-Anfragen.
export default async ({cdp,goto,eval:ev,sleep,select,click})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 const url=new URL('web/ghoul.html?live=1&sprechprobe=1&figur=ghulfrau&stelle=charakter',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/')
 await goto(url.href,{until:'#dialogModel'})
 for(let i=0;i<200&&!await ev('!!active?.sections?.length&&figureId()==="ghulfrau"');i++)await sleep(60)
 const results={}
 for(const model of ['qwen3:4b','qwen3:8b']){
  await select('#dialogModel',model)
  await click('#testRole')
  for(let i=0;i<480&&await ev('!!roleTrial');i++)await sleep(100)
  const text=await ev("$('#roleResult').textContent")
  assert.ok(text.includes('erster Satz'),text)
  results[model]=[text]
  for(const id of ['ghulfrau','fiete']){
   if(id!=='ghulfrau'){
    await click('#cast',{until:'#characters'})
    await click('#'+id,{until:{hidden:'#characters'}})
   }
   await select('#dialogModel',model)
   const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+ask.toString()+')()',awaitPromise:true,returnByValue:true})
   assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
   results[model].push([id,result.value])
  }
  await click('#cast',{until:'#characters'})
  await click('#ghulfrau',{until:{hidden:'#characters'}})
  assert.equal(await ev('dialogSelection()'),model)
 }
 return results
}
async function ask(){
 const history=[{role:'user',content:'Ich bin Jule. Meine Schwester hat mir eine rote Thermoskanne geschenkt.'},
  {role:'assistant',content:'Die würde ich gut aufheben.'}]
 const lines=[]
 for await(const line of dialogueLines(history,'Wie heiße ich und was würdest du mit meinem Geschenk bei deiner Arbeit anfangen?',new AbortController().signal))lines.push(line.text)
 return lines.join(' ')
}
