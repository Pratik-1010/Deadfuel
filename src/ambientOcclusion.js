import { DepthTexture, HalfFloatType, ShaderMaterial, WebGLRenderTarget } from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Resolve the lit scene once. The same pass shades contacts and converts HDR to display colour.
export function createComposite(renderer, camera) {
  const target = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    samples: 2,
    depthTexture: new DepthTexture(1, 1),
  })
  const quad = new FullScreenQuad(new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      sceneColor: { value: target.texture },
      sceneDepth: { value: target.depthTexture },
      inverseProjection: { value: camera.projectionMatrixInverse },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D sceneColor;
      uniform sampler2D sceneDepth;
      uniform mat4 inverseProjection;

      vec3 viewPosition(vec2 uv) {
        float depth = texture2D(sceneDepth, uv).r;
        vec4 p = inverseProjection * vec4(vec3(uv, depth) * 2. - 1., 1.);
        return p.xyz / p.w;
      }

      float occlusion(vec3 p, vec3 normal) {
        vec2 pixel = 1. / vec2(textureSize(sceneDepth, 0));
        float metresPerPixel = -2. * p.z * inverseProjection[1][1] * pixel.y;
        float reach = clamp(.52 / metresPerPixel, 3., 48.);
        float sum = 0.;
        // Spiral from panel seams to wider wheel/ground contacts.
        vec2 axis = vec2(1., 0.);
        for (int i = 0; i < 12; i++) {
          float t = (float(i) + .5) / 12.;
          vec2 offset = round(axis * (1.5 + reach * t * t)) * pixel;
          vec3 delta = viewPosition(vUv + offset) - p;
          float d = max(.0001, length(delta));
          float horizon = max(0., dot(normal, delta) / d - .08);
          sum += horizon * (1. - smoothstep(.18, .85, d));
          axis = mat2(-.73737, .67549, -.67549, -.73737) * axis;
        }
        return min(.54, sum * .15) * (1. - smoothstep(25., 60., -p.z));
      }

      void main() {
        vec3 p = viewPosition(vUv);
        vec3 normal = normalize(cross(dFdx(p), dFdy(p)));
        vec3 color = texture2D(sceneColor, vUv).rgb;
        if (p.z > -60.) color *= 1. - occlusion(p, normal);
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))

  return {
    resize() {
      target.setSize(renderer.domElement.width, renderer.domElement.height)
    },
    render(scene) {
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      quad.render(renderer)
    },
  }
}
