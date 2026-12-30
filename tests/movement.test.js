import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { bindMovement } from '../src/game/controls/movement.js'

test('camera-relative walk, sprint, sensitivity, pause and teardown',()=>{
  globalThis.window=new EventTarget()
  globalThis.document=new EventTarget()
  const canvas=new EventTarget()
  canvas.requestPointerLock=()=>{document.pointerLockElement=canvas}
  document.exitPointerLock=()=>{document.pointerLockElement=null}
  const camera=new PerspectiveCamera()
  let paused=false
  const movement=bindMovement(canvas,camera,{
    pause(){ paused=true },
    footstep(){},
  })
  function key(type,code) {
    window.dispatchEvent(Object.assign(new Event(type),{code}))
  }
  function walk(code) {
    key('keydown',code)
    movement.update(.1)
    key('keyup',code)
  }
  try {
    movement.start(true)
    walk('KeyW')
    assert.ok(Math.abs(camera.position.z-11.68)<.001)
    walk('KeyS')
    walk('KeyA')
    walk('KeyD')
    assert.deepEqual(camera.position.toArray(),[0,1.65,12])
    movement.setSensitivity(2)
    document.dispatchEvent(Object.assign(new Event('mousemove'),{movementX:Math.PI/.008,movementY:900}))
    assert.equal(camera.position.y,1.65)
    key('keydown','ShiftLeft')
    walk('KeyW')
    assert.ok(Math.abs(camera.position.x-.54)<.001)
    assert.equal(camera.rotation.x,-1.45)
    key('keydown','Escape')
    assert.ok(paused)
    assert.equal(document.pointerLockElement,null)
    const before=camera.position.clone()
    walk('KeyA')
    assert.ok(before.equals(camera.position))
    movement.start(false)
    walk('KeyW')
    assert.ok(Math.abs(camera.position.x-.86)<.001)
    movement.dispose()
    assert.equal(document.pointerLockElement,null)
    paused=false
    key('keydown','Escape')
    assert.equal(paused,false)
  } finally {
    movement.dispose()
    delete globalThis.window
    delete globalThis.document
  }
})
