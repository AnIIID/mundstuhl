// Mit browser-script --acc --new --front. Kein Studiozustand und kein Lautsprecherton.
import assert from 'node:assert/strict'
export default async ({goto,eval:ev,sleep,cdp,click})=>{
  const wait=async expr=>{
    for (let i=0;i<120;i++) {
      if (await ev('!!('+expr+')')) return
      await sleep(50)
    }
    throw Error(expr+' · '+await ev('document.getElementById("status").textContent'))
  }
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.Audio=class extends Audio {
      constructor(){super();this.muted=true}
    }
    window.q=id=>document.getElementById(id)
    window.scrub=t=>{
      q('seek').value=t
      q('seek').dispatchEvent(new Event('input'))
    }
  `})
  await goto('http://127.0.0.1:8776/')
  await wait('!q("play").disabled')
  assert.equal(await ev('q("take").options.length'),7)
  const check=fn=>ev('('+fn.toString()+')()')
  const result=await check(compare)
  assert.deepEqual(result.errors,[])
  assert.equal(result.words,8)
  assert.equal(result.pairs,32)
  assert.equal(result.sealed,3)
  assert.equal(result.seekError,0)
  assert.ok(result.lips>1000 && result.cheek>100 && result.rig>500,JSON.stringify(result))
  assert.ok(result.direct && result.lag && result.reset && result.layer)
  await ev('scrub(1.74);q("speed").value=".5";q("speed").onchange();q("loop").click()')
  const cursor=await ev('q("seek").value')
  await click('#next')
  assert.ok(Math.abs((await ev('+q("seek").value'))-Number(cursor)-.04)<.0001)
  await click('#back')
  assert.equal(await ev('q("seek").value'),cursor)
  const pos=await ev('(()=>{const r=q("play").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()')
  for (const type of ['mousePressed','mouseReleased']) {
    await cdp('Input.dispatchMouseEvent',{type,...pos,button:'left',clickCount:1})
  }
  await wait('+q("seek").value>1.82')
  await click('#play')
  assert.equal(await ev('q("play").getAttribute("aria-label")'),'Abspielen')
  await click('#depth')
  await click('#closeup')
  assert.equal(await ev('q("portrait").classList.contains("depth") && q("portrait").classList.contains("close")'),true)
  await click('#photo')
  await click('#closeup')
  const samples=[]
  for (let i=1;i<7;i++) {
    await ev('q("take").value='+i+';q("take").onchange();void 0')
    await wait('!q("take").disabled && q("status").hidden')
    const data=await check(()=>{
      scrub(.5125)
      const title=q('take').selectedOptions[0].text
      const mark=q('pairs').firstChild.textContent
      const closed=!q('seal').hidden && document.querySelector('.metric .actual').value==='0,0 px'
      const valid=!/NaN|Infinity/.test(q('motionLine').getAttribute('d')+q('meters').textContent)
      const pairs=q('pairs').querySelectorAll('button').length
      return {title,mark,closed,valid,pairs}
    })
    assert.ok(data.valid)
    if (i===1) assert.ok(data.closed && data.pairs===22)
    if ([3,4].includes(i)) assert.equal(data.pairs,0)
    samples.push(data)
  }
  const voices=await ev('localVoices().length')
  if (voices) {
    await click('#custom')
    await ev('q("sentence").value="Mama probiert Paprika.";q("loadText").click()')
    await wait('q("take").value==="7" && !q("play").disabled')
    assert.ok(await ev('q("words").querySelectorAll("button").length===3 && q("pairs").textContent.startsWith("Formpaare")'))
    await ev('q("words").querySelector("button").click()')
    assert.ok(await ev('!q("seal").hidden'))
  }
  for (const [width,height] of [[1440,900],[1280,720],[390,844]]) {
    await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
    const fits=await ev('document.documentElement.scrollWidth<=innerWidth && (innerWidth<851 || document.querySelector("aside").scrollHeight<=document.querySelector("aside").clientHeight+1)')
    assert.ok(fits,'Überstand bei '+width)
  }
  assert.ok(await ev('localStorage.length===0 || !Object.keys(localStorage).some(k=>k.startsWith("mundstuhl."))'))
  const blocked=await ev('(async()=> (await fetch("/_tools/riglabor/vergleich.js")).status)()')
  assert.equal(blocked,404)
  await goto('http://127.0.0.1:8776/?zeit=1.74&tempo=0.5&nah=1')
  await wait('!q("play").disabled && q("word").textContent==="probieren"')
  assert.ok(await ev('q("portrait").classList.contains("close") && +q("speed").value===.5 && +q("seek").value===1.74 && q("play").getAttribute("aria-label")==="Abspielen"'))
  return {result,samples,voices,blocked}
}

function compare(){
  const result={words:0,pairs:0,sealed:0,errors:[]}
  for (const [box,output] of [['words','word'],['pairs','pair']]) {
    for (const b of q(box).querySelectorAll('button')) {
      b.click()
      if (q(output).textContent!==b.textContent) result.errors.push([b.textContent,q(output).textContent])
      result[box]++
      if (box==='pairs' && /^[mbp] →/.test(b.textContent) && !q('seal').hidden &&
          document.querySelector('.metric .actual').value==='0,0 px') result.sealed++
    }
  }
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
  ctx.canvas.width=1122;ctx.canvas.height=1402
  function pixels(x=470,y=541,w=180,h=80) {
    ctx.drawImage(q('face'),0,0)
    return new Uint32Array(ctx.getImageData(x,y,w,h).data.buffer)
  }
  const changed=(a,b)=>a.reduce((n,x,i)=>n+(x!==b[i]),0)
  scrub(1.74)
  const origin=pixels()
  const at=q('seek').value
  const lines=()=>q('motionLine').getAttribute('d')===q('targetLine').getAttribute('d')
  result.lag=!lines()
  q('direct').click()
  result.direct=lines() && q('seek').value===at
  result.lips=changed(origin,pixels())
  q('inertia').click()
  scrub(.2);scrub(at)
  result.seekError=changed(origin,pixels())
  const cheek=pixels(395,475,85,74)
  q('skin').value=350
  q('skin').dispatchEvent(new Event('input'))
  result.cheek=changed(cheek,pixels(395,475,85,74))
  q('defaults').click()
  result.reset=changed(cheek,pixels(395,475,85,74))===0
  q('rig').click()
  result.rig=new Uint32Array(q('overlay').getContext('2d').getImageData(0,0,1122,1402).data.buffer).filter(Boolean).length
  result.layer=changed(origin,pixels())===0
  q('rig').click()
  return result
}
