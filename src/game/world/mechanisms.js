import {water} from '../systems/instruments.js'
import {face} from '../systems/altar.js'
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
  function dashboard(root,s,i){
    const panel=group(root,0,0,face)
    const gold=own(new T.MeshBasicMaterial({color:0xffbb58}))
    const dark=own(new T.MeshBasicMaterial({color:0x162330}))
    const trim=own(new T.MeshBasicMaterial({color:0x638795}))
    const plane=own(new T.PlaneGeometry())
    const gem=own(new T.OctahedronGeometry())
    const animations=[]
    function label(parent,text,x,y,w,h){
      const canvas=document.createElement('canvas')
      canvas.width=384;canvas.height=96
      const ctx=canvas.getContext('2d')
      ctx.font='bold 68px Georgia'
      ctx.fillStyle='#fff2cb'
      ctx.textAlign='center'
      ctx.fillText(text,192,71,366)
      const map=own(new T.CanvasTexture(canvas))
      map.colorSpace=T.SRGBColorSpace
      mesh(parent,plane,own(new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})),x,y,.015,w,h,1)
    }
    box(panel,bronze,0,1.58,-.21,2.61,2.08,.27)
    box(panel,stone,0,1.58,-.105,2.49,1.98,.1)
    for(const sign of [-1,1]){
      box(panel,bronze,sign*1.19,.39,-.2,.16,.78,.28)
      for(const y of [.71,2.46])mesh(panel,gem,gold,sign*1.15,y,-.045,.044,.08,.04)
    }
    for(const sign of [-1,1]){
      box(panel,bronze,0,1.58+sign*.98,-.043,2.43,.028,.03)
      box(panel,bronze,sign*1.205,1.58,-.043,.026,1.97,.03)
      for(let j=0;j<5;j++)box(panel,bronze,sign*(.55+.112*j),.73,-.045,.077,.077,.029).rotation.z=Math.PI/4
    }
    if(!i){
      for(const y of [1.16,2.2]){
        box(panel,bronze,0,y,-.036,2.15,.027,.04)
        mesh(panel,tube,bronze,0,y,-.02,.165)
        mesh(panel,gem,gold,0,y,-.025,.048,.103,.035)
      }
    }
    if(i===1){
      for(const sign of [-1,1])box(panel,sign<0?flux:gold,sign*1.12,1.69-sign*.325,0,.19,.077,.04)
    }
    if(i===2||i===3){
      const n=i===2?2:3
      for(let j=0;j<n;j++){
        const x=(j-(n-1)/2)*.71
        label(panel,'ABC'[j]+(i===2?'  '+s.puzzle.goal[j]+' L':''),x,2.41,.6,.17)
        box(panel,bronze,x,1.91,0,.63,.04,.04)
        if(i===3)box(panel,bronze,x,2.1,0,.04,.39,.04)
        else{
          for(const sign of [-1,1])box(panel,trim,x+sign*.27,2.11,0,.025,.4,.04)
          for(let k=0;k<s.puzzle.goal[j];k++){
            const v=.39/s.puzzle.goal[j]
            const bar=box(panel,dark,x,1.93+v*(k+.5),0,.49,v-.014,.04)
            animations.push(()=>bar.material=k<s.state.board[j]?flux:dark)
          }
        }
      }
      if(i===3)for(let k=0;k<3;k++){
        const ring=box(panel,[flux,gold,trim][k],0,0,.05,.25+k*.16,.093,.085)
        animations.push(()=>{
          const board=s.state.board
          ring.position.x=(board[k]-1)*.71
          ring.position.y=1.99+.11*board.slice(k+1).filter(v=>v===board[k]).length
        })
      }
    }
    for(const {x,y,w,h,key} of run.buttons){
      const tile=group(panel,x,y,0)
      const rim=box(tile,trim,0,0,-.035,w-.023,h-.022,.061)
      box(tile,dark,0,0,-.014,w-.047,h-.044,.04)
      animations.push(()=>{
        const hover=ui.target?.key===key
        const lit=s.solved||(!i&&s.solution.slice(0,s.state.progress).includes(key))
        rim.material=hover?gold:lit?flux:trim
        tile.position.z=hover?.038:lit?-.017:0
      })
      if(key==='reset'||i===2||i===3)label(tile,key,0,0,.76,.203)
      else if(!i)draw(group(tile,0,0,.023),key,.033)
      else if(i===1){
        const elbow=group(tile,0,0,.022)
        const a=box(elbow,bronze,0,.16,0,.086,.36,.04)
        const b=box(elbow,bronze,.17,0,0,.36,.086,.04)
        animations.push(wet=>{
          elbow.rotation.z=-Math.PI/2*s.state.board[key]
          a.material=b.material=wet.has(key)?flux:gold
        })
      }else{
        const seed=mesh(tile,gem,bronze,0,0,.056,.116,.157,.081)
        animations.push(()=>seed.material=s.state.board[key]?flux:bronze)
      }
    }
    batch(panel)
    return ()=>{
      const wet=i===1?water(s.state.board):null
      animations.forEach(fn=>fn(wet))
    }
  }
  function build(root,t) {
    if(t.kind==='altar') {
      const altar=kit.altar.clone()
      root.add(altar)
      let crystal=altar.getObjectByName('Crystal')
      const biome=run.journey.index
      crystal.visible=false
      crystal=kit.instruments.getObjectByName('Instrument'+biome).clone()
      crystal.position.set(0,1.75,0)
      crystal.scale.setScalar(.65)
      const updatePanel=dashboard(root,t.seal,biome)
      altar.add(crystal)
      const plates=biome?[]:t.seal.options.map(name=>altar.getObjectByName('Plate_'+name))
      const sparks=group(root,0,1.45,0)
      for(let i=0;i<22;i++) {
        const a=i*2.4
        box(sparks,flux,.38*Math.cos(a),i*.055-.35,.38*Math.sin(a),.009,.027,.009)
      }
      batch(sparks)
      return time=>{
        crystal.rotation.y=.38*Math.sin(time*.85)
        updatePanel()
        crystal.position.y=3.04+.055*Math.sin(time*2)+(t.seal.solved?.21:0)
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
    if(t.seal!==seals.rune){
      const lantern=kit.witness.clone()
      lantern.position.y=1.72
      root.add(lantern)
      const amber=glow(0xffaa32,2.5,.7)
      amber.position.y=2.18
      root.add(amber)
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
