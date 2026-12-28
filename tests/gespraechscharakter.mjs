import assert from 'node:assert/strict'

export default async ({cdp,goto,sleep,eval:ev,click,fill,select,screenshot})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 const url=new URL('web/ghoul.html?live=1&sprechprobe=1&figur=ghulfrau&stelle=charakter',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/').href
 async function load(){
  await goto(url,{until:'#characterPrompt'})
  for(let i=0;i<200&&!await ev('!!active?.sections?.length&&figureId()==="ghulfrau"');i++)await sleep(60)
 }
 async function ask(input,cut=null){
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+answer.toString()+')('+JSON.stringify(input)+','+JSON.stringify(cut)+')',awaitPromise:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  return result.value
 }
 async function choose(id){
  await click('#cast',{until:'#characters'})
  await click('#'+id,{until:{hidden:'#characters'}})
  assert.equal(await ev('avatarIds[avatarIndex]'),id)
 }
 await load()
 const draft=await ev('words.value')
 // Auch bei frei erfundenen Antworten den tatsächlich übergebenen Prompt prüfen.
 const spy=()=>ev(`window.actualDialog=localDialog
  localDialog=(messages,signal,format)=>{
   if(format)window.requested={messages,limit:format.maxItems}
   return actualDialog(messages,signal,format)
  };true`)
 await spy()
 const role='Du bist Mira, eine ehemalige Schiffsmechanikerin. Sprich trocken, in der Ich-Form. Erfinde ein Erlebnis mit einem kaputten Anker.'
 const input='Erzähl mir eine Geschichte von deinem Schiff.'
 await fill('#characterPrompt',role)
 await select('#answerLength','1')
 assert.equal(await ev('character().role'),role)
 assert.equal(await ev('words.value'),draft)
 const short=await ask(input)
 assert.equal(short.count,1,JSON.stringify(short))
 assert.ok((await ev("requested.messages[0].content")).startsWith(role))
 assert.equal(await ev('requested.limit'),1)
 await select('#answerLength','6')
 await choose('fiete')
 assert.match(await ev('character().role'),/Fiete/)
 await fill('#characterPrompt','Du bist eine Wetterfee.')
 await select('#answerLength','4')
 await choose('ghulfrau')
 assert.equal(await ev('character().role'),role)
 await load()
 assert.equal(await ev('character().role'),role)
 assert.equal(await ev('character().limit'),6)
 await spy()
 const long=await ask(input)
 assert.equal(await ev('requested.limit'),6)
 assert.ok((await ev("requested.messages[0].content")).startsWith(role))
 assert.ok(long.count>1&&long.count<=6,JSON.stringify(long))
 for(const width of [1344,390,320]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height:860,deviceScaleFactor:1,mobile:false})
  await sleep(180)
  const overflow=await ev("document.querySelector('form').scrollWidth-document.querySelector('form').clientWidth")
  assert.ok(overflow<=1,width+' '+overflow)
  if(width!==320)await screenshot('D:/Projekte/mundstuhl/_tools/charakter-'+width+'.png')
 }
 await cdp('Emulation.clearDeviceMetricsOverride')
 await click('#characterReset')
 assert.match(await ev('character().role'),/Ghul-Frau/)
 assert.equal(await ev('character().limit'),2)
 const woman=await ask('Was machst du, wenn die Wasserpumpe streikt?')
 assert.ok(woman.count>=1&&woman.count<=2,JSON.stringify(woman))
 await choose('fiete')
 assert.equal(await ev('character().role'),'Du bist eine Wetterfee.')
 await choose('ghoul')
 await fill('#characterPrompt','Du bist der Gärtner Bruno und pflegst Rosen. Antworte höflich.')
 await select('#answerLength','1')
 const custom=await ask('Erzähl mir eine Geschichte.',{index:0,input:'Wie heißt du?',heard:'Ich bin'})
 assert.ok(await ev("requested.messages[0].content.includes('Gärtner Bruno')&&!JSON.stringify(requested).includes('Glatthaut')"))
 assert.ok(custom.count===1&&!/Glatthaut|Urlaub beantragt|unterbrich mich/i.test(custom.text),JSON.stringify(custom))
 await click('#characterReset')
 const story=await ask('Erzähl mir eine Geschichte.')
 assert.match(story.text,/Urlaub beantragt/)
 return {short,long,woman,custom,story}
}
async function answer(input,cut){
 const lines=[]
 for await(const line of dialogueLines([],input,new AbortController().signal,cut))lines.push(line.text)
 const text=lines.join(' ')
 return {text,count:Array.from(new Intl.Segmenter('de',{granularity:'sentence'}).segment(text)).length}
}
