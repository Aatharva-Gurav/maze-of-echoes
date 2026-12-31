import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { walls, floors, pillars, fires, crystals, gates, arches } from '../physics/level'

// The Blender meshes don't need authored UVs. Project the dominant face at stone scale.
export function projectStone(geometry) {
  const {position:p,normal:n}=geometry.attributes
  const uv=new T.BufferAttribute(new Float32Array(p.count*2),2)
  for(let i=0;i<p.count;i++) {
    const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i))
    uv.setXY(i,(x>y && x>z?p.getZ(i):p.getX(i))*.62,(y>x && y>z?p.getZ(i):p.getY(i))*.62)
  }
  geometry.setAttribute('uv',uv)
}

export function buildHall(scene,kit,materials) {
  let seed=137
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const batches=[]
  function batch(geometry,material,shadow=true) {
    const items=[]
    batches.push(()=>{
      const mesh=new T.InstancedMesh(geometry,material,items.length)
      mesh.castShadow=shadow
      mesh.receiveShadow=true
      items.forEach(({matrix,tint},index)=>{
        mesh.setMatrixAt(index,matrix)
        mesh.setColorAt(index,new T.Color().setScalar(tint))
      })
      scene.add(mesh)
    })
    return (x,y,z,w=1,h=1,d=1,yaw=0,roll=0,tint=.64+.36*random())=>{
      const pose=new T.Object3D()
      pose.position.set(x,y,z)
      pose.scale.set(w,h,d)
      pose.rotation.set(0,yaw,roll,'YXZ')
      pose.updateMatrix()
      items.push({matrix:pose.matrix,tint})
    }
  }
  const model=name=>{
    const mesh=kit.getObjectByName(name)
    projectStone(mesh.geometry)
    mesh.material.dispose()
    return mesh.geometry
  }
  const column=batch(model('Colonnade'),materials.limestone)
  const watcher=batch(model('Watcher'),materials.limestone)
  const bowl=batch(model('Censer'),materials.bronze)
  const brick=batch(new RoundedBoxGeometry(1,1,1,1,.044),materials.stone)
  const paving=batch(new RoundedBoxGeometry(1,1,1,1,.042),materials.floor,false)
  const rim=batch(new RoundedBoxGeometry(1,1,1,1,.065),materials.limestone)
  const gold=batch(new T.BoxGeometry(),materials.bronze,false)
  const rock=batch(new T.DodecahedronGeometry(.6),materials.stone,false)
  const gem=batch(new T.OctahedronGeometry(.5),materials.crystal,false)
  const leaf=batch(new T.ConeGeometry(.055,1,4),materials.moss,false)

  // Sink the arcade and outer ruins into a continuous rock bed.
  brick(0,-2.5,0,160,4,160)
  for(let i=0;i<80;i++){
    const a=i*2.4,r=24+7*Math.sin(i*17)
    rock(r*Math.cos(a),-1,r*Math.sin(a),9,6+5*Math.sin(i),8,a)
  }
  for(const [x,z,X,Z] of floors) {
    for(let j=z;j<Z;j++) {
      const count=Math.round((X-x)/(1.25+.32*random()))
      for(let i=0;i<count;i++) {
        const width=(X-x)/count
        paving(x+(i+.5)*width,-.148-random()*.016,j+.5,width-.014,.3,.988,random()>.5?Math.PI:0)
      }
    }
    brick((x+X)/2,-.57,(z+Z)/2,X-x,.6,Z-z)
  }
  function scatter(x,z) {
    for(let i=0;i<9;i++) {
      const s=.07+random()**3*.47
      rock(x+random()-.5,.12*s,z+random()-.5,s,.6*s,.82*s,random()*6,random())
    }
    for(let i=0;i<20;i++) {
      const h=.08+random()*.47
      leaf(x+random()-.5,h*.32,z+random()-.5,.8,h,.7,random()*6,random()*1.25)
    }
  }
  for(const [x,z,X,Z] of walls) {
    const length=X-x+Z-z
    const horizontal=z===Z
    const yaw=horizontal?0:Math.PI/2
    const high=length>=16?10:8
    for(let row=0;row<high;row++) {
      let i=0
      while(i<length) {
        let width=1+random()*1.25
        if(length-i-width<.6) width=length-i
        const cx=x+(horizontal?i+width/2:0),cz=z+(horizontal?0:i+width/2)
        if(row<Math.max(7,high-2) || random()>.32)
          brick(cx,row*.68+.34,cz,width-.012,.672,.62+random()*.16,yaw,(random()-.5)*.021)
        if(!row && random()<.45) scatter(cx,cz)
        i+=width
      }
    }
    rim((x+X)/2,.22,(z+Z)/2,length,.44,.95,yaw)
    rim((x+X)/2,4.58,(z+Z)/2,length,.26,.94,yaw)
  }
  function arch(x,z,radius,height,yaw) {
    const pieces=23
    for(let i=0;i<pieces;i++) {
      const angle=(i+.5)*Math.PI/pieces
      const dx=radius*Math.cos(angle)
      const key=i===11
      rim(x+dx*Math.cos(yaw),height+radius*Math.sin(angle),z-dx*Math.sin(yaw),
        key?.96:.67,radius*.14,key?1.24:1,yaw,angle)
    }
  }
  for(const [x,z] of pillars) {
    column(x,0,z)
    rim(x,6.75,z,1.97,.34,1.97)
    if(random()<.65) scatter(x+.47,z+.38)
  }
  for(const x of [-5.8,5.8]) {
    for(const [z,r] of [[3,2],[8,3],[13,2]]) arch(x,z,r,6.87,Math.PI/2)
  }
  for(const [x,z] of gates) {
    arch(x,z+1,5.78,6.72,0)
    for(const side of [-1,1]) {
      watcher(x+side*3.52,.39,z+2.03,1.06,1.16,1.06,-side*.34,0,1.14)
      for(let i=0;i<4;i++) {
        const h=7+random()*10
        const cx=x+side*(4+i*2),cz=z-6-random()*5
        brick(cx,h/2-1,cz,2,h,2.7)
        for(let j=0;j<4;j++) {
          rim(cx,h-1-j*1.82,cz,2.28,.32,3)
          for(const sign of [-1,1]) brick(cx+sign*.7,h-j*1.82,cz+1.34,.35,1.8,.45)
        }
        column(cx,h-1,cz,.7,.4+.1*i,.7)
        rim(cx,h+1.7+.66*i,cz,1.48,.38,1.48)
      }
      scatter(x+side*4,z+3)
    }
  }
  for(const [x,z,yaw] of arches) {
    arch(x,z,2,3.53,yaw)
    for(const side of [-1,1]) {
      const cx=x+side*2*Math.cos(yaw),cz=z-side*2*Math.sin(yaw)
      column(cx,0,cz,.55,.55,.55)
    }
  }
  for(const [x,z] of fires) {
    bowl(x,0,z)
    scatter(x+Math.sign(x-1)*.56,z-.28)
  }
  for(const [x,z] of crystals) {
    scatter(x,z)
    for(let i=-2;i<=2;i++) {
      const h=1.4-Math.abs(i)*.34
      gem(x+i*.16,h*.39,z+random()*.28,.33,h,.36,random(),-i*.28)
    }
  }
  // Inlaid rings and a compass mark embedded flush with the entrance paving.
  for(const [x,z] of [[0,7],[20,-14]]) {
    for(const r of [1.65,1.8,2.3]) {
      const band=new T.Mesh(new T.RingGeometry(r,r+.035,96),materials.bronze)
      band.rotation.x=-Math.PI/2
      band.position.set(x,.005,z)
      scene.add(band)
    }
    for(let i=0;i<32;i++) {
      const a=i*Math.PI/16
      gold(x+2.06*Math.sin(a),.005,z+2.06*Math.cos(a),.045,.012,i%4?.16:.39,a)
    }
  }
  batches.forEach(build=>build())
}
