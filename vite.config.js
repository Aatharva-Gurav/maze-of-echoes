import { defineConfig,loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

import {attach} from './server/socket.js'

function rooms(server){
  const env=loadEnv(server.config.mode,process.cwd(),'')
  if(!env.VITE_SUPABASE_URL&&!env.VITE_SUPABASE_PUBLISHABLE_KEY){
    if(server.httpServer&&!server.config.isPreview)attach(server.httpServer)
    return
  }
  for(const k of ['VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY','GAME_DATABASE_URL','GAME_HZ'])
    if(env[k])process.env[k]=env[k]
  server.middlewares.use('/api/expedition',async(req,res)=>{
    res.status=n=>{res.statusCode=n;return res}
    res.json=body=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(body))}
    try{
      let raw=''
      for await(const chunk of req){
        raw+=chunk
        if(raw.length>4096)return res.status(413).json({error:'Input too large'})
      }
      req.body=raw?JSON.parse(raw):null
      const {default:handler}=await import('./api/expedition.js')
      await handler(req,res)
    }catch{res.status(400).json({error:'Invalid request'})}
  })
}
export default defineConfig({plugins:[react(),{name:'private-rooms',configureServer:rooms,configurePreviewServer:rooms}]})
