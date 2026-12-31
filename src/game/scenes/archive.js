import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { buildHall, projectStone } from './hall'
import { createPortal } from './portal'
import { atmosphere } from './atmosphere'
import { fires, gates, crystals } from '../physics/level'

function release(scene) {
  const resources=new Set()
  scene.traverse(object=>{
    if(object.isInstancedMesh) resources.add(object)
    if(object.geometry && !object.isSprite) resources.add(object.geometry)
    if(object.shadow) resources.add(object.shadow)
    if(object.material) {
      resources.add(object.material)
      for(const value of Object.values(object.material)) if(value?.isTexture) resources.add(value)
    }
  })
  resources.forEach(resource=>resource.dispose())
}

function surfaces(map,normalMap,wear) {
  map.colorSpace=T.SRGBColorSpace
  for(const texture of [map,normalMap,wear]) {
    texture.wrapS=texture.wrapT=T.RepeatWrapping
    texture.anisotropy=16
  }
  function surface(color,roughness,strength,metalness=0) {
    return new T.MeshStandardMaterial({
      color,map,normalMap,normalScale:new T.Vector2(strength,strength),
      roughnessMap:wear,aoMap:wear,roughness,metalness,
    })
  }
  return {
    stone:surface(0xbabdc7,1,.83),
    limestone:surface(0xe3e0d9,1,.66),
    floor:surface(0xbfc4d4,.64,.57),
    bronze:surface(0xffb464,.72,.36,.56),
    moss:new T.MeshStandardMaterial({color:0x445231,roughness:1}),
    crystal:new T.MeshStandardMaterial({color:0x1897d0,emissive:0x066eb4,flatShading:true}),
  }
}

export async function createArchive() {
  const gltf=new GLTFLoader(), textures=new T.TextureLoader()
  const [gateway,kit,...maps]=await Promise.all([
    gltf.loadAsync('/gateway.glb'),gltf.loadAsync('/court.glb'),
    ...['schist','relief','wear'].map(name=>textures.loadAsync('/'+name+'.png')),
  ])
  const scene=new T.Scene()
  scene.background=new T.Color(0x102441)
  scene.fog=new T.FogExp2(0x223c5b,.038)
  const materials=surfaces(...maps)
  buildHall(scene,kit.scene,materials)
  const atmosphereFx=atmosphere(scene,maps[0])
  const portal=createPortal()
  const runes=[]
  gateway.scene.traverse(part=>{
    if(!part.isMesh) return
    projectStone(part.geometry)
    part.castShadow=part.receiveShadow=true
    if(['Azure','Runes'].includes(part.name)) {
      part.material.color.set(0x061525)
      part.material.emissive.set(0x2aa4ff)
      runes.push(part.material)
    } else {
      part.material.dispose()
      part.material=part.name==='Bronze'?materials.bronze:materials.stone
    }
  })
  for(const [x,z] of gates) {
    const group=gateway.scene.clone()
    const disk=portal.clone()
    if(x!==0) {
      disk.material=portal.material.clone()
      disk.material.uniforms.time=portal.material.uniforms.time
      disk.material.uniforms.destination.value=1
    }
    group.add(disk)
    group.position.set(x,0,z)
    scene.add(group)
  }
  const key=new T.DirectionalLight(0xbad6ff,2.25)
  key.position.set(-1,32,-13)
  key.target.position.set(9,0,-4)
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-27,right:27,top:27,bottom:-27,near:.1,far:75})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.045
  key.shadow.bias=-.00015
  scene.add(key,key.target,new T.HemisphereLight(0xaacfff,0x525065,1.08))
  // Reuse a fixed light budget as the player travels through the level.
  const locals=[0xff842a,0xff842a,0xff842a,0x258aff,0x14ccff].map(color=>{
    const light=new T.PointLight(color,1,8)
    scene.add(light)
    return light
  })
  const ordered=fires.slice()
  return {
    scene, shared:{materials,gateway:gateway.scene,kit:kit.scene},
    animate(t,position) {
      portal.material.uniforms.time.value=t
      runes.forEach(material=>material.emissiveIntensity=.82+.18*Math.sin(t*1.7))
      atmosphereFx.animate(t)
      const distance=([x,z])=>(position.x-x)**2+(position.z-z)**2
      ordered.sort((a,b)=>distance(a)-distance(b))
      const torches=position.z>10 && position.x<3 ? fires : ordered
      locals.forEach((light,i)=>{
        const [x,z]=i<3?torches[i]:i===3?(position.x<11?gates[0]:gates[1]):
          crystals.reduce((a,b)=>distance(a)<distance(b)?a:b)
        light.position.set(x,i===3?3.25:1.58,z+(i===3?2:0))
        light.intensity=i===3?70+6*Math.sin(t):i===4?7:17+1.3*Math.sin(10*t+i)
      })
    },
    quality(size,count) {
      atmosphereFx.dust.setDrawRange(0,count)
      if(size && key.shadow.mapSize.x!==size) {
        key.shadow.map?.dispose()
        key.shadow.map=null
        key.shadow.mapSize.set(size,size)
      }
    },
    dispose() { release(scene) },
  }
}
