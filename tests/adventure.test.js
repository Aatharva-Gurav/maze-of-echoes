function inspect(r,c){
  r.claim(c,sound,{x:c.x+.47*(c.marks.indexOf(c.seal.latch)-1),z:c.z+2.2,pitch:-.56,yaw:0})
  assert.equal(c.discovered,true)
  assert.equal(c.opened,false)
}
import test from 'node:test'
import assert from 'node:assert/strict'
import {generate} from '../src/game/generation/generator.js'
import {center,cellAt} from '../src/game/generation/grid.js'
import {fixtures,collision} from '../src/game/physics/dungeon.js'
import {createRun} from '../src/game/systems/expedition.js'
import {focus} from '../src/game/systems/interaction.js'
import {encode,decode,loadSave,saveRun} from '../src/game/systems/save.js'

const sound={cue(){}}
const solve=seal=>{
  for(const name of seal.solution) seal.press(name)
  seal.advance(2)
}

// Flood the actual collision field on a half-metre lattice, including lifted gates.
function reachable(world,start,width) {
  const visited=new Uint8Array(width*width)
  const index=(x,z)=>Math.round(z*2)*width+Math.round(x*2)
  const queue=[index(start.x,start.z)]
  for(let i=0;i<queue.length;i++) {
    const key=queue[i]
    for(const n of [key-1,key+1,key-width,key+width]) {
      if(visited[n]) continue
      visited[n]=1
      if(world.blocked((n%width)/2,Math.floor(n/width)/2)) continue
      visited[n]=2
      queue.push(n)
    }
  }
  return ({x,z})=>visited[index(x,z)]===2
}

for(const mode of ['Beginner','Standard','Expert']) test(mode+' • 50 full collision fields and side rewards',()=>{
  for(let seed=0;seed<50;seed++) {
    const layout=generate(mode,seed)
    const {seals,hazards}=createRun(layout)
    for(const seal of seals.all) {
      assert.deepEqual(seal.reverse?[...seal.inscription].reverse():seal.inscription,seal.solution)
    }
    const {boxes}=fixtures(layout)
    boxes.push(...seals.targets,...seals.gates,...seals.walls)
    const world=collision(layout,{boxes})
    const walk=()=>reachable(world,seals.start,layout.size*12)
    const exit=center(layout.exit,layout.size)
    const before=walk()
    const approach=t=>({x:t.x,z:t.z+(t.kind==='chest'?2.85:2),yaw:0,pitch:Math.atan2(t.height-1.65,t.kind==='chest'?2.85:2)})
    assert.ok(!before(exit))
    for(const t of seals.targets.slice(0,2)) assert.ok(before(approach(t)))
    solve(seals.rune)
    const main=walk()
    assert.ok(main(exit),mode+' exit '+seed)
    for(const p of seals.plates) assert.ok(main(p))
    for(const t of seals.targets) {
      assert.ok(!world.blocked(approach(t).x,approach(t).z))
      if(t.kind!=='chest') {
        assert.ok(main(approach(t)))
        assert.equal(focus(approach(t),seals.targets,boxes),t)
      }
    }
    for(const seal of [seals.floor,seals.lever]) {
      assert.equal(seal.press(seal.solution[1]),'wrong')
      solve(seal)
    }
    const after=walk()
    for(const id of layout.shards) assert.ok(after(center(id,layout.size)))
    for(const t of seals.targets) {
      assert.ok(after(approach(t)))
      if(t.kind!=='lever') assert.equal(focus(approach(t),seals.targets,boxes),t)
    }
    assert.equal(hazards.traps.length,{Beginner:3,Standard:7,Expert:12}[mode])
    for(const t of hazards.traps) {
      assert.ok(layout.grid[t.id]===1 && !layout.rooms[0].doors.includes(t.id))
      for(const other of hazards.traps) if(t!==other) assert.ok(Math.hypot(t.x-other.x,t.z-other.z)>=16)
      for(let i=-3;i<=3;i+=.1) {
        const x=t.x+(t.east?i:1.65),z=t.z+(t.east?1.65:i)
        assert.ok(!world.blocked(x,z))
      }
    }
  }
})

