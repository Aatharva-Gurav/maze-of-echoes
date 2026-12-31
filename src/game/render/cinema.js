import * as T from 'three'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {GTAOPass} from './gtao/GTAOPass.js'

const vertexShader=`
 varying vec2 p;
 void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const shared=`
 varying vec2 p;
 uniform sampler2D tDiffuse,depthMap;
 uniform mat4 inverseVP;
 uniform float time;
 uniform vec2 pixel;
 vec3 worldAt(vec2 uv,float d){
   vec4 h=inverseVP*vec4(uv*2.-1.,d*2.-1.,1.);
   return h.xyz/h.w;
 }
 float hash(vec2 x){return fract(52.982*fract(dot(x,vec2(.06711056,.00583715))));}
`
const mist=shared+`
 uniform highp sampler2DShadow sunDepth;
 uniform mat4 lightSpace;
 uniform vec3 eye,lightTint,torches[4],beacon;
 uniform float forest;
 void main(){
   vec3 path=worldAt(p,texture2D(depthMap,p).x)-eye;
   float reach=min(length(path),31.);
   vec3 ray=normalize(path);
   float ds=reach/30.;
   vec3 pos=eye+ray*ds*hash(gl_FragCoord.xy);
   vec3 sum=vec3(0.);
   float phase=.23+.77*pow(max(0.,dot(ray,normalize(vec3(12.,21.,-28.)))),4.);
   for(int j=0;j<30;j++){
     vec3 q=(lightSpace*vec4(pos,1.)).xyz;
     float openSun=0.;
     if(all(greaterThan(q,vec3(0.)))&&all(lessThan(q,vec3(1.))))openSun=texture(sunDepth,q-vec3(0.,0.,.0003));
     float density=(.45+.55*exp(-max(0.,pos.y)*.76))*(1.+forest*.52+.29*sin(dot(pos.xz,vec2(.9,.62))+time*.32)*cos(pos.z*.68));
     vec3 light=lightTint*phase*openSun;
     for(int i=0;i<4;i++){
       vec3 r=torches[i]-pos;
       light+=vec3(1.,.34,.065)*.53/(.38+dot(r,r));
     }
     vec3 blue=beacon-pos;
     sum+=(light+vec3(.03,.42,.73)/(.64+dot(blue,blue)))*density*ds;
     pos+=ray*ds;
   }
   gl_FragColor=vec4(min(sum*.012,vec3(.23)),1.);
 }`
const optics=shared+`
 uniform sampler2D mistMap;
 uniform mat4 previous;
 uniform float shutter;
 void main(){
   float z=texture2D(depthMap,p).x;
   vec4 h=previous*vec4(worldAt(p,z),1.);
   vec2 trail=(h.xy/max(.01,h.w)*.5+.5-p)*shutter;
   trail*=min(1.,.024/max(.00001,length(trail)));
   vec3 c=texture2D(tDiffuse,p).rgb;
   float taps=1.;
   if(length(trail)>pixel.x&&z<.99999){
     for(int i=1;i<16;i++){
       vec2 q=p+trail*float(i)/15.;
       float sampleDepth=texture2D(depthMap,q).x;
       if(abs(sampleDepth-z)<max(.00015,(1.-z)*.12)){
         c+=texture2D(tDiffuse,q).rgb;
         taps++;
       }
     }
   }
   vec3 haze=texture2D(mistMap,p).rgb*4.;
   for(int j=0;j<4;j++){
     float a=float(j)*1.570796;
     haze+=texture2D(mistMap,p+2.*pixel*vec2(cos(a),sin(a))).rgb;
   }
   gl_FragColor=vec4(c/taps+haze*.125,1.);
 }`
const grade=shared+`
 void main(){
   vec2 d=p-.5;
   vec2 offset=d*dot(d,d)*.002;
   vec3 c=texture2D(tDiffuse,p).rgb;
   c.r=texture2D(tDiffuse,p+offset).r;
   c.b=texture2D(tDiffuse,p-offset).b;
   for(int i=0;i<12;i++){
     float a=float(i)*2.39996;
     vec3 bright=texture2D(tDiffuse,p+pixel*vec2(cos(a),sin(a))*(1.+float(i))).rgb;
     c+=min(max(bright-1.18,vec3(0.)),vec3(5.))*.006;
   }
   float l=dot(c,vec3(.2126,.7152,.0722));
   c*=mix(vec3(.954,.994,1.067),vec3(1.046,1.,.953),smoothstep(.08,.94,l));
   c*=1.-.41*dot(d,d);
   c*=1.+.025*(hash(gl_FragCoord.xy+fract(time)*427.)-.5);
   gl_FragColor=vec4(max(c,vec3(0.)),1.);
 }`

export function cinema(renderer,camera,dungeon){
 const {scene,sun,index,lights,beacon}=dungeon
 const composer=new EffectComposer(renderer)
 const ao=new GTAOPass(scene,camera,1,1)
 ao.updateGtaoMaterial({radius:1.5,thickness:.34,samples:8})
 ao.blendIntensity=.62
 const blend=ao.blendMaterial
 blend.uniforms.depthMap={value:ao.depthTexture}
 blend.fragmentShader='uniform sampler2D depthMap;\n'+blend.fragmentShader.replace('texel.rgb, intensity','texel.rgb, intensity*(1.-smoothstep(48.,80.,.07*110./(110.-texture2D(depthMap,vUv).r*109.93)))')
 // Transparent sprites, fallback sky and mirror proxy must not write into the depth prepass.
 const renderAO=ao.render.bind(ao)
 ao.render=(...args)=>{
   const hidden=[]
   scene.traverseVisible(o=>{
     if(o.isSprite||o.isReflector||o.material?.depthWrite===false){
       hidden.push(o);o.visible=false
     }
   })
   try{renderAO(...args)}finally{for(const o of hidden)o.visible=true}
 }
 const half=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 const vp=new T.Matrix4()
 const u={
   tDiffuse:{value:null},depthMap:{value:ao.depthTexture},pixel:{value:new T.Vector2()},
   lightSpace:{value:sun.shadow.matrix},sunDepth:{value:null},eye:{value:camera.position},
   lightTint:{value:sun.color.clone().multiplyScalar(index?.51:.15)},forest:{value:index===4?1:0},
   torches:{value:lights.map(l=>l.position)},beacon:{value:beacon.position},
   mistMap:{value:half.texture},time:{value:0},inverseVP:{value:new T.Matrix4()},
   previous:{value:new T.Matrix4()},shutter:{value:0}
 }
 const pass=fragmentShader=>new ShaderPass(new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,depthWrite:false,depthTest:false}))
 const fog=pass(mist),lens=pass(optics),film=pass(grade),out=new OutputPass()
 composer.addPass(new RenderPass(scene,camera))
 composer.addPass(ao)
 composer.addPass(lens)
 composer.addPass(film)
 composer.addPass(out)
 const draw=lens.render.bind(lens)
 lens.render=(r,w,b,dt,mask)=>{
   u.sunDepth.value=sun.shadow.map.depthTexture
   fog.render(r,half,b,dt,mask)
   draw(r,w,b,dt,mask)
 }
 const lastEye=new T.Vector3(),lastRotation=new T.Quaternion()
 let first=true
 return {
   resize(w,h){
     const scale=renderer.getPixelRatio()
     composer.setPixelRatio(scale)
     composer.setSize(w,h)
     const width=Math.floor(w*scale),height=Math.floor(h*scale)
     half.setSize(Math.ceil(width/2),Math.ceil(height/2))
     u.pixel.value.set(1/width,1/height)
     first=true
   },
   draw(time,dt,motion){
     vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
     u.inverseVP.value.copy(vp).invert()
     u.time.value=time
     // Respawns, large corrections and sudden turns have no usable frame history.
     const cut=lastEye.distanceToSquared(camera.position)>1||lastRotation.angleTo(camera.quaternion)>.36
     u.shutter.value=first||cut||!motion?0:Math.min(.32,.005/Math.max(.001,dt))
     lastEye.copy(camera.position)
     lastRotation.copy(camera.quaternion)
     composer.render(dt)
     u.previous.value.copy(vp)
     first=false
   },
   dispose(){
     for(const pass of [fog,lens,film,out,ao])pass.dispose()
     ao.gtaoMaterial.dispose()
     blend.dispose()
     half.dispose()
     composer.dispose()
   }
 }
}
