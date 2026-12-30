// Metres on the XZ plane. Each wall segment is rendered and tested from the same endpoints.
export const floors = [[-8,-3,8,16],[8,6,22,10],[18,-6,22,6],[12,-24,28,-6]]
export const walls = [
  [-8,-3,8,-3],[-8,-3,-8,16],[-8,16,8,16],[8,-3,8,6],[8,10,8,16],
  [8,6,18,6],[8,10,22,10],[22,-6,22,10],[18,-6,18,6],
  [12,-6,18,-6],[22,-6,28,-6],[12,-24,12,-6],[28,-24,28,-6],[12,-24,28,-24],
]
export const gates = [[0,0],[20,-21]]
export const pillars = [[-5.8,1],[5.8,1],[-5.8,5],[5.8,5],[-5.8,11],[5.8,11],[-5.8,15],[5.8,15],
  [14,-9],[26,-9],[14,-15],[26,-15],[14,-21],[26,-21],[16,-12],[24,-12]]
export const fires = [[-4.3,3.7],[4.3,3.7],[-4.4,9.3],[7.4,10.8],[14,9.25],[21.3,2],[16,-17],[24,-17]]
export const crystals = [[-6.8,7],[7,5],[16.8,6.6],[18.68,-4.9],[13,-12],[26,-19]]
export const arches = [[8,8,Math.PI/2],[12,8,Math.PI/2],[16,8,Math.PI/2],[20,5,0],[20,0,0],[20,-6,0]]
export const start = { x:0, z:12, yaw:0, pitch:.09 }

const boxes = [
  ...walls.map(([x,z,X,Z])=>[x-.35,z-.35,X+.35,Z+.35]),
  ...gates.map(([x,z])=>[x-5,z-3,x+5,z+3]),
]
const discs = [
  ...arches.flatMap(([x,z,yaw])=>[-2,2].map(d=>[x+d*Math.cos(yaw),z-d*Math.sin(yaw),.52])),
  ...pillars.map(([x,z])=>[x,z,.94]),
  ...fires.map(([x,z])=>[x,z,.56]),
  ...crystals.map(([x,z])=>[x,z,.69]),
]
const clamp = (a,min,max) => Math.max(min,Math.min(max,a))
export function blocked(x,z) {
  const radius = .32
  return boxes.some(([l,t,r,b])=>
    (x-clamp(x,l,r))**2 + (z-clamp(z,t,b))**2 < radius**2)
    || discs.some(([a,b,r])=>(x-a)**2+(z-b)**2 < (radius+r)**2)
}

// Small axis-separated steps stop tunneling and let the player slide along a wall.
export function move(player,dx,dz) {
  const steps = Math.ceil(Math.hypot(dx,dz)/.1)
  for (let i=0;i<steps;i++) {
    const x = player.x + dx/steps
    if (!blocked(x,player.z)) player.x=x
    const z = player.z + dz/steps
    if (!blocked(player.x,z)) player.z=z
  }
}
export function atExit({x,z}) {
  return Math.abs(x-20)<2.25 && z<=-17.1
}
