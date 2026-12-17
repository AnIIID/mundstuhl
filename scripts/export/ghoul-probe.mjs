// Eigenständiges Prüfmodell für den GLB-Import ohne private Humanoit-Daten.
// Koordinaten der Vorlage in Pixeln. Z zeigt nach vorn, glTF verwendet Meter.
import * as T from '../../_tools/humanoit/node_modules/three/build/three.module.js'
import {GLTFExporter} from '../../_tools/humanoit/node_modules/three/examples/jsm/exporters/GLTFExporter.js'
import {chunks,writeGlb,compactGlb} from '../../_tools/humanoit/src/rig/sparse.js'
import {readFileSync,writeFileSync} from 'node:fs'

const model=new T.Group(),head=new T.Group()
head.name='GhoulHead'
model.add(head)
const unit=.00039
const {cos,sin,PI,exp,abs,sqrt}=Math
const clip=x=>Math.min(1,Math.max(0,x))
const bell=x=>exp(-x*x)
const portrait=new T.MeshStandardMaterial({name:'Portrait',side:T.DoubleSide,roughness:.93})
const rows=[
 [82,-8,2,2],[97,-4,81,90],[125,-6,133,158],[176,-9,176,200],
 [249,-12,211,228],[315,-14,222,230],[368,0,197,225],[396,1,190,224],
 [450,3,179,214],[490,2,168,205],[530,1,154,192],[574,1,144,185],
 [609,2,131,175],[644,3,98,148],[666,4,66,103],[679,5,19,32],[681,5,1,2]
]
const jacket=[
 [555,0,100,75],[600,0,158,127],[645,0,220,156],[714,0,267,176],
 [750,0,350,189],[794,0,430,210],[844,0,470,220],[913,0,499,233],
 [1034,0,510,232],[1260,0,505,225],[1348,0,512,223]
]
function surface(profile,lo,hi,face){
 const positions=[],uv=[],indices=[],points=[]
 const n=face?200:112,m=Math.ceil((hi-lo)/(face?5:12))
 for(let j=0;j<=m;j++){
  const y=lo+(hi-lo)*j/m
  const k=Math.max(1,profile.findIndex(r=>r[0]>=y))
  const a=profile[k-1],b=profile[k],t=(y-a[0])/(b[0]-a[0])
  const [,cx,r,d]=a.map((v,i)=>v+(b[i]-v)*t)
  for(let i=0;i<=n;i++){
   const angle=(i/n-.5)*2*PI,c=cos(angle),x=cx+r*sin(angle)
   const f=clip(c*2),side=x>=0?'Left':'Right'
   let z=d*c,py=y
   const ex=x-(x>=0?86:-84),dx=x-2
   let lid=0
   if(face){
    // Wangenknochen, Schläfen, Augenhöhlen, Stirnwulst und eingefallener Nasenrücken.
    z+=f*(25*bell((abs(x)-103)/50)*bell((y-460)/33)-22*bell((abs(x)-112)/42)*bell((y-528)/41)
      +15*bell((y-350)/32)-23*bell(ex/52)*bell((y-396)/29)
      +18*bell(x/33)*bell((y-438)/52)-21*bell(x/26)*bell((y-486)/31)
      +16*bell(dx/75)*bell((y-575)/27)+30*bell(x/56)*bell((y-641)/28))
    lid=f*sqrt(clip(1-(ex/36)**2))*clip(1-abs(y-396)/31)*(lo===396?1:-1)*12
    py+=lid
   }else{
    z-=89
    z+=48*f*bell((abs(x)-240)/70)*bell((y-784)/90)
   }
   const index=points.length
   positions.push(x*unit,(396-py)*unit,z*unit)
   // Rücken ohne gespiegeltes Gesicht.
   const tx=c<0?cx+Math.sign(x)*r*(.94+.06*c):x
   uv.push((561+tx)/1122,py/1402)
   points.push({x,y,z,dx,side,lid,f})
   if(i<n&&j<m)indices.push(index,index+n+1,index+1,index+1,index+n+1,index+n+2)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices)
 g.computeVertexNormals()
 if(face){
  const targets={jawOpen:[],mouthPucker:[],mouthFunnel:[],mouthRollLower:[]}
  for(const name of ['eyeBlink','mouthStretch','mouthSmile','mouthPress','mouthFrown','browDown'])
   for(const side of ['Left','Right'])targets[name+side]=[]
  for(const {x,y,z,dx,side,lid,f} of points){
   const lip=clip(1-(dx/74)**2)*clip(1-abs(y-574)/62)*f
   const facePull=bell((y-574)/59)*bell(dx/102)*f
   const bottom=lo===574
   // Drehung um die Querachse durch beide Gelenke. Die Oberlippe bleibt am Schädel.
   const falloff=clip((y-518)/76)*.32*f
   const angle=falloff*(1-clip(1-abs(y-574)/62)*.81)+(bottom ? .28*lip : 0)
   const height=y-424,reach=z+18
   const shift={
    jawOpen:[0,height*(cos(angle)-1)+reach*sin(angle)-(bottom?0:12*lip),reach*(cos(angle)-1)-height*sin(angle)],
    mouthPucker:[-dx*.42*facePull,0,32*facePull],mouthFunnel:[-dx*.38*facePull,0,28*facePull],
    mouthRollLower:[0,bottom?-3*lip:0,bottom?-8*lip:0],
    ['eyeBlink'+side]:[0,-lid,0],['mouthStretch'+side]:[dx*.31*facePull,0,-6*facePull],
    ['mouthPress'+side]:[0,(574-y)*.34*facePull,4*facePull],
    ['mouthSmile'+side]:[dx*.16*facePull,-abs(dx)*.45*facePull,0],
    ['mouthFrown'+side]:[0,abs(dx)*.32*facePull,0],
    ['browDown'+side]:[0,11*f*bell((y-350)/24),0]
   }
   for(const [name,data] of Object.entries(targets)){
    const [a,b,c]=shift[name]||[0,0,0]
    data.push(a*unit,-b*unit,c*unit)
   }
  }
  g.morphAttributes.position=Object.entries(targets).map(([name,array])=>Object.assign(new T.Float32BufferAttribute(array,3),{name}))
  g.morphTargetsRelative=true
 }
 const parent=face?head:model
 parent.add(new T.Mesh(g,portrait))
}
surface(jacket,555,1348,false)
surface(rows,82,396,true)
surface(rows,396,574,true)
surface(rows,574,681,true)

function ellipsoid(x,y,z,rx,ry,rz,color,jaw=false,eye){
 const g=new T.SphereGeometry(1,32,20)
 g.scale(rx*unit,ry*unit,rz*unit)
 g.translate(x*unit,(396-y)*unit,z*unit)
 if(jaw){
  const delta=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<delta.length;i+=3)delta.set([0,-48*unit,-46*unit],i)
  g.morphAttributes.position=[Object.assign(new T.BufferAttribute(delta,3),{name:'jawOpen'})]
  g.morphTargetsRelative=true
 }
 if(eye){
  const sign=eye==='Left'?1:-1
  g.morphAttributes.position=Object.entries({Out:[10*sign,0],In:[-10*sign,0],Up:[0,7],Down:[0,-7]}).map(([dir,[dx,dy]])=>{
   const delta=new Float32Array(g.attributes.position.count*3)
   for(let i=0;i<delta.length;i+=3)delta.set([unit*dx,unit*dy,-unit*1.5],i)
   return Object.assign(new T.BufferAttribute(delta,3),{name:'eyeLook'+dir+eye})
  })
  g.morphTargetsRelative=true
 }
 head.add(new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.65})))
}
for(const s of [-1,1]){
 const x=s>0?86:-84,eye=s>0?'Left':'Right'
 ellipsoid(x,396,126,40,31,26,0x97795a)
 ellipsoid(x,396,150,16,16,3,0x68411c,false,eye)
 ellipsoid(x,396,153,6.8,6.8,2,0x18100a,false,eye)
 ellipsoid(x+4,392,155,2.4,2.4,1,0xffedd9,false,eye)
 const ear=new T.SphereGeometry(1,36,22)
 const v=ear.attributes.position
 for(let i=0;i<v.count;i++){
  const u=v.getX(i),t=v.getY(i)
  ear.attributes.uv.setXY(i,((s>0?763:343)+u*30)/1122,(448-t*65)/1402)
  v.setXYZ(i,(s*(191+12*t)+u*34)*unit,(t*65-52)*unit,(v.getZ(i)*23-10)*unit)
 }
 head.add(new T.Mesh(ear,portrait))
}
ellipsoid(0,594,48,100,81,35,0x1b0908)
for(let i=-4;i<=4;i++){
 const h=13-abs(i)*.75,z=155-i*i*1.65
 ellipsoid(i*14,573,z,7.5,h,7,0xb6996b)
 ellipsoid(i*12,586,z-9,6.6,10,6,0x9d7751,true)
}
ellipsoid(0,583,139,52,15,22,0x8b3930,true)

// Three benötigt im Node-Prozess nur die binäre FileReader-Funktion.
globalThis.FileReader=class{
 async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
const raw=await new GLTFExporter().parseAsync(model,{binary:true})
const {json,bin}=chunks(compactGlb(new Uint8Array(raw)))
const png=readFileSync('quelle/ghoul-lederjacke.png')
json.images=[{mimeType:'image/png',bufferView:json.bufferViews.length}]
json.bufferViews.push({buffer:0,byteOffset:bin.length,byteLength:png.length})
json.textures=[{source:0}]
json.materials.find(m=>m.name==='Portrait').pbrMetallicRoughness.baseColorTexture={index:0}
json.buffers[0].byteLength=bin.length+png.length
writeFileSync('_tools/ghoul-probe.glb',writeGlb(json,Buffer.concat([bin,png])))
