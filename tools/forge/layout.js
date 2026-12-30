import {writeFileSync} from 'node:fs'
const parts=[]
function place(id,x,y,z,yaw=0){parts.push({id,position:[x,y,z],yaw})}
for(let z=-15;z<=15;z+=6){
  for(let x=-9;x<=9;x+=6)place('engraved-floor',x,0,z)
  place('vault-roof',0,0,z)
  for(const s of [-1,1]){
    place('window-wall',12*s,0,z,-s*Math.PI/2)
    place('cluster-column',10*s,0,z)
    if(Math.abs(z)===9)place('broken-gallery',s*10.54,6,z,-s*Math.PI/2)
    if(Math.abs(z)===3)place('torn-standard',s*9.1,10,z,-s*Math.PI/2)
  }
}
for(const x of [-9,-3,3,9])place('window-wall',x,0,-18)
place('last-portal',0,0,-16)
for(const s of [-1,1]){
  place('bell-tower',9*s,0,18)
  place('broken-effigy',7*s,0,-14)
}
place('grand-entrance',0,0,18)
place('gable',0,15,-18)
place('gable',0,14.9,18,Math.PI)
place('processional-stairs',0,0,19)
writeFileSync('library/hall/assembly.json',JSON.stringify(parts,null,2)+'\n')
