const env=import.meta.env??{}
const url=env.VITE_SUPABASE_URL
const key=env.VITE_SUPABASE_PUBLISHABLE_KEY
const hz=Math.max(2,Math.min(10,Number(env.VITE_GAME_HZ)||5))
const isDev=!!env.DEV
const MAX_RETRIES=4
const CREATE_MAX_RETRIES=2
let client

function diag(level,event,details){
  if(!isDev)return
  const safe={}
  for(const k of ['category','status','code','action','attempt','retryable']){
    if(details?.[k]!==undefined&&details?.[k]!=='')safe[k]=details[k]
  }
  console[level]('[multiplayer]',event,safe)
}

export function classifyAuthError(error){
  const msg=String(error?.message??'')
  const code=String(error?.code??'')
  const status=Number(error?.status)||0
  if(code==='anonymous_provider_disabled'||/anonymous sign-?ins? are disabled/i.test(msg))
    return {category:'auth_config',retryable:false,message:'Guest sign-in is disabled in Supabase Auth settings.'}
  if(status===429||/rate limit/i.test(msg))
    return {category:'rate_limit',retryable:true,message:'Too many guest sign-in attempts. Wait a moment and try again.'}
  if(status===401||status===403||/invalid api key|apikey/i.test(msg))
    return {category:'config',retryable:false,message:'Supabase publishable key was rejected. Check project settings.'}
  if(status>=500||error?.name==='AuthRetryableFetchError'||/fetch failed|network|timeout/i.test(msg))
    return {category:'network',retryable:true,message:'Could not reach Supabase Auth. Check your connection and retry.'}
  return {category:'auth',retryable:false,message:msg?`Guest sign-in failed: ${msg}`:'Guest sign-in failed. Check Supabase Auth settings.'}
}

export function classifyResponseError({status,contentType='',body=null,rawText='',retryAfter=null}){
  const ct=String(contentType).toLowerCase()
  const isJson=ct.includes('application/json')
  const isHtml=ct.includes('text/html')||/^\s*<!doctype html|^\s*<html/i.test(rawText)
  const serverCode=typeof body?.code==='string'?body.code:undefined
  const serverMsg=typeof body?.error==='string'&&body.error.trim()?body.error.trim():undefined
  const explicitRetryable=typeof body?.retryable==='boolean'?body.retryable:undefined
  const parsedAfter=Number(retryAfter)
  const retryAfterMs=Number.isFinite(parsedAfter)&&parsedAfter>0?Math.min(5000,Math.round(parsedAfter*1000)):0

  if(status>=200&&status<300&&!isJson){
    if(isHtml)
      return {category:'routing',status,code:'spa_fallback',retryable:false,
        message:`Multiplayer API returned HTML instead of JSON (HTTP ${status}). Check Vercel route configuration.`}
    return {category:'protocol',status,code:'invalid_content_type',retryable:false,
      message:`Multiplayer API returned unexpected content (HTTP ${status}).`}
  }
  if(status===404){
    return {category:'routing',status,code:serverCode??'api_not_found',retryable:false,
      message:'Multiplayer API endpoint /api/expedition was not found (HTTP 404). Check Vercel deployment and root directory.'}
  }
  if(status===405){
    return {category:'routing',status,code:serverCode??'method_not_allowed',retryable:false,
      message:'Multiplayer API rejected POST (HTTP 405). Check Vercel route configuration.'}
  }
  if(status===401){
    return {category:'auth',status,code:serverCode??'unauthorized',retryable:false,
      message:serverMsg?`${serverMsg} (HTTP 401)`:'Session expired or rejected (HTTP 401). Sign in again.'}
  }
  if(status===403){
    return {category:'auth',status,code:serverCode??'forbidden',retryable:false,
      message:serverMsg?`${serverMsg} (HTTP 403)`:'Access to multiplayer API was denied (HTTP 403). Check deployment protection.'}
  }
  if(status===400){
    return {category:'request',status,code:serverCode??'bad_request',retryable:false,
      message:serverMsg??'Invalid room request (HTTP 400).'}
  }
  if(status===429){
    return {category:'rate_limit',status,code:serverCode??'rate_limited',retryable:true,retryAfterMs,
      message:serverMsg?`${serverMsg} (HTTP 429)`:'Too many requests (HTTP 429). Wait a moment and try again.'}
  }
  if(status>=500){
    if(serverCode?.startsWith('config_'))
      return {category:'config',status,code:serverCode,retryable:false,
        message:`${serverMsg??'Multiplayer configuration is incomplete'} (HTTP ${status}).`}
    if(serverCode==='db_schema_missing'||serverCode==='db_auth_failed'||serverCode==='db_tls_error'||serverCode==='db_permission_denied')
      return {category:'database',status,code:serverCode,retryable:false,
        message:`${serverMsg??'Database configuration error'} (HTTP ${status}).`}
    if(!isJson&&isHtml)
      return {category:'server',status,code:'platform_error',retryable:true,
        message:`Multiplayer server error (HTTP ${status}). Check Vercel function logs.`}
    const category=serverCode?.startsWith('db_')?'database':serverCode?.startsWith('auth_')?'auth':'server'
    return {category,status,code:serverCode??'server_error',retryable:explicitRetryable??true,
      message:`${serverMsg??'Multiplayer server error'} (HTTP ${status}).`}
  }
  return {category:'request',status,code:serverCode??'http_error',retryable:false,
    message:serverMsg?`${serverMsg} (HTTP ${status})`:`Multiplayer request failed (HTTP ${status}).`}
}

