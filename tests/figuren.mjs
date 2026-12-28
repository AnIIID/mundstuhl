// Gleiche Prüfungen für den Ghul und alle Figuren mit eigenen Ebenen.
// FIGUR wählt eine Figur, ohne Angabe laufen alle nacheinander.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

const names=(process.env.FIGUR||'ghoul,ghulfrau,fiete').split(',')
export default async ({cdp,goto,sleep,eval:ev})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 const all={}
 for(const id of names){
  await goto(new URL('web/ghoul.html?live=1&sprechprobe=1'+(id==='ghoul'?'':'&figur='+id),process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/').href)
  for(let i=0;i<200&&!await ev(`!!active?.sections?.length&&avatarIds[avatarIndex]==='${id}'`);i++)await sleep(60)
  const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:'('+test.toString()+')('+JSON.stringify(id)+')',awaitPromise:true,returnByValue:true})
  assert.ok(!exceptionDetails,exceptionDetails?.exception?.description)
  const {sheet,...r}=result.value
  writeFileSync('ergebnis/vergleich/figur-'+id+'-sprechen.jpg',Buffer.from(sheet.split(',')[1],'base64'))
  all[id]=r
 }
 for(const [id,r] of Object.entries(all)){
  const note=id+' '+JSON.stringify(r)
  assert.equal(r.glError,0,note)
  assert.equal(r.closedIris,0,note)
  assert.ok(r.openIris>400,note)
  assert.ok(r.seals>5&&r.sealed===r.seals,note)
  assert.ok(r.maxGap>9,note)
  assert.ok(r.toothDrift<.01,note)
  assert.ok(r.hair>1&&r.jacket>0,note)
  if(id!=='ghoul')assert.equal(r.scenery,0,note)
 }
 writeFileSync('docs/figuren.json',JSON.stringify(all,null,1)+'\n')
 return all
}

async function test(id){
 stopIdle()
 const canvas=$('#face'),gl=canvas.getContext('webgl2'),fig=globalThis.figures?.[id]??(typeof figures==='undefined'?null:figures[id])
 const k=fig?.k||1,put=(x,y)=>fig?[(x-562)*k+fig.mouth[0],(y-574)*k+fig.mouth[1]]:[x,y]
 const read=(x,y,w,h)=>{
  const d=new Uint8Array(w*h*4)
  gl.readPixels(Math.round(x),canvas.height-Math.round(y+h),w,h,gl.RGBA,gl.UNSIGNED_BYTE,d)
  return d
 }
 const differ=(a,b,limit=8)=>{
  let n=0
  for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>limit)n++
  return n
 }
 const base={angle:0,gap:0,width:0,round:0,tilt:0,corner:0,chin:1,cheek:1,brow:0,roll:0,yaw:0,pitch:0,blink:0,purse:true}
 const pose=(p,x=0)=>{gazeTarget.x=x;gazeTarget.y=0;preview={...base,...p};paint(0)}
 const eyes=fig?fig.eyes:[[476,396],[647,396]]
 const iris=blink=>{
  const shot=x=>{pose({blink},x);return eyes.map(([a,b])=>{const [u,v]=put(a-38,b-16);return read(u,v,Math.round(76*k),Math.round(34*k))})}
  const a=shot(-1),b=shot(1)
  return a.reduce((n,d,i)=>n+differ(d,b[i],0),0)
 }
 const out={closedIris:iris(1),openIris:iris(0)}
 // Kulisse neben dem Kopf bei stärkster Kopfbewegung.
 const strips=()=>[read(0,60,70,640),read(1052,60,70,640)]
 pose({});const still=strips()
 pose({yaw:.17,roll:.1,pitch:.12});out.scenery=strips().reduce((n,d,i)=>n+differ(d,still[i],0),0)
 // Abstände der Zahnpunkte bei jeder Öffnung.
 out.toothDrift=0
 for(let g=0;g<=24;g+=3){
  pose({gap:g,angle:g/80})
  for(const [a,b,c] of render.bones?skullRig({...base,shape:{curve:100},jawAngle:g/90,jawSide:2},561,691,393,452,740,452).dentalPlanes:[]){
   const d=(p,q)=>Math.hypot(...p.map((v,i)=>v-q[i]))
   out.toothDrift=Math.max(out.toothDrift,Math.abs(d(a,b)-16),Math.abs(d(a,c)-16))
  }
 }
 preview=null
 gazeTarget.x=0
 // Während des Sprechens den Abstand beider Lippenkanten im Netz ablesen.
 const stride=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4
 const data=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4)
 const gapNow=()=>{
  gl.getBufferSubData(gl.ARRAY_BUFFER,0,data)
  let top=-1,low=-1
  const [cx]=put(562,574)
  for(let i=0,best=[9,9];i<data.length;i+=stride){
   const oral=data[i+5],d=Math.abs(data[i+2]*1122-cx)
   if(oral===0&&d<best[0]){best[0]=d;top=i}
   if(oral===1&&d<best[1]){best[1]=d;low=i}
  }
  return (data[low+1]-data[top+1])*1402/k
 }
 expression.value='alive';hairMode.value='fine'
 out.maxGap=0;out.seals=0;out.sealed=0
 // Dieselben Lautzeiten wie in den Prüfungen des Ghuls.
 for(const name of ['frage','umlaut','kontakt']){
  $('#example').value=name
  await $('#example').onchange()
  stopIdle()
  for(let t=.1;t<media.duration;t+=.12){paint(t);out.maxGap=Math.max(out.maxGap,gapNow())}
  for(const part of active.sections)for(const ph of articulation.track(part.marks).phones){
   if(!'MBP'.includes(ph.code))continue
   out.seals++
   paint(part.start+Math.max(0,ph.at))
   if(gapNow()<.05)out.sealed++
  }
 }
 const end=media.duration
 // Haare und Kleidung gegen die starre Fassung.
 out.hair=0
 for(let t=.3;t<end;t+=.35){
  const h=hairMotion(t,u=>hairPose(u,t),true,true)
  out.hair=Math.max(out.hair,...h.map(v=>Math.hypot(v.x,v.y)))
 }
 const t=end*.55,[jx,jy]=put(330,900)
 $('#leather').checked=true;paint(t);const a=read(jx,jy,120,120)
 $('#leather').checked=false;paint(t);out.jacket=differ(a,read(jx,jy,120,120),0);$('#leather').checked=true
 const begin=performance.now();for(let i=0;i<20;i++)paint(end*i/20);gl.finish();out.msPerFrame=+((performance.now()-begin)/20).toFixed(1)
 const s=document.createElement('canvas'),pen=s.getContext('2d')
 s.width=4*420;s.height=2*525
 for(let i=0;i<8;i++){paint(end*(i+.6)/8.4);pen.drawImage(canvas,120,0,882,1102,i%4*420,Math.floor(i/4)*525,420,525)}
 out.glError=gl.getError()
 out.sheet=s.toDataURL('image/jpeg',.92)
 return out
}
