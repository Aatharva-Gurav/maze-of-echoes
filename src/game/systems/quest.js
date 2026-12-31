import {controls} from './altar.js'
import {install} from './instruments.js'
const names=['Bind the Archive','Drain the Kingdom','Quench the Forge','Thaw the Citadel','Restore the Grove']
export function quest(run,index){
  install(run,index)
  const {floor,lever,rune}=run.seals
  run.buttons=controls(run,index)
  run.seals.gates=run.seals.gates.filter(g=>g.seal!==rune)
  rune.state.clues=0
  run.seals.targets[0].prompt='Inspect the altar'
  run.seals.targets[1].prompt='Recall the inscriptions'
  const secret=run.layout.rooms.find(r=>r.type==='Secret')
  const hall=floor.room,well=lever.room
  const site=(room,x,z,name,seal=rune)=>({x:room.x*6+x,z:room.z*6+z,name,seal})
  const sites=[
    [site(hall,5,0,'Bind the record in the Guardian hall',floor)],
    [site(well,5,0,'Release the sluice in the Crystal chamber',lever)],
    [site(hall,-5,0,'Vent the western forge in the Guardian hall'),site(well,5,0,'Cool the eastern kiln in the Crystal chamber')],
    [site(well,-5,0,'Light the west beacon in the Crystal chamber'),site(hall,5,0,'Light the east beacon in the Guardian hall'),site(run.layout.rooms[1],4,0,'Light the east beacon by the exit')],
    [site(well,5,0,'Water the roots in the Crystal chamber'),site(hall,-5,0,'Break the curse in the Guardian hall',floor),site(secret,-3,0,'Plant the heartseed in the northwest secret chamber',floor)]
  ][index]
  return {name:names[index],sites,progress:0}
}
export function objective(run,progress){
  const {sites}=run.quest
  const {rune,floor}=run.seals
  if(!rune.solved)return ['Find lantern stones · Guardian hall & Crystal chamber','Find the Crystal chamber lantern','Find the Guardian hall lantern','Entrance altar · Aim at a plate and press E'][rune.state.clues]
  const site=sites[progress]
  if(!site)return ''
  if(!site.seal.solved)return site.seal===floor?'Guardian hall · Solve the floor stones':'Crystal chamber · Set the bronze levers'
  return site.name+' · Enter the lit ring'
}
export function attune(run,progress,p){
  const site=run.quest.sites[progress]
  return !!site&&run.seals.rune.solved&&site.seal.solved&&Math.hypot(site.x-p.x,site.z-p.z)<1.05
}
