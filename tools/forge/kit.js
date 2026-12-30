import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { pack } from './pack.js'

const colors={
  Stone:0xb2a897, Lime:0xe0ceb3, Slab:0x9b958d, Basalt:0x615d5d, Plaster:0xe8d7b8, Slate:0x807f87,
  Wood:0x846041,Timber:0x63412b,Bark:0x79563c,Root:0x75513b, Bronze:0xd8a953, Iron:0x59565a,
  Moss:0x62683a,Leaves:0xffffff,Soil:0x4f4031,Glass:0x385864,Shade:0x13131b,
  Cobble:0x8b8274, Banner:0x692e34,Cap:0xaa5730,Echo:0x65faff,Flame:0xffb65a
}
const mats=new Map()
export let seed=1527
export function rng(){seed=seed*16807%2147483647;return seed/2147483647}
export const V=(...args)=>new T.Vector3(...args)
export const {sin,cos,PI}=Math, TAU=2*PI
let batches=new Map()
export function part(mat,g,p=[0,0,0],r=[0,0,0],tint=1){
  if(!mats.has(mat)){
    if(!colors[mat])throw Error(mat)
    const metal=['Iron','Bronze'].includes(mat)
    const glow=['Echo','Flame'].includes(mat)
    const wet=['Cobble','Glass','Slate'].includes(mat)
    mats.set(mat,new T.MeshStandardMaterial({name:mat,color:colors[mat],vertexColors:true,
      roughness:wet?.36:metal?.52:.94,metalness:metal?.76:0,
      emissive:glow?colors[mat]:0,side:['Banner','Leaves'].includes(mat)?T.DoubleSide:T.FrontSide}))
  }
  if(!g.index)g=mergeVertices(g)
  if(r.isQuaternion)g.applyQuaternion(r)
  else g.rotateX(r[0]).rotateY(r[1]).rotateZ(r[2])
  g.translate(...p)
  const count=g.attributes.position.count
  if(!g.attributes.color)g.setAttribute('color',new T.BufferAttribute(new Float32Array(3*count).fill(tint),3))
  if(!batches.has(mat))batches.set(mat,[])
  batches.get(mat).push(g)
}
export function box(mat,x,y,z,w,h,d,rx=0,ry=0,rz=0,bevel=0){
  const g=bevel?new RoundedBoxGeometry(w,h,d,1,bevel):new T.BoxGeometry(w,h,d)
  // Match texel density across neighbouring stones and vary weathering.
  const {position:pos,normal,uv}=g.attributes
  const u=rng(),v=rng(),k=/Wood|Timber/.test(mat)?.48:.33
  for(let i=0;i<pos.count;i++){
    const top=Math.abs(normal.getY(i))>.65
    const side=Math.abs(normal.getX(i))>.65
    uv.setXY(i,u+k*(side?pos.getZ(i):pos.getX(i)),v+k*(top?pos.getZ(i):pos.getY(i)))
  }
  part(mat,g,[x,y,z],[rx,ry,rz],.68+.32*rng())
}
export function beam(m,a,b,r,d=r){
  const dir=V(...b).sub(V(...a)),mid=V(...a).lerp(V(...b),.5)
  part(m,new T.BoxGeometry(r,dir.length(),d),mid.toArray(),new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()))
}
export function post(m,x,y,z,t,b,h,n=12){
  part(m,new T.CylinderGeometry(t,b,h,n),[x,y,z])
}
export function hoop(m,p,r,w,tilt=0,n=36){
  part(m,new T.TorusGeometry(r,w,6,n),p,[tilt,0,0])
}
export function poly(m,points,d,p=[0,0,0]){
  const path=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  const g=new T.ExtrudeGeometry(path,{depth:d,bevelEnabled:false})
  g.translate(0,0,-d/2)
  part(m,g,p)
}
export function rock(m,p,r,n=1){
  const g=new T.IcosahedronGeometry(1,n)
  const pos=g.attributes.position
  const color=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const f=1+sin(x*11+y*9+z*4)*.125+.064*sin(x*21-z*19)
    pos.setXYZ(i,x*r[0]*f,y*r[1]*f,z*r[2]*f)
    const moss=m==='Stone'&&y>.39+.29*sin(x*6+z*8)
    color.push(...(moss?[.48,.65,.26]:[1,1,1]))
  }
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.computeVertexNormals()
  part(m,g,p)
}
export function tube(mat,pts,r1,r2,n=7,steps=7){
  const curve=new T.CatmullRomCurve3(pts.map(p=>V(...p)))
  const g=new T.TubeGeometry(curve,steps,1,n,false)
  const {position:pos,uv}=g.attributes
  for(let i=0;i<pos.count;i++){
    const f=uv.getX(i),a=uv.getY(i)*TAU
    const r=T.MathUtils.lerp(r1,r2,f)*(1+.101*sin(a*5+3*f)+.081*sin(a*8-f))
    const p=V().fromBufferAttribute(pos,i).sub(curve.getPointAt(f)).multiplyScalar(r).add(curve.getPointAt(f))
    pos.setXYZ(i,p.x,p.y,p.z)
    uv.setXY(i,a/TAU,f*Math.max(1,curve.getLength()/3))
  }
  part(mat,g)
}
export function leaf(p,w,h,type,yaw,tilt,roll=0,tint=1){
  const g=new T.PlaneGeometry(w,h,1,2)
  const {position:pos,uv}=g.attributes
  for(let i=0;i<pos.count;i++){
    uv.setXY(i,(type%2+.006+.988*uv.getX(i))*.5,1-(Math.floor(type/2)+.006+.988*uv.getY(i))*.5)
    pos.setZ(i,i===2||i===3?h*.12:0)
  }
  g.translate(0,h/2,0).rotateZ(roll).rotateX(tilt).rotateY(yaw)
  g.computeVertexNormals()
  part('Leaves',g,p,[0,0,0],tint)
}
export async function save(name,sockets=[],collision='Static obstacle'){
  const root=new T.Group()
  root.name=name.split('/').at(-1)
  root.userData={sockets,collision,units:'metres'}
  for(const [m,list] of batches){
    const g=mergeGeometries(list)
    if(!g)throw Error(name+'/'+m)
    const mesh=new T.Mesh(g,mats.get(m))
    mesh.name=m
    root.add(mesh)
  }
  await pack('library/'+name+'.glb',root)
  batches=new Map()
}
