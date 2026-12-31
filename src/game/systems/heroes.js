export const heroes=['Vanguard','Ranger','Valkyrie','Arcanist']
export function preference(){
  try{return heroes[localStorage.getItem('wayfarer')]?Number(localStorage.getItem('wayfarer')):0}catch{return 0}
}
