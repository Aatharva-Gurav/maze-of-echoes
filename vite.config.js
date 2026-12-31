import { defineConfig,loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

import {attach} from './server/socket.js'

function shim(res){
  res.status=n=>{res.statusCode=n;return res}
  res.json=body=>{
    if(res.writableEnded)return
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify(body))
  }
}

function rooms(server){
  const env=loadEnv(server.config.mode,process.cwd(),'')
  if(!env.VITE_SUPABASE_URL&&!env.VITE_SUPABASE_PUBLISHABLE_KEY){
    if(server.httpServer&&!server.config.isPreview)attach(server.httpServer)
    return
  }
  for(const k of ['VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY','GAME_DATABASE_URL','GAME_HZ'])
    if(env[k])process.env[k]=env[k]
  server.middlewares.use('/api/health',async(req,res)=>{
    shim(res)
    try{
      const {default:handler}=await import('./api/health.js')
      await handler(req,res)
    }catch(e){
      console.error('Local health middleware error',e?.code??e?.name)
      res.status(500).json({ok:false,error:'Health check failed',code:'local_handler_error'})
    }
  })
  server.middlewares.use('/api/expedition',async(req,res)=>{
    shim(res)
    let raw=''
    try{
      for await(const chunk of req){
        raw+=chunk
        if(Buffer.byteLength(raw,'utf8')>4096)return res.status(413).json({error:'Input too large',code:'invalid_input'})
      }
      req.body=raw?JSON.parse(raw):null
    }catch{
      return res.status(400).json({error:'Invalid JSON body',code:'invalid_input'})
    }
    try{
      const {default:handler}=await import('./api/expedition.js')
      await handler(req,res)
    }catch(e){
      console.error('Local expedition middleware error',e?.code??e?.name)
      res.status(500).json({error:'Multiplayer server error',code:'local_handler_error'})
    }
  })
}
export default defineConfig({plugins:[react(),{name:'private-rooms',configureServer:rooms,configurePreviewServer:rooms}]})
