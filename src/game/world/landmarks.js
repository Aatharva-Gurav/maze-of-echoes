import * as T from 'three'
import { center, directions } from '../generation/grid.js'
import { randomStream } from '../generation/random.js'
import { createPortal } from '../scenes/portal.js'

export function landmarks(scene,layout,shapes,shared,parts,own,outdoor) {
  const {materials,kit,gateway}=shared
  const {random}=randomStream(layout.seed)
  const batches=[],visible=[]
  function batch(geometry,material) {
    const poses=[]
    batches.push(()=>{
      if(!poses.length) return
      const mesh=own(new T.InstancedMesh(geometry,material,poses.length))
      mesh.frustumCulled=false
      visible.push({mesh,poses})
      scene.add(mesh)
    })
    return (x,y,z,w,h,d,yaw=0,tilt=0)=>{
      const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,yaw,tilt,'YXZ'))
      poses.push(m.scale(new T.Vector3(w,h,d)).setPosition(x,y,z))
    }
  }
  const rock=batch(own(new T.DodecahedronGeometry(.49)),materials.stone)
  function crystal(color,emissive) {
    const shape=own(new T.OctahedronGeometry(.5))
    const tones=[]
    for(let face=0;face<8;face++) {
      const value=[.47,1,.68,.39,.73,.95,.52,.91][face]
      for(let i=0;i<3;i++) tones.push(value,value,value)
    }
    shape.setAttribute('color',new T.Float32BufferAttribute(tones,3))
    const surface=own(new T.MeshStandardMaterial({
      color,emissive,emissiveMap:materials.stone.map,emissiveIntensity:1.42,
      roughness:.23,vertexColors:true,flatShading:true,
    }))
    return batch(shape,surface)
  }
  const gem=crystal(0x50edff,0x0864b5)
  const column=batch(kit.getObjectByName('Colonnade').geometry,materials.limestone)
  const guard=batch(kit.getObjectByName('Watcher').geometry,materials.stone)
  const bowl=batch(kit.getObjectByName('Censer').geometry,materials.bronze)
  const plate=batch(own(new T.BoxGeometry()),materials.bronze)
  const shelf=batch(own(new T.BoxGeometry()),materials.stone)
  const fabric=batch(own(new T.BoxGeometry()),own(new T.MeshStandardMaterial({color:0x3b214e,roughness:.96})))
  const amethyst=crystal(0xaf8cff,0x6932be)
  const band=batch(own(new T.RingGeometry(.985,1,64)).rotateX(-Math.PI/2),materials.bronze)
  const fires=[],clusters=[]
  const arch=parts.get('Arch').map(mesh=>batch(mesh.geometry,mesh.material))
  const pillars=outdoor?.get('Pillar').map(m=>batch(m.geometry,m.material))
  for(const {kind,x,z,yaw,variant,side,roomType,dx,dz} of shapes.props) {
    if(pillars&&kind!=='Books'){
      for(const place of pillars)place(x,0,z,1,1,1,yaw)
      continue
    }
    if(kind==='Books') {
      const a=dx?Math.PI/2:0
      for(const sign of [-1,1])shelf(x+dx*2.41+sign*dz*1.64,1.55,z+dz*2.41+sign*dx*1.64,.13,3.1,.33,a)
      for(let row=0;row<6;row++) {
        shelf(x+dx*2.41,.39+row*.53,z+dz*2.41,3.4,.075,.31,a)
        for(let i=-7;i<=7;i++) {
          const h=.24+.21*random()
          const binding=random()<.4?plate:shelf
          binding(x+dx*2.42+dz*i*.216,.43+row*.53+h/2,z+dz*2.42+dx*i*.216,.19,h,.26,a)
        }
      }
    }
    if(kind==='Arcade') {
      column(x,0,z,.91,.88,.91)
      if(side===1) {
        for(const place of arch) place(x-2.81,0,z-3,1.17,.985,1,-Math.PI/2)
      }
      plate(x,.88,z-side*.59,.53,.115,.86)
      plate(x,.72,z-side*.56,.19,.36,.22)
      bowl(x,.9,z-side*.76,.48,.57,.48)
      fires.push([x,1.56,z-side*.76])
    }
    if(kind==='Watcher') guard(x,0,z,.97,1.18,.97,yaw)
    if(kind==='Colonnade') column(x,0,z,.94,.88,.94)
    if(kind==='Censer') {
      bowl(x,0,z,1.1,1.2,1.1)
      fires.push([x,1.52,z])
    }
    if(kind==='Cluster') {
      clusters.push([x,z])
      const spire=roomType==='Secret'?amethyst:gem
      band(x,.01,z,.86,1,.86)
      for(let j=0;j<12;j++) {
        const a=j*Math.PI/6
        rock(x+.62*Math.sin(a),.12,z+.62*Math.cos(a),.42,.44,.4,a,.45)
      }
      for(let i=-2;i<=2;i++) {
        const h=(3.5-Math.abs(i))*(.79+variant*.31)
        spire(x+i*.225,h*.44,z+random()*.15,.59,h,.65,random(),-i*.18)
      }
    }
    if(kind==='Debris') {
      column(x,0,z,.85,.24+variant*.31,.85,yaw,.07)
      for(let j=0;j<13;j++) {
        const s=.24+random()*.41
        rock(x+random()-.5,s*.36,z+random()-.5,s,.85*s,s,random(),random())
      }
    }
  }
  for(const room of layout.rooms) {
    const {x,z}=center(room.center,layout.size)
    if(!outdoor&&room.type==='Secret') {
      // Partially conceal the lone entrance with a hanging valance above eye level.
      const door=center(room.doors[0],layout.size)
      const dx=Math.abs(x-door.x)>9?Math.sign(x-door.x):0
      const dz=dx?0:Math.sign(z-door.z)
      for(let i=-5;i<=5;i++) {
        const height=1.15+.9*Math.abs(i/5)+.2*random()
        const px=door.x+dx*2.56+dz*i*.36, pz=door.z+dz*2.56+dx*i*.36
        fabric(px,4.36-height/2,pz,.36,height,.08,dx?Math.PI/2:0)
        plate(px,4.42-height,pz,.36,.045,.095,dx?Math.PI/2:0)
      }
    }
    if(outdoor)continue
    for(const r of [1.87,2.03,2.36]) band(x,.012,z,r,1,r)
    for(let i=0;i<24;i++) {
      const a=i*Math.PI/12
      plate(x+2.2*Math.sin(a),.013,z+2.2*Math.cos(a),.042,.012,i%3?.16:.31,a)
    }
  }
  // Sconces are recessed at head height to leave the route free.
  for(const {id,code,mask,variant} of layout.cells) {
    if(mask===15 || id===layout.exit || id===layout.spawn+layout.size) continue
    const {x,z}=center(id,layout.size)
    const walls=directions.filter((_,i)=>!(mask & 1<<i))
    const [dx,dz]=walls[Math.floor(variant*walls.length)]
    if(layout.rooms[code-2]?.type==='Archive') continue
    if(outdoor?variant>.38:code===1 && variant>.72) continue
    const px=x+dx*2.31,pz=z+dz*2.31
    plate(px+dx*.16,1.83,pz+dz*.16,dx?.35:.19,.6,dz?.35:.19)
    plate(px,1.59,pz,dx?.6:.47,.09,dz?.6:.47)
    if(outdoor)plate(px,.81,pz,.12,1.62,.12)
    bowl(px,1.62,pz,.43,.45,.43)
    fires.push([px,2.19,pz])
  }
  batches.forEach(build=>build())
  const portals=[]
  for(const [i,gate] of shapes.gates.entries()) {
    const group=gateway.clone()
    const portal=createPortal()
    own(portal.geometry)
    own(portal.material)
    portal.material.uniforms.destination.value=i
    group.add(portal)
    group.position.set(gate.x,0,gate.z)
    group.rotation.y=gate.yaw
    group.scale.set(.48,.48,.32)
    group.traverse(mesh=>{ mesh.castShadow=false })
    scene.add(group)
    portals.push(portal)
  }
  function updateProps(position,frustum,sphere) {
    for(const {mesh,poses} of visible) {
      mesh.count=0
      for(const pose of poses) {
        const point=sphere.center.setFromMatrixPosition(pose)
        if(point.distanceToSquared(position)>26**2 || !frustum.intersectsSphere(sphere)) continue
        mesh.setMatrixAt(mesh.count++,pose)
      }
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  return {fires,clusters,portals,updateProps}
}
