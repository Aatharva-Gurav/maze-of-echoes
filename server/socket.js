import {WebSocketServer} from 'ws'
import {randomBytes} from 'node:crypto'
import {Room} from './room.js'

export function attach(http){
  const rooms=new Map()
  const ws=new WebSocketServer({noServer:true,maxPayload:2048})
  function upgrade(req,socket,head){
    if(req.url!=='/expedition')return
    if(!['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin))return socket.destroy()
    ws.handleUpgrade(req,socket,head,client=>ws.emit('connection',client))
  }
  http.on('upgrade',upgrade)
  function send(socket,data){
    if(socket?.readyState===1&&socket.bufferedAmount<65536)socket.send(JSON.stringify(data))
  }
  function lobby(room){
    for(const p of room.players)send(p.socket,{type:'lobby',id:p.id,token:p.token,config:room.config,seed:room.seed,
      code:room.code,started:room.started,players:room.players.map(({id,name,ready,online,hero})=>({id,name,ready,online,hero}))})
  }
  function leave(room,p){
    room.players=room.players.filter(q=>q!==p)
    if(!room.players.length)rooms.delete(room.code)
    else lobby(room)
  }
  ws.on('connection',socket=>{
    let room,p,rate=0,since=Date.now()
    socket.on('error',()=>socket.terminate())
    socket.on('message',bytes=>{
      if(Date.now()-since>=1000){since=Date.now();rate=0}
      if(++rate>80)return socket.close()
      try{
        const m=JSON.parse(bytes)
        if(!m||typeof m.type!=='string')return
        if(!p){
          if(m.type==='create'){
            if(rooms.size>=64)throw Error('Server is full')
            room=new Room(m.config,m.seed)
            do{room.code=randomBytes(4).toString('hex').toUpperCase()}while(rooms.has(room.code))
            p=room.join(m.name,m.hero)
            rooms.set(room.code,room)
          }else if(['join','resume'].includes(m.type)){
            room=rooms.get(m.code)
            if(!room)throw Error('Room not found')
            if(m.type==='resume'){
              p=room.players.find(q=>!q.online&&q.token===m.token)
              if(!p)throw Error('Seat unavailable')
            }else p=room.join(m.name,m.hero)
          }else return
          p.online=true
          p.socket=socket
          return lobby(room)
        }
        if(m.type==='leave'){leave(room,p);p=null;return socket.close()}
        if(!room.started){
          if(m.type==='ready')p.ready=!p.ready
          else if(m.type==='start')room.start(p)
          else return
          lobby(room)
        }else room.input(p,m)
      }catch(e){send(socket,{type:'error',message:e.message})}
    })
    socket.on('close',()=>{
      if(!p)return
      p.online=false
      p.expires=Date.now()+120000
      p.ready=false
      p.move=null
      lobby(room)
    })
  })
  const timer=setInterval(()=>{
    for(const room of rooms.values()){
      for(const p of room.players)if(!p.online&&p.expires<Date.now())leave(room,p)
      if(!room.started)continue
      room.step()
      for(const p of room.players)if(p.online)send(p.socket,room.snapshot(p))
    }
  },50)
  timer.unref()
  http.once('close',()=>{clearInterval(timer);ws.close()})
}
