import {cinema} from '../render/cinema.js'
import {useStone} from '../systems/altar.js'
import {preference} from '../systems/heroes.js'
import * as T from 'three'
import { createArchive } from '../scenes/archive'
import { bindMovement } from '../controls/movement'
import { loadKit } from '../world/kit'
import { buildDungeon } from '../world/builder'
import { createMap } from '../map/minimap'
import { saveRun } from '../systems/save'
import { createCombat } from '../systems/combat'
import { loadSparring } from '../scenes/sparring'

import { enter } from '../systems/campaign'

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
  let dungeon,run,drawMap,expanded=false,disposed=false,kit
  let sparring,match
  let savedAt=0,stamp='',animateUntil=0
  function autosave() {
    const {seals,hazards}=run
    if(seals.all.some(s=>s.solved && s.state.lift<1) || seals.chests.some(c=>c.opened && c.lid<1)) return
    const next=[seals.rune.state.clues,seals.rune.state.turns,run.quest.progress,run.collected.size,hazards.state.hits,run.fight.hp,run.fight.tonics,...run.journey.enemies.map(e=>e.hp),...seals.all.map(s=>s.state.progress),
      ...seals.chests.map(c=>c.opened)].join(',')
    const time=run.duration()
    if(next===stamp && time-savedAt<15000) return
    if(next!==stamp) animateUntil=performance.now()+900
    if(!saveRun(run)) run.notify('Could not save · Check browser storage')
    stamp=next
    savedAt=time
  }
  const controls=bindMovement(canvas,camera,{
    ...events,
    motionEnabled:()=>motion,
    visit(player,dt) {
      if(run?.online)sparring.network(run.online.state,dt)
      else if(run)sparring.specter(run.ghost,run.journey.index,dt)
      if(match) {
        sparring.update(match.state,dt,player)
        events.combat(match.state)
        if(!match.state.hp&&!run?.online)return events.defeat()
      }
      if(!run) return
      if(run.online){
        run.visit(player)
        run.ui.target=expanded||!run.fight.hp?null:dungeon.focus(player)
        return
      }
      run.tick(player,dt,events.sound)
      if(run.visit(player)) {
        events.sound.cue('reward')
        run.notify('Echo Shard collected')
      }
      run.ui.target=expanded?null:dungeon.focus(player)
      autosave()
    },
    interact(player) {
      if(!run || expanded) return
      const target=dungeon.focus(player)
      if(run.online){
        if(target)run.online.send({type:'use',yaw:player.yaw,pitch:player.pitch})
        return
      }
      if(target?.kind==='chest') run.claim(target,events.sound,player)
      else if(target?.kind==='lever') run.activate(target,events.sound)
      else if(target) useStone(run,target,events.sound,(message,ttl=3)=>Object.assign(run.ui,{message,ttl}))
    },
    map() {
      if(run) {
        expanded=!expanded
        events.map(expanded)
      }
    },
    complete() {
      run?.finish()
      events.complete(run)
    },
  })
  let menu=true, paused=false, dirty=true, last=0, elapsed=0
  let film,quality,motion=true
  const lastPose=new T.Matrix4()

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
    if(dungeon&&quality!=='Low'){
      film??=cinema(renderer,camera,dungeon)
      film.resize(width,height)
    }else{
      film?.dispose()
      film=null
    }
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
      dungeon?.quality(count)
      resize()
    }
    dirty=true
  }
  function frame(now) {
    const dt=Math.min(.06,(now-last)/1000)
    last=now
    if(!dirty && (paused || (menu && !motion))) return
    if(!menu && !paused) controls.update(dt)
    camera.updateMatrix()
    // Reduced motion may skip idle frames, never a moving seal or a live trap.
    const busy=run && (run.hazards.busy.size || now<animateUntil ||
      run.seals.all.some(s=>s.solved && s.state.lift<1) ||
      run.seals.chests.some(c=>c.opened && c.lid<1))
    if(!match && !busy && !motion && !dirty && lastPose.equals(camera.matrix)) {
      if(run && !paused) drawMap(events.mapCanvas(),camera.position,camera.rotation.y,expanded)
      return
    }
    lastPose.copy(camera.matrix)
    dirty=false
    if(motion && !paused) elapsed+=dt
    const active=dungeon ?? archive
    active.animate(elapsed,camera.position,camera)
    events.sound.update(camera.position,now/1000,dungeon?.audio)
    if(film){
      renderer.shadowMap.needsUpdate=true
      film.draw(elapsed,dt,motion)
    }else renderer.render(active.scene,camera)
    if(match){
      const studying=['altar','button','tablet'].includes(run?.ui.target?.kind)
      sparring.draw(renderer,camera.aspect,studying&&!match.state.attack&&!match.state.guard&&!match.state.heal,dt)
    }
    if(run && !paused) {
      run.resume()
      drawMap(events.mapCanvas(),camera.position,camera.rotation.y,expanded)
    }
  }
  function clearDungeon() {
    sparring?.show(false)
    match=undefined
    film?.dispose()
    film=null
    dungeon?.dispose()
    dungeon=run=drawMap=undefined
    expanded=false
    renderer.shadowMap.needsUpdate=true
  }
  window.addEventListener('resize',resize)
  renderer.setAnimationLoop(frame)
  return {
    configure,
    async prepareTraining(){
      const loaded=await loadSparring(archive.scene)
      if(disposed)loaded.dispose()
      else sparring=loaded
    },
    async prepare() {
      const loaded=await loadKit()
      if(disposed) loaded.dispose()
      else kit=loaded
    },
    play(reset,expedition) {
      if(reset) {
        const next=expedition && buildDungeon(expedition,kit,archive.shared,sparring.props)
        clearDungeon()
        run=expedition
        stamp=''
        savedAt=0
        if(run) {
          dungeon=next
          match=run.online?.bind(dungeon.world)??enter(run,dungeon.world,events.sound.cue)
          if(!run.online)match.state.hero=preference()
          sparring.deploy(dungeon.scene,run.online?[]:run.journey.enemies)
          events.combat(match.state)
          dungeon.quality(profiles[quality][2])
          drawMap=createMap(run)
        }else{
          match=createCombat(events.sound.cue)
          sparring.show(true)
          events.combat(match.state)
        }
      }
      menu=false
      paused=false
      controls.start(reset,dungeon?.world??match)
      resize()
    },
    stop(home) {
      controls.stop()
      run?.pause()
      if(home) clearDungeon()
      else expanded=false
      menu=home
      paused=!home
      resize()
    },
    dispose() {
      disposed=true
      renderer.setAnimationLoop(null)
      window.removeEventListener('resize',resize)
      controls.dispose()
      clearDungeon()
      kit?.dispose()
      sparring?.dispose()
      archive.dispose()
      renderer.dispose()
    },
  }
}
