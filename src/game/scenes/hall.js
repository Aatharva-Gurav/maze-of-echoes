import * as T from 'three'

function stoneTexture() {
  const size = 256
  const pixels = new Uint8Array(size*size*4)
  for (let i=0; i<size*size; i++) {
    const x = i%size, y = Math.floor(i/size)
    const edge = Math.min(x,y,size-1-x,size-1-y)
    const shade = edge < 1 ? 45 : edge < 3 ? 210 : 135 + Math.random()*65
    pixels.set([shade,shade,shade,255],i*4)
  }
  const map = new T.DataTexture(pixels,size,size)
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

export function buildHall(scene) {
  // Each type of masonry shares a single draw call across the chamber.
  const blocks = [], trim = [], lights = []
  const box = (list,x,y,z,w,h,d) => list.push([x,y,z,w,h,d])
  for (let i=-8;i<=8;i++) {
    for (let j=-7;j<=9;j++) {
      box(blocks,i*1.6,-.16,j*1.6,1.59,.32,1.59)
    }
  }
  for (const side of [-1,1]) {
    for (let row=-2;row<=2;row++) {
      const x=side*5.6, z=row*5
      box(blocks,x,6,z,1.25,12,1.25)
      for (const y of [.25,.62,1,6,6.4,7,10]) {
        const size = y===.25 || y===7 ? 2.1 : 1.65
        box(blocks,x,y,z,size,.32,size)
        box(trim,x,y+.18,z,size,.05,size)
      }
      for (const dx of [-.5,.5]) {
        box(blocks,x+dx,3.5,z+.65,.19,4.8,.21)
      }
      box(lights,x,3.6,z+.64,.05,3,.05)
      box(blocks,x*1.6,7,z,3,14,4.98)
      if (row<=0) {
        for (let step=0;step<5;step++) {
          box(blocks,x-side*(step+.5)*.94,7.6+step*.52,z,.96,1.4,1.2)
        }
      }
    }
    for (let i=0;i<16;i++) {
      box(trim,side*2.6,.006,i+3,.045,.01,.99)
    }
    for (const z of [3,7,11]) {
      const x=side*4.65
      box(blocks,x,.6,z,.7,1.2,.7)
      box(trim,x,1.25,z,.86,.15,.86)
      for (let j=-1;j<=1;j++) box(lights,x+j*.19,1.5,z,.115,j===0?.63:.36,.115)
      if (z===3) {
        const light = new T.PointLight(0xff912d, 16, 5)
        light.position.set(x,1.9,z)
        scene.add(light)
      }
    }
  }
  function batch(list, material) {
    const mesh = new T.InstancedMesh(new T.BoxGeometry(),material,list.length)
    list.forEach(([x,y,z,w,h,d],i) => {
      mesh.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
      mesh.setColorAt(i,new T.Color().setScalar(.65+Math.random()*.35))
    })
    scene.add(mesh)
  }
  batch(blocks,new T.MeshStandardMaterial({map:stoneTexture(), color:0x546580, roughness:.36}))
  batch(trim,new T.MeshStandardMaterial({color:0xd39850,metalness:.35}))
  batch(lights,new T.MeshBasicMaterial({color:0xffca73}))
}
