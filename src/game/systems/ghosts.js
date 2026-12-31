import {center} from '../generation/grid.js'
import {roles,spirits} from './private.js'
export const frequencies={Off:Infinity,Low:95,Normal:55,High:27}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function haunt(w,party,dt,interval,sound,notify,hint){
    if(!w.run.seals.rune.solved||!party.length)return
    w.ghostIn-=dt
    const ghost=w.ghost
    if(ghost){
      ghost.life-=dt
      if(ghost.life<=0||!ghost.hp){w.ghost=null;return}
      const near=party.find(p=>distance(p.pose,ghost)<5)
      if(!ghost.spoke&&near){
        ghost.spoke=true
        sound(near).cue('whisper')
        notify(near,ghost.role===0?hint(near)||'The guardians wait beyond the hall':
          ghost.role===3?'A voice whispers · The entrance is the way out…':ghost.name)
      }
      if(ghost.role===0||ghost.role===3){
        const n=ghost.role===3?-1:1
        const x=ghost.x,z=ghost.z
        w.world.move(ghost,Math.sin(ghost.yaw)*dt*n,Math.cos(ghost.yaw)*dt*n)
        if(x===ghost.x&&z===ghost.z)ghost.yaw+=Math.PI/2
        if(ghost.role===3&&near&&Math.floor(ghost.life*2)!==Math.floor((ghost.life+dt)*2))sound(near).cue('footstep')
      }
      return
    }
    if(w.ghostIn>0)return
    const role=(w.cycle++ + w.index)%4
    const p=party[w.cycle%party.length]
    const {layout,seals}=w.run
    const source=role===2?seals.vaults[Math.floor(w.cycle/4)%2]:p.pose
    // Prefer the visible passage ahead, never the far side of a closed wall.
    const clear=q=>{
      if(distance(q,source)<3||distance(q,source)>14||w.world.blocked(q.x,q.z))return false
      if(role===2)return true
      for(let i=1;i<40;i++)if(w.world.blocked(source.x+(q.x-source.x)*i/40,source.z+(q.z-source.z)*i/40))return false
      return true
    }
    const rank=q=>distance(q,source)+(role===2?0:.75*((q.x-source.x)*Math.sin(p.pose.yaw)+(q.z-source.z)*Math.cos(p.pose.yaw)))
    const spot=layout.cells.map(c=>center(c.id,layout.size)).filter(clear).sort((a,b)=>rank(a)-rank(b))[0]
    w.ghostIn=interval
    if(!spot){w.cycle--;w.ghostIn=3;return}
    w.ghost={...spot,uid:`veil-${w.index}-${w.cycle}`,role,name:spirits[w.index]+' · '+roles[role],hp:42,max:42,
      life:role%3?32:15,damage:12+w.index,awake:true,attack:0,rest:0,stagger:0,
      yaw:Math.atan2(p.pose.x-spot.x,p.pose.z-spot.z)}
  }
