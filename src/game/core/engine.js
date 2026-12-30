import * as T from 'three'
import { createArchive } from '../scenes/archive'
import { bindMovement } from '../controls/movement'

const profiles = {
  Low: [.68,0,180],
  Medium: [1,1024,480],
  High: [1.5,2048,900],
}

export async function createEngine(canvas,events) {
  const renderer = new T.WebGLRenderer({canvas,powerPreference:'high-performance'})
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.12
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const camera=new T.PerspectiveCamera(58,1,.07,110)
  let archive
  try { archive=await createArchive() }
  catch(error) { renderer.dispose(); throw error }
  const controls=bindMovement(canvas,camera,events)
  let menu=true, paused=false, dirty=true, last=0, elapsed=0
  let quality, motion=true

  function resize() {
    const width=canvas.clientWidth, height=canvas.clientHeight
    if(!width || !height) return
    camera.aspect=width/height
    camera.clearViewOffset()
    camera.fov=menu?52:72
    if(menu) {
      camera.position.set(-1.6,1.55,14)
      camera.lookAt(0,3.5,0)
      camera.setViewOffset(width,height,width>640?-.205*width:0,0,width,height)
    }
    camera.updateProjectionMatrix()
    renderer.setSize(width,height,false)
    dirty=true
  }

  function configure(settings) {
    motion=settings.motion
    controls.setSensitivity(settings.sensitivity)
    if(quality!==settings.quality) {
      quality=settings.quality
      const [scale,size,count]=profiles[quality]
      renderer.setPixelRatio(Math.min(devicePixelRatio,scale))
      renderer.shadowMap.enabled=!!size
      renderer.shadowMap.needsUpdate=true
      archive.quality(size,count)
      resize()
    }
    dirty=true
  }
  function frame(now) {
    const dt=Math.min(.06,(now-last)/1000)
    last=now
    if(!dirty && (paused || (menu && !motion))) return
    dirty=false
    if(!menu && !paused) controls.update(dt)
    if(motion && !paused) elapsed+=dt
    archive.animate(elapsed,camera.position)
    events.sound.update(camera.position,now/1000)
    renderer.render(archive.scene,camera)
  }
  window.addEventListener('resize',resize)
  renderer.setAnimationLoop(frame)
  return {
    configure,
    play(reset) {
      menu=false
      paused=false
      controls.start(reset)
      resize()
    },
    stop(home) {
      controls.stop()
      menu=home
      paused=!home
      resize()
    },
    dispose() {
      renderer.setAnimationLoop(null)
      window.removeEventListener('resize',resize)
      controls.dispose()
      archive.dispose()
      renderer.dispose()
    },
  }
}
