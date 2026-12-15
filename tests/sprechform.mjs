// Ohne GPU. Die Anzeige und der echte CTC-Player werden im Browser geprüft.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const speech=runInNewContext(readFileSync('web/spur.js','utf8')+'\ngermanSpeech')
for(const [input,expected] of [
 ['Bei 7 und 31.','Bei sieben und einunddreißig.'],
 ['957 Marken','neunhundertsiebenundfünfzig Marken'],
 ['1.256,04 €','eintausendzweihundertsechsundfünfzig Komma null vier Euro'],
 ['0,5%','null Komma fünf Prozent'],
 ['A3 und 007','A drei und null null sieben'],
 ['Straße 100','Straße einhundert'],
 ['Ein Café & zwei Öfen.','Ein Cafe und zwei Öfen.']
]){
 const form=speech(input)
 assert.equal(form.parts.join(''),input)
 assert.equal(form.spoken,expected)
}
assert.equal(speech('你好'),null)
assert.equal(speech('1'.repeat(500)),null)
