import { LoadingManager } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import guardian from '../../../library/guardian/guardian.glb?url'
import tree from '../../../library/forest/oak-bent-lod1.glb?url'
import fern from '../../../library/forest/fern.glb?url'
import house from '../../../library/city/broken-timber-house.glb?url'
import windowBay from '../../../library/hall/window-wall.glb?url'
import boulder from '../../../library/forest/moss-boulder-lod1.glb?url'
import ivy from '../../../library/forest/hanging-ivy-lod1.glb?url'
import sedge from '../../../library/forest/sedge-lod1.glb?url'
import tower from '../../../library/city/ruined-tower.glb?url'
import rind from '../../../library/maps/rind.jpg?url'
import normal from '../../../library/maps/rind-normal.jpg?url'
import orm from '../../../library/maps/rind-orm.jpg?url'
import leaves from '../../../library/maps/leaves.png?url'

const maps={'rind.jpg':rind,'rind-normal.jpg':normal,'rind-orm.jpg':orm,'leaves.png':leaves}
export async function campaignAssets(){
  const manager=new LoadingManager()
  manager.setURLModifier(path=>{
    const file=path.split('/').at(-1)
    if(maps[file])return maps[file]
    if(file.startsWith('alloy'))return '/combat/'+file
    if(['schist.png','wear.png','relief.png'].includes(file))return '/'+file
    return path
  })
  const loader=new GLTFLoader(manager)
  const models=await Promise.all([guardian,tree,fern,house,windowBay,boulder,ivy,sedge,tower].map(url=>loader.loadAsync(url)))
  const [boss,...props]=models
  return {boss,props:props.map(m=>m.scene),dispose(){
    const resources=new Set()
    for(const model of models)model.scene.traverse(o=>{
      if(!o.isMesh)return
      resources.add(o.geometry)
      resources.add(o.material)
      if(o.skeleton)resources.add(o.skeleton)
      for(const value of Object.values(o.material))if(value?.isTexture)resources.add(value)
    })
    resources.forEach(r=>r.dispose())
  }}
}
