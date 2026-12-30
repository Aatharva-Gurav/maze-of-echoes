import test from 'node:test'
import assert from 'node:assert/strict'
import {start,move,atExit,blocked,floors,pillars,fires,crystals,walls} from '../src/game/physics/level.js'

test('walk the entire route and stop at the destination steps',()=>{
  const player={...start}
  move(player,0,-4)
  move(player,20,0)
  assert.ok(Math.abs(player.x-20)<.01)
  assert.equal(atExit(player),false)
  move(player,0,-32)
  assert.equal(atExit(player),true)
  assert.ok(player.z>=-17.68)
  assert.equal(blocked(player.x,player.z),false)
})

test('gateway, obstacles and wall midpoints block movement',()=>{
  for(const [x,z] of [...pillars,...fires,...crystals]) assert.ok(blocked(x,z))
  for(const [x,z,X,Z] of walls) assert.ok(blocked((x+X)/2,(z+Z)/2))
  const player={...start}
  move(player,0,-40)
  assert.ok(player.z>=3.32 && player.z<3.43)
})

test('large steps cannot escape the floor from any direction',()=>{
  for(const [x,z] of [[0,12],[12,8],[20,8],[20,0],[20,-14]]) {
    for(let angle=0;angle<6.28;angle+=.1) {
      const player={x,z}
      move(player,60*Math.cos(angle),60*Math.sin(angle))
      assert.ok(floors.some(([l,t,r,b])=>player.x>=l && player.x<=r && player.z>=t && player.z<=b))
      assert.ok(!blocked(player.x,player.z))
    }
  }
})
