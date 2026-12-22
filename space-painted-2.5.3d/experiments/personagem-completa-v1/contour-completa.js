// Shader pós-processado de contorno anime nítido + sombreamento Argila (Clay) com quebra clara de planos Loomis
import * as T from 'three'

export function createAnimeRenderer(renderer, scene, camera) {
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
  })
  const postScene = new T.Scene()
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  const mat = new T.ShaderMaterial({
    uniforms: {
      pic:      { value: target.texture },
      dep:      { value: target.depthTexture },
      stepPx:   { value: new T.Vector2() },
      clipSpan: { value: 1 },
      clay:     { value: 0 },
      bg:       { value: new T.Color(0x282b3b) },
      ink:      { value: new T.Color(0x3a2626) },
    },
    vertexShader: `varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      uniform sampler2D pic,dep;uniform vec2 stepPx;uniform float clipSpan,clay;uniform vec3 bg,ink;varying vec2 uv0;
      float Z(vec2 p){return texture2D(dep,p).r;}
      void main(){
        float d=Z(uv0);
        if(d>.99999){gl_FragColor=vec4(0.155,0.165,0.215,1.);return;}
        vec2 dx=vec2(stepPx.x,0.),dy=vec2(0.,stepPx.y);
        float zL=Z(uv0-dx),zR=Z(uv0+dx),zD=Z(uv0-dy),zU=Z(uv0+dy);
        vec3 base=texture2D(pic,uv0).rgb;
        float farEdge=max(max(zL,zR),max(zD,zU))-d;
        // Laplaciano em passo duplo evita ruído de micro-profundidade em dobras de mãos, dedos, tornozelo e ombros!
        float zL2=Z(uv0-dx*2.),zR2=Z(uv0+dx*2.),zD2=Z(uv0-dy*2.),zU2=Z(uv0+dy*2.);
        float crease=abs((zL2+zR2)-2.*d)+abs((zD2+zU2)-2.*d);
        vec3 col=base;
        if(clay>.5){
          float sx=(zR2-zL2)*clipSpan*10.5;
          float sy=(zU2-zD2)*clipSpan*10.5;
          vec3 N=normalize(vec3(-sx,-sy,1.0));
          float ndl=clamp(dot(N,normalize(vec3(.42,.56,.72))),0.,1.);
          float rim=pow(1.-max(0.,N.z),2.6);
          float turn=smoothstep(.45,1.85,length(vec2(sx,sy)));
          float v=mix(.50,.98,ndl)+.09*rim-.06*turn;
          col=vec3(v*1.01,v*0.99,v*0.97);
        }
        float sil=smoothstep(.0038,.0105,farEdge*clipSpan);
        float inner=smoothstep(.0115,.0320,crease*clipSpan)*(clay>.5?.36:.16);
        float line=clamp(sil*.84+inner,0.,1.);
        col=mix(col,clay>.5?vec3(.18,.19,.24):vec3(.24,.16,.17),line);
        gl_FragColor=vec4(col,1.);
      }`,
    depthTest: false,
    depthWrite: false,
  })

  postScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat))

  return isClay => {
    const size = renderer.getDrawingBufferSize(new T.Vector2())
    if (target.width !== size.x || target.height !== size.y) {
      target.setSize(size.x, size.y)
    }
    mat.uniforms.stepPx.value.set(1.0 / Math.max(1, size.x), 1.0 / Math.max(1, size.y))
    mat.uniforms.clipSpan.value = (camera.far - camera.near) * 0.55
    mat.uniforms.clay.value = isClay ? 1 : 0
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(postScene, postCam)
  }
}
