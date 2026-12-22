import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createSafeWebGLRenderer } from '../engine/safeWebgl';
import {
  FaceLandmarker,
  FilesetResolver,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import { withQuietMediaPipeInit } from '../engine/mediapipeLog';
import {
  IRIS_PRESETS,
  buildFinalizedAnimeHead,
  type BodyActionMode,
  type FinalizedHeadHandle,
  type FinalizedVisualStyle,
  type IrisPresetId,
} from '../engine/scan3d/lunaFinalizedHeadEngine';
import { sampleCleanPaletteFromCanvas } from '../engine/scan3d/paletteSampler';
import {
  Eye,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Upload,
} from 'lucide-react';

const LOCAL_WASM_ROOT = '/mediapipe-wasm';
const MP_WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

const LUNA_ORIG_VIDEO = '/assets/aistudio/teste_video_com_dog_57979e2a.mp4';
const LUNA_DOG_VIDEO = '/assets/aistudio/Luna-video-DoG-puro_530a853c.mp4';

type SourceId = 'luna-orig' | 'luna-dog' | 'custom-video' | 'custom-image';
type DogCropMode = 'dog' | 'orig' | 'full';
type Mesh3DMode = 'finalized' | 'texture' | 'wire' | 'points';
type HeadCamPreset = 'front' | 'threeQuarter' | 'side' | 'back' | 'face' | 'hands' | 'feet';

const HEAD_CAM_LABELS: Record<HeadCamPreset, string> = {
  front: 'Corpo',
  threeQuarter: '¾',
  side: 'Perfil',
  back: 'Costas',
  face: 'Rosto',
  hands: 'Mãos',
  feet: 'Pés',
};

function computeCamPresetPose(
  preset: HeadCamPreset,
  metrics?: FinalizedHeadHandle['metrics']
): { pos: [number, number, number]; target: [number, number, number] } {
  const cx = metrics?.centerX ?? 0;
  const top = metrics?.crownTopY ?? 0.66;
  const chin = metrics?.chinY ?? -0.58;
  const U = metrics?.headH ?? 1.24;
  const nz = metrics?.neckZ ?? 0.06;
  const floor = metrics?.floorY ?? (chin - 5.18 * U);
  const bodyMidY = (top + floor) * 0.5 - 0.06 * U;
  const fullDist = (top - floor) * 2.12;

  switch (preset) {
    case 'front':
      return { pos: [cx, bodyMidY + 0.06 * U, nz + fullDist], target: [cx, bodyMidY, nz] };
    case 'threeQuarter':
      return {
        pos: [cx + fullDist * 0.62, bodyMidY + 0.22 * U, nz + fullDist * 0.78],
        target: [cx, bodyMidY, nz],
      };
    case 'side':
      return { pos: [cx + fullDist * 0.98, bodyMidY + 0.06 * U, nz], target: [cx, bodyMidY, nz] };
    case 'back':
      return { pos: [cx, bodyMidY + 0.06 * U, nz - fullDist], target: [cx, bodyMidY, nz] };
    case 'face':
      return {
        pos: [cx + 0.16 * U, chin + 0.44 * U, nz + 3.05 * U],
        target: [cx, chin + 0.38 * U, nz + 0.04 * U],
      };
    case 'hands':
      return {
        pos: [cx + 1.82 * U, chin - 2.04 * U, nz + 1.15 * U],
        target: [cx + 0.98 * U, chin - 2.24 * U, nz + 0.12 * U],
      };
    case 'feet':
      return {
        pos: [cx + 1.24 * U, floor + 0.64 * U, nz + 2.10 * U],
        target: [cx, floor + 0.22 * U, nz + 0.14 * U],
      };
  }
}

const _camVecA = new THREE.Vector3();
const _camVecB = new THREE.Vector3();
const _camSphA = new THREE.Spherical();
const _camSphB = new THREE.Spherical();

interface AnglePreset {
  label: string;
  deg: string;
  time: number;
}

const LUNA_ANGLE_PRESETS: readonly AnglePreset[] = [
  { label: 'Frente', deg: '0°', time: 0.05 },
  { label: '¾ Esq.', deg: '45°', time: 2.0 },
  { label: 'Perfil E', deg: '90°', time: 3.0 },
  { label: 'Costas', deg: '180°', time: 5.0 },
  { label: 'Perfil D', deg: '270°', time: 7.0 },
];

const OVAL_IDS = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379,
  378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
  162, 21, 54, 103, 67, 109,
];
const RIGHT_EYE_IDS = [
  33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246,
];
const LEFT_EYE_IDS = [
  362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384,
  398,
];
const RIGHT_BROW_IDS = [70, 63, 105, 66, 107];
const LEFT_BROW_IDS = [336, 296, 334, 293, 300];
const LIPS_IDS = [
  61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0,
  37, 39, 40, 185,
];

interface CaptureStats {
  detected: boolean;
  count: number;
  inferenceMs: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  rightIris: [number, number] | null;
  leftIris: [number, number] | null;
  noseTip: [number, number] | null;
  mouthCenter: [number, number] | null;
  chin: [number, number] | null;
  aspect: number;
}

const EMPTY_STATS: CaptureStats = {
  detected: false,
  count: 0,
  inferenceMs: 0,
  yawDeg: 0,
  pitchDeg: 0,
  rollDeg: 0,
  rightIris: null,
  leftIris: null,
  noseTip: null,
  mouthCenter: null,
  chin: null,
  aspect: 9 / 16,
};

function buildTesselationTriangles(includeIrisFan: boolean): number[] {
  const conns = FaceLandmarker.FACE_LANDMARKS_TESSELATION;
  const maxIdx = 468;
  const adj: Set<number>[] = Array.from({ length: maxIdx }, () => new Set<number>());
  for (const c of conns) {
    if (c.start < maxIdx && c.end < maxIdx && c.start !== c.end) {
      adj[c.start].add(c.end);
      adj[c.end].add(c.start);
    }
  }
  const tris: number[] = [];
  for (let a = 0; a < maxIdx; a++) {
    for (const b of adj[a]) {
      if (b <= a) continue;
      for (const c of adj[b]) {
        if (c <= b) continue;
        if (adj[a].has(c)) {
          tris.push(a, b, c);
        }
      }
    }
  }
  if (includeIrisFan) {
    // Bridge eye openings cleanly using the real captured MediaPipe iris center points (468 / 473)
    for (let i = 0; i < RIGHT_EYE_IDS.length; i++) {
      const a = RIGHT_EYE_IDS[i];
      const b = RIGHT_EYE_IDS[(i + 1) % RIGHT_EYE_IDS.length];
      tris.push(a, b, 468);
    }
    for (let i = 0; i < LEFT_EYE_IDS.length; i++) {
      const a = LEFT_EYE_IDS[i];
      const b = LEFT_EYE_IDS[(i + 1) % LEFT_EYE_IDS.length];
      tris.push(a, b, 473);
    }
  }
  return tris;
}

