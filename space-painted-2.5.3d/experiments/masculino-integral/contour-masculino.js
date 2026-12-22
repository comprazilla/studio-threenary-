// Shader pós-processado de contorno anime nítido + modo Relevo (Clay) baseado em gradiente de DepthTexture
import * as T from 'three';

export function createMaleRenderer(renderer, scene, camera) {
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const postScene = new T.Scene();
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const mat = new T.ShaderMaterial({
    uniforms: {
      pic: { value: target.texture },
      dep: { value: target.depthTexture },
      stepPx: { value: new T.Vector2() },
      clipSpan: { value: 1 },
      clay: { value: 0 },
    },
    vertexShader: `varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      uniform sampler2D pic,dep;
      uniform vec2 stepPx;
      uniform float clipSpan,clay;
      varying vec2 uv0;
      float Z(vec2 p){return texture2D(dep,p).r;}
      void main(){
        float d=Z(uv0);
        if(d>.99995){gl_FragColor=vec4(0.118,0.133,0.172,1.);return;}
        vec2 dx=vec2(stepPx.x,0.),dy=vec2(0.,stepPx.y);
        float zL=Z(uv0-dx),zR=Z(uv0+dx),zD=Z(uv0-dy),zU=Z(uv0+dy);
        vec3 base=texture2D(pic,uv0).rgb;
        float farEdge=max(max(zL,zR),max(zD,zU))-d;
        float zL2=Z(uv0-dx*2.),zR2=Z(uv0+dx*2.),zD2=Z(uv0-dy*2.),zU2=Z(uv0+dy*2.);
        float crease=abs((zL2+zR2)-2.*d)+abs((zD2+zU2)-2.*d);
        vec3 col=base;
        if(clay>.5){
          float sx=(zR2-zL2)*clipSpan*10.2;
          float sy=(zU2-zD2)*clipSpan*10.2;
          vec3 N=normalize(vec3(-sx,-sy,1.0));
          float ndl=clamp(dot(N,normalize(vec3(.44,.60,.67))),0.,1.);
          float rim=pow(1.-max(0.,N.z),2.5);
          float turn=smoothstep(.45,1.85,length(vec2(sx,sy)));
          float v=mix(.48,.96,ndl)+.08*rim-.06*turn;
          col=vec3(v*1.01,v*0.99,v*0.97);
        }
        float sil=smoothstep(.0036,.0102,farEdge*clipSpan);
        float inner=smoothstep(.0110,.0300,crease*clipSpan)*(clay>.5?.34:.18);
        float line=clamp(sil*.84+inner,0.,1.);
        col=mix(col,clay>.5?vec3(.16,.18,.22):vec3(.20,.14,.14),line);
        gl_FragColor=vec4(col,1.);
      }`,
    depthTest: false,
    depthWrite: false,
  });

  postScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat));

  return isClay => {
    const size = renderer.getDrawingBufferSize(new T.Vector2());
    if (target.width !== size.x || target.height !== size.y) {
      target.setSize(size.x, size.y);
    }
    mat.uniforms.stepPx.value.set(1.0 / Math.max(1, size.x), 1.0 / Math.max(1, size.y));
    mat.uniforms.clipSpan.value = (camera.far - camera.near) * 0.52;
    mat.uniforms.clay.value = isClay ? 1 : 0;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  };
}
