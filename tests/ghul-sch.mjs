// Kein zweiter Syntheselauf für den Pegelvergleich. Beide WAVs basieren
// auf demselben Ton, einschließlich der Pausen und des gekürzten Vorlaufs.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const dir='ergebnis/vergleich/ghul-'
const read=id=>JSON.parse(readFileSync(dir+id+'.json','utf8'))
const pcm=id=>Float32Array.from(new Int16Array(Uint8Array.from(readFileSync(dir+id+'.wav')).buffer,44),x=>x/32768)
const write=(info,data)=>{
 const file=dir+info.id
 const buf=Buffer.from(readFileSync(dir+'sch-klar.wav').subarray(0,44))
 buf.writeUInt32LE(36+data.length*2,4)
 buf.writeUInt32LE(data.length*2,40)
 const wav=Buffer.concat([buf,Buffer.from(Int16Array.from(data,x=>Math.round(x*32768)).buffer)])
 if(existsSync(file+'.wav'))assert.deepEqual(wav,readFileSync(file+'.wav'))
 else writeFileSync(file+'.wav',wav)
 if(!existsSync(file+'.json'))writeFileSync(file+'.json',JSON.stringify(info,null,1)+'\n')
}
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const {emphasizeSch,spokenParts}=runInNewContext(readFileSync('web/live.js','utf8')+'\n'+
 readFileSync('web/qwen.js','utf8').split('let bus')[0]+'\n;({emphasizeSch,spokenParts})',{clamp,window:{}})
assert.equal(spokenParts('Sag sch! Schiffe im Schnee.',110,55).join('/'),'Sag/sch!/Schiffe im Schnee.')
const info=read('sch-klar'),raw=pcm('sch-klar'),boost=raw.slice()
const marks=info.sections.flatMap(s=>s.marks.filter(m=>m[1]==='ʃ').map(([t,c])=>[t+s.start,c]))
assert.equal(marks.length,4)
emphasizeSch(boost,16000,marks)
const power=(a,t)=>a.slice(Math.round((t-.1)*16000),Math.round((t+.07)*16000)).reduce((sum,x)=>sum+x*x,0)
const db=marks.map(([t])=>+(10*Math.log10(power(boost,t)/power(raw,t))).toFixed(2))
assert.ok(db.every(x=>x>0&&x<=4))
assert.ok(raw.every((x,j)=>boost[j]===x||marks.some(([t])=>Math.abs(t-j/16000)<.13)))
write({...info,id:'sch-betont',title:'SCH · Piper betont'},boost)
// Stimmloser Kern von „Schuhe“ (0,687–0,747 s). Versetzte Fenster mit
// Überlappung und weichen Enden verlängern den Laut ohne Vokalansatz.
const x=pcm('rundung-klar'),sch=new Float32Array(6240)
for(const [i,offset] of [0,154,48,202,78,40,168,12,190,74,0].entries()){
 for(let j=0;j<744;j++)sch[320+372*i+j]+=1.45*x[10992+offset+j]*Math.sin(Math.PI*j/744)
}
assert.ok(Math.max(...sch)<.5&&Math.min(...sch)>-.5)
write({id:'sch-einzeln',title:'SCH · Einzellaut',voice:'SCH · Einzellaut',piper:true,text:'SCH',spoken:'sch',
 sections:[{start:0,duration:sch.length/16000,timing:'sch',marks:[[0,'|'],[.075,'ʃ','S'],[.155,'ʃ','S'],[.235,'ʃ','S']]}]},sch)
console.log({db,peak:Math.max(...sch)})
// Dieselbe Zuordnung wie bei eigenen Browseraufnahmen. Ursprüngliche
// Schätzwerte für den Vergleich der beiden Qwen-Stimmen aufbewahren.
const anchors=JSON.parse(readFileSync('docs/ghul-sch-zeit.json','utf8'))
const fit=runInNewContext(readFileSync('web/qwen.js','utf8').split('let bus')[0]+'\n;fitSection',{clamp})
for(const [voice,letters] of Object.entries(anchors)){
 const meta=read('sch-'+voice),s=meta.sections[0]
 assert.equal(meta.sections.length,1)
 s.liveMarks??=s.marks
 assert.throws(()=>fit({...s,part:meta.spoken},letters.slice(0,3)),/Wortgrenzen|Lautfolge/)
 const aligned=fit({...s,part:meta.spoken,marks:s.liveMarks},letters)
 s.marks=aligned.marks
 s.timing=aligned.timing
 assert.ok(s.marks.every(([t],i)=>t<s.duration&&(!i||t>s.marks[i-1][0])))
 const drift=s.marks.flatMap(([t,c],i)=>c==='ʃ'?[Math.round((t-s.liveMarks[i][0])*1000)]:[])
 assert.equal(drift.length,4)
 writeFileSync(dir+meta.id+'.json',JSON.stringify(meta,null,1)+'\n')
 console.log(voice,drift)
}
