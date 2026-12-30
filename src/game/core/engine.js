import { WebGLRenderer, PerspectiveCamera } from 'three'
import { createArchive } from '../scenes/archive'
import { bindMovement } from '../controls/movement'

export function createEngine(canvas) {
  const renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  const camera = new PerspectiveCamera(47, 1, 0.1, 70)
  const archive = createArchive()
  let controls, disposed = false, motion = true, quality = 'Balanced'
  let lastTime = 0, elapsed = 0

  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (!width || !height) return
    const scale = { Low: 0.7, Balanced: 1, High: 1.5 }[quality]
    renderer.setPixelRatio(Math.min(devicePixelRatio, scale))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.clearViewOffset()
    if (controls) {
      camera.position.set(0, 7, 18 + Math.max(0, 11 / camera.aspect - 10))
      camera.lookAt(0, 1.4, 6)
    } else {
      camera.position.set(0, 3, Math.max(14, 19 / camera.aspect))
      camera.lookAt(0, 3.1, 0)
      // Shift the projection so the portal stays circular to the right of the menu.
      const offset = width <= 640 ? 0 : width <= 900 ? .24 : .2
      camera.setViewOffset(width, height, -width * offset, 0, width, height)
    }
    camera.updateProjectionMatrix()
    if (!motion && !controls) renderer.render(archive.scene, camera)
  }

  function frame(now) {
    if (!motion && !controls) return
    const dt = Math.min(.05, (now - lastTime) / 1000)
    lastTime = now
    controls?.update(dt)
    if (motion) elapsed += dt
    archive.animate(elapsed)
    renderer.render(archive.scene, camera)
  }

  function dispose() {
    disposed = true
    renderer.setAnimationLoop(null)
    window.removeEventListener('resize', resize)
    controls?.dispose()
    archive.dispose()
    renderer.dispose()
  }

  return {
    ready: archive.ready.then(() => {
      if (disposed) return
      window.addEventListener('resize', resize)
      resize()
      renderer.setAnimationLoop(frame)
    }).catch(error => {
      if (!disposed) dispose()
      throw error
    }),
    configure(settings) {
      quality = settings.quality
      motion = settings.motion
      archive.player.visible = settings.playing
      if (settings.playing && !controls) {
        archive.player.position.set(0, .8, 8)
        controls = bindMovement(archive.player)
      } else if (!settings.playing) {
        controls?.dispose()
        controls = undefined
      }
      resize()
    },
    dispose,
  }
}
