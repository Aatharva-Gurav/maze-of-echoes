import { useEffect, useRef, useState } from 'react'
import MainMenu from '../pages/MainMenu'
import Panel from '../components/Panel'
import Icon from '../components/Icon'
import { createSound } from '../game/audio/sound'
import { ExpeditionSetup, ExpeditionHud, Results } from '../pages/Expedition'
import { generate } from '../game/generation/generator'
import { createRun } from '../game/systems/expedition'
import '../styles/expedition.css'

function preferences() {
  const defaults={quality:'Medium',motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,
    mute:false,volume:45,sensitivity:1}
  try {
    const value=JSON.parse(localStorage.getItem('archive-settings'))
    if(['Low','Medium','High'].includes(value?.quality)
      && typeof value.motion==='boolean' && typeof value.mute==='boolean'
      && Number.isFinite(value.volume) && value.volume>=0 && value.volume<=100
      && Number.isFinite(value.sensitivity) && value.sensitivity>=.2 && value.sensitivity<=2.5) return value
  } catch { /* Storage may be disabled. */ }
  return defaults
}

export default function App() {
  const canvas=useRef(null), engine=useRef(null), sound=useRef(null)
  const [settings,setSettings]=useState(preferences)
  const [screen,setScreen]=useState('home')
  const [panel,setPanel]=useState(null)
  const [ready,setReady]=useState(false)
  const [error,setError]=useState('')
  const [fallback,setFallback]=useState(false)
  const [kitReady,setKitReady]=useState(false)
  const [run,setRun]=useState(null)
  const [expanded,setExpanded]=useState(false)
  const mapRef=useRef(null)

  useEffect(()=>{
    let cancelled=false
    const audio=createSound()
    sound.current=audio
    async function load() {
      const {createEngine}=await import('../game/core/engine')
      if(cancelled) return
      const game=await createEngine(canvas.current,{
        sound:audio,
        map:setExpanded,
        mapCanvas:()=>mapRef.current,
        footstep:()=>audio.cue('footstep'),
        pause:()=>{ engine.current.stop(false); setScreen('paused') },
        complete:()=>{
          audio.cue('complete')
          engine.current.stop(false)
          setScreen('complete')
        },
        fallback:()=>setFallback(true),
        locked:()=>setFallback(false),
      })
      if(cancelled) return game.dispose()
      engine.current=game
      setReady(true)
      try {
        await game.prepare()
        if(!cancelled) setKitReady(true)
      } catch(reason) {
        console.error(reason)
        if(!cancelled) setError('Dungeon kit unavailable. Reload to retry or use the Training Hall.')
      }
    }
    load().catch(reason=>{
      console.error(reason)
      if(!cancelled) setError('Could not open the Archive. Check WebGL 2 and reload.')
    })
    return ()=>{
      cancelled=true
      engine.current?.dispose()
      engine.current=null
      audio.dispose()
    }
  },[])
  useEffect(()=>{
    engine.current?.configure(settings)
    sound.current.volume(settings)
    try { localStorage.setItem('archive-settings',JSON.stringify(settings)) } catch { /* Session only */ }
  },[ready,settings])

  function play(reset,expedition=null) {
    engine.current.play(reset,expedition)
    setExpanded(false)
    setPanel(null)
    if(reset) setRun(expedition)
    setScreen('playing')
    if(reset) sound.current.cue('rune')
  }
  function start(difficulty,seed) {
    play(true,createRun(generate(difficulty,seed)))
  }
  const training=()=>play(true)
  function home() {
    engine.current.stop(true)
    setScreen('home')
    setRun(null)
    setFallback(false)
  }
  function select(event) {
    if(!event.target.closest('button')) return
    sound.current.unlock()
    sound.current.volume(settings)
    sound.current.cue('select')
  }
  const isHome=screen==='home'
  return <div className={isHome?'home':'game'} onClickCapture={select}>
    <canvas ref={canvas} aria-label="Archive of Echoes"/>
    {isHome && <>
      <MainMenu ready={ready} onChoose={setPanel}/>
      <footer>v0.3.0 <i/> Vaults of the Deep</footer>
      {document.fullscreenEnabled && <button className="expand" aria-label="Toggle fullscreen"
        onClick={()=>(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())
          .catch(()=>setError('Fullscreen unavailable.'))}><Icon name="Fullscreen"/></button>}
    </>}
    {screen==='playing' && <main className="hud">
      <div className="reticle"/>
      {run ? <ExpeditionHud {...{run,mapRef,expanded}}/> :
        <aside>Follow the blue crystals through the right arch</aside>}
      <div className="keys">WASD · Move　 Shift · Sprint　 {fallback?'Drag or ← →':'Mouse'} · Look　 {run && 'M · Map　'}Esc · Pause</div>
    </main>}
    {(!ready || error) && <div className="status" role="status">{error || 'Opening the Archive…'}</div>}
    {panel==='Play' ? <ExpeditionSetup ready={kitReady} close={()=>setPanel(null)} {...{start,training}}/>
    : panel ? <Panel title={panel} close={()=>setPanel(null)} settings={settings}
      change={(key,value)=>setSettings(current=>({...current,[key]:value}))}/>
    : screen==='complete' && run ? <Panel title="Maze completed">
      <Results {...{run,start,training,home}}/>
    </Panel>
    : screen==='paused' || screen==='complete' ? <Panel title={screen==='paused'?'Paused':'Archive reached'}>
      {screen==='complete' && <p>You found the far gateway.</p>}
      <button className="action" onClick={()=>play(screen==='complete')}>
        {screen==='paused'?'Resume':'Explore again'}
      </button>
      {screen==='paused' && <button className="action" onClick={()=>setPanel('Settings')}>Settings</button>}
      {screen==='paused' && run && <button className="action" onClick={()=>start(run.layout.difficulty,run.layout.seed)}>Restart Expedition</button>}
      <button className="action" onClick={home}>Back to menu</button>
    </Panel> : null}
  </div>
}
