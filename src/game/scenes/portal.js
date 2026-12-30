import { CircleGeometry, Mesh, ShaderMaterial } from 'three'

// Layer smooth noise at several scales to give the portal depth without a video texture.
export function createPortal() {
  const material = new ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 pos;
      void main() {
        pos = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 pos;
      uniform float time;
      float hash(vec2 p) {
        vec3 q = fract(p.xyx * .1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float clouds(vec2 p) {
        float a=.5, v=0.;
        for(int i=0;i<6;i++) {
          v += a*noise(p);
          p=mat2(1.6,1.2,-1.2,1.6)*p+4.;
          a*=.51;
        }
        return v;
      }
      void main() {
        float r=length(pos);
        float angle=3.*r-time*.08;
        vec2 p=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*pos;
        float v=clouds(4.*p+clouds(p*3.+time*.04));
        float light=pow(v,3.)*2.2 + pow(r,7.)*(.6+v) + .04/(r+.04);
        vec3 c=vec3(.008,.045,.13)+vec3(.04,.69,1.2)*light;
        c+=vec3(.9,1.,1.)*pow(light,4.);
        c+=.6*pow(hash(floor(pos*230.)),320.);
        gl_FragColor=vec4(c,1.);
      }`,
  })
  const disk = new Mesh(new CircleGeometry(2.56,96), material)
  disk.position.y = 3.55
  return disk
}
