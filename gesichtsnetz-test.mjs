// Über browser-script mit --acc --new starten. Kein Ton, keine Uploads.
export default async ({goto,eval:e,sleep})=>{
 await goto(new URL('./mundstudio.html',import.meta.url).href)
 await sleep(500)
 const result=await e('('+checkStudio.toString()+')()')
 if(result.grid.fail||result.nose.max>2||result.seal!==0||!result.changed)throw Error(JSON.stringify(result))
 return result
}

async function checkStudio(){
 renderer.value='skin';switchRenderer()
 if(renderer.value!=='skin'||!source||clip.readyState<2)throw Error('Gesichtsnetz noch nicht bereit')
 const {vertices:v,stride:s,solve,triangles:tr}=skinRig
 const extremes=Array.from({length:20},(_,j)=>[j*5+5,j%2?112:72,100,j%3?8:-6,j%4?6:-8,0,j%5?5:-5])
 const presets=[...Object.values(poses),[100,112,0,-6,6,0,5],[0,72,100,8,-8,0,-5],...extremes]
 const grid={min:Infinity,fail:0,n:0}
 for(let i=0;i<skullTrack.length;i++){
  const spoken=samples.map(sample=>poseAt(sample.cues,i/25))
  for(const pose of [...presets,...spoken]){
   solve(i,pose,true,2,1.2,1.2,1.2)
   for(let j=0;j<tr.length;j+=3){
    const a=tr[j]*s,b=tr[j+1]*s,c=tr[j+2]*s
    const area=(v[b]-v[a])*(v[c+1]-v[a+1])-(v[b+1]-v[a+1])*(v[c]-v[a])
    if(area<grid.min){grid.min=area;grid.example=[pose,i,j/3]}
    if(!(area>0))grid.fail++
    grid.n++
   }
  }
 }
 async function waitForSeek(t){
  for(let i=0;i<60;i++){
   await new Promise(r=>setTimeout(r,25))
   if(!clip.seeking&&videoFrame===Math.round(t*25))return
  }
  throw Error('Zeitposition nicht erreicht: '+t)
 }
 const originalFrame=document.createElement('canvas')
 originalFrame.width=540
 originalFrame.height=600
 const g=originalFrame.getContext('2d',{willReadFrequently:true})
 const nose={frames:0,max:0}
 for(const t of [0,.16,.44,1.08,1.6,1.64,1.68,1.72,1.76,1.8,2.4,3.8,4.32,5.2,6.12,7.44,8]){
  jump(t)
  await waitForSeek(t)
  const [x,y]=skullTrack[videoFrame].map(Math.round)
  g.drawImage(clip,0,60,540,600,0,0,540,600)
  const a=g.getImageData(x-21,y-28,42,26).data
  const b=out.getImageData(x-21,y-28,42,26).data
  for(let i=0;i<a.length;i++)nose.max=Math.max(nose.max,Math.abs(a[i]-b[i]))
  nose.frames++
 }
 $('#inspect').click()
 await waitForSeek(1.68)
 const seal=values[0]
 const closed=out.getImageData(270,360,60,40).data
 choose(poses.A)
 const open=out.getImageData(270,360,60,40).data
 const changed=open.some((v,i)=>Math.abs(v-closed[i])>50)
 return {grid,nose,seal,changed}
}
