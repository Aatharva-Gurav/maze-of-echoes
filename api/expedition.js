import {handle,RequestError} from '../server/cloud.js'
import {extractBearerToken,getAuthClient,verifySupabaseToken} from '../server/auth.js'
import {getDatabasePool} from '../server/db.js'
import {classifyServerError} from '../server/errors.js'

function isPlainObject(value){
  return value!==null&&typeof value==='object'&&!Array.isArray(value)
}

function parseRequestBody(req){
  const contentType=String(req.headers?.['content-type']??'').toLowerCase()
  if(!contentType.startsWith('application/json'))return {ok:false,error:'Content-Type must be application/json'}
  let body=req.body
  if(typeof body==='string'){
    try{body=JSON.parse(body)}catch{return {ok:false,error:'Invalid JSON body'}}
  }
  if(!isPlainObject(body))return {ok:false,error:'Request body must be a JSON object'}
  let size
  try{size=Buffer.byteLength(JSON.stringify(body),'utf8')}catch{return {ok:false,error:'Invalid request body'}}
  if(size>4096)return {ok:false,error:'Invalid input size'}
  return {ok:true,body}
}

export default async function expedition(req,res){
  res.setHeader('Cache-Control','private, no-store')
  const fail=(status,error,code,retryable)=>res.status(status).json(
    retryable!==undefined?{error,code,retryable}:{error,code}
  )
  if(req.method!=='POST')return fail(405,'POST required','method_not_allowed')

  const {VITE_SUPABASE_URL:url,VITE_SUPABASE_PUBLISHABLE_KEY:key,GAME_DATABASE_URL:db}=process.env
  if(!url?.trim()||!key?.trim()||!db?.trim())
    return fail(503,'Multiplayer configuration is incomplete','config_missing',false)

  const token=extractBearerToken(req.headers?.authorization)
  if(!token)return fail(401,'Sign in again','auth_missing')

  const parsed=parseRequestBody(req)
  if(!parsed.ok)return fail(400,parsed.error,'invalid_input')

  try{
    const {client:auth,issuer}=getAuthClient(url,key)
    const verified=await verifySupabaseToken({authClient:auth,token,issuer})
    if(!verified.ok)return fail(verified.status,verified.error,verified.code,verified.retryable)

    const sql=getDatabasePool(db)
    const hz=Math.min(10,Math.max(2,Number(process.env.GAME_HZ)||5))
    const result=await sql.begin(async tx=>{
      await tx.unsafe("set local lock_timeout='1500ms'")
      await tx.unsafe("set local statement_timeout='5000ms'")
      return handle((text,args=[])=>tx.unsafe(text,args),verified.sub,parsed.body,hz)
    })
    return res.status(result.status??200).json(result)
  }catch(e){
    if(e instanceof RequestError)return fail(400,e.message,'invalid_request')
    const info=classifyServerError(e)
    console.error('Expedition request failed',info.code,e?.code??e?.name)
    return fail(info.status,info.error,info.code,info.retryable)
  }
}
