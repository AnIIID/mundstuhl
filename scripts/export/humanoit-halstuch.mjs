import * as T from '../../_tools/humanoit/node_modules/three/build/three.module.js'
import {chunks,writeGlb} from '../../_tools/humanoit/src/rig/sparse.js'
import {png} from '../../_tools/humanoit/src/hair-studio/locks/game-glb.js'
import {GLTFExporter} from '../../_tools/humanoit/node_modules/three/examples/jsm/exporters/GLTFExporter.js'

import {leatherDetails} from './humanoit-leder.mjs'

// Das Halstuch wird als eigenes Kleidungsstück an Humanoits A-Pose
// angepasst. Der obere Rand umläuft den Nacken, die Spitze liegt auf der Brust.
export async function scarf(colorMap){
 const {sin,cos,abs,PI}=Math
 const cols=220,rows=94
 const positions=[],colors=[],indices=[],uv=[]
 const tint=new T.Color('#71563b')
 for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
  const a=2*PI*i/cols,v=j/rows,c=cos(a),s=sin(a)
  const front=Math.max(0,c),apron=front**4
  const drape=.55*front**2+.45*apron*(1-abs(s))
  const fold=v*6.82+.45*sin(a*3+v*5)+.47*s+.127*sin(8*a-v*6)+.06*sin(21*a+v*10)
  const ridge=.0047*cos(2*PI*fold)+.0016*sin(4*PI*fold)
  const fringe=v**8*(.0048*sin(47*a)+.0027*sin(76*a)+.007*sin(23*a)+.007*sin(91*a))
  const hem=Math.exp(-v*24)
  const r=.069+.021*v-.006*hem+.003*sin(5*a+3*v)+ridge
  const x=s*r-.007*v*apron
  const y=1.485-.017*abs(s)-.082*drape-.008*hem-v*(.056+.047*drape)+.005*s+.003*sin(4*a+v*6)+fringe
  const z=(.079+.011*v+ridge-.005*hem)*c+.014+front**2*(.011+.072*v+.012*sin(PI*v))+.002*sin(6*a+v*7)
  positions.push(x,y,z)
  uv.push(x*5+.5,(y-1.28)*5+z*.55)
  const grain=1+.15*sin(i*98+j*71)+.075*cos(i*19-j*33)+.05*sin(11*a+v*28)
  const color=tint.clone().multiplyScalar(grain*(.81+.22*cos(2*PI*fold))*(j===rows?1.55:1))
  colors.push(color.r,color.g,color.b)
  if(j===rows)continue
  const p=j*cols+i,q=j*cols+(i+1)%cols
  indices.push(p,p+cols,q,q,p+cols,q+cols)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(indices)
 geo.computeVertexNormals()
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96}))
 mesh.name='Verwittertes Halstuch'
 const group=new T.Group()
 group.add(mesh)
 leatherDetails(group)
 const previous=globalThis.FileReader
 try{
  globalThis.FileReader=class{
   async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
  }
  const {json,bin}=chunks(new Uint8Array(await new GLTFExporter().parseAsync(group,{binary:true})))
  // Kette und Schuss wechseln an jeder Kreuzung. Leicht ausgebleichte
  // Fasern und Fehlstellen brechen die regelmäßigen Falten im Streiflicht.
  const size=768,pixels=new Uint8Array(size*size*4)
  let seed=176
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=x+.64*sin(y*.048),v=y+.76*cos(x*.062)
   const cross=(Math.floor(u/5)+Math.floor(v/5))%2
   const warp=abs(sin(u*PI/5)),weft=abs(sin(v*PI/5))
   const shade=91+79*(cross?warp:weft)+23*warp*weft+50*rand()+9*sin(u*.18+v*.28)
   const c=Math.min(255,Math.round(shade))
   pixels.set([c,c,c,255],4*(x+y*size))
  }
  const image=png(size,pixels)
  json.images=[{mimeType:'image/png',bufferView:json.bufferViews.length}]
  json.bufferViews.push({buffer:0,byteOffset:bin.length,byteLength:image.length})
  json.textures=[{source:0}]
  json.materials[0].pbrMetallicRoughness.baseColorTexture={index:0}
  const grain=Buffer.from(colorMap.split(',')[1],'base64')
  const padding=Buffer.alloc((4-image.length%4)%4)
  json.images.push({mimeType:'image/png',bufferView:json.bufferViews.length})
  json.bufferViews.push({buffer:0,byteOffset:bin.length+image.length+padding.length,byteLength:grain.length})
  json.textures.push({source:1})
  json.materials.find(m=>m.name==='Rissleder').pbrMetallicRoughness.baseColorTexture={index:1}
  const data=Buffer.concat([bin,image,padding,grain])
  json.buffers[0].byteLength=data.length
  return writeGlb(json,data)
 }finally{
  if(previous)globalThis.FileReader=previous
  else delete globalThis.FileReader
 }
}
