import {grainMaps,reflection,scatter,skyLighting} from '../render/terrain.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Each outdoor kit uses the same 6 m sockets as the archive. Bake the local
// transforms once, then reuse the neighbourhood instancer for every copy.
export function landscape(scene,index,props,materials,own){
  const [oak,fern,house,windowBay,boulder,ivy,sedge,tower]=props
  const grain=grainMaps(index,own)
  const foliage=new Map()
  let mirror
  const tiles=new Map(['Floor','Wall','Corner','Arch','Roof','Pillar','AltWall'].map(k=>[k,new Map()]))
  function add(key,mat,geometry){
    const groups=tiles.get(key)
    if(!groups.has(mat))groups.set(mat,[])
    groups.get(mat).push(geometry)
  }
  function prop(key,asset,x,y,z,s,yaw=0){
    asset.updateMatrixWorld()
    const matrix=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(s,s,s)).setPosition(x,y,z)
    asset.traverse(o=>{
      if(!o.isMesh)return
      let mat=o.material
      if(index===4&&asset!==boulder&&mat.isMeshStandardMaterial){
        if(!foliage.has(mat))foliage.set(mat,scatter(own(mat.clone()),index))
        mat=foliage.get(mat)
      }
      add(key,mat,o.geometry.clone().applyMatrix4(matrix.clone().multiply(o.matrixWorld)))
    })
  }
  function solid(color,options={}){
    return own(new T.MeshStandardMaterial({color,...grain,...options}))
  }
  function box(key,m,x,y,z,w,h,d,angle=0){
    add(key,m,new T.BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,z))
  }
  function texture(id){
    const map=own(new T.TextureLoader().load('/terrain/'+id+'.png'))
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=16
    map.wrapS=map.wrapT=T.RepeatWrapping
    return map
  }
  const {map,normalMap}=materials.stone
  const rock=solid(0x69656a,{map,normalMap})
  const floor=mat=>{
    if(index===1||index===3)mirror=reflection(scene,mat,own,index)
    add('Floor',mat,new T.PlaneGeometry(6,6).rotateX(-Math.PI/2))
  }
  const sun=new T.DirectionalLight([0,0xa4dafa,0xffae66,0xfff1db,0xffeead][index],[0,1.4,2.1,1.8,2.15][index])
  sun.position.set(4,6,-5)
  scene.add(sun,sun.target)
  const sky=new T.Mesh(own(new T.SphereGeometry(36,32,16)),own(new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{horizon:{value:scene.background},zenith:{value:new T.Color([0,0x778fa6,0x240f22,0x659fe5,0x99cfa3][index])}},
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;
      uniform vec3 horizon,zenith;
      void main(){
        vec3 dir=normalize(v);
        float d=distance(dir,normalize(vec3(.42,.72,-1.)));
        vec3 c=mix(horizon,zenith,smoothstep(.0,.9,dir.y));
        c+=vec3(1.,.82,.57)*(.026/(d+.02)+1.-smoothstep(.084,.088,d));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })))
  sky.renderOrder=-2
  scene.add(sky)
  skyLighting(scene,sky,index,own)
  let ripple
  if(index===1){
    const timber=solid(0x503221,{map,normalMap})
    ripple=own(grain.normalMap.clone())
    ripple.repeat.set(1,4)
    const current=own(map.clone())
    current.repeat.set(1,6)
    floor(solid(0x3586a7,{map:current,normalMap:ripple,normalScale:new T.Vector2(.86,.6),roughness:.29,metalness:.26}))
    // Raised planks with water visible between boards.
    for(let i=0;i<13;i++)box('Floor',timber,0,.001,(i-6)*.46,2.35+.14*Math.sin(13*i),.012,.421)
    prop('Wall',house,0,-.11,-5.69,1)
    prop('AltWall',tower,0,-.21,-5.25,1)
    for(const key of ['Wall','AltWall']){
      box(key,rock,0,.54,-2.84,6,1.09,.53)
      for(const x of [-2.56,0,2.56])box(key,timber,x,.89,-2.58,.24,1.78,.26)
      box(key,timber,0,1.38,-2.55,6,.115,.15)
    }
    for(const x of [-1,1]){
      box('Arch',timber,x*2.51,1.26,-2.83,.64,2.52,.34)
      box('Arch',materials.bronze,x*2.51,2.21,-2.83,.69,.15,.38)
      box('Pillar',timber,x*.53,2,0,.31,4,.43)
      box('Pillar',timber,0,2,0,.19,3.91,.26,x*.29)
    }
    box('Pillar',timber,0,4,0,1.86,.21,.72)
  }
  if(index===2){
    const lava=texture('magma')
    floor(solid(0x453439,{map,normalMap,emissive:0xff9b45,emissiveIntensity:3.9,emissiveMap:lava}))
    const basalt=solid(0x392932,{map,normalMap,flatShading:true})
    const hot=solid(0x250904,{emissive:0xff3c04,emissiveMap:lava,emissiveIntensity:2.8})
    function stack(key,x,z,r,h){
      add(key,basalt,new T.CylinderGeometry(.82*r,r,h,6).rotateY(x).translate(x,h/2,z))
      add(key,hot,new T.CylinderGeometry(.99*r,r,.6,6).rotateY(x).translate(x,.38,z+.018))
      add(key,basalt,new T.DodecahedronGeometry(r).scale(.9,1.48,.9).translate(x,h,z))
    }
    for(const key of ['Wall','AltWall']){
      box(key,hot,0,1.65,-3.32,6,3.3,.35)
      for(let i=-4;i<=4;i++){
        const h=2.3+2*Math.sin(i*3.7+(key==='Wall'?1:0))
        stack(key,i*.70,-3.14,.62,h+1)
        stack(key,i*.72,-4.2,.87,4.2+h*1.55)
      }
    }
    for(const x of [-2.54,2.54])stack('Arch',x,-2.96,.44,1.54)
    stack('Pillar',0,0,.95,5.7)
    for(let i=0;i<5;i++)stack('Pillar',.65*Math.cos(i*1.26),.65*Math.sin(i*1.26),.36,1.1+i*.56)
  }
  if(index===3){
    const ice=solid(0x87dfff,{map:texture('rime'),roughness:.19,flatShading:true})
    const snow=scatter(solid(0xffffff,{map:texture('snow'),roughness:.92}),index)
    floor(own(ice.clone()))
    scatter(ice,index)
    prop('Wall',windowBay,0,0,-3.66,.98)
    prop('AltWall',tower,0,0,-5.43,1.06)
    for(const key of ['Wall','AltWall']){
      box(key,ice,0,1,-3.08,6,2,.9)
      for(let i=-3;i<=3;i++){
        const h=2.8+1.83*Math.cos(i*4)
        add(key,ice,new T.ConeGeometry(.62,h,5).rotateZ(.16*i).translate(i*.83,h/2,-2.88))
        add(key,snow,new T.IcosahedronGeometry(1,1).scale(1.26,.4+.14*Math.sin(i),1).translate(i*.86,-.07,-2.64))
      }
    }
    for(const s of [-1,1]){
      box('Arch',snow,s*2.55,1.82,-2.83,.77,3.64,.32)
      box('Arch',ice,s*1.29,4.87,-2.83,.44,3.86,.33,s*.79)
      for(let i=0;i<7;i++)add('Arch',ice,new T.ConeGeometry(.126,.51+.51*Math.sin(i*4)**2,6).rotateX(Math.PI).translate(s*(.18+i*.31),5.83-i*.31,-2.83))
    }
    add('Pillar',ice,new T.CylinderGeometry(.31,.93,8,8).translate(0,4,0))
    for(let i=0;i<5;i++)add('Pillar',snow,new T.TorusGeometry(.88-i*.12,.094,6,8).rotateX(1.57).translate(0,.8+i*1.4,0))
  }
  if(index===4){
    floor(solid(0xa09c7c,{map:texture('loam'),normalMap}))
    for(const key of ['Wall','AltWall']){
      box(key,solid(0x283726,{map}),0,.49,-3.18,6,1.05,.84)
      prop(key,oak,0,0,-3.78,key==='Wall'?1:.86,key==='Wall'?0:2)
      for(const s of [-1,1]){
        prop(key,boulder,s*1.67,.36,-3.67,1.26,s)
        prop(key,fern,s*1.5,.01,-2.18,1.18,s)
        prop(key,ivy,s*1.52,5.8,-2.9,1.8,s)
      }
      for(let i=-3;i<=3;i++)prop(key,sedge,i*.84,0,-2.03+.27*Math.cos(i*4),1.21,i)
    }
    for(const s of [-1,1]){
      prop('Arch',boulder,s*2.65,.17,-2.95,.47)
      prop('Arch',fern,s*2.53,.18,-2.87,.78,s)
    }
    prop('Pillar',oak,0,0,0,.77)
    prop('Pillar',fern,.25,.04,.6,1.1)
  }
  const parts=new Map()
  for(const [key,groups] of tiles){
    const models=[]
    for(const [material,list] of groups){
      const mixed=list.some(g=>!g.index)&&list.some(g=>g.index)
      const geometry=list.length===1?list[0]:mergeGeometries(mixed?list.map(g=>g.index?g.toNonIndexed():g):list)
      models.push({geometry:own(geometry),material})
    }
    parts.set(key,models)
  }
  return {parts,sun,update(p,t,enabled){
    mirror?.(p,enabled)
    sky.position.copy(p)
    if(ripple)ripple.offset.set(.021*t,.075*t)
  }}
}
