import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createPortal } from './portal'
import { buildHall } from './hall'

function release(root) {
  const resources = new Set()
  root.traverse(object => {
    if (object.isInstancedMesh) resources.add(object)
    if (object.geometry) resources.add(object.geometry)
    if (object.material) {
      resources.add(object.material)
      if (object.material.map) resources.add(object.material.map)
    }
  })
  resources.forEach(resource => resource.dispose())
}

export function createArchive() {
  const scene = new T.Scene()
  scene.background = new T.Color(0x071629)
  scene.fog = new T.FogExp2(0x102945, .042)
  const portal = createPortal()
  scene.add(portal, new T.HemisphereLight(0xbadfff, 0x273954, 1.6))
  const moon = new T.DirectionalLight(0xaadfff, 1.7)
  moon.position.set(4, 8, 2)
  const glow = new T.PointLight(0x17dfff, 100, 14)
  glow.position.set(0, 3.2, 2)
  scene.add(moon, glow)
  buildHall(scene)

  const player = new T.Group()
  const gem = new T.Mesh(new T.OctahedronGeometry(.34), new T.MeshStandardMaterial({
    color: 0xffbf49, emissive: 0x995014, flatShading: true,
  }))
  gem.scale.y = 1.7
  const halo = new T.Mesh(new T.TorusGeometry(.46,.018,6,40), new T.MeshBasicMaterial({color:0xffdc89}))
  halo.rotation.x = Math.PI/2
  halo.position.y = -.77
  player.add(gem, halo, new T.PointLight(0xffbd55, 5, 3))
  player.visible = false
  scene.add(player)

  const dust = new T.BufferGeometry()
  const points = Array.from({length: 560}, () => [
    Math.random()*20-10, Math.random()*12-2, Math.random()*16-5,
  ]).flat()
  dust.setAttribute('position', new T.Float32BufferAttribute(points,3))
  const motes = new T.Points(dust, new T.PointsMaterial({
    color:0x8ceeff, size:.031, transparent:true, opacity:.84, blending:T.AdditiveBlending, depthWrite:false,
  }))
  scene.add(motes)

  let disposed = false
  const ready = new GLTFLoader().loadAsync('/gateway.glb').then(({scene: gateway}) => {
    if (disposed) return release(gateway)
    gateway.traverse(part => {
      if (!part.isMesh) return
      if (['Azure','Runes'].includes(part.name)) {
        part.material.emissive.set(0x82faff)
        part.material.fog = false
      }
      if (part.name === 'Bronze') {
        part.material.color.set(0xc18039)
        part.material.emissive.set(0x63370e)
        part.material.metalness = .35
        part.material.roughness = .42
      }
    })
    scene.add(gateway)
  })
  return {
    scene, player, ready,
    animate(time) {
      portal.material.uniforms.time.value = time
      glow.intensity = 40 + 5*Math.sin(time)
      motes.position.y = Math.sin(time*.25)
      motes.rotation.y = time*.025
      gem.rotation.y = time
      gem.position.y = .08*Math.sin(time*2)
    },
    dispose() {
      disposed = true
      release(scene)
    },
  }
}
