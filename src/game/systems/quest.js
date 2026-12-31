const names=['Bind the Archive','Drain the Kingdom','Quench the Forge','Thaw the Citadel','Restore the Grove']
export function quest(run,index){
  const {floor,lever}=run.seals
  const route=index%2?[lever,floor]:[floor,lever]
  const sites=route.map(s=>({x:s.room.x*6+5,z:s.room.z*6,name:s===floor?'Guardian hall':'Crystal chamber',seal:s}))
  return {name:names[index],sites,progress:0}
}
export function objective(run,progress){
  const {sites}=run.quest
  if(!run.seals.rune.solved)return 'Read the tablet and break the entrance seal'
  const site=sites[progress]
  if(!site)return ''
  if(!site.seal.solved)return site.name+' · '+(site.seal===run.seals.floor?'Solve the floor stones':'Set the bronze levers')
  return site.name+' · Stand on the glowing circle east of center'
}
export function attune(run,progress,p){
  const site=run.quest.sites[progress]
  return !!site&&run.seals.rune.solved&&site.seal.solved&&Math.hypot(site.x-p.x,site.z-p.z)<1.05
}
