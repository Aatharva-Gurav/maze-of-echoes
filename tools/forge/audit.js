import {readFileSync,writeFileSync,readdirSync,copyFileSync,mkdirSync} from 'node:fs'
import {dirname,join,basename} from 'node:path'
import assert from 'node:assert/strict'
const report=['# Export inventory','','Sizes exclude shared textures. Each row lists the actual linked maps. All dimensions are metres.','','| File | Width × height × depth | Triangles | Materials | Bytes | Maps | Clips |','|---|---|---:|---:|---:|---|---|']
const dest=process.argv[2]
let total=0
for(const dir of ['public/combat','library/guardian','library/forest','library/city','library/hall']){
 for(const file of readdirSync(dir).filter(n=>n.endsWith('.glb'))){
  const path=dir+'/'+file,bytes=readFileSync(path)
  assert.equal(bytes.readUInt32LE(8),bytes.length)
  const j=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)))
  assert(!j.cameras)
  let count=0
  const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x)
  for(const p of j.meshes.flatMap(m=>m.primitives)){
    const a=p.attributes,v=j.accessors[a.POSITION]
    assert(j.accessors[a.NORMAL]&&j.accessors[a.TEXCOORD_0]&&j.materials[p.material])
    if(j.skins)assert(j.accessors[a.JOINTS_0]&&j.accessors[a.WEIGHTS_0])
    for(let i=0;i<3;i++){
      min[i]=Math.min(min[i],v.min[i]);max[i]=Math.max(max[i],v.max[i])
    }
    count+=j.accessors[p.indices].count/3
  }
  if(file==='guardian.glb'||file==='sentinel.glb')assert.equal(j.skins[0].joints.length,15)
  const maps=(j.images||[]).map(m=>m.uri)
  const set=dir==='public/combat'?'Sentinel':dir.split('/')[1]
  for(const map of maps)assert(readFileSync(join(dir,map)).length>1000)
  if(dest){
    const targets=[set]
    if(file==='greatsword.glb')targets.push('guardian')
    for(const folder of targets){
      const out=join(dest,folder)
      mkdirSync(out,{recursive:true})
      for(const im of j.images||[]){
        copyFileSync(join(dir,im.uri),join(out,basename(im.uri)))
        im.uri=basename(im.uri)
      }
      const raw=Buffer.from(JSON.stringify(j)),len=Math.ceil(raw.length/4)*4
      const revised=Buffer.concat([bytes.subarray(0,20),raw,Buffer.alloc(len-raw.length,32),bytes.subarray(20+bytes.readUInt32LE(12))])
      revised.writeUInt32LE(revised.length,8)
      revised.writeUInt32LE(len,12)
      writeFileSync(join(out,file),revised)
    }
  }
  report.push('| '+[path,max.map((v,i)=>(v-min[i]).toFixed(2)).join(' × '),count,j.materials.length,bytes.length,maps.map(x=>basename(x)).join(', '),j.animations?.map(a=>a.name).join(', ')||'Static'].join(' | ')+' |')
  total++
 }
}
if(dest)copyFileSync('library/hall/assembly.json',join(dest,'hall/assembly.json'))
writeFileSync('docs/EXPORTS.md',report.join('\n')+'\n')
console.log(total,'verified')
