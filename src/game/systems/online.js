import {begin} from './campaign.js'
import {relics} from './private.js'

const wrapYaw=n=>Math.atan2(Math.sin(n),Math.cos(n))
const validKeys=new Set(['guard','release','attack','KeyR','Space','Digit1','Digit2','Digit3'])
export function onlineRun(lobby,packet,send,sound){
  const {index}=packet
  const run=begin(lobby.config.difficulty,lobby.seed,index,Array(index).fill(null))
  const {journey,seals}=run
  const fight=run.fight={}
  let latest=packet,sendAt=0
  Object.defineProperty(journey,'unlocked',{get:()=>latest.open})
  const transmit=msg=>send({...msg,index})
  run.online={
    send:transmit,
    get state(){return latest},
    receive(m){
      latest=m
      run.quest.progress=m.progress
      Object.assign(fight,m.fight,{hero:m.hero})
      journey.enemies=m.enemies
      Object.assign(run.pose,m.pose)
      run.collected.clear()
      m.found.forEach(id=>run.collected.add(id))
      seals.all.forEach((s,i)=>Object.assign(s.state,m.seals[i]))
      seals.chests.forEach((c,i)=>{
        c.discovered=m.chests[i][2]
        c.opened=m.chests[i][0]
        c.disabled=()=>!c.seal.solved||m.chests[i][1]
        c.lid=c.opened?1:0
      })
      run.hazards.traps.forEach((trap,i)=>{[trap.stage,trap.time]=m.traps[i]})
      for(const cue of m.cues)sound.cue(cue)
      run.ui.ttl=m.message?1:0
      run.ui.message=m.message
      run.online.goal=m.objective
      run.online.refresh?.()
      run.online.label=relics[index]
    },
    bind(world){
      world.atExit=()=>false
      world.input=(key,p,f,r)=>{
        if(key==='release')transmit({type:'move',x:0,z:0,yaw:wrapYaw(p.yaw),pitch:p.pitch})
        if(validKeys.has(key))transmit({type:'key',key,f,r})
      }
      world.step=(p,dt,x,z,sprint)=>{
        const now=performance.now()
        if(now>=sendAt){
          transmit({type:'move',x,z,sprint,yaw:wrapYaw(p.yaw),pitch:p.pitch})
          sendAt=now+40
        }
        const blend=Math.hypot(p.x-latest.pose.x,p.z-latest.pose.z)>1.4?1:1-Math.exp(-32*dt)
        p.x+=(latest.pose.x-p.x)*blend
        p.z+=(latest.pose.z-p.z)*blend
      }
      return {state:fight}
    }
  }

  run.online.receive(packet)
  return run
}
