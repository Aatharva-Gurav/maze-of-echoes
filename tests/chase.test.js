import {test} from 'node:test'
import assert from 'node:assert/strict'
import {begin,enter,pursuit} from '../src/game/systems/campaign.js'
import {fixtures,collision} from '../src/game/physics/dungeon.js'
import {Room} from '../server/room.js'

test('overlapping hunters can separate and resume pursuit',()=>{
  const route=pursuit({blocked:()=>false,move(e,x,z){e.x+=x;e.z+=z}},5)
  const lead={x:4,z:4,hp:1,awake:true},tail={...lead,x:3.6}
  for(let i=0;i<20;i++)route({x:12,z:4},.05,[lead,tail])
  assert.ok(lead.x>6&&tail.x>5&&lead.x-tail.x>=.96)
})

function approach(e,p,step){
  const dist=()=>Math.hypot(e.x-p.x,e.z-p.z)
  const before=dist()
  for(let n=0;n<10;n++)step()
  assert.ok(e.awake,'hunter remains asleep')
  assert.ok(dist()<before-.5,'hunter did not close the gap')
}

for(let i=0;i<4;i++)test('hunters pursue during clue search in world '+(i+1),()=>{
  const r=begin('Standard',131,i,Array(i).fill(null))
  const f=fixtures(r.layout)
  f.boxes.push(...r.seals.targets,...r.seals.walls,...r.seals.gates)
  const world=collision(r.layout,f)
  enter(r,world,()=>{})
  const e=r.journey.enemies[0]
  world.step(r.pose,.05,0,0,false)
  assert.ok(!e.awake)
  const p={yaw:0,pitch:0}
  // Choose a long enough straightaway for the ranged enemy, too.
  const line=()=>[[1,0],[-1,0],[0,1],[0,-1]].find(([x,z])=>Array.from({length:18},(_,k)=>!world.blocked(e.x+x*k*.5,e.z+z*k*.5)).every(Boolean))
  let d=line()
  if(!d){
    for(const cell of r.layout.cells){
      if(r.layout.grid[cell.id]!==1)continue
      e.x=cell.id%r.layout.size*6;e.z=Math.floor(cell.id/r.layout.size)*6
      d=line()
      if(d)break
    }
  }
  assert.ok(d)
  p.x=e.x+d[0]*8.5;p.z=e.z+d[1]*8.5
  approach(e,p,()=>world.step(p,.05,0,0,false))
  assert.equal(r.seals.rune.solved,false)
  assert.equal(r.journey.enemies.at(-1).awake,false)
})

test('private hunters chase an explorer before the shared altar is solved',()=>{
  const room=new Room({},131)
  const a=room.join('A'),b=room.join('B')
  a.ready=b.ready=true
  room.start(a)
  const w=room.world(0),e=w.mobs[0]
  room.step()
  assert.ok(!e.awake)
  Object.assign(a.pose,{x:e.x+1.5,z:e.z+1.5})
  e.rest=2
  room.step()
  assert.equal(e.target,a.id)
  assert.ok(e.awake&&e.moving)
  assert.equal(w.run.seals.rune.solved,false)
})

test('short range across a wall still requires a detour',()=>{
  const blocked=(x,z)=>x>=4.35&&x<=4.65&&z<8
  const route=pursuit({blocked,move(e,x,z){if(!blocked(e.x+x,e.z+z)){e.x+=x;e.z+=z}}},3)
  const e={x:4,z:5,hp:10,awake:true},p={x:5,z:5}
  for(let i=0;i<100;i++)route(p,.05,[e])
  assert.ok(e.x>4.65&&Math.hypot(e.x-p.x,e.z-p.z)<1.71)
})
