import test from 'node:test'
import assert from 'node:assert/strict'
import { createRun } from '../src/game/systems/expedition.js'
import { generate } from '../src/game/generation/generator.js'
import { center } from '../src/game/generation/grid.js'

test('clock excludes loading, pause and time after the exit',()=>{
  let time=0
  const run=createRun(generate('Standard',37),()=>time)
  time=5310
  run.resume()
  time+=5100
  run.pause()
  time+=33000
  run.resume()
  time+=1500
  run.finish()
  time+=20000
  run.resume()
  assert.equal(run.duration(),6600)
  assert.equal(run.summary().time,'00:06')
})

test('local discovery, one pickup per shard and fresh replay',()=>{
  const maze=generate('Expert',18223)
  const run=createRun(maze)
  assert.ok(run.seen.has(maze.spawn) && !run.seen.has(maze.exit))
  for(const id of maze.shards) {
    const p=center(id,maze.size)
    assert.equal(run.visit(p),true)
    assert.equal(run.visit(p),false)
    assert.ok(run.seen.has(id) && run.seen.has(maze.spawn))
  }
  assert.equal(run.summary().collected,maze.shards.length)
  const replay=createRun(maze)
  assert.equal(replay.collected.size,0)
  replay.visit(center(maze.exit,maze.size))
  replay.finish()
  assert.ok(replay.seen.has(maze.exit))
  assert.equal(replay.summary().collected,0)
})
