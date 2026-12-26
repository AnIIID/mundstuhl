'use strict'

// Symmetrisch auf der Quellspur filtern. Keine laufende Feder im Renderer,
// damit Spulen, Einzelbild und verschiedene Tempi dieselbe Pose ergeben.
const sampleHead=(()=>{
 const cache=new WeakMap()
 const axes=['pitch','yaw','roll']
 function prepare(rows,lab){
  const at=i=>rows[clamp(i,0,rows.length-1)]
  return axes.map((key,axis)=>{
   const limit=[.15,.18,.105][axis]
   const read=i=>{
    const row=at(i)
    return lab?clamp(row[16+axis]*(axis===1?-1:1),-limit,limit):(row.pose||row.head||row)[key]||0
   }
   const median=rows.map((_,i)=>{
    const a=read(i-1),b=read(i+1)
    return clamp(read(i),Math.min(a,b),Math.max(a,b))
   })
   const value=i=>median[clamp(i,0,median.length-1)]
   return median.map((v,i)=>{
    let sum=5*v
    for(let d=1;d<=4;d++)sum+=(5-d)*(value(i-d)+value(i+d))
    return sum/25
   })
  })
 }
 return (pose,rows,t,lab=false)=>{
  if(!cache.has(rows))cache.set(rows,prepare(rows,lab))
  const track=cache.get(rows),pos=clamp(t*25,0,rows.length-1)
  const i=Math.floor(pos),next=Math.min(i+1,rows.length-1)
  for(let k=0;k<3;k++){
   const a=track[k]
   pose[axes[k]]=a[i]+(a[next]-a[i])*(pos-i)
  }
  return pose
 }
})()

