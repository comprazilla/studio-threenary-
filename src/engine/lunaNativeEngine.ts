/**
 * Native Luna 3D/2.5D Engine Adapter.
 *
 * Reuses Luna's exact rig (58 joints), animated zipper jacket + sleeves, punching bag,
 * Quaternius CC0 clips, and CMU-FBX Universal Skeleton retargeter directly inside the
 * main React + Three.js studio — zero iframe isolation, zero postMessage delays.
 *
 * Also loads `/assets/experiments/luna-pigment.bin` (with magic-byte gzip detection)
 * so Luna works reliably in dev, production `dist/`, and behind any compressing proxy.
 */
import * as THREE from 'three';
import faceShader from '../../space-painted-2.5.3d/experiments/luna/face.glsl?raw';
import { bindPigments, pointVertex } from '../../space-painted-2.5.3d/experiments/pipeline/point-rig.js';
import { createRig } from '../../space-painted-2.5.3d/experiments/studio/rig.js';
import { createJacket } from '../../space-painted-2.5.3d/experiments/studio/jacket.js';
import { createSleeves } from '../../space-painted-2.5.3d/experiments/studio/sleeves.js';
import { compileUniversalCmuClip, loadMotion } from '../../space-painted-2.5.3d/experiments/studio/motion.js';
import { motionBVH } from '../../space-painted-2.5.3d/experiments/studio/export-motion.js';
import { criarSaco } from '../../space-painted-2.5.3d/experiments/luna-impacto/saco.js';

export type LunaOutfit = 'sport' | 'mono' | 'contrast';
export type LunaHair = 'long' | 'short' | 'none';
export type LunaStyle = 'anime' | 'pixel';
export type LunaFocus = 'full' | 'front' | 'back' | 'face' | 'hand' | 'zip' | 'zipDetail';

export interface LunaRigHandle {
  version: string;
  joints: Array<{ id: string; label: string; bvh: string; parent: string | null }>;
  joint: Record<string, number>;
  pivots: THREE.Vector3[];
  parents: number[];
  hierarchy: number[];
  matrices: THREE.Matrix4[];
  names: string[];
  pose: (
    mode: string,
    t: number,
    opts?: {
      left?: boolean;
      twist?: number;
      heel?: number;
      grip?: number;
      force?: number;
      clip?: LunaClipApply;
      fingers?: number[] | null;
      clipCategory?: string;
      clipName?: string;
    }
  ) => unknown;
  weights: (geometry: THREE.BufferGeometry, ids: Uint8Array, tags: Uint8Array) => void;
}

export interface LunaClipApply {
  (t: number, matrices: THREE.Matrix4[]): void;
  universal?: boolean;
}

export interface LunaAction {
  id: string;
  name: string;
  duration: number;
  category?: string;
  file?: string;
  cmu?: boolean;
  apply?: LunaClipApply;
}

export interface LunaPoseOptions {
  hair: LunaHair;
  outfit: LunaOutfit;
  hairColor: string;
  outfitColor: string;
  smile: number;
  blink: number;
  talk: number;
  gaze: number;
  grip: number;
  height: number;
  mode: string;
  scale: number;
  selected: number;
  paintFlow?: number;
  dt?: number;
}

export interface LunaAvatarHandle {
  object: THREE.Points;
  count: number;
  update: (opts: LunaPoseOptions) => void;
  resetLag: () => void;
  dispose: () => void;
}

export interface LunaJacketHandle {
  object: THREE.Group;
  update: (path: unknown) => void;
}

export interface LunaSleevesHandle {
  object: THREE.Group;
  update: (path: unknown) => void;
}

export interface LunaBagHandle {
  points: THREE.Points;
  update: (phase: number, depth: number, delay: number) => Float32Array;
}

const LUNA_UNIT = 1.68 / 856;
const LUNA_VERTEX_COUNT = 312896;

