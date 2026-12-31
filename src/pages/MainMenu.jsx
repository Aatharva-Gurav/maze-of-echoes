import Icon from '../components/Icon'

import {useState} from 'react'
import {heroes,preference} from '../game/systems/heroes'
import {Button,ShimmerButton} from '../components/ui/Button'
import '../styles/menu.css'

export default function MainMenu({ onChoose, ready }) {
  const [hero,select]=useState(preference)
  return <main className="menu">
    <div className="crest" aria-hidden="true">
      <svg viewBox="0 0 80 68" fill="none" stroke="currentColor" width="74">
        <circle cx="40" cy="34" r="24"/><path d="M40 1 62 34 40 67 18 34Z M1 34h27M52 34h27 M40 11 52 34 40 57 28 34Z"/>
        <path d="M40 20 46 34 40 48 34 34Z" fill="#98faff"/>
      </svg>
    </div>
    <h1>Maze <span>of</span><br/> Echoes</h1>
    <p>Five realms. One way out.</p>
    <nav aria-label="Main menu">
      <ShimmerButton aria-label="Play" disabled={!ready} onClick={()=>onChoose('Play')}>
        <Icon name="Play"/>{ready?'Play':'Loading…'}
      </ShimmerButton>
      <Button aria-label="Multiplayer" onClick={()=>onChoose('Multiplayer')}><Icon name="Multiplayer"/>Multiplayer</Button>
      <Button variant="ghost" onClick={()=>onChoose('Settings')}><Icon name="Settings"/>Settings</Button>
    </nav>
    <section className="wayfarers" aria-label="Preferred character">
      <small>Wayfarer <span> / </span> {heroes[hero]}</small>
      <div>{heroes.map((name,i)=><Button key={name} variant="portrait" size="icon" title={name} aria-label={name}
        aria-pressed={hero===i} onClick={()=>{
          select(i)
          try{localStorage.setItem('wayfarer',String(i))}catch{}
        }} style={{backgroundPosition:[5,35,65,95][i]+'% 5%'}}/>)}</div>
    </section>
  </main>
}
