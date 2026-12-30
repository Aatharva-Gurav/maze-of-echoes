import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Box3, Vector3, Raycaster } from 'three'
import { kit } from '../src/game/world/modules.js'
import { directions } from '../src/game/generation/grid.js'

for(const [name,mask] of Object.entries({...kit,chamber:15,'great-hall':15})) {
  test(name+' • GLB size, pivot, PBR assignments and sockets',async()=>{
    const bytes=readFileSync('public/modules/'+name+'.glb')
    const end=20+bytes.readUInt32LE(12)
    const data=JSON.parse(bytes.toString('utf8',20,end))
    for(const image of data.images) assert.ok(existsSync('public/modules/'+image.uri))
    for(const mesh of data.meshes) {
      const primitive=mesh.primitives[0]
      const mat=data.materials[primitive.material]
      assert.ok(mat && primitive.attributes.TEXCOORD_0!=null)
      if(mat.name!=='Rune') {
        assert.ok(mat.normalTexture && mat.pbrMetallicRoughness.metallicRoughnessTexture)
      }
    }
    // Raycast the actual geometry in Node, which has no browser texture decoder.
    data.materials=data.materials.map(({name})=>({name,doubleSided:true}))
    bytes.fill(32,20,end)
    bytes.write(JSON.stringify(data),20,end-20)
    const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
    const bounds=new Box3().setFromObject(scene)
    const width=name==='great-hall'?30:name==='chamber'?18:6
    const depth=width>6?18:6
    for(const [actual,expected] of [[bounds.min.x,-width/2],[bounds.max.x,width/2],
      [bounds.max.z,depth/2],[bounds.min.z,-depth/2],[bounds.max.y,6]])
      assert.ok(Math.abs(actual-expected)<.001)
    const cast=(origin,dir)=>new Raycaster(origin,dir).intersectObject(scene,true)
    for(const [side,[dx,dz]] of directions.entries()) {
      for(const offset of [-2,0,2]) {
        const hits=cast(new Vector3(dz*offset,1.65,dx*offset),new Vector3(dx,0,dz))
        assert.equal(hits.length===0,Boolean(mask & 1<<side))
      }
      assert.ok(cast(new Vector3(dz*2.28,1.65,dx*2.28),new Vector3(dx,0,dz)).length)
    }
    assert.ok(cast(new Vector3(.25,1,.25),new Vector3(0,-1,0))[0].point.y>-.01)
  })
}
