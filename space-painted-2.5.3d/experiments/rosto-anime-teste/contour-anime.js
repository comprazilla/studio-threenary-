import * as T from 'three'

// Cel-shader ortográfico estilo VRoid / Genshin Impact:
// Contorno limpo sepia-ameixa nas silhuetas + transição de sombra suave e luminosa (sem aspecto cinza/sujo!).
export function contoursAnime(renderer, scene, camera) {
  const target = new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType) })
  const quad = new T.Scene()
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    clay: { value: false },
    paint: { value: target.texture },
    depthMap: { value: target.depthTexture },
    texel: { value: new T.Vector2() },
    pixel: { value: 1 },
    span: { value: 1 },
    widthPx: { value: 1 },
  }
  const ink = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 coord;
      void main(){ coord = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `varying vec2 coord;
      uniform bool clay;
      uniform sampler2D paint, depthMap;
      uniform vec2 texel;
      uniform float span, pixel, widthPx;
      float delta(vec2 p, float d){ return (texture2D(depthMap, coord + p * texel).r - d) * span; }
      void main(){
        vec3 col = texture2D(paint, coord).rgb;
        float d = texture2D(depthMap, coord).r;
        if (d >= .9999) {
          col = vec3(.145, .148, .200);
        } else {
          float r = max(3., .0042 / pixel);
          float l = delta(vec2(-r, 0), d), h = delta(vec2(r, 0), d);
          float b = delta(vec2(0, -r), d), t = delta(vec2(0, r), d);
          vec2 slope = vec2(h - l, t - b) / (2. * r * pixel);
          float turn = smoothstep(.30, 1.55, length(slope));
          float ridge = clamp((l + h + b + t) / (.007 + r * pixel), -1., 1.);
          if (clay) {
            vec3 N = normalize(vec3(-slope, 1.));
            float ndl = dot(N, normalize(vec3(-.42, .68, .60)));
            // Degrau cel limpo no modo argila -> leitura nítida dos planos Loomis e maxilar!
            float cel = mix(.72, 1.0, smoothstep(.08, .32, ndl));
            col = vec3(.95, .93, .92) * cel;
            col = mix(col, vec3(.72, .69, .75), .28 * turn);
          } else {
            // Toque sutil anime cel quente separando planos frontais/laterais Loomis
            vec3 warmShade = vec3(.93, .80, .78);
            col *= mix(vec3(1.), warmShade, .20 * turn);
            float crease = smoothstep(.20, .92, -ridge);
            col *= mix(vec3(1.), vec3(.90, .76, .76), .14 * crease);
          }
          // Contorno externo limpo estilo ilustração anime (café-ameixa delicado!)
          float edge = 0.;
          for (int j = 0; j < 4; j++) {
            vec2 off = j == 0 ? vec2(1, 0) : j == 1 ? vec2(-1, 0) : j == 2 ? vec2(0, 1) : vec2(0, -1);
            float gap = delta(off * widthPx * 1.15, d);
            edge = max(edge, smoothstep(.010, .026, gap));
          }
          vec3 inkCol = clay ? vec3(.32, .29, .34) : vec3(.38, .23, .23);
          col = mix(col, inkCol, edge * (clay ? .72 : .64));
        }
        gl_FragColor = vec4(col, 1.);
      }`,
  })
  quad.add(new T.Mesh(new T.PlaneGeometry(2, 2), ink))
  return (clay = false) => {
    uniforms.clay.value = clay
    const { width: w, height: h } = renderer.domElement
    target.setSize(w, h)
    uniforms.texel.value.set(1 / w, 1 / h)
    uniforms.span.value = camera.far - camera.near
    uniforms.pixel.value = (camera.top - camera.bottom) / (h * camera.zoom)
    uniforms.widthPx.value = Math.max(1, renderer.getPixelRatio())
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(quad, cam)
  }
}
