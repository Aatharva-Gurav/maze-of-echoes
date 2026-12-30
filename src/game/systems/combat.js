import { blocked, move, start, atExit } from '../physics/level.js'

export const weapons=[
  {id:'sword',name:'Ancient sword',damage:26,cost:18,range:2.32,hit:.22,duration:.58,cue:'slash'},
  {id:'greatsword',name:'Guardian greatsword',damage:54,cost:35,range:2.89,hit:.5,duration:1.12,cue:'cleave'},
  {id:'staff',name:'Echo staff',damage:21,cost:21,range:10,hit:.26,duration:.93,cue:'pulse'},
]
export function createCombat(cue=()=>{},obstacle=blocked,arena=null) {
  let enemy=arena?.enemies[0]??{x:0,z:7.5,hp:120,max:120,attack:0,rest:0,stagger:0,yaw:0}
  const enemies=arena?.enemies??[enemy]
  const state={hp:100,max:100,energy:100,capacity:100,tonics:3,slot:0,enemy,enemies,
    guard:false,attack:0,dodge:0,heal:0,wait:0,flash:0,impact:0,feedback:'',notice:0}
  const s=state
  let applied=false,evadeX=0,evadeZ=0
  const distance=p=>Math.hypot(p.x-enemy.x,p.z-enemy.z)
  function visible(p) {
    const steps=Math.ceil(distance(p)/.08)
    for(let i=1;i<steps;i++){
      const t=i/steps
      if(obstacle(p.x+(enemy.x-p.x)*t,p.z+(enemy.z-p.z)*t))return false
    }
    return true
  }
  function facing(p){
    return ((p.x-enemy.x)*Math.sin(p.yaw)+(p.z-enemy.z)*Math.cos(p.yaw))/distance(p)
  }
  function notify(text){
    s.notice=.85
    s.feedback=text
  }
  function spend(cost) {
    if(s.energy<cost){notify('Recover stamina');return false}
    s.energy-=cost
    s.wait=.64
    return true
  }
  function input(key,p,forward=0,right=0){
    if(!s.hp)return
    if(key==='release'){s.guard=false;return}
    if(s.attack||s.heal||s.dodge)return
    if(key==='guard'){s.guard=s.energy>=12;return}
    if(s.guard)return
    if(/^Digit[123]$/.test(key)){
      s.slot=Number(key.at(-1))-1
      cue('equip')
    } else if(key==='attack'){
      const w=weapons[s.slot]
      if(!spend(w.cost))return
      s.attack=w.duration
      applied=false
      cue(w.cue)
    } else if(key==='Space'&&spend(25)){
      if(!forward&&!right)forward=-1
      const f=1/Math.hypot(forward,right)
      evadeX=(right*Math.cos(p.yaw)-forward*Math.sin(p.yaw))*f
      evadeZ=-(forward*Math.cos(p.yaw)+right*Math.sin(p.yaw))*f
      s.dodge=.37
      cue('evade')
    } else if(key==='KeyR'){
      if(!s.tonics)return notify('No tonics left')
      if(s.hp===s.max)return notify('Health full')
      s.heal=.74
      cue('drink')
    }
  }
  function step(p,dt,dx,dz,sprint){
    if(!s.hp)return
    for(const key of ['notice','wait','flash','impact'])s[key]=Math.max(0,s[key]-dt)
    if(s.dodge){
      const amount=Math.min(dt,s.dodge)*6.2
      dx=evadeX*amount
      dz=evadeZ*amount
      s.dodge=Math.max(0,s.dodge-dt)
    }else{
      const rush=sprint&&(dx||dz)&&!s.attack&&!s.guard&&!s.heal&&s.energy>=dt*20
      if(rush){s.energy-=dt*20;s.wait=.48}
      const speed=rush?5.4:s.guard||s.heal?1.64:s.attack?2.3:3.2
      dx*=speed*dt
      dz*=speed*dt
    }
    const last={x:p.x,z:p.z}
    const slow=arena?.world.speed?.()??1
    const advance=arena?.world.move??move
    advance(p,dx*slow,dz*slow)
    for(const e of enemies){
      const gap=q=>Math.hypot(q.x-e.x,q.z-e.z)
      if(e.hp&&gap(p)<(e.boss?1.4:.92)&&gap(p)<gap(last))Object.assign(p,last)
    }
    arena?.follow(p,dt)
    if(!s.wait&&!s.guard)s.energy=Math.min(s.capacity,s.energy+dt*26)
    if(s.heal){
      s.heal=Math.max(0,s.heal-dt)
      if(!s.heal){
        s.tonics--
        s.hp=Math.min(s.max,s.hp+45)
        notify('Health restored')
      }
    }
    const ranked=enemies.filter(e=>e.hp).sort((a,b)=>
      Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))
    s.enemy=ranked[0]??enemies.at(-1)
    s.near=ranked.length>0&&Math.hypot(s.enemy.x-p.x,s.enemy.z-p.z)<12
    if(s.attack){
      const w=weapons[s.slot]
      s.attack=Math.max(0,s.attack-dt)
      if(!applied&&w.duration-s.attack>=w.hit){
        applied=true
        for(enemy of ranked){
        const range=distance(p)
        const aimY=1.65+Math.tan(p.pitch)*range
        const aimed=s.slot===2?facing(p)>(enemy.boss?.974:.99)&&aimY>0&&aimY<(enemy.boss?3.85:2.1):facing(p)>.69&&aimY>-.81&&aimY<2.86
        if(enemy.hp&&range<=w.range&&aimed&&visible(p)){
          s.enemy=enemy
          enemy.hp=Math.max(0,enemy.hp-w.damage)
          s.impact=.21
          cue(enemy.hp?'clang':'collapse')
          if(!enemy.attack||(!enemy.boss&&s.slot===1)||!enemy.hp){
            enemy.stagger=.4
            enemy.attack=0
          }
          break
        }
        }
      }
    }
    for(enemy of ranked)if(enemy.hp&&s.hp)respond(p,dt)
  }
  function respond(p,dt){
    const range=distance(p)
    enemy.rest=Math.max(0,enemy.rest-dt)
    enemy.stagger=Math.max(0,enemy.stagger-dt)
    if(!enemy.attack&&!enemy.moving)enemy.yaw=Math.atan2(p.x-enemy.x,p.z-enemy.z)
    if(enemy.attack){
      enemy.attack=Math.max(0,enemy.attack-dt)
      const arc=((p.x-enemy.x)*Math.sin(enemy.yaw)+(p.z-enemy.z)*Math.cos(enemy.yaw))/range
      if(!enemy.contact&&enemy.attack<=(enemy.impactAt??.54)){
        enemy.contact=true
        if(range<=(enemy.reach??2.57)&&(enemy.slam||arc>.35)&&visible(p)&&s.dodge<=.06){
          if(s.guard&&facing(p)>.45&&spend(enemy.boss?22:12)){
            notify('Blocked')
            cue('clang')
            if(s.energy<12)s.guard=false
          }else{
            s.hp=Math.max(0,s.hp-(enemy.damage??25))
            s.flash=.34
            cue('hit')
          }
        }
      }
      if(!enemy.attack)enemy.rest=enemy.boss&&enemy.hp<=enemy.max/2?.48:.89
    }else if(!enemy.rest&&!enemy.stagger&&range<(enemy.boss?3.85:2.42)&&visible(p)){
      enemy.attack=1.15
      enemy.contact=false
      if(enemy.boss){
        enemy.cycle=(enemy.cycle??0)+1
        enemy.slam=enemy.cycle%2===0
        enemy.attack=enemy.slam?2.1:1.83
        enemy.impactAt=enemy.attack*.43
        enemy.reach=enemy.slam?5.7:4.1
        enemy.damage=enemy.slam?40:30
      }
      cue('warning')
    }
  }
  return {state,step,input,start:{...start,pitch:-.111},atExit:p=>s.hp>0&&atExit(p)}
}
