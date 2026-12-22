import * as THREE from 'three';

export interface LunaModularUniforms {
  uMap: { value: THREE.Texture | null };
  uTint: { value: THREE.Color };
  uUseTint: { value: number };
  uLightDir: { value: THREE.Vector3 };
  uIsHair: { value: number };
  uIsFaceBody: { value: number };
  uIsShoes: { value: number };
  uSkin: { value: THREE.Vector3 };
  uBlink: { value: number };
  uGaze: { value: number };
  uSmile: { value: number };
  uTalk: { value: number };
  uRimColor: { value: THREE.Color };
}

export interface LunaModularPartHandle {
  name: string;
  mesh: THREE.Mesh;
  outline: THREE.Mesh;
  material: THREE.ShaderMaterial;
  uniforms: LunaModularUniforms;
}

export interface LunaModularSceneHandle {
  root: THREE.Group;
  parts: Record<string, LunaModularPartHandle>;
  mouthCavity: THREE.Mesh;
  dispose: () => void;
}

// Exact face landmarks measured directly from public/assets/experiments/luna-pigment.bin
const LUNA_EYE_X = 0.042;
const LUNA_EYE_Y = 1.517;
const LUNA_BROW_Y = 1.545;
const LUNA_MOUTH_Y = 1.453;

const MODULAR_VERT = `
uniform float uIsFaceBody;
uniform float uBlink;
uniform float uGaze;
uniform float uSmile;
uniform float uTalk;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;

void main() {
  vec3 pos = position;
  vLocalPos = position;
  vUv = uv;

  // Continuous elastic 3D expression deformation directly on Luna's sculpted face mesh
  if (uIsFaceBody > 0.5 && pos.y > 1.41 && pos.y < 1.58 && pos.z > 0.015) {
    float ax = abs(pos.x);
    float sx = pos.x >= 0.0 ? 1.0 : -1.0;

    // Gentle brow raise on smile / dip on blink
    float bx = (ax - ${LUNA_EYE_X.toFixed(4)}) / 0.032;
    float by = (pos.y - ${LUNA_BROW_Y.toFixed(4)}) / 0.015;
    float bWin = exp(-(bx * bx + by * by));
    pos.y += (uSmile * 0.0032 - uBlink * 0.0024) * bWin;

    // Smooth smile corners + cheek lift + jaw/lower-lip drop on talk
    float u = clamp(pos.x / 0.025, -1.0, 1.0);
    float w = max(0.0, 1.0 - u * u);
    float my = pos.y - ${LUNA_MOUTH_Y.toFixed(4)};
    float mWin = exp(-(u * u * 1.1 + pow(my / 0.024, 2.0)));
    if (mWin > 0.01 && pos.z > 0.025) {
      pos.x += sx * uSmile * 0.0030 * abs(u) * mWin;
      pos.y += uSmile * 0.0056 * (u * u) * mWin;

      // Subtle jaw/chin drop when opening mouth to talk
      float jaw = smoothstep(0.004, -0.028, my) * smoothstep(0.022, 0.048, pos.z) * (1.0 - smoothstep(0.016, 0.050, ax));
      pos.y -= uTalk * jaw * 0.0115;

      // Slight upper-lip lift on talk
      float upperLip = smoothstep(-0.001, 0.008, my) * (1.0 - smoothstep(0.008, 0.018, my)) * w;
      pos.y += uTalk * upperLip * 0.0024;

      // Soft warm cheek lift on smile
      float cheek = smoothstep(0.015, 0.036, ax) * (1.0 - smoothstep(0.040, 0.068, ax)) * smoothstep(-0.005, 0.024, my);
      pos.y += uSmile * cheek * mWin * 0.0028;
    }
  }

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vWorldPos = worldPos.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const MODULAR_FRAG = `
uniform sampler2D uMap;
uniform vec3 uTint;
uniform float uUseTint;
uniform vec3 uLightDir;
uniform float uIsHair;
uniform float uIsFaceBody;
uniform float uIsShoes;
uniform vec3 uSkin;
uniform float uBlink;
uniform float uGaze;
uniform float uSmile;
uniform float uTalk;
uniform vec3 uRimColor;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;

