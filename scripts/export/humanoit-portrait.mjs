import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {location,sample,measure,transfer,clamp} from '../../_tools/humanoit/src/app/appearance/transfer.js'
import {mapSize,packFaceMap,unpackFaceMap} from '../../_tools/humanoit/src/skin/face-map.js'
import {estimateSurface,unwrapLips,surfaceExposure} from '../../_tools/humanoit/src/lips/surface.js'
import {settings,validateGroom,guides,preset,style,stride} from '../../_tools/humanoit/src/hair-studio/curves.js'

// Nur Pixel lesen. Sämtliche Oberflächendaten werden in Humanoits
// Materialkoordinaten berechnet, die Referenz bleibt unverändert.
function readPixels(photo,width=1122,height=1402){
 const data=execFileSync('_tools/venv/Scripts/python.exe',['-I','-c',
  'from PIL import Image; import sys,io; im=Image.open(io.BytesIO(sys.stdin.buffer.read())); assert im.size==tuple(map(int,sys.argv[1:])); sys.stdout.buffer.write(im.convert("RGBA").tobytes())',String(width),String(height)
 ],{input:photo,maxBuffer:8e6})
 assert.equal(data.length,width*height*4)
 return {width,height,data}
}

// Höhe in neutralen Millimetern, Bildzeile, Mittellinie und Pixel/mm.
// Die Augen, die Nasenbasis und die Lippen brauchen verschiedene Maßstäbe.
const anchors=[
 [-260,918,561,1.52],[-181,817,564,1.74],[-124,722,564,2.16],[-109,678,566,2.45],[-100,664,566,2.50],[-86,637,566,2.55],[-63.4,574,565,2.78],
 [-37,515,567,2.57],[-13,453,566,2.60],[8,396,561,2.66],
 [31,345,560,2.60],[80,210,556,2.52],[150,92,556,2.52]
]
function project([x,y]){
 const j=anchors.findIndex(a=>a[0]>=y)
 const a=anchors[j-1],b=anchors[j],t=(y-a[0])/(b[0]-a[0])
 const [,v,u,k]=a.map((n,i)=>n+t*(b[i]-n))
 return [u+k*x,v]
}
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const light=([r,g,b])=>.21*r+.68*g+.11*b
const bell=x=>Math.exp(-x*x)
const byte=v=>Math.round(255*clamp(v))
function face(image){
 const atlas=Array.from({length:mapSize**2},(_,i)=>sample(image,...project(location(i))))
 const tones=measure(atlas)
 const bytes=unpackFaceMap(transfer(atlas,tones.cheek).faceMap)
 // Der Foto-Assistent spart Stirn, Augen und Nasenlöcher normalerweise aus.
 // Hier gehören die Wunden zum Gesicht. Lokaler Kontrast unterdrückt das
 // Streiflicht an der linken Schläfe. Keine Augäpfel oder Haare auf der Haut.
 for(let i=0;i<atlas.length;i++){
  const [x,y]=location(i),[u,v]=project([x,y]),a=Math.abs(x)
  const c=atlas[i],l=light(c)
  const edge=smooth((66-a-22*smooth((-y-38)/54))/12)*smooth((v-(165+Math.max(0,624-u)*.91+Math.max(0,u-635)*1.25))/22)
  const eye=smooth((Math.hypot((a-32)/16,(y-11)/6.7)-.87)/.33)
  const mouth=smooth((Math.hypot(x/29,(y+63.4)/7)-1)/.4)
  const mask=edge*eye*mouth*smooth((y+99)/9)
  if(!mask)continue
  let mean=0
  for(const d of [4,12])for(const [dx,dy] of [[d,0],[-d,0],[0,d],[0,-d]])
   mean+=light(sample(image,u+dx,v+dy))/8
  const pit=clamp((mean-l)/(mean+16))
  const hollow=bell((a-46)/11)*bell((y+42)/17)
  const orbit=bell((a-32)/20)*bell((y-10)/15)
  const nose=smooth((v-440)/14)*smooth((522-v)/18)*smooth((36-Math.abs(u-567))/12)
  const scar=smooth((v-211)/22)*smooth((354-v)/19)*bell((u-550-(322-v)*1.18)/22)
  const dark=clamp((99-l)/82)
  const absorption=1.38*pit+.27*dark+dark*(.5*hollow+.61*orbit+1.05*nose+.64*scar)
  bytes[3*i]=Math.max(Math.round(bytes[3*i]*.70),byte(mask*absorption))
  bytes[3*i+1]=byte(.502+mask*(.3*scar*dark+.15*pit+.12*orbit*dark-.14*nose*dark))
 }
 return packFaceMap(bytes)
}

