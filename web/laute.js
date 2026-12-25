// Lautprofile in Prozent bzw. normierten Bildpixeln. Automatik und Standprobe
// teilen dieselben Werte. Die CTC-Marken der Beispiele sind Buchstabenzeiten.
const lautRig=(()=>{
 const keys=lautModel.classes
 const labels={X:'Ruhe',B:'B',P:'P',M:'M',H:'H',A:'A',E:'E / Ä',I:'I',O:'O / Ö',U:'U / Ü',F:'F / W',S:'S / Z',T:'übrige'}
 const defaults={
  X:[0,98,0,0,0], B:[0,97,5,0,-1], P:[0,96,7,0,-2], M:[0,97,0,1,-1],
  H:[68,99,4,0,1], A:[96,101,2,1,2], E:[55,103,4,2,0], I:[36,108,0,3,-1],
  O:[69,80,65,0,1], U:[26,75,90,-1,-1], F:[13,97,0,0,-1], S:[21,103,4,1,-1], T:[29,100,5,0,0]
 }
 const specs=[
  ['Öffnung',0,100],['Breite',72,112],['Rundung',0,100],['Mundwinkel',-6,8,'px'],
  ['Unterkiefer',-8,6,'px'],['Asymmetrie',-5,5,'px'],['Kieferbewegung',0,120],
  ['Wangendruck',0,120],['Brauen und Lider',0,120]
 ]
 const initial=c=>[...defaults[c],0,100,c==='P'?78:c==='B'?38:0,65,1,0]
 const storage='mundstuhl.lautprofile.v1'
 const profiles={}
 let manual=null,current='X',editor,cycle=0,preview=null
 const controls=[],buttons={}
 const timelines=new WeakMap()
 const fresh=c=>profiles[c]=initial(c)
 function infer(rows){
  const [a,b,d,e,f,g]=lautModel.params
  function layer(x,w,b,hidden=true){
   return w.map((row,i)=>{
    let v=b[i]
    for(let j=0;j<x.length;j++)v+=row[j]*x[j]
    return hidden?Math.tanh(v):v
   })
  }
  const input=new Float32Array(128)
  return rows.map((_,k)=>{
   for(let j=0;j<8;j++){
    const r=rows[Math.min(rows.length-1,Math.max(0,k+j-3))]
    for(let i=0;i<16;i++)input[16*j+i]=(r[i]+5)/4
   }
   const z=layer(layer(layer(input,a,b),d,e),f,g,false)
   const top=Math.max(...z),p=z.map(v=>Math.exp((v-top)/1.4)),sum=p.reduce((a,b)=>a+b)
   return p.map(v=>v/sum)
  })
 }
 function phonemes(marks){
  const out=[]
  for(let i=0;i<marks.length;i++){
   const [time,c]=marks[i],prev=marks[i-1]?.[1]||'|',next=marks[i+1]?.[1]
   if(marks[i][2]){
    // Direkt aus Lautschrift, ohne die Buchstabenregeln für ei, ch und h.
    const code=marks[i][2]
    const at=Math.max((out.at(-1)?.at??-1)+.005,time-('BP'.includes(code)?.052:.022))
    out.push({at,code,time,ipa:c})
    continue
   }
   if(c==='|'||c==='h'&&prev!=='|')continue
   let code='T'
   for(const [j,g] of ['b','p','m','h','a','eä','iy','oö','uü','fvw','szß'].entries())
    if(g.includes(c))code=keys[j+1]
   if(c+next==='ei')code='A'
   if(prev+c==='ie')code='I'
   if(c+next==='ch')code='S'
   if(c==='s'&&next==='c'&&marks[i+2]?.[1]==='h')code='S'
   if(c==='c'&&prev==='s'&&next==='h')continue
   if(['eu','äu'].includes(c+next))code='O'
   if(['eu','äu'].includes(prev+c))code='I'
   const at=Math.max((out.at(-1)?.at??-1)+.005,time-('BP'.includes(code) ? .052 : .022))
   out.push({at,code,time})
  }
  return out
 }
 function timeline(data){
  if(timelines.has(data.cues))return timelines.get(data.cues)
  const seq=data.marks?phonemes(data.marks):data.cues.map(([at,v],i)=>{
   const end=data.cues[i+1]?.[0]??at+.12
   return {code:({A:'M',B:'T',C:'E',D:'A',E:'O',F:'U',G:'F',H:'I',X:'X'})[v],at:(at+end)/2,start:at,end}
  })
  const nodes=[{at:-1,code:'X'}]
  for(const [i,entry] of seq.entries()){
   const last=nodes.at(-1),start=entry.start??entry.at-.115,end=last.end??last.at+.125
   const pause=!data.quiet?.length||last.code==='X'||
    data.quiet.some(([a,b])=>a<entry.time&&b>last.time)
   if(start>end&&pause){
    nodes.push({at:end,code:'X'},{at:start,code:'X'})
   }
   if(!data.marks){
    const half=Math.max(0,(entry.end-entry.start)/2-.035)
    if(half>0)nodes.push({...entry,at:entry.at-half},{...entry,at:entry.at+half})
    else nodes.push(entry)
   }else if('BPM'.includes(entry.code)){
    // Interpolation bis zum Kontakt und erst nach der Freigabe zurück.
    // Benachbarte Vokale auch bei sehr kurzen Lauten erhalten.
    const left=seq[i-1]?.at??-1,right=seq[i+1]?.at??Infinity
    const at=Math.max(entry.at-.033,(left+entry.at)/2)
    const release=Math.min(entry.time,entry.at+.5*(right-entry.at))
    nodes.push({...entry,at},{...entry,at:Math.max(at,release)})
   }else nodes.push(entry)
  }
  nodes.push({at:nodes.at(-1).at+.13,code:'X'})
  nodes.sort((a,b)=>a.at-b.at)
  timelines.set(data.cues,nodes)
  return nodes
 }
 const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k)
 const ease=t=>clamp(t)**2*(3-2*clamp(t))
 function marked(data,t){
  const seq=timeline(data)
  let l=0,r=seq.length-1
  while(r>l+1){
   const m=(l+r)>>1
   if(seq[m].at<=t)l=m
   else r=m
  }
  const a=seq[l],b=seq[r],center=Math.abs(t-a.at)<Math.abs(t-b.at)?a:b
  // H nimmt die Form des kommenden Vokals vorweg. Die Pause in langen
  // Wortabständen bleibt erhalten. P löst schneller und mit mehr Druck als B.
  const shape=(node,next)=>node.code==='H'&&next&&'AEIOU'.includes(next.code)?
   mix(profiles.H,profiles[next.code],.42):profiles[node.code]
  let k=ease((t-a.at)/Math.max(.001,b.at-a.at))
  let phase='',code=center.code
  const stop='BPM'.includes(a.code)&&a.code===b.code&&t<=b.at?a:null
  if(stop){
   code=stop.code
   phase=code==='M'?'Kontakt':'Verschluss'
  }else if('BP'.includes(a.code)&&a.time&&t>a.at){
   k=ease((t-a.at)/Math.max(.001,Math.min(a.code==='B' ? .075 : .048,b.at-a.at)))
   phase=a.code+' löst'
  }
  const pose=mix(shape(a,b),shape(b,seq[r+1]),k)
  if(stop&&pose[0])phase='Profil geöffnet'
  return {code,pose,phase}
 }
 function target(data,t,base){
  if(manual)return pack(manual,profiles[manual],'Vorschau',null,1)
  if(!data?.cues?.length)return null
  const k=Math.max(0,Math.floor(t*25+.0001))
  if(data.file&&!data.marked){
   const p=data.probs?.[k]
   if(!p||data.cues[k]?.[1]==='X')return pack('X',profiles.X,'Pause',null,1)
   const conf=Math.max(...p),code=keys[p.indexOf(conf)]
   const pose=profiles.X.map((_,j)=>p.reduce((v,w,i)=>v+w*profiles[keys[i]][j],0))
   // Auch eine hohe Modellwahrscheinlichkeit ist kein sicherer Verschluss.
   return pack(code,pose,'geschätzt',base,.32*conf)
  }
  const {code,pose,phase}=marked(data,t)
  // Kurze Vokale zwischen Verschlüssen erreichen nur einen Teil der
  // Öffnung. Zeitbasiert begrenzen, damit Spulen dasselbe Bild ergibt.
  if(data.marks&&pose[0]>0){
   for(let j=1;j<=5;j++){
    const dt=j*.01
    pose[0]=Math.min(pose[0],j*18+Math.min(marked(data,t-dt).pose[0],marked(data,t+dt).pose[0]))
   }
  }
  const gap=data.quiet?.find(([a,b])=>a<=t&&t<=b)
  if(gap){
   const rest=ease(Math.min((t-gap[0])/.075,(gap[1]-t)/.085))
   return pack(rest===1?'X':code,mix(pose,profiles.X,rest),'Sprechpause',null,1)
  }
  return pack(code,pose,phase,base,data.sound?.length ? .72 : 1)
 }
 function pack(code,p,phase,base,w){
  const [open,width]=p
  const gap=base&&open>0?open*.215*w+base[0]*(1-w):open*.215
  const goal=[gap,base?width*.81*w+base[1]*(1-w):width*.81]
  return Object.assign(goal,{pose:p,code,phase})
 }

 function save(){
  try{localStorage.setItem(storage,JSON.stringify(profiles))}
  catch{$('#saveNote').textContent='Speicherung gesperrt. Änderungen gelten bis zum Neuladen.'}
 }
 function edit(c){
  editor=c
  controls.forEach((el,i)=>{
   const value=profiles[c][i]
   el.value=value
   el.previousElementSibling.value=value+' '+(specs[i][3]||'%')
  })
  $('#activeFace').checked=!!profiles[c][9]
  $('#expression').value=profiles[c][10]
  $('#editLabel').value='Profil · '+labels[c]
  $('#profileInfo').textContent=({H:'Öffnung und Rundung folgen auch dem nächsten Vokal.',B:'Kurzer Kontakt, dann weiche Öffnung.',P:'Kontakt, Wangendruck und schnelle Öffnung.',M:'Lippenkontakt ohne Druckstoß.'})[c]||'Die Regler verändern jedes Vorkommen dieser Lautgruppe.'
  for(const key of keys)buttons[key].classList.toggle('active',key===c)
 }
 function display(goal,data){
  current=goal?.code||'X'
  if(editor!==current)edit(current)
  $('#followSound').classList.toggle('active',!manual)
  $('#soundLabel').value=goal?[labels[current],goal.phase].filter(Boolean).join(' · '):'Keine Lautspur'
  $('#soundSource').textContent=manual?'Einzelbild · „Tonspur folgen“ beendet die Vorschau.':
   !data?.cues?'Nur das aktuelle Videobild.':data.file?(data.marks?'Aufnahme · deutsche Buchstabenzeiten':data.marked?'Rhubarb · Mundgruppen':'Tonnetz · Lautgruppe aus Audio geschätzt'):
   data.utterance?'Live-Stimme · Lautzeiten geschätzt':'Tonnetz · deutsche Buchstabenzeiten'
 }
 function cancel(){
  clearInterval(cycle);cycle=0
  $('#cycleSounds').textContent='▶ Lautfolge'
  manual=null
  if(preview){speed.value=preview.speed;speed.onchange();preview=null}
 }
 function sampleEnd(){
  if(preview&&audio.currentTime>=preview.end)endSpeech('Pause')
 }
 function freeze(c){
  stop()
  manual=c
  drawAt(audio.currentTime)
 }
 function change(i,v){
  const c=editor
  profiles[c][i]=v
  save();edit(c);freeze(c)
 }
 function loadProfiles(){
  let saved
  try{saved=JSON.parse(localStorage.getItem(storage)||localStorage.getItem('mundstudio.lautprofile.v1'))}catch{}
  for(const c of keys){
   const p=saved?.[c]
   fresh(c)
   if(Array.isArray(p)&&p.length===11&&p.every((v,i)=>Number.isInteger(v)&&
     v>=(specs[i]?.[1]??(i===9?0:-1))&&v<=(specs[i]?.[2]??(i===9?1:2))))profiles[c]=p
  }
 }
 function init(){
  loadProfiles()
  for(const c of keys){
   const b=buttons[c]=document.createElement('button')
   b.textContent=labels[c];b.onclick=()=>freeze(c)
   $('#soundKeys').append(b)
  }
  specs.forEach(([name,min,max],i)=>{
   const label=document.createElement('label')
   label.innerHTML=name+'<output></output><input type="range" min="'+min+'" max="'+max+'">'
   $(i<6?'#lipSliders':'#skinSliders').append(label)
   const input=label.lastChild
   input.oninput=()=>change(i,+input.value)
   controls.push(input)
  })
  $('#activeFace').oninput=e=>change(9,+e.target.checked)
  $('#expression').onchange=e=>change(10,+e.target.value)
  $('#resetSound').onclick=()=>{fresh(editor);save();edit(editor);freeze(editor)}
  $('#followSound').onclick=()=>{cancel();drawAt(audio.currentTime)}
  $('#cycleSounds').onclick=()=>{
   if(cycle){cancel();drawAt(audio.currentTime);return}
   stop()
   let i=0
   function step(){manual='HABEMAIOUP'[i++%10];drawAt(audio.currentTime)}
   step();cycle=setInterval(step,540)
   $('#cycleSounds').textContent='■ Lautfolge'
  }
  for(const [id,t] of [['atH',7.72],['atB',7.92]]){
   $('#'+id).onclick=()=>{stop();solo.checked=false;jump(t)}
  }
  for(const [id,start,end] of [['showHabe',7.64,8.2],['slowP',1.48,1.96]]){
   $('#'+id).onclick=()=>{
    stop()
    solo.checked=false
    jump(start)
    preview={speed:speed.value,end}
    speed.value='.25';speed.onchange()
    audio.play().catch(fail)
   }
  }
  edit('X')
 }
 return {loadProfiles,phonemes,profile:c=>profiles[c].slice(),labels,init,infer,display,cancel,sampleEnd,target,marked,get preview(){return preview}}
})()
