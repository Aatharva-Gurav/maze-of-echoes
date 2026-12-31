import {focus} from './interaction.js'

// Metres from the altar pivot. The renderer and authoritative hit test share this layout.
export const face=1.34
export function controls(run,i){
  const s=run.seals.rune
  const columns=[5,3,2,2,s.options.length/3][i]
  const rows=s.options.length/columns
  const w=[.46,.69,1.03,1.03,2.28/columns][i],h=[.64,.65,.31,.31,.47][i]
  const keys=s.options.map((key,j)=>({
    key,x:(j%columns-(columns-1)/2)*w,y:[1.68,1.69,1.39,1.39,1.72][i]+((rows-1)/2-Math.floor(j/columns))*h,w,h,
    prompt:i===1?'Rotate elbow':i===4?'Reverse seed':String(key)
  }))
  return [...keys,{key:'reset',x:0,y:.73,w:.9,h:.25,prompt:'Reset mechanism'}]
}

export function aim(run,p,boxes){
  const {targets,rune}=run.seals
  const a=targets[0]
  const dz=p.z-a.z-face,cos=Math.cos(p.yaw)
  if(!rune.solved&&dz>0&&cos>0&&dz/cos<2.65){
    const x=p.x-a.x-Math.tan(p.yaw)*dz,y=1.65+Math.tan(p.pitch)*dz/cos
    const b=run.buttons.find(b=>Math.abs(b.x-x)<b.w/2&&Math.abs(b.y-y)<b.h/2)
    if(b&&focus(p,[a],boxes,{x:a.x+x,z:a.z+face,height:y}))return {...b,kind:'button',seal:rune,
      prompt:rune.state.clues===3?b.prompt:'Read both lantern stones first'}
  }
  return focus(p,targets,boxes)
}

export function notes(run){
  const s=run.seals.rune,seq=s.solution,k=Math.ceil(seq.length/2)
  const width=s.options.length/3
  return [
    ['First marks · '+seq.slice(0,k).join(' → '),'Last marks · '+seq.slice(k).join(' → ')],
    ['Water enters from the west at top left. Bend it down.','Climb the middle column, then descend to the east outlet.'],
    ['Measure four litres in the larger vessel. Start with '+seq[0]+'.','Pour into the smaller vessel, empty it, then transfer the remainder.'],
    ['Rebuild the tower on '+ 'ABC'[s.puzzle?.goal[0]]+'. Begin with '+seq[0]+'.','Move the two small rings to the spare rod before shifting the largest.'],
    ['Light every seed. Each touch also flips its four direct neighbours.','First touch · Row '+(1+Math.floor(seq[0]/width))+', column '+(1+seq[0]%width)+'. Touch below dark seeds to clear each row.']
  ][run.journey.index]
}

export function useStone(run,target,sound,notify){
  const {rune:s,floor}=run.seals,{seal}=target
  const state=s.state
  if(target.kind==='tablet'&&seal!==s){
    const n=seal===floor?0:1
    state.clues|=1<<n
    sound.cue('rune')
    return notify(notes(run)[n]+' · '+(n?'Levers':'Floor')+' · '+seal.solution.join(' → ')+' · Catch · '+seal.latch,10)
  }
  if(s.solved)return notify('Mechanism restored')
  if(state.clues!==3)return notify('Seek gold lanterns in '+['the Guardian hall and Crystal chamber','the Crystal chamber','the Guardian hall'][state.clues])
  if(target.kind!=='button')return notify(notes(run).join('  '),10)
  if(target.key==='reset'){
    s.reset?.()
    state.progress=0
    sound.cue('lever')
    return notify('Mechanism reset')
  }
  const result=s.press(target.key)
  sound.cue(result)
  if(s.solved){sound.cue('door');return notify('Mechanism restored')}
  if(result==='wrong')return notify(s.puzzle?'Blocked move':'Wrong order · Sequence reset')
  notify(s.puzzle?'Move '+state.turns:target.key+' · '+state.progress+' / '+s.solution.length,1)
}