function createRoundPointMaterial(colorHex: number, sizePx: number, depthTest = true): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uSize: { value: sizePx },
    },
    vertexShader: `
      uniform float uSize;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (2.6 / max(0.5, -mv.z));
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float alpha = smoothstep(0.5, 0.34, d);
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

function buildEdgeIndices(): Uint16Array {
  const conns = FaceLandmarker.FACE_LANDMARKS_TESSELATION;
  const out = new Uint16Array(conns.length * 2);
  let k = 0;
  for (const c of conns) {
    out[k++] = c.start;
    out[k++] = c.end;
  }
  return out;
}

function computeEulerFromMatrix(data: number[] | Float32Array): [number, number, number] {
  // Column-major 4x4 matrix from MediaPipe facialTransformationMatrixes
  const m00 = data[0];
  const m10 = data[1];
  const m20 = data[2];
  const m21 = data[6];
  const m22 = data[10];
  const sy = Math.hypot(m00, m10);
  const rad2deg = 180 / Math.PI;
  if (sy > 1e-5) {
    const pitch = Math.atan2(m21, m22) * rad2deg;
    const yaw = Math.atan2(-m20, sy) * rad2deg;
    const roll = Math.atan2(m10, m00) * rad2deg;
    return [yaw, pitch, roll];
  }
  return [Math.atan2(-m20, sy) * rad2deg, Math.atan2(-data[9], data[5]) * rad2deg, 0];
}

function computeCropRect(
  srcW: number,
  srcH: number,
  isDogSplit: boolean,
  cropMode: DogCropMode
): { sx: number; sy: number; sw: number; sh: number } {
  if (!isDogSplit || cropMode === 'full') {
    return { sx: 0, sy: 0, sw: srcW, sh: srcH };
  }
  const half = Math.floor(srcW * 0.5);
  const padTop = Math.round(srcH * 0.054);
  const sh = srcH - padTop;
  if (cropMode === 'dog') {
    return { sx: half, sy: padTop, sw: srcW - half, sh };
  }
  return { sx: 0, sy: padTop, sw: half, sh };
}

export const FaceLabStage: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const cropCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mount3DRef = useRef<HTMLDivElement | null>(null);
  const customUrlRef = useRef<string | null>(null);

  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const lastLmRef = useRef<NormalizedLandmark[] | null>(null);
  const lastCropRef = useRef<{ sx: number; sy: number; sw: number; sh: number; fw: number; fh: number }>({
    sx: 0,
    sy: 0,
    sw: 1,
    sh: 1,
    fw: 1,
    fh: 1,
  });

  // Three.js scene refs
  const threeRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    faceMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    wireLines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
    axisLines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
    cloudPoints: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
    irisPoints: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
    positions: Float32Array;
    uvs: Float32Array;
    irisPositions: Float32Array;
    videoTex: THREE.VideoTexture | null;
    imgTex: THREE.Texture | null;
    finalizedGroup: THREE.Group;
    finalizedHandle: FinalizedHeadHandle | null;
    tesselationTris: number[];
    gazeTarget: [number, number];
    gazeSmooth: [number, number];
    camGoalPos: THREE.Vector3 | null;
    camGoalTarget: THREE.Vector3 | null;
  } | null>(null);

  const [sourceId, setSourceId] = useState<SourceId>('luna-orig');
  const [customUrl, setCustomUrl] = useState<string | null>(null);
  const [dogCropMode, setDogCropMode] = useState<DogCropMode>('dog');
  const [mesh3DMode, setMesh3DMode] = useState<Mesh3DMode>('finalized');
  const [finalizedStyle, setFinalizedStyle] = useState<FinalizedVisualStyle>('cel');
  const [irisPreset, setIrisPreset] = useState<IrisPresetId>('luna-slate');
  const [headCamPreset, setHeadCamPreset] = useState<HeadCamPreset>('front');
  const [bodyAction, setBodyAction] = useState<BodyActionMode>('idle');
  const [cursorGaze, setCursorGaze] = useState<boolean>(true);
  const [autoBlink, setAutoBlink] = useState<boolean>(true);
  const [talking, setTalking] = useState<boolean>(false);
  const [mouthOpen, setMouthOpen] = useState<number>(0);
  const [smileAmt, setSmileAmt] = useState<number>(0.18);
  const [headStats, setHeadStats] = useState<{ verts: number; tris: number } | null>(null);
  const [minConf, setMinConf] = useState<number>(0.5);
  const hasFramedBodyOnceRef = useRef<boolean>(false);

  const [showTesselation, setShowTesselation] = useState<boolean>(true);
  const [showDots, setShowDots] = useState<boolean>(true);
  const [showContours, setShowContours] = useState<boolean>(true);
  const [showIris, setShowIris] = useState<boolean>(true);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(10);

  const [modelReady, setModelReady] = useState<boolean>(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const [stats, setStats] = useState<CaptureStats>(EMPTY_STATS);

  const activeMediaUrl = useMemo(() => {
    if (sourceId === 'luna-orig') return LUNA_ORIG_VIDEO;
    if (sourceId === 'luna-dog') return LUNA_DOG_VIDEO;
    return customUrl ?? LUNA_ORIG_VIDEO;
  }, [customUrl, sourceId]);

  const isImageMode = sourceId === 'custom-image';
  const isDogSplit = sourceId === 'luna-dog';

  // Keep latest render flags in ref so animation loop stays allocation-free
  const flagsRef = useRef({
    showTesselation,
    showDots,
    showContours,
    showIris,
    dogCropMode,
    mesh3DMode,
    finalizedStyle,
    irisPreset,
    bodyAction,
    cursorGaze,
    autoBlink,
    talking,
    mouthOpen,
    smileAmt,
    isDogSplit,
    isImageMode,
  });
  useEffect(() => {
    flagsRef.current = {
      showTesselation,
      showDots,
      showContours,
      showIris,
      dogCropMode,
      mesh3DMode,
      finalizedStyle,
      irisPreset,
      bodyAction,
      cursorGaze,
      autoBlink,
      talking,
      mouthOpen,
      smileAmt,
      isDogSplit,
      isImageMode,
    };
  }, [
    showTesselation,
    showDots,
    showContours,
    showIris,
    dogCropMode,
    mesh3DMode,
    finalizedStyle,
    irisPreset,
    bodyAction,
    cursorGaze,
    autoBlink,
    talking,
    mouthOpen,
    smileAmt,
    isDogSplit,
    isImageMode,
  ]);

  // 1. Initialize MediaPipe FaceLandmarker once
  useEffect(() => {
    let cancelled = false;
    setModelReady(false);
    setModelError(null);

    (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(LOCAL_WASM_ROOT).catch(() =>
          FilesetResolver.forVisionTasks(MP_WASM_CDN)
        );
        if (cancelled) return;
        const fl = await withQuietMediaPipeInit(() =>
          FaceLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: FACE_MODEL_URL,
              delegate: 'CPU',
            },
            outputFaceBlendshapes: false,
            outputFacialTransformationMatrixes: true,
            runningMode: 'IMAGE',
            numFaces: 1,
            minFaceDetectionConfidence: minConf,
            minFacePresenceConfidence: minConf,
            minTrackingConfidence: minConf,
          })
        );
        if (cancelled) {
          fl.close();
          return;
        }
        landmarkerRef.current = fl;
        setModelReady(true);
      } catch (err) {
        if (!cancelled) {
          setModelError(
            err instanceof Error
              ? `Falha ao carregar FaceLandmarker: ${err.message}`
              : 'Falha ao carregar FaceLandmarker.'
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
    // Only init once; confidence changes go via setOptions below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update confidence thresholds live without reloading WASM/model
  useEffect(() => {
    const fl = landmarkerRef.current;
    if (!fl) return;
    void fl.setOptions({
      minFaceDetectionConfidence: minConf,
      minFacePresenceConfidence: minConf,
      minTrackingConfidence: minConf,
    });
  }, [minConf]);

  // 2. Mount Three.js 3D captured face viewport (displays raw 478 MediaPipe landmarks!)
  useEffect(() => {
    const container = mount3DRef.current;
    if (!container) return;

    const renderer = createSafeWebGLRenderer({ antialias: true, alpha: false });
    if (!renderer) {
      setModelError('Não foi possível inicializar o contexto WebGL neste navegador.');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x1f202a, 1);
    renderer.setSize(container.clientWidth || 500, container.clientHeight || 700);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      32,
      (container.clientWidth || 500) / (container.clientHeight || 700),
      0.05,
      65
    );
    camera.position.set(0, -3.5, 16.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, -3.5, 0);
    controls.minDistance = 0.6;
    controls.maxDistance = 32;

    // Reference subtle floor/axis hairlines (zero primitives!)
    const axisGeo = new THREE.BufferGeometry();
    axisGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array([
          -0.8, 0, -0.35, 0.8, 0, -0.35,
          0, -0.8, -0.35, 0, 0.8, -0.35,
        ]),
        3
      )
    );
    const axisMat = new THREE.LineBasicMaterial({ color: 0x35374a, transparent: true, opacity: 0.5 });
    const axisLines = new THREE.LineSegments(axisGeo, axisMat);
    axisLines.visible = false;
    scene.add(axisLines);

    const positions = new Float32Array(478 * 3);
    const uvs = new Float32Array(478 * 2);
    const irisPositions = new Float32Array(2 * 3);

    const triGeo = new THREE.BufferGeometry();
    const triIndices = buildTesselationTriangles(true);
    triGeo.setIndex(triIndices);
    const posAttr = new THREE.BufferAttribute(positions, 3);
    const uvAttr = new THREE.BufferAttribute(uvs, 2);
    triGeo.setAttribute('position', posAttr);
    triGeo.setAttribute('uv', uvAttr);

    const faceMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: false,
    });
    const faceMesh = new THREE.Mesh(triGeo, faceMat);
    faceMesh.frustumCulled = false;
    scene.add(faceMesh);

    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setIndex(new THREE.BufferAttribute(buildEdgeIndices(), 1));
    wireGeo.setAttribute('position', posAttr);
    const wireMat = new THREE.LineBasicMaterial({
      color: 0x00e676,
      transparent: true,
      opacity: 0.82,
    });
    const wireLines = new THREE.LineSegments(wireGeo, wireMat);
    wireLines.frustumCulled = false;
    scene.add(wireLines);

    const cloudGeo = new THREE.BufferGeometry();
    cloudGeo.setAttribute('position', posAttr);
    const cloudMat = createRoundPointMaterial(0x00ffaa, 5.5, true);
    const cloudPoints = new THREE.Points(cloudGeo, cloudMat);
    cloudPoints.frustumCulled = false;
    scene.add(cloudPoints);

    const irisGeo = new THREE.BufferGeometry();
    irisGeo.setAttribute('position', new THREE.BufferAttribute(irisPositions, 3));
    const irisMat = createRoundPointMaterial(0xff2957, 10.5, false);
    const irisPoints = new THREE.Points(irisGeo, irisMat);
    irisPoints.renderOrder = 10;
    irisPoints.frustumCulled = false;
    scene.add(irisPoints);

    const finalizedGroup = new THREE.Group();
    scene.add(finalizedGroup);

    controls.addEventListener('start', () => {
      if (threeRef.current) {
        threeRef.current.camGoalPos = null;
        threeRef.current.camGoalTarget = null;
      }
    });

    const onPointerMove3D = (e: PointerEvent) => {
      const t = threeRef.current;
      if (!t) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      t.gazeTarget[0] = Math.max(-1, Math.min(1, nx * 1.15));
      t.gazeTarget[1] = Math.max(-1, Math.min(1, ny * 0.9));
    };
    renderer.domElement.addEventListener('pointermove', onPointerMove3D);

    const initCam = computeCamPresetPose('front');
    camera.position.set(...initCam.pos);
    controls.target.set(...initCam.target);
    controls.update();

    threeRef.current = {
      renderer,
      scene,
      camera,
      controls,
      faceMesh,
      wireLines,
      axisLines,
      cloudPoints,
      irisPoints,
      positions,
      uvs,
      irisPositions,
      videoTex: null,
      imgTex: null,
      finalizedGroup,
      finalizedHandle: null,
      tesselationTris: triIndices,
      gazeTarget: [0, 0],
      gazeSmooth: [0, 0],
      camGoalPos: null,
      camGoalTarget: null,
    };

    let rafId = 0;
    let prevNow = performance.now();
    const startNow = prevNow;
    const renderLoop = (now: number) => {
      const t = threeRef.current;
      if (!t) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) * 0.001));
      prevNow = now;

      // Smooth damped spherical camera preset transitions (orbits cleanly around Luna, never cuts through torso)
      if (t.camGoalPos && t.camGoalTarget) {
        const k = 1 - Math.exp(-11.0 * dt);
        _camVecA.copy(camera.position).sub(controls.target);
        _camVecB.copy(t.camGoalPos).sub(t.camGoalTarget);
        if (_camVecA.lengthSq() > 1e-6 && _camVecB.lengthSq() > 1e-6) {
          _camSphA.setFromVector3(_camVecA);
          _camSphB.setFromVector3(_camVecB);
          let dTheta = _camSphB.theta - _camSphA.theta;
          while (dTheta > Math.PI) dTheta -= Math.PI * 2;
          while (dTheta < -Math.PI) dTheta += Math.PI * 2;
          _camSphA.theta += dTheta * k;
          _camSphA.phi += (_camSphB.phi - _camSphA.phi) * k;
          _camSphA.radius += (_camSphB.radius - _camSphA.radius) * k;
          controls.target.lerp(t.camGoalTarget, k);
          _camVecA.setFromSpherical(_camSphA);
          camera.position.copy(controls.target).add(_camVecA);
        } else {
          camera.position.lerp(t.camGoalPos, k);
          controls.target.lerp(t.camGoalTarget, k);
        }
        if (
          camera.position.distanceTo(t.camGoalPos) < 0.015 &&
          controls.target.distanceTo(t.camGoalTarget) < 0.015
        ) {
          camera.position.copy(t.camGoalPos);
          controls.target.copy(t.camGoalTarget);
          t.camGoalPos = null;
          t.camGoalTarget = null;
        }
      }

      // Live facial animation (blink + gaze + talking/smile) on the finalized 3D head
      const f = flagsRef.current;
      if (t.finalizedHandle && f.mesh3DMode === 'finalized') {
        const elapsed = (now - startNow) * 0.001;
        const gk = 1 - Math.exp(-9.0 * dt);
        const tx = f.cursorGaze ? t.gazeTarget[0] : 0;
        const ty = f.cursorGaze ? t.gazeTarget[1] : 0;
        t.gazeSmooth[0] += (tx - t.gazeSmooth[0]) * gk;
        t.gazeSmooth[1] += (ty - t.gazeSmooth[1]) * gk;

        let blink = 0;
        if (f.autoBlink) {
          const cycle = elapsed % 4.2;
          if (cycle > 3.92) {
            blink = Math.sin(((cycle - 3.92) / 0.28) * Math.PI);
          }
        }
        const talkWave = f.talking
          ? 0.25 + 0.55 * Math.abs(Math.sin(elapsed * 8.4)) * (0.65 + 0.35 * Math.sin(elapsed * 3.1))
          : 0;
        t.finalizedHandle.updatePose({
          blink,
          gazeX: t.gazeSmooth[0],
          gazeY: t.gazeSmooth[1],
          mouth: Math.max(f.mouthOpen, talkWave),
          smile: f.smileAmt,
          brow: f.talking ? 0.14 * Math.sin(elapsed * 3.6) : 0,
          bodyAction: f.bodyAction,
          timeSec: elapsed,
        });
      }

      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove3D);
      controls.dispose();
      threeRef.current?.finalizedHandle?.dispose();
      axisGeo.dispose();
      axisMat.dispose();
      triGeo.dispose();
      faceMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      irisGeo.dispose();
      irisMat.dispose();
      threeRef.current?.videoTex?.dispose();
      threeRef.current?.imgTex?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      threeRef.current = null;
      if (customUrlRef.current) {
        URL.revokeObjectURL(customUrlRef.current);
        customUrlRef.current = null;
      }
    };
  }, []);

  // Update 3D display mode visibility & Sora visual style
  useEffect(() => {
    const t = threeRef.current;
    if (!t) return;
    const isFinal = mesh3DMode === 'finalized';
    t.finalizedGroup.visible = isFinal;
    t.axisLines.visible = !isFinal;
    t.finalizedHandle?.setVisualStyle(finalizedStyle);
    t.faceMesh.visible = !isFinal && mesh3DMode === 'texture';
    t.wireLines.visible = !isFinal && (mesh3DMode === 'wire' || mesh3DMode === 'texture');
    t.wireLines.material.opacity = mesh3DMode === 'texture' ? 0.20 : 0.88;
    t.cloudPoints.visible = !isFinal && (mesh3DMode === 'points' || mesh3DMode === 'wire');
    t.cloudPoints.material.uniforms.uSize.value = mesh3DMode === 'points' ? 6.8 : 3.2;
    t.irisPoints.visible = !isFinal && showIris;
  }, [mesh3DMode, finalizedStyle, showIris]);

  useEffect(() => {
    threeRef.current?.finalizedHandle?.setIrisPreset(irisPreset);
  }, [irisPreset]);

  // Draw 2D landmark overlay + update 3D raw 478-point geometry
  const drawOverlayAndSync3D = useCallback(
    (
      lm: NormalizedLandmark[] | null,
      crop: { sx: number; sy: number; sw: number; sh: number; fw: number; fh: number }
    ) => {
      const overlay = overlayCanvasRef.current;
      const srcCanvas = cropCanvasRef.current;
      if (!overlay || !srcCanvas) return;

      const cw = srcCanvas.width;
      const ch = srcCanvas.height;
      if (overlay.width !== cw || overlay.height !== ch) {
        overlay.width = cw;
        overlay.height = ch;
      }
      const ctx = overlay.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(srcCanvas, 0, 0, cw, ch);

      const f = flagsRef.current;

      if (lm && lm.length >= 468) {
        if (f.showTesselation) {
          ctx.strokeStyle = 'rgba(0, 230, 120, 0.28)';
          ctx.lineWidth = Math.max(0.7, cw / 720);
          ctx.beginPath();
          for (const c of FaceLandmarker.FACE_LANDMARKS_TESSELATION) {
            const p0 = lm[c.start];
            const p1 = lm[c.end];
            if (!p0 || !p1) continue;
            ctx.moveTo(p0.x * cw, p0.y * ch);
            ctx.lineTo(p1.x * cw, p1.y * ch);
          }
          ctx.stroke();
        }

        if (f.showDots) {
          ctx.fillStyle = 'rgba(0, 240, 130, 0.85)';
          const r = Math.max(1.2, cw / 420);
          for (let i = 0; i < lm.length; i++) {
            const p = lm[i];
            ctx.beginPath();
            ctx.arc(p.x * cw, p.y * ch, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (f.showContours) {
          const drawLoop = (ids: number[], color: string, close = true) => {
            ctx.strokeStyle = color;
            ctx.lineWidth = Math.max(1.5, cw / 360);
            ctx.beginPath();
            ids.forEach((id, k) => {
              const p = lm[id];
              if (!p) return;
              if (k === 0) ctx.moveTo(p.x * cw, p.y * ch);
              else ctx.lineTo(p.x * cw, p.y * ch);
            });
            if (close) ctx.closePath();
            ctx.stroke();
          };
          drawLoop(OVAL_IDS, '#ff5a2e');
          drawLoop(RIGHT_EYE_IDS, '#00e5ff');
          drawLoop(LEFT_EYE_IDS, '#00e5ff');
          drawLoop(RIGHT_BROW_IDS, '#ffd400', false);
          drawLoop(LEFT_BROW_IDS, '#ffd400', false);
          drawLoop(LIPS_IDS, '#ff2e92');
        }

        if (f.showIris) {
          ctx.fillStyle = '#ff1744';
          const ri = Math.max(3.2, cw / 160);
          for (const id of [468, 473]) {
            const p = lm[id];
            if (!p) continue;
            ctx.beginPath();
            ctx.arc(p.x * cw, p.y * ch, ri, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Sync 3D captured landmark mesh directly from raw MediaPipe coordinates!
      const t = threeRef.current;
      if (!t) return;
      if (!lm || lm.length < 468) {
        t.finalizedGroup.visible = false;
        t.faceMesh.visible = false;
        t.wireLines.visible = false;
        t.cloudPoints.visible = false;
        t.irisPoints.visible = false;
        return;
      }

      const isFinal = f.mesh3DMode === 'finalized';
      t.finalizedGroup.visible = isFinal;
      t.faceMesh.visible = !isFinal && f.mesh3DMode === 'texture';
      t.wireLines.visible = !isFinal && (f.mesh3DMode === 'wire' || f.mesh3DMode === 'texture');
      t.cloudPoints.visible = !isFinal && (f.mesh3DMode === 'points' || f.mesh3DMode === 'wire');
      t.irisPoints.visible = !isFinal && f.showIris;

      // Center & normalize the captured face cleanly in 3D space preserving true aspect ratio
      let minX = 1;
      let maxX = 0;
      let minY = 1;
      let maxY = 0;
      for (let i = 0; i < 468; i++) {
        const p = lm[i];
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const aspect = crop.sw / Math.max(1, crop.sh);
      const faceSpanY = Math.max(0.08, maxY - minY);
      const scaleY = 0.96 / faceSpanY;
      const scaleX = scaleY * aspect;
      const scaleZ = scaleX;

      let czSum = 0;
      for (let i = 0; i < 468; i++) czSum += lm[i].z;
      const cz = czSum / 468;

      const maxPts = Math.min(478, lm.length);
      for (let i = 0; i < maxPts; i++) {
        const p = lm[i];
        t.positions[3 * i] = (p.x - cx) * scaleX;
        t.positions[3 * i + 1] = -(p.y - cy) * scaleY;
        t.positions[3 * i + 2] = -(p.z - cz) * scaleZ;

        // UV maps accurately even when cropped onto the DoG half of a split video!
        const srcU = (crop.sx + p.x * crop.sw) / Math.max(1, crop.fw);
        const srcV = 1 - (crop.sy + p.y * crop.sh) / Math.max(1, crop.fh);
        t.uvs[2 * i] = srcU;
        t.uvs[2 * i + 1] = srcV;
      }
      (t.faceMesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (t.faceMesh.geometry.attributes.uv as THREE.BufferAttribute).needsUpdate = true;

      if (lm[468] && lm[473]) {
        t.irisPositions[0] = (lm[468].x - cx) * scaleX;
        t.irisPositions[1] = -(lm[468].y - cy) * scaleY;
        t.irisPositions[2] = -(lm[468].z - cz) * scaleZ + 0.012;
        t.irisPositions[3] = (lm[473].x - cx) * scaleX;
        t.irisPositions[4] = -(lm[473].y - cy) * scaleY;
        t.irisPositions[5] = -(lm[473].z - cz) * scaleZ + 0.012;
        (t.irisPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }

      // Build / refresh finalized 3D Sora-style anime head from the exact captured 478 landmarks
      if (lm.length >= 474) {
        const sampledPalette = sampleCleanPaletteFromCanvas(srcCanvas, lm);
        t.finalizedHandle?.dispose();
        t.finalizedGroup.clear();
        const handle = buildFinalizedAnimeHead(
          lm,
          aspect,
          t.tesselationTris,
          sampledPalette,
          f.irisPreset
        );
        handle.setVisualStyle(f.finalizedStyle);
        handle.updatePose({
          blink: 0,
          gazeX: t.gazeSmooth[0],
          gazeY: t.gazeSmooth[1],
          mouth: f.mouthOpen,
          smile: f.smileAmt,
          brow: 0,
          bodyAction: f.bodyAction,
          timeSec: 0,
        });
        t.finalizedGroup.add(handle.group);
        t.finalizedHandle = handle;
        if (!hasFramedBodyOnceRef.current && f.mesh3DMode === 'finalized') {
          hasFramedBodyOnceRef.current = true;
          const pose = computeCamPresetPose('front', handle.metrics);
          t.camera.position.set(...pose.pos);
          t.controls.target.set(...pose.target);
          t.controls.update();
        }
        setHeadStats({
          verts: handle.stats.headVertices + handle.stats.featureVertices + handle.stats.bodyVertices,
          tris: handle.stats.headTriangles + handle.stats.featureTriangles + handle.stats.bodyTriangles,
        });
      }
    },
    []
  );

  // Detect landmarks on the current video/image frame
  const detectCurrentFrame = useCallback(() => {
    const fl = landmarkerRef.current;
    const cropCanvas = cropCanvasRef.current;
    if (!fl || !cropCanvas) return;

    const f = flagsRef.current;
    const mediaEl = f.isImageMode ? imageRef.current : videoRef.current;
    if (!mediaEl) return;

    const fw = f.isImageMode
      ? (mediaEl as HTMLImageElement).naturalWidth
      : (mediaEl as HTMLVideoElement).videoWidth;
    const fh = f.isImageMode
      ? (mediaEl as HTMLImageElement).naturalHeight
      : (mediaEl as HTMLVideoElement).videoHeight;
    if (!fw || !fh) return;

    const crop = computeCropRect(fw, fh, f.isDogSplit, f.dogCropMode);
    if (cropCanvas.width !== crop.sw || cropCanvas.height !== crop.sh) {
      cropCanvas.width = crop.sw;
      cropCanvas.height = crop.sh;
    }
    const cctx = cropCanvas.getContext('2d');
    if (!cctx) return;
    cctx.drawImage(mediaEl, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, crop.sw, crop.sh);

    const t0 = performance.now();
    const res = fl.detect(cropCanvas);
    const ms = performance.now() - t0;

    const lm = res.faceLandmarks?.[0] ?? null;
    lastLmRef.current = lm;
    lastCropRef.current = { ...crop, fw, fh };
    const t = threeRef.current;
    if (t?.videoTex) t.videoTex.needsUpdate = true;
    drawOverlayAndSync3D(lm, lastCropRef.current);

    if (lm && lm.length >= 468) {
      let yaw = 0;
      let pitch = 0;
      let roll = 0;
      const mat = res.facialTransformationMatrixes?.[0]?.data;
      if (mat && mat.length >= 16) {
        [yaw, pitch, roll] = computeEulerFromMatrix(mat);
      }
      setStats({
        detected: true,
        count: lm.length,
        inferenceMs: ms,
        yawDeg: yaw,
        pitchDeg: pitch,
        rollDeg: roll,
        rightIris: lm[468] ? [lm[468].x, lm[468].y] : null,
        leftIris: lm[473] ? [lm[473].x, lm[473].y] : null,
        noseTip: lm[1] ? [lm[1].x, lm[1].y] : null,
        mouthCenter: lm[13] && lm[14] ? [(lm[13].x + lm[14].x) * 0.5, (lm[13].y + lm[14].y) * 0.5] : null,
        chin: lm[152] ? [lm[152].x, lm[152].y] : null,
        aspect: crop.sw / Math.max(1, crop.sh),
      });
    } else {
      setStats({
        ...EMPTY_STATS,
        inferenceMs: ms,
        aspect: crop.sw / Math.max(1, crop.sh),
      });
    }
  }, [drawOverlayAndSync3D]);

  // Re-bind live VideoTexture / ImageTexture whenever source changes
  useEffect(() => {
    const t = threeRef.current;
    if (!t) return;
    t.videoTex?.dispose();
    t.videoTex = null;
    t.imgTex?.dispose();
    t.imgTex = null;

    if (isImageMode) {
      const img = imageRef.current;
      if (img) {
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        t.imgTex = tex;
        t.faceMesh.material.map = tex;
        t.faceMesh.material.needsUpdate = true;
      }
    } else {
      const vid = videoRef.current;
      if (vid) {
        const tex = new THREE.VideoTexture(vid);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        t.videoTex = tex;
        t.faceMesh.material.map = tex;
        t.faceMesh.material.needsUpdate = true;
      }
    }
  }, [activeMediaUrl, isImageMode]);

  // Re-run detection immediately when crop/conf/modelReady changes while paused
  useEffect(() => {
    if (!modelReady) return;
    const id = requestAnimationFrame(() => detectCurrentFrame());
    return () => cancelAnimationFrame(id);
  }, [modelReady, dogCropMode, minConf, sourceId, customUrl, detectCurrentFrame]);

  // Re-draw overlay immediately when toggling overlay layers (no re-inference needed!)
  useEffect(() => {
    drawOverlayAndSync3D(lastLmRef.current, lastCropRef.current);
  }, [showTesselation, showDots, showContours, showIris, mesh3DMode, drawOverlayAndSync3D]);

  // Video playback loop syncing detection at smooth cadence
  useEffect(() => {
    if (isImageMode || !isPlaying) return;
    let raf = 0;
    let lastTime = -1;
    const step = () => {
      const v = videoRef.current;
      if (v && v.readyState >= 2) {
        if (Math.abs(v.currentTime - lastTime) > 0.01) {
          lastTime = v.currentTime;
          setCurrentTime(v.currentTime);
          detectCurrentFrame();
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, isImageMode, detectCurrentFrame]);

  const seekTo = useCallback(
    (timeSec: number) => {
      const v = videoRef.current;
      if (!v || isImageMode) return;
      const clamped = Math.max(0, Math.min(v.duration || duration || 10, timeSec));
      v.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [duration, isImageMode]
  );

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v || isImageMode) return;
    if (v.paused) {
      void v.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const handleUploadCustom = (file: File | null) => {
    if (!file) return;
    if (customUrlRef.current) URL.revokeObjectURL(customUrlRef.current);
    const url = URL.createObjectURL(file);
    customUrlRef.current = url;
    setCustomUrl(url);
    setIsPlaying(false);
    setCurrentTime(0);
    setSourceId(file.type.startsWith('image/') ? 'custom-image' : 'custom-video');
  };

  const jumpHeadCamera = (preset: HeadCamPreset) => {
    setHeadCamPreset(preset);
    const t = threeRef.current;
    if (!t) return;
    if (flagsRef.current.mesh3DMode !== 'finalized') {
      t.camGoalPos = new THREE.Vector3(0, 0, 2.95);
      t.camGoalTarget = new THREE.Vector3(0, 0, 0);
      return;
    }
    const cfg = computeCamPresetPose(preset, t.finalizedHandle?.metrics);
    t.camGoalPos = new THREE.Vector3(...cfg.pos);
    t.camGoalTarget = new THREE.Vector3(...cfg.target);
  };

  const resetCamera3D = () => {
    jumpHeadCamera('front');
  };

  const switchSource = (next: SourceId) => {
    const v = videoRef.current;
    if (v) v.pause();
    setIsPlaying(false);
    setSourceId(next);
    setCurrentTime(0);
  };

  return (
    <div className="flex flex-1 min-h-0 w-full bg-[#1a1b24] text-[#242420] overflow-hidden">
      {/* Hidden backing media + crop buffer */}
      <canvas ref={cropCanvasRef} className="hidden" />
      <video
        ref={videoRef}
        src={isImageMode ? undefined : activeMediaUrl}
        muted
        loop
        playsInline
        crossOrigin="anonymous"
        preload="auto"
        className="hidden"
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          setDuration(v.duration || 10);
          v.currentTime = 0.05;
        }}
        onSeeked={() => {
          const v = videoRef.current;
          if (v) setCurrentTime(v.currentTime);
          const tex = threeRef.current?.videoTex;
          if (tex) tex.needsUpdate = true;
          detectCurrentFrame();
        }}
      />
      {isImageMode && customUrl && (
        <img
          ref={imageRef}
          src={customUrl}
          alt="Imagem personalizada"
          crossOrigin="anonymous"
          className="hidden"
          onLoad={() => {
            const t = threeRef.current;
            const img = imageRef.current;
            if (t && img) {
              t.imgTex?.dispose();
              const tex = new THREE.Texture(img);
              tex.colorSpace = THREE.SRGBColorSpace;
              tex.needsUpdate = true;
              t.imgTex = tex;
              t.faceMesh.material.map = tex;
              t.faceMesh.material.needsUpdate = true;
            }
            detectCurrentFrame();
          }}
        />
      )}

      {/* SPLIT 50/50 MAIN STAGE */}
      <div className="relative flex-1 min-w-0 flex overflow-hidden">
        {/* LEFT: Live Video / Image with Real MediaPipe 478-Point Overlay */}
        <div className="relative w-1/2 h-full min-w-0 flex flex-col bg-[#181922] border-r border-white/10 overflow-hidden">
          <div className="shrink-0 px-5 pt-3.5 pb-2 border-b border-white/8 flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium tracking-wide text-white/55">
                Entrada 2D · Captura real MediaPipe
              </p>
              <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-white leading-tight">
                {sourceId === 'luna-orig'
                  ? 'Luna Original'
                  : sourceId === 'luna-dog'
                    ? `Luna · ${dogCropMode === 'dog' ? 'DoG Puro' : dogCropMode === 'orig' ? 'Original' : 'Lado a Lado'}`
                    : isImageMode
                      ? 'Imagem Enviada'
                      : 'Vídeo Enviado'}
              </h1>
            </div>
            <p className={`text-[12px] font-mono tabular-nums font-medium pb-0.5 ${stats.detected ? 'text-emerald-400' : 'text-amber-300'}`}>
              {!modelReady
                ? modelError
                  ? 'Erro no modelo'
                  : 'Carregando...'
                : stats.detected
                  ? `${stats.count} pts · ${stats.inferenceMs.toFixed(0)} ms`
                  : `0 faces · ${stats.inferenceMs.toFixed(0)} ms`}
            </p>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center p-3 overflow-hidden">
            <canvas
              ref={overlayCanvasRef}
              className="max-h-full max-w-full object-contain rounded-lg shadow-2xl bg-[#111218]"
            />
          </div>

          {/* Bottom Scrubber & Turntable Angle Jump Bar */}
          {!isImageMode && (
            <div className="shrink-0 mx-3 mb-3 rounded-xl bg-[#12131a] border border-white/10 px-3 py-2 space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#e86a42] hover:bg-[#d55932] text-white cursor-pointer shrink-0"
                  title={isPlaying ? 'Pausar' : 'Reproduzir'}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => seekTo(currentTime - 1 / 24)}
                  className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
                  title="Frame anterior"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => seekTo(currentTime + 1 / 24)}
                  className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
                  title="Próximo frame"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  min={0}
                  max={duration || 10}
                  step={0.02}
                  value={currentTime}
                  onChange={(e) => {
                    const v = videoRef.current;
                    if (v && !v.paused) {
                      v.pause();
                      setIsPlaying(false);
                    }
                    seekTo(Number(e.target.value));
                  }}
                  className="flex-1 studio-range"
                />
                <span className="text-[11px] font-mono tabular-nums text-white/80 w-12 text-right shrink-0">
                  {currentTime.toFixed(2)}s
                </span>
              </div>
              {(sourceId === 'luna-orig' || sourceId === 'luna-dog') && (
                <div className="flex items-center gap-1 flex-wrap">
                  {LUNA_ANGLE_PRESETS.map((a) => (
                    <button
                      key={a.label}
                      type="button"
                      onClick={() => {
                        const v = videoRef.current;
                        if (v && !v.paused) {
                          v.pause();
                          setIsPlaying(false);
                        }
                        seekTo(a.time);
                      }}
                      className="px-2 py-1 rounded-md text-[11px] font-medium bg-white/8 hover:bg-white/16 text-white/85 cursor-pointer whitespace-nowrap"
                    >
                      {a.label} <span className="text-white/50">{a.deg}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT: Live Rotatable 3D View (Finalized Sora-Style Head OR Raw 478 Capture) */}
        <div className="relative w-1/2 h-full min-w-0 flex flex-col bg-[#1f202a] overflow-hidden">
          <div className="shrink-0 px-5 pt-3.5 pb-2 border-b border-white/8 flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium tracking-wide text-white/55">
                {mesh3DMode === 'finalized'
                  ? 'Corpo anatômico completo · Olhos Sora · Boca real'
                  : 'Saída 3D bruta · Arraste para girar'}
              </p>
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-white leading-tight">
                {mesh3DMode === 'finalized'
                  ? `Luna 3D Completa${headStats ? ` · ${headStats.tris.toLocaleString('pt-BR')} tris` : ''}`
                  : 'Malha capturada (478 pts)'}
              </h2>
            </div>
            <button
              type="button"
              onClick={resetCamera3D}
              title="Centralizar câmera 3D"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#12131a] border border-white/10 text-[11px] font-medium text-white/85 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Resetar 3D</span>
            </button>
          </div>

          <div className="relative flex-1 min-h-0">
            <div ref={mount3DRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

            {!stats.detected && modelReady && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <p className="rounded-lg bg-black/60 px-3.5 py-2 text-[12px] text-white/85">
                  Nenhuma face detectada neste ângulo (ex.: costas 180°)
                </p>
              </div>
            )}

            {/* Quick 3D Camera Presets */}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 px-1.5 py-1 rounded-xl bg-[#12131a]/92 border border-white/10">
              {(Object.keys(HEAD_CAM_LABELS) as HeadCamPreset[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  data-cam-preset={id}
                  onClick={() => jumpHeadCamera(id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    headCamPreset === id
                      ? 'bg-[#e86a42] text-white'
                      : 'text-white/75 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {HEAD_CAM_LABELS[id]}
                </button>
              ))}
            </div>
          </div>

          {/* Legend */}
          <div className="shrink-0 px-5 py-2 border-t border-white/8 flex items-center gap-3 flex-wrap text-[11px] text-white/75">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#ff5a2e]" /> Contorno
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#00e5ff]" /> Olhos
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#ff1744]" /> Íris
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#ffd400]" /> Sobrancelhas
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#ff2e92]" /> Lábios
            </span>
          </div>
        </div>
      </div>

      {/* RIGHT STUDIO INSPECTOR */}
      <aside className="w-[348px] shrink-0 h-full bg-white border-l border-[#e6e4de] flex flex-col overflow-y-auto">
        <div className="px-5 py-4 border-b border-[#efede7]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#e86a42] mb-1">
            Face + DoG Lab
          </p>
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#242420]">
            Captura FaceLandmarker
          </h2>
          <p className="text-[12px] text-[#6e6c64]">
            Overlay 2D e malha 3D real dos 478 pontos
          </p>
        </div>

        <div className="p-5 space-y-5">
          {modelError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-800">
              {modelError}
            </div>
          )}

          {/* 1. Source Video / Image */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#242420] mb-2">Fonte de Teste</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => switchSource('luna-orig')}
                className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                  sourceId === 'luna-orig'
                    ? 'border-[#e86a42] bg-[#fff6f2] text-[#b94420]'
                    : 'border-[#e6e4de] bg-white text-[#242420] hover:bg-[#faf9f6]'
                }`}
              >
                <span className="block text-[12px] font-semibold">Luna Original</span>
                <span className="block text-[10px] text-[#75726a]">Vídeo 360° color</span>
              </button>
              <button
                type="button"
                onClick={() => switchSource('luna-dog')}
                className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                  sourceId === 'luna-dog'
                    ? 'border-[#e86a42] bg-[#fff6f2] text-[#b94420]'
                    : 'border-[#e6e4de] bg-white text-[#242420] hover:bg-[#faf9f6]'
                }`}
              >
                <span className="block text-[12px] font-semibold">Luna DoG Puro</span>
                <span className="block text-[10px] text-[#75726a]">Vídeo 360° traço</span>
              </button>
            </div>

            <label className="mt-2 w-full h-9 rounded-xl border border-dashed border-[#cfccc2] hover:border-[#e86a42] text-[12px] font-medium text-[#55534c] flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>Enviar outro vídeo ou imagem</span>
              <input
                type="file"
                accept="video/*,image/*"
                className="sr-only"
                onChange={(e) => handleUploadCustom(e.target.files?.[0] ?? null)}
              />
            </label>
          </section>

          {/* 2. Crop Selector for Split DoG Video */}
          {isDogSplit && (
            <section className="pt-4 border-t border-[#efede7]">
              <h3 className="text-[13px] font-semibold text-[#242420] mb-2">
                Lado analisado do vídeo DoG
              </h3>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f4f3ee]">
                {(
                  [
                    { id: 'dog', label: 'DoG Puro' },
                    { id: 'orig', label: 'Original' },
                    { id: 'full', label: 'Ambos' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDogCropMode(item.id)}
                    className={`py-1.5 rounded-lg text-[12px] font-medium cursor-pointer ${
                      dogCropMode === item.id
                        ? 'bg-white text-[#242420] shadow-xs'
                        : 'text-[#6a6860] hover:text-[#242420]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 3. 2D Overlay Layers */}
          <section className="pt-4 border-t border-[#efede7]">
            <h3 className="text-[13px] font-semibold text-[#242420] mb-2">
              Camadas do Overlay (2D)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Malha 478', active: showTesselation, toggle: () => setShowTesselation((v) => !v) },
                { label: 'Pontos', active: showDots, toggle: () => setShowDots((v) => !v) },
                { label: 'Contornos', active: showContours, toggle: () => setShowContours((v) => !v) },
                { label: 'Íris (468/473)', active: showIris, toggle: () => setShowIris((v) => !v) },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.toggle}
                  className={`px-2.5 py-1.5 rounded-lg border text-[12px] font-medium cursor-pointer transition-colors ${
                    item.active
                      ? 'border-[#e86a42] bg-[#fff6f2] text-[#b94420]'
                      : 'border-[#e6e4de] bg-white text-[#6a6860]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </section>

          {/* 4. 3D Output Mode (Finalized Sora Head vs Raw 478 Capture) */}
          <section className="pt-4 border-t border-[#efede7] space-y-3">
            <div>
              <h3 className="text-[13px] font-semibold text-[#242420] mb-2">
                Visualização 3D
              </h3>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f4f3ee]">
                {(
                  [
                    { id: 'finalized', label: 'Finalizado 3D' },
                    { id: 'texture', label: 'Textura bruta' },
                    { id: 'wire', label: 'Arame 478' },
                    { id: 'points', label: 'Pontos 478' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMesh3DMode(item.id)}
                    className={`py-1.5 rounded-lg text-[12px] font-medium cursor-pointer ${
                      mesh3DMode === item.id
                        ? 'bg-white text-[#242420] shadow-xs font-semibold'
                        : 'text-[#6a6860] hover:text-[#242420]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {mesh3DMode === 'finalized' && (
              <>
                <div>
                  <h4 className="text-[12px] font-semibold text-[#242420] mb-1.5">
                    Acabamento
                  </h4>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f4f3ee]">
                    {(
                      [
                        { id: 'cel', label: 'Sora Cel' },
                        { id: 'wire', label: 'Malha' },
                        { id: 'clay', label: 'Relevo' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setFinalizedStyle(st.id)}
                        className={`py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                          finalizedStyle === st.id
                            ? 'bg-white text-[#242420] shadow-xs font-semibold'
                            : 'text-[#6a6860] hover:text-[#242420]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-[12px] font-semibold text-[#242420] mb-1.5">
                    Íris (estilo Sora)
                  </h4>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(IRIS_PRESETS) as IrisPresetId[]).map((pid) => {
                      const p = IRIS_PRESETS[pid];
                      const active = irisPreset === pid;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setIrisPreset(pid)}
                          className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                            active
                              ? 'border-[#e86a42] bg-[#fff6f2] text-[#b94420]'
                              : 'border-[#e6e4de] bg-white text-[#45433e] hover:bg-[#faf9f6]'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                            style={{ backgroundColor: `rgb(${p.mid[0]}, ${p.mid[1]}, ${p.mid[2]})` }}
                          />
                          <span>{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCursorGaze((v) => !v)}
                    className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                      cursorGaze
                        ? 'border-[#e86a42] bg-[#fff6f2] text-[#b94420]'
                        : 'border-[#e6e4de] bg-white text-[#6a6860]'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>Olhar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoBlink((v) => !v)}
                    className={`py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                      autoBlink
                        ? 'border-[#e86a42] bg-[#fff6f2] text-[#b94420]'
                        : 'border-[#e6e4de] bg-white text-[#6a6860]'
                    }`}
                  >
                    Piscar
                  </button>
                  <button
                    type="button"
                    onClick={() => setTalking((v) => !v)}
                    className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                      talking
                        ? 'border-[#e86a42] bg-[#fff6f2] text-[#b94420]'
                        : 'border-[#e6e4de] bg-white text-[#6a6860]'
                    }`}
                  >
                    <MessageCircle className="w-3 h-3" />
                    <span>Falar</span>
                  </button>
                </div>

                <div>
                  <h4 className="text-[12px] font-semibold text-[#242420] mb-1.5">
                    Rig Corporal (Universal)
                  </h4>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f4f3ee]">
                    {(
                      [
                        { id: 'idle', label: 'Repouso' },
                        { id: 'walk', label: 'Andar' },
                        { id: 'arms', label: 'Braços' },
                      ] as const
                    ).map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => setBodyAction(act.id)}
                        className={`py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                          bodyAction === act.id
                            ? 'bg-white text-[#242420] shadow-xs font-semibold'
                            : 'text-[#6a6860] hover:text-[#242420]'
                        }`}
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-[11px] text-[#55534c] mb-0.5">
                      <span>Abertura da boca</span>
                      <span className="font-mono tabular-nums">{Math.round(mouthOpen * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={mouthOpen}
                      onChange={(e) => setMouthOpen(Number(e.target.value))}
                      className="w-full studio-range"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-[#55534c] mb-0.5">
                      <span>Sorriso</span>
                      <span className="font-mono tabular-nums">{Math.round(smileAmt * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={smileAmt}
                      onChange={(e) => setSmileAmt(Number(e.target.value))}
                      className="w-full studio-range"
                    />
                  </div>
                </div>
              </>
            )}
          </section>

          {/* 5. Confidence Threshold */}
          <section className="pt-4 border-t border-[#efede7]">
            <div className="flex items-center justify-between text-[12px] text-[#55534c] mb-1">
              <span>Confiança mínima</span>
              <span className="font-mono tabular-nums font-semibold text-[#242420]">
                {minConf.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={0.85}
              step={0.05}
              value={minConf}
              onChange={(e) => setMinConf(Number(e.target.value))}
              className="w-full studio-range"
            />
          </section>

          {/* 6. Real Frame Telemetry */}
          <section className="pt-4 border-t border-[#efede7]">
            <h3 className="text-[13px] font-semibold text-[#242420] mb-2.5">
              Dados Capturados no Frame
            </h3>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
              <div className="flex justify-between border-b border-[#f2f0ea] pb-1">
                <dt className="text-[#6e6c64]">Status</dt>
                <dd className={`font-mono font-semibold ${stats.detected ? 'text-emerald-700' : 'text-[#b94420]'}`}>
                  {stats.detected ? `${stats.count} pts` : '0 faces'}
                </dd>
              </div>
              <div className="flex justify-between border-b border-[#f2f0ea] pb-1">
                <dt className="text-[#6e6c64]">Tempo</dt>
                <dd className="font-mono tabular-nums text-[#242420]">{stats.inferenceMs.toFixed(0)} ms</dd>
              </div>
              <div className="flex justify-between border-b border-[#f2f0ea] pb-1">
                <dt className="text-[#6e6c64]">Yaw</dt>
                <dd className="font-mono tabular-nums text-[#242420]">{stats.yawDeg.toFixed(1)}°</dd>
              </div>
              <div className="flex justify-between border-b border-[#f2f0ea] pb-1">
                <dt className="text-[#6e6c64]">Pitch</dt>
                <dd className="font-mono tabular-nums text-[#242420]">{stats.pitchDeg.toFixed(1)}°</dd>
              </div>
              <div className="flex justify-between border-b border-[#f2f0ea] pb-1">
                <dt className="text-[#6e6c64]">Íris D</dt>
                <dd className="font-mono tabular-nums text-[#45433e]">
                  {stats.rightIris ? `${(stats.rightIris[0] * 100).toFixed(0)}, ${(stats.rightIris[1] * 100).toFixed(0)}` : '—'}
                </dd>
              </div>
              <div className="flex justify-between border-b border-[#f2f0ea] pb-1">
                <dt className="text-[#6e6c64]">Íris E</dt>
                <dd className="font-mono tabular-nums text-[#45433e]">
                  {stats.leftIris ? `${(stats.leftIris[0] * 100).toFixed(0)}, ${(stats.leftIris[1] * 100).toFixed(0)}` : '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6e6c64]">Nariz</dt>
                <dd className="font-mono tabular-nums text-[#45433e]">
                  {stats.noseTip ? `${(stats.noseTip[0] * 100).toFixed(0)}, ${(stats.noseTip[1] * 100).toFixed(0)}` : '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6e6c64]">Queixo</dt>
                <dd className="font-mono tabular-nums text-[#45433e]">
                  {stats.chin ? `${(stats.chin[0] * 100).toFixed(0)}, ${(stats.chin[1] * 100).toFixed(0)}` : '—'}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </aside>
    </div>
  );
};
