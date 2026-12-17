// Gesichtsregler des Humanoit-Editors, relativ zum neutralen Gesicht.
const anatomy={
 rimDepth:75,glabellaDepth:-36,foreheadRound:30,foreheadPlane:-6,globeDepth:-35,canthalSpan:47,irisHeight:24,cornerFold:71,lidFoldHeight:31,templeCurve:-52,upperWidth:42,
 malarShelf:66,cheekPeak:74,cheekLift:21,hollow:60,buccalExtension:-63,
 lowerPad:-38,canineHollow:58,masseter:-45,orbitalFullness:-94,tearTrough:90,
 lidHood:76,lidPad:83,lidFold:74,chinSquare:32,chinPad:36,chinGroove:45,
 underJaw:90,throatSet:68,submentalCurve:53,jawBorder:75,
 tipLift:78,tipRound:17,tipSpan:55,supratip:40,rimLift:83,rimCover:-93,nostrilSpan:95,alarSpan:0,
 nasalDrop:63,wingFlare:-43,septum:37,noseBase:-22
}
export const ghoul={
 preset:'neutral',
 anatomy:{left:{...anatomy},right:{...anatomy,hollow:72,cheekPeak:65,lidHood:87}},
 lashes:'ShortSparse',
 expression:{corrugatorL:.48,corrugatorR:.57,depressorBrowL:.28,depressorBrowR:.31,procerus:.32,lidRaise:0,squint:.17,blink:.065},
 teeth:{wear:.55,recession:.35,variation:.24},
 transforms:{nose:{translation:[2.15,-2,-12],scale:.77},cheek_L:{translation:[-1,0,-3]}},
 edits:{17088:[0,3,-14],17148:[0,-1.8,-2],11424:[-2,0,-1.5],5369:[-1,0,-2]},
 values:{
  faceWidth:-15,temples:-52,forehead:92,skullDepth:8,
  browHeight:-96,browArch:-28,browDepth:55,
  eyeSize:4,eyeDepth:-79,eyeSpace:65,eyeWidth:30,eyeTilt:12,eyeOpen:21,
  bridge:-90,noseDepth:-100,noseWidth:23,noseLength:94,tipAngle:56,
  cheekbone:88,cheekHeight:38,cheekVolume:-69,
  mouthDepth:-45,mouthWidth:91,mouthHeight:-49,upperLip:-81,lowerLip:-59,cornerLift:-13,
  jawWidth:-23,jawHeight:-24,chinLength:10,chinWidth:12,chinDepth:42,
  earAngle:99,earSize:48,earHeight:62
 }
}

import {readFileSync,writeFileSync} from 'node:fs'
import {sculpt,projection} from './humanoit-relief.mjs'
import {scarf} from './humanoit-halstuch.mjs'
import {portrait,partedHair,surfaceMaps,leatherMap} from './humanoit-portrait.mjs'
import {companionPaths} from '../../_tools/humanoit/services/companion-install.mjs'
import {landmarks} from '../../_tools/humanoit/src/precision/balance/geometry.js'
import {validate} from '../../_tools/humanoit/src/platform/project-file.js'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {zipSync,unzipSync} from '../../_tools/humanoit/node_modules/fflate/esm/index.mjs'
import {controls,faceSettings} from '../../_tools/humanoit/src/head/catalog.js'
import {defaultEyes,checkedPair} from '../../_tools/humanoit/src/portrait/creator-eyes.js'
import {normalizeWardrobe,packWardrobe} from '../../_tools/humanoit/src/clothing/wardrobe.js'
import {validateReference} from '../../_tools/humanoit/src/app/reference-data.js'

const hash=data=>createHash('sha256').update(data).digest('hex')
const json=data=>Buffer.from(JSON.stringify(data))
const photo=readFileSync('quelle/ghoul-lederjacke.png')
const colorMap=await leatherMap(photo)
const profiles=readFileSync('quelle/ghoul-profile-nacken-dreiviertel.png')
const id=hash(photo)
for(const [key,n] of Object.entries(ghoul.values)){
 const def=controls.find(c=>c.id===key)
 assert.ok(def&&def.min<=n&&n<=def.max,key)
}

