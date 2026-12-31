import { fires, gates } from '../physics/level'

export function createSound() {
  let context, master, wind, hum, crackle, noise, biome=0
  function node(kind, value, output) {
    const source = kind==='noise' ? context.createBufferSource() : context.createOscillator()
    if(kind==='noise') {
      source.buffer=noise
      source.loop=true
    } else source.frequency.value=value
    const filter=context.createBiquadFilter()
    filter.frequency.value=value
    const gain=context.createGain()
    gain.gain.value=0
    source.connect(filter).connect(gain).connect(output)
    source.start()
    return {source, filter, gain:gain.gain}
  }
  function unlock() {
    if(!window.AudioContext) return
    if(!context) {
      context=new AudioContext()
      master=context.createGain()
      master.gain.value=0
      master.connect(context.destination)
      noise=context.createBuffer(1,context.sampleRate*4,context.sampleRate)
      const samples=noise.getChannelData(0)
      for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1
      wind=node('noise',360,master)
      hum=node('tone',77,master)
      crackle=node('noise',2900,master)
    }
    context.resume().catch(()=>{})
  }
  function volume({mute,volume}) {
    if(context) master.gain.setTargetAtTime(mute?0:volume/100,context.currentTime,.025)
  }
  function cue(name) {
    if(!context) return
    const effect = {
      slash:['noise',1850,.59,.32],cleave:['noise',825,.86,.58],
      pulse:['tone',373,.19,.58],equip:['noise',3120,.16,.18],
      evade:['noise',710,.48,.39],drink:['tone',520,.12,.53],
      clang:['tone',1708,.14,.43],collapse:['noise',290,1.33,1.13],
      footstep:['noise',[560,1750,390,2650,910][biome],.59,biome===1?.35:.19], select:['tone',730,.08,.085],
      complete:['noise',1250,.22,1.2], rune:['tone',470,.12,.54],
      wrong:['tone',118,.25,.48], correct:['tone',648,.14,.56],
      plate:['noise',250,1.1,.42],lever:['noise',840,.68,.32],
      whisper:['noise',2250,.14,1.65],
      tide:['noise',2480,.62,.34],ash:['tone',122,.21,1.18],frost:['tone',1480,.085,.72],
      warning:['tone',207,.23,.6],spikes:['noise',1200,.92,.38],
      darts:['noise',4400,.45,.24],mist:['noise',685,.46,2],hit:['noise',180,1.7,.63],
      chest:['noise',635,.86,.72],
      solved:['tone',915,.2,1.3], door:['noise',190,1.6,2.1], reward:['tone',1300,.1,.7],
    }[name]
    const [kind,hz,level,duration]=effect
    const {source,gain}=node(kind,hz*(.94+Math.random()*.12),master)
    const t=context.currentTime
    if(name==='ash'||name==='frost')source.frequency.exponentialRampToValueAtTime(name==='ash'?495:420,t+duration*.8)
    if(name==='pulse'||name==='drink')source.frequency.exponentialRampToValueAtTime(hz*1.7,t+duration*.74)
    if(name==='clang'||name==='collapse') {
      const strike=node('noise',name==='clang'?3650:760,master)
      strike.gain.setValueAtTime(.36,t)
      strike.gain.exponentialRampToValueAtTime(.0001,t+.19)
      strike.source.stop(t+.2)
    }
    gain.setValueAtTime(0,t)
    gain.linearRampToValueAtTime(level,t+.009)
    gain.exponentialRampToValueAtTime(.0001,t+duration)
    source.stop(t+duration)
  }
  return {
    unlock,volume,cue,
    update({x,z},time,level) {
      if(!context) return
      const distance=list=>Math.min(...list.map(([a,b])=>Math.hypot(x-a,z-b)))
      biome=level?.index??0
      wind.filter.frequency.value=[360,3200,154,970,510][biome]*(1+.22*Math.sin(time*.63))
      wind.gain.value=[.115,.092,.46,.14,.095][biome]*(1+.28*Math.sin(time*.4))
      hum.source.frequency.value=[77,51,42,292,112][biome]
      hum.gain.value=.48/(1+distance(level?.gates ?? gates))*(1+.12*Math.sin(time*2))
      crackle.gain.value=(.04+Math.random()**6*.14)/(1+distance(level?.fires ?? fires)**2)
    },
    dispose() { context?.close() },
  }
}
