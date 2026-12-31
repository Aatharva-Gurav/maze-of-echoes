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
  for(let index=1;index<5;index++){
    room.spawn(a,index);room.spawn(b,index)
    const s=room.world(index).run.seals.rune
    const use=symbol=>room.input(a,{type:'use',index,symbol})
    use(-1)
    assert.equal(s.state.turns,0)
    for(const symbol of s.solution){
      use(symbol)
      assert.deepEqual(room.snapshot(b).seals[0].board,s.state.board)
    }
    assert.ok(s.solved)
    assert.equal(room.open(room.world(index),b),false)
  }
})
