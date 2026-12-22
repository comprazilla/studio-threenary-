import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createSafeWebGLRenderer } from '../engine/safeWebgl';
import {
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Paintbrush,
  Pause,
  Play,
  RotateCcw,
  User,
} from 'lucide-react';
import type { StudioTab } from './ExperimentsStage';

interface Paint3DMeta {
  title: string;
  strokeCount: number;
  inkStrokeCount: number;
  meshCount: number;
  posScale: number;
  heightMeters: number;
  passCounts: number[];
  binUrl: string;
  inkUrl: string;
  blendUrl: string;
  frontRefUrl: string;
  sideRefUrl: string;
}

interface InkPolyline {
  p: number; // pass id 0..3
  c: number[]; // flat [x,y,z,...]
}

type CamFocus = 'front' | 'side' | 'threeQuarter' | 'back' | 'face' | 'feet';

const CAM_PRESETS: Record<
  CamFocus,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  front: { pos: [0.0, 1.0, 2.85], target: [0.0, 0.88, 0.0] },
  side: { pos: [-2.8, 0.98, 0.06], target: [0.0, 0.88, 0.0] },
  threeQuarter: { pos: [-1.45, 1.08, 2.45], target: [0.0, 0.88, 0.0] },
  back: { pos: [0.0, 1.02, -2.85], target: [0.0, 0.88, 0.0] },
  face: { pos: [-0.08, 1.59, 0.72], target: [0.0, 1.57, 0.04] },
  feet: { pos: [-0.75, 0.36, 1.15], target: [0.0, 0.14, 0.0] },
};

const PASS_LABELS = [
  { id: 0, label: '01 · Frente (0°)' },
  { id: 1, label: '02 · Perfil Esq (−90°)' },
  { id: 2, label: '03 · Perfil Dir (+90°)' },
  { id: 3, label: '04 · Costas (180°)' },
] as const;

const META_URL = '/assets/experiments/masculino-pintura-3d-meta.json';

const choiceBtn = (active: boolean) =>
  `py-1.5 px-2 rounded-[9px] border text-[12px] font-medium cursor-pointer transition-colors ${
    active
      ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e] font-semibold'
      : 'border-[#e6e4de] bg-white text-[#242420] hover:bg-[#f4f3ee]'
  }`;

interface Masculino3DPaintStageProps {
  studioTab: StudioTab;
  onStudioTabChange?: (tab: StudioTab) => void;
}