export function portrait(photo){
 const image=readPixels(photo)
 // Pixel der Oberkante, beider Seiten der geschlossenen Naht und Unterkante.
 const x=[492,506,524,546,563,581,601,622,636]
 const line=ys=>ys.map((y,i)=>[x[i],y])
 const trace={
  upper:line([577,572,568,563,566,563,568,572,577]),
  innerUpper:line([577,575,573,572,574,572,573,575,577]),
  innerLower:line([577,576,575,574,576,574,575,576,577]),
  lower:line([577,580,584,589,591,589,585,581,577])
 }
 return {
  faceMap:face(image),skinMapDepth:153,skinMapRed:124,skinMapSheen:33,skinMapWarm:21,
  skinMapNose:160,skinMapCheek:131,skinMapOuter:140,
  ...estimateSurface(unwrapLips(image,trace),surfaceExposure(trace)),lipGloss:5,lipTint:45
 }
}

// Das Bruststück der Jacke liefert die feinen hellen Brüche. Zwei
// versetzte, periodische Ausschnitte verdecken die Kanten der Kachel.
export async function leatherMap(photo){
 const {png}=await import('../../_tools/humanoit/src/hair-studio/locks/game-glb.js')
 const image=readPixels(photo),size=384,pixels=new Uint8Array(size*size*4)
 const fold=x=>1-Math.abs(2*(x-Math.floor(x))-1)
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const u=i/size,v=j/size
  const p=sample(image,741+156*fold(u+.064*Math.sin(6.2831853*v)),906+83*fold(2*v+.15*Math.sin(12.56637*u)))
  const q=sample(image,747+141*fold(v+u+.24),909+80*fold(2*u-v+.36))
  const ridge=Math.max(light(p),light(q)*.91)
  const wear=smooth((ridge-55)/41)
  const value=clamp(29+1.05*ridge+127*wear,38,255)
  pixels.set([value,value*(1-.27*wear),value*(1-.53*wear),255],4*(i+j*size))
 }
 return 'data:image/png;base64,'+Buffer.from(png(size,pixels)).toString('base64')
}

