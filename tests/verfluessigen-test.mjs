// browser-script --acc --new --front. Misst die sichtbare Wiedergabe ohne Ton.
import {writeFile} from 'node:fs/promises'
export default async ({goto,eval:e,press,sleep})=>{
 await goto(new URL('../mundstuhl.html',import.meta.url).href)
 await sleep(600)
 const {png,...info}=await e('('+check.toString()+')()')
 await writeFile(new URL('../ergebnis/vergleich/lautvergleich.png',import.meta.url),Buffer.from(png.split(',')[1],'base64'))
 await e('('+observe.toString()+')()')
 await press('Enter')
 await sleep(2600)
 const stats=await e('('+finish.toString()+')()')
 return {info,stats}
}
function observe(){
 audio.muted=true
 $('#showPull').click()
 $('#toggle').focus()
 window.logFrames=[]
 const draw=liquidRig.draw
 liquidRig.draw=(d,t)=>{
  const then=performance.now()
  draw(d,t)
  if(session&&!clip.seeking)logFrames.push([videoFrame,t,performance.now()-then])
 }
}
function finish(){
 endSpeech()
 const rows=logFrames.filter(r=>r[1]>=.16&&r[1]<2.16)
 const times=rows.map(r=>r[2]).sort((a,b)=>a-b)
 const count=new Set(rows.map(r=>r[0])).size
 const lag=Math.max(...rows.map(([k,t])=>Math.abs(k/25-t)))
 if(count<10)throw Error('Zu wenige Videobilder '+JSON.stringify(logFrames))
 return {count,lag,median:times[times.length>>1],p95:times[Math.floor(.95*times.length)]}
}
async function check(){
 const assert=(ok,n)=>{if(!ok)throw Error(n)}
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 const sheet=document.createElement('canvas'),g=sheet.getContext('2d')
 sheet.width=1440;sheet.height=8*146
 g.fillStyle='#141618';g.fillRect(0,0,sheet.width,sheet.height)
 g.fillStyle='#c5ed97';g.font='16px system-ui'
 const slider=$('#strength'), ref=$('#unwarped')
 const frame=()=>out.getImageData(0,0,540,600).data
 let maxOutside=0, outside=0, changes=0, shots=0
 assert(renderer.value==='liquid','Verflüssigen fehlt')
 const results=[]
 // Schranke der lokalen Lippenabbildung an allen Profilstützstellen,
 // einschließlich Rundung, Ausdruck und Neigung. Ohne Wangenfeld.
 let minSlope=1-7*1.5/35
 for(const p of lipProfile)for(let j=2;j<p.length;j+=2){
  const y=p[j],span=p[j+1]
  const r=Math.abs((j-42)/40),s=clamp((r-.15)/.85)
  const up=6.3*s*s*(3-2*s),down=up+1.2*(1-r*r*(3-2*r))
  assert(span>=0&&y-.662*span-up>7&&y+.8*span+down+46<108,'Profil außerhalb der Anker')
  minSlope=Math.min(minSlope,1-1.5*(.35*span+1.65+down)/(y-.15*span+down-7),
   1-1.5*(.65*span+1.65+7+up)/46,1-9*1.5/61)
 }
 assert(minSlope>0,'Faltung im Verschiebungsfeld')
 for(const s of samples){
  $(s===samples[0]?'#first':'#second').click()
  await wait(180)
  let limited=0,closes=0
  for(let i=0;i<s.sound.length;i++){
   const target=liquidRig.goal(s,i/25)
   const params=liquidRig.solve(i,target,1)
   assert(params.every(Number.isFinite)&&params[3]>=-1&&params[3]<=.46,'Ungültige Parameter')
   if(!target[0]){closes++;assert(params[3]===-1,'Kein Verschluss')}
   if(target[0]>params[5]*(1+params[3])+1)limited++
  }
  results.push({frames:s.sound.length,limited,closes})
  const groups=s===samples[0]?[[0,192],[2,198],[4,40]]:[[6,183]]
  for(const [row,start] of groups)for(let col=0;col<6;col++){
   const k=start+col
   jump(k/25)
   for(let j=0;j<100;j++){
    await wait(16)
    if(!clip.seeking&&videoFrame===k)break
   }
   assert(videoFrame===k&&!clip.seeking,'Bildindex '+k+' / '+videoFrame)
   const [x,y,a,b]=skullTrack[k]
   const shot=(line,label)=>{
    g.drawImage(screen,x-61,y+3,122,60,col*240,line*146+25,238,117)
    g.fillText(label+'   '+(k/25).toFixed(2).replace('.',',')+' s',col*240+5,line*146+19)
   }
   const name=s===samples[0]?'A':'B'
   ref.click()
   shot(row,'Original '+name)
   const source=frame()
   ref.click()
   slider.value=0;slider.oninput()
   assert(frame().every((v,i)=>v===source[i]),'Nullstellung')
   slider.value=100;slider.oninput()
   shot(row+1,$('#soundLabel').value)
   const actual=frame()
   for(let i=0;i<actual.length;i+=4){
    const dx=(i/4)%540-x,dy=Math.floor(i/2160)-y
    const h=(dy*a-dx*b)/(a*a+b*b)
    const diff=Math.max(...[0,1,2].map(c=>Math.abs(source[i+c]-actual[i+c])))
    if(h<=6||h>170||Math.abs(dx)>160){
     maxOutside=Math.max(maxOutside,diff)
     if(diff)outside++
    }else if(diff>4)changes++
   }
   shots++
  }
 }
 assert(changes>500&&maxOutside<=2,'Verformung oder unveränderter Bereich fehlerhaft')
 $('#options').click()
 assert(!$('#liquidSettings').hidden&&$('#manualControls').hidden,'Einstellungen')
 $('#first').click()
 await wait(250)
 const cut=async(id,index)=>{
  $(id).click()
  for(let i=0;i<80&&(clip.seeking||videoFrame!==index);i++)await wait(16)
  assert(videoFrame===index,'Sprung '+id)
 }
 await cut('#atH',193)
 assert($('#soundLabel').value==='H'&&liquidRig.goal(track,7.72)[0]>10,'H fehlt')
 await cut('#atB',198)
 assert($('#soundLabel').value==='B · Verschluss'&&!liquidRig.goal(track,7.92)[0],'B fehlt')
 assert(liquidRig.goal(track,8)[0]>0,'B bleibt geschlossen')
 const snapshot=frame()
 $('#showPull').click();$('#liquidMesh').click()
 const pulls=$('#pullDistance').value
 assert(parseInt(pulls)>10&&frame().every((v,i)=>snapshot[i]===v),'SVG verändert Pixel')
 for(const svg of document.querySelectorAll('.pullMap')){
  const paths=svg.querySelectorAll('path')
  assert(paths.length===8&&paths[2].getTotalLength()>0&&[...paths].every(p=>p.getAttribute('d').includes('M')),'SVG fehlt')
 }
 ref.click()
 assert(!parseInt($('#pullDistance').value),'Züge im Original')
 ref.click()
 $('#showPull').click();$('#liquidMesh').click()
 const live=estimate('Habe ich heute Zeit')
 assert(lautRig.marked(live,.012).code==='H'&&lautRig.marked(live,.16).code==='B','Live-Text')
 const probs=lautRig.infer(soundModel.examples[0])
 const file={file:'test',probs,sound:track.sound,cues:track.sound.map((_,k)=>[k/25,'C'])}
 for(let k=0;k<probs.length;k++){
  const g=liquidRig.goal(file,k/25)
  assert(g.every(Number.isFinite)&&g.phase==='geschätzt','Eigenes Audio')
 }
 const marked={file:'markiert',marked:true,cues:[[0,'D'],[.11,'A'],[.24,'H']]}
 assert(liquidRig.goal(marked,.16)[0]===0&&liquidRig.goal(marked,.28).code==='I','Rhubarb')
 for(const button of $('#soundKeys').children){
  button.click()
  assert(videoFrame===198&&$('#soundLabel').value.includes('Vorschau'),'Standprobe')
 }
 $('#followSound').click()
 assert(frame().every((v,i)=>snapshot[i]===v),'Rückkehr zur Tonspur')
 $('#writing').click()
 jump(0)
 return {png:sheet.toDataURL(),maxOutside,outside,changes,shots,results,minSlope,pulls}
}