import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fbm,grainMaps} from '../src/game/render/terrain.js'
import {RepeatWrapping} from 'three'

test('terrain noise is deterministic, bounded and periodic on tiled surfaces',()=>{
  for(let i=0;i<100;i++){
    const x=i/16,y=i/32
    assert.equal(fbm(x,y,8),fbm(x+8,y+8,8))
    assert.equal(fbm(-x,y),fbm(-x,y))
    assert.ok(fbm(-x,y)>=0&&fbm(-x,y)<=1)
  }
})

test('water and stone maps have varied roughness and normalized slope normals',()=>{
  for(const index of [1,3]){
    const {normalMap,roughnessMap}=grainMaps(index,t=>t)
    const normals=normalMap.image.data,rough=roughnessMap.image.data
    const values=new Set()
    for(let k=0;k<normals.length;k+=4){
      const length=Math.hypot(normals[k]-128,normals[k+1]-128,normals[k+2]-128)
      assert.ok(Math.abs(length-127)<2)
      values.add(rough[k+1])
    }
    assert.ok(values.size>64)
    for(const map of [normalMap,roughnessMap]){
      assert.equal(map.wrapS,RepeatWrapping)
      assert.equal(map.wrapT,RepeatWrapping)
      map.dispose()
    }
  }
})
