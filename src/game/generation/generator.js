import { adjacent, configurations, distances, center } from './grid.js'
import { randomStream, parseSeed } from './random.js'

// Grid codes: 0 solid, 1 passage, 2 and above identify a specific room.
// Each four-cell slot holds a 3x3 room with one cell left between neighbours.
function placeRooms(config, rng) {
  const edge = config.size - 3
  const rooms = []
  function add(type,x,z,width=3) {
    rooms.push({type,x,z,width,height:3,id:rooms.length+2})
  }
  add('Entrance',2,edge)
  add('Exit',edge,2)
  add('Secret',2,2)
  if(config.secrets===2) add('Secret',edge,edge)
  const slots = []
  for(let x=2;x<=edge;x+=4) {
    for(let z=2;z<=edge;z+=4) {
      if(!rooms.some(r=>r.x===x && r.z===z)) slots.push([x,z])
    }
  }
  rng.shuffle(slots)
  // Reserve two neighbouring slots for the Great Hall, varying its row.
  const row = slots.find(([x,z])=>x===6 && z>2 && z<edge)[1]
  add('Guardian',7,row,5)
  const kinds = ['Crystal','Archive','Collapsed','Guardian']
  let index = 0
  for(const [x,z] of slots) {
    if(rooms.length===config.rooms) break
    if(z===row && (x===6 || x===10)) continue
    add(kinds[index++ % kinds.length],x,z)
  }
  return rooms
}

function carve(size,rooms,rng,loops) {
  const grid = new Uint8Array(size*size)
  const parent = Array.from(grid,(_,i)=>i)
  function root(i) {
    while(parent[i]!==i) {
      parent[i]=parent[parent[i]]
      i=parent[i]
    }
    return i
  }
  function join(a,b) {
    a=root(a)
    b=root(b)
    if(a===b) return false
    parent[a]=b
    return true
  }
  for(const room of rooms) {
    room.center=room.z*size+room.x
    for(let z=room.z-1;z<=room.z+1;z++) {
      for(let x=room.x-(room.width-1)/2;x<=room.x+(room.width-1)/2;x++) {
        const id=z*size+x
        grid[id]=room.id
        join(id,room.center)
      }
    }
  }
  // Kruskal's algorithm joins the pre-connected rooms and odd lattice points.
  const edges=[], spare=[], hidden=new Map()
  for(let z=1;z<size-1;z+=2) {
    for(let x=1;x<size-1;x+=2) {
      const id=z*size+x
      grid[id] ||= 1
      if(x+2<size-1) edges.push([id,id+2])
      if(z+2<size-1) edges.push([id,id+2*size])
    }
  }
  for(const [a,b] of rng.shuffle(edges)) {
    if(grid[(a+b)/2]) continue
    const secret=[grid[a],grid[b]].find(code=>rooms[code-2]?.type==='Secret')
    if(secret) {
      hidden.set(secret,(a+b)/2)
      continue
    }
    if(join(a,b)) grid[(a+b)/2]=1
    else spare.push((a+b)/2)
  }
  for(const bridge of hidden.values()) grid[bridge]=1
  for(const bridge of rng.shuffle(spare).slice(0,loops)) grid[bridge]=1
  return grid
}

export function validate(layout) {
  const {grid,size,rooms,spawn,exit,shards}=layout
  if(grid.length!==size*size || !grid[spawn] || !grid[exit]) throw new Error('Invalid dungeon bounds')
  const reachable=distances(layout,spawn)
  if(reachable.size!==grid.filter(Boolean).length || !(reachable.get(exit)>=size))
    throw new Error('No valid route to the portal')
  for(const id of reachable.keys()) {
    if(id<size || id>=size*(size-1) || id%size===0 || id%size===size-1)
      throw new Error('Open dungeon boundary')
  }
  for(const room of rooms) {
    if(!room.doors.length || (room.type==='Secret' && room.doors.length!==1))
      throw new Error('Invalid chamber connections')
  }
  if(new Set(shards).size!==shards.length || shards.some(id=>!reachable.has(id) || id===spawn || id===exit))
    throw new Error('Invalid shard placement')
  return reachable
}

export function generate(difficulty, value) {
  if(!Object.hasOwn(configurations,difficulty)) throw new Error('Choose a difficulty.')
  const seed=parseSeed(value)
  const rng=randomStream(seed)
  const config=configurations[difficulty]
  const {size}=config
  const rooms=placeRooms(config,rng)
  const grid=carve(size,rooms,rng,config.loops)
  const cells=[], ends=[]
  for(const room of rooms) room.doors=[]
  grid.forEach((code,id)=>{
    if(!code) return
    let mask=0, openings=0
    adjacent(id,size).forEach((near,side)=>{
      if(!grid[near]) return
      openings++
      mask |= 1<<side
      if(code>1 && grid[near]===1) rooms[code-2].doors.push(near)
    })
    if(code===1 && openings===1) ends.push(id)
    cells.push({id,code,mask,variant:rng.random()})
  })
  const spawn=rooms[0].center
  const exit=rooms[1].center-size
  const secrets=rooms.filter(r=>r.type==='Secret').map(r=>r.center)
  const optional=rooms.slice(3).filter(r=>r.type!=='Secret').map(r=>r.center)
  const shards=[...secrets,...rng.shuffle(ends),...rng.shuffle(optional)].slice(0,config.shards)
  const layout={difficulty,seed,size,grid,rooms,cells,spawn,exit,shards}
  const distance=validate(layout)
  const door=rooms[0].doors[0]
  const here=center(spawn,size), target=center(door,size)
  layout.start={...here,yaw:Math.atan2(here.x-target.x,here.z-target.z),pitch:0}
  layout.pathLength=distance.get(exit)
  return layout
}
