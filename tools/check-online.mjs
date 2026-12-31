// Run only against an authorized test project. Creates five anonymous identities to verify the 4-player cap.
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {createClient} from '@supabase/supabase-js'

const target=process.argv[2]
assert.ok(target,'Usage: node --env-file=.env.local tools/check-online.mjs <origin>')
const origin=new URL(target)
assert.ok(origin.protocol==='https:'||['localhost','127.0.0.1'].includes(origin.hostname),'Origin must use HTTPS or localhost')
const {VITE_SUPABASE_URL:url,VITE_SUPABASE_PUBLISHABLE_KEY:key}=process.env
assert.ok(url&&key,'VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY must be set')

const seats=[]
let code,frames=0

function sanitize(data){
  if(!data||typeof data!=='object')return String(data??'')
  const out={}
  for(const k of ['ok','error','code','retryable','runtime','config','database'])if(k in data)out[k]=data[k]
  return JSON.stringify(out)
}

async function probe(path,options={}){
  const response=await fetch(new URL(path,origin),{signal:AbortSignal.timeout(15000),...options})
  const contentType=response.headers.get('content-type')??''
  const text=await response.text()
  let body=null
  if(contentType.toLowerCase().includes('application/json')&&text){
    try{body=JSON.parse(text)}catch{body=null}
  }
  return {status:response.status,contentType,body,text}
}

async function call(seat,type,extra={},expectedStatus=200){
  const seq=['sync','leave'].includes(type)?seat.seq+1:undefined
  const res=await probe('/api/expedition',{
    method:'POST',
    headers:{Authorization:'Bearer '+seat.jwt,'Content-Type':'application/json'},
    body:JSON.stringify({type,code,token:seat.token,seq,...extra})
  })
  assert.ok(res.contentType.toLowerCase().includes('application/json'),
    `Expected JSON on ${type}, got HTTP ${res.status} (${res.contentType})`)
  assert.equal(res.status,expectedStatus,
    `Unexpected HTTP ${res.status} on ${type}: ${sanitize(res.body)}`)
  if(expectedStatus===200){
    if(seq)seat.seq=seq
    if(res.body?.lobby){seat.token=res.body.lobby.token;code=res.body.lobby.code}
  }
  return res.body
}

async function until(predicate,label){
  for(let i=0;i<100;i++){if(predicate())return;await wait(100)}
  throw Error('Timed out waiting for '+label)
}

try{
  const health=await probe('/api/health')
  console.log('GET /api/health ->',health.status,sanitize(health.body))
  if(health.status!==200&&health.status!==404)
    assert.equal(health.status,200,'Health check failed: '+sanitize(health.body))

  const getRes=await probe('/api/expedition',{method:'GET'})
  assert.equal(getRes.status,405,'GET /api/expedition expected 405, got '+getRes.status)
  console.log('GET /api/expedition ->',getRes.status,sanitize(getRes.body))

  const noAuth=await probe('/api/expedition',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'create',name:'NoAuth'})
  })
  assert.equal(noAuth.status,401,'Unauthenticated POST expected 401, got '+noAuth.status)
  console.log('POST /api/expedition (no auth) ->',noAuth.status,sanitize(noAuth.body))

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
  console.log('Four seats joined room',code)

  const extraDb=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}})
  const {data:extraAuth,error:extraErr}=await extraDb.auth.signInAnonymously()
  if(extraErr)throw extraErr
  const fifth={db:extraDb,jwt:extraAuth.session.access_token,seq:0}
  const rejected=await call(fifth,'join',{name:'Probe 4'},400)
  assert.match(rejected.error,/full/i)
  console.log('Fifth player rejected -> 400',sanitize(rejected))

  await until(()=>seats.every(s=>Object.keys(s.channel.presenceState()).length===4),'four presences')
  await Promise.all(seats.map(s=>call(s,'sync',{action:'ready'})))
  assert.ok((await call(seats[0],'sync',{action:'start'})).lobby.started)
  for(let i=0;i<3;i++){
    await wait(250)
    const states=await Promise.all(seats.map(s=>call(s,'sync',{inputs:[{type:'move',index:0,x:1,z:0,pitch:0,yaw:0}]})))
    assert.ok(states.every(r=>r.state.party.length===3))
  }
  await until(()=>frames>0,'a private broadcast')

  const oldToken=seats[2].token
  const resumed=await call(seats[2],'resume')
  seats[2].seq=0
  assert.equal(resumed.state.party.length,3)
  assert.notEqual(resumed.lobby.token,oldToken)
  const stale=await call({...seats[2],token:oldToken,seq:0},'sync',{},400)
  console.log('Old session rejected after resume -> 400',sanitize(stale))

  console.log('PASSED: health, auth guards, 4 seats, 5th rejected, Presence, Broadcast, start, sync, resume')
}finally{
  for(const s of seats){
    await s.db.removeAllChannels()
    if(s.token)await call(s,'leave').catch(()=>console.warn('Seat cleanup failed, room expires automatically'))
    s.db.realtime.disconnect()
  }
}
