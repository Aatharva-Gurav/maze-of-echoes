import { useEffect, useState } from 'react'
import { weapons } from '../game/systems/combat'
import '../styles/combat.css'

function snapshot(s){
  return [s.hp,Math.floor(s.energy),s.enemy.hp,s.slot,s.tonics,s.notice?s.feedback:'',
    s.guard?'Guarding':s.heal?'Drinking':s.enemy.attack>.54?'Incoming strike':'',s.flash>0,s.impact>0]
}
function Meter({value,max=100}){
  return <div className="track"><div style={{width:value/max*100+'%'}}/></div>
}
export default function CombatHud({state,fallback}){
  const [values,setValues]=useState(()=>snapshot(state))
  useEffect(()=>{
    let frame,last=[]
    function refresh(){
      const next=snapshot(state)
      if(next.some((v,i)=>v!==last[i])){setValues(next);last=next}
      frame=requestAnimationFrame(refresh)
    }
    refresh()
    return ()=>cancelAnimationFrame(frame)
  },[state])
  const [hp,energy,enemy,slot,tonics,notice,status,hurt,hit]=values
  return <div className={'sparring'+(hurt?' hurt':'')}>
    <section className="challenger">
      {enemy?<><b>Archive Sentinel</b><Meter value={enemy} max={state.enemy.max}/></>:
        <b>Follow the crystals through the right arch</b>}
      <div>{notice||status}</div>
    </section>
    {hit&&<div className="hitmark">✧</div>}
    <section className="vitals">
      <div>Health <span>{hp}</span></div><Meter value={hp}/>
      <div>Stamina <span>{energy}</span></div><Meter value={energy}/>
    </section>
    <section className="loadout">
      <b>{weapons[slot].name}</b>
      <div>1–3　Equip　　 R　Tonic × {tonics}</div>
    </section>
    <div className="duel-keys">WASD　Move　 ·　 Shift　Sprint　 ·　 {fallback?'Drag / arrows　Look　 ·　 ':''}Left click　Attack　 ·　 Right click　Guard　 ·　 Space　Dodge　 ·　 Esc　Pause</div>
  </div>
}
