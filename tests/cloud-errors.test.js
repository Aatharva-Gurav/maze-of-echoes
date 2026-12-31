import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {classifyAuthError,classifyResponseError,classifyTransportError} from '../src/game/systems/cloud.js'
import {onlineRun} from '../src/game/systems/online.js'
import {handle} from '../server/cloud.js'
import {Room} from '../server/room.js'

test('client error classification gives actionable messages without discarding status or hiding SPA fallback',()=>{
  const disabled=classifyAuthError({code:'anonymous_provider_disabled',message:'Anonymous sign-ins are disabled'})
  assert.equal(disabled.category,'auth_config')
  assert.equal(disabled.retryable,false)

  const authRate=classifyAuthError({status:429,message:'rate limit exceeded'})
  assert.equal(authRate.category,'rate_limit')
  assert.equal(authRate.retryable,true)

  const authKey=classifyAuthError({status:401,message:'Invalid API key'})
  assert.equal(authKey.category,'config')
  assert.equal(authKey.retryable,false)

  const spa=classifyResponseError({status:200,contentType:'text/html; charset=utf-8',rawText:'<!doctype html><html>'})
  assert.equal(spa.code,'spa_fallback')
  assert.equal(spa.retryable,false)
  assert.match(spa.message,/HTML instead of JSON/)

  const notFound=classifyResponseError({status:404,contentType:'text/html',rawText:'Not Found'})
  assert.equal(notFound.category,'routing')
  assert.equal(notFound.retryable,false)
  assert.match(notFound.message,/404/)

  const unauth=classifyResponseError({status:401,contentType:'application/json',body:{error:'Session expired',code:'auth_expired'}})
  assert.equal(unauth.category,'auth')
  assert.equal(unauth.retryable,false)
  assert.match(unauth.message,/401/)

  const cfg=classifyResponseError({status:503,contentType:'application/json',body:{error:'Multiplayer configuration is incomplete',code:'config_missing',retryable:false}})
  assert.equal(cfg.category,'config')
  assert.equal(cfg.retryable,false)

  const schema=classifyResponseError({status:503,contentType:'application/json',body:{error:'Multiplayer database migrations have not been applied.',code:'db_schema_missing',retryable:false}})
  assert.equal(schema.category,'database')
  assert.equal(schema.retryable,false)

  const busy=classifyResponseError({status:503,contentType:'application/json',body:{error:'Room is busy.',code:'db_busy',retryable:true}})
  assert.equal(busy.category,'database')
  assert.equal(busy.retryable,true)

  const limited=classifyResponseError({status:429,contentType:'application/json',body:{error:'Slow down'},retryAfter:'2'})
  assert.equal(limited.category,'rate_limit')
  assert.equal(limited.retryable,true)
  assert.equal(limited.retryAfterMs,2000)

  const timeout=classifyTransportError(Object.assign(new Error('timed out'),{name:'TimeoutError'}))
  assert.equal(timeout.category,'timeout')
  assert.equal(timeout.unknownOutcome,true)

  const net=classifyTransportError(new TypeError('Failed to fetch'))
  assert.equal(net.category,'network')
  assert.equal(net.retryable,true)
  assert.equal(net.unknownOutcome,false)
})

test('lobby skips realtime.send, failed broadcast does not abort gameplay ticks, and wrapped yaw is accepted',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
    create schema realtime; create table realtime.messages(extension text);
    alter table realtime.messages enable row level security;
    grant usage on schema realtime to authenticated;
    grant select,insert on realtime.messages to authenticated;
    create function realtime.topic() returns text language sql as $$select current_setting('test.topic')$$;
    create table frames(packet jsonb);
    create function realtime.send(jsonb,text,text,boolean) returns void language plpgsql as $$
    begin
      if current_setting('test.fail_send',true)='on' then raise exception 'broadcast unavailable'; end if;
      insert into frames values($1);
    end $$;
  `)
  for(const file of ['202612310001_maze','202612310002_projection']){
    const sql=await readFile(new URL('../supabase/migrations/'+file+'.sql',import.meta.url),'utf8')
    await db.exec(sql)
  }
  const host=randomUUID()
  await db.query('insert into auth.users values($1)',[host])
  let clock=Date.now()
  const call=m=>db.transaction(tx=>handle(async(text,args)=>text.startsWith('select floor(')
    ?[{ms:clock}]:(await tx.query(text,args)).rows,host,m))

  // Lobby create/join/ready must not emit empty broadcast frames.
  await db.exec("set test.fail_send='on'")
  const created=await call({type:'create',seed:42,name:'Host'})
  assert.equal(created.lobby.players.length,1)
  assert.equal((await db.query('select * from frames')).rows.length,0)

  const ready=await call({type:'sync',code:created.lobby.code,token:created.lobby.token,seq:1,action:'ready'})
  assert.equal(ready.lobby.players[0].ready,true)

  const started=await call({type:'sync',code:created.lobby.code,token:created.lobby.token,seq:2,action:'start'})
  assert.equal(started.lobby.started,true)

  // Large finite yaw (> 100 rad) from keyboard turning must not kick the player out.
  clock+=250
  const moved=await call({
    type:'sync',code:created.lobby.code,token:created.lobby.token,seq:3,
    inputs:[{type:'move',index:0,x:0,z:0,yaw:125.6637,pitch:0}]
  })
  assert.ok(!moved.error,'Expected large finite yaw to be normalized and accepted, got: '+moved.error)
  assert.ok(Math.abs(moved.state.pose.yaw)<=Math.PI+0.001)

  // Even when realtime.send threw, the authoritative room state update succeeded.
  const roomRows=(await db.query('select version from maze.rooms where code=$1',[created.lobby.code])).rows
  assert.equal(Number(roomRows[0].version),moved.version)
})

test('onlineRun only transmits server-accepted action keys so WASD and map keys do not disconnect',()=>{
  const room=new Room({},131)
  const host=room.join('Host')
  host.ready=true
  room.start(host)
  const packet=room.snapshot(host)
  const sent=[]
  const lobby={config:room.config,seed:room.seed}
  const run=onlineRun(lobby,packet,m=>sent.push(m),{cue(){}})
  const world={}
  run.online.bind(world)
  const pose={x:packet.pose.x,z:packet.pose.z,yaw:0,pitch:0}
  // Movement, sprint, map, and arrow keys must not be sent as key actions.
  for(const k of ['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ArrowLeft','ArrowRight','KeyM','Tab'])
    world.input(k,pose,1,0)
  assert.equal(sent.length,0)
  // Valid combat/utility keys and release still transmit.
  for(const k of ['guard','attack','KeyR','Space','Digit1','Digit2','Digit3'])
    world.input(k,pose,1,0)
  world.input('release',pose,0,0)
  assert.deepEqual(sent.map(m=>m.type),['key','key','key','key','key','key','key','move','key'])
  assert.deepEqual(sent.filter(m=>m.type==='key').map(m=>m.key),['guard','attack','KeyR','Space','Digit1','Digit2','Digit3','release'])
})
