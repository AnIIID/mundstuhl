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
  overall:true,
  strands:{dark:[.40,.105,.035],light:[.93,.36,.13]},
  // Haarbüschel in Bildkoordinaten. Modus, Wurzel, zwei Tangentenpunkte,
  // Spitze. Kurven folgen den vorhandenen Wirbeln, auch vor der Stirn.
  hair:{tufts:[
   [0,391,178,331,122,292,171,258,209],
   [6,393,175,339,160,301,145,288,191],
   [0,354,202,299,188,306,268,255,219],
   [4,341,216,301,284,256,247,211,326],
   [0,325,246,272,259,275,326,222,336],
   [6,311,297,267,302,274,357,241,390],
   [0,310,321,279,361,272,418,248,430],
   [4,308,397,297,441,254,459,245,493],
   [6,327,353,316,385,341,410,311,445],
   [4,314,573,275,603,306,627,285,653],
   [4,342,608,310,662,357,672,327,713],
   [0,350,616,334,672,372,682,344,700],
   [3,439,134,404,103,377,119,349,142],
   [0,472,120,409,97,420,70,380,102],
   [3,525,107,515,65,461,100,473,24],
   [0,565,99,544,56,487,18,461,42],
   [3,585,92,592,64,555,39,525,32],
   [1,608,108,592,33,656,37,674,74],
   [3,636,104,647,59,698,101,706,53],
   [1,685,129,726,112,709,55,739,66],
   [7,693,138,734,120,753,81,802,119],
   [1,734,171,774,128,784,180,852,202],
   [7,752,206,804,177,814,240,850,225],
   [5,777,220,840,251,808,291,885,288],
   [1,796,253,814,319,867,293,892,349],
   [7,793,309,840,322,811,376,854,403],
   [1,799,346,836,385,815,436,880,445],
   [5,799,384,814,442,853,429,871,479],
   [5,789,601,780,617,788,627,772,653],
   [2,493,164,543,202,606,238,482,306],
   [2,468,144,478,206,584,190,535,268],
   [7,587,159,596,202,673,212,677,256],
   [2,634,138,611,205,706,199,684,261],
   [6,406,156,353,196,392,244,426,262]
  ]},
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
 if(fig.hair.tufts)return tuftLocks(fig,vertices,smooth)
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
// Dieselben Kurven biegen auch die fotografierten Strähnen. Die Gewichte
// einmal beim Laden berechnen. Überlappungen werden gemittelt.
function tuftLocks(fig,vertices,smooth){
 const samples=[]
 for(const [mode,x,y,a,b,c,d,e,f] of fig.hair.tufts){
  const narrow=y>550||mode===2||y<180&&f>215
  for(let i=1;i<=16;i++){
   const t=i/16,u=1-t
   const bez=(p,q,r,s)=>u*u*u*p+3*u*t*(u*q+t*r)+t*t*t*s
   samples.push({mode,x:bez(x,a,c,e),y:bez(y,b,d,f),radius:narrow?35:65,
    weight:smooth(t)*(narrow?.78:1.24)})
  }
 }
 const list=[]
 for(const point of vertices){
  const x=(point.u-562)*fig.k+fig.mouth[0],y=(point.v-574)*fig.k+fig.mouth[1]
  if(point.oral>=0||y>740||y<10||x<135||x>980)continue
  const side=x<560?0:1
  const ear=smooth((y-438)/42)*smooth((642-y)/55)*smooth((side?851-x:x-270)/35)
  const weights=new Float32Array(8)
  for(const s of samples){
   const dx=x-s.x,dy=y-s.y
   if(Math.abs(dx)>s.radius||Math.abs(dy)>s.radius)continue
   const w=s.weight*smooth(1-Math.hypot(dx,dy)/s.radius)
   weights[s.mode]=Math.max(weights[s.mode],w)
  }
  const total=weights.reduce((a,b)=>a+b,0)
  if(total<.001)continue
  // Unterhalb der Stirnlocke bleiben Schläfen, Ohren und Kiefer fest.
  const contour=smooth((side?x-766:362-x)/44)
  const skin=1-smooth((y-264)/72)*(1-contour)
  const gain=skin*(1-ear)*smooth((y-10)/29)*Math.min(1.23,1.04/total)
  for(let mode=0;mode<8;mode++)if(weights[mode]*gain>.001)
   list.push({point,mode,weight:weights[mode]*gain})
 }
 return list
}
// Leitkurven freier Härchen rund um den Umriss, reproduzierbar gestreut.
function figureGuides(fig){
 const {k,mouth}=fig
 const put=(x,y)=>[(x-mouth[0])/k+562,(y-mouth[1])/k+574]
 if(fig.hair.tufts)return fig.hair.tufts.map(([mode,x,y,a,b,c,d,e,f])=>
  [mode,...put(x,y),...put(a,b),...put(c,d),...put(e,f)])
 const {center:[cx,cy],root:[rx,ry],length:[min,max],count,from,to}=fig.hair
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
