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
 [-100,680,566,2.50],[-86,646,566,2.55],[-63.4,574,565,2.78],
 [-37,515,567,2.57],[-13,453,566,2.60],[11,396,561,2.66],
 [31,345,560,2.60],[80,210,556,2.52]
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
  const edge=smooth((67-a)/9)*smooth((v-(165+Math.max(0,624-u)*.91+Math.max(0,u-635)*1.25))/22)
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
 const groom={...settings('bob'),density:9400,width:72,coverage:84,length:76,
  frizz:32,clump:47,gloss:31,roots:50,tips:25,volume:-10,curl:13,part:29,
  rootColor:'#34231e',accent:'#997057',zones:{1:{length:63},2:{length:69},3:{length:87}}}
 const group=(sign,end)=>Array.from({length:Math.floor(guides/2*end)},(_,i)=>2*i+sign)
 const left=group(0,.27),right=group(1,.23)
 groom.lockGroups=[{name:'Stirnsträhnen',guides:left},{name:'Schläfe',guides:right}]
 function brush(op,ids,delta,t,strength){
  groom.edits.push({op,t,delta,hits:ids.map((i,k)=>[i,strength*(1-.83*(k/ids.length)**2)])})
 }
 brush('Grab',left,[-.012,-.007,.007],.76,.94)
 brush('Comb',right,[.016,.005,-.033],.85,.94)
 brush('Cut',right,[0,0,0],.84,.55)
 brush('Tint',left.filter(i=>i%10===0),[0,0,0],.69,.55)
 validateGroom(groom,false,{project:true})
 const base=preset(groom.cut),roots=Float32Array.from({length:guides*3},(_,i)=>base.src[Math.floor(i/3)*stride+i%3])
 assert.ok(style(base,groom,roots).out.every(Number.isFinite))
 return groom
}
