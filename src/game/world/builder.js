import * as T from 'three'
import { center } from '../generation/grid.js'
import { randomStream } from '../generation/random.js'
import { collision, fixtures } from '../physics/dungeon.js'
import { glowTexture } from '../scenes/atmosphere.js'
import { masonry } from './masonry.js'
import { landmarks } from './landmarks.js'
import { focus } from '../systems/interaction.js'
import { mechanisms } from './mechanisms.js'
import { buildTraps } from './hazards.js'

import { dress } from './realms.js'

export function buildDungeon(run,kit,shared,props) {
  const {layout}=run
  const shapes=fixtures(layout)
  const {seals}=run
  shapes.boxes.push(...seals.targets,...seals.gates,...seals.walls)
  const world=collision(layout,shapes)
  world.start=run.pose
  world.speed=()=>run.hazards.speed
  const exit=world.atExit
  world.atExit=player=>seals.rune.solved && exit(player)
  const scene=new T.Scene()
  const resources=new Set()
  function own(resource) { resources.add(resource); return resource }
  const {index,world:theme}=run.journey
  scene.background=new T.Color(theme.fog)
  scene.fog=new T.FogExp2(theme.fog,.068)
  const climate=dress(scene,run,props,own)
  const updateTiles=masonry(scene,layout,kit.parts,own,index)
  const {fires,clusters,portals,updateProps}=landmarks(scene,layout,shapes,shared,kit.parts,own)
  const texture=own(glowTexture())
  function glow(color,size,opacity) {
    const sprite=new T.Sprite(own(new T.SpriteMaterial({
      map:texture,color,transparent:true,depthWrite:false,opacity,blending:T.AdditiveBlending,
    })))
    sprite.scale.setScalar(size)
    return sprite
  }
  const animateSeals=mechanisms(scene,run,kit,shared.materials,own,glow)
  const animateTraps=buildTraps(scene,run.hazards,shared.materials,own,glow)
  const gold=own(new T.MeshStandardMaterial({
    color:0xffdc8b,emissive:0xff8c12,emissiveMap:shared.materials.stone.map,emissiveIntensity:2.4,
    flatShading:true,roughness:.22,
  }))
  const shardShape=own(new T.OctahedronGeometry(.27))
  const orbitShape=own(new T.TorusGeometry(.44,.012,5,42))
  const shards=layout.shards.map(id=>{
    const p=center(id,layout.size)
    const group=new T.Group()
    const shard=new T.Mesh(shardShape,gold)
    shard.scale.y=2.1
    const orbit=new T.Mesh(orbitShape,gold)
    orbit.rotation.x=1.22
    const halo=glow(0xff9e2a,2.9,.83)
    group.add(shard,orbit,halo)
    group.position.set(p.x,1.4,p.z)
    scene.add(group)
    return {id,group}
  })
  scene.add(new T.HemisphereLight(theme.light,index===2?0xff4314:0x726e86,1.62))
  const lantern=new T.PointLight(theme.light,11,10)
  const beacon=new T.PointLight(0x16caff,34,10)
  const pickup=new T.PointLight(0xffb03f,6,4)
  scene.add(lantern,beacon,pickup)
  const sources=[...clusters,...shapes.gates.map(({x,z},i)=>[x,z+(i?1.4:-1.4)]),
    ...seals.targets.filter(t=>t.kind==='altar' || t.kind==='tablet').map(t=>[t.x,t.z])]
  const lights=Array.from({length:4},()=>{
    const source=new T.PointLight(0xff8636,14,9)
    scene.add(source)
    return source
  })
  const flames=Array.from({length:18},()=>{
    const group=new T.Group()
    const core=glow(0xff7529,.73,1)
    core.material.color.multiplyScalar(3.8)
    group.add(glow(0xff751e,2.55,.69),core)
    scene.add(group)
    return group
  })
  const {random}=randomStream(layout.seed+313)
  const dust=own(new T.BufferGeometry())
  dust.setAttribute('position',new T.Float32BufferAttribute(
    Array.from({length:900},()=>[random()*22-11,random()*5,random()*22-11]).flat(),3))
  const motes=new T.Points(dust,own(new T.PointsMaterial({
    color:theme.light,map:texture,transparent:true,depthWrite:false,size:index===3?.135:.065,opacity:.68,
  })))
  scene.add(motes)
  const nearby=fires.slice()
  const frustum=new T.Frustum(), view=new T.Matrix4()
  const bounds=new T.Sphere(new T.Vector3(),5.5)
  const ahead=new T.Vector3()
  let lastX=Infinity,lastZ=Infinity
  return {
    scene,world,focus:player=>focus(player,seals.targets,shapes.boxes),
    audio:{fires:fires.map(([x,,z])=>[x,z]),gates:shapes.gates.map(({x,z})=>[x,z])},
    quality(count) { dust.setDrawRange(0,count) },
    animate(time,position,camera) {
      const {x,z}=position
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      animateSeals(time,position)
      animateTraps(time,position)
      portals[0].visible=false
      portals[1].visible=run.journey.unlocked
      climate(position)
      updateTiles(position,frustum,bounds)
      updateProps(position,frustum,bounds)
      camera.getWorldDirection(ahead).multiplyScalar(3.4).add(position)
      lantern.position.set(x,2.48,z)
      motes.position.set(x,.22*Math.sin(time*.31),z)
      if(index===1||index===3){
        const points=dust.attributes.position
        for(let i=0;i<points.count;i++)points.setY(i,5-((time*(index===1?7:1.3)+i*1.618)%5))
        points.needsUpdate=true
      }
      for(const portal of portals) portal.material.uniforms.time.value=time
      if(Math.hypot(ahead.x-lastX,ahead.z-lastZ)>.65) {
        lastX=ahead.x
        lastZ=ahead.z
        const range=([a,,b])=>(a-lastX)**2+(b-lastZ)**2
        nearby.sort((a,b)=>range(a)-range(b))
        const distance=([a,b])=>(a-lastX)**2+(b-lastZ)**2
        const [bx,bz]=sources.reduce((a,b)=>distance(a)<distance(b)?a:b)
        beacon.position.set(bx,2.2,bz)
        for(let i=0;i<flames.length;i++) {
          const [a,h,b]=nearby[i]
          flames[i].position.set(a,h+.12,b)
          if(lights[i]) lights[i].position.set(a,h+.32,b)
        }
      }
      flames.forEach((flame,i)=>{
        flame.children[1].scale.y=1.13+.23*Math.sin(11*time+i)+.14*Math.cos(17*time-i)
        if(lights[i]) lights[i].intensity=21+1.9*Math.sin(11*time+i)
      })
      let nearest=64
      pickup.intensity=0
      for(const {id,group} of shards) {
        group.visible=!run.collected.has(id)
        if(!group.visible) continue
        group.rotation.y=time*1.26
        group.position.y=1.43+Math.sin(time*2.5)*.12
        const d=(group.position.x-x)**2+(group.position.z-z)**2
        if(d<nearest) {
          nearest=d
          pickup.intensity=13
          pickup.position.copy(group.position)
        }
      }
    },
    dispose() {
      resources.forEach(resource=>resource.dispose())
      scene.clear()
    },
  }
}
