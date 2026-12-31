import { center, TILE } from '../generation/grid.js'

// Cache the explored floor and landmarks. Only the moving arrow is composited per pose.
export function createMap(run) {
  const {layout,seen,collected}=run
  const {size,rooms,shards,exit,spawn}=layout
  const layer=document.createElement('canvas')
  const step=18
  layer.width=layer.height=size*step
  const ink=layer.getContext('2d')
  let revision='', last='', previous=null
  function mark(id,label,color) {
    if(!seen.has(id)) return
    const {x,z}=center(id,size)
    ink.fillStyle=color
    ink.font='bold 17px Georgia'
    ink.textAlign='center'
    ink.textBaseline='middle'
    ink.fillText(label,(x/TILE+.5)*step,(z/TILE+.5)*step)
  }
  function refresh() {
    ink.clearRect(0,0,layer.width,layer.height)
    for(const id of seen) {
      const x=(id%size)*step,y=Math.floor(id/size)*step
      ink.fillStyle=layout.grid[id]===1?'#45637a':'#637987'
      ink.fillRect(x,y,step,step)
      ink.strokeStyle='#cbbd97'
      ink.lineWidth=1.5
      for(const [n,dx,dy,w,h] of [[-size,0,0,1,0],[size,0,1,1,0],[-1,0,0,0,1],[1,1,0,0,1]]) {
        if(layout.grid[id+n]) continue
        ink.beginPath()
        ink.moveTo(x+dx*step,y+dy*step)
        ink.lineTo(x+(dx+w)*step,y+(dy+h)*step)
        ink.stroke()
      }
    }
    for(const room of rooms.slice(2)) {
      if(room.type==='Secret')continue
      const code=room.type==='Collapsed'?'R':room.type[0]
      mark(shards.includes(room.center)?room.center-1:room.center,code,'#e9f7ff')
    }
    mark(spawn,'⌂','#fff1c6')
    mark(exit,'◎','#62ffea')
    for(const id of shards)if(collected.has(id))mark(id,'✓','#cee2da')
  }
  return (canvas,player,yaw,large)=>{
    if(!canvas) return
    const version=seen.size+'-'+collected.size
    const enemies=run.journey?.enemies.filter(e=>e.hp)??[]
    const pose=[...enemies.flatMap(e=>[e.x,e.z]),player.x.toFixed(2),player.z.toFixed(2),yaw.toFixed(2),large,version].join(',')
    if(canvas===previous && last===pose) return
    previous=canvas
    last=pose
    if(version!==revision) { refresh(); revision=version }
    const ctx=canvas.getContext('2d'),w=canvas.width
    const scale=large?w/layer.width:w/(step*10)
    const x=(player.x/TILE+.5)*step*scale, y=(player.z/TILE+.5)*step*scale
    const ox=large?0:w/2-x,oy=large?0:w/2-y
    ctx.clearRect(0,0,w,w)
    ctx.drawImage(layer,ox,oy,layer.width*scale,layer.height*scale)
    for(const e of enemies){
      ctx.fillStyle=e.boss?'#ffbb55':'#ff6856'
      ctx.beginPath()
      ctx.arc(ox+(e.x/TILE+.5)*step*scale,oy+(e.z/TILE+.5)*step*scale,e.warden?7:5,0,Math.PI*2)
      ctx.fill()
    }
    ctx.save()
    ctx.translate(x+ox,y+oy)
    ctx.rotate(-yaw)
    ctx.scale(w/400,w/400)
    ctx.fillStyle='#6efaff'
    ctx.strokeStyle='#05192a'
    ctx.lineWidth=2
    ctx.beginPath()
    ctx.moveTo(0,-16)
    ctx.lineTo(11,12)
    ctx.lineTo(0,7)
    ctx.lineTo(-11,12)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
}
