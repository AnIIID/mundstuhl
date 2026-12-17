import assert from 'node:assert/strict'

// Perspektive der gespeicherten Kamera, Brennweite 68 mm, vertikales Bildfeld 24 mm.
// Die Porträtkoordinaten bezeichnen den neutralen Ausdruck der fertigen Figur.
export function projection(positions,focus){
 return i=>{
  const k=3*i,s=1402*68/24/(1.82-positions[k+2])
  return [561+s*positions[k],701-s*(positions[k+1]-focus)]
 }
}

// Die Anfasser bleiben in Humanoits Precision-Ebene editierbar. Der Abstand
// ihres Wirkungsbereichs wird im unverformten Kopf in Millimetern gemessen.
export function sculpt(body,positions,focus,points){
 const project=projection(positions,focus)
 const surface=[]
 for(let id=0;id<24049;id++){
  const [x,y,z]=Array.from(body.anchor.subarray(id*3,id*3+3),v=>v*1000)
  if(z>67&&y>1510)surface.push({id,x,y:y-1600,z,uv:project(id)})
 }
 function nearest(x,y,match,coords){
  let best=Infinity,chosen
  for(const p of surface){
   if(!match(p))continue
   const [u,v]=coords(p),d=(u-x)**2+(v-y)**2
   if(d<best){best=d;chosen=p}
  }
  assert.ok(chosen&&best<150,`Kein Hautpunkt bei ${x},${y}`)
  return chosen.id
 }
 function pin(u,v,z,r,dx=0,dy=0){
  const id=nearest(u,v,p=>p.z>78,p=>p.uv)
  points[id]=[dx,dy,z,r]
 }
 // Die Narbe folgt der unregelmäßigen Kante, an beiden Seiten wölbt
 // sich festes Gewebe. Falten verlaufen versetzt quer über die Stirn.
 for(const [x,y,d] of [[504,351,1.1],[523,330,1.7],[541,320,2],[556,325,1.8],[576,316,2.7],
  [595,303,2.3],[612,288,2.1],[628,271,2.5],[643,252,1.9],[654,232,1.3]]){
  pin(x,y,-d,12)
  pin(x+5,y+10,.56*d,12)
  pin(x-5,y-11,.33*d,12)
 }
 for(const [x,y] of [[470,301],[488,304],[506,304],[524,300],[545,295],[567,287],[587,280],[607,270],
  [491,276],[519,276],[547,271],[571,267],[634,305],[655,298],[676,295],[692,304]]){
  pin(x,y,-1.05,11)
  pin(x,y-9,.91,12)
 }
 for(const s of [-1,1]){
  const xy=(x,y,d,r,dx=0,dy=0)=>pin(561+s*x,y,d,r,dx*s||0,dy)
  xy(13,362,2.15,16,.5,-1)
  xy(30,365,3.7,19,.3,-1.1)
  xy(55,352,2.7,19)
  xy(87,352,3.6,20,0,-.8)
  xy(115,354,2.3,18)
  xy(135,373,1.5,17)
  xy(73,374,-1.2,12)
  xy(117,376,-1.1,13)
  xy(46,416,-1.85,13)
  xy(64,431,-2.5,14)
  xy(91,438,-1.4,16)
  xy(112,435,-1.5,14)
  xy(88,446,1.5,14)
  xy(125,450,1.55,18)
  for(const [x,y] of [[101,567],[104,542],[113,522],[126,506],[137,489],[144,475]]){
   xy(x,y,-4.8,16,-.55)
   xy(x+11,y+2,1.65,14)
  }
  xy(119,553,-3.6,12)
  xy(114,576,-3.2,12)
  xy(107,599,-2.5,13)
  xy(125,578,1.3,12)
  xy(118,595,1.2,12)
  xy(128,530,-2,15)
  xy(135,512,-1.6,16)
 }
 pin(559,359,-2.2,14)
 pin(561,380,1.35,13)
 // Am Nasenrand liegen Innen- und Außenfläche in der Projektion
 // übereinander. Nur die äußere Wand im neutralen Raum anfassen.
 function nose(x,y,dx,dy,dz,r){
  const outer=surface.filter(q=>Math.abs(q.x-x)<1.9&&Math.abs(q.y-y)<1.7)
   .sort((a,b)=>b.z-a.z)[0]
  assert.ok(outer)
  points[outer.id]=[dx,dy,dz,r]
  if(x)points[body.head.mirrorVertex(outer.id)]=[-dx,dy,dz,r]
 }
 for(const row of [
  [0,-9,0,1.3,1.4,11],[0,-17,0,1.6,-.6,12],[0,-24,0,2,-1.4,12],
  [0,-29,0,2,-1.2,12],[0,-34,0,0,-1.2,11],[0,-38,0,-.5,.9,12],
  [5,-15,.4,1,-2.4,11],[7,-20,.4,1,-4.5,13],[8,-25,.7,1.7,-5.8,15],
  [8,-29,1,2.6,-6.2,15],[9,-33,1,2.7,-5.4,14],[10,-36,.6,1,-3.3,12],
  [12,-19,1,1.3,.9,11],[14,-24,1,1.2,.7,12],[16,-29,.2,0,1.5,12],
  [17,-33,.6,-1,.9,11],[13,-38,.4,-1.6,.6,12],[7,-40,.5,-1.4,1.2,11]
 ])nose(...row)
 assert.ok(Object.keys(points).length<=256)
 console.log('Precision-Punkte',Object.keys(points).length)
}
