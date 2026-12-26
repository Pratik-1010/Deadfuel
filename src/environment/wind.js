import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { route, right } from './circuit.js'
import { heightAt } from './elevation.js'
import { deposits } from './hazards.js'
import { yards } from './yards.js'
import { turbulence } from './turbulence.js'

// Low veils over exposed stretches, wind-blown dust from the cut, and smoke
// hanging over the working refineries. Every plume shares one draw and clock.
export function createWind(clock) {
  const origin = [], flow = []
  function plumes(x, y, z, count, width, height, opacity, period) {
    for (let i = 0; i < count; i++) {
      origin.push(x, y, z, i / count + Math.sin(x + z) * 0.5)
      flow.push(width * (0.91 + Math.sin(i * 16) * 0.22), height, opacity, 1 / period)
    }
  }
  for (const [i, side, size] of [
    [45, -17, 1], [71, 23, 1.1], [166, -9, 0.76], [216, 8, 0.57],
    [270, -17, 1], [311, 20, 1.4], [354, -6, 0.95], [404, 16, 1.6], [432, -15, 1.1],
    [501, -18, 1.7], [535, 7, 0.8], [576, -13, 1.6], [617, 11, 1.3],
    [681, -16, 1.1], [735, -12, 1.5], [785, 9, 1.1], [846, -8, 1.25],
    [890, 21, 1.42], [963, -15, 1.19],
  ]) {
    const { x, z } = route[i].clone().addScaledVector(right[i], side)
    plumes(x, heightAt(x, z) + 0.55, z, 5, 24 * size, 4.5 * size, 0.28, 6.9 + size * 1.31)
  }
  for (const { index, side, kind } of deposits) {
    if (kind !== 'drift') continue
    const { x, z } = route[index].clone().addScaledVector(right[index], side * 5)
    plumes(x, heightAt(x, z) + 0.53, z, 7, 22, 3.9, 0.42, 6)
  }
  for (const [x, z, yaw, type] of yards) {
    if (type !== 'refinery') continue
    plumes(x + 6 * Math.cos(yaw) - 8 * Math.sin(yaw), heightAt(x, z) + 15,
      z - 6 * Math.sin(yaw) - 8 * Math.cos(yaw), 18, 26, 46, -0.61, 16)
  }
  const fire = route[779].clone().addScaledVector(right[779], 13.2)
  plumes(fire.x, heightAt(fire.x, fire.z) + 2, fire.z, 15, 16, 23, -0.56, 11)

  const quad = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.setIndex(quad.index)
  geometry.setAttribute('position', quad.attributes.position)
  geometry.setAttribute('origin', new InstancedBufferAttribute(new Float32Array(origin), 4))
  geometry.setAttribute('flow', new InstancedBufferAttribute(new Float32Array(flow), 4))
  geometry.instanceCount = origin.length / 4
  const material = new ShaderMaterial({
    uniforms: { clock, wind: { value: turbulence() } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 origin;
      attribute vec4 flow;
      uniform float clock;
      varying vec2 local;
      varying vec2 uvWind;
      varying vec4 tint;
      varying float height;
      void main() {
        float t = fract(origin.w + clock * flow.w);
        float seed = origin.w * 34.61;
        vec3 p = origin.xyz;
        vec2 size;
        if (flow.z < 0.) {
          // Rising hot smoke bends progressively downwind.
          p += vec3(1.14*t*t, t, .07*t*sin(seed)) * flow.y;
          size = vec2(2. + flow.x * t);
          tint = vec4(mix(vec3(.039,.026,.023),vec3(.32,.19,.15), t),
            -flow.z * smoothstep(0.,.09,t) * (1. - smoothstep(.39,1.,t)));
        } else {
          p += vec3((t-.5)*46., .42*sin(seed + t*4.), 5.7*sin(seed) + 3.*t);
          size = flow.xy;
          tint = vec4(1.26,.66,.29,flow.z * smoothstep(0.,.29,t) * (1.-smoothstep(.59,1.,t)));
        }
        height = flow.z < 0. ? 2. : p.y - origin.y + .53 + dot(position.xy * size, viewMatrix[1].xy);
        vec4 center = modelViewMatrix * vec4(p, 1.);
        tint.a *= smoothstep(5.,16.,-center.z) * (1. - smoothstep(100.,330.,-center.z));
        center.xy += position.xy * size;
        local = position.xy * 2.;
        uvWind = position.xy * vec2(.41,.29) + vec2(seed - t*.19, t*.11);
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      uniform sampler2D wind;
      varying vec2 local;
      varying vec2 uvWind;
      varying vec4 tint;
      varying float height;
      void main() {
        float turbulence = texture2D(wind, uvWind).r;
        float fine = texture2D(wind, 3.61 * uvWind + turbulence * .09).r;
        float mask = smoothstep(.17, .90, .76 * turbulence + .24 * fine);
        float edge = (1. - smoothstep(.02, 1., dot(local, local))) * smoothstep(0., .94, height);
        gl_FragColor = vec4(tint.rgb, tint.a * mask * edge);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  return mesh
}

// Wind from the west carries a wall of dust along the far side of the basin.
// Its base sits outside the driveable bounds but in front of the mountain rim.
export function createFront(clock, haze) {
  const geometry = new PlaneGeometry(1, 1, 96, 1)
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const a = Math.PI * (0.045 + 1.15 * uv.getX(i))
    const x = Math.cos(a), z = Math.sin(a)
    const radius = 468 / Math.max(Math.abs(x), Math.abs(z))
    position.setXYZ(i, x * radius, uv.getY(i) * 225 - 15, z * radius)
  }
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock, haze: { value: haze }, wind: { value: turbulence() } },
    vertexShader: `
      varying vec2 st;
      varying float distanceToEye;
      void main() {
        st = uv;
        vec4 p = modelViewMatrix * vec4(position, 1.);
        distanceToEye = length(p.xyz);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 st;
      varying float distanceToEye;
      uniform vec3 haze;
      uniform sampler2D wind;
      uniform float clock;

      float billow(vec2 p) {
        float body = texture2D(wind, p).r;
        float fold = texture2D(wind, p*2.07 - body*.16).r;
        return .61*body + .39*fold;
      }

      void main() {
        vec2 p = vec2(st.x*2.87 + clock*.0024, st.y*.57 - clock*.0022);
        float bank = smoothstep(0.,.19,st.x) * (1.-smoothstep(.76,1.,st.x));
        float swell = texture2D(wind, p*.61).r;
        vec2 q = p + .053*vec2(swell, sin(18.*p.x + 5.*swell));
        float n = billow(q);
        float film = texture2D(wind, q*9.4 + vec2(.018*clock,0.) + n*.14).r;
        float crest = .31 + .27*(swell-.5) + .41*(n-.33) + .11*film;
        float inside = bank*crest - st.y;
        // The sun catches the upper, eastern edges of the rolling lobes.
        float sunlight = clamp(.31 + (n-billow(q+vec2(-.014,.019)))*2.9 + film*.73 - inside, 0., 1.);
        vec3 earth = mix(vec3(.20,.034,.019), vec3(1.22,.37,.074), sunlight);
        earth += vec3(.51,.24,.07) * (1. - smoothstep(.0,.13,inside));
        float air = smoothstep(110., 790., distanceToEye);
        vec3 color = mix(earth, haze, .085 + .7*air);
        float density = smoothstep(-.042,.054,inside) * (.98 - .44*air) * bank;
        gl_FragColor = vec4(color, density);
        #include <colorspace_fragment>
      }`,
  })
  const front = new Mesh(geometry, material)
  front.renderOrder = -1
  return front
}
