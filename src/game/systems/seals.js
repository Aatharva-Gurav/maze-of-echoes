import { randomStream } from '../generation/random.js'
import { center } from '../generation/grid.js'

export const glyphs={
  Crown:[[1,3],[2,8],[8,8],[9,3],[6,5],[5,1],[4,5],[1,3]],
  Eye:[[0,5],[5,1],[10,5],[5,9],[0,5],[4,5],[5,3],[6,5],[5,7],[4,5]],
  Spire:[[5,10],[5,0],[1,5],[5,3],[9,5],[5,0]],
  Tide:[[0,6],[3,3],[7,7],[10,4],[7,9],[3,5],[0,6]],
  Hourglass:[[2,1],[8,1],[2,9],[8,9],[2,1]],
}

export function sequence(name,options,length,rng) {
  const solution=rng.shuffle([...options]).slice(0,length)
  const state={progress:0,lift:0}
  return {
    name,solution,options,state,
    get solved(){ return state.progress===length },
    press(symbol) {
      if(this.solved) return 'sealed'
      if(solution[state.progress]!==symbol) {
        state.progress=0
        return 'wrong'
      }
      state.progress++
      return this.solved?'solved':'correct'
    },
    advance(dt) {
      if(this.solved) state.lift=Math.min(1,state.lift+dt/2)
    },
  }
}

// Doorways lie halfway between an outer room tile and a corridor tile.
function doors(layout,room,seal) {
  const here=center(room.center,layout.size)
  return room.doors.map(id=>{
    const p=center(id,layout.size)
    const dx=Math.abs(p.x-here.x)>9?Math.sign(here.x-p.x):0
    const dz=dx?0:Math.sign(here.z-p.z)
    return {kind:'door',id,room:room.id,x:p.x+3*dx,z:p.z+3*dz,w:dx?.42:4.26,d:dz?.42:4.26,
      yaw:Math.atan2(dx,dz),seal,get open(){return seal.state.lift>=.5}}
  })
}

export function createSeals(layout) {
  const rng=randomStream(layout.seed+777)
  const rank=['Beginner','Standard','Expert'].indexOf(layout.difficulty)
  const rune=sequence('The Ancient Rune Sequence',Object.keys(glyphs),3+rank,rng)
  const {x,z}=center(layout.spawn,layout.size)
  const targets=[
    {kind:'altar',prompt:'Activate rune altar',x,z,w:2.65,d:2.65,height:1.14,radius:1.18,seal:rune},
    {kind:'tablet',prompt:'Read ancient inscription',x:x-2.6,z:z+.5,w:.96,d:.68,height:1.22,radius:.72,seal:rune},
  ]
  const gates=doors(layout,layout.rooms[0],rune)
  const floor=sequence("The Guardian’s Floor",['Crown','Eye','Spire','Hourglass'].slice(0,rank===2?4:3),rank===2?4:3,rng)
  const lever=sequence('The Bronze Watch',['Tide','Crown','Eye'].slice(0,rank===2?3:2),rank===2?3:2,rng)
  for(const seal of [rune,floor,lever]) {
    seal.reverse=rank===2 && rng.random()<.65
    seal.inscription=seal.reverse?[...seal.solution].reverse():seal.solution
  }
  for(const seal of [floor,lever])seal.latch=rng.shuffle(['Crown','Eye','Spire'])[0]
  const plates=[],walls=[],vaults=[]
  const secrets=layout.rooms.filter(r=>r.type==='Secret')
  // Freestanding vaults leave a walkable aisle behind and on either side.
  for(const [i,seal] of [floor,lever].entries()) {
    const room=layout.rooms.find(r=>r.type===(i?'Crystal':'Guardian'))
    const p=center(room.center,layout.size)
    const vx=p.x,vz=p.z-4.9
    seal.room=room
    targets.push({...targets[1],x:p.x-(i?4:6.3),z:p.z+.9,seal})
    seal.options.forEach((name,j)=>{
      const x=p.x+(j-(seal.options.length-1)/2)*(i?1.9:2.5)
      if(i) targets.push({kind:'lever',prompt:'Pull '+name+' lever',x,z:p.z+2.6,
        w:.88,d:.84,height:1.1,radius:.63,seal,name,disabled:()=>seal.solved})
      else plates.push({x,z:p.z+.65,name,seal})
    })
    for(const sign of [-1,1]) walls.push({x:vx+1.7*sign,z:vz,w:.36,d:3.42,kind:'vault'})
    walls.push({x:vx,z:vz-1.55,w:3.4,d:.32,kind:'vault'})
    gates.push({x:vx,z:vz+1.48,w:3.18,d:.42,kind:'door',yaw:0,seal,local:true,
      get open(){return seal.state.lift>=.71}})
    vaults.push({x:vx,z:vz,seal})
    if(secrets[i]) gates.push(...doors(layout,secrets[i],seal))
  }
  const treasure=[...vaults]
  for(const [i,room] of secrets.slice(0,rank).entries()) {
    const point=center(room.center,layout.size)
    treasure.push({x:point.x+2,z:point.z,seal:i?lever:floor})
  }
  const chests=treasure.map(({x,z,seal})=>({
    x,z,seal,kind:'chest',marks:rng.shuffle(['Crown','Eye','Spire']),
    get prompt(){return this.discovered?'Open treasure chest':'Inspect carving'},w:1.5,d:.91,height:.68,radius:.88,
    opened:false,discovered:false,lid:0,disabled(){return this.opened || !seal.solved},
  }))
  targets.push(...chests)
  return {rune,floor,lever,all:[rune,floor,lever],targets,gates,plates,walls,vaults,chests,
    start:{x,z:z+3.45,yaw:0,pitch:-.14}}
}

// Intersect the view ray with the south face of the stone.
export function searchCache(c,p){
  if(!c.seal.solved||c.discovered)return false
  const dz=p.z-c.z-.47
  const forward=Math.cos(p.yaw)
  if(dz<=0||forward<.1||dz/forward>2.25)return false
  const x=p.x-c.x-Math.tan(p.yaw)*dz
  const y=1.65+Math.tan(p.pitch)*dz/forward
  const i=Math.round(x/.47)
  if(Math.abs(x-i*.47)>.19||Math.abs(y-.55)>.23||c.marks[i+1]!==c.seal.latch)return false
  return c.discovered=true
}
