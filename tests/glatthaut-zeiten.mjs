// Vergleich auf denselben Samples. Nur Wörter mit gleicher Schreibweise
// in derselben Reihenfolge verwenden. CTC ist Teil des Verfahrens, Whisper
// bekommt ausschließlich die WAV-Datei und dient als separate Gegenprobe.
import {readFileSync,writeFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const fit=runInNewContext(readFileSync('web/qwen.js','utf8').split('let bus')[0]+'\nfitSection',{clamp})
const read=path=>JSON.parse(readFileSync(path+'.json','utf8'))
const ms=x=>Math.round(x*1000)
const clean=w=>w.toLowerCase().replace(/[^a-zäöüß]/g,'')
function match(a,b){
 const lens=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1))
 for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
  lens[i][j]=a[i].word===clean(b[j][0])?1+lens[i+1][j+1]:Math.max(lens[i][j+1],lens[i+1][j])
 for(let i=0,j=0;i<a.length&&j<b.length;){
  if(a[i].word===clean(b[j][0])){
   const [,start,end]=b[j++]
   a[i++].whisper=ms((start+end)/2)
  }else if(lens[i+1][j]>=lens[i][j+1])i++
  else j++
 }
}
function stats(words,key){
 const d=words.map(w=>Math.abs(w[key]-w.whisper)).sort((a,b)=>a-b)
 const pct=q=>d[Math.floor(q*(d.length-1))]
 return {n:d.length,median:pct(.5),p90:pct(.9),over150:d.filter(t=>t>150).length,max:d.at(-1)}
}
const report={}
for(const voice of ['ryan','thorsten']){
 const id='ghul-glatthaut-'+voice
 const trial=read('ergebnis/vergleich/'+id)
 const refs=read('docs/'+id+'-ctc')
 const asr=read('docs/'+id+'-asr')
 const words=[]
 for(const [i,s] of trial.sections.entries()){
  const fresh=fit(s,refs[i])
  assert.equal(fresh.marks.map(m=>m[1]).join(''),s.marks.map(m=>m[1]).join(''))
  assert.ok(fresh.marks.every(([t],j)=>t>=0&&t<=s.duration+.001&&(!j||t>=fresh.marks[j-1][0])))
  const parts=s.part.match(/[a-zäöüß]+(?:-[a-zäöüß]+)*/gi)
  // RadAway hat in der Lautspur zwei Gruppen, im Text ein Wort.
  const indexes=s.marks.flatMap((m,j)=>m[1]==='|'?[j]:[])
  indexes.push(s.marks.length)
  let k=0
  for(const token of parts){
   const start=indexes[k]+1
   k+=token.split(/(?<=[a-zäöüß])(?=[A-ZÄÖÜ])/).length
   const end=indexes[k]-1
   const mid=marks=>ms(s.start+(marks[start][0]+marks[end][0])/2)
   const w={word:clean(token),original:mid(s.marks)}
   if(voice==='ryan')w.sync=mid(fresh.marks)
   if(['zeit','zeiten'].includes(w.word)){
    const compare=marks=>marks.slice(start,end+1).map(([t,c])=>[c,ms(s.start+t)])
    w.phones=compare(s.marks)
    if(voice==='ryan')w.aligned=compare(fresh.marks)
   }
   words.push(w)
  }
  assert.equal(k,indexes.length-1)
 }
 match(words,asr)
 const paired=words.filter(w=>w.whisper!=null)
 const original=stats(paired,'original')
 const sync=voice==='ryan'?stats(paired,'sync'):undefined
 console.log(voice,words.length,original,sync,JSON.stringify(words.filter(w=>w.phones)))
 console.log('Größte Differenzen',paired.sort((a,b)=>Math.abs(b.original-b.whisper)-Math.abs(a.original-a.whisper)).slice(0,5))
 report[voice]={original,sync,words}
}
writeFileSync('docs/ghul-wortzeiten.json',JSON.stringify(report,null,1)+'\n')
