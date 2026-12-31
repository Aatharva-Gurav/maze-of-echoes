import {randomStream} from '../generation/random.js'

const moves=['A → B','A → C','B → A','B → C','C → A','C → B']
const pours=['Fill A','Fill B','Empty A','Empty B','A → B','B → A']
const range=n=>Array.from({length:n},(_,i)=>i)
const same=(a,b)=>a.every((x,i)=>x===b[i])

// All transitions are pure. Room hosts and solo games run the same rules.
// Each elbow connects direction n to n+1 (north, east, south, west).
export function water(board){
  const wet=new Set()
  let id=0,entry=3
  while(id>=0&&id<6&&!wet.has(id)){
    const a=board[id],b=(a+1)%4
    if(entry!==a&&entry!==b)break
    wet.add(id)
    const out=entry===a?b:a
    if((out===1&&id%3===2)||(out===3&&id%3===0))break
    id+=[-3,1,3,-1][out]
    entry=(out+2)%4
  }
  return wet
}

export function instrument(index,layout){
  const {shuffle,random}=randomStream(layout.seed+915)
  const rank=['Beginner','Standard','Expert'].indexOf(layout.difficulty)
  let name,rule,initial,options,move,won,solution,goal
  if(index===1){
    name='The tide locks'
    rule='Turn each elbow clockwise to carry water from the west inlet to the east outlet. Connect all six pipes.'
    // Snake through a 2 by 3 manifold with both external ports facing out.
    goal=[2,1,2,0,3,0]
    options=range(6)
    const turns=shuffle(rank===0?[2,1,1,1,0,0]:rank===1?[2,2,1,1,0,0]:[3,1,1,1,0,0])
    initial=goal.map((n,i)=>(n+4-turns[i])%4)
    solution=options.flatMap(i=>Array(turns[i]).fill(i))
    move=(a,i)=>a.map((x,j)=>i===j?(x+1)%4:x)
    won=a=>same(a,goal)
  }else if(index===2){
    name='The cooling crucible'
    const flip=random()<.5
    goal=flip?[3,5]:[5,3]
    rule='Measure exactly 4 litres in the larger vessel. A pour stops when the source empties or the destination fills.'
    initial=[0,0]
    options=pours
    solution=(flip?[1,5,2,5,1,5]:[0,4,3,4,0,4]).map(i=>options[i])
    move=(a,key)=>{
      const b=a.slice(),n=options.indexOf(key),i=n%2
      if(n<4)b[i]=n<2?goal[i]:0
      else{
        const amount=Math.min(b[i],goal[1-i]-b[1-i])
        b[i]-=amount;b[1-i]+=amount
      }
      return b
    }
    won=a=>a.includes(4)
  }else if(index===3){
    name='The frost spires'
    const dest=random()<.5?1:2
    goal=Array(3).fill(dest)
    rule='Move the stack to '+('ABC'[dest])+'. Only the top ring may move. Never place a wider ring on a narrower one.'
    initial=[0,0,0]
    options=moves
    const transfer=(n,a,b,c)=>n?[...transfer(n-1,a,c,b),'ABC'[a]+' → '+'ABC'[b],...transfer(n-1,c,b,a)]:[]
    solution=transfer(3,0,dest,3-dest)
    move=(a,key)=>{
      const from='ABC'.indexOf(key[0]),to='ABC'.indexOf(key.at(-1))
      const disk=a.indexOf(from),top=a.indexOf(to)
      if(disk<0||top>=0&&top<disk)return a
      return a.map((v,i)=>i===disk?to:v)
    }
    won=a=>same(a,goal)
  }else{
    name='The living roots'
    rule='Wake every seed. Touching a seed reverses its light and the light of its neighbours above, below, left and right.'
    const width=rank===2?6:3
    goal=range(width*3).map(()=>1)
    options=range(goal.length)
    solution=shuffle(options.slice()).slice(0,rank===2?11:8)
    move=(a,key)=>a.map((v,i)=>Math.abs(i%width-key%width)+Math.abs(Math.floor(i/width)-Math.floor(key/width))<=1?1-v:v)
    initial=solution.reduce(move,goal)
    won=a=>same(a,goal)
  }
  return {name,rule,initial,options,move,won,solution,goal}
}

export function install(run,index){
  if(!index)return
  const seal=run.seals.rune
  const puzzle=instrument(index,run.layout)
  Object.assign(seal,{puzzle,name:puzzle.name,options:puzzle.options,solution:puzzle.solution})
  const {state}=seal
  seal.reset=()=>Object.assign(state,{board:puzzle.initial.slice(),progress:0,turns:0})
  seal.reset()
  Object.defineProperty(seal,'solved',{get:()=>puzzle.won(state.board)})
  seal.press=key=>{
    if(seal.solved)return 'sealed'
    if(!puzzle.options.includes(key))return 'wrong'
    const next=puzzle.move(state.board,key)
    if(same(next,state.board))return 'wrong'
    state.board=next
    state.turns++
    state.progress=seal.solved?puzzle.solution.length:0
    return seal.solved?'solved':'correct'
  }
  run.seals.targets[0].prompt='Operate '+puzzle.name.toLowerCase()
  run.seals.targets[1].prompt='Read the mechanism notes'
}
