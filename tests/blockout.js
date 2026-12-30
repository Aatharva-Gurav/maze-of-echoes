// Render-free test fixture. Check the assembled placeholder meshes, including their centre lines.
import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial } from 'three'
import { center,TILE } from '../src/game/generation/grid.js'

export function blockout(layout,fixtures) {
  const mesh=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial(),layout.cells.length+fixtures.boxes.length)
  let index=0
  for(const cell of layout.cells) {
    const {x,z}=center(cell.id,layout.size)
    mesh.setMatrixAt(index++,new Matrix4().makeScale(TILE,.2,TILE).setPosition(x,-.1,z))
  }
  for(const {x,z,w,d} of fixtures.boxes)
    mesh.setMatrixAt(index++,new Matrix4().makeScale(w,5,d).setPosition(x,2.5,z))
  mesh.computeBoundingBox()
  return mesh
}
