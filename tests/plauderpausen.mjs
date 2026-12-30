import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const state={
 avatarIds:['ghoul','vault','ghulfrau','fiete'],avatarIndex:0,
 defaultRoles:['Rost','Bunker','Pumpe','Radio'],
 character:()=>({role:state.role}),readLocal:()=>-1,saveLocal(){}
}
vm.runInNewContext(readFileSync(new URL('../web/plaudern.js',import.meta.url),'utf8'),state)
for(const [i,role] of state.defaultRoles.entries()){
 state.avatarIndex=i
 state.role=role
 assert.ok(state.chatOpening({kind:'hello'},{}).words.length)
 state.role='Eigener Charakter'
 assert.equal(state.chatOpening({kind:'hello'},{}),undefined)
}
for(const [rate,seconds] of [['often',12],['normal',30],['slow',60]]){
 const c=state.newCompanion(rate,()=>0)
 const gap=seconds*1000
 const tick=(ms,idle=true)=>c.poll(ms,true,false,idle)
 assert.equal(c.poll(0,false,true,true),null)
 assert.equal(tick(1000),null)
 assert.equal(tick(2299),null)
 assert.equal(tick(2300).kind,'hello')
 c.wait(5000)
 assert.equal(tick(5000+gap-1),null)
 assert.equal(tick(5000+gap,false),null)
 assert.equal(tick(5001+gap).kind,'pause')
 assert.equal(tick(5002+2*gap).kind,'pause')
 const fourth=tick(5003+3*gap)
 if(rate==='often')assert.equal(fourth.kind,'pause')
 else assert.equal(fourth,null)
 const t=6000+3*gap
 c.heard(t,'Was soll das?',true)
 assert.equal(c.moodAt(t+1100),'genervt')
 c.heard(t+1200,'Danke',false)
 assert.equal(c.moodAt(t+1400),'fröhlich')
 assert.equal(tick(t+1200+gap).kind,'pause')
 const away=t+1600+gap
 c.poll(away,false,true,true)
 assert.equal(tick(away+1300),null)
 c.poll(away+2000,false,true,true)
 assert.equal(tick(away+8000),null)
 assert.equal(tick(away+10500).kind,'return')
}
const switcher=state.newCompanion('slow',()=>0)
const tick=t=>switcher.poll(t,true,false,true)
tick(0)
assert.equal(tick(1300).kind,'hello')
switcher.setRate('often',2000)
assert.equal(tick(13999),null)
for(let i=0;i<6;i++)assert.equal(tick(14000+i*12000).kind,'pause')
switcher.setRate('normal',80000)
assert.equal(tick(120000),null)
console.log('Vier Rollen, eigene Prompts, drei Intervalle, Frequenzwechsel, Ruhe, Laune und Rückkehr geprüft.')
