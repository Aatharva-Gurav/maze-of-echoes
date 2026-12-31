import {preference,heroes} from '../game/systems/heroes'
import {useState} from 'react'
import Panel from './Panel'
import {defaults} from '../game/systems/private'
import '../styles/rooms.css'

export default function Rooms({lobby,send,error,close}){
  const [config,set]=useState(defaults)
  const [name,nameIs]=useState('')
  const [code,codeIs]=useState(new URLSearchParams(location.search).get('room')??'')
  const [seed,seedIs]=useState('')
  const [copied,copy]=useState('')
  const [join,toggle]=useState(!!code)
  const change=(k,v)=>set({...config,[k]:v})
  const choices=(key,label,options)=><label>{label}<select value={config[key]} onChange={e=>change(key,e.target.value)}>
    {options.map(v=><option key={v} value={v}>{v==='Normal'?'Normal · Medium':v}</option>)}</select></label>
  const number=(key,label,min,max)=><label>{label}<input type="number" min={min} max={max} required value={config[key]}
    onChange={e=>change(key,e.target.value===''?'':+e.target.value)}/></label>
  const check=(key,label)=><label>{label}<input type="checkbox" checked={config[key]} onChange={e=>change(key,e.target.checked)}/></label>
  function share(link){
    navigator.clipboard?.writeText(link?location.origin+'/?room='+lobby.code:lobby.code).then(()=>copy('Copied'),()=>copy('Select the code above'))
  }
  let resume=null
  try{
    const raw=JSON.parse(sessionStorage.getItem('echo-seat')||'null')
    if(raw&&typeof raw.code==='string'&&/^[A-F0-9]{8}$/.test(raw.code)&&typeof raw.token==='string')resume=raw
  }catch{resume=null}
  return <Panel title="Private expedition" close={close}>
    <section className="rooms">
      {!lobby?<form onSubmit={e=>{
        e.preventDefault()
        send(join?{hero:preference(),type:'join',code:code.trim().toUpperCase(),name}:{hero:preference(),type:'create',config,name,seed:seed===''?null:+seed})
      }}>
        <div className="roomTabs">{['Host','Join'].map((v,i)=><button key={v} type="button" aria-pressed={join===!!i} onClick={()=>toggle(!!i)}>{v}</button>)}</div>
        <label>Display name<input required maxLength={18} value={name} onChange={e=>nameIs(e.target.value)}/></label>
        {join?<label>Room code<input required maxLength={8} value={code} onChange={e=>codeIs(e.target.value)}/></label>:<>
          {choices('mode','Mode',['Competitive','Cooperative'])}
          {number('maxPlayers','Maximum players',1,4)}
          {choices('difficulty','Difficulty',['Beginner','Standard','Expert'])}
          {number('loss','PvP gold loss (%)',0,100)}
          {number('protection','Protection (s)',1,15)}
          {choices('ghosts','Ghost frequency',['Off','Low','Normal','High'])}
          {check('reset','Reset portal after crossing')}
          {check('scaling','One boss per participant')}
          <label>Seed<input placeholder="Random" type="number" min="0" max="4294967295" value={seed} onChange={e=>seedIs(e.target.value)}/></label>
        </>}
        <button className="action primary">{join?'Join room':'Create room'}</button>
        {resume&&<button type="button" className="action" onClick={()=>send({...resume,type:'resume'})}>Reconnect · {resume.code}</button>}
      </form>:<>
        <small>{lobby.config.mode} · {lobby.config.difficulty} · {lobby.players.length} / {lobby.config.maxPlayers} players</small>
        <h3>{lobby.code}</h3>
        <div className="roomTabs"><button onClick={()=>share(false)}>Copy code</button><button onClick={()=>share(true)}>Copy link</button></div>
        <small>{copied||'Seed '+lobby.seed}</small>
        {lobby.players.map((p,i)=><p key={p.id}>{p.name} · {heroes[p.hero]} {i===0?'· Host':''} {p.id===lobby.id?'· You':''}<b>{!p.online?'Offline':p.ready?'Ready':p.present?'Online':'Waiting'}</b></p>)}
        <p>Ghosts · {lobby.config.ghosts}　 Protection · {lobby.config.protection}s<br/>
          Gold loss · {lobby.config.mode==='Competitive'?lobby.config.loss:0}%　 Portal reset · {lobby.config.reset?'On':'Off'}<br/>
          Guardians · {lobby.config.scaling?'One per participant':'One per party'}</p>
        <button className="action" onClick={()=>send({type:'ready'})}>{lobby.players.find(p=>p.id===lobby.id)?.ready?'Unready':'Ready'}</button>
        {lobby.players[0].id===lobby.id&&<button className="action primary" disabled={!lobby.players.every(p=>p.online&&p.ready)} onClick={()=>send({type:'start'})}>Start expedition</button>}
        <button className="action" onClick={close}>Leave room</button>
      </>}
      {error&&<p role="alert">{error}</p>}
    </section>
  </Panel>
}
