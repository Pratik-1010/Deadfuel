import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from 'three'

export function createSky(sun, haze) {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { sun: { value: sun }, haze: { value: haze } },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 sun;
      uniform vec3 haze;

      float hash(vec2 p) {
        vec3 p3 = fract(p.xyx * .1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                   mix(hash(i+vec2(0,1)), hash(i+1.0), f.x), f.y);
      }

      void main() {
        vec3 d = normalize(ray);
        float h = max(0.0, d.y);
        float r = distance(d, sun);
        vec3 sky = mix(haze, vec3(.195,.385,.53), smoothstep(.04,.38,h));
        vec2 p = d.xz / (h+.025) * vec2(2.3,5.1);
        float streak = noise(p)*.5 + noise(p*2.1)*.28 + noise(p*4.5)*.14 + noise(p*9.)*.08;
        sky = mix(sky, vec3(1.,.78,.57), smoothstep(.49,.78,streak)*smoothstep(.01,.2,h)*.63);
        sky += vec3(1.,.48,.15)*exp(-r*4.5) + vec3(1.,.76,.35)*exp(-r*18.);
        sky = mix(sky, vec3(6.,4.8,3.2), 1.-smoothstep(.034,.036,r));
        sky = mix(sky, vec3(.19,.083,.035), smoothstep(0., .18, -d.y));
        vec2 ridge = normalize(d.xz) * 8.;
        float peaks = noise(ridge)*.115 + noise(ridge*3.)*.046 + noise(ridge*10.)*.018;
        sky = mix(sky, mix(haze, vec3(.58,.28,.2), .28), 1.-smoothstep(peaks, peaks+.004,h));
        gl_FragColor = vec4(sky, 1.);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(new SphereGeometry(1050, 48, 24), material)
  mesh.renderOrder = -1
  return mesh
}
