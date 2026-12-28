// Den normalen Einstieg testen, ohne künstliche Figurenparameter oder einen zweiten Server.
import assert from 'node:assert/strict'

export default async ({cdp,goto,click,eval:ev,sleep})=>{
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{value:sessionStorage})"})
 const base=process.env.MUNDSTUHL_URL||'http://127.0.0.1:8766/'
 await goto(new URL('/web/ghoul.html?live=1&sprechprobe=1',base).href,{until:'#cast'})
 const ready="!!active?.sections?.length && [...document.querySelectorAll('#characters button')].every(b=>!b.disabled && b.querySelector('img')?.naturalWidth)"
 for(let i=0;i<120&&!await ev(ready);i++)await sleep(100)
 const menu=await ev("[...document.querySelectorAll('#characters button')].map(b=>[b.id,b.disabled,b.querySelector('img').naturalWidth])")
 assert.ok(menu.length>=4&&await ev(ready),JSON.stringify(menu))
 const played=[]
 for(const id of ['ghulfrau','fiete','vault','ghoul','fiete']){
  await click('#cast',{until:'#characters'})
  await click('#'+id,{until:{hidden:'#characters'}})
  const selected=await ev("({id:avatarIds[avatarIndex],label:$('#cast span').textContent,thumb:$('#cast img').src,option:$('#liveAvatar').value})")
  assert.equal(selected.id,id)
  assert.equal(selected.option,id)
  assert.equal(selected.thumb,await ev("$('#"+id+" img').src"))
  if(played.includes(id)||!['ghulfrau','fiete'].includes(id))continue
  await click('#listen',{until:'#play[aria-label="Pause"]'})
  const start=await ev('media.currentTime')
  await sleep(350)
  assert.ok(await ev('media.currentTime')>start,selected.label)
  assert.equal(await ev("$('#face').getContext('webgl2').getError()"),0)
  await click('#play',{until:'#play[aria-label="Abspielen"]'})
  played.push(id)
 }
 return {menu,played}
}
