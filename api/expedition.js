import {createClient} from '@supabase/supabase-js'
import postgres from 'postgres'
import {readFileSync} from 'node:fs'
import {rootCertificates} from 'node:tls'
import {handle,RequestError} from '../server/cloud.js'

// Supabase Root 2021 CA expires 26 April 2031.
// https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt
const ssl={
  rejectUnauthorized:true,
  ca:[...rootCertificates,readFileSync(new URL('../server/supabase-ca.crt',import.meta.url),'utf8')]
}
let auth,sql
export default async function expedition(req,res){
  res.setHeader('Cache-Control','private, no-store')
  const fail=(status,error)=>res.status(status).json({error})
  if(req.method!=='POST')return fail(405,'POST required')
  const {VITE_SUPABASE_URL:url,VITE_SUPABASE_PUBLISHABLE_KEY:key,GAME_DATABASE_URL:db}=process.env
  if(!url||!key||!db)return fail(503,'Multiplayer configuration is incomplete')
  if(!req.headers.authorization?.startsWith('Bearer '))return fail(401,'Sign in again')
  if(!req.headers['content-type']?.startsWith('application/json')||!req.body||Buffer.byteLength(JSON.stringify(req.body))>4096)
    return fail(400,'Invalid input size')
  try{
    auth??=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}})
    const {data,error}=await auth.auth.getClaims(req.headers.authorization.slice(7))
    const c=data?.claims
    if(error||!c?.sub||c.role!=='authenticated'||c.iss!==new URL('/auth/v1',url).href||c.aud!=='authenticated')
      return fail(401,'Session expired')
    sql??=postgres(db,{prepare:false,max:2,idle_timeout:15,connect_timeout:6,ssl})
    const hz=Math.min(10,Math.max(2,Number(process.env.GAME_HZ)||5))
    const result=await sql.begin(async tx=>{
      await tx.unsafe("set local lock_timeout='1500ms'")
      return handle((text,args=[])=>tx.unsafe(text,args),c.sub,req.body,hz)
    })
    return res.status(result.status??200).json(result)
  }catch(e){
    if(e instanceof RequestError)return fail(400,e.message)
    console.error('Expedition transaction failed',e.code??e.name)
    return fail(503,'Multiplayer temporarily unavailable')
  }
}
