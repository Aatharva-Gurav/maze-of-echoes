import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { readFileSync } from 'node:fs'
import { pack } from './pack.js'

// Strip the gallery poses and give appendages local animation pivots.
const raw=readFileSync(process.argv[2])
const {scene}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'')
for(const [id,color] of Object.entries({Tide:0xa6ff37,Ash:0xff4905,Frost:0x81f5ff})){
  const root=new T.Group()
  scene.traverse(o=>{
    if(!o.isMesh)return
    const [asset,part,mat]=o.name.split('__')
    if(asset!==id)return
    let group=root.getObjectByName(part)
    if(!group){
      group=new T.Group()
      group.name=part
      if(part==='Ring')group.position.y=1.52
      if(part.startsWith('Wing'))group.position.y=1.3
      if(part.startsWith('Leg'))group.position.set(Number(part.at(-1))<4?-.45:.45,.52,0)
      if(part.startsWith('Claw'))group.position.set(part==='Claw0'?-.48:.48,.62,.3)
      root.add(group)
    }
    const material=o.material.clone()
    material.name=mat
    if(mat==='Echo'){
      material.color.set(color)
      material.emissive.set(color)
      material.emissiveIntensity=2.4
    }
    const mesh=new T.Mesh(o.geometry,material)
    mesh.position.copy(group.position).negate()
    group.add(mesh)
  })
  if(!root.children.length)throw Error(id)
  await pack('public/combat/'+id.toLowerCase()+'.glb',root)
}
