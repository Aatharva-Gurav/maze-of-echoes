import test from 'node:test'
import assert from 'node:assert/strict'
import { generate, validate } from '../src/game/generation/generator.js'
import { center, configurations, adjacent, TILE, directions } from '../src/game/generation/grid.js'
import { collision,fixtures } from '../src/game/physics/dungeon.js'
import { blockout } from './blockout.js'

for(const [difficulty,config] of Object.entries(configurations)) {
  test(difficulty+' • 50 deterministic, connected, traversable blockouts',()=>{
    const layouts=new Set()
    for(let seed=0;seed<50;seed++) {
      const maze=generate(difficulty,seed)
      const {grid,size,cells,rooms,shards}=maze
      assert.deepEqual(maze,generate(difficulty,seed))
      layouts.add(grid.join(''))
      assert.equal(size,config.size)
      assert.equal(validate(maze).size,cells.length)
      assert.equal(shards.length,config.shards)
      assert.ok(maze.pathLength>=size)
      for(const room of rooms) {
        assert.ok(room.width>=3 && room.width<=5 && room.height===3)
        assert.equal(grid.filter(v=>v===room.id).length,room.width*room.height)
        for(const door of room.doors) assert.equal(grid[door],1)
      }
      const shapes=fixtures(maze)
      const world=collision(maze,shapes)
      grid.forEach((code,id)=>{
        const {x,z}=center(id,size)
        if(!code) assert.ok(world.blocked(x,z))
      })
      assert.ok(cells.some(c=>c.code===1 && [1,2,4,8].includes(c.mask)))
      assert.ok(cells.some(c=>c.code===1 && [7,11,13,14,15].includes(c.mask)))
      const mesh=blockout(maze,shapes)
      assert.ok(mesh.boundingBox.min.x>0 && mesh.boundingBox.max.z<TILE*size)
      assert.equal(mesh.count,cells.length+shapes.boxes.length)
      assert.ok(!world.blocked(maze.start.x,maze.start.z))
      assert.ok(world.atExit(center(maze.exit,size)))
      for(const {id,mask} of cells) {
        const {x,z}=center(id,size)
        assert.ok(!world.blocked(x,z))
        adjacent(id,size).forEach((n,i)=>{
          const [dx,dz]=directions[i]
          assert.equal(Boolean(mask & 1<<i),Boolean(grid[n]))
          if(grid[n]) {
            if(n<id) return
            const player={x,z}
            world.move(player,dx*TILE,dz*TILE)
            assert.ok(Math.hypot(player.x-x-dx*TILE,player.z-z-dz*TILE)<.001,
              'Blocked connection at seed '+seed+' cell '+id+' direction '+i)
          } else assert.ok(world.blocked(x+dx*2.8,z+dz*2.8))
        })
      }
      mesh.dispose()
      mesh.material.dispose()
      mesh.geometry.dispose()
    }
    assert.equal(layouts.size,50)
  })
}

test('bad input and disconnected layouts are rejected',()=>{
  for(const seed of ['',undefined,null,NaN,-1,1.5,'no',4294967296])
    assert.throws(()=>generate('Standard',seed))
  assert.throws(()=>generate('Nightmare',2))
  const maze=generate('Expert',4294967295)
  adjacent(maze.spawn,maze.size).forEach(id=>maze.grid[id]=0)
  assert.throws(()=>validate(maze))
})
