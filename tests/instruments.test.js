import {distances,cellAt} from '../src/game/generation/grid.js'
import {aim,useStone} from '../src/game/systems/altar.js'
import {face} from '../src/game/systems/altar.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {begin,enter} from '../src/game/systems/campaign.js'
import {encode,decode} from '../src/game/systems/save.js'
import {Room} from '../server/room.js'

for(const difficulty of ['Beginner','Standard','Expert']){
  test(difficulty+' · seeded altar solutions, partial saves and resets',()=>{
    for(let seed=0;seed<10;seed++){
      let last=0
      for(let i=0;i<5;i++){
        const r=begin(difficulty,seed,i,Array(i).fill({ms:1,score:0,shards:0,kills:0}))
        enter(r,{atExit:()=>false},()=>{})
        const s=r.seals.rune
        assert.ok(s.solution.length>=last)
        last=s.solution.length
        if(!i)continue
        assert.ok(!s.solved)
        assert.equal(s.press('invalid'),'wrong')
        s.press(s.solution[0])
        s.reset()
        assert.deepEqual(s.state.board,s.puzzle.initial)
        s.press(s.solution[0])
        const copy=decode(encode(r)).seals.rune
        assert.deepEqual(copy.state.board,s.state.board)
        for(const key of s.solution.slice(1)){
          assert.ok(!copy.solved)
          assert.notEqual(copy.press(key),'wrong')
        }
        assert.ok(copy.solved)
      }
    }
  })
}
test('room validates instrument moves and shares each intermediate board',()=>{
  const room=new Room({},58)
  const a=room.join('A'),b=room.join('B')
  a.ready=b.ready=true
  room.start(a)
  for(let index=0;index<5;index++){
    room.spawn(a,index);room.spawn(b,index)
    const run=room.world(index).run
    const {rune:s,start,targets}=run.seals
    const use=key=>{
      const button=run.buttons.find(t=>t.key===key)
      const d=start.z-targets[0].z-face
      const yaw=Math.atan2(-button.x,d)
      room.input(a,{type:'use',index,yaw,pitch:Math.atan2(button.y-1.65,d/Math.cos(yaw))})
    }
    for(const t of targets.filter(t=>t.kind==='tablet'&&t.seal!==s)){
      Object.assign(a.pose,start)
      use(s.solution[0])
      assert.equal(s.state.progress,0)
      assert.equal(s.state.turns??0,0)
      Object.assign(a.pose,{x:t.x,z:t.z+2})
      room.input(a,{type:'use',index,yaw:0,pitch:-.2})
    }
    assert.equal(room.snapshot(b).seals[0].clues,3)
    Object.assign(a.pose,start)
    use(s.solution[0])
    use('reset')
    assert.equal(s.state.progress,0)
    for(const symbol of s.solution){
      use(symbol)
      assert.deepEqual(room.snapshot(b).seals[0].board,s.state.board)
    }
    assert.ok(s.solved)
    assert.equal(room.open(room.world(index),b),false)
  }
})
test('both inscriptions reachable before solving, partial discovery survives leaving spawn',()=>{
  for(const difficulty of ['Beginner','Standard','Expert'])for(let seed=0;seed<10;seed++){
    const run=begin(difficulty,seed)
    const {seals,layout,pose}=run
    const grid=layout.grid.slice()
    for(const g of seals.gates)if(!g.local)grid[g.id]=0
    const paths=distances({grid,size:layout.size},layout.spawn)
    for(const t of seals.targets.filter(t=>t.kind==='tablet'&&t.seal!==seals.rune)){
      Object.assign(pose,{x:t.x,z:t.z+2,pitch:-.2})
      assert.ok(paths.has(cellAt(pose,layout.size)))
      run.visit(pose)
      assert.equal(aim(run,pose,seals.targets),t)
      useStone(run,t,{cue(){}},()=>{})
      const saved=decode(encode(run))
      assert.equal(saved.seals.rune.state.clues,t.seal===seals.floor?1:3)
      assert.equal(saved.journey.unlocked,false)
    }
  }
})
