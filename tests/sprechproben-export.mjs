// Archiviert die tatsächlich vom Player verwendeten Samples einschließlich Vorlaufkürzung.
import {writeFileSync,existsSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const cases=[
 ['kontakt','Lippenschluss','Mama, Papa, bunte Blumen. Beim Bäcker gibt es Mohnbrötchen.'],
 ['rundung','Sie und Schuh','Sie sucht sieben Schuhe. Schöne Schiffe schwimmen im See.'],
 ['frage','Frage und Pause','Das ist perfekt gesprochen. Wirklich? Hör mal genau hin!'],
 ['umlaut','Ü, Ö und F','Fünf flinke Füchse hüpfen über zwölf grüne Hügel.'],
 ['karte','Wiederholung','Ich habe die Karte auf den Tisch gelegt. Und jetzt kommt die nächste Karte.'],
 ['zahlen','Termin und Preis','Am 03.04.2027 um 08:05 Uhr kostet das Ticket 12,50 €.'],
 ['einheiten','Messwerte','Bei −5 °C fahren wir mit 30 km/h noch 2,5 km bis zum Ziel.'],
 ['kuerzel','Abkürzungen','Dr. Meyer prüft z. B. die KI und lädt eine PDF-Datei mit 25 MB.'],
 ['alltag','Freier Satz','Bevor du gehst, mach bitte das Fenster zu. Draußen wird es langsam kühl.']
]
const schCases=[
 ['sch-eric','Qwen · Eric','qwen:eric'],['sch-ryan','Qwen · Ryan','qwen:ryan'],['sch-klar','Piper · Thorsten','piper']
]
export default async ({cdp,goto,sleep,eval:ev} )=>{
 const style=process.env.MUNDSTUHL_STIL||'klar'
 assert.ok(['original','neu','klar','hoch'].includes(style)&&(!process.env.MUNDSTUHL_SCH||style==='klar'))
 const folder='ergebnis/vergleich/'
 const results=[]
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 await goto(new URL('/web/ghoul.html?live=1',process.env.MUNDSTUHL_URL||'http://127.0.0.1:8775/').href)
 for(let i=0;i<150&&!await ev('!!active');i++)await sleep(60)
 const sch=process.env.MUNDSTUHL_SCH==='1'
 const long=process.env.MUNDSTUHL_MONOLOG==='1'
 const monolog=long&&readFileSync('tests/glatthaut.txt','utf8').trim()
 const set=long?[['glatthaut-ryan','Qwen · Ryan',monolog,'qwen:ryan'],['glatthaut-thorsten','Piper · Thorsten',monolog,'piper']]:sch?schCases.map(([id,title,voice])=>[id,title,cases[1][2],voice]):cases
 for(const [id,title,text,voice='piper'] of set){
  const file='ghul-'+id+(long||sch||style==='original'?'':'-'+style)
  if(style==='neu'&&!['zahlen','einheiten','kuerzel'].includes(id))continue
  if(existsSync(folder+file+'.json'))continue
  if(sch&&voice==='piper')throw Error('Die unveränderte Piper-Basis ist eine eingefrorene Referenz.')
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+capture.toString()+')('+JSON.stringify(text)+','+JSON.stringify(style)+','+JSON.stringify(voice)+')',userGesture:true,awaitPromise:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  const {data,...info}=result.value
  assert.ok(info.sections.every(s=>s.timing===(voice==='piper'?'piper':'pairs')))
  if(sch||long)Object.assign(info,{voice:title,piper:voice==='piper'})
  const pcm=Buffer.from(data,'base64')
  const header=Buffer.alloc(44)
  header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8)
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22)
  header.writeUInt32LE(16000,24);header.writeUInt32LE(32000,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34)
  header.write('data',36);header.writeUInt32LE(pcm.length,40)
  writeFileSync(folder+file+'.wav',Buffer.concat([header,pcm]),{flag:'wx'})
  writeFileSync(folder+file+'.json',JSON.stringify({id,title,text,...info},null,1)+'\n',{flag:'wx'})
  results.push(long?[file,pcm.length/32000,info.sections.length]:[file,info.spoken,info.alternative,info.sections.map(s=>s.marks.map(m=>m[1]).join('')).join(' ')])
 }
 return results
}
async function capture(text,style,voice){
 $('#wordSync').checked=false // Gegenprobe im Direktstream
 window.originalStart??=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=window.silentStart??=function(...args){
  if(this.context instanceof AudioContext)this.disconnect()
  return window.originalStart.apply(this,args)
 }
 await speakQwen(text,voice,true,null,text,style)
 if(active.text!==text||!media.completed)throw Error(statusNode.textContent)
 media.pause()
 const samples=await media.samples16k()
 const pcm=Int16Array.from(samples,x=>Math.round(clamp(x,-1,1)*32767))
 let raw=''
 const bytes=new Uint8Array(pcm.buffer)
 for(let i=0;i<bytes.length;i+=16000)raw+=String.fromCharCode(...bytes.subarray(i,i+16000))
 const lib=await import('./nrmlz.js')
 await lib.default()
 return {data:btoa(raw),spoken:active.form.spoken,alternative:lib.normalize('de',text),
  sections:active.sections.map(({part,start,duration,marks,timing})=>({part,start,duration,marks,timing}))}
}
