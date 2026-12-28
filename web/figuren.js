// Figuren mit eigenen Bildebenen. Alle Gewichte und Muskelzüge rechnen im
// Raum des Ghuls. place legt diesen Raum in das jeweilige Porträt, die
// Proportionen des Fotos bleiben dabei unverändert.
//
// k: Maßstab, mouth: Lippenmitte im Porträt, lift: so viel tiefer sitzen
// Augen und Brauen im Rig. Übrige Punkte in Rig-Koordinaten.
const figures={
 ghulfrau:{
  layers:['ghul-frau-koerper','ghul-frau-kopf','ghul-frau-kulisse'],
  k:1.29,mouth:[576,649],lift:10,
  // Neun Stützstellen der Lippennaht in Porträtpixeln.
  seamFrom:486,seamTo:660,
  seam:[657,654,648,646,646,645,645,649,652],
  eyes:[[466,408.5],[638.5,404.5]],iris:[463.6,405.8,638.7,401.1],eyeSize:[39,14],slope:[.10,-.18],pores:[548,745,.25],
  ears:[369,735,488],
  // Schmalere, etwas hellere Zähne in einem kleineren Kiefer.
  teeth:{size:[.86,.94,.62,.93],tint:[.83,.70,.51]},
  hems:[905,872],
  strands:{dark:[.40,.105,.035],light:[.93,.36,.13]},
  hair:{center:[565,408],root:[214,262],reach:.40,stiff:.86,length:[34,82],
   count:74,from:-3.62,to:.48,fringe:[[505,205,548,262],[560,180,585,240]]},
  // Eigener Sprechcharakter. Beim Ghul zieht der Kiefer mit -6,6 nach links.
  acting:{side:3.4,open:.72,snarl:.42,smirk:1.15}
 },
 // Breiter Mund, enge Augen, große Nase. Das Kinn steckt im Rollkragen,
 // deshalb liegt der Körper hier vor dem Kopf.
 fiete:{
  layers:['fiete-funk-koerper','fiete-funk-kopf','fiete-funk-kulisse'],
  k:1.6,mouth:[566,660],lift:38,front:true,
  seamFrom:441,seamTo:691,
  seam:[660,661,660,658,659,658,658,660,661],
  eyes:[[499,435.5],[624.5,435.5]],iris:[504.5,434.5,622,434.5],eyeSize:[32,15.5],slope:[.02,-.02],
  // Größere Iris im kleineren Auge, glattes Augenweiß ohne Äderchen.
  globe:[1.26,43,.04],
  // Iris sitzt näher an der Nase. Die Braue beginnt dicht über dem Lid.
  lid:[5.5,-2.5,.5],pores:[640,745,.8],nose:[528,30],
  ears:[386,736,496],
  teeth:{size:[1.22,1.12,.22,1.2],tint:[.93,.87,.74]},
  hems:[794,800],
  strands:{dark:[.045,.20,.26],light:[.23,.55,.60]},
  hair:{center:[565,360],root:[222,205],reach:.72,stiff:1.12,low:640,curl:3.4,length:[38,96],
   count:46,from:-3.35,to:.2,fringe:[[545,262,512,325]]},
  acting:{side:-2.4,open:.85,snarl:.12,smirk:1.6}
 }
}
function figureSeam(fig,x){
 const f=Math.max(0,Math.min(7.999,(x-fig.seamFrom)/(fig.seamTo-fig.seamFrom)*8)),i=Math.floor(f)
 return (fig.seam[i]+(fig.seam[i+1]-fig.seam[i])*(f-i)-fig.mouth[1])/fig.k
}
const smoothStep=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u)}
// Haaransatz als Ellipse um den Schädel. Nur was darüber hinausragt, ist
// lose. Ohren bleiben starr, die Spitzen reagieren am stärksten.
function figureLocks(fig,vertices,smooth=smoothStep){
 const {center:[cx,cy],root:[rx,ry],reach,stiff,fringe}=fig.hair,{k,mouth}=fig,list=[]
 for(const point of vertices){
  if(point.oral>=0)continue
  const x=(point.u-562)*k+mouth[0],y=(point.v-574)*k+mouth[1]
  const r=Math.hypot((x-cx)/rx,(y-cy)/ry)
  const ear=smooth(1.6-Math.hypot((point.u-(point.left?fig.ears[0]:fig.ears[1]))/36,(point.v-fig.ears[2])/68))
  const loose=stiff*smooth((r-1)/reach)*smooth(((fig.hair.low||735)-y)/60)*(1-ear)
  const crest=smooth((cy-.72*ry-y)/70)
  let bang=0
  for(const [a,b,c,d] of fringe){
   const t=Math.max(0,Math.min(1,(y-b)/(d-b))),mid=a+(c-a)*t
   bang=Math.max(bang,.42*smooth(1-Math.abs(x-mid)/34)*smooth(t)*smooth((d+22-y)/30))
  }
  if(loose+bang>0)list.push({point,side:point.left?0:1,loose:loose*(1-.6*crest),crest:loose*.6*crest,bang})
 }
 return list
}
// Leitkurven freier Härchen rund um den Umriss, reproduzierbar gestreut.
function figureGuides(fig){
 const {center:[cx,cy],root:[rx,ry],length:[min,max],count,from,to}=fig.hair,{k,mouth}=fig
 const put=(x,y)=>[(x-mouth[0])/k+562,(y-mouth[1])/k+574]
 let seed=811
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 return Array.from({length:count},(_,i)=>{
  const a=from+(to-from)*(i+.7*rnd())/count,out=1.10+.13*rnd()
  const x=cx+rx*out*Math.cos(a),y=cy+ry*out*Math.sin(a)
  const len=min+(max-min)*rnd(),bend=(rnd()-.5)*(fig.hair.curl||1.5)
  // Vom Ansatz nach außen, an den Seiten unter der Schwerkraft nach unten.
  const d=t=>{
   const b=a+bend*t
   return [x+len*t*Math.cos(b),y+len*t*(Math.sin(b)+.34*t*Math.abs(Math.cos(a)))]
  }
  const mode=Math.sin(a)>.12?(Math.cos(a)<0?4:5):Math.abs(Math.cos(a))<.42?3:Math.cos(a)<0?0:1
  return [mode,...put(x,y),...put(...d(.33)),...put(...d(.68)),...put(...d(1))]
 })
}
