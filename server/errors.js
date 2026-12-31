const TLS_CODES=new Set([
  'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'CERT_HAS_EXPIRED',
  'ERR_TLS_HANDSHAKE_TIMEOUT',
  'ERR_SSL_WRONG_VERSION_NUMBER'
])

const UNREACHABLE_CODES=new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EPIPE',
  '08001',
  '08003',
  '08006',
  '57P03'
])

export function classifyServerError(err){
  const code=err?.code??err?.cause?.code??''
  const name=err?.name??''
  const constraint=err?.constraint_name??''

  if(code==='config_missing')
    return {status:503,code:'config_missing',retryable:false,error:'Multiplayer configuration is incomplete'}
  if(code==='config_invalid')
    return {status:503,code:'config_invalid',retryable:false,error:'Multiplayer server configuration is invalid'}
  if(code==='config_ca_missing')
    return {status:503,code:'config_ca_missing',retryable:false,error:'Database TLS certificate is missing from the server bundle'}
  if(code==='auth_unavailable')
    return {status:503,code:'auth_unavailable',retryable:true,error:'Authentication service is temporarily unavailable'}
  if(code==='28P01'||code==='28000')
    return {status:503,code:'db_auth_failed',retryable:false,error:'Database authentication failed. Check GAME_DATABASE_URL credentials.'}
  if(TLS_CODES.has(code))
    return {status:503,code:'db_tls_error',retryable:false,error:'Database TLS certificate verification failed.'}
  if(code==='42P01'||code==='3F000'||code==='42883')
    return {status:503,code:'db_schema_missing',retryable:false,error:'Multiplayer database migrations have not been applied.'}
  if(code==='42501')
    return {status:503,code:'db_permission_denied',retryable:false,error:'Database role lacks required multiplayer permissions.'}
  if(code==='23503'&&/uid|users/i.test(constraint))
    return {status:401,code:'db_user_missing',retryable:false,error:'Guest account no longer exists. Sign in again.'}
  if(code==='55P03'||code==='40001'||code==='40P01'||code==='53300')
    return {status:503,code:'db_busy',retryable:true,error:'Room is busy. Retrying shortly.'}
  if(code==='57014'||code==='CONNECT_TIMEOUT'||code==='ETIMEDOUT'||name==='TimeoutError')
    return {status:503,code:'db_timeout',retryable:true,error:'Database request timed out.'}
  if(UNREACHABLE_CODES.has(code))
    return {status:503,code:'db_unreachable',retryable:true,error:'Database is temporarily unreachable.'}
  if(name==='TypeError'&&/URL|Invalid/i.test(String(err?.message??'')))
    return {status:503,code:'config_invalid',retryable:false,error:'Multiplayer server configuration is invalid'}

  return {status:503,code:'db_error',retryable:true,error:'Multiplayer temporarily unavailable'}
}
