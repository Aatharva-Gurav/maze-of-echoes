import {test} from 'node:test'
import assert from 'node:assert/strict'
import {generateKeyPairSync,sign,randomUUID} from 'node:crypto'
import {createClient} from '@supabase/supabase-js'
import {
  expectedIssuer,
  extractBearerToken,
  normalizeSupabaseUrl,
  validateClaims,
  verifySupabaseToken
} from '../server/auth.js'
import {classifyServerError} from '../server/errors.js'
import {hasSupabaseCa,loadSupabaseCa} from '../server/db.js'
import expedition from '../api/expedition.js'
import health from '../api/health.js'

const BASE='https://exampleproj.supabase.co'
const ISS=BASE+'/auth/v1'
const NOW=1800000000
const UID='11111111-2222-3333-4444-555555555555'

function b64url(input){
  return Buffer.from(input).toString('base64url')
}

function makeEs256Token(payload,privateKey,kid='test-kid'){
  const header={alg:'ES256',typ:'JWT',kid}
  const head=b64url(JSON.stringify(header))
  const body=b64url(JSON.stringify(payload))
  const sig=sign('sha256',Buffer.from(`${head}.${body}`),{key:privateKey,dsaEncoding:'ieee-p1363'})
  return `${head}.${body}.${sig.toString('base64url')}`
}

function mockRes(){
  const headers={}
  const res={
    statusCode:200,
    body:null,
    setHeader(k,v){headers[k.toLowerCase()]=v},
    getHeader(k){return headers[k.toLowerCase()]},
    status(n){this.statusCode=n;return this},
    json(v){this.body=v;return this}
  }
  return res
}

function validClaims(overrides={}){
  return {
    sub:UID,
    role:'authenticated',
    aud:'authenticated',
    iss:ISS,
    is_anonymous:true,
    iat:NOW-60,
    exp:NOW+3600,
    ...overrides
  }
}

test('reproduces original issuer URL comparison and verifies normalized expectedIssuer',()=>{
  // Standard Supabase URL: Node URL.href produces NO trailing slash.
  assert.equal(new URL('/auth/v1',BASE).href,ISS)
  assert.equal(new URL('/auth/v1',BASE+'/').href,ISS)
  // Original comparison fails for a subpath Supabase URL (proxy/self-hosted).
  const subpath='https://proxy.example.com/supabase'
  assert.notEqual(new URL('/auth/v1',subpath).href,subpath+'/auth/v1')
  assert.equal(expectedIssuer(subpath),subpath+'/auth/v1')
  assert.equal(expectedIssuer(subpath+'/'),subpath+'/auth/v1')
  // Handles whitespace, trailing slashes, and pasted /auth/v1 suffix.
  assert.equal(expectedIssuer(`  ${BASE}/  `),ISS)
  assert.equal(expectedIssuer(BASE+'/auth/v1/'),ISS)
  // Rejects invalid URLs, non-HTTPS remote URLs, credentials, query, and hash.
  assert.throws(()=>normalizeSupabaseUrl(''),{code:'config_missing'})
  assert.throws(()=>normalizeSupabaseUrl('not-a-url'),{code:'config_invalid'})
  assert.throws(()=>normalizeSupabaseUrl('http://exampleproj.supabase.co'),{code:'config_invalid'})
  assert.throws(()=>normalizeSupabaseUrl('https://user:pass@exampleproj.supabase.co'),{code:'config_invalid'})
  assert.throws(()=>normalizeSupabaseUrl('https://exampleproj.supabase.co?foo=1'),{code:'config_invalid'})
  assert.throws(()=>normalizeSupabaseUrl('https://exampleproj.supabase.co#frag'),{code:'config_invalid'})
  // Allows localhost HTTP for local Supabase dev.
  assert.equal(expectedIssuer('http://127.0.0.1:54321'),'http://127.0.0.1:54321/auth/v1')
})

test('extractBearerToken enforces strict Bearer JWT formatting',()=>{
  const jwt=`${b64url('{}')}.${b64url('{}')}.${b64url('sig')}`
  assert.equal(extractBearerToken('Bearer '+jwt),jwt)
  assert.equal(extractBearerToken('bearer '+jwt),jwt)
  assert.equal(extractBearerToken(undefined),null)
  assert.equal(extractBearerToken(''),null)
  assert.equal(extractBearerToken('Basic abc'),null)
  assert.equal(extractBearerToken('Bearer not-a-jwt'),null)
  assert.equal(extractBearerToken('Bearer a.b.c extra'),null)
})

