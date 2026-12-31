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
    world.input?.('release',player)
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
  const forward=()=>held.has('KeyW')-held.has('KeyS')
  const right=()=>held.has('KeyD')-held.has('KeyA')
  listen(canvas,'contextmenu',event=>{if(active&&world.input)event.preventDefault()})
  listen(canvas,'mousedown',event=>{
    if(!active)return
    dragging=true
    if(event.button===0||event.button===2)world.input?.(event.button?'guard':'attack',player)
  })
  listen(window,'mouseup',event=>{
    dragging=false
    if(active&&event.button===2)world.input?.('release',player)
  })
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
    if(world.input&&!event.repeat){
      if(event.code==='Space')event.preventDefault()
      world.input(event.code,player,forward(),right())
    }
    held.add(event.code)
  })
  listen(window,'keyup',event=>held.delete(event.code))
  let gait=0,weight=0
  function pose() {
    camera.position.set(player.x,1.65+weight*.024*Math.sin(gait*2),player.z)
    camera.rotation.set(player.pitch,player.yaw,0,'YXZ')
  }
  return {
    start(reset, level=training) {
      if(reset) {
        world=level
        Object.assign(player,world.start)
        weight=gait=stride=0
      }
      active=true
      pose()
      capture()
    },
    setSensitivity(value) { sensitivity=value },
    update(dt) {
      if(!active) return
      const f=forward(),r=right()
      const turn=held.has('ArrowLeft')-held.has('ArrowRight')
      player.yaw+=turn*dt*1.65
      const sprint=held.has('ShiftLeft')||held.has('ShiftRight')
      const {x,z,yaw}=player
      const len=Math.max(1,Math.hypot(f,r))
      const dx=(r*Math.cos(yaw)-f*Math.sin(yaw))/len
      const dz=-(f*Math.cos(yaw)+r*Math.sin(yaw))/len
      if(world.step)world.step(player,dt,dx,dz,sprint)
      else {
        const step=dt*(sprint?5.4:3.2)*(world.speed?.()??1)
        world.move(player,step*dx,step*dz)
      }
      const distance=Math.hypot(player.x-x,player.z-z)
      stride+=distance
      gait+=distance*Math.PI/1.42
      weight+=((events.motionEnabled?.()&&distance>.001?1:0)-weight)*(1-Math.exp(-12*dt))
      if(stride>1.42) { events.footstep(); stride=0 }
      events.visit?.(player,dt)
      pose()
      if(world.atExit(player)) { stop(); events.complete() }
    },
    stop,
    dispose() { stop(); listeners.abort() },
  }
}
