// Repack the original Higgsfield meshes without changing their UVs or vertex data.
// Run from the repository root with node tools/export-kit.js.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { kit, panels, roomParts } from '../src/game/world/modules.js'

const source=readFileSync('tools/vault-source.glb')
const end=20+source.readUInt32LE(12)
const raw=JSON.parse(source.toString('utf8',20,end))
const binary=source.subarray(end+8)
const portable=process.argv[2]==='--portable'
const output=portable?process.argv[3]:'public/modules'
if(!output) throw new Error('Choose a separate folder for portable GLBs.')
const colors={
  Basalt:[.49,.52,.59], Limestone:[.89,.84,.74], Slate:[.64,.69,.78],
  Bronze:[1,.51,.15], Rune:[.04,.37,.62],
}
const materials=raw.materials.map(({name})=>{
  if(name==='Rune') return {name,emissiveFactor:[.05,.42,.83],
    pbrMetallicRoughness:{baseColorFactor:[...colors[name],1],metallicFactor:0}}
  return {
    name,
    pbrMetallicRoughness:{
      baseColorFactor:[...colors[name],1],baseColorTexture:{index:0},
      metallicRoughnessTexture:{index:2},metallicFactor:name==='Bronze'?.92:0,
      roughnessFactor:name==='Slate'?.74:1,
    },
    normalTexture:{index:1,scale:name==='Slate'?.54:.82},occlusionTexture:{index:2},
  }
})
const align=n=>Math.ceil(n/4)*4
function exportModule(name,parts,mask) {
  const nodes=[],meshes=[],accessors=[],bufferViews=[],chunks=[]
  const used=new Map()
  let offset=0
  function copyAccessor(index) {
    const accessor=raw.accessors[index]
    const view=raw.bufferViews[accessor.bufferView]
    const start=view.byteOffset??0
    const bytes=Buffer.alloc(align(view.byteLength))
    binary.copy(bytes,0,start,start+view.byteLength)
    chunks.push(bytes)
    bufferViews.push({...view,byteOffset:offset})
    offset+=bytes.length
    return accessors.push({...accessor,bufferView:bufferViews.length-1})-1
  }
  for(const [part,side,x=0,z=0] of parts) {
    const angle=-side*Math.PI/4
    for(const original of raw.meshes.filter(m=>m.name.startsWith(part+'__'))) {
      if(!used.has(original.name)) {
        const mesh=structuredClone(original)
        for(const p of mesh.primitives) {
          p.indices=copyAccessor(p.indices)
          for(const key in p.attributes) p.attributes[key]=copyAccessor(p.attributes[key])
        }
        used.set(original.name,meshes.push(mesh)-1)
      }
      nodes.push({mesh:used.get(original.name),name:original.name+'_'+nodes.length,
        rotation:[0,Math.sin(angle),0,Math.cos(angle)],translation:[x,0,z],
        extras:{component:original.name,side}})
    }
  }
  const json={
    asset:{version:'2.0',generator:'Maze of Echoes • Higgsfield Vaults kit'},
    scene:0,scenes:[{name,nodes:nodes.map((_,i)=>i),extras:{mask}}],
    nodes,meshes,accessors,bufferViews,buffers:[{byteLength:offset}],materials,
    images:['schist','relief','wear'].map(id=>({uri:'../'+id+'.png'})),
    textures:[0,1,2].map(source=>({source})),
  }
  if(portable) {
    json.images=json.images.map(({uri})=>{
      const image=readFileSync('public/modules/'+uri)
      const index=bufferViews.push({buffer:0,byteOffset:offset,byteLength:image.length})-1
      chunks.push(image,Buffer.alloc(align(image.length)-image.length))
      offset+=align(image.length)
      return {bufferView:index,mimeType:'image/png'}
    })
    json.buffers[0].byteLength=offset
  }
  const data=Buffer.from(JSON.stringify(json))
  const header=Buffer.alloc(20), bin=Buffer.alloc(8)
  header.write('glTF')
  header.writeUInt32LE(2,4)
  header.writeUInt32LE(28+align(data.length)+offset,8)
  header.writeUInt32LE(align(data.length),12)
  header.write('JSON',16)
  bin.writeUInt32LE(offset)
  bin.write('BIN',4)
  writeFileSync(output+'/'+name+'.glb',Buffer.concat([
    header,data,Buffer.alloc(align(data.length)-data.length,32),bin,...chunks,
  ]))
}
mkdirSync(output,{recursive:true})
for(const [name,mask] of Object.entries(kit)) exportModule(name,panels(mask),mask)
exportModule('chamber',roomParts(3,3))
exportModule('great-hall',roomParts(5,3))
