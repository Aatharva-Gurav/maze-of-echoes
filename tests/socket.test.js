import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createServer} from 'node:http'
import WebSocket from 'ws'
import {attach} from '../server/socket.js'

test('four sockets share a seed, reject a fifth, reconnect and keep identities private',{timeout:8000},async t=>{
  const server=createServer()
  attach(server)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const host='127.0.0.1:'+server.address().port
  const sockets=[]
  t.after(()=>{
    for(const s of sockets)s.terminate()
    server.close()
  })
  async function connect(){
    const socket=new WebSocket('ws://'+host+'/expedition',{origin:'http://'+host})
    sockets.push(socket)
    await once(socket,'open')
    return socket
  }
  function send(s,msg){s.send(JSON.stringify(msg))}
  function next(s,type,check=()=>true){
    return new Promise(resolve=>{
      const handle=data=>{
        const m=JSON.parse(data)
        if(m.type!==type||!check(m))return
        s.off('message',handle)
        resolve(m)
      }
      s.on('message',handle)
    })
  }
  const a=await connect()
  send(a,{type:'create',name:'Host',seed:777})
  const {code,token,id}=await next(a,'lobby')
  for(let i=1;i<=4;i++){
    const guest=await connect()
    send(guest,{type:'join',name:'Guest '+i,code})
    if(i===4)assert.match((await next(guest,'error')).message,/full/)
    else assert.ok(!JSON.stringify(await next(guest,'lobby')).includes(token))
  }
  const ready=next(a,'lobby',m=>m.players.every(p=>p.ready))
  for(const s of sockets.slice(0,4))send(s,{type:'ready'})
  await ready
  send(a,{type:'start'})
  assert.equal((await next(a,'state')).party.length,3)
  const gone=next(sockets[1],'lobby',m=>!m.players[0].online)
  a.close()
  await gone
  const rejoin=await connect()
  send(rejoin,{type:'resume',code,token})
  const resumed=await next(rejoin,'lobby')
  assert.equal(resumed.id,id)
  assert.equal(resumed.seed,777)
  assert.equal((await next(rejoin,'state')).party.length,3)
})
