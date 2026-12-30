import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCombat} from '../src/game/systems/combat.js'
function match(z=9.4,obstacle) {
  const world=createCombat(()=>{},obstacle)
  const p={...world.start,z}
  return {p,s:world.state,key:name=>world.input(name,p),tick:(n,x=0,y=0,sprint=false)=>{
    for(let i=0;i<n;i++)world.step(p,.05,x,y,sprint)
  }}
}
test('one hit per swing, no switching or repeated attacks during recovery',()=>{
  const {s,key,tick}=match()
  key('attack')
  key('Digit2')
  key('attack')
  tick(12)
  assert.equal(s.slot,0)
  assert.equal(s.enemy.hp,94)
  assert.equal(s.energy,82)
  key('Digit2')
  key('attack')
  tick(24)
  assert.equal(s.enemy.hp,40)
  key('attack')
  tick(24)
  assert.equal(s.enemy.hp,0)
})
test('staff respects aim, reach, and a solid barrier, sword misses from spawn',()=>{
  const spawn=match()
  spawn.key('Digit3')
  spawn.key('attack')
  spawn.tick(12)
  assert.equal(spawn.s.enemy.hp,99)
  for(const [z,yaw,solid,hp] of [[12,0,false,99],[12,0,true,120],[12,2,false,120],[18,0,false,120]]){
    const {s,p,key,tick}=match(z,()=>solid)
    p.yaw=yaw
    key('attack')
    tick(12)
    assert.equal(s.enemy.hp,120)
    key('Digit3')
    key('attack')
    tick(20)
    assert.equal(s.enemy.hp,hp)
  }
})
test('guard protects the front, healing commits once, death locks actions until reset',()=>{
  const {s,p,key,tick}=match()
  key('guard')
  tick(16)
  assert.equal(s.hp,100)
  assert.equal(s.energy,88)
  p.yaw=Math.PI
  tick(42)
  assert.equal(s.hp,75)
  key('release')
  key('KeyR')
  tick(16)
  assert.equal(s.tonics,2)
  assert.equal(s.hp,100)
  tick(180)
  assert.equal(s.hp,0)
  key('KeyR')
  tick(20)
  assert.equal(s.hp,0)
  assert.equal(match().s.hp,100)
})
test('evasion, spending, stamina regeneration and Training Hall collision',()=>{
  const {s,key,tick,p}=match()
  tick(10)
  key('Space')
  tick(9)
  assert.equal(s.hp,100)
  assert.ok(p.z>11.5)
  tick(100,0,1,true)
  assert.ok(p.z<16)
  key('attack')
  assert.equal(s.attack,0)
  tick(100)
  assert.equal(s.energy,100)
})
