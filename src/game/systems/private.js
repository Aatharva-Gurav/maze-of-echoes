export const defaults={
  mode:'Competitive',maxPlayers:4,difficulty:'Standard',loss:30,ghosts:'Normal',
  reset:true,scaling:true,protection:5
}
export function settings(value){
  const out={}
  for(const key of Object.keys(defaults))out[key]=value?.[key]??defaults[key]
  const between=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max
  if(!['Competitive','Cooperative'].includes(out.mode)||!between(out.maxPlayers,1,4)||
    !['Beginner','Standard','Expert'].includes(out.difficulty)||!between(out.loss,0,100)||
    !['Off','Low','Normal','High'].includes(out.ghosts)||typeof out.reset!=='boolean'||
    typeof out.scaling!=='boolean'||!between(out.protection,1,15))throw Error('Invalid room settings')
  return out
}
export const spirits=['Scribe','Siren','Pyre','Rime','Thorn']
export const roles=['Wandering Spirit','Shadow Hunter','Fallen Warrior','False Guide']
export const guardians=['Archive Warden','Storm Gatekeeper','Ashen Warden','Frost Commander','Guardian of Echoes']
export const relics=['rune fragments','drain valves','fire seals','heat sources','forest shrines']

// Personal discoveries survive another player's crossing. Puzzle mechanisms are shared.
export function mission(w,p){
  const i=w.index,{rune,floor,lever}=w.run.seals
  if(!rune.solved)return 'Read the standing tablet and break the rune seal'
  if(i>=1&&!lever.solved)return ['','Restore drainage power','Cool the basalt','Light the hearths','Decode the grove'][i]+' · Seek the bronze levers in the crystal room'
  if((i===3||i===4)&&!floor.solved)return 'Decipher the floor stones in the guardian hall'
  if((i===1||i===3||i===4)&&!p.keys.has(1))return 'Search behind the bronze mechanism for the '+(i===3?'relic':'hidden key')
  if(i===4&&!p.keys.has(0))return 'Find the second key behind the floor seal'
  if(i===2&&!p.crossed&&w.run.hazards.traps.length)return 'Cross a trapped passage along its edge'
  const need=[3,2,3,3,3][i]
  if(p.found.size<need)return relics[i]+' · '+p.found.size+' / '+need+' · Follow gold light into dead ends and sealed rooms'
  return ''
}
