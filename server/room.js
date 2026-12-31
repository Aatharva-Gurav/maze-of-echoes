import {attune} from '../src/game/systems/quest.js'
import {searchCache} from '../src/game/systems/seals.js'
import {randomUUID,randomInt} from 'node:crypto'
import {begin,pursuit} from '../src/game/systems/campaign.js'
import {createCombat} from '../src/game/systems/combat.js'
import {settings,mission,guardians} from '../src/game/systems/private.js'
import {fixtures,collision} from '../src/game/physics/dungeon.js'
import {cellAt,center} from '../src/game/generation/grid.js'
import {aim,useStone} from '../src/game/systems/altar.js'
import {createHazards} from '../src/game/systems/hazards.js'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const dt=.05
const notify=(p,text)=>{p.message=text;p.ttl=3}
const sound=p=>({cue:id=>{if(p.cues.length<5)p.cues.push(id)}})
const alive=p=>p.online&&!p.done&&p.fight.state.hp>0
const actor=p=>({playerId:p.id,hero:p.hero,sprint:!!p.move?.sprint,name:p.name,...p.pose,hp:p.fight.state.hp,max:100,slot:p.fight.state.slot,
  guard:p.fight.state.guard,attack:p.fight.state.attack,dodge:p.fight.state.dodge,shield:p.shield})
import {frequencies,haunt} from '../src/game/systems/ghosts.js'

