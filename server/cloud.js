import {randomBytes,randomUUID} from 'node:crypto'
import {Room} from './room.js'
import {checkpoint,restore} from './checkpoint.js'

export class RequestError extends Error{}
function check(ok,message='Invalid request'){if(!ok)throw new RequestError(message)}
const validKey=['guard','release','attack','KeyR','Space','Digit1','Digit2','Digit3']
const angle=n=>Number.isFinite(n)&&Math.abs(n)<100
const wrapYaw=n=>Math.atan2(Math.sin(n),Math.cos(n))
const round=n=>Math.round(n*1000)/1000
function validate(m){
  check(m&&Number.isInteger(m.index)&&m.index>=0&&m.index<5)
  const {type,index,x,z,sprint,yaw,pitch,key,f,r}=m
  if(type==='key'){
    check(validKey.includes(key)&&[f??0,r??0].every(angle))
    return {type,index,key,f,r}
  }
  check(Number.isFinite(yaw)&&Math.abs(yaw)<1e6&&angle(pitch)&&Math.abs(pitch)<=1.45)
  const normalizedYaw=wrapYaw(yaw)
  if(type==='use')return {type,index,yaw:normalizedYaw,pitch}
  check(type==='move'&&angle(x)&&angle(z))
  return {type,index,x,z,sprint:sprint===true,yaw:normalizedYaw,pitch}
}
function packet(room,p,row,session){
  const {topic_id,code,version}=row
  const players=room.players.map(({id,name,hero,online,ready})=>({id,name,hero,online,ready}))
  const lobby={type:'lobby',id:p.id,token:session,code,players,started:room.started,seed:room.seed,config:room.config}
  return {topic:'maze:'+topic_id,version:Number(version),lobby,state:room.started?room.snapshot(p):null}
}

// DB time and the row lock, never caller timestamps, determine elapsed simulation time.
export async function handle(query,uid,m,hz=5){
  check(m&&['create','join','resume','sync','leave'].includes(m.type))
  const hello=['create','join','resume'].includes(m.type)
  const [{ms}]=await query('select floor(extract(epoch from clock_timestamp())*1000)::bigint ms')
  const now=Number(ms)
  const limit=hello?10:24
  const result=await query(`insert into maze.rate_limits values($1,$2,$3,1)
    on conflict(uid,kind) do update set window_start=excluded.window_start,
    requests=case when maze.rate_limits.window_start=excluded.window_start then maze.rate_limits.requests+1 else 1 end
    returning requests`,[uid,hello?'access':'input',Math.floor(now/(hello?60000:1000))])
  if(result[0].requests>limit)return {error:'Slow down and retry shortly',status:429}
  // Denied guesses must commit the rate counter too.
  await query('savepoint action')
  try{return await transact(query,uid,m,hz,now,hello)}
  catch(e){
    if(!(e instanceof RequestError))throw e
    await query('rollback to savepoint action')
    return {error:e.message,status:400}
  }
}

