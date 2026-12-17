// Gesichtsregler des Humanoit-Editors, relativ zum neutralen Gesicht.
export const ghoul={
 preset:'neutral',
 values:{
  faceWidth:-15,temples:-52,forehead:22,skullDepth:8,
  browHeight:-52,browArch:-28,browDepth:72,
  eyeSize:5,eyeDepth:-44,eyeSpace:18,eyeTilt:20,eyeOpen:-8,
  bridge:-90,noseDepth:-100,noseWidth:24,noseLength:-25,tipAngle:38,
  cheekbone:88,cheekHeight:38,cheekVolume:-100,
  mouthWidth:14,upperLip:-35,lowerLip:-18,cornerLift:-13,
  jawWidth:-36,jawHeight:-24,chinLength:28,chinWidth:12,chinDepth:42,
  earAngle:38,earSize:22
 }
}

import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {zipSync,unzipSync} from '../../_tools/humanoit/node_modules/fflate/esm/index.mjs'
import {controls,faceSettings} from '../../_tools/humanoit/src/head/catalog.js'
import {normalizeWardrobe,packWardrobe} from '../../_tools/humanoit/src/clothing/wardrobe.js'
import {validateReference,registerFace} from '../../_tools/humanoit/src/app/reference-data.js'

const hash=data=>createHash('sha256').update(data).digest('hex')
const json=data=>Buffer.from(JSON.stringify(data,null,2))
const photo=readFileSync('quelle/ghoul-lederjacke.png')
const id=hash(photo)
const front={id,name:'ghoul-lederjacke.png',flip:false,...registerFace(
 {x:0,y:(396-701)/1402},{x:0,y:(678-701)/1402},{x:0,y:.035},{y:-.075})}
validateReference(front)
for(const [key,n] of Object.entries(ghoul.values)){
 const def=controls.find(c=>c.id===key)
 assert.ok(def&&def.min<=n&&n<=def.max,key)
}

function garment(type,name,colors={}){
 const regions={}
 for(const [key,color] of Object.entries(colors))regions[key]={material:{color}}
 return {id:type,type,name,regions,visible:true}
}
const leather='#452d20'
const wardrobe=normalizeWardrobe({version:2,selected:'motoJacket',items:[
 garment('motoJacket','Lederjacke',{whole:leather,body:leather,lapels:'#543724',sleeves:leather,
  thread:'#a16e40',hardware:'#b78a50',welts:'#2b1d15',belt:leather}),
 garment('longTee','Unterhemd',{whole:'#59412c'}),
 garment('cargo','Cargohose',{whole:'#302b22'}),garment('boots','Schnürstiefel')
]})
const clothes=json(packWardrobe(wardrobe))
const doc={
 version:3,engine:'epic',name:'Mundstuhl · Ghoul',preset:'neutral',pose:'relaxed',
 head:{...faceSettings(),...ghoul},
 look:{skin:'#995535',eyeColor:'#775326',eyeInnerColor:'#be8836',eyeRing:73,
  hair:'crop',hairColor:'#4a3022',showHair:true,clothing:true,shade:'studio',light:'nocturne',details:95},
 attachments:{faceReferenceFront:front},wardrobeHash:hash(clothes)
}
const bytes=zipSync({'project.json':json(doc),'wardrobe.json':clothes,['assets/'+id]:photo},
 {mtime:new Date(2026,0,1),level:1})
const files=unzipSync(bytes)
assert.equal(hash(files['assets/'+id]),id)
assert.equal(hash(files['wardrobe.json']),doc.wardrobeHash)
const checked=normalizeWardrobe(JSON.parse(Buffer.from(files['wardrobe.json'])))
assert.equal(checked.items[0].regions.lapels.material.color,'#543724')
console.log(Object.keys(ghoul.values).length,checked.items.map(g=>g.name),bytes.length)
writeFileSync('ergebnis/ghoul-lederjacke.humanoit',bytes)
