import Rooms from '../components/Rooms'
import {onlineRun} from '../game/systems/online'
import { useEffect, useRef, useState } from 'react'
import MainMenu from '../pages/MainMenu'
import Panel from '../components/Panel'
import Icon from '../components/Icon'
import { createSound } from '../game/audio/sound'
import { ExpeditionSetup, ExpeditionHud, Results } from '../pages/Expedition'
import { begin, cross, worlds } from '../game/systems/campaign'
import '../styles/expedition.css'
import '../styles/mechanisms.css'
import Mechanism from '../components/Mechanism'
import CombatHud from '../components/CombatHud'
import { loadSave, saveRun, deleteSave } from '../game/systems/save'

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
  const [trainingReady,setTrainingReady]=useState(false)
  const combat=useRef(null)
  const trainingLoad=useRef(null)
  const [run,setRun]=useState(null)
  const [expanded,setExpanded]=useState(false)
  const [target,inspect]=useState(null)
  const [saved,setSaved]=useState(loadSave)
  const [saveMessage,setSaveMessage]=useState('')
  const [lobby,setLobby]=useState(null)
  const [roomError,setRoomError]=useState('')
  const socket=useRef(null),seat=useRef(null),live=useRef(null)
  function leave(reason=''){
    const ws=socket.current
    socket.current=null
    if(ws?.readyState===1)ws.send(JSON.stringify({type:'leave'}))
    ws?.close()
    if(!reason&&seat.current)sessionStorage.removeItem('echo-seat')
    if(live.current)engine.current.stop(true)
    live.current=seat.current=null
    setLobby(null)
    setRoomError(reason)
    setScreen('home')
    setRun(null)
    setPanel(reason?'Rooms':'Play')
  }
  function send(msg){
    let ws=socket.current
    if(ws?.readyState===1)return ws.send(JSON.stringify(msg))
    if(ws)return
    ws=socket.current=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/expedition')
    ws.onopen=()=>send(msg)
    ws.onclose=()=>{if(socket.current===ws)leave('Connection lost. Reconnect within two minutes.')}
    ws.onmessage=e=>{
      if(socket.current!==ws)return
      const m=JSON.parse(e.data)
      if(m.type==='error')return setRoomError(m.message)
      if(m.type==='lobby'){
        seat.current=m
        sessionStorage.setItem('echo-seat',JSON.stringify({code:m.code,token:m.token}))
        setRoomError('')
        setLobby(m)
      }else if(m.type==='escaped'){
        if(live.current){
          engine.current.stop(true)
          live.current=null
          setScreen('escaped')
        }
      }else if(m.type==='state'){
        if(live.current?.journey.index!==m.index){
          live.current=onlineRun(seat.current,m,send,sound.current)
          play(true,live.current)
        }else live.current.online.receive(m)
      }
    }
  }
  useEffect(()=>()=>{const ws=socket.current;socket.current=null;ws?.close()},[])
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
        combat:state=>{combat.current=state},
        defeat:()=>{engine.current.stop(false);setScreen('defeat')},
        map:setExpanded,
        inspect:item=>{
          engine.current.stop(false)
          inspect(item)
          setScreen('inspect')
        },
        mapCanvas:()=>mapRef.current,
        footstep:()=>audio.cue('footstep'),
        pause:()=>{ engine.current.stop(false); setSaveMessage(''); setScreen('paused') },
        complete:finished=>{
          const next=finished&&cross(finished)
          if(next){
            engine.current.stop(true)
            const stored=saveRun(next)
            if(!stored)deleteSave()
            setSaveMessage(stored?'Progress saved. The last portal has closed.':'Storage unavailable. Keep this session open.')
            setRun(next)
            setSaved(next)
            setScreen('crossing')
            audio.cue('solved')
            return
          }
          if(finished){deleteSave();setSaved(null)}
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
  useEffect(()=>{
    if(!['Play','Rooms'].includes(panel)||!ready||trainingLoad.current)return
    trainingLoad.current=engine.current.prepareTraining().then(()=>setTrainingReady(true)).catch(reason=>{
      console.error(reason)
      trainingLoad.current=null
      setError('Training equipment unavailable. Reopen Play to retry.')
    })
  },[panel,ready])

  useEffect(()=>{
    if(new URLSearchParams(location.search).has('room'))setPanel('Rooms')
  },[])
  function play(reset,expedition=null) {
    engine.current.play(reset,expedition)
    setExpanded(false)
    setPanel(null)
    if(reset) setRun(expedition)
    setScreen('playing')
    if(reset) sound.current.cue('rune')
  }
  function start(difficulty,seed) {
    if(!run && saved && !window.confirm('Replace your saved expedition with this new run?')) return
    play(true,begin(difficulty,seed))
  }
  function retryWorld(){
    const {seed,index,history}=run.journey
    const next=begin(run.layout.difficulty,seed,index,history)
    if(!saveRun(next))next.notify('Storage unavailable')
    play(true,next)
  }
  const training=trainingReady?()=>play(true):undefined
  function home() {
    if(run?.online)return leave()
    if(run && !run.finished && screen!=='defeat' && !saveRun(run) && !window.confirm('Saving failed. Leave without saving?')) return
    engine.current.stop(true)
    setSaved(loadSave())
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
      <MainMenu ready={ready} onChoose={name=>setPanel(name==='Multiplayer'?'Rooms':name)}/>
      <footer>Maze of Echoes <i/> Private expeditions</footer>
      {document.fullscreenEnabled && <button className="expand" aria-label="Toggle fullscreen"
        onClick={()=>(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())
          .catch(()=>setError('Fullscreen unavailable.'))}><Icon name="Fullscreen"/></button>}
    </>}
    {screen==='playing' && <main className="hud">
      {!run && <div className="reticle"/>}
      {run ? <>
        <ExpeditionHud {...{run,mapRef,expanded}}/>
        {!expanded&&<CombatHud key={run.layout.seed} state={run.fight} campaign fallback={fallback}/>}
      </> : <CombatHud state={combat.current} fallback={fallback}/>}
    </main>}
    {(!ready || error) && <div className="status" role="status">{error || 'Opening the Archive…'}</div>}
    {screen==='escaped'?<Panel title="You escaped">
      <p>Five worlds conquered · {run.online.state.loot} gold recovered</p>
      <button className="action" onClick={()=>leave()}>Leave room</button>
    </Panel>:panel==='Rooms'?(kitReady&&trainingReady?<Rooms lobby={lobby} send={send} error={roomError} close={()=>leave()}/>:<Panel title="Private expedition" close={()=>setPanel(null)}><p>Preparing the vaults…</p></Panel>):screen==='inspect' ? <Mechanism target={target} run={run} sound={sound.current} close={()=>{
      if(target.seal.solved && target.seal.state.lift===0) sound.current.cue('door')
      inspect(null)
      play(false)
    }}/> : panel==='Play' ? <ExpeditionSetup rooms={()=>setPanel('Rooms')} ready={kitReady&&trainingReady} close={()=>setPanel(null)} {...{start,training,saved}}
      resume={()=>play(true,saved)}
      remove={()=>{
        if(window.confirm('Delete the saved expedition?')) {
          if(deleteSave()) setSaved(null)
          else setError('Browser storage unavailable.')
        }
      }}/>
    : panel ? <Panel title={panel} close={()=>setPanel(null)} settings={settings}
      change={(key,value)=>setSettings(current=>({...current,[key]:value}))}/>
    : screen==='crossing' ? <Panel title={run.journey.world.name}>
      <small>World {run.journey.index+1} of {worlds.length}</small>
      <p>{saveMessage}</p>
      <p>{run.journey.last?'Defeat the Guardian of Echoes to open the final portal.':'Survive the hunt and defeat the portal warden.'}</p>
      <button className="action" onClick={()=>play(true,run)}>Enter maze</button>
      <button className="action" onClick={home}>Save and leave</button>
    </Panel>
    : screen==='complete' && run ? <Panel title="Five worlds conquered">
      <Results {...{run,start,training,home}}/>
    </Panel>
    : screen==='defeat' ? <Panel title={run?'Fallen in the '+run.journey.world.name:'You fell in the hall'}>
      <button className="action" onClick={run?retryWorld:training}>Respawn</button>
      <button className="action" onClick={home}>Back to menu</button>
    </Panel>
    : screen==='paused' || screen==='complete' ? <Panel title={screen==='paused'?'Paused':'Archive reached'}>
      {screen==='complete' && <p>You found the far gateway.</p>}
      <button className="action" onClick={()=>play(screen==='complete')}>
        {screen==='paused'?'Resume':'Explore again'}
      </button>
      {screen==='paused' && <button className="action" onClick={()=>setPanel('Settings')}>Settings</button>}
      {screen==='paused' && !run && <button className="action" onClick={training}>Restart training</button>}
      {screen==='paused' && run?.online && <p>The room stays live while you pause.</p>}
      {screen==='paused' && run && !run.online && <>
        <button className="action" onClick={()=>setSaveMessage(saveRun(run)?'Expedition saved on this device.':'Saving failed. Check browser storage.')}>Save Expedition</button>
        {saveMessage && <p role="status">{saveMessage}</p>}
        <button className="action" onClick={()=>{
          if(window.confirm('Restart only this world?')) retryWorld()
        }}>Restart World</button>
      </>}
      <button className="action" onClick={home}>Back to menu</button>
    </Panel> : null}
  </div>
}
