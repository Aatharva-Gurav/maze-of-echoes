import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { readFileSync } from 'node:fs'
import { pack } from './pack.js'

// Input is the unmodified modelling export from the private armoury project.
const bytes=readFileSync(process.argv[2])
const source=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
function armature(scale){
  const bones=[],positions={}
  function joint(name,p,parent) {
    positions[name]=new T.Vector3(...p).multiplyScalar(scale)
    const bone=new T.Bone()
    bone.name=name
    bone.position.copy(positions[name])
    if(parent){
      parent.add(bone)
      bone.position.sub(positions[parent.name])
    }
    bones.push(bone)
    return bone
  }
  const hips=joint('Hips',[0,.979,0])
  const chest=joint('Chest',[0,1.06,0],hips)
  joint('Head',[0,1.595,0],chest)
  for(const s of [-1,1]){
    const side=s<0?'R':'L'
    const arm=joint('Arm'+side,[s*.254,1.454,0],chest)
    const elbow=joint('Forearm'+side,[s*.455,1.192,.013],arm)
    joint('Hand'+side,[s*.654,.943,.068],elbow)
    const thigh=joint('Thigh'+side,[s*.127,.951,0],hips)
    const shin=joint('Shin'+side,[s*.127,.53,0],thigh)
    joint('Foot'+side,[s*.127,.129,0],shin)
  }
  return new T.Skeleton(bones)
}
function action(name,duration,rig,scale){
  const keys=Array.from({length:25},(_,i)=>i/24)
  const rotations=rig.bones.map(()=>[])
  const pos=[]
  for(const t of keys){
    const a=2*Math.PI*t, swing=Math.sin(a), envelope=Math.sin(Math.PI*t)
    const gait=name==='Run'?1:name==='Walk'?.63:0
    const amp=gait*swing
    const fall=name==='Defeat'?T.MathUtils.smoothstep(t,.06,.84):0
    const hit=name==='Stagger'?-envelope:0
    const attack=['HeavySlash','GroundSlam','Strike'].includes(name)
    const slam=name==='GroundSlam'
    const slash=attack?T.MathUtils.smoothstep(t,0,.38)-T.MathUtils.smoothstep(t,.4,.61):0
    const follow=attack?T.MathUtils.smoothstep(t,.39,.6)-T.MathUtils.smoothstep(t,.64,1):0
    const spell=['Magic','PhaseShift'].includes(name)?envelope**2:0
    const lean=hit*.36+gait*.18+.47*follow-.27*slash
    const y=.979-.017*gait+.031*gait*Math.cos(2*a)+.005*swing-.805*fall-.09*follow
    pos.push(0,y*scale,(-.37*fall+.057*follow)*scale)
    const pose={
      Hips:[-1.48*fall,.067*amp,0],
      Chest:[lean+.022*swing-.23*spell,.17*amp+(slam?.08:.86)*(slash-follow),.15*hit],
      Head:[-.45*lean+.2*fall,.04*swing-.5*(slash-follow),0]
    }
    for(const [side,s] of [['R',-1],['L',1]]){
      const lead=side==='R'
      const reach=lead?1:slam?.7:.22
      const bend=Math.max(0,s*Math.cos(a))*gait*.87+.12*follow+.12*fall
      pose['Thigh'+side]=[-s*.68*amp-.48*bend-.27*follow,.075*s,s*(.025+.11*fall)]
      pose['Shin'+side]=[bend+.42*follow,0,0]
      pose['Foot'+side]=[-.45*bend,0,0]
      pose['Arm'+side]=[
        -.19+.61*s*amp-reach*((slam?2.74:1.93)*slash+.59*follow)-1.45*spell+.37*hit,
        s*(.12+.29*follow),s*(-.51+.63*spell+.44*fall+.31*slash)]
      pose['Forearm'+side]=[-.41-.37*gait-.49*slash-.57*spell,0,-.07*s]
      pose['Hand'+side]=[.25+.54*follow-.21*slash,0,s*.22]
    }
    rig.bones.forEach(({name},i)=>rotations[i].push(...new T.Quaternion().setFromEuler(new T.Euler(...pose[name])).toArray()))
  }
  const times=keys.map(t=>t*duration)
  return new T.AnimationClip(name,duration,[
    new T.VectorKeyframeTrack('Hips.position',times,pos),
    ...rig.bones.map(({name},i)=>new T.QuaternionKeyframeTrack(name+'.quaternion',times,rotations[i]))
  ])
}
for(const [asset,path] of Object.entries({Sentinel:'sentinel',Guardian:'guardian',Sword:'sword',Greatsword:'greatsword',Tonic:'tonic',Shield:'shield',Staff:'staff',Gauntlet:'gauntlet'})){
  const boss=asset==='Guardian', character=boss||asset==='Sentinel'
  const scale=boss?1.92:1
  const rig=character?armature(scale):null
  const batches=new Map()
  const materials=new Map()
  source.scene.traverse(o=>{
    if(!o.isMesh||!o.name.startsWith(asset+'__'))return
    const [,bone,mat]=o.name.split('__')
    const g=o.geometry.clone()
    g.scale(scale,scale,scale)
    if(!g.attributes.uv) throw Error(o.name+' missing UVs')
    if(character){
      // Rigid plate weights keep metal from flexing. The rig pivots at gaps in the armour.
      const id=rig.bones.findIndex(b=>b.name===bone)
      if(id<0)throw Error(bone)
      const count=g.attributes.position.count
      const joints=new Uint16Array(count*4)
      const weights=new Float32Array(count*4)
      for(let i=0;i<count;i++){joints[i*4]=id;weights[i*4]=1}
      g.setAttribute('skinIndex',new T.BufferAttribute(joints,4))
      g.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
    }
    if(!batches.has(mat))batches.set(mat,[])
    batches.get(mat).push(g)
    materials.set(mat,o.material)
  })
  const root=new T.Group()
  root.name=asset
  const parts=[...batches.values()].map(list=>mergeGeometries(list))
  if(!parts.length)throw Error('Missing '+asset)
  const geometry=mergeGeometries(parts,true)
  const model=character?new T.SkinnedMesh(geometry,[...materials.values()]):new T.Mesh(geometry,[...materials.values()])
  root.add(model)
  const clips=[]
  if(character){
    model.add(rig.bones[0])
    model.updateMatrixWorld(true)
    model.bind(rig)
    for(const [name,duration] of Object.entries({Idle:3,Walk:1.12,Run:.74,Strike:1.15,Stagger:.42,Defeat:1.64,
      ...boss?{HeavySlash:1.83,GroundSlam:2.1,Magic:2.4,PhaseShift:3.8}:{}}))
      clips.push(action(name,duration,rig,scale))
  }
  await pack((boss?'library/guardian/':'public/combat/')+path+'.glb',root,clips)
}
