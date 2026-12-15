import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {scoreFor,targets,simulate,sample,standard,skinPoints} from './artikulation.mjs'

const source=['daten/lautabgleich.js','daten/lautdaten.js','web/laute.js']
  .map(s=>readFileSync(new URL('../../'+s,import.meta.url),'utf8')).join('\n')
const {rig,takes}=runInNewContext(source+'\nlautRig.loadProfiles(); ({rig:lautRig,takes:paarTest})')
const score=scoreFor(takes[0],rig)
const rows=targets(score,3.8,rig)

test('Beide Aufnahmen nutzen die IPA-Paare, auch bei mehrteiligen Vokalen',()=>{
  assert.equal(score.pairs.length,32)
  assert.equal(scoreFor(takes[1],rig).pairs.length,22)
  assert.deepEqual(score.phones.slice(0,7).map(p=>p.code),['T','U','T','ə','T','M','O'])
  assert.equal(score.phones.filter(p=>p.code==='OI').length,2)
  assert.ok(score.phones.some(p=>p.code==='AU'))
  const track=simulate(rows)
  assert.ok(sample(track,3.42).goal.round>.7)
  assert.ok(sample(track,2.0325).goal.gap < sample(track,2.5925).goal.gap*.55)
  const guessed=scoreFor({marks:takes[0].marks},rig)
  assert.ok(!guessed.curated && guessed.pairs.length>0)
})

test('M, B und P schließen vor und an jeder Marke, der Kiefer bleibt beweglich',()=>{
  let sealed=0
  for (const take of takes) {
    const score=scoreFor(take,rig)
    const input=targets(score,4,rig)
    for (const options of [standard,{...standard,lips:180,damping:65},{...standard,damping:140}]) {
      const track=simulate(input,options)
      for (const {time,code} of score.phones.filter(p=>['B','P','M'].includes(p.code))) {
        for (const dt of [-.03,-.013,0]) {
          const {pose,goal,contact}=sample(track,time+dt)
          assert.ok(contact,code+' '+time)
          assert.equal(pose.gap,0)
          assert.equal(goal.gap,0)
          assert.ok(pose.jawAngle>=0)
        }
        assert.ok(sample(track,time-.03).pose.jawAngle>sample(track,time).pose.jawAngle)
        assert.ok(sample(track,time+.04).pose.gap>0)
        sealed++
      }
    }
  }
  assert.equal(sealed,15)
})

test('Spulen, Zeitlupe und erneutes Berechnen ergeben dieselbe Pose',()=>{
  const track=simulate(rows)
  const first=sample(track,1.744)
  assert.ok(Math.abs(first.goal.gap-first.pose.gap)>1)
  for (let t=3.8;t>=0;t-=.04) sample(track,t)
  assert.deepEqual(sample(track,1.744),first)
  assert.deepEqual(sample(simulate(rows),1.744),first)
  const direct=simulate(rows,{...standard,lips:0,jaw:0,skin:0})
  assert.ok(direct.every(x=>JSON.stringify(x.pose)===JSON.stringify(x.goal)))
  assert.ok(track.every(x=>Object.values(x.pose).every(Number.isFinite)))
})

test('Eigenziel der Wange, Zug vom Mund und Reaktionszeiten lassen sich trennen',()=>{
  const at=options=>sample(simulate(rows,{...standard,...options}),1.76)
  const normal=at({})
  assert.notDeepEqual(skinPoints(normal.pose),skinPoints(normal.goal))
  assert.notDeepEqual(skinPoints(normal.pose),skinPoints(at({coupling:0}).pose))
  assert.deepEqual(skinPoints(at({skin:0}).pose),skinPoints(normal.goal))
  assert.equal(normal.pose.gap,at({jaw:0,skin:0}).pose.gap)
  assert.notEqual(normal.pose.jawAngle,at({jaw:0}).pose.jawAngle)
  assert.equal(sample(simulate(rows),1.18).goal.gap,0)
})

test('Tonspur ohne Text hat eigene Ziele und keine erfundenen Lautpaare',()=>{
  const score=scoreFor({},rig)
  const pose={gap:5,width:2,round:.5,corner:1,tilt:0,angle:.1,side:0,forward:2,
    yaw:0,pitch:0,roll:0,blink:0,brow:0,cheeks:[-2,3,2,3]}
  const track=simulate(targets(score,.2,rig,[pose,{...pose,gap:12}]))
  assert.equal(score.pairs.length,0)
  assert.equal(sample(track,.02).goal.gap,8.5)
  assert.equal(sample(track,.12).goal.gap,12)
})
