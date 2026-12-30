import * as training from '../physics/level.js'

export function bindMovement(canvas, camera, events) {
  const held = new Set()
  let world=training
  const player = {...world.start}
  let active=false, sensitivity=1, stride=0, dragging=false
  const listeners = new AbortController()
  function listen(target,type,fn) {
    target.addEventListener(type,fn,{signal:listeners.signal})
  }
  function pause() {
    if (active) events.pause()
    stop()
  }
  function stop() {
    active=false
    dragging=false
    held.clear()
    if (document.pointerLockElement===canvas) document.exitPointerLock()
  }
  function capture() {
    if (!active || document.pointerLockElement===canvas) return
    const fallback=()=>{ if(active) events.fallback() }
    try {
      if (canvas.requestPointerLock) canvas.requestPointerLock()?.catch(fallback)
      else fallback()
    } catch { fallback() }
  }
  listen(document,'pointerlockchange',()=>{
    if (document.pointerLockElement===canvas) {
      if (!active) document.exitPointerLock()
      else events.locked()
    } else if (active) pause()
  })
  listen(canvas,'mousedown',()=>{ if(active) dragging=true })
  listen(window,'mouseup',()=>{ dragging=false })
  listen(document,'mousemove',event=>{
    if (!active || (!dragging && document.pointerLockElement!==canvas)) return
    const factor=.002*sensitivity
    player.yaw=(player.yaw-event.movementX*factor)%(2*Math.PI)
    player.pitch=Math.max(-1.45,Math.min(1.45,player.pitch-event.movementY*factor))
  })
  listen(window,'blur',pause)
  listen(window,'keydown',event=>{
    if (!active || event.ctrlKey || event.metaKey) return
    if (event.code==='Escape') return pause()
    if (event.code==='KeyM' && !event.repeat) events.map?.()
    if (event.code==='KeyE' && !event.repeat) return events.interact?.(player)
    held.add(event.code)
  })
  listen(window,'keyup',event=>held.delete(event.code))
  function pose() {
    camera.position.set(player.x,1.65,player.z)
    camera.rotation.set(player.pitch,player.yaw,0,'YXZ')
  }
  return {
    start(reset, level=training) {
      if(reset) {
        world=level
        Object.assign(player,world.start)
        stride=0
      }
      active=true
      pose()
      capture()
    },
    setSensitivity(value) { sensitivity=value },
    update(dt) {
      if(!active) return
      const forward=held.has('KeyW')-held.has('KeyS')
      const right=held.has('KeyD')-held.has('KeyA')
      const turn=held.has('ArrowLeft')-held.has('ArrowRight')
      player.yaw+=turn*dt*1.65
      const speed=held.has('ShiftLeft')||held.has('ShiftRight') ? 5.4 : 3.2
      const step=dt*speed*(world.speed?.()??1)/Math.max(1,Math.hypot(forward,right))
      const {x,z,yaw}=player
      world.move(player,step*(right*Math.cos(yaw)-forward*Math.sin(yaw)),
        -step*(forward*Math.cos(yaw)+right*Math.sin(yaw)))
      stride+=Math.hypot(player.x-x,player.z-z)
      if(stride>1.42) { events.footstep(); stride=0 }
      events.visit?.(player,dt)
      pose()
      if(world.atExit(player)) { stop(); events.complete() }
    },
    stop,
    dispose() { stop(); listeners.abort() },
  }
}