test('validateClaims accepts valid anonymous authenticated claims and rejects bad claims',()=>{
  const ok=validateClaims(validClaims(),ISS,NOW)
  assert.deepEqual(ok,{ok:true,sub:UID,isAnonymous:true})

  // Single trailing slash on issuer claim is normalized safely.
  assert.equal(validateClaims(validClaims({iss:ISS+'/'}),ISS,NOW).ok,true)

  // Incorrect issuers rejected.
  for(const bad of [
    'https://other.supabase.co/auth/v1',
    BASE+'/auth/v2',
    BASE+'/auth/v1/extra',
    ISS+'//',
    ISS+'?a=1',
    '',
    undefined
  ]){
    const res=validateClaims(validClaims({iss:bad}),ISS,NOW)
    assert.equal(res.ok,false,'Should reject issuer: '+String(bad))
    assert.equal(res.code,'auth_invalid_iss')
  }

  // Missing / non-UUID subject rejected.
  assert.equal(validateClaims(validClaims({sub:undefined}),ISS,NOW).code,'auth_invalid_sub')
  assert.equal(validateClaims(validClaims({sub:'not-a-uuid'}),ISS,NOW).code,'auth_invalid_sub')

  // Wrong role rejected.
  assert.equal(validateClaims(validClaims({role:'anon'}),ISS,NOW).code,'auth_invalid_role')
  assert.equal(validateClaims(validClaims({role:'service_role'}),ISS,NOW).code,'auth_invalid_role')

  // Wrong audience rejected.
  assert.equal(validateClaims(validClaims({aud:'anon'}),ISS,NOW).code,'auth_invalid_aud')
  assert.equal(validateClaims(validClaims({aud:['authenticated']}),ISS,NOW).code,'auth_invalid_aud')

  // Expired / missing exp rejected.
  assert.equal(validateClaims(validClaims({exp:NOW}),ISS,NOW).code,'auth_expired')
  assert.equal(validateClaims(validClaims({exp:NOW-10}),ISS,NOW).code,'auth_expired')
  assert.equal(validateClaims(validClaims({exp:undefined}),ISS,NOW).code,'auth_missing_exp')

  // Future nbf rejected, active nbf accepted.
  assert.equal(validateClaims(validClaims({nbf:NOW+60}),ISS,NOW).code,'auth_not_active')
  assert.equal(validateClaims(validClaims({nbf:NOW}),ISS,NOW).ok,true)
})

test('verifySupabaseToken performs real ES256 verification through supabase-js getClaims',async()=>{
  const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'})
  const otherPair=generateKeyPairSync('ec',{namedCurve:'prime256v1'})
  const jwk={...publicKey.export({format:'jwk'}),kid:'test-kid',alg:'ES256',use:'sig'}
  const authClient=createClient(BASE,'sb_publishable_test_key',{
    auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false},
    global:{
      fetch:async input=>{
        const target=String(input)
        if(target.endsWith('/.well-known/jwks.json')){
          return new Response(JSON.stringify({keys:[jwk]}),{
            status:200,headers:{'Content-Type':'application/json'}
          })
        }
        return new Response('Unexpected fetch: '+target,{status:500})
      }
    }
  })

  const liveNow=Math.floor(Date.now()/1000)
  const sub=randomUUID()
  const good=makeEs256Token(validClaims({sub,iat:liveNow-10,exp:liveNow+300}),privateKey)
  const resOk=await verifySupabaseToken({authClient,token:good,issuer:ISS,nowSeconds:liveNow})
  assert.deepEqual(resOk,{ok:true,sub,isAnonymous:true})

  const badSig=makeEs256Token(validClaims({sub,iat:liveNow-10,exp:liveNow+300}),otherPair.privateKey)
  const resSig=await verifySupabaseToken({authClient,token:badSig,issuer:ISS,nowSeconds:liveNow})
  assert.equal(resSig.ok,false)
  assert.equal(resSig.status,401)

  const expired=makeEs256Token(validClaims({sub,iat:liveNow-600,exp:liveNow-60}),privateKey)
  const resExp=await verifySupabaseToken({authClient,token:expired,issuer:ISS,nowSeconds:liveNow})
  assert.equal(resExp.ok,false)
  assert.equal(resExp.status,401)
  assert.equal(resExp.code,'auth_expired')

  const badIss=makeEs256Token(validClaims({sub,iss:'https://evil.supabase.co/auth/v1',iat:liveNow-10,exp:liveNow+300}),privateKey)
  const resIss=await verifySupabaseToken({authClient,token:badIss,issuer:ISS,nowSeconds:liveNow})
  assert.equal(resIss.ok,false)
  assert.equal(resIss.status,401)
  assert.equal(resIss.code,'auth_invalid_iss')

  const brokenAuth={auth:{getClaims:async()=>({data:null,error:Object.assign(new Error('fetch failed'),{name:'AuthRetryableFetchError',status:0})})}}
  const resDown=await verifySupabaseToken({authClient:brokenAuth,token:good,issuer:ISS,nowSeconds:liveNow})
  assert.equal(resDown.ok,false)
  assert.equal(resDown.status,503)
  assert.equal(resDown.code,'auth_unavailable')
  assert.equal(resDown.retryable,true)
})