const LUNA_LAYERS_GLSL = `
attribute float tag,region;
uniform bool jacket;
uniform float blink,gaze,talk,smile;
uniform int outfit;
uniform vec3 tint,hairTint;
vec3 dress(vec3 p,vec3 pigment) {
  float x=abs(p.x), y=890.-p.y;
  float lum=dot(pigment, vec3(.25,.6,.15));
  if(region>=15.) {
    if(hairTint.r<0.)return pigment;
    return hairTint*pow(lum/.76,1.55)+.42*smoothstep(.79,.98,lum);
  }
  bool top=y<350.;
  bool body=region<=1.;
  bool leg=region==9.||region==10.||region==12.||region==13.;
  bool sleeve=region==3.||region==4.||region==6.||region==7.;
  bool fabric=tag==101.;
  bool base=tag==0. && pigment.r<pigment.b && (body||leg);
  bool extension=false;
  bool stripe=false;
  if(outfit==1) {
    extension=(body && y>max(178.,208.-.032*x*x)) || (leg && y<785.) || (sleeve && y<425.);
    stripe=(sleeve && abs(y-412.)<4.) || (leg && abs(y-764.)<5.) || (body && abs(y-345.)<3.);
  } else if(outfit==2) {
    extension=(body && y>max(234.,min(268.,211.+x)) && y<373.) || (leg && y<548.);
    stripe=(body && abs(y-301.+.36*x)<6.) || (leg && abs(y-535.)<4.);
  }
  if(!fabric && !base && !extension)return pigment;
  if(outfit==0 && tint.r<0.)return pigment;
  vec3 color=tint.r>=0.?tint:(outfit==1?vec3(.18,.24,.48):vec3(.91,.23,.18));
  if(outfit==2 && !top)color=vec3(.105,.112,.16);
  if(stripe)color=vec3(.97,.93,.82);
  float shade=fabric ? .47+3.25*lum : base ? .72 : .35+.74*lum;
  return color*shade;
}`;

async function fetchLunaBuffer(): Promise<ArrayBuffer> {
  const candidates = ['/assets/experiments/luna-pigment.bin', '/experiments/studio/luna.bin'];
  let lastStatus = 0;
  for (const url of candidates) {
    const res = await fetch(url);
    if (res.ok) {
      const raw = await res.arrayBuffer();
      const head = new Uint8Array(raw, 0, Math.min(2, raw.byteLength));
      if (head.length === 2 && head[0] === 0x1f && head[1] === 0x8b) {
        const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
        return await new Response(stream).arrayBuffer();
      }
      return raw;
    }
    lastStatus = res.status;
  }
  throw new Error(`Falha ao carregar a pintura da Luna (HTTP ${lastStatus || 'rede'}).`);
}

export function createLunaRig(): LunaRigHandle {
  return createRig() as unknown as LunaRigHandle;
}

