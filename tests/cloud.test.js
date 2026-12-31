import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {handle} from '../server/cloud.js'
import {restore,checkpoint} from '../server/checkpoint.js'
import {Room} from '../server/room.js'

test('migrations, RLS, four seats, input validation, replay, recovery and scores',async t=>{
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
 create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$insert into frames values($1)$$;
 `)
 for(const file of ['202612310001_maze','202612310002_projection']){
   const sql=await readFile(new URL('../supabase/migrations/'+file+'.sql',import.meta.url),'utf8')
   assert.doesNotMatch(sql,/alter\s+table\s+realtime\.messages/i)
   await db.exec(sql)
 }
 const ids=Array.from({length:5},()=>randomUUID())
 for(const uid of ids)await db.query('insert into auth.users values($1)',[uid])
 let clock=Date.now()
 const call=(i,m)=>db.transaction(tx=>handle(async(text,args)=>text.startsWith('select floor(')
   ?[{ms:clock}]:(await tx.query(text,args)).rows,ids[i],m))
 const a=await call(0,{type:'create',seed:131,name:'Alex'})
 const {code}=a.lobby
 const seats=[a,...await Promise.all([1,2,3].map(i=>call(i,{type:'join',name:'P'+i,code})))]
 assert.equal(seats[3].lobby.players.length,4)
 assert.match((await call(4,{type:'join',name:'P4',code})).error,/full/)
 await db.exec(`set test.uid='${ids[0]}';set test.topic='${a.topic}';set role authenticated;`)
 await assert.rejects(db.query('select * from maze.rooms'),/permission/)
 await db.exec("insert into realtime.messages values('presence')")
 await assert.rejects(db.exec("insert into realtime.messages values('broadcast')"),/security/)
 await db.exec(`set test.uid='${ids[4]}'`)
 assert.equal((await db.query('select * from realtime.messages')).rows.length,0)
 await db.exec('reset role')
 const sync=(i,seq,extra={})=>call(i,{type:'sync',code,token:seats[i].lobby.token,seq,...extra})
 for(let i=0;i<4;i++)await sync(i,1,{action:'ready'})
 assert.ok(!(await sync(1,2,{action:'start'})).lobby.started)
 const start=await sync(0,2,{action:'start'})
 assert.ok(start.lobby.started)
 assert.equal(start.state.party.length,3)
 assert.ok((await call(4,{type:'sync',code,seq:1,token:a.lobby.token})).error)
 assert.ok((await sync(0,3,{inputs:[{type:'damage',index:0,amount:100}]})).error)
 const move={type:'move',index:0,x:1,z:0,yaw:0,pitch:0}
 await sync(0,3,{inputs:[move],loot:200,hp:0})
 clock+=200
 await sync(0,4,{inputs:[move]})
 clock+=200
 const moved=await sync(0,5)
 assert.ok(moved.state.pose.x>start.state.pose.x)
 assert.equal(moved.state.loot,0)
 assert.equal(moved.state.fight.hp,100)
 assert.equal((await sync(0,5)).version,moved.version)
 await db.exec('truncate frames')
 for(let n=0;n<5;n++){
   clock+=200
   const batch=await Promise.all([0,1,2,3].map(i=>sync(i,[6,3,2,2][i]+n,{inputs:[move]})))
   assert.ok(batch.every(r=>r.state?.party.length===3))
 }
 const frames=(await db.query('select packet from frames')).rows
 assert.equal(frames.length,5)
 t.diagnostic('20 calls over one simulated second, 5 broadcasts, payload bytes '+frames.map(r=>Buffer.byteLength(JSON.stringify(r.packet))).join(', '))
 const resumed=await call(0,{type:'resume',code})
 assert.equal(resumed.lobby.players.length,4)
 assert.ok((await sync(0,6)).error)
 const [{state,id}]=(await db.query('select state,id from maze.rooms')).rows
 const player=state.players[0]
 player.done=true
 player.loot=250
 const save=()=>db.query('select maze.project($1,$2)',[id,JSON.stringify(state)])
 await save();await save()
 assert.equal((await db.query('select escapes from maze.player_statistics')).rows[0].escapes,1)
 assert.ok((await db.query('select * from frames')).rows.length)
 assert.ok((await call(3,{type:'leave',code,token:seats[3].lobby.token,seq:7})).left)
 assert.notEqual((await call(0,{type:'resume',code})).topic,a.topic)
 for(let i=0;i<12;i++)await call(4,{type:'join',name:'fifth',code})
 assert.equal((await call(4,{type:'resume',code})).status,429)
 const idle=await call(0,{type:'create',name:'Idle'})
 const next=await call(1,{type:'join',name:'Next',code:idle.lobby.code})
 clock+=121000
 const recovered=await call(1,{type:'sync',code:idle.lobby.code,token:next.lobby.token,seq:1})
 assert.deepEqual(recovered.lobby.players.map(p=>p.name),['Next'])
 assert.notEqual(recovered.topic,idle.topic)
})

test('cold starts preserve single-hit attacks, player inventory, puzzle state, traps and enemy pursuit',()=>{
 let room=new Room({},131)
 const a=room.join('A'),b=room.join('B')
 a.ready=b.ready=true
 room.start(a)
 const w=room.world(0)
 a.shield=b.shield=0
 Object.assign(b.pose,{x:a.pose.x+1.5,z:a.pose.z})
 a.pose.yaw=-Math.PI/2
 a.keys.add(1)
 w.run.seals.rune.state.clues=1
 room.input(a,{type:'key',key:'attack',index:0})
 const cold=()=>room=restore(JSON.parse(JSON.stringify(checkpoint(room))))
 for(let i=0;i<14;i++){room.step();cold()}
 assert.equal(room.players[1].fight.state.hp,74)
 assert.ok(room.players[0].keys.has(1))
 assert.equal(room.world(0).run.seals.rune.state.clues,1)
 const e=room.world(0).mobs[0]
 Object.assign(room.players[0].pose,{x:e.x+1.5,z:e.z+1.5})
 e.rest=2
 room.step();cold()
 assert.ok(room.world(0).mobs[0].moving)
})
