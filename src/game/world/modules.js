import { adjacent, directions, TILE } from '../generation/grid.js'

// Opening bits are N=1, E=2, S=4, W=8. The entry is south, facing north.
export const kit = {
  straight:5, left:12, right:6, 't-junction':14, crossroads:15, 'dead-end':4,
}

export function panels(mask, interior=0) {
  const pieces=[['Floor',0],['Roof',0]]
  for(let side=0;side<4;side++) {
    const bit=1<<side
    if(!(interior&bit)) pieces.push([mask&bit?'Arch':'Wall',side])
    // A corner spans the north-east quadrant in the unrotated tile.
    if(!(interior&bit) || !(interior&(1<<((side+1)%4)))) pieces.push(['Corner',side])
  }
  return pieces
}

export function tileParts({grid,size},{id,mask,code}) {
  let interior=0
  if(code>1) adjacent(id,size).forEach((n,i)=>{
    if(grid[n]===code) interior|=1<<i
  })
  return panels(mask,interior)
}

export function roomParts(width,depth) {
  const parts=[]
  for(let x=0;x<width;x++) for(let z=0;z<depth;z++) {
    let interior=0, mask=0
    directions.forEach(([dx,dz],i)=>{
      if(x+dx>=0 && x+dx<width && z+dz>=0 && z+dz<depth) interior|=1<<i
      else if(x===(width-1)/2 || z===(depth-1)/2) mask|=1<<i
    })
    for(const [part,side] of panels(mask,interior))
      parts.push([part,side,(x-(width-1)/2)*TILE,(z-(depth-1)/2)*TILE])
  }
  return parts
}
