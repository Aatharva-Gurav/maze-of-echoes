import * as T from 'three'
import { adjacent, center, cellAt } from '../generation/grid.js'
import { tileParts } from './modules.js'

// Limit draw work to a neighbourhood around the camera. Five connections cover
// 30 metres of corridor, beyond the fog cutoff. No mesh gets allocated on movement.
export function masonry(scene,layout,parts,own,index=0) {
  const batches=new Map()
  const cells=new Map()
  for(const cell of layout.cells) {
    const {x,z}=center(cell.id,layout.size)
    const poses=[]
    for(const [key,side] of tileParts(layout,cell)) {
      const tile=index&&key==='Wall'&&((cell.variant*7+side)%3<1)?'AltWall':key
      const turn=index===1&&tile==='Floor'&&(cell.mask&10)&&!(cell.mask&5)?1:side
      const matrix=new T.Matrix4().makeRotationY(-turn*Math.PI/2).setPosition(x,0,z)
      for(const model of parts.get(tile)) {
        if(!batches.has(model)) {
          // At most 61 cells in a five-step diamond, four orientations per cell.
          const mesh=own(new T.InstancedMesh(model.geometry,model.material,244))
          mesh.frustumCulled=false
          mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
          scene.add(mesh)
          batches.set(model,mesh)
        }
        poses.push({mesh:batches.get(model),matrix})
      }
    }
    const tint=new T.Color([0xffffff,0xe2f6ff,0xffdfd5,0xf3faff,0xe4ffd6][index])
    cells.set(cell.id,{poses,tint:tint.multiplyScalar(.72+.34*cell.variant),point:new T.Vector3(x,3,z)})
  }
  return (position,frustum,sphere)=>{
    const current=cellAt(position,layout.size)
    for(const mesh of batches.values()) mesh.count=0
    const queue=[current],seen=new Set(queue)
    for(let depth=0,head=0;depth<=5;depth++) {
      const end=queue.length
      while(head<end) {
        const id=queue[head++]
        const {poses,tint,point}=cells.get(id)
        sphere.center.copy(point)
        if(frustum.intersectsSphere(sphere)) {
          for(const {mesh,matrix} of poses) {
            mesh.setMatrixAt(mesh.count,matrix)
            mesh.setColorAt(mesh.count++,tint)
          }
        }
        for(const n of adjacent(id,layout.size)) {
          if(cells.has(n) && !seen.has(n)) {
            seen.add(n)
            queue.push(n)
          }
        }
      }
    }
    for(const mesh of batches.values()) {
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true
    }
  }
}