export async function loadLunaAvatar(rig: LunaRigHandle): Promise<LunaAvatarHandle> {
  const buffer = await fetchLunaBuffer();
  const bytes = new Uint8Array(buffer);
  const d = new DataView(buffer);
  const n = bytes.length / 15;
  if (!Number.isInteger(n) || n < LUNA_VERTEX_COUNT * 0.9) {
    throw new Error(`Pintura da Luna incompleta (${bytes.length} bytes).`);
  }

  const { parents, matrices } = rig;
  const ids = new Uint8Array(n);
  const tags = new Uint8Array(n);
  const colors = new Uint8Array(n * 3);
  const xyz = new Float32Array(n * 3);
  const diameter = new Float32Array(n);
  const indices = new Uint32Array(n);
  let count = 0;

  for (let i = 0; i < n; i++) {
    const o = 15 * i;
    const t = (tags[i] = bytes[o + 13]);
    ids[i] = bytes[o + 6];
    diameter[i] = (LUNA_UNIT * bytes[o + 14]) / 16;
    for (let k = 0; k < 3; k++) {
      xyz[3 * i + k] = (d.getInt16(o + 2 * k, true) * LUNA_UNIT) / 16;
      colors[3 * i + k] = bytes[o + 7 + k];
    }
    if (t >= 70 && t < 100 && (t !== 70 || xyz[3 * i + 1] < 40 * LUNA_UNIT)) continue;
    indices[count++] = i;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(xyz, 3));
  g.setAttribute('diameter', new THREE.BufferAttribute(diameter, 1));
  g.setAttribute('tag', new THREE.BufferAttribute(tags, 1));
  g.setAttribute('region', new THREE.BufferAttribute(ids, 1));
  g.setAttribute('pigment', new THREE.BufferAttribute(colors, 3, true));
  bindPigments(g, ids, rig, 0.115);

  const links = g.attributes.linkData.array as Uint8Array;
  const smooth = THREE.MathUtils.smoothstep;
  const pair = (i: number, child: number, w: number) => {
    links[i * 3] = child;
    links[i * 3 + 1] = parents[child];
    links[i * 3 + 2] = Math.round(255 * (1 - w));
  };

  for (let i = 0; i < n; i++) {
    const j = ids[i];
    const y = 890 - xyz[3 * i + 1] / LUNA_UNIT;
    const x = xyz[3 * i] / LUNA_UNIT;
    const dx = Math.abs(x);
    if (j === 1 || j === 0) {
      if (y < 187) pair(i, 2, 1 - smooth(y, 144, 187));
      else if (y < 270 && dx > 42) {
        const side = smooth(dx, 42, 67);
        pair(i, x < 0 ? 3 : 6, side * smooth(y, 189, 235) * (1 - smooth(y, 238, 270)));
      } else pair(i, 1, 1 - smooth(y, 296, 366));
    } else if (j === 2 || j === 15) {
      links[3 * i + 2] = 0;
    } else if (j >= 3 && j <= 8) {
      const arm = j < 6 ? 3 : 6;
      if (y < 278) {
        const outer = smooth(dx, 42, 67);
        const w = outer + (1 - outer) * smooth(y, 238, 264);
        pair(i, arm, w * smooth(y, 189, 235));
      } else if (y < 395) pair(i, arm + 1, smooth(y, 294, 362));
      else pair(i, arm + 2, smooth(y, 423, 456));
    } else if (j >= 9 && j <= 14) {
      const hip = j < 12 ? 9 : 12;
      if (y < 530) pair(i, hip, smooth(y, 408, 472));
      else if (y < 730) pair(i, hip + 1, smooth(y, 596, 664));
      else pair(i, hip + 2, smooth(y, 787, 819));
    }
  }
  rig.weights(g, ids, tags);

  const groups: [number[], number[], number[]] = [[], [], []];
  for (let k = 0; k < count; k++) {
    const idx = indices[k];
    groups[Math.max(0, Math.min(2, ids[idx] - 14))].push(idx);
  }
  g.setIndex(new THREE.BufferAttribute(new Uint32Array([...groups[0], ...groups[1], ...groups[2]]), 1));
  const cuts: Record<LunaHair, number> = {
    none: groups[0].length,
    short: count - groups[2].length,
    long: count,
  };

  const lagMatrices = matrices.map((m) => m.clone());
  let lagInitialized = false;
  let lastMode = '';

  const uniforms: Record<string, { value: unknown }> = {
    jacket: { value: false },
    scale: { value: 1 },
    selected: { value: -1 },
    softness: { value: 1 },
    joints: { value: matrices },
    uLagJoints: { value: lagMatrices },
    uPaintFlow: { value: 0.6 },
    tint: { value: new THREE.Color(-1, -1, -1) },
    hairTint: { value: new THREE.Color(-1, -1, -1) },
    outfit: { value: 0 },
    blink: { value: 0 },
    gaze: { value: 0 },
    talk: { value: 0 },
    smile: { value: 0 },
  };

  const vertexShader =
    LUNA_LAYERS_GLSL +
    faceShader +
    `
    uniform mat4 uLagJoints[${matrices.length}];
    uniform float uPaintFlow;
    varying vec2 vSmear;
    varying float vBrushSeed;
    float paintHash(vec3 p){
      p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    ` +
    pointVertex(matrices.length)
      .replace(
        'vec4 source=vec4(position,1.);',
        `
      if(jacket && (region==3.||region==4.||region==6.||region==7.||(region==1.&&abs(position.x)>.093&&position.y>1.225))){
        gl_Position=vec4(2.,2.,2.,1.);
        gl_PointSize=1.;
        return;
      }
      vec3 loc=position/float(${LUNA_UNIT});
      vec4 source=vec4(position,1.);
      if(region==2.){
        vec3 q=vec3(loc.x+249.,890.-loc.y,loc.z);
        face(q,tag);
        source.xyz=vec3(q.x-249.,890.-q.y,q.z)*float(${LUNA_UNIT});
      }`
      )
      .replace('ink=pigment;', 'ink=dress(loc,pigment);')
      .replace(
        'gl_Position=projectionMatrix*modelViewMatrix*posed;',
        `
      vBrushSeed = paintHash(position * 13.7);
      vSmear = vec2(0.0);
      vec4 renderPos = posed;
      float pointBoost = 1.0;
      if(uPaintFlow > 0.001 && region != 2.){
        vec4 lagged = uLagJoints[int(linkData.x)] * source;
        if(w > 0.) lagged = mix(lagged, uLagJoints[int(linkData.y)] * source, w);
        vec3 trail = lagged.xyz - posed.xyz;
        float tLen = length(trail);
        if(tLen > 0.0002){
          // Clamp max drag so paint stays strictly anchored to bones (never floats away!)
          float maxDrag = 0.042 * uPaintFlow;
          vec3 safeTrail = tLen > maxDrag ? trail * (maxDrag / tLen) : trail;
          // Hair & limb outer drops trail slightly more than inner core pigment
          float flexibility = (region >= 15. ? 0.58 : 0.22) + 0.52 * vBrushSeed;
          renderPos.xyz += safeTrail * (uPaintFlow * flexibility);
          // Project motion trail into screen space so fragment draws directional brush smears
          vec4 c0 = projectionMatrix * modelViewMatrix * posed;
          vec4 c1 = projectionMatrix * modelViewMatrix * vec4(posed.xyz + safeTrail, 1.0);
          vec2 deltaNdc = (c1.xy / max(0.001, c1.w)) - (c0.xy / max(0.001, c0.w));
          float speedPx = length(deltaNdc) * 28.0;
          if(speedPx > 0.04){
            vec2 dir = normalize(deltaNdc);
            float stretch = min(0.72, speedPx * 0.55 * uPaintFlow);
            vSmear = dir * stretch;
            pointBoost = 1.0 + stretch * 1.45;
          }
        }
      }
      gl_Position = projectionMatrix * modelViewMatrix * renderPos;`
      )
      .replace(
        'gl_PointSize=max(1.8,diameter*scale+.65);',
        'gl_PointSize=max(1.8,(diameter*scale+.65)*pointBoost);'
      );

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: `
      varying vec3 ink;
      varying vec2 vSmear;
      varying float vBrushSeed;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float sLen = length(vSmear);
        if(sLen > 0.02){
          vec2 dir = vSmear / sLen;
          vec2 perp = vec2(-dir.y, dir.x);
          // Elongate along motion vector & taper width like a real wet gouache stroke
          float along = dot(q, vec2(dir.x, -dir.y)) / (1.0 + sLen * 1.15);
          float across = dot(q, vec2(perp.x, -perp.y)) * (1.0 + sLen * 0.85);
          if(along * along + across * across > 0.25) discard;
        } else {
          if(dot(q, q) > 0.25) discard;
        }
        float grain = 0.96 + 0.07 * vBrushSeed;
        gl_FragColor = vec4(ink * grain, 1.0);
      }`,
  });

  const object = new THREE.Points(g, material);
  object.frustumCulled = false;

  const setColor = (target: THREE.Color, hex: string) => {
    if (hex) target.setStyle(hex).convertLinearToSRGB();
    else target.setRGB(-1, -1, -1);
  };

  const resetLag = () => {
    for (let i = 0; i < matrices.length; i++) lagMatrices[i].copy(matrices[i]);
    lagInitialized = true;
  };

  const update = (opts: LunaPoseOptions) => {
    g.setDrawRange(0, cuts[opts.hair] ?? count);
    uniforms.jacket.value = opts.mode === 'zip';
    uniforms.scale.value = opts.scale;
    uniforms.outfit.value = opts.outfit === 'mono' ? 1 : opts.outfit === 'contrast' ? 2 : 0;
    uniforms.selected.value = opts.selected;
    setColor(uniforms.tint.value as THREE.Color, opts.outfitColor);
    setColor(uniforms.hairTint.value as THREE.Color, opts.hairColor);
    uniforms.blink.value = opts.blink;
    uniforms.gaze.value = opts.gaze;
    uniforms.talk.value = opts.talk;
    uniforms.smile.value = opts.smile;
    uniforms.uPaintFlow.value = THREE.MathUtils.clamp(opts.paintFlow ?? 0.6, 0, 1);

    // Update damped spring bone lag (58 matrices, zero per-frame allocations!)
    const modeChanged = lastMode !== '' && lastMode !== opts.mode;
    lastMode = opts.mode;
    if (!lagInitialized || modeChanged) {
      resetLag();
    } else {
      const dt = Math.min(0.08, Math.max(0.004, opts.dt ?? 1 / 60));
      const alpha = 1 - Math.exp(-dt * 11.5);
      for (let i = 0; i < matrices.length; i++) {
        const dst = lagMatrices[i].elements;
        const src = matrices[i].elements;
        // Snap if bone teleported (e.g. animation loop wrap / scrub jump)
        const dx = src[12] - dst[12];
        const dy = src[13] - dst[13];
        const dz = src[14] - dst[14];
        if (dx * dx + dy * dy + dz * dz > 0.25) {
          lagMatrices[i].copy(matrices[i]);
        } else {
          for (let k = 0; k < 16; k++) dst[k] += (src[k] - dst[k]) * alpha;
        }
      }
    }
  };

  const dispose = () => {
    g.dispose();
    material.dispose();
  };

  return { object, count, update, resetLag, dispose };
}

