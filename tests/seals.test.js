import test from 'node:test'
import assert from 'node:assert/strict'
import {generate} from '../src/game/generation/generator.js'
import {createSeals} from '../src/game/systems/seals.js'
import {focus} from '../src/game/systems/interaction.js'
import {fixtures,collision} from '../src/game/physics/dungeon.js'

for(const difficulty of ['Beginner','Standard','Expert']) test(difficulty+' • 50 seeded seals, clues, sightlines and doors',()=>{
  for(let seed=0;seed<50;seed++) {
    const layout=generate(difficulty,seed)
    const {start,rune,targets,gates}=createSeals(layout)
    const {boxes}=fixtures(layout)
    boxes.push(...targets,...gates)
    const world=collision(layout,{boxes})
    assert.equal(focus(start,targets,boxes),targets[0])
    assert.equal(focus({...start,z:start.z+2},targets,boxes),null)
    assert.equal(focus(start,targets,[{x:start.x,z:start.z-1,w:2,d:.1}]),null)
    assert.deepEqual(rune.solution,createSeals(layout).rune.solution)
    assert.equal(targets[1].seal,rune)
    assert.equal(rune.press(rune.options.find(x=>x!==rune.solution[0])),'wrong')
    assert.equal(rune.state.progress,0)
    for(const gate of gates) assert.ok(world.blocked(gate.x,gate.z))
    rune.solution.forEach(s=>rune.press(s))
    assert.ok(rune.solved)
    assert.equal(rune.press('wrong'),'sealed')
    rune.advance(2)
    for(const gate of gates) assert.equal(world.blocked(gate.x,gate.z),gate.seal!==rune)
  }
})
