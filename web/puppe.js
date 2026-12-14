// Lokales Verschiebungsfeld im aktuellen Videobild. Alle Wege in Bildpixeln.
const baseFrame=document.createElement('canvas')
baseFrame.width=540;baseFrame.height=600
const baseBrush=baseFrame.getContext('2d')
let puff=0,probeFrame=0
function articulation(data,t){
 values=poseAt(data.cues,t)
 if(renderer.value==='skin')values=skinRig.smoothPose(data.cues,t,values)
 puff=0
 $('#phase').value=''
 if(!$('#enabled').checked)return
 const expression=+$('#mood').value
 values[3]=Math.max(-6,Math.min(8,values[3]+(expression===1?3:expression===-1?-3:0)))
 for(const [at,letter] of data.bursts||[]){
  const dt=t-at
  if(dt<-.095||dt>.105)continue
  const seal=clamp((dt+.095)/.045)*clamp((.04-dt)/.04)
  puff=Math.max(puff,seal*(letter==='p'?1:.6))
  values[0]*=1-seal
  if(dt>.02&&data.cues.some(([a,c])=>a>=at&&a<at+.14&&c!=='X'&&c!=='A'))
   values[0]=Math.max(values[0],22*Math.sin(Math.PI*(dt-.02)/.085))
  $('#phase').value=letter.toUpperCase()+(dt<0?' · Druck':' · Lösung')
 }
}
function deform(frameIndex,scale){
 if(!$('#enabled').checked)return
 const pts=anchorsByFrame[frameIndex], mood=+$('#mood').value
 const eye=+$('#eyes').value/100
 const air=+$('#pressure').value/100*puff
 const gap=pts[10][1]-pts[9][1]
 const jaw=Math.max(-10,Math.min(10,(values[0]*.21*scale-gap)*.42+values[4]*.32))*$('#hinge').value/100
 const lift=mood===1?4:mood===-1?-1:0
 const moves=[]
 function add(i,r,dx,dy){moves.push([...pts[i],r*scale,dx*scale,dy*scale])}
 add(2,76,0,jaw)
 for(let i=0;i<2;i++){
  const sign=i?1:-1
  add(i,65,sign*(air*5+(100-values[1])*(-.035)), -lift-air*1.6+jaw*.12)
  add(3+i,62,sign*air*2,jaw*.55)
  add(5+i,38,0,-eye*mood*3)
  add(7+i,24,0,eye*(mood===2?-2.4:mood===1?1.6:0))
 }
 const [cx,cy]=tracking[frameIndex]
 const left=Math.max(1,Math.floor(cx-180*scale)),top=Math.max(1,Math.floor(cy-200*scale))
 const w=Math.min(539-left,Math.ceil(360*scale)),h=Math.min(599-top,Math.ceil(380*scale))
 // file:// erlaubt das Zeichnen des Videos, sperrt aber Pixelzugriff.
 // Schmale Streifen mit stetigem Anschluss entlang der Hauptbewegung.
 baseBrush.drawImage(clip,0,60,540,600,0,0,540,600)
 const step=5
 for(let j=top;j<top+h;j+=step){
  let lastX=0,lastY=0
  for(let i=left;i<left+w;i+=step){
   let dx=0,dy=0
   for(let k=0;k<moves.length;k++){
    const [x,y,r,u,v]=moves[k]
    const a=1-((i+step-x)**2+(j+step/2-y)**2)/(r*r)
    if(a>0){dx+=a*a*u;dy+=a*a*v}
   }
   if(dx||dy||lastX||lastY){
    out.drawImage(baseFrame,i-lastX,j-(lastY+dy)/2,step+lastX-dx,step,i,j,step,step)
   }
   lastX=dx;lastY=dy
  }
 }
 if($('#pins').checked){
  out.fillStyle='#c5ed97'
  for(const [x,y,,u,v] of moves){
   out.beginPath();out.arc(x+u,y+v,3,0,Math.PI*2);out.fill()
  }
 }
}
for(const el of document.querySelectorAll('#rig input,#rig select'))el.oninput=()=>{
 if(track&&!session&&!running&&$('#phase').value)articulation(track,audio.currentTime)
 render()
}
$('#probe').onclick=()=>{
 stop()
 const start=performance.now()
 const data={cues:[[0,'D'],[.11,'A'],[.23,'D'],[.5,'X']],bursts:[[.21,'p']]}
 function advance(now){
  const t=(now-start)/4000
  articulation(data,t);render()
  if(t<.5)probeFrame=requestAnimationFrame(advance)
 }
 probeFrame=requestAnimationFrame(advance)
}