test('api/expedition and api/health enforce method, config, auth and body checks safely',async()=>{
  const keys=['VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY','GAME_DATABASE_URL']
  const saved=Object.fromEntries(keys.map(k=>[k,process.env[k]]))
  try{
    for(const k of keys)delete process.env[k]

    const getExp=mockRes()
    await expedition({method:'GET',headers:{}},getExp)
    assert.equal(getExp.statusCode,405)
    assert.equal(getExp.body.code,'method_not_allowed')

    const noCfg=mockRes()
    await expedition({method:'POST',headers:{}},noCfg)
    assert.equal(noCfg.statusCode,503)
    assert.equal(noCfg.body.code,'config_missing')
    assert.equal(noCfg.body.retryable,false)

    const postHealth=mockRes()
    await health({method:'POST',headers:{}},postHealth)
    assert.equal(postHealth.statusCode,405)

    const healthNoCfg=mockRes()
    await health({method:'GET',headers:{}},healthNoCfg)
    assert.equal(healthNoCfg.statusCode,503)
    assert.equal(healthNoCfg.body.ok,false)
    assert.equal(healthNoCfg.body.config.caCert,true)
    assert.equal(healthNoCfg.body.config.databaseUrl,false)
    assert.equal(healthNoCfg.body.code,'config_missing')

    process.env.VITE_SUPABASE_URL=BASE
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY='sb_publishable_test'
    process.env.GAME_DATABASE_URL='postgresql://postgres:secret@localhost:6543/postgres'

    const noAuth=mockRes()
    await expedition({method:'POST',headers:{'content-type':'application/json'},body:{type:'create'}},noAuth)
    assert.equal(noAuth.statusCode,401)
    assert.equal(noAuth.body.code,'auth_missing')

    const jwt=`${b64url('{}')}.${b64url('{}')}.${b64url('sig')}`
    const badCt=mockRes()
    await expedition({method:'POST',headers:{authorization:'Bearer '+jwt,'content-type':'text/plain'},body:'hi'},badCt)
    assert.equal(badCt.statusCode,400)
    assert.equal(badCt.body.code,'invalid_input')

    const badArray=mockRes()
    await expedition({method:'POST',headers:{authorization:'Bearer '+jwt,'content-type':'application/json'},body:[]},badArray)
    assert.equal(badArray.statusCode,400)
    assert.equal(badArray.body.code,'invalid_input')

    const tooBig=mockRes()
    await expedition({method:'POST',headers:{authorization:'Bearer '+jwt,'content-type':'application/json'},body:{pad:'x'.repeat(4200)}},tooBig)
    assert.equal(tooBig.statusCode,400)
    assert.equal(tooBig.body.code,'invalid_input')
  }finally{
    for(const k of keys){
      if(saved[k]===undefined)delete process.env[k]
      else process.env[k]=saved[k]
    }
  }
})

test('bundled Supabase CA certificate is readable and server error classifier hides secrets',()=>{
  assert.equal(hasSupabaseCa(),true)
  assert.match(loadSupabaseCa(),/BEGIN CERTIFICATE/)

  assert.equal(classifyServerError({code:'28P01',message:'password for secret@host'}).code,'db_auth_failed')
  assert.equal(classifyServerError({code:'28P01'}).retryable,false)
  assert.equal(classifyServerError({code:'42P01'}).code,'db_schema_missing')
  assert.equal(classifyServerError({code:'42883'}).code,'db_schema_missing')
  assert.equal(classifyServerError({code:'3F000'}).code,'db_schema_missing')
  assert.equal(classifyServerError({code:'42501'}).code,'db_permission_denied')
  assert.equal(classifyServerError({code:'23503',constraint_name:'rate_limits_uid_fkey'}).status,401)
  assert.equal(classifyServerError({code:'55P03'}).code,'db_busy')
  assert.equal(classifyServerError({code:'55P03'}).retryable,true)
  assert.equal(classifyServerError({code:'57014'}).code,'db_timeout')
  assert.equal(classifyServerError({code:'ENOTFOUND'}).code,'db_unreachable')
  assert.equal(classifyServerError({code:'57P03'}).code,'db_unreachable')
  assert.equal(classifyServerError({code:'SELF_SIGNED_CERT_IN_CHAIN'}).code,'db_tls_error')
  assert.equal(classifyServerError({code:'SELF_SIGNED_CERT_IN_CHAIN'}).retryable,false)
})