async function transact(q,uid,m,hz,now,hello){
  const create=m.type==='create'
  const code=create?randomBytes(4).toString('hex').toUpperCase():m.code
  check(typeof code==='string'&&/^[A-F0-9]{8}$/.test(code),'Invalid room code')
  let room,row
  if(create){
    try{room=new Room(m.config,m.seed)}catch{throw new RequestError('Invalid room settings')}
    // Explicit text casts keep serialized JSON from being JSON-encoded twice by drivers.
    ;[row]=await q('insert into maze.rooms(code,tick_ms,state) values($1,$2,$3::text::jsonb) returning *',[code,now,JSON.stringify(checkpoint(room))])
  }else{
    ;[row]=await q('select * from maze.rooms where code=$1 and expires_at>now() for update',[code])
    check(row,'Room unavailable')
    room=restore(row.state)
  }
  const id=row.id
  let sessions=await q('select * from maze.player_sessions where room_id=$1',[id])
  let changed=hello
  if(!room.started){
    let rotated=false
    for(const s of sessions){
      if(s.uid===uid||now-s.last_ms<=120000)continue
      room.players=room.players.filter(v=>v.id!==s.uid)
      await q('delete from maze.room_members where room_id=$1 and uid=$2',[id,s.uid])
      changed=true
      rotated=true
    }
    if(rotated){
      sessions=sessions.filter(s=>room.players.some(v=>v.id===s.uid))
      ;[row]=await q('update maze.rooms set topic_id=gen_random_uuid() where id=$1 returning *',[id])
    }
  }
  const current=sessions.find(s=>s.uid===uid)
  let p=room.players.find(v=>v.id===uid)
  const session=hello?randomUUID():m.token
  const elapsed=Math.max(0,now-Number(row.tick_ms))
  const due=elapsed>=1000/hz
  const commands=m.inputs??[]
  check(Array.isArray(commands)&&commands.length<=12)
  const inputs=commands.map(validate)
  if(hello){
    if(p)check(current,'Seat unavailable')
    else{
      check(m.type!=='resume','Seat unavailable')
      try{p=room.join(m.name,m.hero)}catch(e){throw new RequestError(e.message)}
      p.id=uid
      await q(`insert into maze.player_profiles(uid,display_name) values($1,$2)
        on conflict(uid) do update set display_name=excluded.display_name`,[uid,p.name])
      const seats=await q('select seat from maze.room_members where room_id=$1',[id])
      await q('insert into maze.room_members values($1,$2,$3)',[id,uid,[0,1,2,3].find(i=>!seats.some(s=>s.seat===i))])
    }
    await q(`insert into maze.player_sessions(room_id,uid,session_id,last_ms) values($1,$2,$3,$4)
      on conflict(room_id,uid) do update set session_id=excluded.session_id,last_ms=excluded.last_ms,seq=0,pending='[]'`,[id,uid,session,now])
  }else{
    check(p&&current&&current.session_id===session,'Reconnect to reclaim your seat')
    check(Number.isSafeInteger(m.seq)&&m.seq>0,'Invalid sequence')
    if(m.seq<=Number(current.seq))return packet(room,p,row,session)
    check(m.seq===Number(current.seq)+1,'Reconnect to resync')
    current.pending.push(...inputs)
    check(current.pending.length<=36,'Input queue full')
    await q('update maze.player_sessions set seq=$3,last_ms=$4,pending=$5::text::jsonb where room_id=$1 and uid=$2',
      [id,uid,m.seq,now,JSON.stringify(current.pending)])
    if(m.type==='leave'){
      room.players=room.players.filter(v=>v!==p)
      await q('delete from maze.room_members where room_id=$1 and uid=$2',[id,uid])
      if(!room.players.length)await q('delete from maze.rooms where id=$1',[id])
      else await q('update maze.rooms set state=$2::text::jsonb,version=version+1,topic_id=gen_random_uuid() where id=$1',[id,JSON.stringify(checkpoint(room))])
      return {left:true}
    }
  }
  for(const s of sessions){
    if(hello&&s.uid===uid)continue
    const v=room.players.find(v=>v.id===s.uid)
    if(!v)continue
    if(v.online&&now-s.last_ms>12000){
      v.online=false;v.move=null;s.pending=[];changed=true
      if(!room.started)v.ready=false
    }
  }
  if(!p.online){changed=true;p.online=true}
  if(!room.started&&m.action){
    check(['ready','start'].includes(m.action))
    if(m.action==='ready')p.ready=!p.ready
    else room.start(p)
    changed=true
  }
  let tick=Number(row.tick_ms)
  if(row.state.started&&due){
    // Hold inputs for a bounded interval. Catch up at most half a second.
    const active=sessions.some(s=>now-s.last_ms<=12000)
    const steps=active?Math.min(10,Math.floor(elapsed/50)):0
    for(let i=0;i<steps;i++)room.step()
    for(const s of sessions){
      const v=room.players.find(v=>v.id===s.uid)
      if(!v||!v.online||v.done||now-s.last_ms>1200||hello&&v===p)continue
      for(const cmd of s.pending){
        room.input(v,cmd)
        if(cmd.type==='move'&&v.move)v.move.life=Math.ceil(20/hz)+3
      }
      v.cues=v.cues.slice(-24)
    }
    await q("update maze.player_sessions set pending='[]' where room_id=$1 and pending<>'[]'::jsonb",[id])
    tick=now-elapsed%50
    changed=true
  }else if(!room.started||!row.state.started)tick=now
  const reply=packet(room,p,row,session)
  if(changed){
    const doc=JSON.stringify(checkpoint(room))
    const project=hello||now-row.projected_ms>=5000||room.players.some((v,i)=>v.done!==row.state.players[i]?.done||v.index!==row.state.players[i]?.index||v.loot!==row.state.players[i]?.loot)
    await q('update maze.rooms set state=$2::text::jsonb,tick_ms=$3,version=version+1,projected_ms=$4 where id=$1',[id,doc,tick,project?now:row.projected_ms])
    if(project)await q('select maze.project($1,$2::text::jsonb)',[id,doc])
    reply.version++
    const poses=room.players.filter(v=>room.started&&v.online&&!v.done).map(v=>[v.id,v.index,round(v.pose.x),round(v.pose.z),round(v.pose.yaw),round(v.fight.state.attack),v.fight.state.guard])
    // Broadcast is a best-effort visual fast path; keep lobby operations independent and guard the transaction.
    if(room.started&&poses.length){
      await q('savepoint frame')
      try{
        await q("select realtime.send($1::text::jsonb,'frame',$2,true)",[JSON.stringify({version:reply.version,poses}),reply.topic])
        await q('release savepoint frame')
      }catch(e){
        await q('rollback to savepoint frame')
        console.warn('Realtime frame broadcast skipped',e?.code??e?.name)
      }
    }
  }
  if(!hello&&!changed&&reply.state)reply.state.cues=[]
  return reply
}
