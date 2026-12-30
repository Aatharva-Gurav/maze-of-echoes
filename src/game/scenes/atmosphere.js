import * as T from 'three'
import { fires, crystals, gates } from '../physics/level'

export function glowTexture() {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [stop,alpha] of [[0,1],[.12,.63],[.35,.24],[.66,.06],[1,0]])
    gradient.addColorStop(stop,'rgba(255,255,255,'+alpha+')')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(canvas)
}

export function atmosphere(scene,stone) {
  const map=glowTexture()
  function glow(x,y,z,size,color,opacity) {
    const sprite=new T.Sprite(new T.SpriteMaterial({
      map,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,
    }))
    sprite.position.set(x,y,z)
    sprite.scale.setScalar(size)
    scene.add(sprite)
    return sprite
  }
  const flames=[]
  for(const [x,z] of fires) {
    glow(x,1.45,z,3.4,0xff6218,.59)
    for(let i=-2;i<=2;i++) {
      const flame=glow(x+i*.12,1.32,z,.38,0xff6009,1)
      flame.material.color.multiplyScalar(2.6)
      flames.push(flame)
    }
  }
  for(const [x,z] of crystals) glow(x,.65,z+.18,2,0x17ceff,.6)
  for(const [x,z] of gates) {
    glow(x,3.6,z+.7,11,0x066aff,.26)
    const rune=new T.Mesh(new T.OctahedronGeometry(.48),new T.MeshStandardMaterial({
      color:0x42cfff,emissive:0x2188da,emissiveIntensity:1.25,flatShading:true,
    }))
    rune.scale.y=2
    rune.position.set(x,3.55,z+.56)
    scene.add(rune)
    const wire=new T.LineSegments(new T.EdgesGeometry(rune.geometry),new T.LineBasicMaterial({color:0xdaffff}))
    rune.add(wire)
    glow(x,3.55,z+1,3.3,0x4fdfff,.55)
  }
  const moon=new T.Mesh(new T.SphereGeometry(2.7,40,24),new T.MeshBasicMaterial({map:stone,fog:false}))
  moon.material.color.setRGB(1.75,2.48,3.8)
  moon.position.set(-1,29,-39)
  scene.add(moon)
  glow(-1,27.5,-36,22,0x739fff,.6)
  const stars=new T.BufferGeometry()
  const coords=[]
  for(let i=0;i<2400;i++) coords.push(Math.random()*110-55,12+Math.random()*23,Math.random()*110-55)
  stars.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  scene.add(new T.Points(stars,new T.PointsMaterial({size:.06,color:0xaccaff,fog:false})))
  const dust=new T.BufferGeometry()
  const positions=[]
  for(let i=0;i<900;i++) positions.push(Math.random()*36-8,Math.random()*10,Math.random()*40-24)
  dust.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const motes=new T.Points(dust,new T.PointsMaterial({
    map,size:.105,color:0x88deff,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  }))
  scene.add(motes)
  return {
    dust,
    animate(t) {
      motes.position.set(.4*Math.cos(t*.3),.62*Math.sin(t*.37),.5*Math.sin(t*.2))
      flames.forEach((flame,i)=>{
        flame.scale.y=1.1+.39*Math.sin(t*9+i*8)+.17*Math.sin(t*16+i)
        flame.material.rotation=.16*Math.sin(t*4+i)
      })
    },
  }
}
