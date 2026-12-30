import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { glyphs } from '../src/game/systems/seals.js'

test('Altar GLB • five independent plates, floor origin, crystal and local PBR maps',()=>{
  const bytes=readFileSync('public/altar.glb')
  const model=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
  const parts=new Map(model.nodes.map(n=>[n.name,n]))
  assert.equal(parts.size,7)
  for(const name of Object.keys(glyphs)) {
    const plate=parts.get('Plate_'+name)
    assert.ok(plate.translation[1]>1)
    assert.ok(model.meshes[plate.mesh].primitives.some(p=>model.materials[p.material].name==='Flux'))
  }
  assert.ok(parts.get('Crystal').translation[1]>1.4)
  assert.ok(!parts.get('Altar').translation)
  for(const m of model.materials.slice(0,3)) {
    for(const tex of [m.normalTexture,m.pbrMetallicRoughness.baseColorTexture,m.pbrMetallicRoughness.metallicRoughnessTexture]) {
      const {uri}=model.images[model.textures[tex.index].source]
      assert.ok(readFileSync('public/'+uri).length>0)
    }
  }
})
