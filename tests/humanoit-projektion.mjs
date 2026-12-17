import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {companionPaths} from '../_tools/humanoit/services/companion-install.mjs'
import {unzipSync} from '../_tools/humanoit/node_modules/fflate/esm/index.mjs'
import {projection} from '../scripts/export/humanoit-relief.mjs'

// Handmarken im Original (1122 × 1402). Die Messung im geladenen Modell
// kontrolliert die Anpassung in der Front, keine unabhängige 3D-Rekonstruktion.
process.env.HUMANOIT_PACKAGES_ROOT??=companionPaths().root
const {getEngine,calculate}=await import('../_tools/humanoit/src/app/models.js')
const {normalizeProject}=await import('../_tools/humanoit/src/app/storage.js')
const body=await getEngine('epic')
await body.enableHead()
await body.enableReference()
const pair=(id,lx,ly,rx,ry)=>[[body.head.mirrorVertex(id),lx,ly],[id,rx,ry]]
const groups={
 Augen:[...pair(3896,442,401,679,400),...pair(4009,517,406,606,406),
        ...pair(4050,476,381,646,382),...pair(7636,475,411,647,411)],
 Nase:[[17088,568,446],...pair(3631,557,452,579,451),...pair(11424,531,495,603,495),[17148,568,522]],
 Mund:[...pair(6135,490,577,637,577),[12691,564,574]],
 Kontur:[[2977,565,678],...pair(8143,328,389,776,383)]
}
function measure(file,current){
 const files=unzipSync(readFileSync(file))
 const read=key=>JSON.parse(Buffer.from(files[key+'.json']))
 const state=normalizeProject({...read('project'),wardrobe:read('wardrobe')})
 const {positions,joints}=calculate(body,state)
 const {position,target}=state.viewpoint
 assert.equal(position[2],1.82)
 assert.equal(position[1],target[1])
 const front=projection(positions,position[1])
 const errors=[]
 for(const [name,marks] of Object.entries(groups)){
  const distances=marks.map(([id,x,y])=>{
   const [u,v]=front(id)
   return Math.hypot(u-x,v-y)
  })
  errors.push(...distances)
  console.log(name,distances.map(x=>+x.toFixed(2)))
 }
 const mean=errors.reduce((a,b)=>a+b)/errors.length
 console.log(errors.length,'Marken · mittlerer Abstand',mean.toFixed(2),'px · Maximum',Math.max(...errors).toFixed(2),'px')
 if(current){
  assert.ok(Math.max(...errors)<.5,'Eine Frontmarke weicht um mindestens einen halben Pixel ab')
  const ref=state.attachments.faceReferenceFront,j=3*body.jointNames.indexOf('head')
  assert.ok(Math.abs(ref.height*68/24+joints[j+2]+.024-position[2])<1e-6)
  assert.ok(Math.abs(ref.y+joints[j+1]+.052-position[1])<1e-6)
  assert.ok(Math.abs(ref.x+joints[j]-position[0])<1e-6)
  assert.ok(Object.keys(state.head.precision.points).every(id=>body.head.canDetail(+id)))
 }
 return mean
}
const before=process.argv[2]&&measure(process.argv[2],false)
const now=measure('ergebnis/ghoul-lederjacke.humanoit',true)
if(before!==undefined)assert.ok(now<before)
