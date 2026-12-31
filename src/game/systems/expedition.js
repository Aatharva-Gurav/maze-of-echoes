import { adjacent, configurations, center, cellAt } from '../generation/grid.js'
import { createSeals,searchCache } from './seals.js'
import { createHazards } from './hazards.js'

export function formatTime(ms) {
  const seconds=Math.floor(ms/1000)
  const pad=n=>String(n).padStart(2,'0')
  return pad(Math.floor(seconds/60))+':'+pad(seconds%60)
}

export function createRun(layout,now=()=>performance.now()) {
  const {size,grid,shards}=layout
  const seals=createSeals(layout)
  const hazards=createHazards(layout,seals.start)
  const seen=new Set(), collected=new Set()
  const ui={target:null,message:'',ttl:0}
  const pose={...seals.start}
  function notify(message) {
    ui.message=message
    ui.ttl=3
  }
  function claim(chest,sound,player=pose) {
    if(!seals.chests.includes(chest) || chest.disabled()) return
    if(!chest.discovered){
      const found=searchCache(chest,player)
      sound.cue(found?'lever':'wrong')
      return notify(found?'A catch releases · Open the chest':'Aim at the carving named on the tablet')
    }
    chest.opened=true
    sound.cue('chest')
    sound.cue('reward')
    notify('Relic recovered · +250 points')
  }
  let lastPlate=null
  function activate({seal,name},sound) {
    if(seal.solved) return
    const result=seal.press(name)
    sound.cue(seal===seals.floor?'plate':'lever')
    sound.cue(result)
    if(seal.solved) {
      sound.cue('door')
      notify('Vault opened · '+seal.name)
    } else {
      notify(result==='wrong'?'Wrong order · Sequence reset':name+' · '+seal.state.progress+' / '+seal.solution.length)
    }
  }
  let since=null, elapsed=0, current=-1, finished=false, suspended=false
  const duration=()=>elapsed+(since===null?0:now()-since)
  function pause() {
    suspended=true
    elapsed=duration()
    since=null
  }
  function visit(player) {
    if(finished) return false
    const id=cellAt(player,size)
    if(id!==current) {
      current=id
      // Reveal a short distance through connected openings, never through solid walls.
      let frontier=new Set([id])
      for(let r=0;r<=configurations[layout.difficulty].reveal;r++) {
        const next=new Set()
        for(const tile of frontier) {
          seen.add(tile)
          for(const n of adjacent(tile,size)) {
            if(grid[n] && !seals.gates.some(g=>!g.open && (g.id===n || g.id===tile))) next.add(n)
          }
        }
        frontier=next
      }
    }
    if(!shards.includes(id) || collected.has(id)) return false
    const point=center(id,size)
    if(Math.hypot(point.x-player.x,point.z-player.z)>1.34) return false
    collected.add(id)
    return true
  }
  visit(layout.start)
  return {
    layout,seen,collected,visit,pause,duration,seals,ui,notify,
    activate,hazards,claim,pose,
    restoreTime(ms) {
      elapsed=ms
      current=-1
      lastPlate=seals.plates.find(p=>Math.abs(pose.x-p.x)<.81 && Math.abs(pose.z-p.z)<.81)
    },
    get finished(){return finished},
    tick(player,dt,sound) {
      if(finished || suspended) return
      if(hazards.update(player,dt,sound,notify)) elapsed+=5000
      Object.assign(pose,player)
      const plate=seals.plates.find(p=>Math.abs(player.x-p.x)<.81 && Math.abs(player.z-p.z)<.81)
      if(plate && plate!==lastPlate) activate(plate,sound)
      lastPlate=plate
      ui.ttl=Math.max(0,ui.ttl-dt)
      for(const seal of seals.all) seal.advance(dt)
      for(const chest of seals.chests) {
        if(chest.opened) chest.lid=Math.min(1,chest.lid+dt*1.45)

      }
    },
    resume() {
      if(finished) return
      suspended=false
      if(since===null) since=now()
    },
    finish() { pause(); finished=true },
    summary() {
      const solved=seals.all.filter(s=>s.solved).length
      const opened=seals.chests.filter(c=>c.opened).length
      const discovered=seals.chests.filter(c=>c.discovered).length
      const percent=Math.floor(100*seen.size/layout.cells.length)
      const score=solved*150+opened*250+collected.size*100+percent
      return {time:formatTime(duration()),collected:collected.size,percent,solved,opened,discovered,
        score,optional:solved-Number(seals.rune.solved)+opened+collected.size,...hazards.state}
    },
  }
}
