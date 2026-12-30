// Die Augen fixieren zuerst. Kopf und Hals folgen mit eigener Zeitkonstante.
// Der Verlauf bleibt auch beim Wechsel der Audiozeit für Haar und Kragen erhalten.
function createAttention(){
 let last=0,seen=-Infinity,since=null,target=null,history=[]
 const pose={x:0,y:0,yaw:0,pitch:0,weight:0,left:0,right:0,lid:0,lift:0}
 const fresh=now=>now-seen<480
 return {
  face(point,now){
   if(!point)return
   if(!fresh(now))since=now
   seen=now
   target=point
  },
  present(now){return fresh(now)&&now-since>=650},
  absent(now){return now-seen>1300},
  reset(){
   since=null
   seen=-Infinity
   last=0
   target=null
   history=[]
   for(const k in pose)pose[k]=0
  },
  frame(now,listen=false){
   const dt=Math.min(100,Math.max(0,now-last))
   last=now
   const aim=fresh(now)?target:null
   const approach=(k,x,t)=>pose[k]+=(x-pose[k])*(1-Math.exp(-dt/t))
   approach('weight',aim?1:0,aim?120:320)
   const feeling=listen&&aim&&this.companion?.moodAt(now)
   const profile=feeling&&Object.values(actingProfiles).find(p=>p.name.toLowerCase()===feeling)
   for(const key of ['left','right','lid','lift'])approach(key,profile?.[key]||0,profile?420:190)
   approach('yaw',pose.x*.105,285)
   approach('pitch',pose.y*.067,335)
   approach('x',aim?.x||0,aim?78:290)
   approach('y',aim?.y||0,aim?100:290)
   if(now-(history.at(-1)?.now??-Infinity)>=12){
    history.push({now,yaw:pose.yaw,pitch:pose.pitch})
    while(history.length>2&&history[1].now<now-1050)history.shift()
   }
   return pose
  },
  follow(p,delay=0){
   const past=delay?history.findLast(v=>v.now<=last-delay*1000)||history[0]:pose
   if(!past)return
   p.yaw+=past.yaw
   p.pitch+=past.pitch
   p.roll+=past.yaw*.11
   p.parallax=past
  }
 }
}

// Kein Rückstau von Kamerabildern während der Sprachsynthese.
function openEyeWorker(current){
 return new Promise((resolve,reject)=>{
  const worker=current.worker=new Worker('blick-worker.js?v=1')
  const fail=()=>reject(Error('Lokales Gesichtsmodell konnte nicht starten.'))
  const timeout=setTimeout(fail,18000)
  current.cancelStart=()=>{clearTimeout(timeout);resolve(null)}
  worker.onerror=fail
  worker.onmessage=e=>{
   clearTimeout(timeout)
   if(e.data==='bereit')resolve(worker)
   else fail()
  }
  worker.postMessage(null)
 })
}
