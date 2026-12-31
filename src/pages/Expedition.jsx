import {notes} from '../game/systems/altar.js'
import {objective as task} from '../game/systems/quest.js'
import '../styles/field.css'
import { useEffect, useRef, useState } from 'react'
import { formatTime } from '../game/systems/expedition'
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

export function ExpeditionSetup({rooms,close,start,training,ready,saved,resume,remove}) {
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
    {saved && <section className="previous">
      <small>Resume {saved.journey.world.name} · {saved.layout.difficulty} · {saved.summary().time}</small>
      <button className="action" disabled={!ready} onClick={resume}>Continue Expedition</button>
      <button onClick={remove}>Delete save</button>
    </section>}
    <small>{saved?'New Expedition':'Archive of Echoes'}</small>
    <h2 id="choose">Choose difficulty</h2>
    <p>Five worlds · Read lantern stones, solve altars and defeat the guards</p>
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
      <button disabled={!ready} onClick={rooms}>Private rooms</button>
      <button disabled={!training} onClick={training}>Training Hall{!training?' · Loading…':''}</button>
      <button onClick={close}>Return to Menu</button>
    </div>
  </dialog>
}

export function ExpeditionHud({run,mapRef,expanded}) {
  const [stats,setStats]=useState(()=>run.summary())
  useEffect(()=>{
    const timer=setInterval(()=>setStats(run.summary()),100)
    return ()=>clearInterval(timer)
  },[run])
  const studying=['altar','button'].includes(run.ui.target?.kind)
  const {rune,floor,lever}=run.seals
  const objective=run.online?.goal||task(run,run.quest.progress)||(run.journey.cleared?'Enter the portal · No return':run.journey.last?'Defeat the Guardian of Echoes':
      'Defeat the guards · '+run.journey.enemies.filter(e=>e.hp).length+' left')
  return <>
    <div className="runStats">
      <b>◇</b> {stats.collected} / {run.layout.shards.length} {run.online?.label??"Echo Shards"}
      {run.online&&<span> · {run.online.state.loot} gold</span>}
      <time>{stats.time}</time>
    </div>
    <aside className="objective"><small>{run.journey.world.name}</small><strong>{run.quest.name}　{run.quest.progress}/{run.quest.sites.length}</strong>{objective}</aside>
    <div className={run.ui.target?'reticle active':'reticle'}/>
    <div className={studying?"callout study":"callout"}>
      {run.online&&(!run.fight.hp||run.online.state.shield>0||run.online.state.alert)&&<div className="notice">{!run.fight.hp?'Fallen · Respawning…':run.online.state.shield>0?'Protected · '+Math.ceil(run.online.state.shield)+'s':run.online.state.alert}</div>}
      {run.hazards.alert && <div className="notice">{run.hazards.alert}</div>}
      {run.ui.ttl>0 && <div className="notice">{run.ui.message}</div>}
      {run.ui.target && <div><kbd>E</kbd>{run.ui.target.prompt}</div>}
    </div>
    <div className={expanded?'atlas large':'atlas'}>
      {expanded && <h2>Explored · {stats.percent}%</h2>}
      <canvas ref={mapRef} aria-label="Explored map" width={expanded?800:320} height={expanded?800:320}/>
      {expanded?<small>{run.layout.difficulty} · Seed {run.layout.seed}</small>:<small>N</small>}
      {expanded && <div className="legend">
        ● Enemy　⌂ Entrance　◎ Exit　♦ Shard　✓ Collected<br/>
        A Archive　C Crystal　R Ruins　G Guardian　S Secret
        {notes(run).map((line,i)=>{
          const seal=i?lever:floor
          return rune.state.clues&(1<<i)?<div className="inscription" key={i}>
            <b>{i?'Crystal':'Guardian'}</b> · {line}<br/>
            {i?'Levers':'Floor'} · {seal.solution.join(' → ')} · Catch · {seal.latch}
          </div>:null
        })}
      </div>}
    </div>
  </>
}

export function Results({run,start,training,home}) {
  const {difficulty}=run.layout
  const {seed,history,enemies}=run.journey
  const sum=k=>history.reduce((a,v)=>a+v[k],0)
  const {collected,score}=run.summary()
  return <>
    <small>{difficulty} · Seed {seed}</small>
    <dl>
      <dt>Campaign score</dt><dd>{sum('score')+score}</dd>
      <dt>Enemies defeated</dt><dd>{sum('kills')+enemies.length}</dd>
      <dt>Total shards</dt><dd>{sum('shards')+collected}</dd>
      <dt>Total time</dt><dd>{formatTime(sum('ms')+run.duration())}</dd>
    </dl>
    <div className="legend">150 per puzzle · 250 per relic · 100 per shard · 1 per percent explored. Each hit adds 5 seconds.</div>
    <button className="action primary" onClick={()=>start(difficulty,newSeed(seed))}>New Campaign</button>
    <button className="action" onClick={()=>start(difficulty,seed)}>Replay Campaign</button>
    <button className="action" disabled={!training} onClick={training}>Return to Training Hall</button>
    <button className="action" onClick={home}>Main Menu</button>
  </>
}
