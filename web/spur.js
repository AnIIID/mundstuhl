// Das deutsche CTC-Modell kennt nur Buchstaben. Für Synthese und Abgleich
// dieselbe Sprechform benutzen. Die Anzeige behält die Schreibweise des Nutzers.
function speechPunctuation(text){
 // Satzgrenzen müssen auch ohne Leerzeichen beim Phonemwandler ankommen.
 // Erst nach der Zahlenaussprache anwenden, damit 1.234,56 erhalten bleibt.
 return text.replace(/(?<=\p{L})['’ʼ](?=\p{L})/gu,'')
  .replace(/[„“”«»‹›"'‘’(){}[\]]/gu,' ')
  .replace(/[–—]|\s+-\s+/gu,', ')
  .replace(/([^\s.!?…,:;])[ \t]*[\r\n]+/gu,'$1. ')
  .replace(/(?:[.!?…,:;]\s*)+/gu,run=>{
   if(run.includes('?'))return '? '
   if(run.includes('!'))return '! '
   if(/[.…]/u.test(run))return '. '
   return run[0]+' '
  })
  .replace(/\s+([.!?,:;])/gu,'$1').replace(/^[\s.!?,:;-]+/u,'')
  .replace(/\s+/gu,' ').trim()
}

function germanSpeech(text,limit=500,system=false){
 const units=['null','eins','zwei','drei','vier','fünf','sechs','sieben','acht','neun',
  'zehn','elf','zwölf','dreizehn','vierzehn','fünfzehn','sechzehn','siebzehn','achtzehn','neunzehn']
 const tens=['','','zwanzig','dreißig','vierzig','fünfzig','sechzig','siebzig','achtzig','neunzig']
 function cardinal(n){
  if(n<20)return units[n]
  if(n<100)return (n%10?(n%10===1?'ein':units[n%10])+'und':'')+tens[Math.floor(n/10)]
  const base=n<1000?100:1000,lead=Math.floor(n/base)
  return (lead===1?'ein':cardinal(lead))+(base===100?'hundert':'tausend')+(n%base?cardinal(n%base):'')
 }
 const digits=s=>[...s].map(c=>units[+c]).join(' ')
 function number(s){
  const [whole,fraction]=s.replaceAll('.','').split(',')
  const integer=whole.length>6||/^0\d/.test(whole)?digits(whole):cardinal(+whole)
  return integer+(fraction?' Komma '+digits(fraction):'')
 }
 const symbols={'%':'Prozent','€':'Euro','&':'und','+':'plus'}
 const short={'z.b.':'zum Beispiel','d.h.':'das heißt','u.a.':'unter anderem','bzw.':'beziehungsweise','dr.':'Doktor','prof.':'Professor'}
 const parts=text.split(/(\b(?:z\.\s*b|d\.\s*h|u\.\s*a|bzw|dr|prof)\.(?=\s*[\p{L}\d:„“"«])|\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?|[\p{L}\p{M}]+|[%€&+])/iu)
 const tokens=parts.map((part,i)=>{
  if(i%2===0)return part.replace(/[^\s.,!?;:…„“”"'’ʼ()–—-]/gu,' ')
  const full=short[part.toLowerCase().replace(/\s/g,'')]
  if(typeof full==='string')return full
  if(/^\d/.test(part))return number(part)
  if(Object.hasOwn(symbols,part))return symbols[part]
  if(system)return part
  return part.normalize('NFC').replaceAll('ẞ','ß').replace(/[^a-zäöüß]/gi,c=>c.normalize('NFD').replace(/\p{M}/gu,''))
 })
 // Auch direkt benachbarte Blöcke wie 42% oder A3 brauchen eine Wortgrenze.
 const spoken=speechPunctuation(tokens.map((s,i)=>i%2===0&&i&&i<tokens.length-1&&!s?' ':s).join(''))
 if(!/\p{L}/u.test(spoken)||spoken.length>limit||(!system&&/[^a-zäöüß .,!?;:-]/i.test(spoken)))return null
 return {parts,tokens,spoken}
}

// CTC verankert Buchstaben. IPA-Paare sind nur bei den zwei Referenztexten belegt.
function buildScore(take){
 if(!studioMode)return ()=>{}
 const {marks=[],text=''}=take
 const track=$('#transcript'),pairs=$('#pairs'),sounds=$('#sounds')
 track.replaceChildren()
 pairs.replaceChildren()
 sounds.replaceChildren()
 const letters=[],anchors=[],rows=[],buttons={}
 let active,activeRow,activeCode
 let index=0
 const parts=take.form?.parts??(take.voice?text.split(/([\p{L}\p{M}\p{N}]+)/u):text.split(/([a-zäöüß]+)/i))
 for(const [i,part] of parts.entries()){
  if(i%2===0){track.append(part);continue}
  const word=document.createElement('button')
  word.title='Zu „'+part+'“ springen'
  track.append(word)
  const spoken=take.form?.tokens[i]??part
  const whole=spoken!==part
  if(whole)word.title+=' · '+spoken
  for(const char of whole?[part]:part){
   const node=document.createElement('span')
   node.textContent=char
   word.append(node)
   // Das deutsche CTC-Modell expandiert ß zu ss.
   const lettersHere=whole?spoken.replaceAll(' ',''):char
   const normalized=(!take.voice||take.aligned)?lettersHere.replaceAll('ß','ss'):lettersHere
   for(const c of normalized)letters.push({word,node})
  }
  word.onclick=e=>{
   const time=e.target.dataset.time??word.dataset.time
   if(time!=null)jump(+time)
  }
 }
 for(const [i,[time,c]] of marks.entries()){
  const entry=c==='|'?null:letters[index++]
  if(entry){
   entry.node.dataset.time??=time
   entry.word.dataset.time??=time
  }
  const prev=marks[i-1]?.[0]??time-.15
  const first=take.voice&&marks[i-1]?.[1]==='|'
  anchors.push({time,start:first?prev:Math.max(time-.11,(prev+time)/2),entry})
 }
 if(!marks.length)track.textContent=take.label||'Video ohne Textspur'
 const phones=lautRig.phonemes(marks)
 const used=new Set(phones.map(x=>x.code))
 for(const [code,label] of Object.entries(lautRig.labels)){
  const b=buttons[code]=document.createElement('button')
  const first=phones.find(p=>p.code===code)
  b.textContent=label
  b.classList.toggle('unused',!used.has(code))
  b.title=first?'Zur ersten Stelle springen':'Mundform einzeln ansehen'
  b.onclick=()=>first?jump(first.time):previewSound(code)
  sounds.append(b)
 }
 const byTime=new Map(anchors.map(a=>[a.time,a.entry]))
 const items=take.pairs??phones.slice(1).flatMap((b,i)=>{
  const a=phones[i]
  if(b.time-a.time>.32)return []
  return [[a.time,b.time,a.code+' → '+b.code]]
 })
 for(const [start,end,name] of items){
  const at=t=>byTime.get(t)??(take.pairs?anchors.find(a=>Math.abs(a.time-t)<.001)?.entry:null)
  const a=at(start),b=at(end)
  if(!a||!b)continue
  const button=document.createElement('button')
  const context=document.createElement('span'),sound=document.createElement('span')
  context.textContent=a.word===b.word?a.word.textContent:a.word.textContent+' · '+b.word.textContent
  sound.textContent=a.node.textContent+'–'+b.node.textContent+'   /   '+name
  button.append(context,sound)
  button.onclick=()=>jump(start)
  pairs.append(button)
  rows.push({start,end,button})
 }
 $('#pairTitle').textContent=(take.pairs?'Lautpaare':'Formpaare')+' · '+rows.length
 $('#legend').textContent=(take.frames?'Video steuert den Mund. ':take.aligned?'Buchstaben am Ton ausgerichtet. ':take.voice?'Live · Buchstabenzeiten geschätzt. ':'')+
  (take.pairs?'Lautschrift der Sprechprobe. ':marks.length?'Formen aus Buchstaben abgeleitet. Keine gemessenen Phoneme. ':'')+
  'Helle Formen springen zur ersten Textstelle. Gedimmte Formen zeigen ein Standbild.'
 function follow(box,node){
  if(!box.offsetHeight)return
  const outer=box.getBoundingClientRect(),r=node.getBoundingClientRect()
  if(r.top<outer.top||r.bottom>outer.bottom)box.scrollTop+=r.top-outer.top-(outer.height-r.height)/2
 }
 return function update(t,code,preview){
  const frame=anchors.findLast(a=>a.start<=t)
  const next=frame&&t<frame.time+.145&&!preview?frame.entry:null
  const row=preview?null:rows.findLast(r=>r.start<=t&&t<=r.end+.045)
  if(next!==active){
   active?.word.classList.remove('spoken')
   active?.node.classList.remove('letter')
   active=next
   if(next){
    next.word.classList.add('spoken')
    next.node.classList.add('letter')
    follow(track,next.node)
   }
  }
  if(row!==activeRow){
   pressed(activeRow?.button,false)
   pressed(row?.button,true)
   if(row)follow(pairs,row.button)
   activeRow=row
  }
  if(activeCode!==code){
   pressed(buttons[activeCode],false)
   pressed(buttons[code],true)
   activeCode=code
  }
  $('#current').value=[preview?'Standbild':next?.word.textContent,
   next?.node.textContent,code?lautRig.labels[code]:take.label||'Video',row?.button.lastChild.textContent].filter(Boolean).join(' · ')
 }
}

function showCorpus(){
 const ipa={E:'ɛ',I:'ɪ',O:'ɔ',U:'ʊ',Y:'ʏ',S:'ʃ',C:'ç','@':'ə',6:'ɐ',OY:'ɔʏ',aI:'aɪ',aU:'aʊ','2:':'ø:',9:'œ',N:'ŋ'}
 const all=Object.entries(lautVergleich.pairs).sort((a,b)=>b[1]-a[1])
 const filter=$('#filter')
 filter.oninput=()=>{
  const results=document.createDocumentFragment()
  for(const [key,n] of all){
   const label=key.split(' ').map(c=>(ipa[c]||c).replace(':','ː')).join(' → ')
   if(!label.includes(filter.value.trim()))continue
   const line=document.createElement('div'),count=document.createElement('span')
   count.textContent=n.toLocaleString('de-DE')+' ×'
   line.append(label,count)
   results.append(line)
  }
  $('#corpus').replaceChildren(results)
 }
 filter.oninput()
}
