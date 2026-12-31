import {test} from 'node:test'
import assert from 'node:assert/strict'
import {begin,cross,enter} from '../src/game/systems/campaign.js'
import {fixtures,collision} from '../src/game/physics/dungeon.js'
import {center} from '../src/game/generation/grid.js'
import {encode,decode} from '../src/game/systems/save.js'

function setup(r){
  const f=fixtures(r.layout)
  f.boxes.push(...r.seals.walls,...r.seals.gates,...r.seals.targets)
  const arena=collision(r.layout,f)
  enter(r,arena,()=>{})
  return arena
}
function finishMission(r,arena){
  for(const site of r.quest.sites){
    const seal=site.seal
    if(!seal.solved)seal.solution.forEach(name=>seal.press(name))
    seal.advance(3)
    assert.ok(!arena.blocked(site.x,site.z))
    arena.step({x:site.x,z:site.z,yaw:0,pitch:0},.02,0,0,false)
  }
  assert.equal(r.quest.progress,r.quest.sites.length)
}
function open(r){
  const seal=r.seals.rune
  seal.solution.forEach(n=>seal.press(n))
  seal.advance(3)
}
for(const difficulty of ['Beginner','Standard','Expert']){
  test(difficulty+' one-way portals, locks, checkpoint and 5 distinct worlds',()=>{
    for(let seed=0;seed<12;seed++){
      let r=begin(difficulty,seed)
      const layouts=new Set()
      for(let i=0;i<5;i++){
        const arena=setup(r),goal=center(r.layout.exit,r.layout.size)
        const {enemies}=r.journey
        layouts.add(r.layout.grid.join(','))
        assert.equal(r.journey.index,i)
        assert.equal(r.journey.history.length,i)
        assert.equal(arena.atExit(goal),false)
        assert.equal(arena.atExit(r.pose),false)
        for(const e of enemies)assert.equal(arena.blocked(e.x,e.z),false)
        assert.equal(enemies.at(-1).boss,i===4)
        open(r)
        r.fight.hp=72
        enemies[0].hp-=16
        const copy=decode(encode(r))
        setup(copy)
        assert.equal(copy.fight.hp,72)
        assert.equal(copy.journey.enemies[0].hp,enemies[0].hp)
        assert.equal(copy.journey.index,i)
        assert.equal(arena.atExit(goal),false)
        for(const e of enemies)e.hp=0
        assert.equal(arena.atExit(goal),false)
        finishMission(r,arena)
        assert.equal(decode(encode(r)).quest.progress,r.quest.sites.length)
        assert.equal(arena.atExit(goal),true)
        assert.equal(cross(r),null)
        r.finish()
        r=cross(r)
      }
      assert.equal(r,null)
      assert.equal(layouts.size,5)
    }
  })
}
test('hunters navigate around corners and cannot pass through masonry',()=>{
  const r=begin('Beginner',122)
  const arena=setup(r)
  open(r)
  const e=r.journey.enemies[0]
  for(const other of r.journey.enemies.slice(1))other.hp=0
  const p={...center(r.layout.rooms[1].center,r.layout.size),yaw:0,pitch:0}
  for(let i=0;i<3000&&r.fight.hp===100;i++){
    arena.step(p,.05,0,0,false)
    assert.equal(arena.blocked(e.x,e.z),false)
  }
  assert.ok(r.fight.hp<100)
})
test('Guardian alternates strikes and slams, can be killed with weapons',()=>{
  let r=begin('Beginner',999)
  for(let i=0;i<4;i++){
    open(r)
    for(const e of r.journey.enemies)e.hp=0
    finishMission(r,setup(r))
    r.finish()
    r=cross(r)
  }
  const arena=setup(r)
  open(r)
  const boss=r.journey.enemies[0]
  const p={x:boss.x,z:boss.z+2,yaw:0,pitch:0}
  const tick=n=>{for(let i=0;i<n;i++)arena.step(p,.05,0,0,false)}
  arena.input('guard',p)
  tick(68)
  assert.equal(boss.slam,true)
  assert.equal(r.fight.hp,100)
  arena.input('release',p)
  arena.input('Digit2',p)
  for(let i=0;i<20&&boss.hp&&r.fight.hp;i++){
    arena.input('attack',p)
    tick(23)
    if(r.fight.hp<65){arena.input('KeyR',p);tick(16)}
  }
  assert.equal(boss.hp,0)
  assert.ok(r.fight.hp>0)
  finishMission(r,arena)
  assert.equal(arena.atExit(center(r.layout.exit,r.layout.size)),true)
})

test('solo spirits rotate across worlds, spawn at medium cadence and never lock the portal',()=>{
  for(let index=0;index<5;index++){
    const r=begin('Standard',131,index,Array(index).fill({}))
    const arena=setup(r)
    const step=n=>{for(let j=0;j<n;j++)arena.step(r.pose,.05,0,0,false)}
    step(600)
    assert.ok(!r.ghost)
    open(r)
    for(const e of r.journey.enemies)e.hp=0
    step(540)
    assert.ok(!r.ghost)
    step(15)
    assert.equal(r.ghost.role,index%4)
    finishMission(r,arena)
    assert.ok(arena.atExit(center(r.layout.exit,r.layout.size)))
    r.ghost.hp=0
    step(1)
    assert.ok(!r.ghost)
  }
})
