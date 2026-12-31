import {water} from '../game/systems/instruments.js'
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
    if(!run.online||seal.puzzle)return
    let before=seal.state.progress
    run.online.refresh=()=>{
      if(before!==seal.state.progress||run.ui.message){
        before=seal.state.progress
        setFeedback(run.ui.message||('Sequence · '+before+' / '+seal.solution.length))
      }
    }
    return ()=>{delete run.online.refresh}
  },[run,seal])
  if(seal.puzzle)return <Instrument {...{target,run,close,sound,seal}}/>
  const tablet=target.kind==='tablet'
  function press(name) {
    if(run.online)return run.online.send({type:'use',symbol:name})
    const result=seal.press(name)
    sound.cue(result)
    setFeedback({wrong:'Broken sequence. Start again.',correct:'The stone answers.',solved:'The seal is broken.'}[result])
    if(seal.solved) run.notify('Entrance unlocked · Follow your mission')
  }
  return <Panel title={tablet?'Archive inscription':seal.name} close={close}>
    <div className="puzzle">
      <small>{tablet?seal.name:'Fivefold seal'}</small>
      {tablet ? <>
        <p>{seal===run.seals.floor?'Step on the floor stones':seal===run.seals.lever?'Pull the bronze levers':'Touch the altar runes'} from {seal.reverse?'right to left':'left to right'}.</p>
        {seal!==run.seals.rune && <p>Beyond the seal, face north. Press the <b>{seal.latch}</b> carved into the stone to reveal the cache.</p>}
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

function Instrument({target,run,close,sound,seal}){
  const {puzzle,state,solved}=seal
  const {board,turns}=state
  const {rule,goal,options}=puzzle
  const [message,set]=useState('')
  const [,refresh]=useState(0)
  const [hint,hints]=useState(0)
  useEffect(()=>{
    if(!run.online)return
    run.online.refresh=()=>refresh(v=>v+1)
    return ()=>{delete run.online.refresh}
  },[run])
  const i=run.journey.index
  const wet=i===1?water(board):null
  const grid=i===1||i===4
  function play(symbol){
    const reset=symbol===null
    if(run.online)return run.online.send({type:'use',reset,symbol})
    if(reset){seal.reset();set('Mechanism reset');return}
    const result=seal.press(symbol)
    sound.cue(result)
    set(result==='wrong'?'Blocked · Try another move':'')
    refresh(v=>v+1)
    if(seal.solved){sound.cue('door');run.notify('Entrance unlocked')}
  }
  const clues=['','The water must zigzag down, across, up, across and down.',
    'Fill the larger vessel first. Pour into the smaller one and empty the smaller vessel.',
    'Send the smallest ring straight to the destination first. Move the middle ring to the spare spire.',
    'Work downwards. Press directly below each dark seed in the row above. If the last row fails, change the first row and repeat.']
  return <Panel title={seal.name} close={close}><div className={'puzzle mechanism world'+i}>
    <p>{rule}</p>
    {target.kind==='tablet'?<p>{clues[i]} Return to the central altar to begin.</p>:<>
      {i===2&&<div className="vessels">{board.map((v,j)=><div key={j} style={{height:goal[j]*24,background:'linear-gradient(to top,#b95319 '+100*v/goal[j]+'%,#0a1421 0)'}}>{'AB'[j]} · {v}/{goal[j]} L</div>)}</div>}
      {i===3&&<div className="spires">{[0,1,2].map(j=><div key={j}>{board.map((peg,k)=>peg===j&&<span key={k} style={{width:34+k*29+'%'}}/>)}{'ABC'[j]}</div>)}</div>}
      <div className={'instruments '+(grid?'tiles':'')} style={{'--columns':grid?board.length/(i===1?2:3):2}}>
        {options.map((key,j)=><button key={key} disabled={solved} onClick={()=>play(key)}
          aria-label={grid?(i===1?'Pipe ':'Seed ')+(j+1)+' '+(i===1?'└┌┐┘'[board[j]]:board[j]?'lit':'dark'):key}
          className={i===4&&board[j]?'awake':''}>{i===1?<svg viewBox="0 0 64 64" aria-hidden="true" style={{transform:'rotate('+board[j]*90+'deg)'}}>
            <path d="M32 -1V15Q32 32 49 32H65" stroke="#99764a" strokeWidth="17" fill="none"/>
            <path d="M32 -1V15Q32 32 49 32H65" stroke={wet.has(j)?'#77fff0':'#283334'} strokeWidth="10" fill="none"/>
          </svg>:i===4?board[j]?'✦':'◇':key}</button>)}
      </div>
      <p aria-live="polite">{solved?'Restored · The way is open':('Moves '+turns+'　'+(run.online?run.ui.message:message))}</p>
      {!solved&&<><div className="instrument-actions"><button onClick={()=>play(null)}>Reset</button><button onClick={()=>hints(hint+1)}>Hint</button></div>
      {hint>0&&<p>{clues[i]} {hint>1&&'From reset, start with '+puzzle.solution.slice(0,Math.min(hint-1,3)).map(k=>grid?'tile '+(k+1):k).join(', ')}</p>}</>}
    </>}
    <button className="action primary" onClick={close}>{solved?'Continue':'Step away'}</button>
  </div></Panel>
}
