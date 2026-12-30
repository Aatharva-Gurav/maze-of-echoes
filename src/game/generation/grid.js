export const TILE = 6
export const directions = [[0,-1],[1,0],[0,1],[-1,0]]
export const configurations = {
  Beginner: { size:17, rooms:5, loops:6, shards:3, secrets:1, reveal:3 },
  Standard: { size:25, rooms:8, loops:10, shards:5, secrets:1, reveal:2 },
  Expert: { size:33, rooms:12, loops:16, shards:8, secrets:2, reveal:2 },
}

export function adjacent(id, size) {
  return [id-size,id+1,id+size,id-1]
}

export function center(id, size) {
  return { x:(id % size)*TILE, z:Math.floor(id/size)*TILE }
}

export function cellAt({x,z}, size) {
  return Math.round(z/TILE)*size + Math.round(x/TILE)
}

export function distances({grid,size}, from) {
  const queue = [from]
  const distance = new Map([[from,0]])
  for(let i=0; i<queue.length; i++) {
    const id = queue[i]
    for(const next of adjacent(id,size)) {
      if(grid[next] && !distance.has(next)) {
        queue.push(next)
        distance.set(next,distance.get(id)+1)
      }
    }
  }
  return distance
}