export const Masculino3DPaintStage: React.FC<Masculino3DPaintStageProps> = ({
  studioTab,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const uniformsRef = useRef<{
    uProgress: { value: number };
    uPointScale: { value: number };
    uPassMask: { value: THREE.Vector4 };
    uBrushSize: { value: number };
  } | null>(null);
  const inkLinesRef = useRef<THREE.LineSegments | null>(null);
  const prevTabRef = useRef<StudioTab>(studioTab);
  const camGoalRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAM_PRESETS.front.pos),
    target: new THREE.Vector3(...CAM_PRESETS.front.target),
  });

  const [meta, setMeta] = useState<Paint3DMeta | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0.0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [autoSpin, setAutoSpin] = useState<boolean>(false);
  const [showInk, setShowInk] = useState<boolean>(true);
  const [showRefs, setShowRefs] = useState<boolean>(true);
  const [brushSize, setBrushSize] = useState<number>(1.08);
  const [passes, setPasses] = useState<[boolean, boolean, boolean, boolean]>([
    true,
    true,
    true,
    true,
  ]);
  const [focus, setFocus] = useState<CamFocus>('front');

  const rtRef = useRef({
    progress: 0.0,
    playing: false,
    autoSpin: false,
    showInk: true,
    brushSize: 1.08,
    passes: [true, true, true, true] as [boolean, boolean, boolean, boolean],
  });

  useEffect(() => {
    rtRef.current.playing = playing;
    rtRef.current.autoSpin = autoSpin;
    rtRef.current.showInk = showInk;
    rtRef.current.brushSize = brushSize;
    rtRef.current.passes = passes;
    if (uniformsRef.current) {
      uniformsRef.current.uBrushSize.value = brushSize;
      uniformsRef.current.uPassMask.value.set(
        passes[0] ? 1 : 0,
        passes[1] ? 1 : 0,
        passes[2] ? 1 : 0,
        passes[3] ? 1 : 0
      );
    }
    if (inkLinesRef.current) {
      inkLinesRef.current.visible = showInk;
      const mat = inkLinesRef.current.material as THREE.ShaderMaterial;
      if (mat?.uniforms) {
        mat.uniforms.uPassMask.value.set(
          passes[0] ? 1 : 0,
          passes[1] ? 1 : 0,
          passes[2] ? 1 : 0,
          passes[3] ? 1 : 0
        );
      }
    }
  }, [playing, autoSpin, showInk, brushSize, passes]);

  const applyProgressImmediate = (p: number) => {
    rtRef.current.progress = p;
    if (uniformsRef.current) {
      uniformsRef.current.uProgress.value = p;
    }
    if (inkLinesRef.current) {
      const mat = inkLinesRef.current.material as THREE.ShaderMaterial;
      if (mat?.uniforms) mat.uniforms.uProgress.value = p;
    }
    setProgress(p);
  };

  const handleFocus = (next: CamFocus) => {
    setFocus(next);
    setAutoSpin(false);
    setPlaying(false);
    const cfg = CAM_PRESETS[next];
    camGoalRef.current.pos.set(...cfg.pos);
    camGoalRef.current.target.set(...cfg.target);
    camGoalRef.current.active = true;
  };

  const startRotateAndPaint = () => {
    setPasses([true, true, true, true]);
    setShowInk(true);
    setAutoSpin(false);
    applyProgressImmediate(0.0);
    setPlaying(true);
  };

  useEffect(() => {
    if (prevTabRef.current !== studioTab) {
      prevTabRef.current = studioTab;
      if (studioTab === 'animacao' && meta) {
        startRotateAndPaint();
      }
    }
  }, [studioTab, meta]);

  const togglePass = (id: number) => {
    setPasses((prev) => {
      const nxt: [boolean, boolean, boolean, boolean] = [...prev] as [
        boolean,
        boolean,
        boolean,
        boolean,
      ];
      nxt[id] = !nxt[id];
      return nxt;
    });
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#23232e');

    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.04, 30);
    camera.position.set(...CAM_PRESETS.front.pos);

    const renderer = createSafeWebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    if (!renderer) {
      setErrorMsg('Não foi possível inicializar o contexto WebGL neste navegador.');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const grid = new THREE.GridHelper(3.0, 14, '#474759', '#323240');
    grid.position.y = 0;
    scene.add(grid);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAM_PRESETS.front.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.42;
    controls.maxDistance = 5.6;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.update();

    const cancelAutoCam = () => {
      camGoalRef.current.active = false;
    };
    controls.addEventListener('start', cancelAutoCam);

    let disposed = false;
    let pointsObj: THREE.Points | null = null;
    let inkObj: THREE.LineSegments | null = null;

    const loadAll = async () => {
      try {
        const metaRes = await fetch(META_URL);
        if (!metaRes.ok) throw new Error('Meta ausente');
        const m = (await metaRes.json()) as Paint3DMeta;
        if (disposed) return;

        const [binRes, inkRes] = await Promise.all([
          fetch(m.binUrl),
          fetch(m.inkUrl),
        ]);
        if (!binRes.ok || !inkRes.ok) throw new Error('Falha ao baixar traços 3D');
        const [buf, inkJson] = await Promise.all([
          binRes.arrayBuffer(),
          inkRes.json() as Promise<InkPolyline[]>,
        ]);
        if (disposed) return;

        const bpe = 16;
        const count = Math.floor(buf.byteLength / bpe);
        const dv = new DataView(buf);
        const invPos = 1 / m.posScale;

        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        const normals = new Float32Array(count * 3);
        const sizes = new Float32Array(count);
        const passIds = new Float32Array(count);
        const orders = new Float32Array(count);

        const passCounts = m.passCounts && m.passCounts.length === 4 ? m.passCounts : [count, 0, 0, 0];
        const passLocalIdx = [0, 0, 0, 0];

        for (let i = 0; i < count; i++) {
          const off = i * bpe;
          positions[i * 3] = dv.getInt16(off, true) * invPos;
          positions[i * 3 + 1] = dv.getInt16(off + 2, true) * invPos;
          positions[i * 3 + 2] = dv.getInt16(off + 4, true) * invPos;

          colors[i * 3] = dv.getUint8(off + 6) / 255;
          colors[i * 3 + 1] = dv.getUint8(off + 7) / 255;
          colors[i * 3 + 2] = dv.getUint8(off + 8) / 255;

          normals[i * 3] = dv.getInt8(off + 9) / 127;
          normals[i * 3 + 1] = dv.getInt8(off + 10) / 127;
          normals[i * 3 + 2] = dv.getInt8(off + 11) / 127;

          // Stored in half-mm units
          sizes[i] = (dv.getUint8(off + 12) * 0.5) / 1000.0;
          const pId = Math.min(3, Math.max(0, dv.getUint8(off + 13)));
          passIds[i] = pId;
          // Map each angle pass strictly into its own 0.25 timeline slice [0..0.25..0.50..0.75..1.00]
          const pTotal = Math.max(1, passCounts[pId] || 1);
          const localFrac = passLocalIdx[pId] / pTotal;
          passLocalIdx[pId]++;
          orders[i] = pId * 0.25 + localFrac * 0.245;
        }

        const pGeom = new THREE.BufferGeometry();
        pGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        pGeom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
        pGeom.setAttribute('aNormal', new THREE.BufferAttribute(normals, 3));
        pGeom.setAttribute('aRadius', new THREE.BufferAttribute(sizes, 1));
        pGeom.setAttribute('aPass', new THREE.BufferAttribute(passIds, 1));
        pGeom.setAttribute('aOrder', new THREE.BufferAttribute(orders, 1));

        const uniforms = {
          uProgress: { value: rtRef.current.progress },
          uPointScale: { value: h * 0.5 / Math.tan(THREE.MathUtils.degToRad(34 * 0.5)) * renderer.getPixelRatio() },
          uPassMask: { value: new THREE.Vector4(1, 1, 1, 1) },
          uBrushSize: { value: rtRef.current.brushSize },
        };
        uniformsRef.current = uniforms;

        const pMat = new THREE.ShaderMaterial({
          uniforms,
          vertexShader: /* glsl */ `
            attribute vec3 aColor;
            attribute vec3 aNormal;
            attribute float aRadius;
            attribute float aPass;
            attribute float aOrder;
            uniform float uProgress;
            uniform float uPointScale;
            uniform vec4 uPassMask;
            uniform float uBrushSize;
            varying vec3 vColor;
            varying float vKeep;
            varying float vShade;
            varying float vPop;

            void main() {
              float pMask = (aPass < 0.5) ? uPassMask.x :
                            (aPass < 1.5) ? uPassMask.y :
                            (aPass < 2.5) ? uPassMask.z : uPassMask.w;
              if (pMask < 0.5 || aOrder > uProgress) {
                vKeep = 0.0;
                gl_PointSize = 0.0;
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                return;
              }

              vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
              vec3 safeN = length(aNormal) > 0.001 ? normalize(aNormal) : vec3(0.0, 0.0, 1.0);
              vec3 nView = normalize(normalMatrix * safeN);
              // Gentle back-face culling so opposite side never bleeds through when orbiting!
              if (nView.z < -0.22) {
                vKeep = 0.0;
                gl_PointSize = 0.0;
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                return;
              }

              vKeep = 1.0;
              vColor = aColor;
              float ndl = dot(safeN, normalize(vec3(0.45, 0.72, 0.65)));
              float rim = pow(clamp(1.0 - max(nView.z, 0.0), 0.0, 1.0), 2.8);
              vShade = mix(0.88, 1.05, smoothstep(-0.35, 0.65, ndl)) + rim * 0.04;

              // Subtle brush pop-in during live rotating painting!
              float age = clamp((uProgress - aOrder) * 55.0, 0.0, 1.0);
              vPop = 0.65 + 0.35 * age;

              float worldDia = aRadius * 2.15 * uBrushSize * vPop;
              gl_PointSize = clamp(worldDia * uPointScale / max(0.25, -mvPos.z), 1.5, 42.0);
              gl_Position = projectionMatrix * mvPos;
            }
          `,
          fragmentShader: /* glsl */ `
            varying vec3 vColor;
            varying float vKeep;
            varying float vShade;
            varying float vPop;

            void main() {
              if (vKeep < 0.5) discard;
              vec2 d = gl_PointCoord - 0.5;
              float r = length(d);
              if (r > 0.5) discard;
              // Crisp painted gouache/marker round dab with subtle feathered rim
              float alpha = smoothstep(0.50, 0.42, r);
              if (alpha < 0.05) discard;
              gl_FragColor = vec4(clamp(vColor * vShade, 0.0, 1.0), 1.0);
            }
          `,
          depthTest: true,
          depthWrite: true,
        });

        pointsObj = new THREE.Points(pGeom, pMat);
        scene.add(pointsObj);

        // Build crisp 3D nanquim ink lineart polylines
        const segVerts: number[] = [];
        const segPass: number[] = [];
        for (const poly of inkJson) {
          const fl = poly.c;
          const nv = Math.floor(fl.length / 3);
          for (let i = 0; i < nv - 1; i++) {
            segVerts.push(
              fl[i * 3],
              fl[i * 3 + 1],
              fl[i * 3 + 2],
              fl[(i + 1) * 3],
              fl[(i + 1) * 3 + 1],
              fl[(i + 1) * 3 + 2]
            );
            segPass.push(poly.p, poly.p);
          }
        }
        const iGeom = new THREE.BufferGeometry();
        const passArr = new Float32Array(segPass);
        iGeom.setAttribute('position', new THREE.Float32BufferAttribute(segVerts, 3));
        iGeom.setAttribute('aPass', new THREE.BufferAttribute(passArr, 1));

        const iMat = new THREE.ShaderMaterial({
          uniforms: {
            uProgress: { value: rtRef.current.progress },
            uPassMask: { value: new THREE.Vector4(1, 1, 1, 1) },
          },
          vertexShader: /* glsl */ `
            attribute float aPass;
            uniform float uProgress;
            uniform vec4 uPassMask;
            varying float vVis;
            void main() {
              float pMask = (aPass < 0.5) ? uPassMask.x :
                            (aPass < 1.5) ? uPassMask.y :
                            (aPass < 2.5) ? uPassMask.z : uPassMask.w;
              // Draw each angle's ink lineart right after that angle's paint pass sweeps in!
              float passEnd = (aPass + 1.0) * 0.25 - 0.015;
              vVis = (pMask > 0.5 && uProgress >= passEnd) ? 1.0 : 0.0;
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mv;
            }
          `,
          fragmentShader: /* glsl */ `
            varying float vVis;
            void main() {
              if (vVis < 0.5) discard;
              gl_FragColor = vec4(0.085, 0.070, 0.080, 1.0);
            }
          `,
          depthTest: true,
          depthWrite: false,
        });
        inkObj = new THREE.LineSegments(iGeom, iMat);
        inkLinesRef.current = inkObj;
        scene.add(inkObj);

        setMeta(m);
        setProgress(0.0);
        setPlaying(true);
      } catch {
        if (!disposed) {
          setErrorMsg('Não foi possível carregar os traços 3D do Blender.');
        }
      }
    };
    loadAll();

    const onResize = () => {
      if (!container) return;
      const nw = Math.max(container.clientWidth, 1);
      const nh = Math.max(container.clientHeight, 1);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      if (uniformsRef.current) {
        uniformsRef.current.uPointScale.value =
          (nh * 0.5) / Math.tan(THREE.MathUtils.degToRad(34 * 0.5)) * renderer.getPixelRatio();
      }
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let raf = 0;
    let last = performance.now();
    const orbitTarget = new THREE.Vector3(0, 0.88, 0);

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const rt = rtRef.current;

      // Live ROTATE & PAINT choreography: camera orbits smoothly as each angle is painted!
      if (rt.playing) {
        const nextP = Math.min(1.0, rt.progress + dt * 0.125); // ~8s full 360° live painting
        rt.progress = nextP;
        if (uniformsRef.current) {
          uniformsRef.current.uProgress.value = nextP;
        }
        if (inkLinesRef.current) {
          const mat = inkLinesRef.current.material as THREE.ShaderMaterial;
          if (mat?.uniforms) mat.uniforms.uProgress.value = nextP;
        }
        setProgress(nextP);

        // Smooth camera angle synced to each of the 4 painted sides:
        //   0.00..0.25 -> Front (0°)
        //   0.25..0.50 -> Left Profile (-90°)
        //   0.50..0.75 -> Right Profile (+90°)
        //   0.75..1.00 -> Back (180°) then hero 3/4 finish!
        let yawRad = 0;
        if (nextP < 0.25) {
          yawRad = (nextP / 0.25) * -0.45;
        } else if (nextP < 0.5) {
          const t = (nextP - 0.25) / 0.25;
          yawRad = -0.45 + t * (-Math.PI * 0.55);
        } else if (nextP < 0.75) {
          const t = (nextP - 0.5) / 0.25;
          yawRad = -Math.PI * 0.55 + t * (Math.PI * 1.1);
        } else {
          const t = (nextP - 0.75) / 0.25;
          yawRad = Math.PI * 0.55 + t * (Math.PI * 0.5);
        }
        const dist = 2.75;
        const goalPos = new THREE.Vector3(
          Math.sin(yawRad) * dist,
          1.02 + Math.sin(nextP * Math.PI) * 0.12,
          Math.cos(yawRad) * dist
        );
        camera.position.lerp(goalPos, 1 - Math.exp(-5 * dt));
        controls.target.lerp(orbitTarget, 1 - Math.exp(-6 * dt));

        if (nextP >= 1.0) {
          rt.playing = false;
          setPlaying(false);
          setAutoSpin(true);
        }
      } else if (rt.autoSpin) {
        const offset = camera.position.clone().sub(controls.target);
        const angle = dt * 0.55;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const nx = offset.x * c + offset.z * s;
        const nz = -offset.x * s + offset.z * c;
        offset.x = nx;
        offset.z = nz;
        camera.position.copy(controls.target).add(offset);
      } else if (camGoalRef.current.active) {
        const k = 1 - Math.exp(-8 * dt);
        camera.position.lerp(camGoalRef.current.pos, k);
        controls.target.lerp(camGoalRef.current.target, k);
        if (
          camera.position.distanceTo(camGoalRef.current.pos) < 0.01 &&
          controls.target.distanceTo(camGoalRef.current.target) < 0.01
        ) {
          camGoalRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.removeEventListener('start', cancelAutoCam);
      controls.dispose();
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
      if (pointsObj) {
        pointsObj.geometry.dispose();
        (pointsObj.material as THREE.Material).dispose();
      }
      if (inkObj) {
        inkObj.geometry.dispose();
        (inkObj.material as THREE.Material).dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      uniformsRef.current = null;
      inkLinesRef.current = null;
    };
  }, []);

  const currentStageLabel =
    progress < 0.25
      ? 'Pintando Frente (0°)'
      : progress < 0.5
        ? 'Girando · Perfil Esq (−90°)'
        : progress < 0.75
          ? 'Girando · Perfil Dir (+90°)'
          : progress < 0.999
            ? 'Girando · Costas (180°)'
            : 'Pintura 360° Completa';

  return (
    <div className="relative flex-1 min-h-0 flex w-full overflow-hidden bg-[#23232e]">
      {/* 3D Painting Viewport */}
      <div className="relative flex-1 min-w-0 h-full overflow-hidden">
        <div ref={mountRef} className="w-full h-full" />

        {!meta && !errorMsg && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#23232e]/85 text-white text-[13px] font-medium">
            Carregando pintura 3D do Blender...
          </div>
        )}
        {errorMsg && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#23232e]/95 text-[#ffb4a2] text-[13px] px-6 text-center">
            {errorMsg}
          </div>
        )}

        {/* Top-left Quick Action Bar */}
        {meta && (
          <div className="absolute left-4 top-4 flex items-center gap-1.5 bg-[#1b1b24]/85 backdrop-blur-sm px-2.5 py-1.5 rounded-xl border border-white/10 text-white text-[11px]">
            <button
              type="button"
              onClick={startRotateAndPaint}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f45831] hover:bg-[#df4b26] font-semibold cursor-pointer"
            >
              <Paintbrush className="w-3.5 h-3.5" />
              <span>Girar e Pintar 360°</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setAutoSpin((v) => !v);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              {autoSpin ? (
                <Pause className="w-3 h-3 text-[#f45831]" />
              ) : (
                <Play className="w-3 h-3 text-[#f45831]" />
              )}
              <span>{autoSpin ? 'Parar' : 'Girar'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleFocus('front')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Resetar</span>
            </button>
          </div>
        )}

        {/* Bottom-left Dual Reference Sheet Cards (Front + Profile) */}
        {meta && showRefs && (
          <div className="absolute left-4 bottom-4 flex items-end gap-2 bg-white/95 rounded-xl p-1.5 border border-black/10 shadow-[0_10px_28px_rgba(0,0,0,0.35)]">
            <div className="flex flex-col items-center">
              <img
                src={meta.frontRefUrl}
                alt="Referência frontal usada no Blender"
                className="h-[118px] w-auto rounded-md bg-white"
              />
              <span className="text-[9px] font-semibold uppercase tracking-[0.05em] text-[#5c5a54] mt-1">
                Frente 0°
              </span>
            </div>
            <div className="flex flex-col items-center">
              <img
                src={meta.sideRefUrl}
                alt="Referência de perfil usada no Blender"
                className="h-[118px] w-auto rounded-md bg-white"
              />
              <span className="text-[9px] font-semibold uppercase tracking-[0.05em] text-[#5c5a54] mt-1">
                Perfil 90°
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowRefs(false)}
              title="Esconder referências"
              className="self-start p-1 text-[#726e67] hover:text-[#242420] cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {meta && !showRefs && (
          <button
            type="button"
            onClick={() => setShowRefs(true)}
            className="absolute left-4 bottom-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 text-[#242420] text-[11px] font-semibold shadow-lg cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5 text-[#f45831]" />
            <span>Mostrar Referências</span>
          </button>
        )}
      </div>

      {/* Single Right Inspector Panel */}
      <aside className="shrink-0 w-[290px] bg-white border-l border-[#e6e4de] h-full overflow-y-auto p-4 flex flex-col gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#f45831] mb-1">
            <Paintbrush className="w-3.5 h-3.5" />
            <span>Pintura 360° · Blender</span>
          </div>
          <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#242420]">
            Masculino · Girar e Pintar 3D
          </h2>
          <p className="text-[12px] text-[#6d6a63] mt-1 leading-snug">
            Só pinceladas Grease Pencil em espaço 3D girando por frente, perfis e costas — zero malha 3D ou primitivas.
          </p>
        </div>

        {/* Live Painting Scrubber */}
        {meta && (
          <section className="pt-3 border-t border-[#e6e4de]">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#242420] mb-1.5">
              <span>{currentStageLabel}</span>
              <span className="font-mono text-[#f45831]">{Math.round(progress * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.002}
              value={progress}
              onChange={(e) => {
                setPlaying(false);
                applyProgressImmediate(parseFloat(e.target.value));
              }}
              className="w-full accent-[#f45831] cursor-pointer"
            />
            <div className="mt-2">
              <div className="flex justify-between text-[11px] text-[#6d6a63] mb-1">
                <span>Tamanho do pincel</span>
                <span className="font-mono">{brushSize.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.45}
                step={0.02}
                value={brushSize}
                onChange={(e) => setBrushSize(parseFloat(e.target.value))}
                className="w-full accent-[#242420] cursor-pointer"
              />
            </div>
          </section>
        )}

        {/* 4 Rotating Angle Layers */}
        {meta && (
          <section className="pt-3 border-t border-[#e6e4de]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6d6a63] mb-2">
              <Layers className="w-3.5 h-3.5 text-[#f45831]" />
              <span>Camadas por Ângulo</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {PASS_LABELS.map((item) => {
                const on = passes[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => togglePass(item.id)}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-[9px] border text-[12px] cursor-pointer ${
                      on
                        ? 'border-[#e6e4de] bg-[#faf9f6] text-[#242420] font-medium'
                        : 'border-[#efede8] bg-white text-[#9c988f]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {on ? (
                        <Eye className="w-3.5 h-3.5 text-[#f45831]" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-[#b4b0a7]" />
                      )}
                      <span>{item.label}</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#78756e]">
                      {(meta.passCounts[item.id] ?? 0).toLocaleString('pt-BR')}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setShowInk((v) => !v)}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded-[9px] border text-[12px] cursor-pointer ${
                  showInk
                    ? 'border-[#e6e4de] bg-[#faf9f6] text-[#242420] font-medium'
                    : 'border-[#efede8] bg-white text-[#9c988f]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {showInk ? (
                    <Eye className="w-3.5 h-3.5 text-[#f45831]" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-[#b4b0a7]" />
                  )}
                  <span>Nanquim 3D (contorno)</span>
                </span>
                <span className="font-mono text-[10px] text-[#78756e]">
                  {meta.inkStrokeCount.toLocaleString('pt-BR')}
                </span>
              </button>
            </div>
          </section>
        )}

        {/* Camera Presets */}
        <section className="pt-3 border-t border-[#e6e4de]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6d6a63] mb-2">
            <User className="w-3.5 h-3.5 text-[#f45831]" />
            <span>Enquadramento</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['front', 'Frente'],
                ['side', 'Perfil'],
                ['threeQuarter', '3/4'],
                ['back', 'Costas'],
                ['face', 'Rosto'],
                ['feet', 'Tênis'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleFocus(id)}
                className={choiceBtn(focus === id)}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* Honest Summary */}
        {meta && (
          <section className="pt-3 border-t border-[#e6e4de] text-[12px] text-[#5c5952] space-y-1">
            <div className="flex justify-between">
              <span>Malhas 3D na cena</span>
              <span className="font-mono font-semibold text-[#242420]">{meta.meshCount}</span>
            </div>
            <div className="flex justify-between">
              <span>Pinceladas 3D</span>
              <span className="font-mono font-semibold text-[#242420]">
                {meta.strokeCount.toLocaleString('pt-BR')}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Traços de nanquim</span>
              <span className="font-mono font-semibold text-[#242420]">
                {meta.inkStrokeCount.toLocaleString('pt-BR')}
              </span>
            </div>
            <p className="text-[11px] text-[#726e67] pt-1.5 leading-snug">
              A folha só tem frente e perfil; as costas foram pintadas com as cores reais do cabelo, blazer, calça e tênis sem espelhar o rosto.
            </p>
          </section>
        )}

        {/* Download .blend */}
        {meta && (
          <div className="mt-auto pt-2">
            <a
              href={meta.blendUrl}
              download="masculino-pintura-3d.blend"
              className="w-full inline-flex items-center justify-center gap-2 h-10 rounded-xl bg-[#242420] text-white text-[13px] font-semibold hover:bg-[#3f3e38] transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Baixar arquivo .blend</span>
            </a>
          </div>
        )}
      </aside>
    </div>
  );
};