// Kanäle aus riglabor/rig.py, bezogen auf den Abstand der äußeren Augenwinkel.
// Im Porträt zeigt +z zur Kamera, im Labor von der Kamera weg.
const schaedel=(()=>{
 const folder='../_tools/riglabor/ghoul/'
 const span=242
 const sources=[],sentences=[]
 let encoder='',library
 const limit=(v,d)=>clamp(v,-d,d)
 function transfer(u,h,m){
  const gap=u[1]<.012?0:u[1]*span/1.72
  const dx=(i)=>u[i]-m[i], head=i=>h[i]-m[i]
  return {
   gap,width:dx(2)*135,round:clamp(-dx(5)*12),tilt:limit((dx(7)-dx(6))*65,4),
   corner:limit((dx(4)-(dx(6)+dx(7))/2)*63,5),chin:1,cheek:1,
   angle:clamp(u[0],0,.39),side:limit(u[8],.055)*span,forward:-limit(u[9],.13)*span,
   cheeks:u.slice(19,23).map(x=>limit(x*span,10)),
   blink:clamp((.78-(h[10]+h[11])/Math.max(.03,m[10]+m[11]))/.61),
   lookX:limit(head(12)*15,1),lookY:limit(head(13)*19,1),
   brow:limit(-(head(14)+head(15))*66,7),
   pitch:limit(h[16],.15),yaw:limit(-h[17],.18),roll:limit(h[18],.105)
  }
 }
 // Nur die lokale Diego-Probe hat eigene Bildzeiten. Die übrigen Spuren
 // behalten die 25-Hz-Uhr inklusive der bisherigen Endposition.
 const gnm={key:'DiegoGNM',label:'Diego · GNM / MediaPipe',lab:{gnm:true}}
 let gapKey='glr'
 async function loadGnm(signal){
  const res=await fetch('../_tools/gnm/diego-labor.json',{signal}).catch(()=>null)
  signal.throwIfAborted()
  if(!res?.ok)throw Error('GNM-Probe fehlt. Lokalen Diego-Export erstellen.')
  const {frames,atlas,wav}=await res.json()
  const image=new Image()
  image.src='data:image/webp;base64,'+atlas
  await image.decode()
  if(image.width!==5760||image.height!==1400||frames.length!==60||
     frames.some((r,i)=>!['ms','glr','mp','jaw','blink','brow','stretch','pucker','funnel','corner'].every(k=>Number.isFinite(r[k]))||
      i>0&&![33,34].includes(r.ms-frames[i-1].ms)))throw Error('GNM-Probe unvollständig.')
  gnm.wav=wav
  Object.assign(gnm.lab,{frames,image})
 }
 function indexAt(clip,t){
  if(!clip?.gnm)return Math.floor(t*25+.00001)
  const ms=clip.frames[0].ms+t*1000
  return Math.max(0,clip.frames.findLastIndex(r=>r.ms<=ms+.001))
 }
 function timeAt(clip,i){
  if(!clip?.gnm)return i/25
  const rows=clip.frames
  return (rows[clamp(i,0,rows.length-1)].ms-rows[0].ms)/1000
 }
 function gnmPose(r){
  // Versuchsskalierung für den Ghoul. Beide Konturen mit derselben
  // Kontaktschwelle. OpenXR jaw_drop ist kein gemessener Gelenkwinkel.
  const round=clamp(3*(r.funnel+r.pucker))
  return {
   gap:clamp((r[gapKey]-2)*1.5,0,24),angle:clamp(1.35*r.jaw,0,.39),
   width:clamp(45*r.stretch-12*round,-15,12),round,corner:limit(22*r.corner,5),
   blink:clamp(r.blink),brow:limit(32*r.brow,7),
   chin:1,cheek:1,tilt:0,pitch:0,yaw:0,roll:0
  }
 }
 let displayed=-1,displayedKey
 function showGnm(i){
  if(displayed===i&&displayedKey===gapKey)return
  displayed=i
  displayedKey=gapKey
  const {frames,image}=gnm.lab,r=frames[i]
  const number=(v,n)=>v.toFixed(n).replace('.',',')
  $('#gnmTime').value=number(r.ms/1000,3)+' s'
  for(const [panel,col] of [['#gnm>div',0],['#glr',2],['#mp',1]]){
   const ctx=$(panel+' canvas').getContext('2d')
   ctx.drawImage(image,i%6*960+320*col,Math.floor(i/6)*140,320,140,0,0,320,140)
  }
  for(const key of ['glr','mp']){
   $('#'+key+' output').value=number(r[key],2)+' px'
   pressed($('#'+key),gapKey===key)
  }
 }
 function frame(take,t,interpolate=false){
  const clip=take.lab
  if(clip.gnm)return gnmPose(clip.frames[indexAt(clip,t)])
  const i=clamp(Math.floor(t*25+.00001),0,clip.D.length-1)
  const mode=clip.B?$('#driverMode').value:'D'
  const head=mode==='D'?clip.D[i]:clip.B[i]
  const rows=mode==='B'?clip.B:clip.D
  const p=transfer(rows[i],head,clip.mean)
  if(interpolate&&rows[i+1]){
   const next=transfer(rows[i+1],head,clip.mean),f=clamp(t*25-i)
   for(const key of ['angle','gap','width','round','tilt','corner'])p[key]+=f*(next[key]-p[key])
  }
  if(take.marks)p.code=lautRig.target(take,t).code
  return sampleHead(p,mode==='D'?clip.D:clip.B,t,true)
 }

 // Ohne Tonpuffer (Browserstimme) ähnliche gemessene Bewegungsabschnitte
 // anhand des geschätzten Öffnungsverlaufs suchen. Das ist keine Tonanalyse.
 function match(take){
  if(!studioMode||!library||take.frames||take.lab||!take.marks)return
  const n=Math.ceil(take.media.duration*25)
  const gaps=Array.from({length:n},(_,i)=>lautRig.target(take,i/25)[0]/(span/1.72))
  const result=Array.from({length:n},()=>new Float64Array(23))
  for(let t=-20;t<n;t+=20){
   let best=Infinity,index=0
   for(let j=0;j+41<=library.length;j+=2){
    let error=0
    for(let k=0;k<40;k+=2){
     const d=gaps[clamp(t+k,0,n-1)]-library[j+k][1]
     error+=d*d
    }
    if(error<best){best=error;index=j}
   }
   for(let k=0;k<40;k++){
    const row=result[t+k]
    if(!row)continue
    const weight=.5-.5*Math.cos(Math.PI*k/20)
    const src=library[index+k]
    for(let j=0;j<row.length;j++)row[j]+=src[j]*weight
   }
  }
  take.gestures=result.map((u,i)=>{
   const p=transfer(u,u,library.mean)
   const {angle,side,forward,cheeks,pitch,yaw,roll,brow}=p
   return {angle,side,forward,cheeks,pitch,yaw,roll,brow}
  })
 }
 function chart(clip){
  $('#transcript').hidden=!!clip
  $('#gapChart').hidden=!clip
  if(!clip)return
  const a=clip.gnm?clip.frames.map(r=>r.glr):clip.B.map(v=>v[1])
  const b=clip.gnm?clip.frames.map(r=>r.mp):clip.D.map(v=>v[1])
  const last=a.length-1,scale=42/Math.max(.15,...a,...b)
  $('#gapChart svg').setAttribute('aria-label',clip.gnm?'Lippenspalt in Pixeln · GNM und MediaPipe':'Lippenspalt im Video und aus dem Ton')
  for(const [id,rows] of [['#videoGap',a],['#audioGap',b]]){
   const line=rows.map((v,i)=>(1000*i/last).toFixed(2)+','+(44-v*scale).toFixed(2))
   $(id).setAttribute('d','M'+line.join('L'))
  }
  $('#gapChart svg').onclick=e=>{
   const rect=e.currentTarget.getBoundingClientRect()
   jump(timeAt(clip,Math.round(last*(e.clientX-rect.left)/rect.width)))
  }
 }
 function cursor(i,angle){
  if(!active.lab?.B&&!active.lab?.gnm)return
  const last=(active.lab.gnm?active.lab.frames:active.lab.D).length-1
  i=clamp(i,0,last)
  if(active.lab.gnm)showGnm(i)
  $('#playhead').setAttribute('transform','translate('+1000*i/last+' 0)')
  $('#labFrame').value='#'+i+' · Kiefer '+(angle*180/Math.PI).toFixed(1)+'°'
 }
 function sync(){
  const lab=active?.lab,compare=!!lab?.B
  const probe=!!lab?.gnm
  $('#reference').value=probe?gnm.key:compare?String(sources.indexOf(active)):''
  $('#driveSource').hidden=!compare
  $('#gnm').hidden=$('#gnmLegend').hidden=!probe
  $('#gapLegend').hidden=probe
  $('#hz').textContent=probe?'29,97 FPS':'25 FPS'
  chart(compare||probe?lab:null)
  $('#credits').hidden=!library&&!probe
  $('#labInfo').textContent=probe?'GNM · 60 Bilder. Kontur anklicken, um den Lippenspalt zu wechseln. Kiefer und Mimik bleiben bei GNM.':
   !library?'Lokale Labordaten fehlen. Die Grundbewegung bleibt verfügbar.':
   compare?({B:'Kopf und Mund aus der Aufnahme.',C:'Kopf aus Video, Mund und Kiefer aus Ton.',D:'Mund und Gesten aus Ton · '+encoder})[$('#driverMode').value]:
   lab?'Mund und Gesten aus Ton · '+encoder:
   active?.frames?'Gesichtsbewegung aus dem geladenen Video.':
   active?.aligned||active?.marks&&!active.voice?'Text am Ton ausgerichtet · Gesten aus der Kalibrierung.':'Textzeiten geschätzt · Gesten aus der Kalibrierung.'
 }
 async function load(){
  const select=$('#reference')
  select.replaceChildren(new Option('Studioaufnahme',''))
  try{
   const res=await fetch(folder+'motion.json')
   if(!res.ok)throw Error('Kein Export')
   const data=await res.json()
   if(data.fps!==25)throw Error('Bildrate')
   encoder=data.encoder
   const {mean,clips}=data.speakers.Diego
   library=clips[0].B
   library.mean=mean
   for(const [name,speaker] of Object.entries(data.speakers)){
    for(const lab of speaker.clips){
     const label=name+' · '+lab.label
     select.add(new Option(label,sources.length))
     sources.push({label,key:lab.audio.replace(/\.wav$/,''),lab:{...lab,mean:speaker.mean},url:folder+lab.audio})
    }
   }
   if(studioMode)for(const [i,take] of paarTest.entries()){
    const bytes=Uint8Array.from(atob(take.wav),c=>c.charCodeAt(0))
    const digest=await crypto.subtle.digest('SHA-256',bytes)
    const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
    const track=data.sentences.find(s=>s.hash===hash)
    if(track)sentences[i]={...track,mean}
   }
  }catch(e){console.warn('Schädellabor',e)}
  $('#gnmLink').hidden=true
  select.add(new Option(gnm.label,gnm.key))
  select.disabled=false
  $('#gnmSeal').onclick=()=>jump(timeAt(gnm.lab,7))
  $('#gnmOpen').onclick=()=>jump(timeAt(gnm.lab,47))
  for(const key of ['glr','mp'])$('#'+key).onclick=()=>{
   gapKey=key
   preview=null
   if(editing)configureRig.end()
   paint()
  }
  select.onchange=()=>{
   if(!select.value)return $('#takes button').click()
   return openClip(select.value===gnm.key?gnm:sources[+select.value])
  }
  $('#driverMode').onchange=()=>{
   preview=null
   if(editing)configureRig.end()
   sync()
   paint()
  }
 }
 function openClip(take,frameIndex=0){
  return run(async signal=>{
   if(take===gnm&&!take.wav)await loadGnm(signal)
   if(!take.media)await prepare(take,signal)
   signal.throwIfAborted()
   if(take===gnm){
    gapKey='glr'
    $('#recordings').hidePopover()
   }
   if(isNora)selectAvatar(false)
   activate(take)
   if(frameIndex>0)jump(timeAt(take.lab,Math.min(frameIndex,(take.lab.frames||take.lab.D).length-1)))
  }).finally(sync)
 }
 async function start(fallback){
  const params=new URLSearchParams(location.search)
  const key=params.get('aufnahme')??(params.size?'':'DiegoGNM')
  const take=[...sources,gnm].find(item=>item.key===key)
  if(!take)return fallback.click()
  for(const [key,selector] of [['modus','#driverMode'],['tempo','#speed']]){
   const value=params.get(key)
   const option=[...$(selector).options].find(o=>o.value===value)
   if(option)option.selected=true
  }
  if(params.get('skelett')==='1'&&!layers.rig)$('#skeleton').click()
  if(params.get('dehnung')==='1'&&!layers.strain)$('#strain').click()
  if(params.get('relief')==='1')$('#depthView').click()
  if(params.get('zoom')==='1')$('#zoom').click()
  const i=Number(params.get('bild'))
  await openClip(take,Number.isInteger(i)?i:0)
  if(!active){
   const message=statusNode.textContent
   await fallback.onclick()
   notice(message,true)
  }
  else if(params.has('kieferprobe')){
   const amount=Number(params.get('kieferprobe'))
   if(Number.isFinite(amount))previewJaw(clamp(amount,0,100))
  }
 }
 function teachers(){
  return sources.filter(t=>t.lab.letterTimes?.length).map(({key,lab})=>({
   key,marks:lab.letterTimes,rows:lab.B.map(u=>transfer(u,u,lab.mean))
  }))
 }
 return {load,start,frame,sync,match,sentences,cursor,teachers,indexAt,timeAt}
})()

