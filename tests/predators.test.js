import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCombat} from '../src/game/systems/combat.js'

function duel(species,z){
  const p={x:0,z,yaw:0,pitch:0}
  const e={species,x:0,z:0,hp:60,rest:0,attack:0,stagger:0,damage:14}
  const world={move(q,x,y){q.x+=x;q.z+=y}}
  const cues=[]
  const combat=createCombat(id=>cues.push(id),()=>false,{world,enemies:[e],follow(){}})
  const tick=(n,dx=0)=>{for(let i=0;i<n;i++)combat.step(p,.05,dx,0,false)}
  return {combat,p,e,tick,cues}
}

test('Cinder eye locks a ray and can be sidestepped at range',()=>{
  for(const dodge of [true,false]){
    const {combat,p,tick,cues}=duel('ash',6)
    tick(1)
    assert.equal(cues[0],'ash')
    if(dodge)p.x=1.1
    tick(26)
    assert.equal(combat.state.hp,dodge?100:86)
  }
})
test('Rimewing chill slows walking temporarily and a block avoids it',()=>{
  for(const guard of [true,false]){
    const {combat,p,tick}=duel('frost',2)
    if(guard)combat.input('guard',p)
    tick(17)
    assert.equal(combat.state.chill>0,!guard)
    combat.input('release',p)
    tick(1,1)
    assert.equal(p.x<.14,!guard)
    p.z=10
    tick(50)
    assert.equal(combat.state.chill,0)
  }
})
test('Brine crawler snaps quickly but cannot strike across the room',()=>{
  const {combat,tick,p}=duel('tide',4)
  tick(24)
  assert.equal(combat.state.hp,100)
  p.z=2.7
  tick(12)
  assert.equal(combat.state.hp,86)
})