export function partedHair(){
 // Den vorderen Fächer nach links kämmen, die rechte Schläfe freilegen.
 // Die hinteren Strähnen reichen bis knapp unter die Ohren.
 const groom={...settings('bob'),renderMode:'strands',density:6500,width:69,coverage:12,length:75,
  frizz:55,clump:78,gloss:18,roots:68,tips:22,volume:-22,curl:21,part:24,
  rootColor:'#34231e',accent:'#c3844d',zones:{1:{length:65},2:{length:72},3:{length:91}}}
 const group=(sign,end)=>Array.from({length:Math.floor(guides/2*end)},(_,i)=>2*i+sign)
 const left=group(0,.27),right=group(1,.23)
 groom.lockGroups=[{name:'Stirnsträhnen',guides:left},{name:'Schläfe',guides:right}]
 function brush(op,ids,delta,t,strength){
  groom.edits.push({op,t,delta,hits:ids.map((i,k)=>[i,strength*(1-.83*(k/ids.length)**2)])})
 }
 const crown=Array.from({length:guides},(_,i)=>i)
 brush('Grab',crown,[.020,.001,-.004],.27,.83)
 brush('Grab',left,[-.015,.006,-.006],.76,.94)
 brush('Grab',right,[.006,.009,-.014],.68,.82)
 brush('Comb',right,[.006,.002,-.031],.85,.82)
 brush('Cut',right,[0,0,0],.84,.27)
 brush('Grow',crown.filter(i=>i%11===0),[0,0,0],.82,.82)
 brush('Grab',crown.filter(i=>i%13===0),[.002,.007,.008],.48,.78)
 brush('Tint',left.filter(i=>i%10===0),[0,0,0],.69,.55)

 const base=preset(groom.cut),roots=Float32Array.from({length:guides*3},(_,i)=>base.src[Math.floor(i/3)*stride+i%3])
 // Den Scheitel seitlich versetzen. Die Spitzen hinter den Ohren ziehen
 // zum Nacken ein. Einzelne Leitsträhnen lösen sich aus der Kontur.
 const {out}=style(base,groom,roots),hits=[]
 for(const i of crown){
  const u=i/guides,dir=i%2?1:-1,phase=i*2.39
  const rear=smooth((u-.35)/.32),loose=i%11===2||i%17===9
  const path=[1],targetZ=-24-12*Math.sin(Math.PI*u)-9*Math.cos(phase)
  for(let j=1;j<stride/3;j++){
   const k=i*stride+3*j,t=j/(stride/3-1),tip=smooth((t-.49)/.51)
   const arc=Math.sin(t*Math.PI),wave=Math.sin(phase+t*10)
   const sweep=smooth(t/.14)*(1-smooth((t-.12)/.5))*(1-rear)
   const lift=loose?15:5
   const x=out[k]*1000,z=out[k+2]*1000
   const fringe=1-smooth((u-.04)/.28),temple=(1-fringe)*(1-rear)
   const dx=10*sweep+dir*arc*(lift*wave-(dir===1?14:7))+tip*rear*(-.43*x+5*wave)-dir*temple*tip*13
   const dy=fringe*arc*(loose?26:34)+temple*tip*(loose?2:34)-(dir===1?6:0)*arc+arc*(lift*(.55+.58*Math.cos(phase+t*8))-8)+tip*rear*(-66+14*Math.sin(phase)-(out[k+1]*1000-1600))
   const dz=(loose?1:-8)*arc*fringe+rear*tip*(targetZ-z)+fringe*tip*(-27+9*wave)+temple*tip*((loose?-32:-49)-z)+arc*(lift*Math.sin(phase+t*7)+rear*9)
   // Vereinzelte feine Seitensträhnen folgen einer eigenen Bogenlinie.
   // Lange, ungleich verteilte Strähnen vom Scheitel über die linke Schläfe.
   if(i<94&&i%2===0){
    const l=i/94,q=1-t,depth=Math.sin(phase)
    const curve=(a,b,c,d)=>a*q**3+3*b*q*q*t+3*c*q*t*t+d*t**3
    const px=curve(out[i*stride]*1000,43-16*l,-81-14*l,-80-12*l)+arc*(loose?8:4)*wave
    const py=curve(1000*out[i*stride+1]-1600,131+37*l+depth*13,57+22*l,17*l+depth*16)+arc*(loose?17:5)*wave
    const pz=curve(1000*out[i*stride+2],137-22*l,128-28*l,59-25*l)+arc*5*wave
    path.push(...[px-x,py+1600-1000*out[k+1],pz-z].map(n=>Math.round(n*100)||0))
    continue
   }
   const wisp=loose&&u>.15&&u<.51
   const fly=wisp?15*Math.sin(t*4):0
   path.push(...[dx+dir*fly-16*arc+fringe*sweep*22,dy-(wisp?16*tip:0)+fringe*(arc*17+tip*(7+11*wave))+arc*(dir<0?6:-3),dz-fringe*(arc*14+tip*7)].map(n=>Math.round(n*100)||0))
  }
  hits.push([i,path])
 }
 groom.edits.push({op:'Shape',hits})
 brush('Tint',crown.filter(i=>i%8===0||i%11===5),[0,0,0],.52,.98)
 validateGroom(groom,false,{project:true})
 assert.ok(style(base,groom,roots).out.every(Number.isFinite))
 return groom
}

