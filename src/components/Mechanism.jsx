import { useState,useEffect } from 'react'
import Panel from './Panel'
import { glyphs } from '../game/systems/seals'

function Rune({name}) {
  return <span className="glyph">
    <svg viewBox="-1 -1 12 12" fill="none" stroke="currentColor" strokeWidth=".6" aria-hidden>
      <polyline points={glyphs[name].join(' ')} strokeLinejoin="round"/>
    </svg>{name}
  </span>
}

export default function Mechanism({target,run,close,sound}) {
  const {seal}=target
  const [feedback,setFeedback]=useState('')
  useEffect(()=>{
    if(!run.online)return
    let before=seal.state.progress
    run.online.refresh=()=>{
      if(before!==seal.state.progress||run.ui.message){
        before=seal.state.progress
        setFeedback(run.ui.message||('Sequence · '+before+' / '+seal.solution.length))
      }
    }
    return ()=>{delete run.online.refresh}
  },[run,seal])
  const tablet=target.kind==='tablet'
  function press(name) {
    if(run.online)return run.online.send({type:'use',symbol:name})
    const result=seal.press(name)
    sound.cue(result)
    setFeedback({wrong:'Broken sequence. Start again.',correct:'The stone answers.',solved:'The seal is broken.'}[result])
    if(seal.solved) run.notify('Seal broken · The portal awakens')
  }
  return <Panel title={tablet?'Archive inscription':seal.name} close={close}>
    <div className="puzzle">
      <small>{tablet?seal.name:'Fivefold seal'}</small>
      {tablet ? <>
        <p>{seal===run.seals.floor?'Step on the floor stones':seal===run.seals.lever?'Pull the bronze levers':'Touch the altar runes'} from {seal.reverse?'right to left':'left to right'}.</p>
        {seal!==run.seals.rune && <p>Open the vault nearby{run.seals.gates.some(g=>g.room && g.seal===seal)?' and a distant secret chamber':''}.</p>}
        <div className="runes">{seal.inscription.map(name=><Rune key={name} name={name}/>)}</div>
        {!seal.solved && <button className="action" onClick={()=>{
          if(run.online)return run.online.send({type:'use',reset:true})
          seal.state.progress=0
          setFeedback('Sequence cleared.')
        }}>Reset sequence</button>}
        {feedback && <p>{feedback}</p>}
      </> : <>
        <p>{seal.solved?'The way is open. Seek the far portal.':'Repeat the order carved on the nearby tablet.'}</p>
        <div className="runes">{seal.options.map(name=>
          <button key={name} disabled={seal.solved} onClick={()=>press(name)}><Rune name={name}/></button>)}</div>
        <div className="progress">{seal.solution.map((name,i)=>
          <span key={name}>{i<seal.state.progress?name:'◇'}</span>)}</div>
        <p aria-live="polite">{feedback || seal.state.progress+' / '+seal.solution.length}</p>
        {!seal.solved && <button className="action" onClick={()=>{
          if(run.online)return run.online.send({type:'use',reset:true})
          seal.state.progress=0
          setFeedback('Sequence cleared.')
        }}>Reset sequence</button>}
      </>}
      <button className="action primary" onClick={close}>{seal.solved?'Continue':'Step away'}</button>
    </div>
  </Panel>
}
