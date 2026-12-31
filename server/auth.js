import {createClient} from '@supabase/supabase-js'

const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const JWT_RE=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/
const authClients=new Map()

export function normalizeSupabaseUrl(raw){
  if(typeof raw!=='string')throw Object.assign(new Error('Supabase URL is missing'),{code:'config_missing'})
  const trimmed=raw.trim()
  if(!trimmed)throw Object.assign(new Error('Supabase URL is missing'),{code:'config_missing'})
  let parsed
  try{parsed=new URL(trimmed)}
  catch{throw Object.assign(new Error('Supabase URL is invalid'),{code:'config_invalid'})}
  const local=parsed.hostname==='localhost'||parsed.hostname==='127.0.0.1'||parsed.hostname==='[::1]'
  if(parsed.protocol!=='https:'&&!(local&&parsed.protocol==='http:'))
    throw Object.assign(new Error('Supabase URL must use HTTPS'),{code:'config_invalid'})
  if(parsed.username||parsed.password||parsed.search||parsed.hash)
    throw Object.assign(new Error('Supabase URL must not include credentials, query or hash'),{code:'config_invalid'})
  let basePath=parsed.pathname.replace(/\/+$/,'')
  if(basePath.endsWith('/auth/v1'))basePath=basePath.slice(0,-'/auth/v1'.length)
  const url=parsed.origin+basePath
  return {url,issuer:url+'/auth/v1'}
}

export function expectedIssuer(raw){
  return normalizeSupabaseUrl(raw).issuer
}

export function extractBearerToken(header){
  if(typeof header!=='string')return null
  const match=/^Bearer\s+(\S+)$/i.exec(header.trim())
  if(!match)return null
  const token=match[1]
  return JWT_RE.test(token)?token:null
}

export function validateClaims(claims,issuer,nowSeconds=Math.floor(Date.now()/1000)){
  if(!claims||typeof claims!=='object'||Array.isArray(claims))
    return {ok:false,code:'auth_invalid_claims',error:'Session claims are missing'}
  if(typeof claims.sub!=='string'||!UUID_RE.test(claims.sub))
    return {ok:false,code:'auth_invalid_sub',error:'Session subject is invalid'}
  if(claims.role!=='authenticated')
    return {ok:false,code:'auth_invalid_role',error:'Authenticated session required'}
  if(claims.aud!=='authenticated')
    return {ok:false,code:'auth_invalid_aud',error:'Session audience is invalid'}
  if(typeof claims.iss!=='string')
    return {ok:false,code:'auth_invalid_iss',error:'Session issuer is invalid'}
  // Normalize at most a single trailing slash without relaxing origin or path matching.
  const normalizedIss=claims.iss.endsWith('/')?claims.iss.slice(0,-1):claims.iss
  if(normalizedIss!==issuer)
    return {ok:false,code:'auth_invalid_iss',error:'Session issuer does not match this project'}
  if(typeof claims.exp!=='number'||!Number.isFinite(claims.exp))
    return {ok:false,code:'auth_missing_exp',error:'Session expiry is missing'}
  if(claims.exp<=nowSeconds)
    return {ok:false,code:'auth_expired',error:'Session expired'}
  if(claims.nbf!==undefined&&(typeof claims.nbf!=='number'||!Number.isFinite(claims.nbf)||claims.nbf>nowSeconds))
    return {ok:false,code:'auth_not_active',error:'Session is not yet active'}
  return {ok:true,sub:claims.sub,isAnonymous:claims.is_anonymous===true}
}

export function getAuthClient(rawUrl,rawKey){
  const {url,issuer}=normalizeSupabaseUrl(rawUrl)
  const key=typeof rawKey==='string'?rawKey.trim():''
  if(!key)throw Object.assign(new Error('Supabase publishable key is missing'),{code:'config_missing'})
  const cacheKey=url+'\0'+key
  let entry=authClients.get(cacheKey)
  if(!entry){
    const client=createClient(url,key,{
      auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}
    })
    entry={client,issuer}
    authClients.set(cacheKey,entry)
  }
  return entry
}

function isRetryableAuthError(error){
  if(!error)return false
  const name=error.name??''
  const status=Number(error.status)
  if(name==='AuthRetryableFetchError'||status===0||status>=500||status===429)return true
  const msg=String(error.message??'')
  return /fetch failed|network|timeout|ECONN|ENOTFOUND/i.test(msg)
}

export async function verifySupabaseToken({authClient,token,issuer,nowSeconds=Math.floor(Date.now()/1000)}){
  if(!token||!JWT_RE.test(token))
    return {ok:false,status:401,code:'auth_malformed',error:'Sign in again'}
  let result
  try{
    result=await authClient.auth.getClaims(token)
  }catch(e){
    if(isRetryableAuthError(e)||e?.name==='TypeError')
      return {ok:false,status:503,code:'auth_unavailable',retryable:true,error:'Authentication service is temporarily unavailable'}
    return {ok:false,status:401,code:'auth_invalid',error:'Session expired'}
  }
  const {data,error}=result??{}
  if(error){
    if(isRetryableAuthError(error))
      return {ok:false,status:503,code:'auth_unavailable',retryable:true,error:'Authentication service is temporarily unavailable'}
    const expired=/expired/i.test(String(error.message??''))
    return {ok:false,status:401,code:expired?'auth_expired':'auth_invalid',error:expired?'Session expired':'Sign in again'}
  }
  const check=validateClaims(data?.claims,issuer,nowSeconds)
  if(!check.ok)return {ok:false,status:401,code:check.code,error:check.error}
  return {ok:true,sub:check.sub,isAnonymous:check.isAnonymous}
}
