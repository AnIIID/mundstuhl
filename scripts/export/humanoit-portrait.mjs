import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {location,sample,measure,transfer,clamp} from '../../_tools/humanoit/src/app/appearance/transfer.js'
import {mapSize,packFaceMap,unpackFaceMap} from '../../_tools/humanoit/src/skin/face-map.js'
import {estimateSurface,unwrapLips,surfaceExposure} from '../../_tools/humanoit/src/lips/surface.js'
import {settings,validateGroom,guides,preset,style,stride} from '../../_tools/humanoit/src/hair-studio/curves.js'

// Nur Pixel lesen. Sämtliche Oberflächendaten werden in Humanoits
// Materialkoordinaten berechnet, die Referenz bleibt unverändert.
function readPixels(photo){
 const data=execFileSync('_tools/venv/Scripts/python.exe',['-I','-c',
  'from PIL import Image; import sys,io; im=Image.open(io.BytesIO(sys.stdin.buffer.read())); assert im.size==(1122,1402); sys.stdout.buffer.write(im.convert("RGBA").tobytes())'
 ],{input:photo,maxBuffer:8e6})
 assert.equal(data.length,1122*1402*4)
 return {width:1122,height:1402,data}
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
  ...estimateSurface(unwrapLips(image,trace),surfaceExposure(trace)),lipGloss:14,lipTint:72
 }
}

export function partedHair(){
 // Den vorderen Fächer nach links kämmen, die rechte Schläfe freilegen.
 // Die hinteren Strähnen reichen bis knapp unter die Ohren.
 const groom={...settings('bob'),density:8300,width:66,coverage:52,length:74,
  frizz:47,clump:62,gloss:22,roots:50,tips:25,volume:-18,curl:14,part:12,
  rootColor:'#34231e',accent:'#997057',zones:{1:{length:65},2:{length:72},3:{length:91}}}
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
 validateGroom(groom,false,{project:true})
 const base=preset(groom.cut),roots=Float32Array.from({length:guides*3},(_,i)=>base.src[Math.floor(i/3)*stride+i%3])
 assert.ok(style(base,groom,roots).out.every(Number.isFinite))
 return groom
}

// Die UV-Inseln des bearbeitbaren Kopfes reichen über den Hals bis zum
// Schlüsselbein. Die 3D-Anker bleiben beim Sprechen an derselben Hautstelle.
export async function surfaceMaps(body,photo){
 const {png}=await import('../../_tools/humanoit/src/hair-studio/locks/game-glb.js')
 const {dilate}=await import('../../_tools/humanoit/src/studio/bake.js')
 const size=1536,image=readPixels(photo),base=[152,93,57]
 const color=new Uint8Array(size*size*4),relief=new Float32Array(size*size)
 const normal=new Uint8Array(color.length)
 const {indices,uv,anchor,baseIndex}=body
 const vertices=Array.from(baseIndex,(i,k)=>[uv[k*2]*size-.5,(1-uv[k*2+1])*size-.5,
  1000*anchor[3*i],1000*anchor[3*i+1]-1600,1000*anchor[3*i+2]])
 function paint(i,x,y,z){
  if(y<-224||y>96)return
  const neck=smooth((-y-94)/32)*smooth((90-z)/20)
  const front=smooth((z-48+neck*33)/36)*smooth((y+213)/40)*smooth((93-y)/23)
  const [u,v]=project([x,y]),a=Math.abs(x)
  const eye=smooth((Math.hypot((a-32)/16,(y-8)/6.7)-.93)/.35)
  const lip=smooth((Math.hypot(x/28,(y+63)/7)-1)/.4)
  const hair=smooth((v-(165+Math.max(0,624-u)*.91+Math.max(0,u-635)*1.25))/25)
  const jaw=smooth((-y-33)/72)
  const edge=smooth((68-30*jaw-a)/16)
  const pixel=sample(image,u,v),l=light(pixel)
  const background=smooth((pixel[0]-pixel[1]-3)/14)
  const weight=front*eye*lip*hair*edge*background
  // Seitlich gibt es keine Ansicht. Kleine Hautpartien vom Hals und
  // der Wange in überlappenden, räumlich versetzten Streifen fortführen.
  const side=smooth((y+236)/57)*smooth((87-y)/49)*smooth((z+76)/64)
  const tx=x*.043+z*.051+.28*Math.sin(y*.08),ty=y*.057+x*.023+.31*Math.cos(z*.077)
  const c1=sample(image,557+47*Math.sin(tx),747+39*Math.sin(ty))
  const c2=sample(image,655+29*Math.sin(tx*1.52+.8),478+16*Math.sin(ty*2.08))
  const variation=clamp(.62*(light(c1)-72)+.53*(light(c2)-113),-57,46)
  const detail=side*(1-weight)*eye*lip
  const mouth=front*(1-lip)
  const socket=front*bell((a-32)/20)*bell((y-9)/13)
  const cavity=smooth((v-440)/14)*smooth((524-v)/14)*smooth((37-Math.abs(u-567))/12)*clamp((89-l)/54)
  // Breites Streiflicht reduzieren, feine Risse und Narben als Relief modellieren.
  let ambient=0
  for(const [du,dv] of [[-8,0],[8,0],[0,-8],[0,8],[-4,-4],[4,4],[-4,4],[4,-4]])
   ambient+=light(sample(image,u+du,v+dv))/8
  const gain=clamp((119/(ambient+18))**.57,.66,1.62)*(1-.84*cavity)
  const tint=[1,.72,.54],lipColor=y>-63.4?[83,38,19]:[123,58,33]
  for(let k=0;k<3;k++){
   const tone=base[k]+detail*variation*tint[k]+weight*(gain*pixel[k]-base[k])
   const albedo=tone*(1-mouth)+mouth*(lipColor[k]+(l-83)*.4)
   color[i*4+k]=Math.round(clamp(albedo*(1-.41*socket),0,255))
  }
  relief[i]=detail*variation/148+weight*(clamp((l-ambient)/(ambient+24),-.72,.52)-.49*cavity)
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
   paint(i,coord(2),coord(3),coord(4))
  }
 }
 for(let i=0;i<relief.length;i++){
  if(!color[4*i+3])continue
  const dx=((relief[i-1]??0)-(relief[i+1]??0))*1.18
  const dy=((relief[i+size]??0)-(relief[i-size]??0))*1.18
  const scale=127/Math.hypot(dx,dy,1)
  normal.set([128+scale*dx,128+scale*dy,128+scale,255],4*i)
 }
 dilate([color,normal],size,size,12)
 return {mapFaceBaseColor:png(size,color),mapFaceNormal:png(size,normal)}
}
