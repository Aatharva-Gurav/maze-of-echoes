import {Room} from './room.js'

// Serialize only dynamic state. Rebuild colliders, seeded puzzles and closures on a cold start.
export function checkpoint(room){
  const worlds=Array.from(room.worlds.values(),w=>({
    index:w.index,mobs:w.mobs,phase:w.phase,clock:w.clock,participants:[...w.participants],
    ghost:w.ghost,cycle:w.cycle,ghostIn:Number.isFinite(w.ghostIn)?w.ghostIn:null,drops:w.drops,
    seals:w.run.seals.all.map(s=>s.state),chests:w.run.seals.chests.map(c=>[c.opened,c.discovered])
  }))
  const players=room.players.map(p=>{
    const {token,socket,route,targets,fight,hazards,lastPlate,found,keys,...base}=p
    if(!fight)return base
    return {...base,found:[...found],keys:[...keys],combat:fight.checkpoint(),
      plate:room.world(p.index).run.seals.plates.indexOf(lastPlate),
      traps:hazards.traps.map(t=>[t.stage,t.time]),hazardState:hazards.state}
  })
  return {format:1,config:room.config,seed:room.seed,started:room.started,players,worlds}
}

export function restore(data){
  if(data.format!==1)throw Error('Unsupported checkpoint')
  const r=new Room(data.config,data.seed)
  r.started=data.started
  for(const saved of data.worlds){
    const {index,seals,chests,participants,ghostIn,...rest}=saved
    const w=r.world(index)
    Object.assign(w,rest,{participants:new Set(participants),ghostIn:ghostIn??Infinity})
    seals.forEach((s,i)=>Object.assign(w.run.seals.all[i].state,s))
    chests.forEach(([opened,discovered],i)=>Object.assign(w.run.seals.chests[i],{opened,discovered}))
  }
  for(const saved of data.players){
    const {combat,plate,traps,hazardState,found,keys,...base}=saved
    const p={...base}
    r.players.push(p)
    if(!combat)continue
    r.spawn(p,base.index)
    Object.assign(p,base,{found:new Set(found),keys:new Set(keys),lastPlate:r.world(base.index).run.seals.plates[plate]})
    p.fight.restore(combat)
    Object.assign(p.hazards.state,hazardState)
    p.hazards.restorePosition(p.pose)
    traps.forEach(([stage,time],i)=>{
      const t=p.hazards.traps[i]
      Object.assign(t,{stage,time})
      if(stage!=='idle')p.hazards.busy.add(t)
    })
  }
  return r
}
