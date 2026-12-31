import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import {attach} from './server/socket.js'

function rooms(server){
  if(server.httpServer)attach(server.httpServer)
}
export default defineConfig({plugins:[react(),{name:'private-rooms',configureServer:rooms,configurePreviewServer:rooms}]})
