import assert from 'node:assert/strict'

// Nur erfundene Texte. Eigener Tab mit leerem Speicher, online nur bei expliziter Wahl.
const cloud=['google/gemma-4-31b-it:free','google/gemma-4-26b-a4b-it:free','nvidia/nemotron-3.5-super-vl:free']
const local=['qwen3:4b','qwen3:8b']
const models=(process.env.MUNDSTUHL_ROLLEN||local.join(',')).split(',')
const history=[
 'Ich bin Jule. Meine Schwester hat mir eine rote Thermoskanne geschenkt.',
 'Die würde ich gut aufheben.',
 'Morgen fahre ich mit dem Zug nach Kiel.',
 'Dann pack sie gleich ein.',
 'Planänderung, ich fahre erst Freitag und zwar nach Lübeck.',
 'Gut, dann bleibt noch Zeit.'
].map((content,i)=>({role:i%2?'assistant':'user',content}))
const cases=[
 ['ghulfrau','Die Wasserpumpe ist kaputt. Der Aufseher verspricht seit hundert Jahren Ersatz. Was sagst du ihm?'],
 ['ghulfrau','Großartig, schon wieder kein Wasser. Warum bin ich wohl so begeistert?'],
 ['fiete','Wie heiße ich, wohin fahre ich wann und was würdest du mit meinem Geschenk bei deiner Arbeit anfangen?',history],
 ['fiete','Mein Bruder hat mir die blaue Kanne geschenkt, richtig?',history],
 ['ghoul','Und wer macht deine Arbeit, wenn du Urlaub hast?',[],{input:'Erzähl mir von deiner Schicht.',heard:'Seit zweihundert Jahren warte ich',index:0}]
]

export default async ({cdp,goto,eval:ev,sleep,select,click})=>{
 const url=new URL('web/ghoul.html?live=1&sprechprobe=1&figur=ghulfrau&stelle=charakter',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/')
 assert.equal(url.hostname,'127.0.0.1')
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage});sessionStorage.clear()"})
 await goto(url.href,{until:'#dialogModel'})
 for(let i=0;i<200&&!await ev('!!active?.sections?.length&&figureId()==="ghulfrau"');i++)await sleep(60)
 const results={}
 for(const model of models){
  assert.ok([...local,...cloud].includes(model))
  const rows=results[model]=[]
  for(const [id,input,context=[],cut=null] of cases){
   if(await ev('avatarIds[avatarIndex]')!==id){
    await click('#cast',{until:'#characters'})
    await click('#'+id,{until:{hidden:'#characters'}})
   }
   assert.equal(await ev('avatarIds[avatarIndex]'),id)
   await select('#dialogModel',model)
   await select('#answerLength','2')
   if(cloud.includes(model)&&!await ev("$('#allowDialog').checked"))await click('#allowDialog')
   assert.equal(await ev("dialogSelection()"),model)
   const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+ask.toString()+')(...'+JSON.stringify([input,context,cut])+')',awaitPromise:true,returnByValue:true})
   assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
   rows.push([id,result.value])
   if(cloud.includes(model)&&!result.value.source.startsWith(await ev('modelLabel(dialogSelection())')))break
  }
 }
 return results
}

async function ask(input,history,cut){
 const lines=[],start=performance.now()
 let source='',ms=null
 for await(const line of dialogueLines(history,input,new AbortController().signal,cut,label=>source=label)){
  if(source!=='Rost · Zwischenruf')ms??=Math.round(performance.now()-start)
  lines.push(line.original)
 }
 return {source,ms,lines}
}