function garment(type,name,colors={}){
 const regions={}
 for(const [key,color] of Object.entries(colors))regions[key]={material:{color,
  ...(type==='motoJacket'&&['whole','body','lapels','sleeves'].includes(key)||type==='longTee'&&key==='body')?
   {colorMap,mapScale:8.3,roughness:.79,weaveContrast:.18,weaveTiling:52,weaveNormalStrength:.67}:{}
 }}
 return {id:type,type,name,regions,visible:true}
}
const leather='#73604c',lapels='#765c40'
const wardrobe=normalizeWardrobe({version:2,selected:'motoJacket',items:[
 garment('motoJacket','Lederjacke',{whole:leather,body:leather,lapels,sleeves:leather,
  thread:'#a16e40',hardware:'#906734',welts:'#2b1d15',belt:leather}),
 garment('longTee','Unterhemd',{whole:'#3b291a',body:'#65503b',finish:'#765338',sleeves:'#59412c'}),
 garment('cargo','Cargohose',{whole:'#302b22'}),garment('boots','Schnürstiefel')
]})
const clothes=json(packWardrobe(wardrobe))
// Die Node-Version der Engine sucht ohne diese Angabe im alten Paketordner.
process.env.HUMANOIT_PACKAGES_ROOT??=companionPaths().root
const {getEngine,calculate}=await import('../../_tools/humanoit/src/app/models.js')
const {normalizeProject}=await import('../../_tools/humanoit/src/app/storage.js')
const eyes=structuredClone(defaultEyes)
for(const eye of Object.values(eyes)){
 Object.assign(eye.Sclera,{bUseCustomTint:true,Tint:[.74,.61,.38,1],VascularityIntensity:.65})
 Object.assign(eye.Iris,{GlobalTint:[1.28,1.04,.47,1],GlobalSaturation:1.55})
 eye.Pupil.Dilation=.96
 eye.Cornea.Size=.162
}
const doc={
 version:3,engine:'epic',name:'Mundstuhl · Ghoul',preset:'neutral',pose:'relaxed',
 ranges:{showMeasurements:false},targets:{0:178,28:-1.6,27:-1.05,10:34},
 head:{...faceSettings(),...ghoul},
 look:{textureOverrides:true,mapFaceStrength:100,skin:'#a96643',eyeColor:'#663a0d',eyeInnerColor:'#80521a',eyeInnerMix:58,eyeRing:73,
  eyeSource:'creator',creatorEyes:checkedPair(eyes),eyeWetness:21,
  hair:'studio',groom:partedHair(),hairColor:'#3b261b',showHair:true,browDensity:7,browColor:'#483025',
  clothing:true,shade:'studio',light:'nocturne',details:95,
  backdrop:'#23230f',ambientPower:66,ambientColor:'#ffdfb4',keyPower:114,
  keyElevation:34,lightAngle:61,fillPower:39,fillColor:'#ffe3c3',edgePower:24,
  rimIndependent:true,rimAngle:63,rimElevation:23,rimPower:114,rimColor:'#ffb55b',
  point1Power:.42,point1X:-16,point1Y:178,point1Z:-6,point1Color:'#ff9e38',point2Power:.055,point2X:-19,point2Y:140,point2Z:-6,point2Color:'#ffac41',
  skinScatter:7,skinTexture:99,skinNormal:94,skinGrain:67,skinPoreScale:164,skinCrevice:98,
  skinDry:84,skinCavity:94,skinLines:99,skinEye:86,skinMottle:82,skinSun:45,skinRoughness:95,
  skinOil:1,skinPatchTone:78,skinPatchFlush:45,skinPatchSize:12,skinSpots:36,
  ...portrait(photo)},
 wardrobeHash:hash(clothes)
}
const body=await getEngine(doc.engine)
await body.enableReference()
await body.enableHead()
const points={}
doc.head.precision={version:1,points}
const state=normalizeProject({...doc,wardrobe})
const initial=calculate(body,state)
const eyeY=p=>landmarks(i=>p.subarray(3*i,3*i+3),body.head.mirrorVertex).origin[1]
const focus=eyeY(initial.positions)-.1296
sculpt(body,initial.positions,focus,points)
const m=calculate(body,normalizeProject({...doc,wardrobe}))
const point=i=>Array.from(m.positions.subarray(3*i,3*i+3))
// photoGuide legt die Ebene 52 mm über und 24 mm vor das Kopfgelenk.
// In der gespeicherten Perspektive soll ihr Bild das ganze Bildfeld füllen.
const j=body.jointNames.indexOf('head')*3
const front={id,name:'ghoul-lederjacke.png',flip:false,rotation:0,
 x:-m.joints[j],y:focus-m.joints[j+1]-.052,height:(1.82-m.joints[j+2]-.024)*24/68}