test('pressure plates trigger once on entry, chests cannot pay twice',()=>{
  const r=createRun(generate('Expert',5))
  const {floor,plates,chests}=r.seals
  r.claim(chests[0],sound)
  assert.equal(r.summary().opened,0)
  for(const name of floor.solution) {
    const p=plates.find(t=>t.name===name)
    for(let i=0;i<12;i++) r.tick({x:p.x,z:p.z},.02,sound)
  }
  assert.ok(floor.solved)
  r.claim(chests[0],sound,{x:chests[0].x,z:chests[0].z+2,yaw:0,pitch:0})
  assert.equal(chests[0].discovered,false)
  inspect(r,chests[0])
  for(let i=0;i<2;i++) r.claim(chests[0],sound)
  assert.equal(r.summary().opened,1)
  assert.equal(r.summary().score,400+r.summary().percent)
})

test('warnings, hits, frozen ticks, recovery, safe lanes, mist and cooldown',()=>{
  const r=createRun(generate('Standard',123),()=>0)
  solve(r.seals.rune)
  r.visit(center(r.layout.shards[0],r.layout.size))
  const p={...r.seals.start}
  const tick=(n=1)=>{while(n--) r.tick(p,.05,sound)}
  tick()
  for(const trap of r.hazards.traps.slice(0,2)) {
    Object.assign(p,{x:trap.x,z:trap.z})
    tick()
    assert.equal(trap.stage,'warning')
    const time=trap.time
    r.pause()
    tick(60)
    assert.equal(trap.time,time)
    r.resume()
    tick(30)
    assert.equal(trap.stage,'activation')
    tick(4)
    assert.equal(trap.stage,'retraction')
    assert.equal(p.z,r.seals.start.z)
    tick(9)
    assert.equal(trap.stage,'cooldown')
    tick(80)
    assert.equal(trap.stage,'idle')
    p.x=trap.x+(trap.east?0:1.96)
    p.z=trap.z+(trap.east?1.96:0)
    tick(36)
    assert.equal(trap.stage,'active')
    assert.equal(cellAt(p,r.layout.size),trap.id)
  }
  assert.equal(r.duration(),10000)
  assert.equal(r.collected.size,1)
  assert.ok(r.seals.rune.solved)
  const mist=r.hazards.traps[2]
  Object.assign(p,{x:mist.x,z:mist.z})
  tick()
  assert.ok(r.hazards.speed<1)
  r.visit(p)
  const saved=decode(encode(r))
  assert.equal(saved.hazards.speed,r.hazards.speed)
  saved.tick(p,.05,sound)
  assert.equal(saved.summary().encounters,r.summary().encounters)
  Object.assign(p,r.seals.start)
  tick()
  assert.equal(r.hazards.speed,1)
})

test('save round trip, stable door and lid, partial levers, map, camera, traps, bad saves',()=>{
  const r=createRun(generate('Standard',121))
  solve(r.seals.rune)
  solve(r.seals.floor)
  inspect(r,r.seals.chests[0])
  r.claim(r.seals.chests[0],sound)
  r.seals.lever.press(r.seals.lever.solution[0])
  r.visit(center(r.layout.shards[0],r.layout.size))
  const trap=r.hazards.traps[0]
  const p={x:trap.x,z:trap.z,yaw:1.2,pitch:-.2}
  r.tick(p,.04,sound)
  r.visit(p)
  r.restoreTime(11123)
  const raw=encode(r),copy=decode(raw)
  assert.equal(encode(copy),raw)
  assert.equal(copy.hazards.busy.size,1)
  assert.equal(copy.seals.chests[0].lid,1)
  assert.equal(copy.seals.floor.state.lift,1)
  assert.equal(copy.duration(),11123)
  assert.equal(createRun(copy.layout).summary().opened,0)
  assert.throws(()=>decode('{'))
  for(const change of [{version:2},{seed:-1},{elapsed:-1},{pose:{x:0,z:0}},{seals:[9,0,1]},
    {chests:[]},{seen:[]},{collected:[123456]},{traps:[]},{recovery:null}])
    assert.throws(()=>decode(JSON.stringify({...JSON.parse(raw),...change})))
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  try {
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('Storage disabled')}})
    assert.equal(loadSave(),null)
    assert.equal(saveRun(r),false)
  } finally {
    if(original) Object.defineProperty(globalThis,'localStorage',original)
    else delete globalThis.localStorage
  }
})
