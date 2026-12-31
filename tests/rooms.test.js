import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../server/room.js'
import {center} from '../src/game/generation/grid.js'
import {defaults,mission} from '../src/game/systems/private.js'
function setup(n=2,opts={}){
  const room=new Room(opts,131)
  for(let i=0;i<n;i++)room.join('Player '+i).ready=true
  room.start(room.players[0])
  return {room,w:room.world(0),ps:room.players}
}
function tick(r,n){for(let i=0;i<n;i++)r.step()}
function solve(s){for(const glyph of s.solution)s.press(glyph);s.advance(3)}
function earn(p,w){
  w.run.seals.all.forEach(solve)
  p.keys=new Set([0,1])
  p.progress=w.run.quest.sites.length
  p.crossed=true
  p.found=new Set(w.run.layout.shards)
  Object.assign(p.pose,center(w.run.layout.rooms[1].center,w.run.layout.size))
}
test('private defaults, host-only start and fifth player refusal',()=>{
  const r=new Room()
  assert.deepEqual(r.config,defaults)
  assert.throws(()=>new Room({maxPlayers:5}))
  assert.throws(()=>new Room({loss:-1}))
  const a=r.join('A'),b=r.join('B')
  r.join('C');r.join('D')
  assert.throws(()=>r.join('E'),/full/)
  r.start(a)
  assert.equal(r.started,false)
  r.players.forEach(p=>p.ready=true)
  r.start(b)
  assert.equal(r.started,false)
  r.start(a)
  assert.equal(r.started,true)
})
test('commands cannot award loot or jump worlds and movement is bounded',()=>{
  const {room,ps:[p]}=setup()
  const start=p.pose.x
  room.input(p,{type:'win',index:0,hp:900,loot:300,done:true})
  room.input(p,{type:'move',index:0,x:-99,z:0,pitch:0,yaw:0})
  tick(room,30)
  assert.ok(start-p.pose.x<1.1&&start>p.pose.x)
  assert.equal(p.index,0)
  assert.equal(p.loot,0)
  assert.equal(p.fight.state.hp,100)
})
test('PvP checks protection, weapon timing, cooperative mode, loot conservation and respawn',()=>{
  for(const mode of ['Competitive','Cooperative']){
    const {room,w,ps:[a,b]}=setup(2,{mode})
    b.loot=250;b.keys.add(1)
    b.pose.z=a.pose.z
    a.pose.yaw=-Math.PI/2
    const strike=()=>room.input(a,{type:'key',key:'attack',index:0})
    strike();tick(room,12)
    assert.equal(b.fight.state.hp,100)
    tick(room,100)
    strike();strike();tick(room,12)
    assert.equal(b.fight.state.hp,mode==='Competitive'?74:100)
    if(mode==='Cooperative')continue
    b.fight.state.hp=10
    strike();tick(room,12)
    assert.equal(b.loot,175)
    assert.equal(w.drops[0].amount,75)
    a.pose.x=b.pose.x
    tick(room,65)
    assert.equal(a.loot,75)
    assert.equal(w.drops.length,0)
    assert.ok(b.keys.has(1)&&b.shield>0&&b.fight.state.hp===100)
  }
})
test('shared altar only accepts the correct input nearby',()=>{
  const {room,w,ps:[a,b]}=setup()
  const use=symbol=>room.input(a,{type:'use',index:0,symbol})
  const {rune}=w.run.seals
  a.pose.x+=5
  use(rune.solution[0])
  assert.equal(rune.state.progress,0)
  a.pose.x-=5
  rune.solution.forEach(use)
  assert.equal(room.snapshot(b).seals[0].progress,rune.solution.length)
})
test('five worlds require personal missions, lock participants, reset and isolate worlds',()=>{
  const {room,ps}=setup(4)
  for(let i=0;i<5;i++){
    const w=room.world(i)
    const party=i===0?ps:[ps[0]]
    assert.ok(mission(w,ps[0]))
    for(const p of party)earn(p,w)
    for(let t=0;t<102;t++)room.encounter(w,party)
    assert.equal(w.phase,'active')
    assert.equal(w.mobs.filter(e=>e.warden).length,party.length)
    for(const e of w.mobs)e.hp=0
    room.encounter(w,party)
    assert.ok(room.open(w,ps[0]))
    Object.assign(ps[0].pose,center(w.run.layout.exit,w.run.layout.size))
    room.step()
    assert.equal(w.phase,'pending')
    if(i<4){
      assert.equal(ps[0].index,i+1)
      assert.equal(room.snapshot(ps[0]).party.length,0)
    }
    assert.equal(ps[1].index,0)
    assert.ok(ps[1].found.size)
  }
  assert.equal(room.snapshot(ps[0]).type,'escaped')
  assert.equal(room.snapshot(ps[1]).type,'state')
})
test('fixed guardian option and persistent portal',()=>{
  const {room,w,ps}=setup(2,{scaling:false,reset:false})
  ps.forEach(p=>earn(p,w))
  for(let t=0;t<120;t++)room.encounter(w,ps)
  assert.equal(w.mobs.filter(e=>e.warden).length,1)
  w.mobs.forEach(e=>e.hp=0)
  room.encounter(w,ps)
  Object.assign(ps[0].pose,center(w.run.layout.exit,w.run.layout.size))
  room.step()
  assert.ok(room.open(w,ps[1]))
})
test('medium spectral cadence, four roles and disabled ghosts',()=>{
  for(const ghosts of ['Normal','Off']){
    const {room,w,ps}=setup(1,{ghosts})
    solve(w.run.seals.rune)
    for(let i=0;i<540;i++)room.ghosts(w,ps)
    assert.ok(!w.ghost)
    const seen=new Set()
    for(let i=0;i<3600;i++){
      room.ghosts(w,ps)
      if(w.ghost)seen.add(w.ghost.role)
    }
    assert.equal(seen.size,ghosts==='Off'?0:4)
  }
})
test('two players can recover the same essential key but the vault awards gold only once',()=>{
  const {room,w,ps}=setup()
  const chest=w.run.seals.chests[1]
  solve(chest.seal)
  for(const p of ps){
    Object.assign(p.pose,{x:chest.x+.47*(chest.marks.indexOf(chest.seal.latch)-1),z:chest.z+2.2,pitch:-.56,yaw:0})
    for(let i=0;i<3;i++)room.input(p,{index:0,type:'use'})
    assert.ok(p.keys.has(1))
  }
  assert.equal(ps[0].loot+ps[1].loot,250)
})
test('all five guardians and crossings work without optional items',()=>{
  const {room,ps:[p]}=setup(1)
  for(let i=0;i<5;i++){
    room.spawn(p,i)
    const w=room.world(i)
    earn(p,w)
    p.found.clear()
    p.keys.clear()
    assert.equal(mission(w,p),'')
    for(let j=0;j<110;j++)room.encounter(w,[p])
    assert.ok(w.mobs.some(e=>e.warden))
    assert.ok(!room.open(w,p))
    w.mobs.forEach(e=>e.hp=0)
    room.encounter(w,[p])
    room.step()
    assert.ok(room.open(w,p))
  }
})

test('character preferences are unique, including replacement seats',()=>{
  const room=new Room()
  const a=room.join('a',3)
  assert.equal(a.hero,3)
  room.join('b',3)
  room.join('c',-4)
  room.players.splice(1,1)
  room.join('d',1)
  room.join('e',2)
  assert.equal(new Set(room.players.map(p=>p.hero)).size,4)
})
