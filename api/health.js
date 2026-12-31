import {normalizeSupabaseUrl} from '../server/auth.js'
import {getDatabasePool,hasSupabaseCa,validateDatabaseUrl} from '../server/db.js'
import {classifyServerError} from '../server/errors.js'

export default async function health(req,res){
  res.setHeader('Cache-Control','no-store')
  if(req.method!=='GET')return res.status(405).json({error:'GET required',code:'method_not_allowed'})

  const {VITE_SUPABASE_URL:rawUrl,VITE_SUPABASE_PUBLISHABLE_KEY:rawKey,GAME_DATABASE_URL:rawDb}=process.env
  const supabaseUrl=!!rawUrl?.trim()
  const publishableKey=!!rawKey?.trim()
  const databaseUrl=!!rawDb?.trim()
  const caCert=hasSupabaseCa()

  let supabaseUrlValid=false
  if(supabaseUrl){
    try{normalizeSupabaseUrl(rawUrl);supabaseUrlValid=true}catch{supabaseUrlValid=false}
  }
  let databaseUrlValid=false
  if(databaseUrl){
    try{validateDatabaseUrl(rawDb);databaseUrlValid=true}catch{databaseUrlValid=false}
  }

  const config={supabaseUrl,publishableKey,databaseUrl,caCert,supabaseUrlValid,databaseUrlValid}
  const database={checked:false,reachable:false,schemaReady:false,migrationsReady:false,realtimeSendReady:false}

  if(!supabaseUrl||!publishableKey||!databaseUrl||!caCert||!supabaseUrlValid||!databaseUrlValid){
    return res.status(503).json({
      ok:false,
      runtime:'node',
      config,
      database,
      code:!caCert?'config_ca_missing':!supabaseUrl||!publishableKey||!databaseUrl?'config_missing':'config_invalid'
    })
  }

  try{
    const sql=getDatabasePool(rawDb)
    database.checked=true
    const [row]=await sql.begin(async tx=>{
      await tx.unsafe("set local statement_timeout='3000ms'")
      return tx.unsafe(`
        select
          to_regclass('maze.rooms') is not null as rooms_exists,
          to_regclass('maze.room_members') is not null as members_exists,
          to_regclass('maze.player_sessions') is not null as sessions_exists,
          to_regclass('maze.rate_limits') is not null as rates_exists,
          to_regprocedure('maze.project(uuid,jsonb)') is not null as project_exists,
          to_regprocedure('maze.allowed(text)') is not null as allowed_exists,
          to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null as realtime_send_exists
      `)
    })
    database.reachable=true
    database.schemaReady=!!(row?.rooms_exists&&row?.members_exists&&row?.sessions_exists&&row?.rates_exists&&row?.allowed_exists)
    database.migrationsReady=!!(database.schemaReady&&row?.project_exists)
    database.realtimeSendReady=!!row?.realtime_send_exists
    const ok=database.reachable&&database.migrationsReady
    return res.status(ok?200:503).json({
      ok,
      runtime:'node',
      config,
      database,
      ...(ok?{}:{code:'db_schema_missing'})
    })
  }catch(e){
    const info=classifyServerError(e)
    console.error('Health check failed',info.code,e?.code??e?.name)
    return res.status(503).json({
      ok:false,
      runtime:'node',
      config,
      database:{...database,code:info.code},
      code:info.code
    })
  }
}
