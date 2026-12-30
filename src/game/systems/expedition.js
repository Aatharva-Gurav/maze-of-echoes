import { adjacent, configurations, center, cellAt } from '../generation/grid.js'

export function formatTime(ms) {
  const seconds=Math.floor(ms/1000)
  const pad=n=>String(n).padStart(2,'0')
  return pad(Math.floor(seconds/60))+':'+pad(seconds%60)
}

export function createRun(layout,now=()=>performance.now()) {
  const {size,grid,shards}=layout
  const seen=new Set(), collected=new Set()
  let since=null, elapsed=0, current=-1, finished=false
  const duration=()=>elapsed+(since===null?0:now()-since)
  function pause() {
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
          for(const n of adjacent(tile,size)) if(grid[n]) next.add(n)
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
    layout,seen,collected,visit,pause,duration,
    resume() { if(!finished && since===null) since=now() },
    finish() { pause(); finished=true },
    summary() {
      return {time:formatTime(duration()),collected:collected.size,
        percent:Math.floor(100*seen.size/layout.cells.length)}
    },
  }
}
