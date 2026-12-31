const url=import.meta.env.VITE_SUPABASE_URL
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const hz=Math.max(2,Math.min(10,Number(import.meta.env.VITE_GAME_HZ)||5))
let client
async function identity(){
  if(!url||!key)throw Error('Online rooms need Supabase configuration')
  const {createClient}=await import('@supabase/supabase-js')
  client??=createClient(url,key,{auth:{detectSessionInUrl:false}})
  const session=await client.auth.getSession()
  if(session.error)throw session.error
  if(!session.data.session){
    const {error}=await client.auth.signInAnonymously()
    if(error)throw Error('Guest sign-in failed. '+error.message)
  }
  return client
}

// The lobby and game keep the local transport interface. Broadcast is only a
// visual fast path. HTTPS replies are the authority for every state transition.
export function cloudSocket(){
  let timer,closed=false,busy=false,channel,topic,db,lobby,state,version=-1,visual=-1,seq=0
  let move,leaving=false,failures=0,lastBoard='',retry,action
  const queue=[]
  const emit=packet=>{if(!closed)socket.onmessage?.({packet})}
  function stop(reason){
    if(closed)return
    closed=true
    socket.readyState=3
    clearTimeout(timer)
    if(channel)db.removeChannel(channel)
    if(reason)socket.onclose?.({reason})
  }
  function listen(next){
    if(topic===next||closed)return
    if(channel)db.removeChannel(channel)
    topic=next
    const ch=channel=db.channel(topic,{config:{private:true,presence:{key:lobby.id}}})
    ch.on('presence',{event:'sync'},()=>{
      if(ch!==channel||!lobby||lobby.started)return
      const who=ch.presenceState()
      emit({...lobby,players:lobby.players.map(p=>({...p,present:!!who[p.id]}))})
    }).on('broadcast',{event:'frame'},({payload})=>{
      if(!state||ch!==channel||payload.version<=Math.max(visual,version))return
      visual=payload.version
      for(const [id,index,x,z,yaw,attack,guard] of payload.poses){
        const actor=state.party.find(v=>v.playerId===id)
        if(actor&&index===state.index)Object.assign(actor,{x,z,yaw,attack,guard})
      }
    }).subscribe(status=>{
      if(status==='SUBSCRIBED'&&ch===channel)ch.track({online:true})
      if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')console.warn('Realtime interrupted. Using room snapshots.')
    })
  }
  async function pump(){
    if(busy||closed)return
    clearTimeout(timer)
    busy=true
    const start=performance.now()
    try{
      const {data}=await db.auth.getSession()
      if(!data.session)return stop('Session expired. Rejoin your room.')
      if(!retry){
        if(!lobby)return stop('Create or join a room first')
        const inputs=queue.splice(0,11)
        if(move)inputs.unshift(move)
        move=null
        retry={type:leaving?'leave':'sync',code:lobby.code,token:lobby.token,seq:++seq,action,inputs}
        action=null
      }
      const response=await fetch('/api/expedition',{method:'POST',headers:{'Content-Type':'application/json',
        Authorization:'Bearer '+data.session.access_token},body:JSON.stringify(retry),signal:AbortSignal.timeout(8000)})
      if(response.status>=500||response.status===429)throw Error('Retry')
      const packet=await response.json()
      if(closed)return
      if(!response.ok)return stop(packet.error||'Room unavailable')
      retry=null
      failures=0
      if(packet.left)return stop()
      lobby=packet.lobby
      if(leaving)return
      const board=JSON.stringify(lobby)
      if(board!==lastBoard){emit(lobby);lastBoard=board}
      listen(packet.topic)
      if(packet.state&&packet.version>version){
        state=packet.state
        emit(state)
        if(state.type==='escaped')return stop()
      }
      version=packet.version
    }catch{
      if(++failures>4||retry?.type==='create')return stop('Multiplayer unavailable. Check the connection and server settings.')
    }finally{
      busy=false
      if(!closed)timer=setTimeout(pump,failures?350*2**failures:leaving||action?0:Math.max(10,(lobby?.started?1000/hz:1200)-(performance.now()-start)))
    }
  }
  const socket={
    readyState:0,
    send(raw){
      const m=JSON.parse(raw)
      if(m.type==='leave'){leaving=true;pump();return}
      if(!lobby){if(!busy){retry=m;pump()}return}
      if(m.type==='ready'||m.type==='start'){action=m.type;pump();return}
      if(m.type==='move')move=m
      else if(queue.length<11)queue.push(m)
    },
    close(){if(!leaving)stop()}
  }
  identity().then(async result=>{
    db=result
    await db.realtime.setAuth()
    if(!closed){socket.readyState=1;socket.onopen?.()}
  }).catch(e=>stop(e.message))
  return socket
}

export function connect(){
  if(import.meta.env.DEV&&!url&&!key)
    return new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/expedition')
  return cloudSocket()
}
