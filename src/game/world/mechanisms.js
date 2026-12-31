import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { glyphs } from '../systems/seals.js'

export function mechanisms(scene,run,kit,materials,own,glow) {
  const {stone,bronze,limestone}=materials
  const {seals,ui}=run
  const updates=[]
  const cube=own(new RoundedBoxGeometry(1,1,1,1,.035))
  const tube=own(new T.TorusGeometry(1,.032,6,56))
  const flux=own(new T.MeshBasicMaterial({color:0x73eaff}))
  function mesh(parent,shape,material,x,y,z,w=1,h=w,d=w) {
    const m=new T.Mesh(shape,material)
    m.position.set(x,y,z)
    m.scale.set(w,h,d)
    parent.add(m)
    return m
  }
  const box=(parent,...args)=>mesh(parent,cube,...args)
  function group(parent,x=0,y=0,z=0) {
    const g=new T.Group()
    g.position.set(x,y,z)
    parent.add(g)
    return g
  }
  function draw(parent,name,scale,mat=flux) {
    const points=glyphs[name]
    for(let i=1;i<points.length;i++) {
      const [a,b]=points[i-1],[c,d]=points[i]
      const line=box(parent,mat,(a+c-10)*scale/2,(10-b-d)*scale/2,0,
        scale*(Math.hypot(c-a,d-b)+.35),scale*.57,.012)
      line.rotation.z=Math.atan2(b-d,c-a)
    }
  }
  // Batch rigid details in their parent's coordinate system. Hinges and pivots stay independent.
  function batch(parent) {
    const groups=new Map()
    for(const m of parent.children) {
      if(!m.isMesh || m.geometry!==cube) continue
      if(!groups.has(m.material)) groups.set(m.material,[])
      groups.get(m.material).push(m)
    }
    for(const [material,meshes] of groups) {
      if(meshes.length<3) continue
      const instances=own(new T.InstancedMesh(cube,material,meshes.length))
      meshes.forEach((m,i)=>{
        m.updateMatrix()
        instances.setMatrixAt(i,m.matrix)
        parent.remove(m)
      })
      parent.add(instances)
    }
  }
  function lit({seal,name}) {
    return seal.solution.slice(0,seal.state.progress).includes(name)
  }
  const plates=seals.plates.map(p=>{
    const plate=group(scene,p.x,0,p.z)
    box(plate,bronze,0,.053,0,1.7,.1,1.7)
    box(plate,stone,0,.113,0,1.59,.094,1.59)
    const rune=group(plate,0,.166,0)
    rune.rotation.x=-Math.PI/2
    draw(rune,p.name,.106)
    const ring=mesh(rune,tube,flux,0,0,.015,.712)
    return {p,plate,ring}
  })
  for(const wall of seals.walls) box(scene,limestone,wall.x,2,wall.z,wall.w,4,wall.d)
  for(const {x,z} of seals.vaults) {
    box(scene,stone,x,4,z,3.96,.38,3.6)
    box(scene,bronze,x,3.78,z,3.92,.08,3.55)
    for(const s of [-1,1]) {
      box(scene,bronze,x+1.72*s,1.86,z+1.73,.17,3.72,.13)
      box(scene,stone,x+1.72*s,.21,z+1.73,.44,.42,.42)
    }
  }
  const doors=seals.gates.slice()
  if(run.online){
    const id=run.layout.exit
    doors.push({x:id%run.layout.size*6,z:Math.floor(id/run.layout.size)*6-.25,yaw:0,
      seal:{state:{get lift(){return run.online.state.open?1:0}}}})
  }
  for(const gate of doors) {
    const door=group(scene,gate.x,0,gate.z)
    door.rotation.y=gate.yaw
    if(gate.local) door.scale.set(.75,.82,1)
    box(door,stone,0,2.35,0,4.24,4.7,.32)
    for(let row=0;row<6;row++) {
      for(const side of [-1,1]) {
        box(door,row%2?limestone:stone,side*1.05,.39+row*.78,.168,2.09,.77,.1)
      }
    }
    const wheel=group(door,0,1.99,.26)
    for(const radius of [1.52,1.36,1.29,.8,.71,.48]) {
      mesh(wheel,tube,radius===.71?flux:bronze,0,0,0,radius)
    }
    for(let j=0;j<24;j++) {
      const angle=j*Math.PI/12
      const spoke=box(wheel,j%6===0?flux:bronze,1.045*Math.sin(angle),1.045*Math.cos(angle),0,
        j%3===0?.17:.063,j%3===0?.47:.24,.097)
      spoke.rotation.z=-angle
    }
    draw(group(wheel,0,0,.05),'Eye',.076)
    const light=glow(0x3cdfff,3,.36)
    light.position.set(0,2,.51)
    door.add(light)
    batch(door)
    batch(wheel)
    updates.push({door,gate,wheel})
  }
  const objects=seals.targets.map(t=>{
    const root=group(scene,t.x,0,t.z)
    const halo=glow(0x51ccff,2.85,.36)
    root.add(halo)
    halo.position.y=t.height
    const update=build(root,t)
    return {root,halo,t,update}
  })
  function build(root,t) {
    if(t.kind==='altar') {
      const altar=kit.altar.clone()
      root.add(altar)
      let crystal=altar.getObjectByName('Crystal')
      const biome=run.journey.index
      if(biome){
        crystal.visible=false
        crystal=group(altar,0,1.59,0)
        const light=own(new T.MeshStandardMaterial({
          color:0xffffff,emissive:[0,0x52ff95,0xff5305,0x72cfff,0xdfff47][biome],
          emissiveMap:stone.map,emissiveIntensity:2,roughness:.25,flatShading:true
        }))
        const gem=own(new T.OctahedronGeometry(1))
        if(biome===1){
          mesh(crystal,gem,light,0,0,0,.14,.17,.14)
          for(let i=0;i<3;i++)mesh(crystal,tube,bronze,0,0,0,.29+i*.05).rotation.y=i*1.04
        }else if(biome===2){
          mesh(crystal,own(new T.IcosahedronGeometry(.2,1)),light,0,0,0)
          for(let i=0;i<11;i++){
            const a=i*Math.PI*2/11
            mesh(crystal,gem,stone,.31*Math.sin(a),.31*Math.cos(a),0,.076,.14,.11).rotation.z=-a
          }
        }else if(biome===3){
          for(let i=-2;i<=2;i++)mesh(crystal,gem,light,i*.136,0,0,.08,.43-Math.abs(i)*.093,.08).rotation.z=-i*.29
        }else{
          mesh(crystal,gem,light,0,.04,0,.12,.24,.12)
          for(let i=0;i<10;i++){
            const petal=group(crystal)
            petal.rotation.y=i*.628
            mesh(petal,gem,i%2?bronze:light,.21,-.14,0,.073,.26,.095).rotation.z=-.78
          }
        }
      }
      const plates=t.seal.options.map(name=>altar.getObjectByName('Plate_'+name))
      const sparks=group(root,0,1.45,0)
      for(let i=0;i<22;i++) {
        const a=i*2.4
        box(sparks,flux,.38*Math.cos(a),i*.055-.35,.38*Math.sin(a),.009,.027,.009)
      }
      batch(sparks)
      return time=>{
        crystal.rotation.y=time*.45
        crystal.position.y=1.59+.055*Math.sin(time*2)+(t.seal.solved?.21:0)
        sparks.rotation.y=-.47*time
        plates.forEach((plate,i)=>{
          const n=t.seal.solution.indexOf(t.seal.options[i])
          plate.position.y=n>=0 && n<t.seal.state.progress?.99:1.05
        })
      }
    }
    if(t.kind==='chest') {
      box(root,stone,0,.29,0,1.48,.58,.88)
      box(root,bronze,0,.54,0,1.52,.075,.93)
      box(root,bronze,0,.08,0,1.5,.095,.92)
      box(root,flux,0,.592,0,1.2,.023,.68)
      const lid=group(root,0,.585,-.44)
      const dome=own(new T.CylinderGeometry(.44,.44,1.48,20,1,false,0,Math.PI))
      dome.rotateZ(Math.PI/2)
      mesh(lid,dome,stone,0,0,.44)
      box(lid,bronze,0,.006,.44,1.47,.035,.87)
      box(lid,stone,0,-.016,.44,1.35,.026,.77)
      const crest=group(lid,0,-.032,.44)
      crest.rotation.x=Math.PI/2
      draw(crest,'Crown',.042)
      batch(crest)
      for(const x of [-.63,0,.63]) {
        box(root,bronze,x,.29,.44,.095,.52,.052)
        const band=own(new T.TorusGeometry(.44,.032,6,20,Math.PI))
        mesh(lid,band,bronze,x,0,.44).rotation.y=Math.PI/2
      }
      draw(group(root,0,.32,.485),'Eye',.043)
      for(const sign of [-1,1]) {
        box(root,bronze,.41*sign,.32,.45,.15,.15,.044).rotation.z=Math.PI/4
        box(root,stone,.41*sign,.32,.477,.086,.086,.027).rotation.z=Math.PI/4
      }
      batch(root)
      const cover=group(root)
      box(cover,stone,0,.54,0,1.54,1.08,.94)
      t.marks.forEach((name,i)=>{
        const carving=group(cover,(i-1)*.47,.55,.481)
        draw(carving,name,.037,bronze)
        batch(carving)
      })
      const contents=root.children.filter(child=>child!==cover&&child!==root.children[0])
      const prize=glow(0xffba32,2.2,.85)
      prize.position.y=.91
      root.add(prize)
      return ()=>{
        cover.visible=!t.discovered
        for(const part of contents)part.visible=t.discovered
        lid.rotation.x=-1.32*t.lid
        prize.visible=t.opened
      }
    }
    if(t.kind==='lever') {
      box(root,stone,0,.13,0,.86,.26,.8)
      box(root,limestone,0,.72,0,.62,1.02,.48)
      draw(group(root,0,.75,.255),t.name,.044)
      const pivot=group(root,0,1.23,0)
      box(pivot,bronze,0,.31,0,.094,.69,.094)
      box(pivot,bronze,0,.66,0,.58,.125,.125)
      for(const side of [-1,1]) {
        const gear=group(pivot,side*.33,0,0)
        gear.rotation.y=Math.PI/2
        mesh(gear,tube,bronze,0,0,0,.21)
        for(let i=0;i<5;i++) box(gear,bronze,0,0,0,.089,.51,.1).rotation.z=i*Math.PI/5
      }
      pivot.rotation.x=-.61
      return ()=>{
        const end=lit(t)?.96:-.61
        pivot.rotation.x+=(end-pivot.rotation.x)*.22
      }
    }
    box(root,stone,0,.12,0,.98,.24,.7)
    box(root,bronze,0,.265,0,.85,.05,.54)
    box(root,limestone,0,.96,0,.8,1.38,.4)
    for(const side of [-1,1]) {
      box(root,bronze,side*.36,1,0,.055,1.42,.44)
      const face=group(root,0,1.18,.215*side)
      face.rotation.y=side===1?0:Math.PI
      draw(face,'Spire',.046)
      for(let i=0;i<5;i++) box(face,bronze,0,-.36-.063*i,0,.4+.12*Math.cos(i),.018,.026)
      batch(face)
    }
    box(root,bronze,0,1.68,0,.9,.082,.5)
  }
  return (time,position)=>{
    for(const {p,plate,ring} of plates) {
      ring.visible=lit(p)
      plate.position.y=ring.visible?-.084:0
    }
    for(const {door,wheel,gate} of updates) {
      door.visible=door.position.distanceToSquared(position)<26**2
      const t=gate.seal.state.lift
      wheel.rotation.z=t*Math.PI*1.5
      door.position.y=(gate.local?-3.98:4.85)*t*t*(3-2*t)
      if(gate.local && t===1) door.visible=false
    }
    for(const {root,halo,t,update} of objects) {
      root.visible=root.position.distanceToSquared(position)<25**2
      if(!root.visible) continue
      halo.material.opacity=t.kind==='chest'?0:ui.target===t?.88:.28
      update?.(time)
    }
  }
}
