import { useEffect, useRef, useState } from 'react'
import { configurations } from '../game/generation/grid'
import { newSeed, parseSeed } from '../game/generation/random'
import Icon from '../components/Icon'

function Sigil({rank}) {
  return <svg viewBox="0 0 96 80" width="90" height="78" fill="none" stroke="currentColor" aria-hidden="true">
    <path d="M6 40H90M48 1V79M48 6 82 40 48 74 14 40Z" opacity=".5"/>
    <circle cx="48" cy="40" r="25" strokeDasharray="34 5"/>
    <path d="M48 16 64 40 48 64 32 40Z M48 23 59 40 48 57 37 40Z"/>
    <path d="M48 30 53 40 48 50 43 40Z" fill="currentColor"/>
    {rank>0 && <path d="M31 19 22 40 31 61 12 40Z M65 19 74 40 65 61 84 40Z"/>}
    {rank>1 && <path d="M12 40 1 16 30 25 M84 40 95 16 66 25 M12 40 1 64 30 55 M84 40 95 64 66 55"/>}
  </svg>
}

export function ExpeditionSetup({close,start,training,ready}) {
  const ref=useRef(null)
  const [difficulty,choose]=useState('Standard')
  const [seed,setSeed]=useState('')
  const [error,setError]=useState('')
  useEffect(()=>{
    const dialog=ref.current
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  function submit(event) {
    event.preventDefault()
    try {
      start(difficulty,seed.trim()?parseSeed(seed.trim()):newSeed())
    } catch(reason) { setError(reason.message) }
  }
  return <dialog className="setup" ref={ref} aria-labelledby="choose" onCancel={close}>
    <button className="close" aria-label="Close" onClick={close}><Icon name="Close"/></button>
    <small>Archive of Echoes</small>
    <h2 id="choose">Choose difficulty</h2>
    <form onSubmit={submit}>
      <div className="difficulties">
        {Object.entries(configurations).map(([name,config],rank)=>
          <button type="button" key={name} aria-label={name} aria-pressed={difficulty===name}
            onClick={()=>choose(name)}>
            <Sigil rank={rank}/>
            <b>{name}</b>
            <span>{config.rooms} rooms · {config.shards} shards</span>
          </button>)}
      </div>
      <label>Maze seed
        <input inputMode="numeric" placeholder="Random" value={seed} maxLength={10}
          onChange={e=>{setSeed(e.target.value);setError('')}}/>
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="action primary" disabled={!ready}>{ready?'Start Expedition':'Preparing the vaults…'}</button>
    </form>
    <div className="links">
      <button onClick={training}>Training Hall</button>
      <button onClick={close}>Return to Menu</button>
    </div>
  </dialog>
}

export function ExpeditionHud({run,mapRef,expanded}) {
  const [stats,setStats]=useState(()=>run.summary())
  useEffect(()=>{
    const timer=setInterval(()=>setStats(run.summary()),250)
    return ()=>clearInterval(timer)
  },[run])
  return <>
    <div className="runStats">
      <b>◇</b> {stats.collected} / {run.layout.shards.length} Echo Shards
      <time>{stats.time}</time>
    </div>
    <aside>Find the exit portal · Shards are optional</aside>
    <div className={expanded?'atlas large':'atlas'}>
      {expanded && <h2>Explored · {stats.percent}%</h2>}
      <canvas ref={mapRef} aria-label="Explored map" width={expanded?800:320} height={expanded?800:320}/>
      <small>{expanded?run.layout.difficulty+' · ':''}Seed {run.layout.seed}</small>
      {expanded && <div className="legend">
        ⌂ Entrance　◎ Exit　♦ Shard　✓ Collected<br/>
        A Archive　C Crystal　R Ruins　G Guardian　S Secret
      </div>}
    </div>
  </>
}

export function Results({run,start,training,home}) {
  const {seed,difficulty,shards}=run.layout
  const {collected,time,percent}=run.summary()
  return <>
    <small>{difficulty} · Seed {seed}</small>
    <dl>
      <dt>Completion time</dt><dd>{time}</dd>
      <dt>Echo Shards</dt><dd>{collected} / {shards.length}</dd>
      <dt>Explored</dt><dd>{percent}%</dd>
    </dl>
    <button className="action primary" onClick={()=>start(difficulty,newSeed(seed))}>Explore Another Maze</button>
    <button className="action" onClick={()=>start(difficulty,seed)}>Replay Same Maze</button>
    <button className="action" onClick={training}>Return to Training Hall</button>
    <button className="action" onClick={home}>Main Menu</button>
  </>
}
