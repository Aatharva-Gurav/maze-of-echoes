export function bindMovement(player) {
  const held = new Set()
  const directions = {
    KeyW: [0,-1], ArrowUp: [0,-1], KeyS: [0,1], ArrowDown: [0,1],
    KeyA: [-1,0], ArrowLeft: [-1,0], KeyD: [1,0], ArrowRight: [1,0],
  }
  function press(event) {
    if (!Object.hasOwn(directions, event.code) || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    held.add(event.code)
  }
  const release = event => held.delete(event.code)
  const reset = () => held.clear()
  window.addEventListener('keydown', press)
  window.addEventListener('keyup', release)
  window.addEventListener('blur', reset)
  return {
    update(dt) {
      let x = 0, z = 0
      for (const key of held) {
        x += directions[key][0]
        z += directions[key][1]
      }
      const step = 4 * dt / Math.max(1, Math.hypot(x,z))
      player.position.x = Math.max(-4, Math.min(4, player.position.x + step*x))
      player.position.z = Math.max(3.4, Math.min(10, player.position.z + step*z))
    },
    dispose() {
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', reset)
    },
  }
}
