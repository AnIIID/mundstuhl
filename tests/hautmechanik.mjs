// node tests/hautmechanik.mjs [--clips] im Mundstuhl-Stamm
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const read=path=>readFileSync(path,'utf8')
const head=read('web/kopf.js')
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v))
let mode='B'
// Nur den originalen Netzaufbau ohne WebGL und die lokalen Rig-Funktionen laden.
const {mesh,solve,skullRig,schaedel,jawRotation}=runInNewContext([
 read('web/schaedel.js'),head.slice(head.indexOf('function createGhoulSkin(')),
 head.slice(head.indexOf(' const unit='),head.indexOf(' const models=')),
 'const mesh=grid(false); ({mesh,solve:createGhoulSkin(mesh),skullRig,schaedel,jawRotation})'
].join('\n'),{clamp,$:()=>({value:mode}),render:{},performance})
const neutral={pitch:0,yaw:0,roll:0,jawAngle:0,jawSide:0,jawForward:0,
 width:0,corner:0,round:0,tilt:0,cheek:1}
function pose(delta={},regulate=true){
 const p={...neutral,...delta}
 solve(p,skullRig(p,561,691,393,452,740,452),regulate)
}
const {vertices,indices,cols,cut}=mesh
const field=()=>vertices.flatMap(v=>[v.skinX,v.skinY,v.skinZ])
const locked=vertices.filter(v=>v.oral>=0||v.localY===0&&Math.abs(v.u-562)<=74||
 v.v<=415||v.v>=610||Math.abs(v.u-562)>205)
function checkLocks(){
 for(const v of locked)assert.ok(v.skinX===0&&v.skinY===0&&v.skinZ===0)
 for(let i=cut*cols;i<(cut+1)*cols;i++){
  const a=vertices[i],b=vertices[i+cols]
  assert.ok(a.skinX===b.skinX&&a.skinY===b.skinY&&a.skinZ===b.skinZ)
 }
}
pose({yaw:.17,pitch:.1,roll:-.08})
assert.ok(field().every(x=>x===0),'Kopfdrehung erzeugt lokalen Zug')
const smile={width:10,corner:5}
pose(smile)
checkLocks()
const raised=field()
const left=vertices.find(v=>v.u===442&&v.localY===-40)
const right=vertices.find(v=>v.u===682&&v.localY===-40)
assert.ok(left.skinX<0&&right.skinX>0&&left.skinY<0&&right.skinY<0)
const lift=-left.skinY
pose(smile,false)
const change=Math.max(...field().map((x,i)=>Math.abs(x-raised[i])))
assert.ok(change>.001,'Nachbarregler wirkungslos')
// Die Faserzüge koppeln Heben und Senken an verschiedene Gebiete.
pose({corner:5})
const raisedY=left.skinY
pose({corner:-5})
assert.ok(raisedY<0&&left.skinY>0&&Math.abs(raisedY)>left.skinY)
assert.ok(vertices.every(v=>v.skinX===0))
pose({jawAngle:.23})
checkLocks()
assert.ok(left.skinY>0&&left.skinZ===0)
assert.ok(vertices.every(v=>v.skinX===0))
const opening=field()
pose({jawAngle:.23,jawForward:31})
assert.deepEqual(field(),opening,'Vorschub zieht Wangen')
for(const mode of ['base','xpbd','volume']){
 pose({jawAngle:.14,skinLab:{mode}})
 assert.ok(vertices.every(v=>v.skinX===0),mode+' erzeugt seitlichen Zug')
 pose({...smile,skinLab:{mode}})
 assert.ok(left.skinX<0&&right.skinX>0)
}
const jaw=p=>skullRig({...neutral,...p},561,691,393,452,740,452)
const rest=jaw({})
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
const moving=r=>[...r.jaw,r.teeth[1]]
for(const source of [0,.02,.1,.2,.35,.39]){
 const angle=jawRotation(source)
 const expected=124*Math.sin(source)-149.5*(1-Math.cos(source))
 assert.ok(Math.abs(jaw({jawAngle:angle}).motion[1]-expected)<1e-10)
 const moved=jaw({jawAngle:angle}),shifted=jaw({jawAngle:angle,jawSide:7})
 assert.deepEqual(jaw({jawAngle:angle,jawForward:31}).jaw,moved.jaw)
 assert.deepEqual(moved.teeth[0],rest.teeth[0])
 for(const i of [0,4])assert.deepEqual(moved.jaw[i],rest.jaw[i])
 for(const [i,a] of moving(rest).entries()){
  const b=moving(moved)[i]
  assert.equal(a[0],b[0])
  assert.deepEqual([...moving(shifted)[i]],[b[0]+7,b[1],b[2]])
  for(const [j,c] of moving(rest).entries()){
   assert.ok(Math.abs(distance(a,c)-distance(b,moving(moved)[j]))<1e-10)
  }
 }
 if(source){
  assert.ok(moved.motion[1]>0&&moved.motion[2]<0)
  assert.ok(distance(rest.jaw[2],moved.jaw[2])>distance(rest.jaw[1],moved.jaw[1]))
 }
}
const skew=skullRig({...neutral,jawAngle:.14},561,691,392,449,729,461)
for(const [i,x,y] of [[0,392,449],[4,729,461]])assert.ok(distance(skew.jaw[i],[x,y,skew.hingeZ])<1e-10)
pose({cheeks:[-4,-6,0,0]})
assert.ok(left.skinY<-5&&right.skinY===0,'Seiten vermischt')
pose({...smile,cheek:0})
assert.ok(field().every(x=>x===0))
pose({...smile,editing:true})
assert.ok(field().every(x=>x===0))
pose({...smile,yaw:-.15})
assert.deepEqual(field(),raised,'Pose hängt von Vorgeschichte oder Blickwinkel ab')
console.log({vertices:vertices.length,lift,change})

