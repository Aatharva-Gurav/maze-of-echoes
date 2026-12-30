import { generate } from '../generation/generator.js'
import { cellAt } from '../generation/grid.js'
import { fixtures, collision } from '../physics/dungeon.js'
import { createRun } from './expedition.js'

const key='archive-expedition'
const count=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n) && n>=0 && n<=max
function check(ok) {
  if(!ok) throw new Error('Invalid expedition save')
}
function list(value,length) {
  check(Array.isArray(value) && value.length===length)
  return value
}

export function encode(run) {
  const {layout,seals,hazards,pose}=run
  check(!run.finished && run.seen.has(cellAt(pose,layout.size)))
  return JSON.stringify({
    version:1,seed:layout.seed,difficulty:layout.difficulty,pose,elapsed:run.duration(),
    seen:[...run.seen],collected:[...run.collected],
    seals:seals.all.map(s=>s.state.progress),
    chests:seals.chests.map(c=>[c.opened,c.discovered]),
    traps:hazards.traps.map(t=>[t.stage,t.time]),recovery:hazards.state,
  })
}

export function decode(raw) {
  const data=JSON.parse(raw)
  check(data?.version===1 && count(data.seed,0xffffffff) && Number.isFinite(data.elapsed)
    && data.elapsed>=0 && data.elapsed<Number.MAX_SAFE_INTEGER)
  const layout=generate(data.difficulty,data.seed)
  const run=createRun(layout)
  const {seals,hazards,pose,seen,collected}=run
  seen.clear()
  for(const [items,set,valid] of [[data.seen,seen,i=>layout.grid[i]],
    [data.collected,collected,i=>layout.shards.includes(i) && seen.has(i)]]) {
    check(Array.isArray(items) && items.length<=layout.cells.length)
    for(const id of items) {
      check(count(id) && valid(id) && !set.has(id))
      set.add(id)
    }
  }
  check(seen.has(layout.spawn))
  // Restore the stable endpoint of a solved door or an opened lid.
  list(data.seals,seals.all.length).forEach((n,i)=>{
    const seal=seals.all[i]
    check(count(n,seal.solution.length))
    seal.state.progress=n
    seal.advance(2)
  })
  list(data.chests,seals.chests.length).forEach((pair,i)=>{
    const [opened,discovered]=list(pair,2)
    const chest=seals.chests[i]
    check(typeof opened==='boolean' && typeof discovered==='boolean'
      && (!opened || discovered) && (!discovered || chest.seal.solved))
    Object.assign(chest,{opened,discovered,lid:Number(opened)})
  })
  list(data.traps,hazards.traps.length).forEach((pair,i)=>{
    const [stage,time]=list(pair,2)
    const trap=hazards.traps[i]
    check(typeof stage==='string' && Object.hasOwn(hazards.phases,stage) && Number.isFinite(time)
      && time>=0 && (stage==='idle'?time===0:trap.kind!=='mist' && time<hazards.phases[stage]))
    Object.assign(trap,{stage,time})
    if(stage!=='idle') hazards.busy.add(trap)
  })
  const {hits,encounters,checkpoint}=data.recovery
  check(count(encounters) && count(hits,encounters))
  const {boxes}=fixtures(layout)
  boxes.push(...seals.targets,...seals.gates,...seals.walls)
  const world=collision(layout,{boxes})
  for(const p of [data.pose,checkpoint]) {
    const id=cellAt(p,layout.size)
    check(Number.isFinite(p.x) && Number.isFinite(p.z) && !world.blocked(p.x,p.z) && seen.has(id))
    check(seals.rune.solved || layout.grid[id]===layout.rooms[0].id)
    for(const g of seals.gates) if(g.room===layout.grid[id]) check(g.seal.solved || g.seal===seals.rune)
  }
  check(!hazards.traps.some(t=>t.id===cellAt(checkpoint,layout.size)))
  const {x,z,yaw,pitch}=data.pose
  check(Number.isFinite(yaw) && Number.isFinite(pitch) && Math.abs(pitch)<=1.45)
  Object.assign(pose,{x,z,yaw,pitch})
  Object.assign(hazards.state,{hits,encounters,checkpoint:{x:checkpoint.x,z:checkpoint.z}})
  hazards.restorePosition(pose)
  run.restoreTime(data.elapsed)
  return run
}

export function loadSave() {
  try {
    const data=localStorage.getItem(key)
    return data?decode(data):null
  } catch { return null }
}

export function saveRun(run) {
  try {
    const raw=encode(run)
    decode(raw)
    localStorage.setItem(key,raw)
    return true
  } catch { return false }
}

export function deleteSave() {
  try { localStorage.removeItem(key); return true } catch { return false }
}