// Zwei Halsglieder wie speech.neck, aber in den Ruhekoordinaten des Ghouls.
// Gewicht vom unteren Brustbein zum Schultergürtel. Im Porträt müssen
// der Metallrahmen und die Ecken auch bei maximalem Ausschlag ruhen.
function torsoWeights(x,y,head){
 const ease=t=>{const f=clamp(t);return f*f*(3-2*f)}
 const weight=ease((y-470)/210)*ease((1340-y)/465)*ease((490-Math.abs(x-561))/125)
 // Unter dem Kinn bleibt die Translation einheitlich. Sonst zieht die
 // Interpolation des bewegten Kiefernetzes den Schal seitlich mit.
 const side=x-561
 return {carry:Math.max(head,weight),spread:weight*Math.sign(side)*ease((Math.abs(side)-138)/163)}
}

// Modellierte Atmung und geringe Gewichtsverlagerung. Nur die Medienzeit
// bestimmt die Phase. Kein Impuls pro Silbe oder pro gezeichnetem Bild.
function torsoPose(p){
 if(p.breathFrom){
  const {clock,carry}=p.breathFrom
  const to=torsoPose({...p,breathFrom:null})
  const from=torsoPose({...p,breathFrom:null,bodyTime:clock})
  for(const key in to)to[key]+=carry*(from[key]-to[key])
  return to
 }
 const gain=p.torso||0,t=p.bodyTime||0
 const breath=p.breath??Math.sin(1.51*t+.28*Math.sin(.83*t))
 const lean=clamp(.65*p.yaw/.18+.35*p.roll/.105,-1,1)
 return {
  dx:gain*(6*lean+2.6*Math.sin(.94*t)),
  dy:gain*(2.5*clamp(p.pitch/.15,-1,1)-4.5*breath),
  widen:gain*1.9*breath,
  tilt:gain*(4*clamp(p.roll/.105,-1,1)+1.2*Math.sin(1.12*t))
 }
}