export function createLunaJacket(rig: LunaRigHandle): LunaJacketHandle {
  return createJacket(rig) as unknown as LunaJacketHandle;
}

export function createLunaSleeves(rig: LunaRigHandle): LunaSleevesHandle {
  return createSleeves(rig) as unknown as LunaSleevesHandle;
}

export function createLunaPunchBag(parent: THREE.Object3D): LunaBagHandle {
  return criarSaco(THREE, parent) as unknown as LunaBagHandle;
}

export async function loadLunaActions(rig: LunaRigHandle): Promise<LunaAction[]> {
  const baseActions: LunaAction[] = [
    { id: 'idle', name: 'Respirar', duration: 4 },
    { id: 'punch', name: 'Soco', duration: 1 },
    { id: 'walk', name: 'Andar', duration: 1.1 },
    { id: 'wave', name: 'Aceno', duration: 2 },
    { id: 'rest', name: 'Repouso', duration: 1 },
    { id: 'zip', name: 'Zíper', duration: 7 },
  ];
  const library = (await loadMotion(rig)) as LunaAction[];
  return [...baseActions, ...library];
}

export function compileLunaCmuClip(
  rawClip: { id: string; file: string; name: string; category?: string; duration: number; data: string },
  rig: LunaRigHandle,
  rootScale = 2.5
): LunaAction {
  return compileUniversalCmuClip(rawClip, rig, rootScale) as unknown as LunaAction;
}

export function exportLunaBvh(
  rig: LunaRigHandle,
  action: LunaAction,
  sampleFn: (t: number) => void
): string {
  return motionBVH(rig, action, sampleFn) as unknown as string;
}
