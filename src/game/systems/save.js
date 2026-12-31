import { cellAt } from '../generation/grid.js'
import { fixtures, collision } from '../physics/dungeon.js'
import { begin,worldSeed } from './campaign.js'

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
  const j=run.legacy&&!run.fight?undefined:run.journey
  const player=run.fight??j?.player
  const journey=j&&{
    index:j.index,seed:j.seed,history:j.history,
    enemies:j.enemies.map(e=>[e.x,e.z,e.hp,e.awake]),
    player:player&&[player.hp,player.energy,player.slot,player.tonics]
  }
  return JSON.stringify({journey,progress:run.quest?.progress??0,
    clues:seals.rune.state.clues??0,instrument:seals.rune.puzzle?seals.rune.state:null,version:1,seed:layout.seed,difficulty:layout.difficulty,pose,elapsed:run.duration(),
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
  const j=data.journey
  if(j){
    check(count(j.index,4)&&count(j.seed,0xffffffff)&&worldSeed(j.seed,j.index)===data.seed)
    for(const record of list(j.history,j.index)){
      for(const field of ['ms','score','shards','kills'])check(count(record[field]))
    }
  }
  const run=begin(data.difficulty,j?j.seed:data.seed,j?.index,j?.history)
  run.legacy=!j
  const {layout}=run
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
    if(seal.puzzle){
      const saved=data.instrument
      if(saved){
        const {board,turns}=saved
        const max=run.journey.index===2?seal.puzzle.goal:board?.map?.(()=>[0,3,0,2,1][run.journey.index])
        check(count(turns)&&Array.isArray(board)&&board.length===seal.puzzle.initial.length&&board.every((v,j)=>count(v,max[j])))
        Object.assign(seal.state,{board,turns})
        check(n===(seal.solved?seal.solution.length:0))
      }else{
        // Older runs used a common three-to-five-symbol entrance seal.
        const old=['Beginner','Standard','Expert'].indexOf(layout.difficulty)+3
        check(count(n,old))
        if(n===old)seal.solution.forEach(key=>seal.press(key))
        n=seal.state.progress
      }
    }
    check(count(n,seal.solution.length))
    seal.state.progress=n
    seal.advance(2)
  })
  check(count(data.clues??0,3))
  seals.rune.state.clues=data.clues??(seals.rune.solved?3:0)
  if(data.instrument===undefined)data.progress=0
  check(count(data.progress??0,run.quest.sites.length))
  run.quest.progress=data.progress??0
  for(const site of run.quest.sites.slice(0,run.quest.progress))check(site.seal.solved&&seals.rune.solved)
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
  if(j){
    list(j.enemies,run.journey.enemies.length).forEach((row,i)=>{
      const e=run.journey.enemies[i]
      const [x,z,hp,awake]=list(row,4)
      check(Number.isFinite(x)&&Number.isFinite(z)&&!world.blocked(x,z)&&count(hp,e.max)&&typeof awake==='boolean')
      Object.assign(e,{x,z,hp,awake})
    })
    if(j.player){
      const [hp,energy,slot,tonics]=list(j.player,4)
      check(count(hp,100)&&hp>0&&Number.isFinite(energy)&&energy>=0&&energy<=100&&count(slot,2)&&count(tonics,3))
      run.journey.player={hp,energy,slot,tonics}
    }
  }
  for(const p of [data.pose,checkpoint]) {
    const id=cellAt(p,layout.size)
    check(Number.isFinite(p.x) && Number.isFinite(p.z) && !world.blocked(p.x,p.z) && seen.has(id))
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
