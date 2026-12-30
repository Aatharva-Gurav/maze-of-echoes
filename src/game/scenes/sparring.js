import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { campaignAssets } from '../world/campaignAssets'
import { weapons } from '../systems/combat'

export async function loadSparring(scene){
  const loader=new GLTFLoader()
  const owned=new Set(), textures=new Map()
  const dispose=()=>owned.forEach(r=>r.dispose())
  async function obtain(id){
    const asset=await loader.loadAsync('/combat/'+id+'.glb')
    asset.scene.traverse(o=>{
      if(!o.isMesh)return
      o.frustumCulled=!o.isSkinnedMesh
      owned.add(o.geometry)
      owned.add(o.material)
      if(o.skeleton)owned.add(o.skeleton)
      for(const key of ['map','normalMap','aoMap','roughnessMap','metalnessMap']){
        const value=o.material[key]
        if(!value)continue
        const shared=id==='sentinel'&&o.material.name==='Stone'?'stone:'+key:key
        if(!textures.has(shared))textures.set(shared,value)
        o.material[key]=textures.get(shared)
        owned.add(value)
      }
    })
    return asset
  }
  const results=await Promise.allSettled(['sentinel','gauntlet','shield','tonic',...weapons.map(w=>w.id)].map(obtain))
  const bad=results.find(r=>r.status==='rejected')
  if(bad){dispose();throw bad.reason}
  const [actor,glove,shield,tonic,...arms]=results.map(r=>r.value)
  const assets=await campaignAssets()
  const knight=actor.scene
  const sword=arms[0].scene.clone()
  sword.rotation.set(1.37,0,.09)
  knight.getObjectByName('HandR').add(sword)
  const mixer=new T.AnimationMixer(knight)
  const actions=Object.fromEntries(actor.animations.map(clip=>[clip.name,mixer.clipAction(clip)]))
  const group=new T.Group()
  const key=new T.PointLight(0xffd4a6,16,5)
  key.position.set(-1.65,3,9)
  const rim=new T.PointLight(0x77dcff,12,4)
  rim.position.set(1.18,2,7.8)
  group.add(knight,key,rim)
  scene.add(group)
  group.visible=false
  // The camera-space layer keeps the near sword clear of door and wall depth.
  const layer=new T.Scene(),view=new T.PerspectiveCamera(64,1,.015,4)
  const light=new T.DirectionalLight(0xffe4ba,3.4)
  light.position.set(-1,2,2)
  const edge=new T.DirectionalLight(0x65ceff,4)
  edge.position.set(1,1,-1)
  const hand=new T.Group(),off=new T.Group()
  const other=glove.scene.clone()
  other.scale.x=-1
  other.rotation.x=-.4
  other.position.set(0,0,.068)
  glove.scene.rotation.x=.9
  off.add(shield.scene,other)
  hand.add(glove.scene,tonic.scene,...arms.map(a=>a.scene))
  layer.add(hand,off,light,edge,new T.HemisphereLight(0xc7e5ff,0x978274,1.74))
  tonic.scene.position.y=-.072
  const flare=new T.PointLight(0x54fcff,0,3)
  flare.position.set(0,1.12,.57)
  knight.add(flare)
  let active,guard=0
  const pack=[]
  function clearPack(){
    for(const unit of pack){
      unit.model.removeFromParent()
      unit.mixer.stopAllAction()
      unit.model.traverse(o=>o.skeleton?.dispose())
    }
    pack.length=0
  }
  function deploy(destination,enemies){
    clearPack()
    for(const enemy of enemies){
      const asset=enemy.boss?assets.boss:actor
      const model=clone(asset.scene)
      if(enemy.boss){
        const blade=arms[1].scene.clone()
        blade.scale.setScalar(1.86)
        blade.rotation.copy(sword.rotation)
        model.getObjectByName('HandR').add(blade)
      }else if(enemy.warden)model.scale.setScalar(1.21)
      const animator=new T.AnimationMixer(model)
      const clips=Object.fromEntries(asset.animations.map(c=>[c.name,animator.clipAction(c)]))
      destination.add(model)
      pack.push({enemy,model,clips,mixer:animator,dead:enemy.hp===0})
    }
  }
  function animateUnit(unit,dt,player){
    const {enemy:e,model,clips,mixer}=unit
    model.position.set(e.x,0,e.z)
    model.rotation.y=e.yaw
    model.visible=!unit.dead&&Math.hypot(e.x-player.x,e.z-player.z)<32
    if(!model.visible)return
    const attack=e.boss?(e.slam?'GroundSlam':'HeavySlash'):'Strike'
    const name=!e.hp?'Defeat':e.attack?attack:e.stagger?'Stagger':e.moving?'Run':'Idle'
    if(unit.active!==name){
      const clip=clips[name].reset()
      if(!['Run','Idle'].includes(name)){clip.setLoop(T.LoopOnce,1);clip.clampWhenFinished=true}
      clips[unit.active]?.fadeOut(.1)
      clip.fadeIn(.1).play()
      unit.active=name
    }
    mixer.update(dt)
    if(!e.hp&&!clips.Defeat.isRunning())unit.dead=true
  }
  function update(s,dt,player){
    for(const unit of pack)animateUnit(unit,dt,player)
    const e=s.enemy
    knight.position.set(e.x,0,e.z)
    knight.rotation.y=e.yaw
    const next=!e.hp?'Defeat':e.attack?'Strike':e.stagger?'Stagger':'Idle'
    if(!pack.length&&active!==next){
      const clip=actions[next].reset()
      if(next!=='Idle'){clip.setLoop(T.LoopOnce,1);clip.clampWhenFinished=true}
      if(active)actions[active].fadeOut(.095)
      clip.fadeIn(.09).play()
      active=next
    }
    if(!pack.length)mixer.update(dt)
    flare.intensity=s.impact*58
    const w=weapons[s.slot],t=s.attack?1-s.attack/w.duration:0
    const windup=Math.sin(Math.PI*Math.min(t*2.35,1))
    const slash=Math.sin(Math.PI*t)**3
    const drinking=Math.sin(Math.PI*s.heal/.74)
    guard=T.MathUtils.damp(guard,Number(s.guard),19,dt)
    arms.forEach((asset,i)=>asset.scene.visible=i===s.slot&&!s.heal)
    tonic.scene.visible=!!s.heal
    const staff=w.id==='staff'
    const offset=Math.min(view.aspect,1.5)/1.5
    hand.position.set((.346+.08*windup-.24*drinking-(staff?.09:.39)*slash)*offset,
      -.283+.089*windup+.197*drinking+.102*slash,-.576-.196*slash+.16*drinking)
    hand.rotation.set(-.86-.18*guard+.41*windup-(staff?.51:.31)*slash+.83*drinking,
      -.15+.36*slash,.21*offset-.65*windup+(staff?.03:1.07)*slash)
    off.position.set((-.56+.45*guard)*offset,-.446+.32*guard,-.681)
    off.rotation.set(-.2,-.74+.6*guard,.15)
  }
  return {
    deploy,props:assets.props,
    show(visible){
      clearPack()
      group.visible=visible
      mixer.stopAllAction()
      active=null
      guard=0
    },
    update,
    draw(renderer,aspect){
      view.aspect=aspect
      view.updateProjectionMatrix()
      renderer.autoClear=false
      renderer.clearDepth()
      renderer.render(layer,view)
      renderer.autoClear=true
    },
    dispose(){
      clearPack()
      assets.dispose()
      scene.remove(group)
      mixer.stopAllAction()
      mixer.uncacheRoot(knight)
      dispose()
    },
  }
}
