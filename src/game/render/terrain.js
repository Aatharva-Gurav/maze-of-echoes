import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'

function hash(x,y){
  let h=Math.imul(x,374761393)+Math.imul(y,668265263)
  h=Math.imul(h^(h>>>13),1274126177)
  return ((h^(h>>>16))>>>0)/4294967296
}
function noise(x,y,period){
  const a=Math.floor(x),b=Math.floor(y),u=T.MathUtils.smoothstep(x-a,0,1),v=T.MathUtils.smoothstep(y-b,0,1)
  const get=(i,j)=>period?hash(i%period,j%period):hash(i,j)
  const mix=T.MathUtils.lerp
  return mix(mix(get(a,b),get(a+1,b),u),mix(get(a,b+1),get(a+1,b+1),u),v)
}
export function fbm(x,y,period=0){
  let n=0
  for(let k=1;k<=8;k*=2)n+=noise(x*k,y*k,period*k)/k
  return n/1.875
}

// Both data maps derive from the same seamless height field.
export function grainMaps(index,own){
  const n=256,height=new Float32Array(n*n),normals=new Uint8Array(n*n*4),wear=new Uint8Array(n*n*4)
  for(let i=0;i<n*n;i++){
    const x=i%n,y=Math.floor(i/n),u=x/n,v=y/n
    const h=fbm(u*6,v*6,6),grain=hash(x,y)
    const ripple=Math.sin(2*Math.PI*(u*3+v*17+h*4))
    height[i]=h*3+.21*grain+(index===1?.41:.08)*ripple
    const level=255*(.38+.62*T.MathUtils.smoothstep(h+.065*grain,.27,.77))
    wear.set([level,level,level,255],i*4)
  }
  const at=(x,y)=>height[(x+n)%n+n*((y+n)%n)]
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=at(x-1,y)-at(x+1,y),dy=at(x,y-1)-at(x,y+1)
    const f=127/Math.hypot(dx,dy,1)
    normals.set([128+dx*f,128+dy*f,128+f,255],4*(x+y*n))
  }
  const make=data=>{
    const tex=own(new T.DataTexture(data,n,n))
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=16
    tex.generateMipmaps=true
    tex.minFilter=T.LinearMipmapLinearFilter
    tex.magFilter=T.LinearFilter
    tex.needsUpdate=true
    return tex
  }
  return {normalMap:make(normals),roughnessMap:make(wear)}
}

// Translucent ice, waxy leaves and snow carry a small amount of backlight.
export function scatter(material,index){
  material.onBeforeCompile=shader=>{
    shader.uniforms.through={value:new T.Color(index===4?0xaedb52:0xffcf91)}
    shader.fragmentShader='uniform vec3 through;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 sunDir=normalize(mat3(viewMatrix)*vec3(.42,.72,-1.));
      float back=pow(max(0.,dot(-normalize(vViewPosition),sunDir)),3.);
      float rim=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=through*rim*back*.37+vec3(.004,.012,.025)*(1.-smoothstep(.0,.24,outgoingLight.g));
      #include <opaque_fragment>`)
  }
  return material
}

export function skyLighting(scene,sky,index,own){
  let ended=false
  own({dispose(){ended=true}})
  new HDRLoader().load('/terrain/belfast.hdr',hdr=>{
    if(ended){hdr.dispose();return}
    own(hdr)
    hdr.mapping=T.EquirectangularReflectionMapping
    // WebGLRenderer prefilters the environment using its PMREM cache.
    scene.environment=hdr
    scene.environmentIntensity=[0,.29,.11,.41,.25][index]
    scene.background=hdr
    scene.backgroundIntensity=[0,.43,.23,.74,.5][index]
    scene.backgroundBlurriness=.035
    scene.backgroundRotation.y=scene.environmentRotation.y=-.45
    sky.visible=false
  },undefined,()=>{sky.visible=true})
}

// One mirrored camera for the entire visible floor. Reflector supplies its oblique clip plane.
export function reflection(scene,material,own,index){
  const mirror=own(new Reflector(own(new T.PlaneGeometry(68,68)),{textureWidth:640,textureHeight:400,multisample:0,clipBias:.0001}))
  mirror.rotation.x=-Math.PI/2
  mirror.renderOrder=-10
  mirror.material.colorWrite=mirror.material.depthWrite=false
  const source={value:null},strength={value:0},project={value:new T.Matrix4()}
  const draw=mirror.onBeforeRender
  mirror.onBeforeRender=function(renderer,world,camera,...args){
    if(world.overrideMaterial)return
    source.value=null
    strength.value=0
    draw.call(this,renderer,world,camera,...args)
    project.value.copy(mirror.material.uniforms.textureMatrix.value).multiply(new T.Matrix4().copy(mirror.matrixWorld).invert())
    source.value=mirror.getRenderTarget().texture
    strength.value=index===1?.72:.46
  }
  scene.add(mirror)
  material.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{mirrorMap:source,projectIce:project,mirrorWeight:strength})
    sh.vertexShader='varying vec3 surfaceWorld;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      surfaceWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>`)
    sh.fragmentShader='varying vec3 surfaceWorld;uniform sampler2D mirrorMap;uniform float mirrorWeight;uniform mat4 projectIce;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      if(mirrorWeight>0.){
        vec4 proj=projectIce*vec4(surfaceWorld,1.);
        vec3 worldN=inverseTransformDirection(normal,viewMatrix);
        vec2 uvMirror=proj.xy/proj.w+worldN.xz*.013;
        float radius=.009*roughnessFactor;
        vec3 shine=.4*texture2D(mirrorMap,uvMirror).rgb;
        for(int i=0;i<4;i++){
          float a=float(i)*1.570796;
          shine+=.15*texture2D(mirrorMap,uvMirror+radius*vec2(cos(a),sin(a))).rgb;
        }
        float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
        outgoingLight=mix(outgoingLight,shine,mirrorWeight*(.09+.91*edge)*(1.-roughnessFactor));
      }
      #include <opaque_fragment>`)
  }
  return (p,enabled)=>{
    mirror.position.set(p.x,-.005,p.z)
    mirror.visible=enabled
    if(!enabled)strength.value=0
  }
}
