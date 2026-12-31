import {quest,attune,objective} from './quest.js'
import {haunt,frequencies} from './ghosts.js'
import { generate } from '../generation/generator.js'
import { center, cellAt, distances, adjacent, TILE } from '../generation/grid.js'
import { createRun } from './expedition.js'
import { createCombat } from './combat.js'

export const worlds=[
  {name:'Forgotten Archive',hunter:'Archive Sentinel',warden:'Archive Warden',fog:0x112034,light:0xb4cfff},
  {name:'Drowned Kingdom',species:'tide',hunter:'Brine crawler',warden:'King of the Shoals',fog:0x123c47,light:0x8fefff},
  {name:'Ashen Labyrinth',species:'ash',hunter:'Cinder eye',warden:'Eye of the Caldera',fog:0x48180f,light:0xff9152},
  {name:'Frozen Citadel',species:'frost',hunter:'Rimewing',warden:'Matriarch of Frost',fog:0x344863,light:0xc4ecff},
  {name:'Hollowwood',warden:'Guardian of Echoes',fog:0x142f26,light:0xb5ffb1},
]
export const worldSeed=(seed,index)=>(seed+Math.imul(index,0x9e3779b9))>>>0
export function begin(difficulty,seed,index=0,history=[]){
  if(!worlds[index]||history.length!==index)throw Error('Invalid world')
  const run=createRun(generate(difficulty,worldSeed(seed,index)))
  const {size,exit,spawn,grid,rooms}=run.layout
  run.quest=quest(run,index)
  const last=index===worlds.length-1
  const enemies=[]
  function add(id,name,max,warden=false){
    enemies.push({...center(id,size),name,species:worlds[index].species,max,hp:max,warden,boss:last,damage:warden?23:14,
      yaw:0,rest:0,stagger:0,attack:0,awake:false})
  }
  if(!last){
    const cost=distances(run.layout,exit)
    const path=[]
    for(let id=spawn;id!==exit;){
      id=adjacent(id,size).find(n=>cost.get(n)===cost.get(id)-1)
      if(grid[id]===1&&!run.seals.gates.some(g=>g.id===id))path.push(id)
    }
    const count=Math.min(path.length,difficulty==='Expert'?3:2)
    for(let i=0;i<count;i++)add(path[Math.floor((i+.5)*path.length/count)],worlds[index].hunter,48+index*8)
  }
  add(rooms[1].center,worlds[index].warden,last?375:98+index*14,true)
  run.journey={seed,index,history,enemies,world:worlds[index],last,
    get cleared(){return enemies.every(e=>!e.hp)},
    get unlocked(){return !objective(run,run.quest.progress)&&this.cleared}}
  return run
}
export function cross(run){
  const {index,seed,history,last,unlocked,enemies}=run.journey
  if(!unlocked||!run.finished||last)return null
  const record={score:run.summary().score,ms:Math.round(run.duration()),kills:enemies.length,shards:run.collected.size}
  return begin(run.layout.difficulty,seed,index+1,[...history,record])
}

