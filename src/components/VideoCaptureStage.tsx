import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createSafeWebGLRenderer } from '../engine/safeWebgl';
import {
  Box,
  Download,
  GitBranch,
  Hand,
  Layers,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  User,
  Video,
} from 'lucide-react';
import type { StudioTab } from './ExperimentsStage';

type CaptureMode = 'multi' | 'blender' | 'single';
type MotionMode = 'idle' | 'breathe' | 'walk' | 'wave';
type CameraFocus = 'full' | 'face' | 'hand' | 'back' | 'side';

interface VideoBoyMeta {
  sourceVideo: string;
  videoResolution: [number, number];
  captureResolution: [number, number];
  totalFrames: number;
  loopFrame: number;
  viewsUsed: number;
  voxelStepMm: number;
  multiViewPoints: number;
  singleImagePoints: number;
  bytesPerPoint: number;
  posScale: number;
  heightMeters: number;
  boneCount: number;
  joints: Array<[number, number, number]>;
  skinColor: [number, number, number];
  faceLandmarks: {
    eyeX: number;
    eyeY: number;
    eyeZL: number;
    eyeZR: number;
    browY: number;
    browZ: number;
    noseY: number;
    noseZ: number;
    mouthY: number;
    mouthZ: number;
  };
  multiUrl: string;
  singleUrl: string;
}

interface ParsedCloud {
  positions: Float32Array;
  colors: Float32Array;
  normals: Float32Array;
  bones: Float32Array;
  tags: Float32Array;
  sizeMul: Float32Array;
  count: number;
}

// 16-bone anatomical skeleton anchored directly inside the real captured video volume:
//  0 Pelvis, 1 Spine, 2 Chest, 3 Neck/Head
//  4 R_Shoulder (+X), 5 R_Elbow (+X cuff), 6 R_Wrist (+X hand)
//  7 L_Shoulder (-X), 8 L_Elbow (-X cuff), 9 L_Wrist (-X hand)
// 10 R_Hip (+X), 11 R_Knee (+X), 12 R_Ankle (+X)
// 13 L_Hip (-X), 14 L_Knee (-X), 15 L_Ankle (-X)
const CORE_BONES = 16;
const CORE_PARENTS = [-1, 0, 1, 2, 2, 4, 5, 2, 7, 8, 0, 10, 11, 0, 13, 14] as const;

const parsePackedCloud16 = (buffer: ArrayBuffer, posScale: number): ParsedCloud => {
  const bytesPerPoint = 16;
  const count = Math.floor(buffer.byteLength / bytesPerPoint);
  const view = new DataView(buffer);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const bones = new Float32Array(count * 2);
  const tags = new Float32Array(count);
  const sizeMul = new Float32Array(count);
  const invScale = 1 / posScale;

  for (let i = 0; i < count; i++) {
    const off = i * bytesPerPoint;
    positions[i * 3] = view.getInt16(off, true) * invScale;
    positions[i * 3 + 1] = view.getInt16(off + 2, true) * invScale;
    positions[i * 3 + 2] = view.getInt16(off + 4, true) * invScale;

    colors[i * 3] = view.getUint8(off + 6) / 255;
    colors[i * 3 + 1] = view.getUint8(off + 7) / 255;
    colors[i * 3 + 2] = view.getUint8(off + 8) / 255;

    normals[i * 3] = view.getInt8(off + 9) / 127;
    normals[i * 3 + 1] = view.getInt8(off + 10) / 127;
    normals[i * 3 + 2] = view.getInt8(off + 11) / 127;

    bones[i * 2] = view.getUint8(off + 12);
    bones[i * 2 + 1] = view.getUint8(off + 13);
    const tag = view.getUint8(off + 14);
    tags[i] = tag;
    // Slightly finer droplets on the face & eyes for razor-sharp original HD detail
    sizeMul[i] = tag >= 1 ? 0.78 : 1.0;
  }
  return { positions, colors, normals, bones, tags, sizeMul, count };
};

const choiceClass = (active: boolean) =>
  `py-2 px-2 rounded-[10px] border text-[12px] font-medium cursor-pointer transition-colors ${
    active
      ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e] font-semibold'
      : 'border-[#e6e4de] bg-white text-[#242420] hover:bg-[#f4f3ee]'
  }`;

interface VideoCaptureStageProps {
  studioTab: StudioTab;
  onStudioTabChange?: (tab: StudioTab) => void;
}

