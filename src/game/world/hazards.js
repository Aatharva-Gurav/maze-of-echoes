import * as T from 'three'

export function buildTraps(scene,hazards,materials,own,glow) {
  const cube=own(new T.BoxGeometry())
  const cone=own(new T.ConeGeometry(.092,1.16,9))
  const hole=own(new T.CylinderGeometry(.125,.125,.03,12))
  const iron=own(new T.MeshStandardMaterial({color:0x1c1919,roughness:.55}))
  const steel=own(new T.MeshStandardMaterial({color:0xc9c5bc,metalness:.45,roughness:.47}))
  const green=own(new T.MeshBasicMaterial({color:0x7fffc5}))
  function row(parent,shape,mat,positions,rotation=0) {
    const mesh=own(new T.InstancedMesh(shape,mat,positions.length))
    positions.forEach(([x,y,z,w=1,h=1,d=1],i)=>{
      const transform=new T.Matrix4().makeRotationZ(rotation)
      mesh.setMatrixAt(i,transform.scale(new T.Vector3(w,h,d)).setPosition(x,y,z))
    })
    parent.add(mesh)
    return mesh
  }
  const models=hazards.traps.map(t=>{
    const root=new T.Group()
    root.position.set(t.x,0,t.z)
    if(t.east) root.rotation.y=Math.PI/2
    scene.add(root)
    const signal=own(new T.MeshBasicMaterial({color:0xcd7c39}))
    const mist=t.kind==='mist'
    const marks=[]
    for(const sign of [-1,1]) {
      const z=sign*(mist?2.22:1.16)
      for(let j=-3;j<=3;j++) marks.push([j*.39,.052,z,.24,.02,.041])
    }
    row(root,cube,mist?green:signal,marks)
    if(mist) {
      const clouds=Array.from({length:13},(_,i)=>{
        const cloud=glow(0x51efad,3.2,.38)
        root.add(cloud)
        cloud.position.set(1.26*Math.cos(i*2.4),.6,1.62*Math.sin(i*1.83))
        return cloud
      })
      return {root,update(time){
        clouds.forEach((cloud,i)=>{cloud.position.y=.53+.48*Math.sin(time+i)})
      }}
    }
    const light=glow(0xff6016,3.1,.2)
    root.add(light)
    light.position.y=.45
    const holes=[],weapons=[]
    if(t.kind==='spikes') {
      row(root,cube,materials.bronze,[[0,.017,0,2.8,.04,2.15]])
      row(root,cube,iron,[[0,.04,0,2.72,.022,2.03]])
      for(let i=-3;i<=3;i++) for(let j=-2;j<=2;j++) {
        holes.push([i*.39,.055,j*.42])
        weapons.push([i*.39,.58,j*.42])
      }
      row(root,hole,materials.bronze,holes)
      const spikes=row(root,cone,steel,weapons)
      return {root,signal,light,update(time,k){spikes.position.y=(k-1)*1.18}}
    }
    for(let i=-2;i<=2;i++) {
      const y=1.05+(i%2)*.28
      holes.push([-2.45,y,i*.46])
      weapons.push([0,y,i*.46,2.8,.024,.024])
    }
    row(root,cube,materials.bronze,[[-2.52,1.04,0,.12,1.2,2.4]])
    row(root,hole,signal,holes,Math.PI/2)
    const darts=row(root,cube,signal,weapons)
    return {root,signal,light,update(time,k){darts.visible=k===1}}
  })
  return (time,position)=>{
    models.forEach(({root,signal,light,update},i)=>{
      root.visible=root.position.distanceToSquared(position)<22**2
      if(!root.visible) return
      const t=hazards.traps[i]
      const progress=t.time/hazards.phases[t.stage]
      const k=t.stage==='active'?1:t.stage==='activation'?progress:t.stage==='retraction'?1-progress:0
      signal?.color.set(t.stage==='warning'?0xff902b:k?0xff401d:0x98603d)
      if(light) light.material.opacity=t.stage==='warning'?.57+.24*Math.sin(t.time*13):k*.55
      update(time,k)
    })
  }
}