// Die UV-Inseln des bearbeitbaren Kopfes reichen über den Hals bis zum
// Schlüsselbein. Die 3D-Anker bleiben beim Sprechen an derselben Hautstelle.
export async function surfaceMaps(body,photo,profiles,camera,positions){
 const {png}=await import('../../_tools/humanoit/src/hair-studio/locks/game-glb.js')
 const {dilate}=await import('../../_tools/humanoit/src/studio/bake.js')
 const size=2304,image=readPixels(photo),sheet=readPixels(profiles,1254,1254),base=[149,89,52]
 const color=new Uint8Array(size*size*4),relief=new Float32Array(size*size)
 const normal=new Uint8Array(color.length)
 const {indices,uv,anchor,baseIndex}=body
 const vertices=Array.from(baseIndex,(i,k)=>[uv[k*2]*size-.5,(1-uv[k*2+1])*size-.5,
  1000*anchor[3*i],1000*anchor[3*i+1]-1600,1000*anchor[3*i+2],...camera(i),1000*positions[3*i+2]])
 function paint(i,x,y,z,U,V,Z){
  if(y<-224||y>96)return
  const neck=smooth((-y-94)/32)*smooth((90-z)/20)
  const front=smooth((z-48+neck*33)/36)*smooth((y+213)/40)*smooth((93-y)/23)
  const [oldU,oldV]=project([x,y]),a=Math.abs(x)
  const fit=smooth((y+93)/28)*smooth((z-56)/24)
  const u=oldU+fit*(U-oldU+1*bell((V-497)/73)),v=oldV+fit*(V-oldV)
  const eye=smooth((Math.hypot((Math.abs(u-561)-85)/35,(v-396)/12)-.94)/.19)
  const lip=smooth((Math.hypot(x/28,(y+63)/7)-1)/.4)
  const hair=smooth((v-(154+Math.max(0,608-u)*.81+Math.max(0,u-635)*1.07))/19)
  const jaw=smooth((-y-33)/72)
  const edge=smooth((67-18*jaw-a)/12)
  const pixel=sample(image,u,v),l=light(pixel)
  const background=smooth((pixel[0]-pixel[1]+1)/6)
  // Im Einzug unter dem Jochbogen streckt sich das Frontbild beim Drehen.
  // Dort bestimmt die Tiefe der geformten Wange die Abtastung im Profil.
  const grazing=smooth((a-30)/16)*smooth((-y-15)/15)*smooth((y+88)/20)
  const weight=(1-.73*grazing)*front*eye*(.63+.37*lip)*hair*edge*background*(1-.82*neck*smooth((a-14)/20))
  // Beide Seiten über Augenhöhe, Ohrmitte und Kieferkante ausrichten.
  // Nur die Wangen und der Hals werden projiziert. Kein Auge, Haar oder
  // Jackenkragen der Seitenansicht darf auf das Gesicht geraten.
  const side=smooth((y+224)/45)*smooth((80-y)/32)
  const sx=clamp(351-z*1.72+grazing*(z*1.72-Z*1.52+9),196,430)
  const sy=clamp(269-y*1.64+grazing*(256+(V-396)*.68-(269-y*1.64)),168,541)
  const px=x>0?sx:1254-sx
  const cheek=smooth((sx-193)/35)*smooth((336-sx)/39)*smooth((sy-248)/47)*smooth((416-sy)/32)
  const throat=smooth((sy-373)/46)*smooth((488-sy-.49*(sx-272))/24)*smooth((sx-205)/57)
  const ear=smooth((a-69)/14)*smooth((52-Math.abs(z))/29)
  const mix=Math.max(cheek,throat,ear)*smooth((a-20)/22)
  const profile=sample(sheet,px,sy)
  // Freie Übergänge zwischen den Projektionen mit unverdeckter Haut
  // füllen. Räumliche Phase vermeidet eine Naht am Hinterkopf.
  const tx=x*.038+z*.043+.39*Math.sin(y*.053),ty=y*.036+x*.017+.32*Math.cos(z*.064)
  const patch=sample(sheet,299+35*Math.sin(tx),353+28*Math.sin(ty))
  const nape=sample(sheet,294+52*Math.sin(tx+1),1020+13*Math.sin(ty*1.85))
  const shade=light(profile)
  const grain=light(sample(sheet,295+37*Math.sin(x*.078+z*.10),350+28*Math.sin(y*.092+z*.04)))-105
  const variation=clamp(mix*1.52*(shade-101)+(1-mix)*(.82*(light(patch)-104)+.54*(light(nape)-85))+.51*grain,-83,71)
  const detail=side*(1-weight)*eye*lip
  const sideNeck=neck*smooth((y+204)/34)*smooth((48-z)/26)
  const neckPatch=sample(sheet,283+39*Math.sin(.041*z+.04*x),432+29*Math.sin(.059*y+.012*x))
  const mouth=.21*front*(1-lip)
  const socket=front*bell((a-32)/21)*bell((y-9)/12)
  const cavity=smooth((v-440)/14)*smooth((524-v)/14)*smooth((37-Math.abs(u-567))/12)*clamp((89-l)/54)
  // Breites Streiflicht reduzieren, feine Risse und Narben als Relief modellieren.
  let ambient=0
  for(const [du,dv] of [[-8,0],[8,0],[0,-8],[0,8],[-4,-4],[4,4],[-4,4],[4,-4]])
   ambient+=light(sample(image,u+du,v+dv))/8
  const nostril=smooth((1-Math.hypot((a-7.7)/8.1,(y+30)/13.6))/.55)*smooth((z-98)/18)
  const cut=front*bell((v-486)/36)*bell((Math.abs(u-567)-14)/10)
  const fissure=front*smooth((v-490)/23)*smooth((619-v)/24)*
   (bell((u-439-(v-527)*.19)/5)+.72*bell((u-452-(v-516)*.23)/6)+.82*bell((u-675+(v-527)*.23)/6))
  const gain=clamp((125/(ambient+18))**.23,.75,1.23)*(1-.02*cavity)
  const micro=weight*clamp((l-ambient)*.58,-33,32)
  const tint=[1,.72,.54],lipColor=y>-63.4?[88,43,22]:[128,60,35]
  for(let k=0;k<3;k++){
   const tone=base[k]+detail*(variation+sideNeck*(light(neckPatch)-88)*.88)*tint[k]+weight*(gain*pixel[k]-base[k])
   const albedo=tone*(1-mouth)+mouth*(lipColor[k]+(l-83)*.4)
   color[i*4+k]=Math.round(clamp((albedo+tint[k]*micro)*(1-.32*socket)*(1-.1*neck)*(1-.1*nostril)*(1-.15*cut)*(1-.54*fissure),0,255))
  }
  relief[i]=detail*variation/98+weight*(clamp((l-ambient)/(ambient+24),-.72,.52)-.18*cavity)-.51*fissure
 }
 for(let k=0;k<indices.length;k+=3){
  const A=vertices[indices[k]],B=vertices[indices[k+1]],C=vertices[indices[k+2]]
  if(Math.min(A[0],B[0],C[0])>=size-.5)continue
  const dx=B[0]-A[0],dy=B[1]-A[1],ex=C[0]-A[0],ey=C[1]-A[1],det=dx*ey-dy*ex
  if(Math.abs(det)<1e-6)continue
  const left=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0]))),right=Math.min(size-1,Math.max(A[0],B[0],C[0]))
  const top=Math.max(0,Math.ceil(Math.min(A[1],B[1],C[1]))),bottom=Math.min(size-1,Math.max(A[1],B[1],C[1]))
  for(let v=top;v<=bottom;v++)for(let u=left;u<=right;u++){
   const b=((u-A[0])*ey-(v-A[1])*ex)/det,c=((v-A[1])*dx-(u-A[0])*dy)/det,a=1-b-c
   if(Math.min(a,b,c)<-1e-6)continue
   const i=u+v*size
   color.set([...base,255],i*4)
   const coord=d=>a*A[d]+b*B[d]+c*C[d]
   paint(i,coord(2),coord(3),coord(4),coord(5),coord(6),coord(7))
  }
 }
 for(let i=0;i<relief.length;i++){
  if(!color[4*i+3])continue
  const dx=((relief[i-1]??0)-(relief[i+1]??0))*1.45
  const dy=((relief[i+size]??0)-(relief[i-size]??0))*1.45
  const scale=127/Math.hypot(dx,dy,1)
  normal.set([128+scale*dx,128+scale*dy,128+scale,255],4*i)
 }
 dilate([color,normal],size,size,12)
 return {mapFaceBaseColor:png(size,color),mapFaceNormal:png(size,normal)}
}