export class Room{
  constructor(config,seed){
    this.config=settings(config)
    if(seed!=null&&(!Number.isInteger(seed)||seed<0||seed>4294967295))throw Error('Invalid seed')
    this.seed=seed??randomInt(4294967296)
    this.players=[]
    this.worlds=new Map()
    this.started=false
  }
  join(name,preferred){
    if(this.started)throw Error('Expedition already started')
    if(this.players.length>=this.config.maxPlayers)throw Error('This room is full')
    if(typeof name!=='string'||!name.trim()||name.length>18)throw Error('Choose a name up to 18 characters')
    const p={id:randomUUID(),token:randomUUID(),name:name.trim(),online:true,ready:false,loot:0,cues:[],ttl:0}
    p.hero=[preferred,0,1,2,3].filter(id=>Number.isInteger(id)&&id>=0&&id<4).find(id=>!this.players.some(other=>other.hero===id))
    this.players.push(p)
    return p
  }
  start(host){
    if(this.started||this.players[0]!==host||!this.players.every(p=>p.ready&&p.online))return
    this.started=true
    for(const p of this.players)this.spawn(p,0)
  }
  world(index){
    if(this.worlds.has(index))return this.worlds.get(index)
    const run=begin(this.config.difficulty,this.seed,index,Array(index).fill(null))
    const {layout,seals}=run
    for(const c of seals.chests)c.disabled=()=>!c.seal.solved
    const {boxes}=fixtures(layout)
    boxes.push(...seals.targets,...seals.gates,...seals.walls)
    const world=collision(layout,{boxes})
    const mobs=run.journey.enemies.slice()
    const boss=mobs.pop()
    boss.name=guardians[index]
    const w={index,run,boxes,world,mobs,boss,initial:mobs.map(e=>({...e})),drops:[],cycle:0,ghostIn:frequencies[this.config.ghosts]*.5,
      participants:new Set(),phase:'pending',clock:0}
    this.worlds.set(index,w)
    return w
  }
  spawn(p,index){
    if(index===5){p.done=true;return}
    const w=this.world(index)
    Object.assign(p,{index,progress:0,found:new Set(),keys:new Set(),crossed:false,route:pursuit(w.world,w.run.layout.size),
      hazards:createHazards(w.run.layout,w.run.seals.start),mistakes:0})
    this.revive(p)
  }
  revive(p){
    const w=this.world(p.index)
    p.pose={...w.run.seals.start}
    const seat=this.players.indexOf(p)
    const offset=[0,1.4,-1.4,2.8][seat]
    if(seat)p.pose.z+=1.9
    p.pose.x+=offset
    p.pose.yaw=Math.atan2(offset,seat?5.35:3.45)
    p.shield=this.config.protection
    p.move=null
    p.dead=0
    p.lastPlate=null
    p.traversal=null
    p.targets=[]
    p.fight=createCombat(sound(p).cue,w.world.blocked,{enemies:p.targets,world:{move:(player,dx,dz)=>{
        const old={x:player.x,z:player.z}
        w.world.move(player,dx,dz)
        if(w.world.atExit(player)&&!this.open(w,p))Object.assign(player,old)
      },speed:()=>p.hazards.speed},
      follow(){},targets:e=>e.target===p.id,hitPlayer:(id,damage)=>this.hit(p,id,damage)})
  }
  hit(a,id,damage){
    const v=this.players.find(q=>q.id===id)
    if(!v||v===a||!alive(a)||!alive(v)||v.index!==a.index||v.shield||this.config.mode!=='Competitive')return
    const s=v.fight.state
    if(s.dodge>.06)return
    const {yaw,x,z}=v.pose
    if(s.guard&&s.energy>=12&&((x-a.pose.x)*Math.sin(yaw)+(z-a.pose.z)*Math.cos(yaw))>.45*distance(a.pose,v.pose)){
      s.energy-=12
      sound(v).cue('clang')
      return
    }
    s.hp=Math.max(0,s.hp-damage)
    s.flash=.34
    a.fight.state.impact=.21
    sound(v).cue('hit')
    notify(v,a.name+' · −'+damage+' HP')
    if(!s.hp){
      const amount=Math.floor(v.loot*this.config.loss/100)
      v.loot-=amount
      if(amount)this.world(v.index).drops.push({x,z,amount,id:randomUUID()})
      notify(a,v.name+' fell · '+amount+' gold dropped')
    }
  }
  input(p,m){
    if(!this.started||!alive(p)||m.index!==p.index)return
    const w=this.world(p.index),{seals}=w.run
    if(m.type==='move'){
      if(![m.x,m.z,m.yaw,m.pitch].every(v=>Number.isFinite(v)&&Math.abs(v)<100))return
      const n=Math.max(1,Math.hypot(m.x,m.z))
      p.move={x:m.x/n,z:m.z/n,sprint:m.sprint===true,life:6}
      p.pose.yaw=m.yaw
      p.pose.pitch=Math.max(-1.45,Math.min(1.45,m.pitch))
    }
    if(m.type==='key'&&['guard','release','attack','KeyR','Space','Digit1','Digit2','Digit3'].includes(m.key)){
      if(m.key==='attack')p.shield=0
      p.fight.input(m.key,p.pose,Math.sign(Number(m.f))||0,Math.sign(Number(m.r))||0)
    }
    if(m.type!=='use')return
    if(Number.isFinite(m.yaw)&&Number.isFinite(m.pitch)&&Math.abs(m.pitch)<=1.45){
      p.pose.yaw=m.yaw
      p.pose.pitch=m.pitch
    }
    const t=aim(w.run,p.pose,w.boxes)
    if(!t)return
    if(t.kind==='chest'){
      const id=seals.chests.indexOf(t)
      if(p.keys.has(id))return
      if(!t.discovered){
        const found=searchCache(t,p.pose)
        sound(p).cue(found?'lever':'wrong')
        return notify(p,found?'A catch releases · Open the chest':'Aim at the carving named on the tablet')
      }
      p.keys.add(id)
      if(!t.opened){p.loot+=250;t.opened=true;sound(p).cue('reward');notify(p,'Vault opened · +250 gold')}
      else notify(p,'You recovered the mission item')
    }
    else if(t.kind==='lever')this.press(p,t.seal,t.name)
    else useStone(w.run,t,sound(p),(message,ttl=3)=>Object.assign(p,{message,ttl}))
  }
  press(p,seal,name){
    if(seal.solved)return
    const result=seal.press(name)
    sound(p).cue(result)
    if(seal.puzzle)return notify(p,seal.solved?'Mechanism restored':result==='wrong'?'That move is blocked':'Move '+seal.state.turns)
    if(result==='wrong')p.mistakes++
    notify(p,result==='wrong'?(p.mistakes>=2?'Begin with '+seal.solution[0]+(p.mistakes>=4?' then '+seal.solution[1]:''):'Wrong order · read the tablet'):
      seal.solved?'Seal broken':name+' · '+seal.state.progress+' / '+seal.solution.length)
  }
  encounter(w,party){
    const {layout}=w.run
    if(w.phase==='active'){
      if(w.mobs.filter(e=>e.warden).every(e=>!e.hp))w.phase='open'
      return
    }
    if(w.phase==='open')return
    for(const p of party)if(!mission(w,p)&&layout.grid[cellAt(p.pose,layout.size)]===layout.rooms[1].id){
      w.participants.add(p.id)
      if(w.phase==='pending'){w.phase='forming';w.clock=5}
    }
    if(w.phase!=='forming'||(w.clock-=dt)>0)return
    w.phase='active'
    const count=this.config.scaling?w.participants.size:1
    const spots=[0,-3,3,-5]
    for(let i=0;i<count;i++)w.mobs.push({...w.boss,uid:randomUUID(),x:w.boss.x+spots[i],awake:true})
  }
  ghosts(w,party){
    haunt(w,party,dt,frequencies[this.config.ghosts],sound,notify,p=>mission(w,p))
  }
  step(){
    if(!this.started)return
    for(const w of [...this.worlds.values()]){
      const members=this.players.filter(p=>p.online&&!p.done&&p.index===w.index)
      if(!members.length)continue
      for(const p of members){
        if(!alive(p)&&(p.dead+=dt)>=3)this.revive(p)
        p.ttl=Math.max(0,p.ttl-dt)
        p.shield=Math.max(0,p.shield-dt)
      }
      const party=members.filter(alive)
      const {seals,layout}=w.run
      for(const seal of seals.all)seal.advance(dt)
      this.encounter(w,party)
      this.ghosts(w,party)
      const enemies=w.mobs.filter(e=>e.hp)
      if([1,2].includes(w.ghost?.role))enemies.push(w.ghost)
      const explorers=party.filter(p=>layout.grid[cellAt(p.pose,layout.size)]!==layout.rooms[0].id)
      for(const e of enemies){
        let candidates=!e.warden&&explorers.length?explorers:party
        if(e.role===1)candidates=party.filter(p=>!party.some(q=>q!==p&&distance(q.pose,p.pose)<7))
        if(e.role===2)candidates=party.filter(p=>distance(p.pose,e)<7)
        const nearest=candidates.slice().sort((a,b)=>distance(a.pose,e)-distance(b.pose,e))[0]
        e.target=nearest?.id
        if(nearest&&(explorers.length||e.hp<e.max))e.awake=true
      }
      for(const p of party){
        if(!alive(p))continue
        const pack=enemies.filter(e=>e.target===p.id&&e.awake)
        if(pack.length)p.route(p.pose,dt,pack)
        p.targets.length=0
        p.targets.push(...enemies.filter(e=>e.role==null||e.target))
        if(this.config.mode==='Competitive')p.targets.push(...party.filter(q=>q!==p&&alive(q)&&!q.shield).map(actor))
        const move=p.move&&p.move.life>0?p.move:null
        if(move)move.life--
        const hp=p.fight.state.hp
        p.fight.step(p.pose,dt,move?.x??0,move?.z??0,move?.sprint)
        if(p.shield>0&&p.fight.state.hp<hp){
          p.fight.state.hp=hp
          p.fight.state.flash=p.fight.state.chill=0
        }
        if(!alive(p))continue
        p.hazards.update(p.pose,dt,sound(p),msg=>notify(p,msg))
        if(attune(w.run,p.progress,p.pose)){
          p.progress++
          sound(p).cue('reward')
          notify(p,p.progress===w.run.quest.sites.length?'Shrines restored':'Objective complete')
        }
        const id=cellAt(p.pose,layout.size)
        const trap=p.hazards.traps.find(t=>t.id===id)
        if(trap){
          const along=trap.east?p.pose.x-trap.x:p.pose.z-trap.z
          if(!p.traversal||p.traversal.id!==id)p.traversal={id,side:Math.sign(along)}
          if(along*p.traversal.side < -1.7)p.crossed=true
        }else p.traversal=null
        if(layout.shards.includes(id)&&!p.found.has(id)&&distance(center(id,layout.size),p.pose)<1.34){
          p.found.add(id);sound(p).cue('reward')
        }
        const plate=seals.plates.find(t=>Math.abs(t.x-p.pose.x)<.81&&Math.abs(t.z-p.pose.z)<.81)
        if(plate&&p.lastPlate!==plate)this.press(p,plate.seal,plate.name)
        p.lastPlate=plate
        w.drops=w.drops.filter(d=>{
          if(distance(d,p.pose)>1.15)return true
          p.loot+=d.amount;notify(p,'Recovered '+d.amount+' gold');return false
        })
        if(this.open(w,p)&&w.world.atExit(p.pose)){
          if(this.config.reset){
            w.mobs=w.initial.map(e=>({...e}))
            w.participants.clear()
            w.phase='pending'
          }
          this.spawn(p,w.index+1)
        }
      }
    }
  }
  open(w,p){return !mission(w,p)&&w.phase==='open'&&w.mobs.every(e=>!e.hp)}
  snapshot(p){
    if(p.done)return {type:'escaped',loot:p.loot}
    const w=this.world(p.index),s=p.fight.state
    const {enemy,enemies,...fight}=s
    const objective=mission(w,p)||(w.phase==='forming'?'Gathering guardians · '+Math.ceil(w.clock)+'s':
      w.phase==='pending'?'Seek the portal chamber':this.open(w,p)?'Enter the portal · No return':
      w.phase==='active'?'Defeat '+w.mobs.filter(e=>e.warden&&e.hp).length+' × '+guardians[w.index]:'Defeat the remaining hunters')
    return {type:'state',progress:p.progress,hero:p.hero,index:p.index,pose:p.pose,shield:p.shield,loot:p.loot,objective,open:this.open(w,p),
      message:p.ttl?p.message:'',cues:p.cues.splice(0),found:[...p.found],drops:w.drops,ghost:w.ghost,
      enemies:w.mobs,party:this.players.filter(q=>q!==p&&!q.done&&q.online&&q.index===p.index).map(actor),
      fight:{...fight,enemy:enemy?{name:enemy.name,hp:enemy.hp,max:enemy.max,attack:enemy.attack,slam:enemy.slam,impactAt:enemy.impactAt}:{hp:0,max:1}},
      seals:w.run.seals.all.map(a=>a.state),chests:w.run.seals.chests.map((c,i)=>[c.opened,p.keys.has(i),c.discovered]),
      alert:p.hazards.alert,traps:p.hazards.traps.map(t=>[t.stage,t.time])}
  }
}
