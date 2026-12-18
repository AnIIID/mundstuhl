import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const src=name=>readFileSync('web/'+name+'.js','utf8')
const {germanSpeech,speechParts,liveTrack,soundTrack}=runInNewContext(
 src('spur')+'\n'+src('live')+'\n'+src('qwen').split('let bus')[0]+
 '\n;({germanSpeech,speechParts,liveTrack,soundTrack})',
 {window:{},lautZeiten:{pair:{},single:{}}})
for(const [input,expected] of [
 ['Hallo!Wie geht’s?Schön...Ja.', 'Hallo! Wie gehts? Schön. Ja.'],
 ['…„Wieso ?!“ – Ach so!!!', 'Wieso? Ach so!'],
 ['Kurz\nWeiter… und jetzt?', 'Kurz. Weiter. und jetzt?'],
 ['Dr. Max sagt z. B.: „3,14 €!“','Doktor Max sagt zum Beispiel: drei Komma eins vier Euro!'],
 ['Oh , na ja; gut: prima.', 'Oh, na ja; gut: prima.'],
 ['Mia (wirklich?) und Max.','Mia wirklich? und Max.'],
 ['Hallo – du da!','Hallo, du da!']
]){
 const form=germanSpeech(input)
 assert.equal(form.parts.join(''),input)
 assert.equal(form.spoken,expected)
 for(const [limit,min] of [[75,0],[110,55]]){
  const parts=speechParts(form.spoken,limit,min)
  assert.equal(parts.join(' '),expected)
  for(const p of parts)assert.match(p,/^\p{L}/u)
 }
}
assert.equal(germanSpeech('Hallo André!',Infinity,true).spoken,'Hallo André!')
assert.throws(()=>liveTrack('...?!',{}),/Satzzeichen/)
const signs=Array.from('a?! b,c.')
const before=soundTrack(signs,null)
const after=soundTrack(signs,null,0,.45)
assert.equal(after.marks.map(m=>m[1]).join(''),'|a|b|c')
assert.ok(Math.abs(after.duration-before.duration-.675)<1e-6)
assert.equal(soundTrack(signs,signs.map(()=>.125),0,.45).duration,1)