void main() {
  vec4 texSample = texture2D(uMap, vUv);
  vec3 baseCol = texSample.rgb;

  // Live crisp eyes (gaze shift + upper-lid blink + closed lash curve) & talking inner mouth!
  if (uIsFaceBody > 0.5 && vLocalPos.y > 1.42 && vLocalPos.y < 1.56 && vLocalPos.z > 0.022) {
    float ax = abs(vLocalPos.x);
    float ex = (ax - ${LUNA_EYE_X.toFixed(4)}) / 0.026;
    float ey = (vLocalPos.y - ${LUNA_EYE_Y.toFixed(4)}) / 0.0145;
    float eDist = ex * ex + ey * ey;

    if (eDist < 1.25) {
      float lidClosed = smoothstep(0.0, 0.92, uBlink);
      float inCore = smoothstep(1.12, 0.25, eDist);

      // Subtle crisp horizontal gaze shift on iris/pupil luminance inside eye socket
      float lum = dot(baseCol, vec3(0.299, 0.587, 0.114));
      float isIrisArea = smoothstep(0.62, 0.28, abs(ex)) * smoothstep(0.95, 0.45, abs(ey));
      if (abs(uGaze) > 0.01 && isIrisArea > 0.05) {
        // Shift UV slightly along horizontal eye tangent for clean crisp iris motion without tearing!
        vec2 gazeUv = vUv - vec2(dFdx(vUv.x) * 1.0, 0.0) * 0.0;
        vec2 shift = vUv + dFdx(vUv) * (-uGaze * 0.0055 / max(0.0001, length(dFdx(vLocalPos.x))));
        // Safe bounded gaze shift along screen-space derivative when facing front
        if (abs(dFdx(vLocalPos.x)) > 0.00001) {
          vec3 shifted = texture2D(uMap, clamp(shift, vec2(0.001), vec2(0.999))).rgb;
          baseCol = mix(baseCol, shifted, isIrisArea * 0.85 * (1.0 - lidClosed));
        }
      }

      // Soft upper-lid blink covering sclera & iris with warm eyelid skin + crisp dark closed lash curve
      float skinToneMask = smoothstep(0.02, 0.20, uBlink);
      vec3 lidCol = uSkin * 0.94;
      float lidSweep = smoothstep(0.65 - lidClosed * 1.75, 0.88 - lidClosed * 1.75, ey);
      float cover = max(lidSweep, lidClosed * smoothstep(0.98, 0.45, eDist));
      baseCol = mix(baseCol, lidCol, clamp(cover * skinToneMask, 0.0, 1.0));

      // Delicate anime closed-eye lash arch when blinking
      float archY = -0.25 + 0.34 * ex * ex;
      float lashLine = exp(-pow((ey - archY) / 0.16, 2.0)) * smoothstep(0.96, 0.28, abs(ex));
      baseCol = mix(baseCol, vec3(0.14, 0.10, 0.11), lidClosed * lashLine * 0.92 * inCore);
    }

    // Subtle dark burgundy inner mouth shadow as lips open during speech
    float mu = vLocalPos.x / 0.022;
    float my = vLocalPos.y - ${LUNA_MOUTH_Y.toFixed(4)};
    if (uTalk > 0.02 && abs(mu) < 1.05 && abs(my) < 0.015) {
      float mw = max(0.0, 1.0 - mu * mu);
      float openH = uTalk * 0.0068 * mw;
      float mouthIn = smoothstep(openH + 0.0022, openH - 0.0005, abs(my + uTalk * 0.0018 * mw));
      vec3 cavityCol = mix(vec3(0.30, 0.09, 0.11), vec3(0.97, 0.94, 0.90), smoothstep(0.0005, 0.0038, my) * 0.65);
      baseCol = mix(baseCol, cavityCol, mouthIn * smoothstep(0.02, 0.22, uTalk) * 0.88);
    }

    // Gentle warm blush on cheeks when smiling
    if (uSmile > 0.02) {
      float blX = (ax - 0.048) / 0.019;
      float blY = (vLocalPos.y - 1.484) / 0.012;
      float blush = exp(-(blX * blX + blY * blY)) * uSmile * 0.24;
      baseCol = mix(baseCol, vec3(0.98, 0.56, 0.52), blush);
    }
  }

  // Live outfit & hair recoloring preserving crisp baked luminance folds & dark hair tie!
  if (uUseTint > 0.5) {
    float lum = dot(baseCol, vec3(0.25, 0.60, 0.15));
    if (uIsHair > 0.5) {
      // Preserve dark black hair tie on ponytail cleanly (never tint black elastic!)
      float isTie = 1.0 - smoothstep(0.09, 0.20, lum);
      vec3 tintedHair = uTint * pow(max(0.02, lum) / 0.68, 1.35) + vec3(0.22) * smoothstep(0.80, 0.98, lum);
      baseCol = mix(tintedHair, baseCol, isTie);
    } else {
      // Crisp clothing tint preserving stitched folds & shadows
      float shade = 0.42 + 2.65 * lum;
      baseCol = uTint * clamp(shade, 0.32, 1.28);
    }
  }

  // Crisp Stylized Anime / Fortiche 2-tone cel lighting (NO muddy clay gradient!)
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uLightDir);
  float ndl = dot(N, L) * 0.5 + 0.5;

  // Slightly softer warm band on face skin, crisper cel band on clothes & hair!
  float bandEdge = uIsFaceBody > 0.5 ? 0.44 : 0.49;
  float bandSoft = uIsFaceBody > 0.5 ? 0.12 : 0.055;
  float lit = smoothstep(bandEdge - bandSoft, bandEdge + bandSoft, ndl);

  // Warm sunlit tone vs clean cool-lavender anime shadow (prevents grey clay look!)
  vec3 shadowTint = uIsFaceBody > 0.5
    ? vec3(0.84, 0.74, 0.76)
    : uIsHair > 0.5
      ? vec3(0.76, 0.68, 0.72)
      : vec3(0.68, 0.69, 0.77);
  vec3 lightTint = uIsFaceBody > 0.5 ? vec3(1.03, 1.00, 0.98) : vec3(1.04, 1.02, 0.99);
  vec3 col = baseCol * mix(shadowTint, lightTint, lit);

  // Crisp silky anime hair halo sheen band across bangs & high ponytail!
  if (uIsHair > 0.5) {
    float lum = dot(baseCol, vec3(0.299, 0.587, 0.114));
    float notTie = smoothstep(0.14, 0.24, lum);
    vec3 H = normalize(L + V);
    float specBand = smoothstep(0.72, 0.86, abs(N.y * 0.85 + dot(N, H) * 0.55));
    float sheen = smoothstep(0.78, 0.93, dot(N, H)) * 0.28 + specBand * 0.08 * lit;
    col += mix(uTint, vec3(1.0, 0.97, 0.88), 0.72) * sheen * notTie;
  }

  // Subtle crisp sneaker sheen
  if (uIsShoes > 0.5) {
    vec3 H = normalize(L + V);
    col += vec3(0.20) * smoothstep(0.86, 0.96, dot(N, H)) * lit;
  }

  // Crisp Fresnel rim light so every separate piece pops cleanly off the dark studio stage
  float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2);
  float rimMask = smoothstep(0.42, 0.82, fresnel) * smoothstep(-0.2, 0.7, dot(N, vec3(-0.35, 0.45, 0.6)));
  col += uRimColor * rimMask * (uIsFaceBody > 0.5 ? 0.18 : 0.24);

  gl_FragColor = vec4(col, 1.0);
}
`;

const OUTLINE_VERT = `
uniform float uOutlineWidth;
void main() {
  vec3 displaced = position + normalize(normal) * uOutlineWidth;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
`;

const OUTLINE_FRAG = `
uniform vec3 uOutlineColor;
void main() {
  gl_FragColor = vec4(uOutlineColor, 1.0);
}
`;

export function buildStylizedModularLuna(gltfScene: THREE.Object3D): LunaModularSceneHandle {
  const root = new THREE.Group();
  root.name = 'LunaModularRoot';
  const parts: Record<string, LunaModularPartHandle> = {};
  const lightDir = new THREE.Vector3(0.48, 0.62, 0.62).normalize();
  const outlineMeshes: THREE.Mesh[] = [];
  const outlineMats: THREE.ShaderMaterial[] = [];

  gltfScene.traverse((node) => {
    if (!(node as THREE.Mesh).isMesh) return;
    const src = node as THREE.Mesh;
    const partName = src.name || src.parent?.name || 'Part';
    const srcMat = src.material as THREE.MeshStandardMaterial;
    const tex = srcMat?.map ?? null;
    if (tex) {
      tex.colorSpace = THREE.NoColorSpace;
      tex.needsUpdate = true;
    }

    const isHair = partName.includes('Hair');
    const isFaceBody = partName.includes('Body');
    const isShoes = partName.includes('Shoes');
    const isGarment = partName.includes('Top') || partName.includes('Shorts');

    const uniforms: LunaModularUniforms = {
      uMap: { value: tex },
      uTint: { value: new THREE.Color(1, 1, 1) },
      uUseTint: { value: 0 },
      uLightDir: { value: lightDir },
      uIsHair: { value: isHair ? 1 : 0 },
      uIsFaceBody: { value: isFaceBody ? 1 : 0 },
      uIsShoes: { value: isShoes ? 1 : 0 },
      uSkin: { value: new THREE.Vector3(244 / 255, 204 / 255, 174 / 255) },
      uBlink: { value: 0 },
      uGaze: { value: 0 },
      uSmile: { value: 0 },
      uTalk: { value: 0 },
      uRimColor: { value: new THREE.Color(isHair ? 0xffe4b8 : isGarment ? 0xd0dcff : 0xffe9dc) },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
      vertexShader: MODULAR_VERT,
      fragmentShader: MODULAR_FRAG,
      side: THREE.FrontSide,
    });

    const mesh = new THREE.Mesh(src.geometry, mat);
    mesh.name = partName;
    mesh.position.copy(src.position);
    mesh.quaternion.copy(src.quaternion);
    mesh.scale.copy(src.scale);

    // Ultra-fine inverted-hull ink outline for crisp anime illustration pop (zero clay look!)
    const oWidth = isHair ? 0.0014 : isShoes ? 0.0013 : isGarment ? 0.0012 : 0.0011;
    const oColor = isHair ? 0x563922 : isGarment ? 0x16161d : 0x3b2622;
    const outlineMat = new THREE.ShaderMaterial({
      uniforms: {
        uOutlineWidth: { value: oWidth },
        uOutlineColor: { value: new THREE.Color(oColor) },
      },
      vertexShader: OUTLINE_VERT,
      fragmentShader: OUTLINE_FRAG,
      side: THREE.BackSide,
    });
    const outline = new THREE.Mesh(src.geometry, outlineMat);
    outline.name = `${partName}_Outline`;
    mesh.add(outline);
    outlineMeshes.push(outline);
    outlineMats.push(outlineMat);

    root.add(mesh);
    parts[partName] = { name: partName, mesh, outline, material: mat, uniforms };
  });

  // Subtle dark burgundy inner-mouth backing quad (only visible when talk > 0.04)
  const mouthGeom = new THREE.BufferGeometry();
  mouthGeom.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        -0.020, -0.008, 0,  0.020, -0.008, 0,  0.020, 0.006, 0,
        -0.020, -0.008, 0,  0.020, 0.006, 0,  -0.020, 0.006, 0,
      ]),
      3
    )
  );
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x3b1215, side: THREE.DoubleSide });
  const mouthCavity = new THREE.Mesh(mouthGeom, mouthMat);
  mouthCavity.position.set(0, LUNA_MOUTH_Y, 0.040);
  mouthCavity.visible = false;
  root.add(mouthCavity);

  return {
    root,
    parts,
    mouthCavity,
    dispose: () => {
      for (const p of Object.values(parts)) {
        p.mesh.geometry?.dispose();
        p.uniforms.uMap.value?.dispose();
        p.material.dispose();
      }
      for (const om of outlineMats) om.dispose();
      outlineMeshes.length = 0;
      mouthGeom.dispose();
      mouthMat.dispose();
    },
  };
}
