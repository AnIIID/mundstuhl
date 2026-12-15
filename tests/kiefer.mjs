export default async ({goto,eval:run,sleep})=>{
 await goto(process.env.MUNDSTUHL_URL||'http://127.0.0.1:8769/')
 await sleep(600)
 return run(`(()=>{
  const mode=$('#jawMode'), keys=[...$('#soundKeys').children]
  if(!mode.checked)mode.click()
  const angles={}
  for(const key of keys){
   key.click()
   const angle=parseFloat($('#angle').value)
   if(!Number.isFinite(angle))throw Error('Kein Gelenkwinkel für '+key.textContent)
   angles[key.textContent]=angle
  }
  if(!(angles.A>angles.I&&angles.I>0))throw Error('Kieferöffnung')
  for(const code of ['M','B','P','A']){
   keys.find(k=>k.textContent===code).click()
   const pixels=()=>zoom.canvas.toDataURL()
   const before=pixels()
   $('#tip').value=12
   $('#tip').oninput()
   const changed=before!==pixels()
   $('#resetJaw').click()
   if(changed!==(code==='A'))throw Error('Zungensichtbarkeit '+code)
   if(code!=='A'&&angles[code]!==0)throw Error('Verschluss '+code)
  }
  $('#jawPins').click()
  if(!zoom.getImageData(0,0,600,300).data.some((v,i,p)=>i%4===0&&v===197&&p[i+1]===237&&p[i+2]===151))
   throw Error('Zugpunkte fehlen')
  return angles
 })()`)
}
