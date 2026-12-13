// Pro Zeitschritt die acht günstigsten Bewegungspfade behalten.
const atlas=new Image(), natural=$('#natural')
const seals=new Set([25,61,81,146,147,148,149,214,263,279])
function planMouth(data,duration){
 const path=new Uint16Array(Math.ceil(duration*25))
 let beam=[],cue=0
 for(let k=0;k<path.length;k++){
  const t=k/25
  while(data.cues[cue+1]?.[0]<=t)cue++
  const [open,width]=poseAt(data.cues,t,cue)
  const seal=open<3||data.bursts?.some(([at])=>at-t>=0&&at-t<.055)
  const yaw=mouthFrames[k%mouthFrames.length][6],best=[]
  for(let i=0;i<mouthFrames.length;i++){
   if(seal&&!seals.has(i))continue
   const f=mouthFrames[i]
   const fit=((f[4]-open*.215)/3)**2+((f[5]-(width*.83))/9)**2+((f[6]-yaw)/5)**2
   if(best.length===8&&fit>=best[7].cost)continue
   let cost=Infinity,prev
   for(const b of beam){
    const g=mouthFrames[b.i]
    let motion=0
    for(let j=7;j<15;j++)motion+=(g[j]-f[j])**2
    const c=b.cost+motion/130+(i===b.i+1?0:i===b.i?.35:1.55)
    if(c<cost){cost=c;prev=b}
   }
   cost=fit+(prev?cost:0)
   if(best.length===8&&cost>=best[7].cost)continue
   best.push({cost,prev,i})
   best.sort((a,b)=>a.cost-b.cost)
   if(best.length>8)best.pop()
  }
  const min=best[0].cost
  for(const b of best)b.cost-=min
  beam=best
 }
 let b=beam[0]
 for(let k=path.length-1;k>=0;k--){path[k]=b.i;b=b.prev}
 return path
}
const tile=document.createElement('canvas')
tile.width=176;tile.height=112
const pen=tile.getContext('2d')
pen.setTransform(88,0,0,56,88,56)
const fade=pen.createRadialGradient(0,0,.68,0,0,1)
fade.addColorStop(0,'black');fade.addColorStop(1,'transparent')
function drawNatural(data,t){
 if(clip.readyState<2||clip.seeking)return
 const [x,y,a,s]=mouthFrames[videoFrame]
 const k=Math.min(data.path.length-1,Math.max(0,Math.floor(t*25+.0001)))
 const i=data.path[k]
 pen.globalCompositeOperation='copy'
 pen.drawImage(atlas,i%16*176,Math.floor(i/16)*112,176,112,-1,-1,2,2)
 pen.globalCompositeOperation='destination-in'
 pen.fillStyle=fade;pen.fillRect(-1,-1,2,2)
 out.drawImage(clip,0,60,540,600,0,0,540,600)
 out.save();out.translate(x,y);out.rotate(a);out.scale(s,s)
 out.drawImage(tile,-88,-24);out.restore()
 zoom.drawImage(screen,x-80,y-9,160,80,0,0,600,300)
}
atlas.onload=()=>{natural.disabled=false}
atlas.onerror=()=>$('#status').textContent='Mundbilder fehlen · 2D aktiv'
$('#marks').onchange=async e=>{
 const file=e.target.files[0],target=track
 e.target.value=''
 if(!file||!target?.file)return
 try{
  const {mouthCues,metadata}=JSON.parse(await file.text())
  if(!Array.isArray(mouthCues)||!mouthCues.length)throw Error()
  const cues=[]
  let last=0
  for(const {start,end,value} of mouthCues){
   if(!Number.isFinite(start)||!Number.isFinite(end)||start<last||end<=start||
      typeof value!=='string'||! /^[A-HX]$/.test(value))throw Error()
   if(start>last)cues.push([last,'X'])
   cues.push([start,value]);last=end
  }
  if(track!==target)return
  if(!Number.isFinite(audio.duration)||last>audio.duration+.1)throw Error()
  cues.push([last,'X'])
  const ctc=metadata?.ctc
  if(ctc!==undefined&&(!Array.isArray(ctc)||!ctc.length||!ctc.every((row,i)=>
   Array.isArray(row)&&Number.isFinite(row[0])&&row[0]>=0&&row[0]<=audio.duration+.1&&
   (!i||row[0]>=ctc[i-1][0])&&typeof row[1]==='string'&&/^[a-zäöüß|]$/.test(row[1]))))throw Error()
  target.cues=cues;target.marked=true;target.path=null;target.marks=ctc
  target.text=typeof metadata?.text==='string'?metadata.text:''
  syncUI()
  $('#mode').textContent='Eigene Aufnahme · '+mouthCues.length+' Lautmarken'
  drawAt(audio.currentTime)
 }catch{if(track===target)message.textContent='Lautmarken prüfen (Rhubarb JSON, Zeiten innerhalb der Aufnahme).'}
}
