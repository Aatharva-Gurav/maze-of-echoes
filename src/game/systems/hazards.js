import { center, cellAt, distances } from '../generation/grid.js'
import { randomStream } from '../generation/random.js'

export function createHazards(layout,start) {
  const rank=['Beginner','Standard','Expert'].indexOf(layout.difficulty)
  const rng=randomStream(layout.seed+4931)
  const warning=[2.1,1.52,1.14][rank]
  const {size,spawn,exit}=layout
  const from=distances(layout,spawn),to=distances(layout,exit)
  const thresholds=new Set(layout.rooms.flatMap(room=>room.doors))
  const candidates=layout.cells.filter(c=>c.code===1 && !thresholds.has(c.id) && [5,10].includes(c.mask)
    && from.get(c.id)>5 && to.get(c.id)>3)
  // Prioritise branch routes. Keep a clear lane along both walls in every case.
  rng.shuffle(candidates).sort((a,b)=>Number(onRoute(a))-Number(onRoute(b)))
  function onRoute(c) { return from.get(c.id)+to.get(c.id)===layout.pathLength }
  // Introduce the first warning on the main path when it has a suitable straight.
  const first=candidates.findIndex(onRoute)
  if(first>0) candidates.unshift(...candidates.splice(first,1))
  const traps=[]
  for(const cell of candidates) {
    const {x,z}=center(cell.id,size)
    if(traps.some(t=>Math.hypot(x-t.x,z-t.z)<16)) continue
    const kind=['spikes','darts','mist'][traps.length%3]
    traps.push({kind,x,z,id:cell.id,east:cell.mask===10,stage:'idle',time:0})
    if(traps.length===[3,7,12][rank]) break
  }
  const byId=new Map(traps.map(t=>[t.id,t]))
  const phases={idle:0,warning,activation:.15,active:1.1,retraction:.38,cooldown:3.6}
  const order=Object.keys(phases)
  const state={checkpoint:{x:start.x,z:start.z},hits:0,encounters:0}
  const busy=new Set()
  let mist=false,alert=''
  function inMist(p) {
    const t=byId.get(cellAt(p,size))
    if(t?.kind!=='mist') return false
    return Math.abs(p.x-t.x)<(t.east?2.2:1.45) && Math.abs(p.z-t.z)<(t.east?1.45:2.2)
  }
  function update(player,dt,sound,notify) {
    const tile=byId.get(cellAt(player,size))
    const lateral=tile && Math.abs(tile.east?player.z-tile.z:player.x-tile.x)
    const along=tile && Math.abs(tile.east?player.x-tile.x:player.z-tile.z)
    const inside=tile && along<2.85
    const slowed=inMist(player)
    if(slowed && !mist) { state.encounters++; sound.cue('mist') }
    mist=slowed
    alert=mist?'Cursed mist · Movement slowed':''
    if(!tile) {
      state.checkpoint.x=player.x
      state.checkpoint.z=player.z
    }
    if(inside && tile.kind!=='mist' && tile.stage==='idle') {
      state.encounters++
      tile.stage='warning'
      sound.cue('warning')
      busy.add(tile)
    }
    for(const t of busy) {
      t.time+=dt
      if(t.time>=phases[t.stage]) {
        t.time=0
        t.stage=order[(order.indexOf(t.stage)+1)%order.length]
        if(t.stage==='idle') busy.delete(t)
        if(t.stage==='activation' && Math.hypot(t.x-player.x,t.z-player.z)<10) sound.cue(t.kind)
      }
      if(t!==tile || t.stage==='cooldown') continue
      const danger=t.stage==='active'
      if(inside) alert=(t.kind==='darts'?'Darts':'Spikes')+' · '+(danger?'Active':'Keep to the edges')
      if(danger && along<1.08 && lateral<1.4) {
        Object.assign(player,state.checkpoint)
        state.hits++
        sound.cue('hit')
        notify((t.kind==='darts'?'Dart':'Spike')+' hit · Returned to safety · +5 s')
        t.stage='retraction'
        t.time=0
        alert=''
        return true
      }
    }
    return false
  }
  return {
    traps,state,update,phases,busy,
    restorePosition(player) { mist=inMist(player) },
    get alert(){return alert},
    get speed(){return mist ? .48 : 1},
  }
}