// Die Kalibrierung liefert Winkel für einen kürzeren Hebel. Gleicher
// vertikaler Kinnweg am Referenzpunkt, jetzt auf einem Kreisbogen.
// Der Abstand vom Gelenk bis zur Kinnfront in z entspricht einer
// Augenbreite des Referenzmodells (äußere Augenwinkel).
const jawReach=242
function jawRotation(source){
 if(!source)return 0
 const height=662-452
 const drop=124*Math.sin(source)-(height-.25*jawReach)*(1-Math.cos(source))
 const radius=Math.hypot(jawReach,height)
 return Math.asin(clamp((height+drop)/radius,-1,1))-Math.atan2(height,jawReach)
}

// Der Hals beginnt am bewegten Schultergürtel.
function skullRig(p,neckX,neckY,left,leftY,right,rightY){
 const {pitch,yaw,roll,jawAngle}=p
 const pivot=[neckX,neckY-190,16]
 function rotate(x,y,z,f){
  const a=x*Math.cos(yaw*f)+z*Math.sin(yaw*f)
  const d=z*Math.cos(yaw*f)-x*Math.sin(yaw*f)
  const b=y*Math.cos(pitch*f)+d*Math.sin(pitch*f)
  const c=Math.cos(roll*f),s=Math.sin(roll*f)
  return [a*c-b*s,a*s+b*c,d*Math.cos(pitch*f)-y*Math.sin(pitch*f)]
 }
 const torso=torsoPose(p)
 const {dx,dy,widen,tilt}=torso
 const root=[561+dx,866+dy,0]
 const shoulders=[-1,1].map(side=>[root[0]+side*(301+widen),root[1]-51+side*tilt,0])
 const sternum=[561,1340,0]
 const add=(a,b)=>a.map((v,i)=>v+b[i])
 const mid=add(root,rotate(neckX-561,neckY-866,0,.25))
 const top=add(mid,rotate(0,-190,16,.55))
 const head=([x,y,z])=>add(top,rotate(x-pivot[0],y-pivot[1],z-pivot[2],1))
 // Im Kopfkoordinatensystem zeigt y nach unten, z zum Betrachter.
 // Im Schnitt senkrecht zur Achse drehen. Die Achse darf im Rig schräg
 // liegen. Ein eigener Seitentrack verschiebt bei Bedarf beide Gelenke.
 const chinZ=172*(p.shape?.curve??100)/100,hingeZ=chinZ-jawReach
 const span=Math.hypot(right-left,rightY-leftY)
 const nx=span?(leftY-rightY)/span:0,ny=span?(right-left)/span:1
 const sin=Math.sin(jawAngle),loss=1-Math.cos(jawAngle)
 const slide=p.jawSide||0
 function rotateJaw(v,weight,depthWeight=weight){
  const down=(v.rx-left)*nx+(v.ry-leftY)*ny,front=v.tz-hingeZ
  const lift=front*sin-down*loss
  v.tx+=weight*(slide+nx*lift)
  v.ty+=weight*ny*lift
  v.tz-=depthWeight*(down*sin+front*loss)
 }
 function mandible([x,y,z]){
  const v={rx:x,ry:y,tx:x,ty:y,tz:z}
  rotateJaw(v,1)
  return [v.tx,v.ty,v.tz]
 }
 const angleZ=hingeZ+.4*jawReach
 const restJaw=[[left,leftY,hingeZ],[left+37,575,angleZ],[561,662,chinZ],
  [right-37,575,angleZ],[right,rightY,hingeZ]]
 const jaw=restJaw.map(mandible)
 const incisor=[561,579,chinZ+8]
 const teeth=[[561,576,chinZ+11],mandible(incisor)]
 // Lokale Achsen der Zahnflächen. Der gesamte untere Bogen erhält
 // dieselbe Rotation und Seitverschiebung wie die Kinnplatte.
 const dentalPlanes=[
  [teeth[0],[577,576,chinZ+11],[561,592,chinZ+11]],
  [teeth[1],mandible([577,579,incisor[2]]),mandible([561,595,incisor[2]])]
 ]
 const motion=[slide,jaw[2][1]-662,jaw[2][2]-chinZ]
 const toothDrop=teeth[1][1]-579,toothDepth=teeth[1][2]-(chinZ+8)
 return {pivot,top,torso,shoulders,sternum,neck:[root,mid,top],head,restJaw,jaw,teeth,dentalPlanes,motion,hingeZ,rotateJaw,toothDrop,toothDepth}
}

