'use strict';
(()=>{
 const {pairs,tracks}=lautVergleich
 const panel=$('#diagnose')
 // Ein Eintrag je Buchstabenanker. Bindestriche führen denselben Laut fort.
 // Ein Plus teilt einen Anker auf zwei Laute auf (x, z).
 const readings=[
  'g u: t @ n|m O r g @ n|h OY - t @|p r o b i: - 6 - n|v i: 6|E t v a s|n OY - @ s|aU - s|m aI - n|m U n t|b @ v e: k t|z I C -|p a s - @ n t|t+s u:|aI - n @ m|t E k+s t|d e: n|I C -|n i: -|g @ S p r O x - @ n|h a: b @',
  'a m|v O x - @ n E n d @|f a: - r @ n|v i: 6|a n|d i: -|z e: -|p a k - @ n|b r o: t @|aI - n|U n t|b aU - @ n|aI - n @|r i: - z I g @|z a n t b U r k|m I t|v a s - 6 - g r a: b @ n'
 ]
 const ipa={E:'ɛ',I:'ɪ',O:'ɔ',U:'ʊ',Y:'ʏ',S:'ʃ',C:'ç','@':'ə',6:'ɐ',OY:'ɔʏ',aI:'aɪ',aU:'aʊ','2:':'ø:',9:'œ',N:'ŋ'}
 const pretty=key=>key.split(' ').map(p=>(ipa[p]||p).replace(':','ː')).join(' → ')
 const number=n=>n.toLocaleString('de-DE')
 const examples=readings.map((line,i)=>{
  const words=samples[i].text.toLowerCase().match(/[a-zäöüß]+/g)
  const marks=samples[i].marks.filter(m=>m[1]!=='|')
  let pos=0
  const phones=[]
  line.split('|').forEach((group,w)=>{
   const tokens=group.split(' ')
   if(tokens.length!==words[w].length)throw Error(words[w])
   tokens.forEach(token=>{
    const time=marks[pos++][0]
    if(token==='-')return
    token.split('+').forEach((p,j)=>{
     const t=time+j*Math.min(.03,((marks[pos]?.[0]??time+.06)-time)/2)
     const frame=tracks[i][Math.round(t*25)]
     phones.push({p,t,frame,w,word:words[w]})
    })
   })
  })
  if(pos!==marks.length)throw Error('Lautzuordnung unvollständig')
  return phones.map((b,k)=>{
   const a=phones[k-1]
   if(!a||b.t-a.t>.32||a.w!==b.w&&/[!,:]/.test(samples[i].text.split(/\s+/)[a.w]))return
   return {...b,key:a.p+' '+b.p,label:a.w===b.w?b.word:a.word+' '+b.word}
  }).filter(Boolean)
 })
 // Die niedrigste Abweichung pro Lautpaar zählt als verfügbare Referenz.
 const best=new Map()
 for(const {key,frame} of examples.flat())if(frame)best.set(key,Math.min(best.get(key)??Infinity,frame[3]))
 const threshold=3
 const covered=new Set([...best].filter(([,v])=>v<=threshold).map(([k])=>k))
 const total=Object.values(pairs).reduce((a,b)=>a+b,0)
 const share=set=>(100*[...set].reduce((sum,k)=>sum+(pairs[k]||0),0)/total).toFixed(1).replace('.',',')+' %'
 // Kuratierte Standardaussprachen. Wortgrenzen ohne Sprechpause.
 const pool=[
  ['Ist der Text passend?', 'I s t d e: 6 t E k s t p a s @ n t'],
  ['Peter pflückt fünf Äpfel.', 'p e: t 6 p f l Y k t f Y n f E p f @ l'],
  ['Mama malt mit mir.', 'm a: m a m a: l t m I t m i: 6'],
  ['Wie viel Wasser fehlt?', 'v i: f i: l v a s 6 f e: l t'],
  ['Wir müssen früher los.', 'v i: 6 m Y s @ n f r y: 6 l o: s'],
  ['Bitte bleib bei mir.', 'b I t @ b l aI p b aI m i: 6'],
  ['Papa pumpt den Ball auf.', 'p a p a p U m p t d e: n b a l aU f'],
  ['Müde bin ich schon.', 'm y: d @ b I n I C S o: n'],
  ['Paul fährt mit Peter.', 'p aU l f E: 6 t m I t p e: t 6'],
  ['Das Büro ist offen.', 'd a s b y r o: I s t O f @ n'],
  ['Schöne Schuhe für dich.', 'S 2: n @ S u: @ f y: 6 d I C'],
  ['Wo wohnen wir?', 'v o: v o: n @ n v i: 6'],
  ['Was machen wir dann?', 'v a s m a x @ n v i: 6 d a n'],
  ['Kannst du das sehen?', 'k a n s t d u: d a s z e: @ n'],
  ['Ich möchte mehr Zeit.', 'I C m 9 C t @ m e: 6 t s aI t'],
  ['Komm bitte zu uns.', 'k O m b I t @ t s u: U n s'],
  ['Das ist besser.', 'd a s I s t b E s 6'],
  ['Fünf Minuten bleiben noch.', 'f Y n f m i n u: t @ n b l aI b @ n n O x'],
  ['Die Möbel sind blau.', 'd i: m 2: b @ l z I n t b l aU'],
  ['Wir üben jeden Tag.', 'v i: 6 y: b @ n j e: d @ n t a: k'],
  ['Wann passt es dir?', 'v a n p a s t E s d i: 6'],
  ['Lass uns zusammen spielen.', 'l a s U n s t s u z a m @ n S p i: l @ n'],
  ['Heute scheint die Sonne.', 'h OY t @ S aI n t d i: z O n @'],
  ['Sie sagt es ganz leise.', 'z i: z a: k t E s g a n t s l aI z @']
 ].map(([text,seq])=>{
  const p=seq.split(' ')
  return {text,cost:p.length/12+.45,keys:[...new Set(p.slice(1).map((b,i)=>p[i]+' '+b))]}
 })
 function generate(){
  const stress=$('#priority').value==='lips'
  const seen=new Set(covered),chosen=[]
  let seconds=0,chars=0
  function weight(k){
   const count=pairs[k]||0
   if(!stress)return count
   const impact=/(^| )[pbmfv]( |$)/.test(k)?4:1
   return Math.sqrt(count+1)*impact*(best.has(k)?2:1)
  }
  while(true){
   const ranked=pool.filter(x=>chars+x.text.length<=words.maxLength&&seconds+x.cost<=+$('#budget').value).map(x=>{
    const fresh=x.keys.filter(k=>!seen.has(k))
    const score=fresh.reduce((s,k)=>s+weight(k),0)/x.cost
    return {...x,score,fresh}
   }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score)
   const top=!chosen.length&&$('#pinPair').checked?ranked.find(x=>x.text===pool[0].text):ranked[0]
   if(!top)break
   chosen.push(top)
   seconds+=top.cost
   chars+=top.text.length+1
   top.keys.forEach(k=>seen.add(k))
  }
  const gaps=Object.keys(pairs).filter(k=>!covered.has(k)).sort((a,b)=>pairs[b]-pairs[a])
  $('#missing').replaceChildren(...gaps.slice(0,12).map(k=>{
   const li=document.createElement('li')
   li.textContent=pretty(k)+' · '+number(pairs[k])+'× · '+(best.has(k)?'Prüfen':'Offen')+(seen.has(k)?' · im Vorschlag':'')
   return li
  }))
  $('#readout').value=chosen.map(x=>x.text).join(' ')
  $('#gain').textContent='Ca. '+Math.round(seconds)+' s · BAS-Anteil '+share(covered)+' → bis zu '+share(seen)
  $('#reasons').replaceChildren(...chosen.map(x=>{
   const li=document.createElement('li')
   li.textContent=x.text+'  ·  '+x.fresh.sort((a,b)=>weight(b)-weight(a)).slice(0,3).map(pretty).join(' / ')
   return li
  }))
 }
 $('#pinPair').onchange=$('#priority').onchange=$('#budget').onchange=generate
 $('#useReading').onclick=()=>{
  $('#writing').click()
  words.value=$('#readout').value
  words.dispatchEvent(new Event('input',{bubbles:true}))
  words.focus()
 }
 generate()
 // Getrennt von der Lautpaarstatistik, die lange Abstände auslässt.
 function wordGaps(data){
  const words=data.text.toLowerCase().replaceAll('ß','ss').match(/[a-zäöü]+/g)||[]
  const marks=data.marks.filter(m=>m[1]!=='|')
  let pos=0
  return words.slice(1).flatMap((word,j)=>{
   pos+=words[j].length
   const start=marks[pos-1][0],end=marks[pos][0]
   return end-start>=.24-1e-6?[{start,end,label:words[j]+' → '+word}]:[]
  })
 }
 const gaps=samples.map(wordGaps)
 const guide=$('#pauseGuide')
 guide.onchange=()=>{if(!session)drawAt(audio.currentTime);syncUI()}
 window.guidePause=(data,t,target)=>{
  const i=samples.indexOf(data)
  if(!target||target.phase==='Vorschau')return target
  const gap=gaps[i]?.find(g=>t>=g.start-.08&&t<=g.end+.16)
  if(!gap)return target
  const frame=tracks[i][Math.round(t*25)]
  if(!frame)return target
  const u=clamp(Math.min((t-gap.start+.08)/.08,(gap.end+.16-t)/.12))
  const weight=u*u*(3-2*u)
  target.before=target.slice(0,2)
  if(guide.checked){
   for(let j=0;j<2;j++)target[j]+=weight*(frame[j]-target[j])
   target.phase=t<gap.end-.12?'Pause · Vorlage':'Einsatz · Vorlage'
  }
  return target
 }
 function showGaps(list){
  $('#pauseCheck').hidden=!list.length
  $('#pauseList').replaceChildren(...list.map(g=>{
   const row=document.createElement('div'),label=document.createElement('span')
   label.textContent=g.label+' · '+Math.round((g.end-g.start)*1000)+' ms'
   row.append(label)
   for(const [name,t] of [['Ausklang',g.start],['Mitte',(g.start+g.end)/2],['Einsatz',g.end]]){
    const button=document.createElement('button')
    button.textContent=name
    button.onclick=()=>{endSpeech('Einzelbild');jump(t)}
    row.append(button)
   }
   return row
  }))
 }
 let last=-2,list=[]
 window.updateDiagnosis=(data,time)=>{
  if(!panel.open)return
  const i=samples.indexOf(data)
  if(data!==last){
   last=data
   list=gaps[i]??(data?.blob?wordGaps(data):[])
   guide.disabled=i<0
   showGaps(list)
   const sorted=(examples[i]||[]).filter(x=>x.frame).sort((a,b)=>b.frame[3]-a.frame[3])
   $('#weak').replaceChildren(...sorted.slice(0,5).map(x=>{
    const button=document.createElement('button')
    button.textContent=x.label+' · '+pretty(x.key)+' · '+x.frame[3].toFixed(1)+' px'
    button.onclick=()=>{endSpeech('Einzelbild');jump(x.t)}
    return button
   }))
  }
  const at=Math.floor(time*25+.0001)/25
  const active=list.findIndex(g=>at>=g.start-.08&&at<=g.end+.16)
  Array.from($('#pauseList').children).forEach((row,j)=>row.classList.toggle('current',j===active))
  const goal=active>=0&&renderer.value==='liquid'?liquidRig.goal(data,at):null
  const dims=a=>a.slice(0,2).map(x=>x.toFixed(1)).join(' / ')
  $('#pauseInfo').textContent=goal?.before?'Öffnung / Breite · bisher '+dims(goal.before)+' · aktiv '+dims(goal):''
  const anchor=Number(highlighted?.char.dataset.time)
  const x=examples[i]?.findLast(x=>x.t<=Math.max(anchor,time)+.0001)
  const frame=tracks[i]?.[Math.round(at*25)]
  $('#livePair').textContent=i<0?'Für Messwerte eines der beiden Beispiele wählen.':
   !x||anchor-x.t>.2||!frame?'–':x.label+' · '+pretty(x.key)+' · BAS '+number(pairs[x.key]||0)+'×'
  $('#matchInfo').textContent=frame?'LatentSync · Öffnung '+frame[0].toFixed(1)+' / Breite '+frame[1].toFixed(1)+' px · Atlasbild '+(frame[2]+1)+' · Abweichung '+frame[3].toFixed(1)+' px':''
 }
 $('#baseline').textContent=covered.size+' von '+best.size+' geschätzten Lautpaaren mit ähnlicher Atlasbewegung in den beiden Beispielen.'
 panel.ontoggle=()=>syncUI()
})()