export function classifyTransportError(error){
  const name=error?.name??''
  const msg=String(error?.message??'')
  if(name==='TimeoutError'||name==='AbortError'||/timed out|timeout/i.test(msg))
    return {category:'timeout',code:'timeout',retryable:true,unknownOutcome:true,
      message:'Multiplayer request timed out. Check your connection and try again.'}
  if(name==='SyntaxError')
    return {category:'protocol',code:'invalid_json',retryable:false,unknownOutcome:false,
      message:'Multiplayer API returned invalid JSON. Check server logs and deployment routes.'}
  if(name==='TypeError'||/failed to fetch|networkerror|load failed/i.test(msg))
    return {category:'network',code:'network_error',retryable:true,unknownOutcome:false,
      message:'Could not reach the multiplayer API. Check your internet connection.'}
  return {category:'unknown',code:'unexpected_error',retryable:false,unknownOutcome:true,
    message:'Multiplayer encountered an unexpected connection error.'}
}

async function identity(){
  if(!url||!key){
    const missing=!url&&!key?'VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY'
      :!url?'VITE_SUPABASE_URL':'VITE_SUPABASE_PUBLISHABLE_KEY'
    throw Error(`Online rooms need Supabase configuration (missing ${missing}).`)
  }
  const {createClient}=await import('@supabase/supabase-js')
  client??=createClient(url,key,{auth:{detectSessionInUrl:false}})
  const session=await client.auth.getSession()
  if(session.error){
    const info=classifyAuthError(session.error)
    diag('error','getSession failed',{category:info.category})
    throw Error(info.message)
  }
  let current=session.data.session
  if(!current){
    const {data,error}=await client.auth.signInAnonymously()
    if(error){
      const info=classifyAuthError(error)
      diag('error','signInAnonymously failed',{category:info.category,retryable:info.retryable})
      throw Error(info.message)
    }
    current=data.session
  }
  return {client,session:current}
}

async function readResponse(response){
  const contentType=response.headers.get('content-type')??''
  const isJson=contentType.toLowerCase().includes('application/json')
  const rawText=await response.text()
  if(!isJson)return {contentType,body:null,rawText}
  if(!rawText)return {contentType,body:null,rawText:''}
  try{
    const parsed=JSON.parse(rawText)
    return {contentType,body:parsed,rawText}
  }catch{
    return {contentType:'text/invalid-json',body:null,rawText}
  }
}

