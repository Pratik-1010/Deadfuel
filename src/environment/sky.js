import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from 'three'
import { turbulence } from './turbulence.js'

export function createSky(sun, haze, clock) {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { sun: { value: sun }, haze: { value: haze }, clock, wind: { value: turbulence() } },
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
      uniform float clock;
      uniform sampler2D wind;

      float cloud(vec2 p) {
        float n = texture2D(wind, p).r;
        return n * .73 + texture2D(wind, 3.7 * p + .22 * n).r * .27;
      }

      void main() {
        vec3 d = normalize(ray);
        float h = max(0.0, d.y);
        float r = distance(d, sun);
        float glare = exp(-r * 3.);
        vec3 blue = mix(vec3(.042,.24,.38), vec3(.014,.097,.217), smoothstep(.17,.68,h));
        vec3 sky = mix(haze, blue, smoothstep(.018,.27,h));
        // High cirrus, moving east over a lower, slower band of wind-borne dust.
        vec2 p = d.xz / (h+.08) * vec2(.14,.38) - vec2(.0035, .0008) * clock;
        float n = cloud(p);
        float streak = smoothstep(.49,.76,n) * smoothstep(.025,.18,h);
        sky = mix(sky, vec3(1.,.80,.59) + glare, streak * .72);
        // A distant sand front builds to the south-west. Only the horizon is affected.
        vec2 bearing = d.xz / max(.001, length(d.xz));
        vec2 bank = vec2(dot(bearing, vec2(.77,.64)) - .0025 * clock, h) * vec2(1.17,2.48);
        float dust = cloud(bank);
        float front = smoothstep(.1,.94,dot(bearing, vec2(-.64,.77)));
        float rim = .025 + front * (.19 + .39 * (dust-.4)) - h;
        vec3 mass = mix(vec3(.33,.12,.06), vec3(1.45,.67,.24), dust + .25 - rim);
        sky = mix(sky, mass, front * smoothstep(-.026,.026,rim) * smoothstep(0.,.13,h));
        sky += vec3(1.5,.73,.24)*glare + vec3(2.6,1.36,.44)*exp(-r*16.);
        sky = mix(sky, vec3(13.,10.,6.), 1.-smoothstep(.027,.030,r));
        sky = mix(sky, vec3(.18,.069,.028), smoothstep(0.,.25,-d.y));
        gl_FragColor = vec4(sky, 1.);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(new SphereGeometry(1050, 48, 24), material)
  mesh.renderOrder = 1 // Depth-test behind the opaque landscape before any translucent effects.
  return mesh
}
