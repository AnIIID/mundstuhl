import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const store=new Map()
const app={
 readLocal:(key,init)=>structuredClone(store.get(key)??init),
 saveLocal:(key,value)=>store.set(key,structuredClone(value)),
 avatarIds:['ghoul','vault','ghulfrau','fiete'],avatarIndex:0,
 defaultRoles:['Rost','Bunker','Pumpe','Radio'],
 character:()=>({role:app.defaultRoles[app.avatarIndex]})
}
vm.runInNewContext(readFileSync(new URL('../web/plaudern.js',import.meta.url),'utf8'),app)
const memory=(id='ghoul',enabled=true,share=true)=>app.openMemory(id,enabled,share)
const question='Wie heiße ich und was sammle ich?'
const first=memory()
first.record('Ich heiße Jule und sammle alte Seekarten.','Ah, eine Seefahrerin!')
assert.match(memory().context(question),/Jule/)
assert.equal(memory('fiete').context(question),'')
assert.equal(memory('ghoul',true,false).context(question),'')
const disabled=memory('ghoul',false)
assert.equal(disabled.context(question),'')
disabled.record('Nicht speichern','Kein Problem')
assert.equal(memory().previous.length,1)
for(let i=0;i<100;i++)first.record('','Spontane Pointe Nummer '+i)
assert.match(memory().context(question),/Seekarten/)
assert.ok(memory().previous.length<=80)
assert.equal(app.repeatedLine('Mein alter Schraubenschlüssel klemmt heute wieder!',[
 'Heute klemmt mein alter Schraubenschlüssel.']),true)
for(let i=0;i<4;i++){
 app.avatarIndex=i
 const seen=new Set()
 const m=memory(app.avatarIds[i])
 for(let j=0;j<6;j++){
  const opening=app.chatOpening({kind:'hello'},{memory:m})
  if(!opening)break
  assert.ok(!seen.has(opening.words[0]))
  seen.add(opening.words[0])
  m.record('',opening.words.join(' '))
 }
 assert.ok(seen.size>=2&&seen.size<=4)
 assert.ok(app.chatOpening({kind:'check',heard:true},{memory:m}).words.length)
}
const m=memory()
m.record('','Die Pumpe im Keller ist kaputt.')
let attempts=0
async function* generate(){
 attempts++
 yield {text:attempts===1?'Die Pumpe im Keller ist kaputt!':'Was ist mit meinem Schlüssel?'}
}
const remarks=app.freshRemarks(generate,{memory:m,cue:{kind:'pause'}},new AbortController().signal)
assert.equal((await remarks.next()).value.text,'Was ist mit meinem Schlüssel?')
assert.equal((await remarks.next()).done,true)
assert.equal(attempts,2)
const p=app.newPresence()
assert.ok(!p.poll(0,true,true)&&!p.poll(9000,true,true))
p.addressed(10000)
p.poll(10001,true,true)
assert.ok(!p.poll(14500,true,true))
assert.equal(p.poll(17000,true,true).heard,false)
assert.ok(!p.poll(30000,true,true))
p.addressed(31000)
p.poll(31100,null,true)
p.level(34600,900,true)
assert.ok(!p.poll(36000,null,true))
for(let i=0;i<4;i++)p.level(37000+i*32,900,true)
assert.equal(p.poll(37300,null,true).heard,true)
p.addressed(40000)
p.poll(41000,true,false)
for(let i=0;i<8;i++)p.level(42000+i*32,900,false)
assert.ok(!p.poll(49000,true,false)&&!p.poll(49100,true,true))
assert.ok(!p.poll(58000,false,true))
console.log('Vier Figuren, 100 spontane Beiträge, Textabruf, Privatsphäre, Wiederholungen und Anwesenheit geprüft.')
