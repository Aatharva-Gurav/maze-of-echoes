import { adjacent, center, directions, TILE } from '../generation/grid.js'

// The module builder and collision share these dimensions (metres).
export const WALL=.44, JAMB=.9, DEPTH=.38, RADIUS=.32
const half=TILE/2

export function fixtures(layout) {
  const {size,cells,rooms,grid}=layout
  const boxes=[], props=[]
  function box(x,z,w,d,kind) {
    boxes.push({x,z,w,d,kind})
  }
  for(const {id,mask,code,variant} of cells) {
    const {x,z}=center(id,size)
    directions.forEach(([dx,dz],i)=>{
      const open=mask & (1<<i)
      const near=adjacent(id,size)[i]
      if(open && code>1 && grid[near]===code) return
      if(!open) {
        box(x+dx*(half-WALL/2),z+dz*(half-WALL/2),dx?WALL:TILE,dz?WALL:TILE,'wall')
        if(rooms[code-2]?.type==='Archive') {
          const walls=directions.filter((_,j)=>!(mask & 1<<j))
          if(walls[Math.floor(variant*walls.length)]===directions[i]) {
            box(x+dx*2.41,z+dz*2.41,dx?.31:3.4,dz?.31:3.4,'shelves')
            props.push({kind:'Books',x,z,dx,dz})
          }
        }
      } else {
        for(const sign of [-1,1]) {
          const offset=sign*(half-JAMB/2)
          box(x+dx*(half-DEPTH/2)+dz*offset,z+dz*(half-DEPTH/2)+dx*offset,
            dx?DEPTH:JAMB,dz?DEPTH:JAMB,'pier')
        }
      }
    })
    if(code===1) continue
    const room=rooms[code-2]
    const rx=id%size-room.x, rz=Math.floor(id/size)-room.z
    if(Math.abs(rx)===(room.width-1)/2 && Math.abs(rz)===1) {
      const kind={Guardian:'Watcher',Collapsed:'Debris',Crystal:'Cluster',Secret:'Cluster',
        Entrance:'Censer',Exit:'Colonnade',Archive:'Colonnade'}[room.type]
      const px=x-rx/Math.abs(rx)*1.52,pz=z-rz*1.52
      props.push({kind,x:px,z:pz,yaw:Math.atan2(-rx,-rz),variant,roomType:room.type})
      box(px,pz,1.83,1.83,kind)
    }
  }
  // Reserve the feet of a central arcade, outside all tile centre lines.
  for(const room of rooms.filter(r=>r.type==='Guardian' || r.type==='Archive')) {
    const {x,z}=center(room.center,size)
    for(let offset=1;offset<room.width;offset++) {
      for(const side of [-1,1]) {
        const px=x+(offset-room.width/2)*TILE, pz=z+side*3
        box(px,pz,1.85,1.85,'arcade')
        props.push({kind:'Arcade',x:px,z:pz,yaw:0,side})
      }
    }
  }
  const gates=[layout.spawn+size,layout.exit].map((id,index)=>{
    const {x,z}=center(id,size)
    const sign=index===0?1:-1
    box(x,z+sign*1.94,4.9,1.94,'gate')
    return {x,z:z+sign*1.94,yaw:index===0?Math.PI:0}
  })
  return {boxes,props,gates}
}

export function collision(layout, {boxes}=fixtures(layout)) {
  const {size}=layout
  const buckets=new Map()
  for(const box of boxes) {
    const x1=Math.floor((box.x-box.w/2-RADIUS)/TILE)
    const x2=Math.floor((box.x+box.w/2+RADIUS)/TILE)
    const z1=Math.floor((box.z-box.d/2-RADIUS)/TILE)
    const z2=Math.floor((box.z+box.d/2+RADIUS)/TILE)
    for(let i=x1;i<=x2;i++) for(let j=z1;j<=z2;j++) {
      const key=j*size+i
      if(!buckets.has(key)) buckets.set(key,[])
      buckets.get(key).push(box)
    }
  }
  const goal=center(layout.exit,size)
  function blocked(x,z) {
    if(x<0 || z<0 || x>=size*TILE || z>=size*TILE ||
      !layout.grid[Math.round(z/TILE)*size+Math.round(x/TILE)]) return true
    const nearby=buckets.get(Math.floor(z/TILE)*size+Math.floor(x/TILE))
    return nearby?.some(b=>{
      if(b.open) return false
      const dx=Math.max(0,Math.abs(b.x-x)-b.w/2)
      const dz=Math.max(0,Math.abs(b.z-z)-b.d/2)
      return dx*dx+dz*dz<RADIUS*RADIUS
    }) ?? false
  }
  return {
    start:layout.start,blocked,
    move(player,dx,dz) {
      const steps=Math.ceil(Math.hypot(dx,dz)/.1)
      for(let i=0;i<steps;i++) {
        const x=player.x+dx/steps,z=player.z+dz/steps
        if(!blocked(x,player.z)) player.x=x
        if(!blocked(player.x,z)) player.z=z
      }
    },
    atExit({x,z}) {return Math.abs(x-goal.x)<1.25 && Math.abs(z-goal.z)<.82},
  }
}
