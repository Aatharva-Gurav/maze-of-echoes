// Run only against an authorized test project. Creates four anonymous identities.
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {createClient} from '@supabase/supabase-js'
const origin=new URL(process.argv[2])
assert.ok(origin.protocol==='https:'||['localhost','127.0.0.1'].includes(origin.hostname))
const {VITE_SUPABASE_URL:url,VITE_SUPABASE_PUBLISHABLE_KEY:key}=process.env
const seats=[]
let code,frames=0
async function call(seat,type,extra={}){
  const seq=['sync','leave'].includes(type)?seat.seq+1:undefined
  const response=await fetch(new URL('/api/expedition',origin),{method:'POST',headers:{
    Authorization:'Bearer '+seat.jwt,'Content-Type':'application/json'
  },body:JSON.stringify({type,code,token:seat.token,seq,...extra}),signal:AbortSignal.timeout(15000)})
  assert.equal(response.status,200,'Unexpected HTTP '+response.status+' on '+type)
  const data=await response.json()
  if(seq)seat.seq=seq
  if(data.lobby){seat.token=data.lobby.token;code=data.lobby.code}
  return data
}
async function until(predicate,label){
  for(let i=0;i<100;i++){if(predicate())return;await wait(100)}
  throw Error('Timed out waiting for '+label)
}
try{
  for(let i=0;i<4;i++){
    const db=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}})
    const {data,error}=await db.auth.signInAnonymously()
    if(error)throw error
    const seat={db,jwt:data.session.access_token,seq:0}
    seats.push(seat)
    const {lobby,topic}=await call(seat,i?'join':'create',{name:'Probe '+i})
    assert.equal(lobby.players.length,i+1)
    await db.realtime.setAuth(seat.jwt)
    seat.channel=db.channel(topic,{config:{private:true,presence:{key:lobby.id}}})
    seat.channel.on('broadcast',{event:'frame'},({payload})=>{
      if(payload.poses?.length===4)frames++
    }).subscribe(status=>{
      if(status==='SUBSCRIBED')seat.channel.track({online:true})
    })
  }
  await until(()=>seats.every(s=>Object.keys(s.channel.presenceState()).length===4),'four presences')
  await Promise.all(seats.map(s=>call(s,'sync',{action:'ready'})))
  assert.ok((await call(seats[0],'sync',{action:'start'})).lobby.started)
  for(let i=0;i<3;i++){
    await wait(250)
    const states=await Promise.all(seats.map(s=>call(s,'sync',{inputs:[{type:'move',index:0,x:1,z:0,pitch:0,yaw:0}]})))
    assert.ok(states.every(r=>r.state.party.length===3))
  }
  await until(()=>frames>0,'a private broadcast')
  const resumed=await call(seats[2],'resume')
  seats[2].seq=0
  assert.equal(resumed.state.party.length,3)
  console.log('Four authenticated seats, private Presence and Broadcast, start, sync and resume passed')
}finally{
  for(const s of seats){
    await s.db.removeAllChannels()
    if(s.token)await call(s,'leave').catch(()=>console.warn('Seat cleanup failed, room expires automatically'))
    s.db.realtime.disconnect()
  }
}
