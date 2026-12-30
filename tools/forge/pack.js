import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, relative } from 'node:path'

// Node's Blob supports arrayBuffer, while the browser exporter calls FileReader.
globalThis.FileReader=class {
  async readAsArrayBuffer(blob) {
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}
export async function pack(file,root,animations=[]) {
  root.updateMatrixWorld(true)
  const raw=Buffer.from(await new GLTFExporter().parseAsync(root,{binary:true,animations}))
  const end=20+raw.readUInt32LE(12)
  const json=JSON.parse(raw.subarray(20,end))
  const bin=raw.subarray(end)
  const links=new Map()
  json.images=[]
  json.textures=[]
  function link(name) {
    if(!links.has(name)){
      const index=links.size
      links.set(name,index)
      json.images.push({uri:relative(dirname(file),name).replaceAll('\\','/')})
      json.textures.push({source:index})
    }
    return {index:links.get(name)}
  }
  for(const m of json.materials) {
    const p=m.pbrMetallicRoughness
    if(m.name==='Echo'||m.name==='Flame') continue
    const organic=/Root|Timber|Bark|Hide|Mantle|Wood/.test(m.name)
    const rock=/Stone|Slab|Basalt|Lime|Moss|Lichen|Plaster|Slate|Cobble|Soil/.test(m.name)
    const set=rock?['public/schist.png','public/relief.png','public/wear.png']:
      ['','-normal','-orm'].map(x=>(organic&&!file.startsWith('public/')?'library/maps/rind':'public/combat/alloy')+x+'.jpg')
    p.baseColorTexture=link(set[0])
    p.metallicRoughnessTexture=link(set[2])
    m.normalTexture={...link(set[1]),scale:organic?.82:rock?.69:.62}
    m.occlusionTexture={...link(set[2]),strength:.48}
    if(m.name==='Leaves'){
      p.baseColorTexture=link('library/maps/leaves.png')
      m.alphaMode='MASK'
      m.alphaCutoff=.43
      m.doubleSided=true
    }
  }
  if(!links.size){ delete json.images;delete json.textures }
  json.asset.generator='Maze of Echoes / Three.js'
  const str=Buffer.from(JSON.stringify(json))
  const size=Math.ceil(str.length/4)*4
  const glb=Buffer.alloc(20+size+bin.length,32)
  raw.copy(glb,0,0,20)
  glb.writeUInt32LE(glb.length,8)
  glb.writeUInt32LE(size,12)
  str.copy(glb,20)
  bin.copy(glb,20+size)
  mkdirSync(dirname(file),{recursive:true})
  writeFileSync(file,glb)
  const dimensions=new T.Box3().setFromObject(root).getSize(new T.Vector3())
  console.log(file,dimensions.toArray().map(x=>x.toFixed(2)).join(' × '),glb.length)
}
