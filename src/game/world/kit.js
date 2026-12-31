import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// A straight export already contains every unique panel in the eight-file kit.
// Use its panel meshes with the exact same rotation rules as the GLB exporter.
export async function loadKit() {
  const {scene}=await new GLTFLoader().loadAsync('/modules/straight.glb')
  const parts=new Map(), owned=new Set()
  scene.traverse(mesh=>{
    if(!mesh.isMesh) return
    const {component,side}=mesh.userData
    owned.add(mesh.geometry)
    owned.add(mesh.material)
    for(const prop of Object.values(mesh.material)) if(prop?.isTexture) owned.add(prop)
    if(side>1) return
    const key=component.split('__')[0]
    if(!parts.has(key)) parts.set(key,[])
    const list=parts.get(key)
    if(!list.some(entry=>entry.geometry===mesh.geometry)) list.push(mesh)
  })
  const dispose=()=>owned.forEach(resource=>resource.dispose())
  try {
    const {scene:altar}=await new GLTFLoader().loadAsync('/altar.glb')
    altar.traverse(mesh=>{
      if(!mesh.isMesh) return
      owned.add(mesh.geometry)
      owned.add(mesh.material)
      for(const prop of Object.values(mesh.material)) if(prop?.isTexture) owned.add(prop)
    })
    const {scene:instruments}=await new GLTFLoader().loadAsync('/instruments.glb')
    instruments.traverse(m=>{if(m.isMesh){owned.add(m.material);owned.add(m.geometry)}})
    const {scene:witness}=await new GLTFLoader().loadAsync('/witness.glb')
    witness.traverse(m=>{if(m.isMesh){owned.add(m.material);owned.add(m.geometry)}})
    return {parts,altar,instruments,witness,dispose}
  } catch(error) { dispose(); throw error }
}