// Kleine lineare Ausgabeneuronen pro Lautgruppe und gerichtetem Übergang.
// Sie lernen die Zielwerte am Anfang und Ende aus der gemessenen B-Spur.
// Die Mittelwerte lassen sich mit einem weiteren Clip online aktualisieren.
const articulation=(()=>{
 const axes=['pitch','yaw','roll']
 const cache=new WeakMap()
 const near=(a,b)=>a&&b&&b.at-a.at<=.32
 function track(marks){
  if(cache.has(marks))return cache.get(marks)
  const phones=lautRig.phonemes(marks)
  const words=[]
  for(let i=0;i<marks.length;i++){
   if(marks[i][1]==='|'||i&&marks[i-1][1]!=='|')continue
   let j=i
   while(marks[j+1]&&marks[j+1][1]!=='|')j++
   const start=marks[i][0],end=marks[j][0]
   const pause=i===0||start-marks[i-2]?.[0]>.32
   words.push({start,key:(pause?'P':'W')+(end-start>.28?'L':'S')})
  }
  const value={phones,words}
  cache.set(marks,value)
  return value
 }
 const blend=(a,b,w)=>a.map((x,j)=>x+(b[j]-x)*w)
 function empty(){return {clips:[],single:{},pairs:{},rhythm:{}}}
 function learn(model,{key,marks,rows}){
  if(model.clips.includes(key))return false
  const {phones,words}=track(marks)
  const row=t=>rows[Math.round(t*25)]
  const targets=phones.map(p=>{
   const r=row(p.at)
   return r?[clamp(r.gap,0,24),clamp(r.width,-15,12),clamp(r.angle,0,.39)]:null
  })
  if(targets.filter(Boolean).length<2)return false
  function update(group,id,y){
   const unit=group[id]??={n:0,w:y.map(()=>0)}
   unit.w=blend(unit.w,y,1/++unit.n)
  }
  phones.forEach((p,i)=>{
   const next=phones[i+1]
   if(!targets[i])return
   update(model.single,p.code,targets[i])
   if(near(p,next)&&targets[i+1])
    update(model.pairs,p.code+next.code,[...targets[i],...targets[i+1]])
  })
  // Kurze Abweichung vom lokalen Trend um Wortanfänge. Eine dauerhafte
  // Schiefhaltung des Sprechers darf kein Merkmal eines Wortes werden.
  for(const {start,key} of words){
   const a=row(start-.2),b=row(start+.48)
   if(!a||!b)continue
   const samples=Array.from({length:16},(_,i)=>row(start+(i-4)/25))
   if(samples.some(r=>!r))continue
   update(model.rhythm,key,samples.flatMap((r,i)=>axes.map(k=>
    r[k]-a[k]-(b[k]-a[k])*(i+1)/17)))
  }
  learnRates(model,rows)
  model.clips.push(key)
  return true
 }
 function gesture(model,words,t){
  const out=[0,0,0]
  let total=0
  for(const {start,key} of words){
   const x=(t-start)*25+5,unit=model.rhythm[key]
   if(x<=0||x>=17||!unit)continue
   const i=Math.floor(x),k=Math.sin(Math.PI*x/17)**2
   total+=k
   for(let j=0;j<3;j++){
    const a=unit.w[(i-1)*3+j]||0,b=unit.w[i*3+j]||0
    out[j]+=k*(a+(b-a)*(x-i))*unit.n/(unit.n+5)
   }
  }
  return out.map(v=>clamp(v/Math.max(1,total),-.07,.07))
 }
 function predict(model,marks,t,usePairs=true){
  const {phones}=track(marks)
  let l=-1,r=phones.length
  while(l+1<r){
   const m=(l+r)>>1
   if(phones[m].at<=t)l=m
   else r=m
  }
  const a=phones[l],b=phones[r]
  if(!near(a,b))return null
  function target(i){
   const p=phones[i],prev=phones[i-1],next=phones[i+1],single=model.single[p.code]
   if(!single)return null
   const incoming=usePairs&&near(prev,p)&&model.pairs[prev.code+p.code]
   const outgoing=usePairs&&near(p,next)&&model.pairs[p.code+next.code]
   // Seltene Paare zur Einzelgruppe hin gewichten. Der gemeinsame Knoten
   // hat von beiden Seiten denselben Wert, auch beim Rückwärtsspulen.
   return single.w.map((v,j)=>{
    let sum=6*v,count=6
    for(const [unit,offset] of [[incoming,3],[outgoing,0]]){
     if(!unit)continue
     const w=Math.min(18,unit.n)
     sum+=w*unit.w[j+offset]
     count+=w
    }
    return sum/count
   })
  }
  const from=target(l),to=target(r)
  if(!from||!to)return null
  const k=clamp((t-a.at)/Math.max(.001,b.at-a.at))
  const id=a.code+b.code
  // Am Rand eines erkannten Abschnitts in 60 ms weich übergeben.
  let start=l,end=r
  while(start>0&&t-phones[start].at<.06&&near(phones[start-1],phones[start])&&model.single[phones[start-1].code])start--
  while(end+1<phones.length&&phones[end].at-t<.06&&near(phones[end],phones[end+1])&&model.single[phones[end+1].code])end++
  const fade=clamp(Math.min(t-phones[start].at,phones[end].at-t)/.06)
  return {id,n:model.pairs[id]?.n||0,fade,y:blend(from,to,k*k*(3-2*k))}
 }
 function apply(model,take,p,t,head=false,usePairs=true,goal=lautRig.target(take,t)){
  const hit=predict(model,take.marks,t,usePairs)
  // Die Wangen folgen in der ganzen Äußerung der lokalen Mechanik.
  // Kein Umschalten zwischen Videozielen und Muskeln an jeder Wortgrenze.
  p.cheeks=null
  if(hit&&goal.phase!=='Sprechpause'&&goal.code!=='X'){
   const [gap,width,angle]=hit.y
   const weight=.72*hit.fade
   // Lippenkontakt hat Vorrang. Kurz vor dem Verschluss läuft auch der
   // gelernte Anteil gegen null. Die Kieferachse bleibt unabhängig.
   const lip=clamp(goal[0]/3)
   p.gap=goal[0]===0?0:p.gap+weight*(gap*lip-p.gap)
   p.width+=weight*(width-p.width)
   p.angle=(p.angle??goal[0]*.009)*(1-weight)+angle*weight

  }else if(goal[0]===0)p.gap=0
  if(head){
   const motion=gesture(model,track(take.marks).words,t)
   axes.forEach((k,i)=>p[k]=motion[i])
  }
  return hit
 }
 // Alle Clips haben 25 Hz und dieselben, am Augenabstand normierten
 // Kanäle. Je Clip das 95. Perzentil statt einzelner Tracking-Ausreißer
 // übernehmen. Lücken nicht als besonders schnelle Bewegung zählen.
 const channels=['gap','width','round','corner','angle']
 function learnRates(model,rows){
  const rates=model.rates??={}
  for(const key of channels){
   const steps=[]
   for(let i=1;i<rows.length;i++){
    const d=Math.abs(rows[i]?.[key]-rows[i-1]?.[key])
    if(Number.isFinite(d))steps.push(d)
   }
   if(steps.length<25)continue
   const speed=steps.sort((a,b)=>a-b)[Math.floor(.95*(steps.length-1))]
   if(!speed)continue
   const rate=rates[key]??={n:0,step:0}
   rate.step+=(speed-rate.step)/++rate.n
  }
 }

 // Auf der Medienzeit arbeiten, nie ein vorheriges Bild überblenden.
 // Vor- und Rücklauf begrenzen die Geschwindigkeit ohne den ganzen Mund
 // hinter dem Ton herzuziehen. Die Lippennaht bleibt beim exakten Ziel.
 const curves=new WeakMap()
 function prepare(model,take){
  const hz=50,dt=1/hz
  const n=Math.ceil((take.marks.at(-1)[0]+.6)*hz)+1
  const rows=Array.from({length:n},(_,i)=>{
   const t=i*dt,goal=lautRig.target(take,t)
   const [,width,round,corner]=goal.pose
   const p=take.lab?schaedel.frame(take,t):{gap:goal[0],width:(width-98)*.68,round:round/100,corner,angle:goal[0]*.009}
   apply(model,take,p,t,false,true,goal)
   return p
  })
  // Auch ein sehr kurzer Kontakt soll bei 25 Hz mindestens ein Bild
  // erreichen. Bei exakt halbem Abstand gilt das spätere Bild.
  for(const {at,code} of track(take.marks).phones){
   if('MBP'.includes(code))rows[clamp(Math.round(at*25)*2,0,n-1)].gap=0
  }
  const paths={}
  for(const key of channels){
   const target=rows.map(p=>p[key]),limited=target.slice(),skin=[]
   const step=(model.rates?.[key]?.step??Infinity)*25/hz
   let f=target[0],b=target[n-1]
   for(let i=0;i<n;i++){
    f=key==='gap'?Math.min(target[i],f+step):clamp(target[i],f-step,f+step)
    limited[i]=f
   }
   for(let i=n-1;i>=0;i--){
    b=key==='gap'?Math.min(target[i],b+step):clamp(target[i],b-step,b+step)
    limited[i]=key==='gap'?Math.min(limited[i],b):(limited[i]+b)/2
   }
   // Nur passives Gewebe trägt Restspannung. Die hier gewählten
   // Zeitkonstanten sind Modellannahmen, keine gelernten Materialwerte.
   let x=limited[0]
   for(const v of limited){
    const relax=x*v>=0&&Math.abs(v)<Math.abs(x)
    x+=(v-x)*(1-Math.exp(-dt/(relax ? .105 : .055)))
    skin.push(x)
   }
   paths[key]={limited,skin}
  }
  return {model,count:model.clips.length,marks:take.marks,hz,n,paths}
 }
 function soften(model,take,p,t){
  let track=curves.get(take)
  if(track?.model!==model||track.count!==model.clips.length||track.marks!==take.marks){
   track=prepare(model,take)
   curves.set(take,track)
  }
  const pos=clamp(t*track.hz,0,track.n-1),i=Math.floor(pos),j=Math.min(i+1,track.n-1)
  const at=a=>a[i]+(a[j]-a[i])*(pos-i)
  const tissue=p.tissue={}
  for(const key of channels){
   const {limited,skin}=track.paths[key]
   if(key==='gap')p.gap=p.gap===0?0:at(limited)
   else if(key==='angle')p.angle=(at(limited)+at(skin))/2
   else p[key]=at(limited)
   if(key!=='angle')tissue[key]=at(skin)
  }
  // Keine seitliche Kieferbewegung aus einem fremden Vergleichswort.
  if(!take.lab)p.side=p.forward=0
 }
 // Zeitfenster je Artikulator, nach dem Lernmodell. Alle Ziele hängen nur
 // von der Tonzeit ab, damit A/B, Einzelbild und Rückwärtsspulen übereinstimmen.
 function anticipate(section,t,p,contact=false){
  const {phones}=track(section.marks)
  const smooth=x=>clamp(x)**2*(3-2*clamp(x))
  let round=0,spread=0,narrow=0,seal=0,open=0,jaw=0,influence=0
  let labial=0,shortVowel=0,limit=24
  for(let i=0;i<phones.length;i++){
   const {at,code,ipa}=phones[i]
   if(!ipa||Math.abs(t-at)>.19)continue
   // Beim gekürzten Satzanfang ist kein Bild vor Abschnittszeit null verfügbar.
   const dt=t-(contact?Math.max(0,at):at)
   const window=(lead,tail)=>smooth(1-Math.abs(dt)/(dt<0?lead:tail))
   if('MBP'.includes(code)){
    // Je größer der Spalt, desto früher muss die Schließung beginnen.
    // 20 ms Kontakt beidseitig sichern ein Bild bei 25 Hz.
    if(contact&&dt<0){
     limit=Math.min(limit,24*smooth((-dt-.020)/.078))
     seal=Math.max(seal,smooth((.044+dt)/.024))
    }else seal=Math.max(seal,smooth((.048-Math.abs(dt))/.026))
    continue
   }
   if('ʃʒ'.includes(ipa)){
    const k=window(.11,.085)
    round=Math.max(round,.57*k)
    narrow=Math.max(narrow,.86*k)
   }else if('szçfv'.includes(ipa)){
    const k=window(.075,.06)
    narrow=Math.max(narrow,('fv'.includes(ipa)?1:.72)*k)
    if(contact&&'fv'.includes(ipa))labial=Math.max(labial,k)
    if(ipa==='ç')spread=Math.max(spread,.6*k)
   }
   if(!'AEIOU'.includes(code))continue
   const [height,,curl]=lautRig.profile(code)
   const amount='yʏøœ'.includes(ipa)?.73:curl/100
   const lead=window(.185,.10)
   round=Math.max(round,amount*lead)
   if('iɪeɛ'.includes(ipa))spread=Math.max(spread,window(.14,.08))
   // Ein reduziertes e braucht weniger Kieferweg als der offene Vokal.
   const size='əɐ'.includes(ipa)?.28:height/100
   const k=window(.093,.115)
   jaw=Math.max(jaw,size*k)
   influence=Math.max(influence,k)
   open=Math.max(open,size*window(.062,.075))
   // Ein vorgezogenes P oder B kann praktisch auf das Vokalziel fallen.
   // Dann den Vokal früher zeigen, ohne den Verschluss zu verschieben.
   const next=phones[i+1]
   if(contact&&next&&'MBP'.includes(next.code)&&next.at-at<.065){
    const peak=Math.max(at-.04,Math.min(at,next.at-.052))
    const weight=smooth((.065-(next.at-at))/.035)
    shortVowel=Math.max(shortVowel,weight*size*13*smooth(1-Math.abs(t-peak)/.058))
   }
  }
  p.round=Math.max(p.round,round)
  p.width+=(5*spread-10*round-p.width)*.68*Math.max(round,spread)
  const gap=p.gap
  if(gap>0){
   const vowel=gap+Math.max(0,open*19-gap)*.7
   p.gap=(vowel+(Math.min(3,vowel)-vowel)*narrow)*(1-seal)
  }
  if(contact){
   p.labiodental=labial*(1-seal)
   p.gap=Math.min(limit,Math.max(p.gap,shortVowel*(1-seal)*(1-narrow)))
  }
  const angle=p.angle??gap*p.chin*.009
  p.angle=angle*(1-.5*influence)+.105*jaw
 }
 // E und F. Die fertigen Lautziele treiben gedämpfte Federn. F hat
 // zusätzlich eine Luftkammer. Modellgrößen, keine Messwerte in Pascal.
 // Festes Zeitraster je Sprachabschnitt, unabhängig von der Bildrate.
 const elasticCurves=new WeakMap(),hz=200
 function elasticTrack(section,model,soft){
  const n=Math.ceil((section.marks.at(-1)[0]+.45)*hz)+1
  const rows=Array.from({length:n},(_,i)=>{
   const t=i/hz,p=speechPose(section,t)
   if(model){
    apply(model,section,p,t)
    if(soft)soften(model,section,p,t)
   }
   anticipate(section,t,p,true)
   return p
  })
  // P und B verwenden den Druck des Lautprofils. M bleibt entlüftet.
  const supply=new Float32Array(n)
  for(const {at,code} of track(section.marks).phones){
   if(!'PB'.includes(code))continue
   const force=lautRig.profile(code)[7]/100,mid=Math.max(0,at)
   for(let i=Math.max(0,Math.floor((mid-.06)*hz));i<n&&i/hz<mid+.028;i++){
    supply[i]=Math.max(supply[i],force*clamp((i/hz-mid+.06)/.03))
   }
  }
  // Einheitsmasse, kritische Dämpfung. Exakter Schritt bei konstantem
  // Ziel. Der Vorgriff gleicht die Verzögerung bei langsamer Bewegung aus.
  function spring(x,w){
   let v=0
   const decay=Math.exp(-w/hz)
   return target=>{
    const d=x-target,b=v+w*d
    x=target+(d+b/hz)*decay
    v=(v-w*b/hz)*decay
    return x
   }
  }
  const paths={}
  for(const key of channels){
   const w=key==='gap'?55:key==='angle'?43:48
   const step=spring(rows[0][key],w),advance=Math.round(2*hz/w)-1
   paths[key]=rows.map((_,i)=>step(rows[Math.min(n-1,i+advance)][key]))
  }
  // Verschluss als einseitige mechanische Grenze. Von der Naht aus
  // in beide Richtungen höchstens 210 Einheiten/s zulassen.
  const gap=paths.gap
  for(let i=0;i<n;i++){
   // Auch die letzten Zehntel vor der Berührung sind schon Kontakt.
   // Das Federmodell darf die Naht hier nicht frühzeitig aufziehen.
   gap[i]=Math.min(gap[i],Math.max(0,rows[i].gap-.35)*1.6)
   gap[i]=Math.min(gap[i],i?gap[i-1]+210/hz:3*rows[i].labiodental)
  }
  for(let i=n-2;i>=0;i--)gap[i]=Math.min(gap[i],gap[i+1]+210/hz)
  // Geschwindigkeitswechsel abrunden. Der Kern des Verschlusses bleibt.
  const aperture=gap.map((g,i)=>(6*g+4*((gap[i-1]??g)+(gap[i+1]??g))+
   (gap[i-2]??g)+(gap[i+2]??g))/16)
  paths.gap=aperture
  const push=spring(0,85),edge=spring(aperture[0],95)
  let air=0
  paths.pressure=[]
  paths.bulge=[]
  paths.flank=[]
  for(let i=0;i<n;i++){
   const g=aperture[i],seal=clamp(1-g/3)
   const inlet=supply[i]*seal
   // Relaxation auf den Versorgungsdruck, Entlüftung durch den Spalt.
   const fill=inlet>0?60:0,loss=9+115*(1-seal)+(inlet?0:24)
   const equilibrium=inlet*fill/(fill+loss)
   air=equilibrium+(air-equilibrium)*Math.exp(-(fill+loss)/hz)
   paths.pressure.push(air)
   paths.bulge.push(push(air))
   paths.flank.push(edge(g))
  }
  // Der Seitenschub hat mehr Trägheit als die Lippen. Beim Schließen
  // sinkt die Spannung langsamer. Die Bahn bleibt unabhängig vom Abspieltempo.
  const glide=spring(0,29)
  let tension=0
  paths.jawPull=aperture.map(g=>{
   const target=clamp((g-2)/12)
   tension+=(target-tension)*(target>tension?.28:.074)
   return glide(tension)
  })
  // Zwei getrennte Anregungen für E/F. Eine Änderung der Öffnung zieht
  // die Haut mit, statische Posen erzeugen keine dauernde Schwingung.
  // Leicht unterkritisch gedämpfte Kette, symplektischer Schritt bei 200 Hz.
  function resonator(w){
   let x=0,v=0
   return target=>{
    v+=(w*w*(target-x)-1.32*w*v)/hz
    x+=v/hz
    return x
   }
  }
  function propagate(input){
   const rest=spring(0,20),near=resonator(66),far=resonator(37),chin=resonator(53)
   const cheek=[]
   return input.map((value,i)=>{
    const impulse=value-rest(value)
    const a=near(impulse)
    // Die Welle braucht zusätzlich 20 ms bis zur oberen Wange.
    cheek.push(a)
    return [a,far(cheek[i-4]??0),chin(impulse)]
   })
  }
  const motion=propagate(aperture.map((g,i)=>g/22+paths.angle[i]*2-.22*paths.round[i]))
  const breath=propagate(paths.bulge)
  return {paths,motion,breath,n,model,count:model?.clips.length,soft,marks:section.marks}
 }
 function elastic(section,t,p,model,soft,pressure){
  let curve=elasticCurves.get(section)
  if(!curve||curve.marks!==section.marks||curve.model!==model||
     curve.count!==model?.clips.length||curve.soft!==soft){
   curve=elasticTrack(section,model,soft)
   elasticCurves.set(section,curve)
  }
  const pos=clamp(t*hz,0,curve.n-1),i=Math.floor(pos),j=Math.min(i+1,curve.n-1)
  for(const [key,a] of Object.entries(curve.paths))p[key]=a[i]+(a[j]-a[i])*(pos-i)
  const wave=k=>curve.motion[k].map((x,d)=>x+(pressure?curve.breath[k][d]:0))
  const a=wave(i),b=wave(j)
  p.wave=a.map((x,d)=>x+(b[d]-x)*(pos-i))
  if(!pressure)p.bulge=p.pressure=0
  // Erst wenn die Naht freigegeben wird, unterstützt der Restdruck
  // die Öffnung. Der Zahnkontakt bei F/W behält Vorrang.
  const opening=clamp((p.gap-p.flank)/2)
  p.gap+=p.pressure*4*opening*clamp(p.gap/4)*(1-p.labiodental)
  p.gap+=(Math.min(p.gap,3)-p.gap)*p.labiodental
 }
 return {empty,learn,predict,apply,track,gesture,learnRates,soften,anticipate,elastic}
})()
