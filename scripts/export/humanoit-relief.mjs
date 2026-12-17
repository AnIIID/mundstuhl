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
  if(body.anchor[3*id+2]>.078&&body.anchor[3*id+1]>1.48)surface.push({id,uv:project(id)})
 }
 function nearest(x,y){
  let best=Infinity,chosen
  for(const p of surface){
   const [u,v]=p.uv,d=(u-x)**2+(v-y)**2
   if(d<best){best=d;chosen=p}
  }
  assert.ok(chosen&&best<150,`Kein Hautpunkt bei ${x},${y}`)
  return chosen.id
 }
 function pin(u,v,z,r,dx=0,dy=0){
  const id=nearest(u,v)
  points[id]=[dx,dy,z,r]
 }
 // Die Narbe folgt der unregelmäßigen Kante, an beiden Seiten wölbt
 // sich festes Gewebe. Falten verlaufen versetzt quer über die Stirn.
 for(const [x,y,d] of [[505,347,.55],[523,330,1.29],[541,320,2],[556,325,1.8],[576,316,2.7],
  [595,303,2.3],[612,288,2.1],[628,271,2.5],[643,252,1.9],[654,232,1.3]]){
  pin(x,y,-1.72*d,19)
  pin(x+5,y+10,.72*d,19)
  pin(x-5,y-11,.42*d,19)
 }
 for(const [x,y] of [[470,301],[488,304],[506,304],[524,300],[545,295],[567,287],[587,280],[607,270],
  [491,276],[519,276],[547,271],[571,267],[634,305],[655,298],[676,295],[692,304]]){
  pin(x,y,-1.7,16)
  pin(x,y-9,1.55,15)
 }
 for(const s of [-1,1]){
  const xy=(x,y,d,r,dx=0,dy=0)=>pin(561+s*x,y,d,r,dx*s||0,dy)
  xy(13,362,.8,16,.5,-1)
  xy(30,365,3.8,19,.3,-3.3)
  xy(55,352,3.8,19,0,-3)
  xy(87,352,4,20,0,-1)
  xy(115,354,3.7,18)
  xy(135,373,1.5,17)
  xy(73,374,-1.7,14)
  xy(117,376,-1.6,14)
  xy(46,416,-2,15)
  xy(64,431,-3,17)
  xy(91,438,-2,17)
  xy(112,435,-2.7,17)
  xy(88,446,1.7,17)
  xy(125,450,2.4,20)
  xy(70,419,1.9,13)
  xy(96,424,2.2,14)
  xy(120,417,2.1,14)
  xy(45,459,-3,20)
  xy(74,477,2.8,17)
  xy(90,485,-2.4,15)
  xy(101,492,2.2,16)
  for(const [x,y] of [[101,567],[104,542],[113,522],[126,506],[137,489],[144,475]]){
   xy(x,y,s<0?-5.7:-5.2,16,-.6)
   xy(x+11,y+2,2.2,15)
  }
  xy(119,553,-3.6,12)
  xy(114,576,-3.2,12)
  xy(107,599,-2.5,13)
  xy(118,500,-4,16)
  xy(85,529,-3.6,18)
  xy(77,549,-3.2,16)
  xy(84,581,-2.4,15)
  xy(59,615,-3.2,18)
  xy(37,633,1.7,22)
  xy(22,607,-2,17)
 }
 pin(559,359,-2.5,15)
 pin(561,380,1.6,13)
 pin(561,645,-1.2,14)
 pin(562,623,1.4,16)
 pin(563,609,-1.5,16)
 pin(563,669,1.4,21)
 // Bildziele in der unveränderten Frontkamera. Der Kopf ist im Modell
 // um den Faktor 1,04372 skaliert. Precision rechnet in lokalen mm.
 function aim(id,u,v,depth,r){
  const k=3*id,s=1402*68/24/(1820-depth)
  const target=[(u-561)/s,focus*1000+(701-v)/s,depth]
  const delta=target.map((n,j)=>+((n-positions[k+j]*1000)/1.04372).toFixed(3))
  assert.ok(delta.every(n=>Math.abs(n)<20),id+' '+delta)
  points[id]=[...delta,r]
 }
 // Steg vom Nasenbein bis zum Ansatz über der Oberlippe. Zwei getrennte
 // Punktreihen an der Lippe der Öffnung und weiter hinten im Nasengang.
 for(const row of [
  [2940,562,396,129],[2938,564,407,131],[2935,565,417,134],
  [2932,566,425,137],[17064,567,433,140],[2927,568,439,141.5],
  [17088,568,446,142.5],[2923,568,451,141],[2922,568,462,138],
  [2921,568,478,134],[2920,568,494,130],[2919,568,507,131],
  [17148,568,522,131],[2914,567,533,132]
 ])aim(...row,25)
 // Der linke Rand liegt im Bild meist eine Zeile tiefer. Abweichende
 // Koordinaten stehen bei Bedarf als letztes Wertepaar in der Zeile.
 for(const [id,w,v,z,left=567-w,row=v+1] of [
  [5586,9,443,139],[11050,7,442,140],[23547,13,447,139],
  [5602,12,450,138],[3631,12,451,136,557,452],[11062,7,453,138],
  [11077,5,470,134],[11073,5,489,131],[5619,6,505,128],
  [11428,20,464,135],[5615,29,485,134],[3645,32,499,130],
  [11424,36,495,126,531,495],[11233,32,512,128],[5613,23,482,129],
  [23619,12,451,129],[11084,13,450,123],[11222,15,461,116],
  [4698,16,479,115],[7176,16,504,121],[7171,18,509,125],
  [7148,15,518,131],[7170,26,505,127],[9819,21,414,119],
  [22588,50,458,119],[7168,25,512,130],[22503,22,532,131],[3582,19,544,132]
 ]){
  aim(id,567+w,v,z,25)
  aim(body.head.mirrorVertex(id),left,row,z,25)
 }
 // Beide Lidspalten und die Mundwinkel haben unterschiedliche Verläufe.
 for(const [id,l,ly,r,ry,radius] of [
  [3896,442,401,679,400,18],[4009,517,406,606,406,17],
  [4050,476,381,646,382,16],[7636,475,411,647,411,16],
  [3952,500,409,624,409,14],[3899,449,405,673,405,14],
  [6135,490,577,637,577,27],[12691,564,574,564,574,25],
  [12104,564,562,564,562,17],[12071,564,592,564,592,17],
  [5339,414,590,704,587,46],[23185,449,633,677,630,33],
  [23430,480,660,648,654,32],[2977,565,678,565,678,27],
  [8143,328,389,776,383,71],[8020,337,465,771,462,52],
  [4384,388,519,725,518,44]
 ]){
  for(const [i,x,y] of [[id,r,ry],[body.head.mirrorVertex(id),l,ly]])
   aim(i,x,y,positions[3*i+2]*1000,radius)
 }
 assert.ok(Object.keys(points).length<=256)
 console.log('Precision-Punkte',Object.keys(points).length)
}