// One reverse search serves the whole pack. Sample the actual collider field,
// including moving doors, at metre intervals. Validate edges at half steps.
export function pursuit(world,size){
  const side=size*TILE
  const links=new Int32Array(side*side), queue=new Int32Array(links.length)
  const key=p=>Math.round(p.z)*side+Math.round(p.x)
  let target=-1,age=0
  function clear(a,b){
    const steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.08)
    for(let i=1;i<steps;i++){
      const t=i/steps
      if(world.blocked(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false
    }
    return true
  }
  function rebuild(p){
    target=key(p)
    links.fill(-1)
    let tail=0
    for(let x=Math.floor(p.x);x<=Math.ceil(p.x);x++)
      for(let z=Math.floor(p.z);z<=Math.ceil(p.z);z++){
        const id=z*side+x
        if(!world.blocked(x,z)&&clear(p,{x,z})){links[id]=id;queue[tail++]=id}
      }
    for(let i=0;i<tail;i++){
      const id=queue[i],x=id%side,z=Math.floor(id/side)
      for(const d of [1,-1,side,-side]){
        const n=id+d
        if(links[n]!==-1)continue
        const a=n%side,b=Math.floor(n/side)
        if(world.blocked(a,b)||world.blocked((x+a)/2,(z+b)/2))continue
        links[n]=id
        queue[tail++]=n
      }
    }
  }
  return (p,dt,enemies)=>{
    age+=dt
    for(const e of enemies){
      e.moving=false
      if(!e.hp||e.attack||e.stagger||!e.awake)continue
      const dist=Math.hypot(p.x-e.x,p.z-e.z)
      let dest=p
      // An enemy may hold attack range only if it can actually hit the player.
      if(clear(e,p)){
        if(dist<(e.boss?2.8:e.species==='tide'?1.96:1.7))continue
      }else{
        // Cold room ticks need a flood search only for obstructed pursuit.
        if(target<0||(age>.34&&target!==key(p))||age>1.5){rebuild(p);age=0}
        // Near corners the rounded grid point can be inside a collider. Rejoin
        // the field through a visible node, then look ahead along clear edges.
        let id=-1,best=Infinity
        for(let x=Math.round(e.x)-1;x<=Math.round(e.x)+1;x++)
          for(let z=Math.round(e.z)-1;z<=Math.round(e.z)+1;z++){
            const k=z*side+x,d=(e.x-x)**2+(e.z-z)**2
            if(d<best&&links[k]>=0&&clear(e,{x,z})){id=k;best=d}
          }
        if(id<0)continue
        dest={x:id%side,z:Math.floor(id/side)}
        for(let i=0;i<6&&links[id]!==id;i++){
          id=links[id]
          const next={x:id%side,z:Math.floor(id/side)}
          if(!clear(e,next))break
          dest=next
        }
      }
      const yaw=Math.atan2(dest.x-e.x,dest.z-e.z)
      if(e.species==='ash'&&dest===p&&dist<5.6)continue
      const speed=e.species==='frost'?4.15:e.species==='tide'?2.05:e.boss?(e.hp<=e.max/2?3.45:2.2):e.warden?2.28:2.7
      const old={x:e.x,z:e.z}
      const step=Math.min(speed*dt,Math.hypot(dest.x-e.x,dest.z-e.z))
      world.move(e,Math.sin(yaw)*step,Math.cos(yaw)*step)
      // Merging packs can already overlap after a target change. Allow separation.
      if(enemies.some(o=>{
        if(o===e||!o.hp)return false
        const gap=Math.hypot(o.x-e.x,o.z-e.z)
        return gap<.96&&gap<=Math.hypot(o.x-old.x,o.z-old.z)
      }))Object.assign(e,old)
      e.moving=e.x!==old.x||e.z!==old.z
      if(e.moving)e.yaw=yaw
    }
  }
}

export function enter(run,world,cue){
  const {journey:j,layout}=run
  const route=pursuit(world,layout.size)
  const {enemies}=j
  const exit=world.atExit
  // Spectres are transient combat targets, never campaign kills or save data.
  const targets=[...enemies]
  const hauntState={run,world,index:j.index,cycle:0,ghostIn:frequencies.Normal/2}
  const combat=createCombat(cue,world.blocked,{enemies:targets,world,follow(p,dt){
    if(attune(run,run.quest.progress,p)){
      run.quest.progress++
      cue('reward')
      run.notify(run.quest.progress===run.quest.sites.length?'Mission complete':'Objective complete')
    }
    haunt(hauntState,[{pose:p}],dt,frequencies.Normal,()=>({cue}),(_,message)=>run.notify(message),
      ()=>objective(run,run.quest.progress)||(j.cleared?'The portal is awake':'Defeat the remaining guards'))
    const g=run.ghost=hauntState.ghost
    targets.length=enemies.length
    if(g&&(g.role===1||g.role===2&&Math.hypot(p.x-g.x,p.z-g.z)<7))targets.push(g)
    const room=layout.grid[cellAt(p,layout.size)]
    for(const e of enemies){
      e.moving=false
      if(e.hp<e.max || (e.warden?room===layout.rooms[1].id:room!==layout.rooms[0].id))e.awake=true
    }
    if(targets.some(e=>e.awake&&e.hp))route(p,dt,targets)
  }})
  const s=combat.state
  if(j.player)Object.assign(s,j.player)
  run.fight=s
  world.input=combat.input
  world.step=combat.step
  world.atExit=p=>!!s.hp&&j.unlocked&&exit(p)
  return combat
}