validateReference(front)
doc.attachments={faceReferenceFront:front}
const assets={['assets/'+id]:photo}
for(const [slot,data] of Object.entries(await surfaceMaps(body,photo,profiles,projection(m.positions,focus),m.positions))){
 const key=hash(data)
 doc.attachments[slot]={id:key,name:'ghoul-'+slot+'.png'}
 assets['assets/'+key]=data
}
const cloth=await scarf(colorMap)
const clothId=hash(cloth)
doc.attachments.outer={id:clothId,name:'ghoul-halstuch-lederbesatz.glb',fit:'anchor'}
assets['assets/'+clothId]=cloth
doc.look.outer='custom'
doc.viewpoint={position:[0,focus,1.82],target:[0,focus,.045],crop:'head',side:'both'}
const project=projection(m.positions,focus)
const span=i=>project(i)[0]-project(body.head.mirrorVertex(i))[0]
console.log('Frontprojektion in Pixeln',{eyes:Math.round((span(3896)+span(4009))/2),mouth:Math.round(span(6135)),
 nose:Math.round(span(11424)),noseY:Math.round(project(17148)[1]),lipY:Math.round(project(12691)[1]),
 tipDepthMM:Math.round((point(17088)[2]-point(2909)[2])*1000)})
assert.ok(m.positions.every(Number.isFinite))
const bytes=zipSync({'project.json':json(doc),'wardrobe.json':clothes,...assets},
 {mtime:new Date(2026,0,1),level:1})
await validate(bytes,hash)
const files=unzipSync(bytes)
assert.equal(hash(files['assets/'+id]),id)
assert.equal(hash(files['wardrobe.json']),doc.wardrobeHash)
const checked=normalizeProject({...JSON.parse(Buffer.from(files['project.json'])),wardrobe:JSON.parse(Buffer.from(files['wardrobe.json']))})
assert.equal(checked.wardrobe.items[0].regions.lapels.material.color,lapels)
assert.ok(checked.wardrobe.items[0].regions.lapels.material.colorMap===colorMap)
assert.deepEqual(checked.head.precision,doc.head.precision)
assert.deepEqual(checked.head.anatomy,doc.head.anatomy)
assert.deepEqual(checked.look.creatorEyes,doc.look.creatorEyes)
assert.deepEqual(checked.look.groom,doc.look.groom)
// Mittlere Lippenmarken laut Humanoits Auto Align. Die vertikale Differenz
// misst die Kieferprobe, ein vollständiger Lippenschluss braucht mehr Punkte.
const jaw=[0,.5,1,0].map(jawOpen=>{
 const test=structuredClone(checked)
 test.head.expression.jawOpen=jawOpen
 const {positions:p}=calculate(body,test)
 assert.ok(p.every(Number.isFinite))
 return (p[2905*3+1]-p[12691*3+1])*1000
})
assert.ok(Math.abs(jaw[0])<1&&jaw[1]>5&&jaw[2]>jaw[1]&&Math.abs(jaw[3]-jaw[0])<.01)
console.log('Vertikaler Abstand der Lippenmitte in mm',jaw.map(x=>+x.toFixed(2)))
console.log(Object.keys(ghoul.values).length,checked.wardrobe.items.map(g=>g.name),bytes.length)
writeFileSync('ergebnis/ghoul-lederjacke.humanoit',bytes)
