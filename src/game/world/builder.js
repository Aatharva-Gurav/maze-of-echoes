import {fbm,grainMaps} from '../render/terrain.js'
import * as T from 'three'
import { center } from '../generation/grid.js'
import { randomStream } from '../generation/random.js'
import { collision, fixtures } from '../physics/dungeon.js'
import { glowTexture } from '../scenes/atmosphere.js'
import { masonry } from './masonry.js'
import { landmarks } from './landmarks.js'
import { aim } from '../systems/altar.js'
import { mechanisms } from './mechanisms.js'
import { buildTraps } from './hazards.js'

import { landscape } from './realms.js'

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
  // A continuous foundation extends under disconnected tiles and past the fog.
  const span=(layout.size+24)*6, mid=(layout.size-1)*3
  const land=own(new T.PlaneGeometry(span,span,span/1.5,span/1.5).rotateX(-Math.PI/2))
  land.translate(mid,0,mid)
  const {position,uv}=land.attributes
  for(let i=0;i<position.count;i++){
    const x=position.getX(i)/6,z=position.getZ(i)/6
    let dist=4
    for(let a=Math.round(x)-3;a<=Math.round(x)+3;a++)
      for(let b=Math.round(z)-3;b<=Math.round(z)+3;b++)
        if(a>=0&&b>=0&&a<layout.size&&b<layout.size&&layout.grid[b*layout.size+a])
          dist=Math.min(dist,Math.hypot(x-a,z-b))
    const wave=2*fbm(x*.83,z*.83)-1
    const h=Math.max(0,dist-1.25)*[0,.17,2.6,3.2,1.6][index]
    position.setY(i,-.074+h*(1+.52*wave))
    uv.setXY(i,x,z)
  }
  land.computeVertexNormals()
  const map=own(shared.materials.stone.map.clone())
  map.wrapS=map.wrapT=T.RepeatWrapping
  scene.add(new T.Mesh(land,own(new T.MeshStandardMaterial({...grainMaps(index,own),map,color:[0x49413b,0x25536a,0x563731,0xdfefff,0x4b5731][index],roughness:index===1?.19:.94}))))
  const climate=index?landscape(scene,index,props,shared.materials,own):null
  const sun=climate?.sun??new T.DirectionalLight(0xffc28c,.84)
  if(!climate)scene.add(sun,sun.target)
  const shadow=sun.shadow
  Object.assign(shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.5,far:76})
  shadow.camera.updateProjectionMatrix()
  shadow.normalBias=.024
  shadow.bias=-.00018
  shadow.radius=2
  own(shadow)
  let enhanced=false
  const updateTiles=masonry(scene,layout,climate?.parts??kit.parts,own,index)
  const {fires,clusters,portals,updateProps}=landmarks(scene,layout,shapes,shared,kit.parts,own,climate?.parts)
  const texture=own(glowTexture())
  function glow(color,size,opacity) {
    const sprite=new T.Sprite(own(new T.SpriteMaterial({
      map:texture,color,transparent:true,depthWrite:false,opacity,blending:T.AdditiveBlending,
    })))
    sprite.scale.setScalar(size)
    return sprite
  }
  // Broad contact shade under unmoving objects, including water and ice
  // where the bright specular floor otherwise hides their foundations.
  const feet=[...shapes.props.filter(p=>p.kind!=='Books'),...seals.targets,...shapes.gates]
  const shade=own(new T.InstancedMesh(own(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)),
    own(new T.MeshBasicMaterial({map:texture,color:0x080610,transparent:true,depthWrite:false,opacity:.86})),feet.length))
  feet.forEach(({x,z,w=2.2,d=2.2},i)=>{
    shade.setMatrixAt(i,new T.Matrix4().makeScale(2.7*w,1,2.7*d).setPosition(x,.023,z))
  })
  scene.add(shade)
  const circles=run.quest.sites.map(({x,z})=>{
    const group=new T.Group()
    const bronze=shared.materials.bronze
    const glow=own(new T.MeshBasicMaterial({color:0x7affed}))
    for(const r of [.82,.96,1.04]){
      const band=new T.Mesh(own(new T.TorusGeometry(r,.029,6,64)),r===.96?glow:bronze)
      band.rotation.x=Math.PI/2
      group.add(band)
    }
    const stone=own(new T.BoxGeometry(.055,.04,.22))
    for(let i=0;i<24;i++){
      const tick=new T.Mesh(stone,i%3?bronze:glow)
      tick.rotation.y=i*Math.PI/12
      tick.translateZ(.68)
      group.add(tick)
    }
    const beam=new T.PointLight(0x54ffda,0,3)
    beam.position.y=.55
    group.position.set(x,.045,z)
    group.add(beam)
    scene.add(group)
    return {beam,glow}
  })
  const animateSeals=mechanisms(scene,run,kit,shared.materials,own,glow)
  const animateTraps=buildTraps(scene,run.hazards,shared.materials,own,glow)
  const gold=own(new T.MeshStandardMaterial({
    color:0xffdc8b,emissive:0xff8c12,emissiveMap:shared.materials.stone.map,emissiveIntensity:2.4,
    flatShading:true,roughness:.22,
  }))
  const shardShape=own(new T.OctahedronGeometry(.27))
  const icon=run.online?own([
    ()=>new T.OctahedronGeometry(.27),
    ()=>new T.TorusGeometry(.34,.068,8,24),
    ()=>new T.CylinderGeometry(.33,.33,.12,6).rotateX(Math.PI/2),
    ()=>new T.ConeGeometry(.22,.75,8),
    ()=>new T.DodecahedronGeometry(.24)
  ][index]()):shardShape
  const orbitShape=own(new T.TorusGeometry(.44,.012,5,42))
  const shards=layout.shards.map(id=>{
    const p=center(id,layout.size)
    const group=new T.Group()
    const shard=new T.Mesh(icon,gold)
    shard.scale.y=run.online&&index?1:2.1
    if(run.online&&index===4){
      const shrine=new T.Mesh(own(new T.CylinderGeometry(.36,.56,1,7)),shared.materials.stone)
      shrine.position.y=-.92
      group.add(shrine)
    }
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
    color:index===2?0xff8432:index===4?0xdfff57:theme.light,map:texture,transparent:true,depthWrite:false,size:index===3?.18:index?.107:.065,opacity:.68,
  })))
  scene.add(motes)
  const nearby=fires.slice()
  const frustum=new T.Frustum(), view=new T.Matrix4()
  const bounds=new T.Sphere(new T.Vector3(),5.5)
  const ahead=new T.Vector3()
  let lastX=Infinity,lastZ=Infinity
  return {
    scene,world,sun,lights,beacon,index,focus:player=>aim(run,player,shapes.boxes),
    audio:{index,fires:fires.map(([x,,z])=>[x,z]),gates:shapes.gates.map(({x,z})=>[x,z])},
    quality(count) {
      enhanced=count>180
      dust.setDrawRange(0,count)
      sun.castShadow=enhanced
      shadow.mapSize.setScalar(count>480?2048:1024)
      scene.traverse(o=>{
        if(o.isMesh&&!o.isInstancedMesh&&o.material?.isMeshStandardMaterial){
          o.castShadow=o.geometry!==land
          o.receiveShadow=true
        }
      })
    },
    animate(time,position,camera) {
      const {x,z}=position
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      circles.forEach(({beam,glow},i)=>{
        const active=i===run.quest.progress&&run.quest.sites[i].seal.solved
        glow.color.setHex(active?0x72fff2:i<run.quest.progress?0xe8ae46:0x514132)
        beam.intensity=active?6+2*Math.sin(time*3):0
      })
      animateSeals(time,position)
      animateTraps(time,position)
      portals[0].visible=false
      portals[1].visible=run.journey.unlocked
      climate?.update(position,time,enhanced)
      sun.target.position.set(x,0,z)
      sun.position.set(x+12,21,z-28)
      updateTiles(position,frustum,bounds)
      updateProps(position,frustum,bounds)
      camera.getWorldDirection(ahead).multiplyScalar(3.4).add(position)
      lantern.position.set(x,2.48,z)
      motes.position.set(x,.22*Math.sin(time*.31),z)
      {
        const points=dust.attributes.position
        for(let i=0;i<points.count;i++){
          const speed=[-.12,7,-1.75,1.3,-.26][index]
          const t=time*speed+i*1.618
          points.setY(i,5-(t-5*Math.floor(t/5)))
          points.setX(i,22*((i*.61803399)%1)-11+Math.sin(i+time*.84)*(index===3?.85:.21))
        }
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
          flames[i].visible=!!nearby[i]
          if(lights[i])lights[i].visible=!!nearby[i]
          if(!nearby[i])continue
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