if(process.argv.includes('--clips')){
 const data=JSON.parse(read('_tools/riglabor/ghoul/motion.json'))
 const clips=Object.values(data.speakers).flatMap(s=>s.clips.map(c=>({...c,mean:s.mean})))
 for(const sentence of data.sentences)clips.push({...sentence,mean:data.speakers.Diego.mean})
 // 40-ms-Schritte der begrenzten Gierwinkel aus dem Diego-Clip.
 const lab={...data.speakers.Diego.clips[1],mean:data.speakers.Diego.mean}
 const raw=lab.B.map(u=>clamp(-u[17],-.18,.18))
 const yaw=i=>schaedel.frame({lab},i/25).yaw
 const filtered=raw.map((_,i)=>yaw(i))
 const jump=a=>Math.max(...a.slice(1).map((v,i)=>Math.abs(v-a[i])))
 const degrees=a=>180*jump(a)/Math.PI
 console.log({yawBefore:degrees(raw),yawAfter:degrees(filtered)})
 assert.ok(jump(filtered)<.6*jump(raw))
 assert.ok(Math.abs(yaw(660.5)-(yaw(660)+yaw(661))/2)<1e-10)
 assert.equal(yaw(661),filtered[661])
 // Orientierung aller betroffenen Dreiecke allein unter dem Hautzug.
 const triangles=[]
 for(let i=0;i<indices.length;i+=3){
  const [a,b,c]=[vertices[indices[i]],vertices[indices[i+1]],vertices[indices[i+2]]]
  if([a,b,c].every(v=>v.v<410||v.v>620||Math.abs(v.u-562)>210))continue
  const area=(b.u-a.u)*(c.v-a.v)-(c.u-a.u)*(b.v-a.v)
  if(area)triangles.push([a,b,c,area])
 }
 assert.ok(triangles.length>0)
 let frames=0,closed=0,minArea=1,maxShift=0,error=0
 for(const lab of clips)for(mode of lab.B?['B','D']:['D']){
  for(let i=0;i<lab.D.length;i++){
   const p=schaedel.frame({lab},i/25)
   pose({...p,width:clamp(p.width,-15,12),jawAngle:jawRotation(p.angle),jawSide:p.side,jawForward:p.forward})
   frames++
   error+=Math.hypot(left.skinX-p.cheeks[0],left.skinY-p.cheeks[1])
   error+=Math.hypot(right.skinX-p.cheeks[2],right.skinY-p.cheeks[3])
   if(!p.gap){checkLocks();closed++}
   for(const [a,b,c,area] of triangles){
    const x=a.u+a.skinX,y=a.v+a.skinY
    const ratio=((b.u+b.skinX-x)*(c.v+c.skinY-y)-(c.u+c.skinX-x)*(b.v+b.skinY-y))/area
    minArea=Math.min(minArea,ratio)
   }
   for(const v of vertices)maxShift=Math.max(maxShift,v.skinX**2+v.skinY**2+v.skinZ**2)
  }
 }
 console.log({clips:clips.length,frames,closed,minArea,meanTargetError:error/(2*frames),maxShift:Math.sqrt(maxShift)})
 assert.ok(closed>0&&minArea>0&&Number.isFinite(maxShift)&&error/(2*frames)<1)
}
