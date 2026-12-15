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
 function frame(take,t){
  const clip=take.lab
  const i=clamp(Math.floor(t*25+.00001),0,clip.D.length-1)
  const mode=clip.B?$('#driverMode').value:'D'
  const head=mode==='D'?clip.D[i]:clip.B[i]
  const p=transfer(mode==='B'?clip.B[i]:clip.D[i],head,clip.mean)
  if(take.marks)p.code=lautRig.target(take,t).code
  return sampleHead(p,mode==='D'?clip.D:clip.B,t,true)
 }

 // Ohne Tonpuffer (Browserstimme) ähnliche gemessene Bewegungsabschnitte
 // anhand des geschätzten Öffnungsverlaufs suchen. Das ist keine Tonanalyse.
 function match(take){
  if(!library||take.frames||take.lab||!take.marks)return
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
  const last=clip.D.length-1
  const scale=42/Math.max(.15,...clip.B.map(v=>v[1]),...clip.D.map(v=>v[1]))
  for(const [id,rows] of [['#videoGap',clip.B],['#audioGap',clip.D]]){
   const line=rows.map((v,i)=>(1000*i/last).toFixed(2)+','+(44-v[1]*scale).toFixed(2))
   $(id).setAttribute('d','M'+line.join('L'))
  }
  $('#gapChart svg').onclick=e=>{
   const rect=e.currentTarget.getBoundingClientRect()
   jump(Math.round(last*(e.clientX-rect.left)/rect.width)/25)
  }
 }
 function cursor(i,angle){
  if(!active.lab?.B)return
  const last=active.lab.D.length-1
  i=clamp(i,0,last)
  $('#playhead').setAttribute('transform','translate('+1000*i/last+' 0)')
  $('#labFrame').value='#'+i+' · Kiefer '+(angle*180/Math.PI).toFixed(1)+'°'
 }
 function sync(){
  const lab=active?.lab,compare=!!lab?.B
  $('#reference').value=compare?String(sources.indexOf(active)):''
  $('#driveSource').hidden=!compare
  chart(compare?lab:null)
  $('#credits').hidden=!library
  $('#labInfo').textContent=!library?'Lokale Labordaten fehlen. Die Grundbewegung bleibt verfügbar.':
   compare?({B:'Kopf und Mund aus der Aufnahme.',C:'Kopf aus Video, Mund und Kiefer aus Ton.',D:'Mund und Gesten aus Ton · '+encoder})[$('#driverMode').value]:
   lab?'Mund und Gesten aus Ton · '+encoder:
   active?.frames?'Gesichtsbewegung aus dem geladenen Video.':
   active?.aligned?'Text am Ton ausgerichtet · Gesten aus der Kalibrierung.':'Textzeiten geschätzt · Gesten aus der Kalibrierung.'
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
   for(const [i,take] of paarTest.entries()){
    const bytes=Uint8Array.from(atob(take.wav),c=>c.charCodeAt(0))
    const digest=await crypto.subtle.digest('SHA-256',bytes)
    const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
    const track=data.sentences.find(s=>s.hash===hash)
    if(track)sentences[i]={...track,mean}
   }
   select.disabled=false
  }catch(e){console.warn('Schädellabor',e)}
  select.onchange=()=>{
   if(!select.value)return $('#takes button').click()
   return openClip(sources[+select.value])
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
   if(!take.media)await prepare(take,signal)
   signal.throwIfAborted()
   if(isNora)selectAvatar(false)
   activate(take)
   if(frameIndex>0)jump(Math.min(frameIndex,take.lab.D.length-1)/25)
  }).finally(sync)
 }
 async function start(fallback){
  const params=new URLSearchParams(location.search)
  const take=sources.find(item=>item.key===params.get('aufnahme'))
  if(!take)return fallback.click()
  for(const [key,selector] of [['modus','#driverMode'],['tempo','#speed']]){
   const value=params.get(key)
   const option=[...$(selector).options].find(o=>o.value===value)
   if(option)option.selected=true
  }
  if(params.get('skelett')==='1'&&!layers.rig)$('#skeleton').click()
  if(params.get('zoom')==='1')$('#zoom').click()
  const i=Number(params.get('bild'))
  await openClip(take,Number.isInteger(i)?i:0)
  if(!active)fallback.click()
 }
 return {load,start,frame,sync,match,sentences,cursor}
})()

// Zwei Halsglieder wie speech.neck, aber in den Ruhekoordinaten des Ghouls.
// Der Schädel dreht sich am Ende der Kette. Die Schulterbasis bleibt fest.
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
 const root=[561,866,0]
 const add=(a,b)=>a.map((v,i)=>v+b[i])
 const mid=add(root,rotate(neckX-root[0],neckY-root[1],0,.25))
 const top=add(mid,rotate(0,-190,16,.55))
 const head=([x,y,z])=>add(top,rotate(x-pivot[0],y-pivot[1],z-pivot[2],1))
 const c=Math.cos(jawAngle),s=Math.sin(jawAngle)
 const slideX=p.jawSide,slideY=242*.25*(1-c),slideZ=p.jawForward+242*.75*(1-c)
 const hingeZ=48,axisY=(leftY+rightY)/2
 // Haut und Knochen benutzen dieselbe Gelenkachse und Translation.
 // Am Kinn folgt das Gewebe der Knochenfläche unter der Porträttextur.
 function jawMotion(y,z,out){
  const dy=y-axisY,dz=z-hingeZ
  out[0]=slideX
  out[1]=slideY+(c-1)*dy+s*dz
  out[2]=slideZ-s*dy+(c-1)*dz
  return out
 }
 function mandible([x,y,z]){
  return add([x,y,z],jawMotion(y,z,[]))
 }
 const jaw=[[left,leftY,hingeZ],[left+27,575,68],[561,662,172],
  [right-27,575,68],[right,rightY,hingeZ]].map(mandible)
 const teeth=[[561,573,183],mandible([561,579,180])]
 return {pivot,top,neck:[root,mid,top],head,jaw,teeth,jawMotion,slideX,slideY,slideZ,hingeZ}
}