;(()=>{
 if(typeof paarTest==='undefined'){$('#pairLab').hidden=true;return}
 const [sourceLine]=paarTest, enabled=$('#applyPairs')
 const bank=new Map()
 for(const pair of sourceLine.pairs)if(!bank.has(pair[2]))bank.set(pair[2],pair)
 const at=(data,t)=>data.pairs.findIndex(([a,b])=>a<=t&&t<b)
 function read(t){
  const pos=Math.min(sourceLine.curve.length-1,Math.max(0,t*25))
  const i=Math.floor(pos),a=sourceLine.curve[i],b=sourceLine.curve[i+1]||a
  return a.map((v,j)=>v+(b[j]-v)*(pos-i))
 }
 window.transferPair=(data,t,target)=>{
  if(!enabled.checked||!target||['Vorschau','Sprechpause'].includes(target.phase))return target
  const i=at(data,t),pair=data.pairs[i]
  if(!pair)return target
  const [a,b,key]=pair, ref=data.curve?pair:bank.get(key)
  if(!ref)return target
  const xy=read(ref[0]+(ref[1]-ref[0])*(t-a)/(b-a))
  // Am Rand fremder Ausschnitte zum Profil überblenden. Kontakte erhalten.
  const prev=data.pairs[i-1],next=data.pairs[i+1]
  const before=data.curve?prev:bank.get(prev?.[2]),after=data.curve?next:bank.get(next?.[2])
  const weight=(data.curve?.length ? .8 : .45)*Math.min(1,prev?.[1]===a&&before?.[1]===ref[0]?1:(t-a)/.04,
                               next?.[0]===b&&after?.[0]===ref[1]?1:(b-t)/.04)
  if(target[0]>0)target[0]+=(xy[0]-target[0])*weight
  target[1]+=(xy[1]-target[1])*weight
  return target
 }
 let shown,active
 window.showPair=(data,t)=>{
  if(data!==shown){
   shown=data
   active=-2
   $('#pairView').hidden=!data?.pairs
   for(const [i,id] of ['learnLine','testLine'].entries())
    $('#'+id).classList.toggle('active',data?.pairs===paarTest[i].pairs)
   if(!data?.pairs)return
   const keys=new Set(data.pairs.map(p=>p[2]))
   const hits=data.pairs.filter(p=>bank.has(p[2])).length
   $('#pairCount').textContent=data.pairs.length+' Übergänge · '+keys.size+' verschiedene · '+hits+' mit Vorlage'
   $('#pairList').replaceChildren(...data.pairs.map(([a,b,key,label])=>{
    const button=document.createElement('button')
    button.textContent=key
    button.title=label+' · '+a.toFixed(2)+' s'
    button.classList.toggle('missing',!bank.has(key))
    button.onclick=()=>{endSpeech('Einzelbild');jump((a+b)/2)}
    return button
   }))
  }
  if(!data?.pairs)return
  const i=at(data,t)
  if(i===active)return
  active=i
  Array.from($('#pairList').children).forEach((el,j)=>el.classList.toggle('active',j===i))
  const p=data.pairs[i]
  $('#pairNow').value=p?p[3]+' · '+p[2]+' · '+Math.round(p[0]*1000)+'–'+Math.round(p[1]*1000)+' ms':'Zwischen den Lautpaaren'
 }
 enabled.onchange=()=>drawAt(audio.currentTime)
 for(const [i,id] of ['learnLine','testLine'].entries()){
  const {wav,...data}=paarTest[i]
  const blob=new Blob([Uint8Array.from(atob(wav),c=>c.charCodeAt(0))],{type:'audio/wav'})
  const take={...data,blob,file:'Serena-Satz-'+(i+1)+'.wav',marked:true,bursts:data.marks.filter(m=>'pb'.includes(m[1]))}
  quietIntervals(blob).then(q=>{take.quiet=q;if(track?.pairs===take.pairs)track.quiet=q}).catch(()=>{})
  $('#'+id).onclick=()=>{
   endSpeech()
   if(!$('#liquidError').hidden)return
   renderer.value='liquid'
   $('#unwarped').checked=false
   $('#unwarped').oninput()
   switchRenderer()
   takes.value=''
   useTake(take)
  }
 }
 if(location.hash==='#paare')$('#learnLine').click()
})()
