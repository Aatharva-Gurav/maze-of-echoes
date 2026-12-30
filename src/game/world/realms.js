import * as T from 'three'
import {center,directions} from '../generation/grid.js'

// Dress only closed wall faces. Keep the collision footprint and grid sockets
// identical to the procedural layout in every climate.
export function dress(scene,run,props,own){
  const {layout,journey:{index}}=run
  const [tree,fern,house,windowBay]=props
  const items=[]
  function place(template,x,z,yaw,scale,y=0){
    const copy=template.clone()
    copy.position.set(x,y,z)
    copy.rotation.y=yaw
    copy.scale.setScalar(scale)
    copy.visible=false
    scene.add(copy)
    items.push(copy)
  }
  const frozen=index===3
  const spike=new T.Mesh(own(new T.ConeGeometry(.33,2.6,6)),own(new T.MeshStandardMaterial({
    color:frozen?0xbcefff:0x281617,emissive:frozen?0x246899:0xb82b05,roughness:.31
  })))
  const seam=new T.Mesh(own(new T.BoxGeometry(4.86,.032,.073)),own(new T.MeshBasicMaterial({
    color:index===2?0xff722f:index===1?0x36afcf:0xafffff
  })))
  for(const {id,mask,variant,code} of layout.cells){
    if(!index)break
    const p=center(id,layout.size)
    const sides=directions.filter((_,i)=>!(mask&1<<i))
    if(!sides.length)continue
    const [dx,dz]=sides[Math.floor(variant*sides.length)]
    const angle=Math.atan2(-dx,-dz)
    const face=(model,d,scale,y=0,offset=0)=>place(model,p.x+dx*d+dz*offset,p.z+dz*d-dx*offset,angle,scale,y)
    if(index===1){
      if(code>1||variant<.49)face(house,6.1,.98,4.05)
      face(seam,2.25,.94,.06)
    }
    if(index===2||frozen){
      face(seam,2.24,.97,.05)
      for(let j=-1;j<=1;j++){
        const height=.5+Math.abs(Math.sin(variant*15+j))*.79
        face(spike,2.4,height,1.23*height,j*.56)
        items.at(-1).rotateZ(.32*j)
      }
    }
    if(index===4){
      if(code===layout.rooms[1].id)face(windowBay,3.2,.94)
      else {
        if(variant>.36||code>1)face(tree,3.39,.78)
        face(fern,2.11,1.1)
      }
    }
  }
  return ({x,z})=>{
    for(const item of items)item.visible=Math.abs(item.position.x-x)<25&&Math.abs(item.position.z-z)<25
  }
}
