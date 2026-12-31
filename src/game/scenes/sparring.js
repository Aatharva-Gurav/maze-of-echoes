import {spirits} from '../systems/private.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { campaignAssets } from '../world/campaignAssets'
import { glowTexture } from './atmosphere.js'
import { weapons } from '../systems/combat'

export async function loadSparring(scene){
  const loader=new GLTFLoader()
  const owned=new Set(), textures=new Map()
  const dispose=()=>owned.forEach(r=>r.dispose())
  async function obtain(id){
    const asset=await loader.loadAsync(id==='veil'?'/veil.glb':'/combat/'+id+'.glb')
    asset.scene.traverse(o=>{
      if(!o.isMesh)return
      o.frustumCulled=!o.isSkinnedMesh
      owned.add(o.geometry)
      owned.add(o.material)
      if(o.skeleton)owned.add(o.skeleton)
      for(const key of ['map','normalMap','aoMap','roughnessMap','metalnessMap']){
        const value=o.material[key]
        if(!value)continue
        const shared=o.material.name==='Stone'?'stone:'+key:key
        if(!textures.has(shared))textures.set(shared,value)
        o.material[key]=textures.get(shared)
        owned.add(value)
      }
    })
    return asset
  }
  const results=await Promise.allSettled(['wayfarers','veil','tide','ash','frost','sentinel','gauntlet','shield','tonic',...weapons.map(w=>w.id)].map(obtain))
  const bad=results.find(r=>r.status==='rejected')
  if(bad){dispose();throw bad.reason}
  const [heroes,veil,tide,ash,frost,actor,glove,shield,tonic,...arms]=results.map(r=>r.value)
  const assets=await campaignAssets()
  const knight=actor.scene
  const sword=arms[0].scene.clone()
  sword.rotation.set(1.37,0,.09)
  knight.getObjectByName('HandR').add(sword)
  // The GLB contains a lineup in bind pose. Reuse only the named joints
  // and motion tracks, attaching rigid armour at each rest-space pivot.
  function wayfarer(id){
    const body=new T.Group()
    const hips=knight.getObjectByName('Hips').clone()
    hips.traverse(j=>{if(j.isBone)for(const child of [...j.children])if(!child.isBone)child.removeFromParent()})
    body.add(hips)
    for(const part of heroes.scene.children){
      if(!part.name.startsWith('Hero'+id+'_'))continue
      const joint=body.getObjectByName(part.name.split('_')[1])
      const piece=part.clone()
      piece.position.set(0,0,0)
      joint.attach(piece)
    }
    return body
  }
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
  // Armour cuffs identify the local adventurer in first person.
  const cuffs=Array.from({length:4},(_,id)=>{
    const cuff=heroes.scene.getObjectByName('Hero'+id+'_ForearmR').clone()
    cuff.position.set(.65,-.94,-.07)
    const socket=new T.Group()
    socket.add(cuff)
    socket.quaternion.setFromUnitVectors(new T.Vector3(.2,.25,-.06).normalize(),new T.Vector3(.36,-.74,.62).normalize())
    hand.add(socket)
    const band=new T.Mesh(new T.CylinderGeometry(.086,.085,.048,14),
      heroes.scene.getObjectByName('Hero'+id+'_Chest').children.find(o=>o.material?.name==='Mantle'+id)?.material??glove.scene.children[0].material)
    owned.add(band.geometry)
    band.position.set(.077,.094,-.023)
    band.rotation.z=-.67
    socket.add(band)
    return socket
  })
  layer.add(hand,off,light,edge,new T.HemisphereLight(0xc7e5ff,0x978274,1.74))
  tonic.scene.position.y=-.072
  const flare=new T.PointLight(0x54fcff,0,3)
  flare.position.set(0,1.12,.57)
  knight.add(flare)
  let active,guard=0
  const pack=[]
  const shade=new T.Mesh(new T.PlaneGeometry(4,4).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:glowTexture(),color:0x05030a,transparent:true,opacity:.95,depthWrite:false}))
  owned.add(shade.material.map)
  owned.add(shade.material)
  owned.add(shade.geometry)
  let field,signature,phantom,ghostId
  const dropped=new Map()
  const coin=new T.Mesh(new T.OctahedronGeometry(.19),new T.MeshBasicMaterial({color:0xffb52b}))
  owned.add(coin.geometry);owned.add(coin.material)
  function clearPack(){
    for(const d of dropped.values())d.removeFromParent()
    dropped.clear()
    phantom?.removeFromParent()
    phantom=ghostId=signature=undefined
    for(const unit of pack){
      if(unit.tag){unit.tag.material.map.dispose();unit.tag.material.dispose()}
      unit.model.removeFromParent()
      unit.shadow.removeFromParent()
      if(unit.ray){
        unit.ray.removeFromParent()
        unit.ray.geometry.dispose()
        unit.ray.material.dispose()
      }
      unit.mixer.stopAllAction()
      unit.model.traverse(o=>o.skeleton?.dispose())
    }
    pack.length=0
  }
  function deploy(destination,enemies){
    clearPack()
    field=destination
    for(const enemy of enemies){
      const asset=enemy.boss?assets.boss:({tide,ash,frost}[enemy.species]??actor)
      const model=enemy.playerId?wayfarer(enemy.hero):clone(asset.scene)
      if(enemy.boss){
        const blade=arms[1].scene.clone()
        blade.scale.setScalar(1.86)
        blade.rotation.copy(sword.rotation)
        model.getObjectByName('HandR').add(blade)
      }else if(enemy.warden)model.scale.setScalar(1.21)
      let tag
      if(enemy.playerId){
        const canvas=document.createElement('canvas')
        canvas.width=384;canvas.height=56
        const ctx=canvas.getContext('2d')
        ctx.font='bold 30px Georgia'
        ctx.textAlign='center'
        ctx.fillStyle='#06111acc';ctx.fillRect(0,0,384,56)
        ctx.fillStyle='#fff1bd';ctx.fillText(enemy.name,192,39,370)
        tag=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),depthWrite:false}))
        tag.position.y=2.38
        tag.scale.set(1.9,.28,1)
        model.add(tag)
        const right=model.getObjectByName('HandR')
        const buckler=shield.scene.clone()
        buckler.position.z=.08
        model.getObjectByName('HandL').add(buckler)
        const weapon=arms[enemy.slot].scene.clone()
        weapon.visible=true
        weapon.rotation.copy(sword.rotation)
        right.add(weapon)
      }
      let ray
      if(enemy.species==='ash'){
        const shape=new T.CylinderGeometry(.052,.052,1,8).rotateX(Math.PI/2)
        const glow=new T.MeshBasicMaterial({color:0xff7620,transparent:true})
        ray=new T.Mesh(shape,glow)
        ray.visible=false
        destination.add(ray)
      }
      const animator=new T.AnimationMixer(model)
      const clips=Object.fromEntries(asset.animations.map(c=>[c.name,animator.clipAction(c)]))
      const shadow=shade.clone()
      destination.add(model,shadow)
      pack.push({enemy,tag,shadow,ray,time:0,scale:model.scale.x,parts:model.children[0].children,model,clips,mixer:animator,dead:enemy.hp===0})
    }
  }
  function network(state,dt){
    const units=[...state.enemies,...state.party]
    const key=units.map(e=>e.playerId?e.playerId+e.slot+!!e.hp:e.uid??e.name).join('|')
    if(signature!==key){
      deploy(field,units.map(e=>({...e})))
      signature=key
    }
    units.forEach((e,i)=>{
      const u=pack[i].enemy
      const dist=Math.hypot(u.x-e.x,u.z-e.z)
      const t=dist>2?1:1-Math.exp(-20*dt)
      Object.assign(u,e,{x:u.x+(e.x-u.x)*t,z:u.z+(e.z-u.z)*t,moving:e.playerId?dist>.028:e.moving})
    })
    specter(state.ghost,state.index,dt)
    drops(state)
  }
  const drift={value:0}
  function specter(g,index,dt){
    drift.value+=dt
    if(g?.uid!==ghostId){
      phantom?.removeFromParent()
      ghostId=g?.uid
      if(g){
        phantom=new T.Group()
        for(const part of veil.scene.children)if(part.name.startsWith(spirits[index]+'_')){
          const mesh=part.clone()
          mesh.position.set(0,0,0)
          mesh.material.transparent=true
          mesh.material.opacity=part.name.includes('Glow')?1:.66
          mesh.material.side=T.DoubleSide
          // Curl the trailing cloth while the mask and light stay rigid.
          if(part.name.endsWith('Silk')){
            mesh.material.onBeforeCompile=shader=>{
              shader.uniforms.drift=drift
              shader.vertexShader='uniform float drift;\n'+shader.vertexShader.replace('#include <begin_vertex>',
                `#include <begin_vertex>
                float hem=1.-smoothstep(.0,1.45,position.y);
                transformed.x+=hem*.14*sin(drift*3.+position.y*5.);
                transformed.z+=hem*.12*cos(drift*4.+position.x*6.);`)
            }
          }
          phantom.add(mesh)
        }
        field.add(phantom)
      }
    }
    if(g){
      const blend=phantom.userData.ready?1-Math.exp(-19*dt):1
      phantom.userData.ready=true
      phantom.position.lerp(new T.Vector3(g.x,.15+.15*Math.sin(g.life*3),g.z),blend)
      const lunge=g.attack?Math.exp(-38*(g.attack-.54)**2):0
      phantom.rotation.set(lunge*.47-g.stagger*.78,g.yaw,.08*Math.sin(g.life*4))
      phantom.rotation.x+=.07*Math.sin(g.life*6)
      phantom.scale.setScalar(Math.max(0,Math.min(1,g.life))*(g.role===2?1.26:g.role===1?1.13:.91))
    }
  }
  function drops(state){
    for(const [id,obj] of dropped)if(!state.drops.some(d=>d.id===id)){obj.removeFromParent();dropped.delete(id)}
    for(const d of state.drops)if(!dropped.has(d.id)){
      const obj=coin.clone()
      obj.position.set(d.x,.42,d.z)
      dropped.set(d.id,obj)
      field.add(obj)
    }
  }
  function animateUnit(unit,dt,player){
    const {enemy:e,model,clips,mixer}=unit
    model.position.set(e.x,0,e.z)
    model.rotation.set(0,e.playerId?e.yaw+Math.PI:e.yaw,0)
    if(unit.tag){
      unit.guard=T.MathUtils.damp(unit.guard??0,Number(!!e.guard),16,dt)
      unit.tag.material.color.set(e.shield?0x61ffff:0xffffff)
      const roll=e.dodge?Math.sin(Math.PI*Math.min(1,e.dodge/.32)):0
      model.rotation.z=.43*roll-.16*unit.guard
      model.position.y=-.13*roll
    }
    model.visible=!unit.dead&&Math.hypot(e.x-player.x,e.z-player.z)<32
    unit.shadow.visible=model.visible
    unit.shadow.position.set(e.x,.021,e.z)
    unit.shadow.scale.setScalar(e.boss?1.75:unit.scale)
    if(unit.ray)unit.ray.visible=false
    if(!model.visible)return
    if(e.species){
      unit.time+=dt
      const t=unit.time
      const strike=e.attack?Math.exp(-85*(e.attack-e.impactAt)**2):0
      if(!e.hp){
        unit.scale=Math.max(0,unit.scale-dt*2)
        unit.dead=!unit.scale
      }
      model.scale.setScalar(unit.scale)
      model.rotation.x=e.stagger*.48+strike*.28
      model.rotation.z=e.hp?Math.sin(t*5)*.026:1.55*(1-unit.scale)
      model.translateZ(.36*strike)
      if(e.species==='tide')model.position.y=.02+.036*Math.sin(14*t)**2
      if(e.species!=='tide')model.position.y=.13*Math.sin(t*3.8)-(e.species==='ash'?0:.37*strike)
      for(const part of unit.parts){
        const side=part.name.endsWith('0')?-1:1
        if(part.name.startsWith('Leg'))part.rotation.x=Math.sin(t*14+Number(part.name.at(-1))*2.6)*(e.moving?.38:.025)
        if(part.name.startsWith('Claw'))part.rotation.x=-.13*Math.sin(t*4)-strike*.76
        if(part.name.startsWith('Wing'))part.rotation.z=side*(.36*Math.sin(t*7)-strike*.68)
        if(part.name==='Ring')part.rotation.z=t*1.4-e.attack*4
      }
      if(unit.ray&&e.attack>e.impactAt-.13){
        const ray=unit.ray
        ray.visible=true
        ray.scale.set(1+strike*3,1+strike*3,e.beamLength)
        ray.rotation.y=e.yaw
        ray.position.copy(model.position)
        ray.position.y+=1.54*unit.scale
        ray.translateZ(e.beamLength/2)
        ray.material.opacity=.19+.8*strike
      }
      return
    }
    const attack=e.boss?(e.slam?'GroundSlam':'HeavySlash'):'Strike'
    const name=!e.hp?'Defeat':e.attack?attack:e.stagger?'Stagger':e.moving?(e.playerId&&!e.sprint?'Walk':'Run'):'Idle'
    if(unit.active!==name){
      const clip=clips[name].reset()
      if(!['Run','Idle'].includes(name)){clip.setLoop(T.LoopOnce,1);clip.clampWhenFinished=true}
      clips[unit.active]?.fadeOut(.1)
      clip.fadeIn(.1).play()
      unit.active=name
    }
    if(e.playerId&&e.attack&&e.hp){
      const w=weapons[e.slot],elapsed=w.duration-e.attack
      clips.Strike.time=1.15*(elapsed<w.hit?.53*elapsed/w.hit:.53+.47*(elapsed-w.hit)/(w.duration-w.hit))
      clips.Strike.timeScale=0
    }
    mixer.update(dt)
    if(e.playerId){
      model.getObjectByName('ArmL').rotation.x-=unit.guard*.84
      model.getObjectByName('ForearmL').rotation.x-=unit.guard*.68
    }
    if(!e.hp&&!clips.Defeat.isRunning())unit.dead=true
  }
  function update(s,dt,player){
    cuffs.forEach((c,i)=>c.visible=i===(s.hero??0))
    for(const unit of pack)animateUnit(unit,dt,player)
    const e=s.enemy
    if(group.visible){
      knight.position.set(e.x,0,e.z)
      knight.rotation.y=e.yaw
    }
    const next=!e.hp?'Defeat':e.attack?'Strike':e.stagger?'Stagger':'Idle'
    if(group.visible&&active!==next){
      const clip=actions[next].reset()
      if(next!=='Idle'){clip.setLoop(T.LoopOnce,1);clip.clampWhenFinished=true}
      if(active)actions[active].fadeOut(.095)
      clip.fadeIn(.09).play()
      active=next
    }
    if(group.visible)mixer.update(dt)
    flare.intensity=s.impact*58
    const w=weapons[s.slot],elapsed=w.duration-s.attack
    const t=!s.attack?0:elapsed<w.hit?.5*elapsed/w.hit:.5+.5*(elapsed-w.hit)/(w.duration-w.hit)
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
    deploy,network,specter,props:assets.props,
    show(visible){
      clearPack()
      group.visible=visible
      mixer.stopAllAction()
      active=null
      guard=0
    },
    update,
    draw(renderer,aspect,lower,dt){
      view.position.y=T.MathUtils.damp(view.position.y,lower?.9:0,16,dt)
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