export const VideoCaptureStage: React.FC<VideoCaptureStageProps> = ({ studioTab }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const frameFnRef = useRef<((focus: CameraFocus) => void) | null>(null);
  const resetLagRef = useRef<(() => void) | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [meta, setMeta] = useState<VideoBoyMeta | null>(null);
  const [totalDrops, setTotalDrops] = useState<number>(0);

  const [captureMode, setCaptureMode] = useState<CaptureMode>('blender');
  const [motion, setMotion] = useState<MotionMode>('breathe');
  const [playing, setPlaying] = useState<boolean>(true);
  const [spin, setSpin] = useState<boolean>(false);
  const [showBones, setShowBones] = useState<boolean>(false);
  const [paintFlow, setPaintFlow] = useState<number>(0.45);
  const [dropSize, setDropSize] = useState<number>(1.0);
  const [focus, setFocus] = useState<CameraFocus>('full');

  // Direct GPU face expression controls (exact Luna face.glsl philosophy: deform HIS real HD pixels!)
  const [smile, setSmile] = useState<number>(0);
  const [blink, setBlink] = useState<number>(0);
  const [talk, setTalk] = useState<number>(0);
  const [gaze, setGaze] = useState<number>(0);
  // Real wrist/hand flexion (drives bones 6 & 9 inside the real intact HD hands)
  const [wristFlex, setWristFlex] = useState<number>(0);

  const rtRef = useRef({
    captureMode: 'blender' as CaptureMode,
    motion: 'breathe' as MotionMode,
    playing: true,
    spin: false,
    showBones: false,
    paintFlow: 0.45,
    dropSize: 1.0,
    smile: 0,
    blink: 0,
    talk: 0,
    gaze: 0,
    wristFlex: 0,
  });

  useEffect(() => {
    rtRef.current = {
      captureMode,
      motion,
      playing,
      spin,
      showBones,
      paintFlow,
      dropSize,
      smile,
      blink,
      talk,
      gaze,
      wristFlex,
    };
  }, [captureMode, motion, playing, spin, showBones, paintFlow, dropSize, smile, blink, talk, gaze, wristFlex]);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;
    let disposed = false;
    let rafId = 0;

    const renderer = createSafeWebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    if (!renderer) {
      setLoading(false);
      setErrorMsg('Não foi possível inicializar o contexto WebGL neste navegador.');
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(0x22222c, 1);
    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
    camera.position.set(0.45, 0.98, 4.2);
    const orbit = new OrbitControls(camera, canvas);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.enablePan = true;
    orbit.minZoom = 0.6;
    orbit.maxZoom = 7.5;
    orbit.target.set(0, 0.78, 0);
    orbit.update();

    // Soft studio floor disc (pure shader quad — zero primitives)
    const floorGeom = new THREE.BufferGeometry();
    floorGeom.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array([-0.9, 0, -0.9, 0.9, 0, -0.9, 0.9, 0, 0.9, -0.9, 0, -0.9, 0.9, 0, 0.9, -0.9, 0, 0.9]),
        3
      )
    );
    floorGeom.setAttribute(
      'uv',
      new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), 2)
    );
    const floorMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float rim = smoothstep(0.98, 0.92, d) * smoothstep(0.86, 0.92, d); float fill = smoothstep(0.98, 0.0, d) * 0.22; float a = fill + rim * 0.18; if(a < 0.01) discard; gl_FragColor = vec4(vec3(0.06, 0.06, 0.09) + rim * 0.28, a); }`,
    });
    const floorMesh = new THREE.Mesh(floorGeom, floorMat);
    floorMesh.position.y = -0.004;
    scene.add(floorMesh);

    // Soft 3-point studio lighting for the watertight Blender .GLB mesh
    const hemiLight = new THREE.HemisphereLight(0xf6f3ec, 0x3b3d4c, 1.35);
    const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.25);
    keyLight.position.set(2.2, 3.0, 2.8);
    const rimLight = new THREE.DirectionalLight(0xcddaff, 0.85);
    rimLight.position.set(-1.5, 2.2, -2.6);
    scene.add(hemiLight, keyLight, rimLight);

    // 16-bone matrix palette in compact 4x32 RGBA Float DataTextures (WebGL2 & SwiftShader friendly!)
    const TEX_H = 32;
    const boneMats = Array.from({ length: CORE_BONES }, () => new THREE.Matrix4());
    const lagMats = Array.from({ length: CORE_BONES }, () => new THREE.Matrix4());
    const boneTexData = new Float32Array(4 * TEX_H * 4);
    const lagTexData = new Float32Array(4 * TEX_H * 4);
    const boneTex = new THREE.DataTexture(boneTexData, 4, TEX_H, THREE.RGBAFormat, THREE.FloatType);
    const lagTex = new THREE.DataTexture(lagTexData, 4, TEX_H, THREE.RGBAFormat, THREE.FloatType);
    for (const tex of [boneTex, lagTex]) {
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.flipY = false;
    }

    let pivots: Array<[number, number, number]> = [];
    let lagReady = false;

    // Warm burgundy inner-mouth backing quad (follows head bone 3, visible ONLY when talk > 0.02!)
    const mouthCavityGeom = new THREE.BufferGeometry();
    mouthCavityGeom.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array([
          -0.026, -0.015, 0,  0.026, -0.015, 0,  0.026, 0.008, 0,
          -0.026, -0.015, 0,  0.026, 0.008, 0,  -0.026, 0.008, 0,
        ]),
        3
      )
    );
    const mouthCavityMat = new THREE.MeshBasicMaterial({ color: 0x3b1817, side: THREE.DoubleSide });
    const mouthCavityMesh = new THREE.Mesh(mouthCavityGeom, mouthCavityMat);
    mouthCavityMesh.visible = false;
    mouthCavityMesh.matrixAutoUpdate = false;
    scene.add(mouthCavityMesh);
    const mouthBaseOffset = new THREE.Matrix4().makeTranslation(0, 1.310, 0.072);

    const uploadBoneTex = () => {
      for (let i = 0; i < CORE_BONES; i++) {
        const e = boneMats[i].elements;
        const base = i * 16;
        for (let k = 0; k < 16; k++) boneTexData[base + k] = e[k];
      }
      boneTex.needsUpdate = true;
    };

    const uploadLagTex = () => {
      for (let i = 0; i < CORE_BONES; i++) {
        const e = lagMats[i].elements;
        const base = i * 16;
        for (let k = 0; k < 16; k++) lagTexData[base + k] = e[k];
      }
      lagTex.needsUpdate = true;
    };

    const resetLag = () => {
      for (let i = 0; i < CORE_BONES; i++) lagMats[i].copy(boneMats[i]);
      uploadLagTex();
      lagReady = true;
    };
    resetLagRef.current = resetLag;

    const sharedUniforms = {
      uScale: { value: 420 },
      uDropSize: { value: 1.0 },
      uPaintFlow: { value: 0.45 },
      uBoneTex: { value: boneTex },
      uLagTex: { value: lagTex },
      uBlink: { value: 0 },
      uGaze: { value: 0 },
      uSmile: { value: 0 },
      uTalk: { value: 0 },
      uEyeX: { value: 0.0351 },
      uEyeY: { value: 1.3822 },
      uMouthY: { value: 1.3101 },
      uSkin: { value: new THREE.Vector3(215 / 255, 170 / 255, 139 / 255) },
    };

    const makePointMaterial = (isSingle: boolean) =>
      new THREE.ShaderMaterial({
        uniforms: sharedUniforms,
        vertexShader: `
          attribute vec3 aColor;
          attribute vec3 aNormal;
          attribute vec2 aBones;
          attribute float aTag;
          attribute float aSize;
          uniform float uScale;
          uniform float uDropSize;
          uniform float uPaintFlow;
          uniform sampler2D uBoneTex;
          uniform sampler2D uLagTex;
          uniform float uBlink;
          uniform float uGaze;
          uniform float uSmile;
          uniform float uTalk;
          uniform float uEyeX;
          uniform float uEyeY;
          uniform float uMouthY;
          uniform vec3 uSkin;
          varying vec3 vColor;
          varying vec2 vSmear;
          varying float vSeed;

          mat4 readBone(sampler2D tex, float idx) {
            float v = (idx + 0.5) / ${TEX_H}.0;
            return mat4(
              texture2D(tex, vec2(0.125, v)),
              texture2D(tex, vec2(0.375, v)),
              texture2D(tex, vec2(0.625, v)),
              texture2D(tex, vec2(0.875, v))
            );
          }

          float paintHash(vec3 p) {
            return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
          }

          // Continuous elastic warp directly on HIS real HD face pixels — zero tears or holes!
          void applyFaceDeform(inout vec3 p, inout vec3 col, float tag) {
            if (tag < 0.5) return;
            float ax = abs(p.x);
            float sx = p.x >= 0.0 ? 1.0 : -1.0;

            // Elastic eye socket window (smoothly warps sclera, iris & lids together — ZERO gaps on gaze or blink!)
            float ex = (ax - uEyeX) / 0.022;
            float ey = (p.y - uEyeY) / 0.015;
            float eWin = exp(-(ex * ex + ey * ey) * 1.35);
            if (eWin > 0.02 && p.z > 0.055) {
              // Smooth horizontal gaze shift that stretches sclera continuously without tearing
              p.x += uGaze * 0.0046 * eWin;
              // Soft upper-lid blink closure: gently compresses iris/sclera toward lower lash & blends to warm eyelid skin!
              float lidClosed = smoothstep(0.0, 0.92, uBlink);
              float inEyeCore = exp(-(ex * ex * 1.15 + ey * ey * 1.75));
              if (tag > 2.5 && (tag < 5.5 || (tag > 12.5 && tag < 13.5))) {
                float compressY = (p.y - (uEyeY - 0.004));
                p.y -= compressY * lidClosed * inEyeCore * 0.36;
                float coverMask = smoothstep(0.03, 0.48, inEyeCore);
                col = mix(col, uSkin * 0.90, lidClosed * coverMask * 0.98);
                // Delicate closed-eye lash curve right across the lower eye margin
                float crease = exp(-pow((p.y - (uEyeY - 0.0040)) / 0.0022, 2.0)) * smoothstep(0.92, 0.22, abs(ex));
                col = mix(col, uSkin * 0.36, lidClosed * crease * 0.82);
              }
            }

            // Smooth eyebrow lift on smile / dip on blink (continuous skin warp — zero gap above brow!)
            float bx = (ax - uEyeX) / 0.028;
            float by = (p.y - (uEyeY + 0.026)) / 0.016;
            float bWin = exp(-(bx * bx + by * by));
            if (bWin > 0.02 && p.z > 0.055) {
              p.y += (uSmile * 0.0028 - uBlink * 0.0022) * bWin;
            }

            // Smooth elastic mouth smile & talking open (plus warm burgundy interior shadow when talking)
            float u = clamp(p.x / 0.026, -1.0, 1.0);
            float w = max(0.0, 1.0 - u * u);
            float my = p.y - uMouthY;
            float mWin = exp(-(u * u * 1.1 + pow(my / 0.022, 2.0)));
            if (mWin > 0.02 && p.z > 0.055) {
              p.x += sx * uSmile * 0.0024 * abs(u) * mWin;
              p.y += uSmile * 0.0054 * (u * u) * mWin;
              // Softly lower chin & lower lip on talk; slightly lift upper lip
              if (tag > 7.5 && tag < 8.5) {
                p.y -= uTalk * 0.0105 * w;
                float inner = smoothstep(0.009, 0.0, abs(my)) * w;
                col = mix(col, vec3(0.28, 0.11, 0.10), uTalk * inner * 0.65);
              } else if (tag > 6.5 && tag < 7.5) {
                p.y += uTalk * 0.0032 * w;
              } else if (tag > 0.5 && tag < 1.5 && my < 0.014) {
                float jaw = smoothstep(0.005, -0.024, my) * smoothstep(0.058, 0.090, p.z) * (1.0 - smoothstep(0.020, 0.054, ax));
                p.y -= uTalk * jaw * 0.0092;
                float cheek = smoothstep(0.012, 0.032, ax) * (1.0 - smoothstep(0.038, 0.062, ax)) * smoothstep(-0.004, 0.022, my);
                p.y += uSmile * cheek * mWin * 0.0024;
              }
            }
          }

          void main() {
            vec3 localPos = position;
            vec3 baseColor = aColor;
            applyFaceDeform(localPos, baseColor, aTag);

            float bA = clamp(aBones.x, 0.0, ${CORE_BONES - 1}.0);
            float bB = clamp(aBones.y, 0.0, ${CORE_BONES - 1}.0);
            mat4 mLive = readBone(uBoneTex, bA);
            mat4 mLag = readBone(uLagTex, bA);
            vec3 livePos = (mLive * vec4(localPos, 1.0)).xyz;
            vec3 lagPos = (mLag * vec4(localPos, 1.0)).xyz;
            if (abs(bB - bA) > 0.5) {
              livePos = mix(livePos, (readBone(uBoneTex, bB) * vec4(localPos, 1.0)).xyz, 0.16);
              lagPos = mix(lagPos, (readBone(uLagTex, bB) * vec4(localPos, 1.0)).xyz, 0.16);
            }

            vec3 nrm = normalize(mat3(mLive) * aNormal);
            vec3 lightDir = normalize(vec3(0.42, 0.65, 0.62));
            float ndl = dot(nrm, lightDir);
            float shade = 0.94 + 0.09 * max(ndl, 0.0) - 0.03 * max(-ndl, 0.0);
            float seed = paintHash(floor(position * 220.0 + 0.5));
            vSeed = seed;
            vColor = baseColor * shade;

            vec3 renderPos = livePos;
            vSmear = vec2(0.0);
            float flex = 0.36 + 0.68 * seed;
            float sizeBoost = 1.0;

            // Keep head/face razor-crisp (bA != 3.0) while outfit, cuffs, arms & legs flow with Tinta viva!
            if (uPaintFlow > 0.001 && abs(bA - 3.0) > 0.5) {
              vec3 trail = lagPos - livePos;
              float trailLen = length(trail);
              if (trailLen > 0.0004) {
                float maxDrag = 0.032 * uPaintFlow;
                vec3 safeTrail = trail * min(1.0, maxDrag / trailLen);
                renderPos += safeTrail * (uPaintFlow * flex);

                vec4 c0 = projectionMatrix * modelViewMatrix * vec4(livePos, 1.0);
                vec4 c1 = projectionMatrix * modelViewMatrix * vec4(renderPos, 1.0);
                vec2 dv = (c1.xy / max(0.001, c1.w)) - (c0.xy / max(0.001, c0.w));
                float spd = length(dv) * uScale * 0.5;
                if (spd > 0.02) {
                  float stretch = min(0.68, spd * 0.5 * uPaintFlow);
                  vSmear = normalize(dv) * stretch;
                  sizeBoost = 1.0 + stretch * 1.05;
                }
              }
            }

            gl_Position = projectionMatrix * modelViewMatrix * vec4(renderPos, 1.0);
            float baseWorld = ${isSingle ? '0.0068' : '0.0044'};
            gl_PointSize = clamp(baseWorld * aSize * uDropSize * uScale * sizeBoost, 1.25, 16.0);
          }
        `,
        fragmentShader: `
          varying vec3 vColor;
          varying vec2 vSmear;
          varying float vSeed;
          void main() {
            vec2 p = gl_PointCoord - 0.5;
            p.y = -p.y;
            float sl = length(vSmear);
            if (sl > 0.01) {
              vec2 dir = vSmear / sl;
              vec2 perp = vec2(-dir.y, dir.x);
              float along = dot(p, dir) / (1.0 + sl * 1.45);
              float across = dot(p, perp) / max(0.55, 1.0 - sl * 0.25);
              if (along * along + across * across > 0.25) discard;
            } else {
              if (dot(p, p) > 0.25) discard;
            }
            float grain = 0.98 + 0.04 * vSeed;
            gl_FragColor = vec4(vColor * grain, 1.0);
          }
        `,
      });

    const multiMat = makePointMaterial(false);
    const singleMat = makePointMaterial(true);
    let multiPoints: THREE.Points | null = null;
    let singlePoints: THREE.Points | null = null;
    let blenderRoot: THREE.Object3D | null = null;

    // 16-bone skeleton overlay
    const boneLinesGeom = new THREE.BufferGeometry();
    boneLinesGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CORE_BONES * 2 * 3), 3));
    const boneLinesMat = new THREE.LineBasicMaterial({ color: 0x16b6c4, depthTest: false, transparent: true });
    const boneLines = new THREE.LineSegments(boneLinesGeom, boneLinesMat);
    boneLines.renderOrder = 8;
    boneLines.frustumCulled = false;
    scene.add(boneLines);

    const jointDotsGeom = new THREE.BufferGeometry();
    jointDotsGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CORE_BONES * 3), 3));
    const jointDotsMat = new THREE.PointsMaterial({ size: 7, sizeAttenuation: false, color: 0xf45831, depthTest: false, transparent: true });
    const jointDots = new THREE.Points(jointDotsGeom, jointDotsMat);
    jointDots.renderOrder = 9;
    jointDots.frustumCulled = false;
    scene.add(jointDots);

    // Scratch math (zero per-frame allocations)
    const tmpT1 = new THREE.Matrix4();
    const tmpR = new THREE.Matrix4();
    const tmpT2 = new THREE.Matrix4();
    const tmpV = new THREE.Vector3();
    const tmpP = new THREE.Vector3();
    const tmpQ = new THREE.Quaternion();
    const tmpE = new THREE.Euler(0, 0, 0, 'XYZ');

    const applyBoneLocalRot = (idx: number, rx: number, ry: number, rz: number, ty = 0) => {
      const parentIdx = CORE_PARENTS[idx];
      const [px, py, pz] = pivots[idx];
      tmpE.set(rx, ry, rz);
      tmpQ.setFromEuler(tmpE);
      tmpR.makeRotationFromQuaternion(tmpQ);
      tmpT1.makeTranslation(px, py, pz);
      tmpT2.makeTranslation(-px, -py, -pz);
      boneMats[idx].copy(tmpT1).multiply(tmpR).multiply(tmpT2);
      if (ty !== 0) boneMats[idx].elements[13] += ty;
      if (parentIdx >= 0) boneMats[idx].premultiply(boneMats[parentIdx]);
    };

    const poseSkeleton = (mode: MotionMode, tSec: number, wFlex: number) => {
      if (pivots.length < CORE_BONES) return;
      const w = tSec * 2.2;
      const b = Math.sin(tSec * 2.0);
      if (mode === 'idle') {
        for (let i = 0; i < CORE_BONES; i++) boneMats[i].identity();
        if (Math.abs(wFlex) > 0.001) {
          applyBoneLocalRot(6, -wFlex * 0.45, 0, -wFlex * 0.35);
          applyBoneLocalRot(9, -wFlex * 0.45, 0, wFlex * 0.35);
        }
      } else if (mode === 'breathe') {
        applyBoneLocalRot(0, 0, 0, 0, 0);
        applyBoneLocalRot(1, b * 0.011, 0, 0);
        applyBoneLocalRot(2, b * 0.018, Math.sin(tSec * 0.85) * 0.016, 0);
        applyBoneLocalRot(3, -b * 0.008, Math.sin(tSec * 0.65) * 0.055, Math.sin(tSec * 1.1) * 0.016);
        applyBoneLocalRot(4, 0, 0, 0.03 + b * 0.025);
        applyBoneLocalRot(5, -0.04, 0, 0.015 + b * 0.018);
        applyBoneLocalRot(6, -wFlex * 0.45 - b * 0.04, 0, -wFlex * 0.35);
        applyBoneLocalRot(7, 0, 0, -0.03 - b * 0.025);
        applyBoneLocalRot(8, -0.04, 0, -0.015 - b * 0.018);
        applyBoneLocalRot(9, -wFlex * 0.45 - b * 0.04, 0, wFlex * 0.35);
        for (let i = 10; i < CORE_BONES; i++) boneMats[i].identity();
      } else if (mode === 'walk') {
        const s = Math.sin(w * 1.6);
        const c = Math.cos(w * 1.6);
        applyBoneLocalRot(0, 0.03, s * 0.07, -c * 0.02, Math.abs(c) * 0.018);
        applyBoneLocalRot(1, 0.02, -s * 0.05, 0);
        applyBoneLocalRot(2, 0.02, -s * 0.07, 0);
        applyBoneLocalRot(3, -0.03, s * 0.04, 0);
        applyBoneLocalRot(4, -s * 0.34, 0, 0.06);
        applyBoneLocalRot(5, -0.16 - Math.max(0, s) * 0.24, 0, 0);
        applyBoneLocalRot(6, -wFlex * 0.45 - s * 0.12, 0, -wFlex * 0.30);
        applyBoneLocalRot(7, s * 0.34, 0, -0.06);
        applyBoneLocalRot(8, -0.16 - Math.max(0, -s) * 0.24, 0, 0);
        applyBoneLocalRot(9, -wFlex * 0.45 + s * 0.12, 0, wFlex * 0.30);
        applyBoneLocalRot(10, s * 0.34, 0, 0);
        applyBoneLocalRot(11, Math.max(0, -s) * 0.48, 0, 0);
        applyBoneLocalRot(12, -Math.max(0, -s) * 0.18, 0, 0);
        applyBoneLocalRot(13, -s * 0.34, 0, 0);
        applyBoneLocalRot(14, Math.max(0, s) * 0.48, 0, 0);
        applyBoneLocalRot(15, -Math.max(0, s) * 0.18, 0, 0);
      } else {
        // wave
        const wv = Math.sin(tSec * 6.2);
        applyBoneLocalRot(0, 0, 0, 0);
        applyBoneLocalRot(1, 0, -0.04, 0);
        applyBoneLocalRot(2, -0.02, -0.05, -0.035);
        applyBoneLocalRot(3, -0.025, 0.07, 0.035 + wv * 0.025);
        applyBoneLocalRot(4, -0.16, 0, 1.44);
        applyBoneLocalRot(5, -0.20, 0, 0.38 + wv * 0.32);
        applyBoneLocalRot(6, -wFlex * 0.25, 0, wv * 0.22);
        applyBoneLocalRot(7, 0, 0, -0.04 - b * 0.025);
        applyBoneLocalRot(8, -0.06, 0, -0.03);
        applyBoneLocalRot(9, -wFlex * 0.45, 0, wFlex * 0.35);
        for (let i = 10; i < CORE_BONES; i++) boneMats[i].identity();
      }
      uploadBoneTex();
    };

    const stepLag = (dtSec: number) => {
      if (!lagReady) {
        resetLag();
        return;
      }
      const dt = Math.min(0.08, Math.max(0.004, dtSec));
      const alpha = 1 - Math.exp(-dt * 11.0);
      for (let i = 0; i < CORE_BONES; i++) {
        const lm = boneMats[i].elements;
        const gm = lagMats[i].elements;
        for (let k = 0; k < 16; k++) gm[k] += (lm[k] - gm[k]) * alpha;
      }
      uploadLagTex();
    };

    const setCameraFocus = (view: CameraFocus) => {
      setFocus(view);
      setSpin(false);
      rtRef.current.spin = false;
      if (view === 'face') {
        orbit.target.set(0, 1.37, 0.06);
        camera.position.set(0.22, 1.40, 3.8);
        camera.zoom = 4.6;
      } else if (view === 'hand') {
        orbit.target.set(0.32, 0.90, 0.03);
        camera.position.set(1.5, 1.05, 3.6);
        camera.zoom = 3.8;
      } else if (view === 'back') {
        orbit.target.set(0, 0.78, 0);
        camera.position.set(0, 0.98, -4.2);
        camera.zoom = 1.05;
      } else if (view === 'side') {
        orbit.target.set(0, 0.80, 0);
        camera.position.set(-4.2, 0.98, 0);
        camera.zoom = 1.05;
      } else {
        orbit.target.set(0, 0.78, 0);
        camera.position.set(0.45, 0.98, 4.2);
        camera.zoom = 1.05;
      }
      orbit.update();
      camera.updateProjectionMatrix();
    };
    frameFnRef.current = setCameraFocus;

    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (width <= 0 || height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      const frustumH = Math.max(1.92, (1.28 * height) / width);
      camera.top = frustumH / 2;
      camera.bottom = -frustumH / 2;
      camera.right = (frustumH * width) / height / 2;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', resize);
    resize();

    let animTime = 0;
    let blinkClock = 0;
    let lastMs = 0;
    let lastMode: MotionMode = 'breathe';

    const tick = (ms: number) => {
      if (disposed) return;
      const dt = lastMs ? Math.min(0.1, (ms - lastMs) / 1000) : 0;
      lastMs = ms;
      const rt = rtRef.current;

      if (rt.motion !== lastMode) {
        lastMode = rt.motion;
        if (rt.motion === 'idle') resetLag();
      }
      if (rt.playing) {
        if (rt.motion !== 'idle') animTime += dt;
        blinkClock += dt;
      }

      // Natural soft auto-blink every ~4.2s blended cleanly with manual blink slider
      const blinkCycle = blinkClock % 4.2;
      const autoBlink = blinkCycle > 4.02 ? Math.sin(((blinkCycle - 4.02) / 0.18) * Math.PI) : 0;

      sharedUniforms.uBlink.value = Math.max(rt.blink, autoBlink);
      sharedUniforms.uGaze.value = rt.gaze;
      sharedUniforms.uSmile.value = rt.smile;
      sharedUniforms.uTalk.value = rt.talk;

      poseSkeleton(rt.motion, animTime, rt.wristFlex);
      if (rt.paintFlow > 0.001) stepLag(dt);
      else resetLag();

      const showMulti = rt.captureMode === 'multi';
      const showBlender = rt.captureMode === 'blender';
      if (multiPoints) multiPoints.visible = showMulti;
      if (singlePoints) singlePoints.visible = rt.captureMode === 'single';
      if (blenderRoot) blenderRoot.visible = showBlender;

      sharedUniforms.uPaintFlow.value = rt.paintFlow;
      sharedUniforms.uDropSize.value = rt.dropSize;
      sharedUniforms.uScale.value = (canvas.height * camera.zoom) / Math.max(0.001, camera.top - camera.bottom);

      boneLines.visible = rt.showBones;
      jointDots.visible = rt.showBones;
      if (rt.showBones && pivots.length >= CORE_BONES) {
        const la = boneLinesGeom.getAttribute('position') as THREE.BufferAttribute;
        const da = jointDotsGeom.getAttribute('position') as THREE.BufferAttribute;
        let seg = 0;
        for (let i = 0; i < CORE_BONES; i++) {
          tmpV.set(pivots[i][0], pivots[i][1], pivots[i][2]).applyMatrix4(boneMats[i]);
          da.setXYZ(i, tmpV.x, tmpV.y, tmpV.z);
          const pIdx = CORE_PARENTS[i];
          if (pIdx >= 0) {
            tmpP.set(pivots[pIdx][0], pivots[pIdx][1], pivots[pIdx][2]).applyMatrix4(boneMats[pIdx]);
            la.setXYZ(seg++, tmpP.x, tmpP.y, tmpP.z);
            la.setXYZ(seg++, tmpV.x, tmpV.y, tmpV.z);
          }
        }
        boneLinesGeom.setDrawRange(0, seg);
        jointDotsGeom.setDrawRange(0, CORE_BONES);
        la.needsUpdate = true;
        da.needsUpdate = true;
      }

      if (rt.talk > 0.02 && pivots.length >= CORE_BONES) {
        mouthCavityMesh.visible = true;
        mouthCavityMesh.matrix.copy(boneMats[3]).multiply(mouthBaseOffset);
      } else {
        mouthCavityMesh.visible = false;
      }

      if (rt.spin) {
        camera.position.sub(orbit.target).applyAxisAngle(camera.up, dt * 0.72).add(orbit.target);
      }
      orbit.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    (async () => {
      try {
        setLoading(true);
        setErrorMsg(null);
        const metaRes = await fetch('/assets/experiments/video-boy-meta.json');
        if (!metaRes.ok) throw new Error('Falha ao carregar metadados da captura de vídeo.');
        const loadedMeta = (await metaRes.json()) as VideoBoyMeta;
        const [multiBuf, singleBuf] = await Promise.all([
          fetch(loadedMeta.multiUrl).then((r) => r.arrayBuffer()),
          fetch(loadedMeta.singleUrl).then((r) => r.arrayBuffer()),
        ]);
        if (disposed) return;

        setMeta(loadedMeta);
        pivots = loadedMeta.joints;
        sharedUniforms.uEyeX.value = loadedMeta.faceLandmarks.eyeX;
        sharedUniforms.uEyeY.value = loadedMeta.faceLandmarks.eyeY;
        sharedUniforms.uMouthY.value = loadedMeta.faceLandmarks.mouthY;
        mouthBaseOffset.makeTranslation(0, loadedMeta.faceLandmarks.mouthY - 0.002, Math.max(0.068, loadedMeta.faceLandmarks.mouthZ - 0.012));
        sharedUniforms.uSkin.value.set(
          loadedMeta.skinColor[0] / 255,
          loadedMeta.skinColor[1] / 255,
          loadedMeta.skinColor[2] / 255
        );

        const posScale = loadedMeta.posScale || 10000;
        const multiCloud = parsePackedCloud16(multiBuf, posScale);
        const singleCloud = parsePackedCloud16(singleBuf, posScale);
        setTotalDrops(multiCloud.count);

        const buildMesh = (cloud: ParsedCloud, mat: THREE.ShaderMaterial) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.BufferAttribute(cloud.positions, 3));
          g.setAttribute('aColor', new THREE.BufferAttribute(cloud.colors, 3));
          g.setAttribute('aNormal', new THREE.BufferAttribute(cloud.normals, 3));
          g.setAttribute('aBones', new THREE.BufferAttribute(cloud.bones, 2));
          g.setAttribute('aTag', new THREE.BufferAttribute(cloud.tags, 1));
          g.setAttribute('aSize', new THREE.BufferAttribute(cloud.sizeMul, 1));
          const pts = new THREE.Points(g, mat);
          pts.frustumCulled = false;
          return pts;
        };

        multiPoints = buildMesh(multiCloud, multiMat);
        singlePoints = buildMesh(singleCloud, singleMat);
        singlePoints.visible = false;

        scene.add(multiPoints, singlePoints);
        poseSkeleton(rtRef.current.motion, 0, rtRef.current.wristFlex);
        resetLag();
        setLoading(false);
        rafId = requestAnimationFrame(tick);

        // Load real Blender 4.2 watertight textured .GLB in background (non-blocking!)
        const gltfLoader = new GLTFLoader();
        gltfLoader.load(
          '/assets/experiments/video-boy-blender.glb',
          (gltf) => {
            if (disposed) return;
            const root = gltf.scene;
            root.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                const m = obj as THREE.Mesh;
                const mat = m.material as THREE.MeshStandardMaterial;
                if (mat && mat.isMeshStandardMaterial) {
                  mat.roughness = 0.80;
                  mat.metalness = 0.0;
                  mat.side = THREE.DoubleSide;
                }
              }
            });
            root.visible = rtRef.current.captureMode === 'blender';
            blenderRoot = root;
            scene.add(root);
          },
          undefined,
          () => {
            // Silently ignore if optional Blender export is absent
          }
        );
      } catch (err) {
        if (!disposed) {
          setErrorMsg(err instanceof Error ? err.message : 'Erro ao carregar captura de vídeo 360°.');
          setLoading(false);
        }
      }
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      orbit.dispose();
      multiPoints?.geometry.dispose();
      singlePoints?.geometry.dispose();
      blenderRoot?.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          const mat = m.material;
          if (Array.isArray(mat)) mat.forEach((mt) => mt.dispose());
          else mat.dispose();
        }
      });
      multiMat.dispose();
      singleMat.dispose();
      boneTex.dispose();
      lagTex.dispose();
      floorGeom.dispose();
      floorMat.dispose();
      mouthCavityGeom.dispose();
      mouthCavityMat.dispose();
      boneLinesGeom.dispose();
      boneLinesMat.dispose();
      jointDotsGeom.dispose();
      jointDotsMat.dispose();
      renderer.dispose();
      if (canvas.parentNode === host) host.removeChild(canvas);
    };
  }, []);

  const handleReset = () => {
    setCaptureMode('multi');
    setMotion('breathe');
    setPlaying(true);
    setSpin(false);
    setShowBones(false);
    setPaintFlow(0.45);
    setDropSize(1.0);
    setSmile(0);
    setBlink(0);
    setTalk(0);
    setGaze(0);
    setWristFlex(0);
    resetLagRef.current?.();
    frameFnRef.current?.('full');
  };

  const renderSlider = (label: string, value: number, min: number, max: number, onChange: (v: number) => void, suffix = '%') => (
    <label key={label} className="block space-y-1">
      <div className="flex items-center justify-between text-[13px] text-[#242420]">
        <span>{label}</span>
        <output className="font-mono text-[12px] text-[#726e67] tabular-nums">
          {value}
          {suffix}
        </output>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 accent-[#f45831] cursor-pointer"
      />
    </label>
  );

  return (
    <div id="video-capture-stage" className="relative flex-1 min-h-0 w-full flex flex-col md:flex-row overflow-hidden bg-[#22222c]">
      {/* 3D VIEWPORT */}
      <section className="relative flex-1 min-w-0 min-h-[52dvh] md:min-h-0 overflow-hidden bg-[#22222c]">
        <div ref={mountRef} className="absolute inset-0" />

        {/* Quiet Editorial Label */}
        <div className="pointer-events-none absolute top-5 left-6 z-10">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white/65">
            <span className="inline-block w-[7px] h-[7px] rounded-full bg-[#f45831]" />
            <span>
              {captureMode === 'multi'
                ? `Vídeo 360° · ${totalDrops > 0 ? `${Math.round(totalDrops / 1000)}k` : '…'} gotas`
                : captureMode === 'blender'
                  ? 'Malha Blender 4.2 · 70k tris (.GLB)'
                  : 'Comparação · Só imagem 0°'}
            </span>
          </div>
          <h1 className="text-[36px] lg:text-[48px] font-medium leading-[1.05] tracking-[-0.05em] text-white/95 mt-1">
            Explorador
          </h1>
        </div>

        {/* Camera Tool Rail */}
        <div className="absolute top-5 right-5 z-10 flex flex-col gap-1 bg-white/95 text-[#242420] rounded-2xl p-1.5 shadow-[0_5px_20px_rgba(0,0,0,0.22)] border border-black/10">
          <button
            type="button"
            title="Corpo inteiro"
            onClick={() => frameFnRef.current?.('full')}
            className={`p-2.5 rounded-xl cursor-pointer ${focus === 'full' ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5'}`}
          >
            <Maximize2 className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            title="Rosto"
            onClick={() => frameFnRef.current?.('face')}
            className={`p-2.5 rounded-xl cursor-pointer ${focus === 'face' ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5'}`}
          >
            <User className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            title="Mangas e mãos"
            onClick={() => frameFnRef.current?.('hand')}
            className={`p-2.5 rounded-xl cursor-pointer ${focus === 'hand' ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5'}`}
          >
            <Hand className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            title="Comparar Vídeo 360° vs Só Imagem"
            onClick={() => setCaptureMode((m) => (m === 'multi' ? 'single' : 'multi'))}
            className={`p-2.5 rounded-xl cursor-pointer ${captureMode === 'single' ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5'}`}
          >
            <Layers className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            title="Girar 360°"
            onClick={() => setSpin((v) => !v)}
            className={`p-2.5 rounded-xl cursor-pointer ${spin ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5'}`}
          >
            <RefreshCw className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            title="Mostrar esqueleto (16 ossos)"
            onClick={() => setShowBones((v) => !v)}
            className={`p-2.5 rounded-xl cursor-pointer ${showBones ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5'}`}
          >
            <GitBranch className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Floating Quick Compare Bar */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 bg-white/95 text-[#242420] rounded-2xl p-1.5 shadow-[0_5px_20px_rgba(0,0,0,0.22)] border border-black/10 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCaptureMode('multi')}
            className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold cursor-pointer transition-colors ${
              captureMode === 'multi' ? 'bg-[#242420] text-white' : 'text-[#242420] hover:bg-black/5'
            }`}
          >
            Vídeo 360°
          </button>
          <button
            type="button"
            onClick={() => setCaptureMode('blender')}
            className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              captureMode === 'blender' ? 'bg-[#e87d0d] text-white' : 'text-[#242420] hover:bg-black/5'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            Blender (.GLB)
          </button>
          <button
            type="button"
            onClick={() => setCaptureMode('single')}
            className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold cursor-pointer transition-colors ${
              captureMode === 'single' ? 'bg-[#f45831] text-white' : 'text-[#242420] hover:bg-black/5'
            }`}
          >
            Só Imagem (0°)
          </button>
          <div className="w-px h-5 bg-[#e6e4de] mx-1" />
          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            title={playing ? 'Pausar' : 'Reproduzir'}
            className="w-8 h-8 rounded-full bg-[#f4f3ee] hover:bg-[#e6e4de] inline-flex items-center justify-center cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
        </div>

        {loading && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#22222c]/70 pointer-events-none">
            <div className="rounded-2xl bg-white text-[#242420] px-5 py-3 text-[13px] font-medium shadow-xl">
              Carregando volume HD ({'>'}760k gotas)…
            </div>
          </div>
        )}
        {errorMsg && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
            <div className="max-w-md rounded-2xl bg-white text-[#242420] p-5 space-y-2 shadow-2xl">
              <div className="font-semibold text-[15px] text-[#bf401e]">Erro na captura</div>
              <p className="text-[13px] text-[#726e67]">{errorMsg}</p>
            </div>
          </div>
        )}
      </section>

      {/* INSPECTOR PANEL */}
      <aside className="w-full md:w-[320px] lg:w-[340px] max-h-[46dvh] md:max-h-none shrink-0 overflow-y-auto bg-white text-[#242420] border-t md:border-t-0 md:border-l border-[#e6e4de] px-5 py-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#e6e4de]">
          <h2 className="text-[20px] font-semibold tracking-[-0.03em]">
            {studioTab === 'animacao' ? 'Animação' : studioTab === 'engine' ? 'Criação' : 'Captura HD 360°'}
          </h2>
          <button
            type="button"
            title="Restaurar visualização"
            onClick={handleReset}
            className="p-2 rounded-lg text-[#726e67] hover:bg-[#f4f3ee] hover:text-[#242420] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-[#e6e4de]">
          <div className="py-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold tracking-[-0.02em]">Comparar captura</h3>
              <span className="font-mono text-[11px] text-[#726e67]">
                {captureMode === 'multi'
                  ? `${totalDrops > 0 ? Math.round(totalDrops / 1000) : 0}k gotas`
                  : captureMode === 'blender'
                    ? '70k tris · 3.3 MB'
                    : `${((meta?.singleImagePoints ?? 0) / 1000).toFixed(0)}k gotas`}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button type="button" onClick={() => setCaptureMode('multi')} className={choiceClass(captureMode === 'multi')}>
                Gotas HD
              </button>
              <button type="button" onClick={() => setCaptureMode('blender')} className={choiceClass(captureMode === 'blender')}>
                Blender
              </button>
              <button type="button" onClick={() => setCaptureMode('single')} className={choiceClass(captureMode === 'single')}>
                Imagem 0°
              </button>
            </div>
            <a
              href="/assets/experiments/video-boy-blender.glb"
              download="explorador-blender.glb"
              className="w-full py-2 px-3 rounded-[10px] border border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f4f3ee] text-[12px] font-medium text-[#242420] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#e87d0d]" />
              Baixar malha Blender (.GLB)
            </a>
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  ['full', 'Corpo'],
                  ['face', 'Rosto'],
                  ['hand', 'Mãos'],
                  ['side', 'Lado'],
                  ['back', 'Costas'],
                ] as const
              ).map(([id, label]) => (
                <button key={id} type="button" onClick={() => frameFnRef.current?.(id)} className={choiceClass(focus === id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="py-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold tracking-[-0.02em]">Rosto (tinta original)</h3>
              <span className="font-mono text-[11px] text-[#726e67]">HD real</span>
            </div>
            {renderSlider('Sorriso', Math.round(smile * 100), 0, 100, (v) => setSmile(v / 100))}
            {renderSlider('Fechar olhos', Math.round(blink * 100), 0, 100, (v) => setBlink(v / 100))}
            {renderSlider('Abrir boca', Math.round(talk * 100), 0, 100, (v) => setTalk(v / 100))}
            {renderSlider('Olhar', Math.round(gaze * 100), -100, 100, (v) => setGaze(v / 100))}
          </div>

          <div className="py-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold tracking-[-0.02em]">Punhos e Mãos</h3>
              <span className="font-mono text-[11px] text-[#726e67]">Volume intacto</span>
            </div>
            {renderSlider('Flexão dos punhos', Math.round(wristFlex * 100), -100, 100, (v) => setWristFlex(v / 100))}
          </div>

          <div className="py-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold tracking-[-0.02em]">Movimento &amp; Tinta viva</h3>
              <span className="font-mono text-[11px] text-[#726e67]">16 ossos</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['idle', 'Repouso'],
                  ['breathe', 'Respirar'],
                  ['walk', 'Andar'],
                  ['wave', 'Acenar'],
                ] as const
              ).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setMotion(id)} className={choiceClass(motion === id)}>
                  {label}
                </button>
              ))}
            </div>
            {renderSlider('Tinta viva', Math.round(paintFlow * 100), 0, 100, (v) => setPaintFlow(v / 100))}
            {renderSlider('Tamanho da gota', Math.round(dropSize * 100), 60, 180, (v) => setDropSize(v / 100))}
            <button type="button" onClick={() => setShowBones((v) => !v)} className={`${choiceClass(showBones)} w-full`}>
              {showBones ? 'Ocultar esqueleto (16 ossos)' : 'Mostrar esqueleto (16 ossos)'}
            </button>
          </div>

          <div className="py-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <Video className="w-4 h-4 text-[#f45831]" />
              <h3 className="text-[14px] font-semibold tracking-[-0.02em]">Vídeo original</h3>
            </div>
            <video
              src={meta?.sourceVideo ?? '/assets/aistudio/test_video_to_3d__6ee62e8d.mp4'}
              loop
              muted
              playsInline
              controls
              className="w-full rounded-xl bg-[#18181f] border border-[#e6e4de] max-h-[220px] object-contain"
            />
          </div>
        </div>
      </aside>
    </div>
  );
};
