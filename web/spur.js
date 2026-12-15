// CTC verankert Buchstaben. IPA-Paare sind nur bei den zwei Referenztexten belegt.
function buildScore(take){
 const {marks=[],text=''}=take
 const track=$('#transcript'),pairs=$('#pairs'),sounds=$('#sounds')
 track.replaceChildren()
 pairs.replaceChildren()
 sounds.replaceChildren()
 const letters=[],anchors=[],rows=[],buttons={}
 let active,activeRow,activeCode
 let index=0
 const parts=take.voice?text.split(/([\p{L}\p{M}\p{N}]+)/u):text.split(/([a-zäöüß]+)/i)
 for(const [i,part] of parts.entries()){
  if(i%2===0){track.append(part);continue}
  const word=document.createElement('button')
  word.title='Zu „'+part+'“ springen'
  track.append(word)
  for(const char of part){
   const node=document.createElement('span')
   node.textContent=char
   word.append(node)
   // Das deutsche CTC-Modell expandiert ß zu ss.
   const count=(!take.voice||take.aligned)&&char.toLowerCase()==='ß'?2:1
   for(let j=0;j<count;j++)letters.push({word,node})
  }
  word.onclick=e=>jump(+(e.target.dataset.time??word.dataset.time))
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
 const items=take.pairs??phones.slice(1).flatMap((b,i)=>{
  const a=phones[i]
  if(b.time-a.time>.32)return []
  return [[a.time,b.time,a.code+' → '+b.code]]
 })
 for(const [start,end,name] of items){
  const at=t=>anchors.find(a=>Math.abs(a.time-t)<.001)?.entry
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
