// Sight segment against the solid footprints used by player collision.
function obscures(box,from,dx,dz) {
  let lo=0,hi=1
  for(const [offset,delta,r] of [[box.x-from.x,dx,box.w/2],[box.z-from.z,dz,box.d/2]]) {
    if(Math.abs(delta)<1e-8) {
      if(Math.abs(offset)>r) return false
    } else {
      const a=(offset-r)/delta,b=(offset+r)/delta
      lo=Math.max(lo,Math.min(a,b))
      hi=Math.min(hi,Math.max(a,b))
    }
  }
  return lo<=hi
}

export function focus(player,targets,boxes,point) {
  const {yaw,pitch}=player
  let best=null,score=Infinity
  for(const target of targets) {
    const at=point??target
    const dx=at.x-player.x,dz=at.z-player.z,dy=at.height-1.65
    const length=Math.hypot(dx,dy,dz)
    if(length>3.6 || target.disabled?.()) continue
    const forward=-(dx*Math.sin(yaw)+dz*Math.cos(yaw))*Math.cos(pitch)+dy*Math.sin(pitch)
    const miss=Math.sqrt(Math.max(0,length*length-forward*forward))
    if(forward<=0 || miss>target.radius+.09*length || miss>=score) continue
    if(boxes.some(b=>b!==target && !b.open && obscures(b,player,dx,dz))) continue
    best=target
    score=miss
  }
  return best
}