// The lobby and game keep the local transport interface. Broadcast is only a
// visual fast path. HTTPS replies are the authority for every state transition.
export function cloudSocket(){
  let timer,closed=false,busy=false,channel,topic,db,lobby,state,version=-1,visual=-1,seq=0
  let move,leaving=false,failures=0,lastBoard='',retry,action,lastRetryDelay=0
  const queue=[]
  const emit=packet=>{if(!closed)socket.onmessage?.({packet})}
  function stop(reason){
    if(closed)return
    closed=true
    socket.readyState=3
    clearTimeout(timer)
    if(channel&&db)db.removeChannel(channel)
    if(reason)socket.onclose?.({reason})
  }
  function listen(next){
    if(topic===next||closed||!next)return
    if(channel)db.removeChannel(channel)
    topic=next
    const ch=channel=db.channel(topic,{config:{private:true,presence:{key:lobby.id}}})
    ch.on('presence',{event:'sync'},()=>{
      if(ch!==channel||!lobby||lobby.started)return
      const who=ch.presenceState()
      emit({...lobby,players:lobby.players.map(p=>({...p,present:!!who[p.id]}))})
    }).on('broadcast',{event:'frame'},({payload})=>{
      if(!state||ch!==channel||!payload||!Array.isArray(payload.poses)||payload.version<=Math.max(visual,version))return
      visual=payload.version
      for(const row of payload.poses){
        if(!Array.isArray(row)||row.length<7)continue
        const [id,index,x,z,yaw,attack,guard]=row
        const actor=state.party.find(v=>v.playerId===id)
        if(actor&&index===state.index)Object.assign(actor,{x,z,yaw,attack,guard})
      }
    }).subscribe(status=>{
      if(status==='SUBSCRIBED'&&ch===channel){
        ch.track({online:true}).catch(()=>diag('warn','presence track failed',{code:'presence_track'}))
      }
      if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){
        diag('warn','realtime channel interrupted',{code:status})
        console.warn('Realtime interrupted. Using room snapshots.')
      }
    })
  }
  async function postWithToken(payload,accessToken,timeoutMs){
    const response=await fetch('/api/expedition',{
      method:'POST',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+accessToken},
      body:JSON.stringify(payload),
      signal:AbortSignal.timeout(timeoutMs)
    })
    const parsed=await readResponse(response)
    return {response,...parsed}
  }
  async function pump(){
    if(busy||closed)return
    clearTimeout(timer)
    busy=true
    lastRetryDelay=0
    const start=performance.now()
    let refreshed=false
    try{
      const {data,error:sessionErr}=await db.auth.getSession()
      if(sessionErr){
        const info=classifyAuthError(sessionErr)
        diag('error','session lookup failed',{category:info.category})
        return stop(info.message)
      }
      let session=data.session
      if(!session){
        const refreshedRes=await db.auth.refreshSession()
        session=refreshedRes.data?.session??null
        if(!session)return stop('Session expired. Rejoin your room.')
        await db.realtime.setAuth(session.access_token).catch(()=>{})
      }
      if(!retry){
        if(!lobby)return stop('Create or join a room first')
        const inputs=queue.splice(0,11)
        if(move)inputs.unshift(move)
        move=null
        retry={type:leaving?'leave':'sync',code:lobby.code,token:lobby.token,seq:++seq,action,inputs}
        action=null
      }
      const isHello=['create','join','resume'].includes(retry.type)
      const timeoutMs=isHello?10000:8000
      let attempt=await postWithToken(retry,session.access_token,timeoutMs)

      if(attempt.response.status===401&&!refreshed){
        refreshed=true
        const {data:freshData,error:freshErr}=await db.auth.refreshSession()
        if(!freshErr&&freshData?.session?.access_token){
          session=freshData.session
          await db.realtime.setAuth(session.access_token).catch(()=>{})
          diag('warn','retried after token refresh',{action:retry.type,status:401})
          attempt=await postWithToken(retry,session.access_token,timeoutMs)
        }
      }

      if(closed)return
      const {response,contentType,body,rawText}=attempt
      if(!response.ok||!contentType.toLowerCase().includes('application/json')||!body||typeof body!=='object'){
        const info=classifyResponseError({
          status:response.status,
          contentType,
          body,
          rawText,
          retryAfter:response.headers.get('retry-after')
        })
        diag(info.retryable?'warn':'error','request rejected',{
          action:retry.type,category:info.category,status:info.status,code:info.code,attempt:failures+1,retryable:info.retryable
        })
        const isCreate=retry.type==='create'
        const safeCreateRetry=isCreate&&info.retryable&&['db_busy','auth_unavailable','rate_limited'].includes(info.code)
        const maxAllowed=isCreate?CREATE_MAX_RETRIES:MAX_RETRIES
        if(!info.retryable||(isCreate&&!safeCreateRetry)||++failures>maxAllowed)
          return stop(info.message)
        lastRetryDelay=info.retryAfterMs||350*2**failures
        return
      }

      const packet=body
      retry=null
      failures=0
      if(packet.left)return stop()
      if(!packet.lobby||typeof packet.lobby!=='object')
        return stop('Multiplayer API returned an incomplete room response.')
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
    }catch(error){
      const info=classifyTransportError(error)
      diag(info.retryable?'warn':'error','transport failure',{
        action:retry?.type,category:info.category,code:info.code,attempt:failures+1,retryable:info.retryable
      })
      const isCreate=retry?.type==='create'
      const safeCreateRetry=isCreate&&info.retryable&&!info.unknownOutcome
      const maxAllowed=isCreate?CREATE_MAX_RETRIES:MAX_RETRIES
      if(!info.retryable||(isCreate&&!safeCreateRetry)||++failures>maxAllowed)
        return stop(info.message)
      lastRetryDelay=350*2**failures
    }finally{
      busy=false
      if(!closed)timer=setTimeout(pump,failures?(lastRetryDelay||350*2**failures):leaving||action?0:Math.max(10,(lobby?.started?1000/hz:1200)-(performance.now()-start)))
    }
  }
  const socket={
    readyState:0,
    send(raw){
      const m=JSON.parse(raw)
      if(m.type==='leave'){leaving=true;pump();return}
      if(!lobby){
        if(!busy){retry=m;failures=0;pump()}
        else diag('warn','ignored lobby action while request in flight',{action:m.type})
        return
      }
      if(m.type==='ready'||m.type==='start'){action=m.type;pump();return}
      if(m.type==='move')move=m
      else if(queue.length<11)queue.push(m)
    },
    close(){if(!leaving)stop()}
  }
  identity().then(async ({client:result,session})=>{
    db=result
    if(session?.access_token){
      await db.realtime.setAuth(session.access_token).catch(()=>diag('warn','realtime setAuth failed',{code:'realtime_auth'}))
    }
    if(!closed){socket.readyState=1;socket.onopen?.()}
  }).catch(e=>stop(e.message))
  return socket
}

export function connect(){
  if(env.DEV&&!url&&!key)
    return new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/expedition')
  return cloudSocket()
}
