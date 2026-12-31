import {objective} from './quest.js'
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
  const i=w.index
  const task=objective(w.run,p.progress)
  if(task)return task
  if(i===2&&!p.crossed&&w.run.hazards.traps.length)return 'Cross a trapped passage along its edge'
  return ''
}
