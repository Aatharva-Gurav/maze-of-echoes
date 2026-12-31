import postgres from 'postgres'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {rootCertificates} from 'node:tls'

// Supabase Root 2021 CA expires 26 April 2031.
// https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt
let cachedSsl=null
const pools=new Map()

export function validateDatabaseUrl(raw){
  if(typeof raw!=='string')throw Object.assign(new Error('Database URL is missing'),{code:'config_missing'})
  const trimmed=raw.trim()
  if(!trimmed)throw Object.assign(new Error('Database URL is missing'),{code:'config_missing'})
  if(!/^postgres(ql)?:\/\//i.test(trimmed))
    throw Object.assign(new Error('Database URL must use postgres:// or postgresql://'),{code:'config_invalid'})
  return trimmed
}

export function loadSupabaseCa(){
  const candidates=[
    new URL('./supabase-ca.crt',import.meta.url),
    join(process.cwd(),'server','supabase-ca.crt')
  ]
  for(const target of candidates){
    try{
      const pem=readFileSync(target,'utf8')
      if(pem.includes('BEGIN CERTIFICATE'))return pem
    }catch{/* Try next static path. */}
  }
  throw Object.assign(new Error('Supabase Root CA certificate not found'),{code:'config_ca_missing'})
}

export function hasSupabaseCa(){
  try{loadSupabaseCa();return true}catch{return false}
}

function getSslOptions(){
  if(!cachedSsl){
    cachedSsl={
      rejectUnauthorized:true,
      ca:[...rootCertificates,loadSupabaseCa()]
    }
  }
  return cachedSsl
}

export function getDatabasePool(rawUrl){
  const dbUrl=validateDatabaseUrl(rawUrl)
  let pool=pools.get(dbUrl)
  if(!pool){
    const ssl=getSslOptions()
    pool=postgres(dbUrl,{
      prepare:false,
      max:2,
      idle_timeout:15,
      connect_timeout:6,
      ssl
    })
    pools.set(dbUrl,pool)
  }
  return pool
}
