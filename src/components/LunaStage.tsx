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
  Search,
  Sparkles,
  User,
} from 'lucide-react';
import { YouTubeMotionPanel } from './YouTubeMotionPanel';
import {
  type LunaAction,
  type LunaAvatarHandle,
  type LunaBagHandle,
  type LunaFocus,
  type LunaHair,
  type LunaJacketHandle,
  type LunaOutfit,
  type LunaRigHandle,
  type LunaSleevesHandle,
  type LunaStyle,
  compileLunaCmuClip,
  createLunaJacket,
  createLunaPunchBag,
  createLunaRig,
  createLunaSleeves,
  exportLunaBvh,
  loadLunaActions,
  loadLunaAvatar,
} from '../engine/lunaNativeEngine';
import {
  type LunaModularSceneHandle,
  buildStylizedModularLuna,
} from '../engine/lunaModularShader';
import {
  type CmuCatalogEntry,
  type UniversalClip,
  fetchAndRetargetCmuFbx,
  loadUniversalCmuCatalog,
} from '../engine/universalSkeleton';
import type { StudioTab } from './ExperimentsStage';

interface LunaStageProps {
  studioTab: StudioTab;
  onStudioTabChange?: (tab: StudioTab) => void;
  modeRequest?: { mode: string; token: number } | null;
  captureRef?: React.MutableRefObject<(() => void) | null>;
  onOpenAriaZipper?: () => void;
  onModeChange?: (mode: string) => void;
  defaultRenderMode?: 'pigment' | 'blender';
}

interface LunaVisualState {
  hair: LunaHair;
  outfit: LunaOutfit;
  hairColor: string;
  outfitColor: string;
  smile: number;
  blink: number;
  talk: number;
  gaze: number;
  grip: number;
  fingers: [number, number, number, number, number] | null;
  height: number;
  angles: Record<number, number>;
}

const DEFAULT_VISUAL: LunaVisualState = {
  hair: 'long',
  outfit: 'sport',
  hairColor: '',
  outfitColor: '',
  smile: 0,
  blink: 0,
  talk: 0,
  gaze: 0,
  grip: 0,
  fingers: null,
  height: 1,
  angles: {},
};

const FINGER_LABELS = ['Polegar', 'Indicador', 'Médio', 'Anelar', 'Mindinho'] as const;
const HAND_PRESETS: Array<{ id: string; label: string; values: [number, number, number, number, number] | null }> = [
  { id: 'auto', label: 'Auto', values: null },
  { id: 'open', label: 'Aberta', values: [0, 0, 0, 0, 0] },
  { id: 'relax', label: 'Relaxada', values: [0.18, 0.22, 0.28, 0.34, 0.4] },
  { id: 'pinch', label: 'Pinça', values: [0.62, 0.72, 0.88, 0.94, 0.98] },
  { id: 'fist', label: 'Punho', values: [0.92, 0.96, 0.96, 0.96, 0.96] },
];

const OUTFIT_SWATCHES = ['#292937', '#596ea1', '#9aa98d', '#ca5947', '#e1b980'] as const;
const HAIR_SWATCHES = ['#edb365', '#734538', '#27232d', '#b45269', '#9486b0'] as const;
const STORAGE_KEY = 'space-painted.visual.Luna';

const choiceClass = (active: boolean) =>
  `py-2 px-2.5 rounded-[10px] border text-[13px] font-medium cursor-pointer ${
    active
      ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e] font-semibold'
      : 'border-[#e6e4de] bg-white text-[#242420] hover:bg-[#f4f3ee]'
  }`;

export const LunaStage: React.FC<LunaStageProps> = ({
  studioTab,
  onStudioTabChange,
  modeRequest,
  captureRef,
  onOpenAriaZipper,
  onModeChange,
  defaultRenderMode = 'pigment',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<LunaRigHandle | null>(null);
  const avatarRef = useRef<LunaAvatarHandle | null>(null);
  const actionsRef = useRef<LunaAction[]>([]);
  const frameFnRef = useRef<((f: LunaFocus) => void) | null>(null);
  const frameFeetFnRef = useRef<(() => void) | null>(null);
  const captureFnRef = useRef<(() => void) | null>(null);
  const sampleFnRef = useRef<((t: number, action: LunaAction) => unknown) | null>(null);
  const lastModeTokenRef = useRef<number>(modeRequest?.token ?? 0);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actions, setActions] = useState<LunaAction[]>([]);
  const [jointNames, setJointNames] = useState<string[]>([]);

  const [mode, setModeState] = useState<string>(modeRequest?.mode ?? 'idle');
  const [style, setStyle] = useState<LunaStyle>('anime');
  const [focus, setFocus] = useState<LunaFocus>(modeRequest?.mode === 'zip' ? 'zip' : 'full');
  const [playing, setPlaying] = useState<boolean>(modeRequest?.mode !== 'rest');
  const [speed, setSpeed] = useState<number>(1);
  const [phase, setPhase] = useState<number>(0);
  const [spin, setSpin] = useState<boolean>(false);
  const [skeleton, setSkeleton] = useState<boolean>(false);
  const [weights, setWeights] = useState<boolean>(false);
  const [selectedJoint, setSelectedJoint] = useState<number>(1);
  const [paintFlow, setPaintFlow] = useState<number>(0.6);
  const [savedNotice, setSavedNotice] = useState<string>('');
  const [renderMode, setRenderMode] = useState<'pigment' | 'blender'>(defaultRenderMode);
  const [blenderReady, setBlenderReady] = useState<boolean>(false);
  const [shoesOn, setShoesOn] = useState<boolean>(true);
  const [clothesOn, setClothesOn] = useState<boolean>(true);

  // Punch controls
  const [leftHand, setLeftHand] = useState<boolean>(false);
  const [force, setForce] = useState<number>(1);
  const [twist, setTwist] = useState<number>(1);
  const [heel, setHeel] = useState<number>(1);
  const [bagVisible, setBagVisible] = useState<boolean>(true);

  const [visual, setVisual] = useState<LunaVisualState>(DEFAULT_VISUAL);

  // CMU-FBX live catalog search (2,548 motions directly from Hugging Face)
  const [cmuCatalog, setCmuCatalog] = useState<CmuCatalogEntry[] | null>(null);
  const [cmuSearch, setCmuSearch] = useState<string>('');
  const [cmuLoadingFile, setCmuLoadingFile] = useState<string | null>(null);
  const [cmuError, setCmuError] = useState<string | null>(null);

  // Mutable ref read inside the 60fps animation loop (zero React re-renders per frame)
  const runtimeRef = useRef({
    mode: modeRequest?.mode ?? 'idle',
    style: 'anime' as LunaStyle,
    focus: (modeRequest?.mode === 'zip' ? 'zip' : 'full') as LunaFocus,
    playing: modeRequest?.mode !== 'rest',
    speed: 1,
    phase: 0,
    spin: false,
    skeleton: false,
    weights: false,
    selectedJoint: 1,
    paintFlow: 0.6,
    leftHand: false,
    force: 1,
    twist: 1,
    heel: 1,
    bagVisible: true,
    visual: DEFAULT_VISUAL,
    renderMode: defaultRenderMode as 'pigment' | 'blender',
    shoesOn: true,
    clothesOn: true,
  });

  useEffect(() => {
    runtimeRef.current = {
      mode,
      style,
      focus,
      playing,
      speed,
      phase: runtimeRef.current.phase,
      spin,
      skeleton,
      weights,
      selectedJoint,
      paintFlow,
      leftHand,
      force,
      twist,
      heel,
      bagVisible,
      visual,
      renderMode,
      shoesOn,
      clothesOn,
    };
  }, [mode, style, focus, playing, speed, spin, skeleton, weights, selectedJoint, paintFlow, leftHand, force, twist, heel, bagVisible, visual, renderMode, shoesOn, clothesOn]);

  useEffect(() => {
    onModeChange?.(mode);
  }, [mode, onModeChange]);

  const setMode = (next: string) => {
    setModeState(next);
    runtimeRef.current.mode = next;
    runtimeRef.current.phase = 0;
    setPhase(0);
    const shouldPlay = next !== 'rest';
    setPlaying(shouldPlay);
    runtimeRef.current.playing = shouldPlay;
    if (next === 'zip') {
      setSpin(false);
      runtimeRef.current.spin = false;
      setFocus('zip');
      runtimeRef.current.focus = 'zip';
      frameFnRef.current?.('zip');
    } else {
      setFocus('full');
      runtimeRef.current.focus = 'full';
      frameFnRef.current?.('full');
    }
  };

  useEffect(() => {
    if (modeRequest && modeRequest.token !== lastModeTokenRef.current) {
      lastModeTokenRef.current = modeRequest.token;
      setMode(modeRequest.mode);
    }
  }, [modeRequest]);

  useEffect(() => {
    if (cmuSearch.trim().length < 2 || cmuCatalog !== null) return;
    let alive = true;
    loadUniversalCmuCatalog()
      .then((entries) => {
        if (alive) setCmuCatalog(entries);
      })
      .catch(() => {
        if (alive) setCmuCatalog([]);
      });
    return () => {
      alive = false;
    };
  }, [cmuSearch, cmuCatalog]);

  useEffect(() => {
    if (captureRef) {
      captureRef.current = () => captureFnRef.current?.();
      return () => {
        captureRef.current = null;
      };
    }
    return undefined;
  }, [captureRef]);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return undefined;
    let disposed = false;
    let rafId = 0;

    const scene = new THREE.Scene();
    const actors = new THREE.Group();
    scene.add(actors);

    const rig = createLunaRig();
    rigRef.current = rig;
    setJointNames([...rig.names]);

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
    const renderer = createSafeWebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    if (!renderer) {
      setLoading(false);
      setErrorMsg('Não foi possível inicializar o contexto WebGL neste navegador.');
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    const onContextLost = (e: Event) => e.preventDefault();
    canvas.addEventListener('webglcontextlost', onContextLost, false);
    host.appendChild(canvas);

    // Soft 3-point studio lighting for the watertight Blender .GLB mesh
    const hemiLight = new THREE.HemisphereLight(0xf6f3ec, 0x3b3d4c, 1.38);
    const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.22);
    keyLight.position.set(2.2, 3.0, 2.8);
    const rimLight = new THREE.DirectionalLight(0xcddaff, 0.85);
    rimLight.position.set(-1.5, 2.2, -2.6);
    scene.add(hemiLight, keyLight, rimLight);

    const orbit = new OrbitControls(camera, canvas);
    orbit.minZoom = 0.55;
    orbit.maxZoom = 8;
    orbit.maxPolarAngle = Math.PI * 0.85;
    orbit.enablePan = true;

    // Subtle dark-studio stage floor ring (matches ExperimentsStage dark #22222c world)
    const floorGeom = new THREE.PlaneGeometry(2.2, 2.2);
    const floorMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;void main(){
        float r=length(v);
        float shadow=.36*exp(-dot(v*vec2(3.,4.8),v*vec2(3.,4.8)));
        float edge=1.-smoothstep(.001,.001+fwidth(r),abs(r-.65));
        float line=1.-smoothstep(.0005,.0005+fwidth(r),abs(r-.69));
        gl_FragColor=vec4(vec3(0.05,0.05,0.08),shadow) + vec4(vec3(0.95,0.92,0.88), .22*edge + .08*line);
      }`,
    });
    const floor = new THREE.Mesh(floorGeom, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.006;
    scene.add(floor);

    const bonesGeom = new THREE.BufferGeometry();
    const bonesMat = new THREE.LineBasicMaterial({ color: 0x16b6c4, depthTest: false, transparent: true });
    bonesGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 2 * rig.names.length), 3));
    const bones = new THREE.LineSegments(bonesGeom, bonesMat);
    bones.frustumCulled = false;
    bones.renderOrder = 8;
    actors.add(bones);

    const dotsGeom = new THREE.BufferGeometry();
    const dotsMat = new THREE.PointsMaterial({ size: 6, sizeAttenuation: false, color: 0xf45831, depthTest: false, transparent: true });
    dotsGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * rig.names.length), 3));
    const dots = new THREE.Points(dotsGeom, dotsMat);
    dots.frustumCulled = false;
    dots.renderOrder = 9;
    actors.add(dots);

    const bag: LunaBagHandle = createLunaPunchBag(actors);
    bag.points.visible = false;

    let avatar: LunaAvatarHandle | null = null;
    let modular: LunaModularSceneHandle | null = null;
    let blinkClock = 0;
    let coat: LunaJacketHandle | null = null;
    let sleeves: LunaSleevesHandle | null = null;
    let zipPath: unknown = null;
    let sizeKey = '';

    const tmpVec = new THREE.Vector3();
    const tmpDelta = new THREE.Matrix4();
    const tmpTransA = new THREE.Matrix4();
    const tmpRotZ = new THREE.Matrix4();
    const tmpTransB = new THREE.Matrix4();
    const tmpInvWorld = new THREE.Matrix4();

    const frame = (view: LunaFocus = 'full') => {
      const rt = runtimeRef.current;
      rt.focus = view;
      setFocus(view);
      const isPunch = rt.mode === 'punch';
      const side = rt.leftHand ? 1 : -1;
      orbit.target.set(0, 0.78 * rt.visual.height, isPunch ? 0.31 : 0);
      camera.zoom = 1;
      const angle = isPunch ? side * 1.38 : -0.38;
      camera.position.set(Math.sin(angle) * 4, 1.36, Math.cos(angle) * 4 + orbit.target.z);
      if (view === 'zip' || view === 'zipDetail') {
        const close = view === 'zipDetail';
        orbit.target.set(0, (close ? 1.161 : 1.246) * rt.visual.height, 0.035);
        camera.position.set(close ? 1.38 : 0.72, 1.59, 4.2);
        camera.zoom = (close ? 3.18 : 2.04) / Math.max(1, rt.visual.height);
      } else if (view === 'face') {
        orbit.target.set(0, 1.49 * rt.visual.height, 0);
        camera.position.set(-1, 1.62, 4);
        camera.zoom = 2.85;
      } else if (view === 'hand') {
        orbit.target.set(0, 1.23 * rt.visual.height, isPunch ? 0.32 : 0);
        camera.position.set(side * 4, 1.8, -0.44);
        camera.zoom = 1.9;
      } else if (view === 'back') {
        camera.position.set(0, 1.24, -4);
      } else if (view === 'front') {
        camera.position.set(0, 1, 4);
      }
      orbit.update();
      camera.updateProjectionMatrix();
    };
    frameFnRef.current = frame;

    frameFeetFnRef.current = () => {
      const rt = runtimeRef.current;
      orbit.target.set(0, 0.10 * rt.visual.height, 0.02);
      camera.position.set(0.32, 0.28, 3.8);
      camera.zoom = 4.2;
      orbit.update();
      camera.updateProjectionMatrix();
    };

    const samplePose = (t: number, action: LunaAction) => {
      const rt = runtimeRef.current;
      if (rt.mode === 'zip') {
        zipPath = rig.pose('zip', t);
        return zipPath;
      }
      const autoFist = action.id.startsWith('Punch') || action.category === 'Combate';
      rig.pose(action.apply ? 'clip' : rt.mode, t, {
        left: rt.leftHand,
        twist: rt.twist,
        heel: rt.heel,
        force: rt.force,
        clip: action.apply,
        grip: autoFist ? Math.max(0.88, rt.visual.grip) : rt.visual.grip,
        fingers: rt.visual.fingers,
        clipCategory: action.category ?? '',
        clipName: action.name ?? '',
      });

      for (const [key, degrees] of Object.entries(rt.visual.angles)) {
        if (!degrees) continue;
        const j = Number(key);
        const pivot = rig.pivots[j];
        const world = rig.matrices[j];
        tmpDelta
          .copy(world)
          .multiply(tmpTransA.makeTranslation(pivot.x, pivot.y, pivot.z))
          .multiply(tmpRotZ.makeRotationZ((degrees * Math.PI) / 180))
          .multiply(tmpTransB.makeTranslation(-pivot.x, -pivot.y, -pivot.z))
          .multiply(tmpInvWorld.copy(world).invert());
        for (let i = 0; i < rig.matrices.length; i++) {
          let parent = i;
          while (parent >= 0 && parent !== j) parent = rig.hierarchy[parent];
          if (parent === j) rig.matrices[i].premultiply(tmpDelta);
        }
      }
      return null;
    };
    sampleFnRef.current = samplePose;

    const capturePng = () => {
      const image = document.createElement('canvas');
      image.width = canvas.width;
      image.height = canvas.height;
      const ctx = image.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#22222c';
      ctx.fillRect(0, 0, image.width, image.height);
      ctx.drawImage(canvas, 0, 0);
      const a = document.createElement('a');
      a.download = `Luna-${runtimeRef.current.mode}.png`;
      a.href = image.toDataURL('image/png');
      a.click();
    };
    captureFnRef.current = capturePng;

    const activeAction = (): LunaAction => {
      const list = actionsRef.current;
      return list.find((a) => a.id === runtimeRef.current.mode) ?? list[0] ?? { id: 'idle', name: 'Respirar', duration: 4 };
    };

    const resize = () => {
      const rt = runtimeRef.current;
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (width <= 0 || height <= 0) return;
      const pixel = rt.style === 'pixel';
      const ratio = pixel ? Math.min(0.55, 210 / height) : Math.min(window.devicePixelRatio || 1, 2);
      const key = `${width},${height},${ratio},${rt.visual.height},${rt.focus}`;
      if (sizeKey !== key) {
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height, false);
        canvas.style.imageRendering = pixel ? 'pixelated' : 'auto';
        const h =
          Math.max(2.18, (1.42 * height) / width) +
          (rt.focus === 'face' || rt.focus === 'hand' ? 0 : Math.max(0, rt.visual.height - 1) * 3.45);
        camera.top = h / 2;
        camera.bottom = -h / 2;
        camera.right = (h * width) / height / 2;
        camera.left = -camera.right;
        camera.updateProjectionMatrix();
        sizeKey = key;
      }
    };

    let lastTime = 0;
    let lastHudSync = 0;
    const tick = (now: number) => {
      if (disposed) return;
      const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : 0;
      lastTime = now;

      if (avatar) {
        const rt = runtimeRef.current;
        const action = activeAction();
        if (rt.playing) {
          rt.phase = (rt.phase + (rt.speed * dt) / Math.max(0.1, action.duration)) % 1;
        }
        if (rt.spin) {
          camera.position.sub(orbit.target).applyAxisAngle(camera.up, dt * 0.64).add(orbit.target);
        }
        actors.scale.y = rt.visual.height;
        resize();

        const scale = (canvas.height * camera.zoom) / Math.max(0.001, camera.top - camera.bottom);
        const t = rt.style === 'pixel' ? Math.floor(rt.phase * 16) / 16 : rt.phase;
        samplePose(t, action);

        const showBlender = rt.renderMode === 'blender' && modular !== null;
        if (modular) {
          modular.root.visible = showBlender;
          modular.root.scale.y = rt.visual.height;
          if (showBlender) {
            blinkClock += dt;
            const bc = blinkClock % 4.2;
            const autoBlink = bc > 4.02 ? Math.sin(((bc - 4.02) / 0.18) * Math.PI) : 0;
            const effBlink = Math.max(rt.visual.blink, autoBlink);

            const bodyPart = modular.parts.Body_Base;
            const topPart = modular.parts.Top_Sport;
            const shortsPart = modular.parts.Shorts_Sport;
            const shoesPart = modular.parts.Shoes_Sneakers;
            const hairBasePart = modular.parts.Hair_Base;
            const hairPonyPart = modular.parts.Hair_Ponytail;

            if (bodyPart) {
              bodyPart.uniforms.uBlink.value = effBlink;
              bodyPart.uniforms.uGaze.value = rt.visual.gaze;
              bodyPart.uniforms.uSmile.value = rt.visual.smile;
              bodyPart.uniforms.uTalk.value = rt.visual.talk;
            }
            modular.mouthCavity.visible = rt.visual.talk > 0.05;

            if (shoesPart) shoesPart.mesh.visible = rt.shoesOn;
            if (topPart) topPart.mesh.visible = rt.clothesOn;
            if (shortsPart) shortsPart.mesh.visible = rt.clothesOn;

            // Live outfit style & color swap (preserving baked folds!)
            const customOutfitHex = rt.visual.outfitColor;
            if (topPart && shortsPart) {
              if (rt.visual.outfit === 'sport') {
                if (customOutfitHex) {
                  topPart.uniforms.uUseTint.value = 1;
                  topPart.uniforms.uTint.value.set(customOutfitHex);
                  shortsPart.uniforms.uUseTint.value = 1;
                  shortsPart.uniforms.uTint.value.set(customOutfitHex);
                } else {
                  topPart.uniforms.uUseTint.value = 0;
                  shortsPart.uniforms.uUseTint.value = 0;
                }
              } else if (rt.visual.outfit === 'mono') {
                const colHex = customOutfitHex || '#2f3f7a';
                topPart.uniforms.uUseTint.value = 1;
                topPart.uniforms.uTint.value.set(colHex);
                shortsPart.uniforms.uUseTint.value = 1;
                shortsPart.uniforms.uTint.value.set(colHex);
              } else {
                topPart.uniforms.uUseTint.value = 1;
                topPart.uniforms.uTint.value.set(customOutfitHex || '#cf3a2e');
                shortsPart.uniforms.uUseTint.value = 1;
                shortsPart.uniforms.uTint.value.set('#222430');
              }
            }

            // Live removable hair + tinting (keeps black hair tie!)
            if (hairBasePart) {
              hairBasePart.mesh.visible = rt.visual.hair !== 'none';
              if (rt.visual.hairColor) {
                hairBasePart.uniforms.uUseTint.value = 1;
                hairBasePart.uniforms.uTint.value.set(rt.visual.hairColor);
              } else {
                hairBasePart.uniforms.uUseTint.value = 0;
              }
            }
            if (hairPonyPart) {
              hairPonyPart.mesh.visible = rt.visual.hair === 'long';
              if (rt.visual.hairColor) {
                hairPonyPart.uniforms.uUseTint.value = 1;
                hairPonyPart.uniforms.uTint.value.set(rt.visual.hairColor);
              } else {
                hairPonyPart.uniforms.uUseTint.value = 0;
              }
            }
          }
        }
        avatar.object.visible = !showBlender;

        const dressing = !showBlender && rt.mode === 'zip';
        if (dressing && !coat) {
          coat = createLunaJacket(rig);
          sleeves = createLunaSleeves(rig);
          actors.add(coat.object, sleeves.object);
        }
        if (coat && sleeves) {
          coat.object.visible = dressing;
          sleeves.object.visible = dressing;
          if (dressing && zipPath) {
            coat.update(zipPath);
            sleeves.update(zipPath);
          }
        }

        const blinkAuto = dressing
          ? Math.max(...[0.096, 0.477, 0.862].map((p) => 1 - Math.abs(t - p) * 62))
          : 1 - Math.abs(t - 0.84) * 48;

        if (!showBlender) {
          avatar.update({
            ...rt.visual,
            mode: rt.mode,
            scale,
            selected: rt.skeleton && rt.weights ? rt.selectedJoint : -1,
            blink: Math.max(rt.visual.blink, blinkAuto, 0),
            paintFlow: rt.paintFlow,
            dt,
          });
        }

        bag.points.visible = !showBlender && rt.mode === 'punch' && rt.bagVisible;
        if (bag.points.visible) {
          const wristIdx = rt.leftHand ? 8 : 5;
          tmpVec.copy(rig.pivots[wristIdx]).applyMatrix4(rig.matrices[wristIdx]);
          bag.points.position.x = rt.leftHand ? 0.24 : 0;
          const bagMat = bag.points.material as THREE.ShaderMaterial;
          bagMat.uniforms.scale.value = scale;
          bag.update(t, Math.max(0, tmpVec.z + 0.10125 - 0.58), rt.force);
        }

        bones.visible = !showBlender && rt.skeleton;
        dots.visible = !showBlender && rt.skeleton;
        if (rt.skeleton) {
          const posAttr = dotsGeom.getAttribute('position') as THREE.BufferAttribute;
          const boneAttr = bonesGeom.getAttribute('position') as THREE.BufferAttribute;
          let k = 0;
          for (let i = 0; i < rig.pivots.length; i++) {
            tmpVec.copy(rig.pivots[i]).applyMatrix4(rig.matrices[i]);
            posAttr.setXYZ(i, tmpVec.x, tmpVec.y, tmpVec.z);
            const p = rig.hierarchy[i];
            if (p >= 0) {
              boneAttr.setXYZ(k++, tmpVec.x, tmpVec.y, tmpVec.z);
              tmpVec.copy(rig.pivots[p]).applyMatrix4(rig.matrices[p]);
              boneAttr.setXYZ(k++, tmpVec.x, tmpVec.y, tmpVec.z);
            }
          }
          bonesGeom.setDrawRange(0, k);
          dotsGeom.setDrawRange(0, rig.pivots.length);
          posAttr.needsUpdate = true;
          boneAttr.needsUpdate = true;
        }

        orbit.update();
        renderer.render(scene, camera);

        if (now - lastHudSync >= 85) {
          lastHudSync = now;
          setPhase(rt.phase);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    (async () => {
      try {
        setLoading(true);
        setErrorMsg(null);
        const [loadedAvatar, loadedActions] = await Promise.all([
          loadLunaAvatar(rig),
          loadLunaActions(rig),
        ]);
        if (disposed) {
          loadedAvatar.dispose();
          return;
        }
        avatar = loadedAvatar;
        avatarRef.current = loadedAvatar;
        actors.add(avatar.object);
        actionsRef.current = loadedActions;
        setActions(loadedActions);
        resize();
        frame(runtimeRef.current.mode === 'zip' ? 'zip' : 'full');
        setLoading(false);
        rafId = requestAnimationFrame(tick);

        // Load crisp 6-part modular Blender 4.2 .GLB with stylized anime cel + ink outline shader
        const gltfLoader = new GLTFLoader();
        gltfLoader.load(
          '/assets/experiments/luna-modular-blender.glb',
          (gltf) => {
            if (disposed) return;
            const built = buildStylizedModularLuna(gltf.scene);
            built.root.visible = runtimeRef.current.renderMode === 'blender';
            modular = built;
            scene.add(built.root);
            setBlenderReady(true);
          },
          undefined,
          () => {
            // Optional artifact; pigment rig continues unaffected
          }
        );
      } catch (err) {
        if (!disposed) {
          setErrorMsg(err instanceof Error ? err.message : 'Erro ao carregar Luna.');
          setLoading(false);
        }
      }
    })();

    const onResize = () => resize();
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      orbit.dispose();
      avatarRef.current = null;
      avatar?.dispose();
      if (modular) {
        modular.dispose();
        modular = null;
      }
      floorGeom.dispose();
      floorMat.dispose();
      bonesGeom.dispose();
      bonesMat.dispose();
      dotsGeom.dispose();
      dotsMat.dispose();
      renderer.dispose();
      if (canvas.parentElement === host) host.removeChild(canvas);
    };
  }, []);

  const currentAction = actions.find((a) => a.id === mode) ?? actions[0] ?? { id: 'idle', name: 'Respirar', duration: 4 };
  const isZip = mode === 'zip';
  const isPunch = mode === 'punch';
  const cmuList = actions.filter((a) => a.cmu);
  const quatList = actions.filter((a) => a.apply && !a.cmu);
  const baseMotionButtons = actions.filter((a) => !a.apply && a.id !== 'rest' && a.id !== 'zip');

  const filteredCatalog =
    cmuSearch.trim().length >= 2 && cmuCatalog
      ? cmuCatalog
          .filter((entry) => {
            const q = cmuSearch.trim().toLowerCase();
            return entry.description.toLowerCase().includes(q) || entry.file.toLowerCase().includes(q);
          })
          .slice(0, 6)
      : [];

  const handleSelectCatalogEntry = async (entry: CmuCatalogEntry) => {
    const rig = rigRef.current;
    if (!rig) return;
    setCmuError(null);
    setCmuLoadingFile(entry.file);
    try {
      const clip = await fetchAndRetargetCmuFbx(entry.file, entry.description, true);
      const compiled = compileLunaCmuClip(clip.raw, rig, clip.rootScaleMeters);
      const nextList = actionsRef.current.some((a) => a.id === compiled.id)
        ? actionsRef.current.map((a) => (a.id === compiled.id ? compiled : a))
        : [...actionsRef.current, compiled];
      actionsRef.current = nextList;
      setActions(nextList);
      setCmuLoadingFile(null);
      setMode(compiled.id);
    } catch (err) {
      setCmuLoadingFile(null);
      setCmuError(err instanceof Error ? err.message : 'Falha ao carregar clipe CMU-FBX.');
    }
  };

  const handleApplyYouTubeClip = (clip: UniversalClip) => {
    const rig = rigRef.current;
    if (!rig) return;
    const compiled = compileLunaCmuClip(clip.raw, rig, clip.rootScaleMeters);
    const nextList = actionsRef.current.some((a) => a.id === compiled.id)
      ? actionsRef.current.map((a) => (a.id === compiled.id ? compiled : a))
      : [...actionsRef.current, compiled];
    actionsRef.current = nextList;
    setActions(nextList);
    setMode(compiled.id);
  };

  const handleExportBvh = () => {
    const rig = rigRef.current;
    const sampleFn = sampleFnRef.current;
    if (!rig || !sampleFn) return;
    const data = exportLunaBvh(rig, currentAction, (t) => {
      sampleFn(t, currentAction);
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
    a.download = `Luna-${currentAction.id}.bvh`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const handleResetAll = () => {
    setVisual(DEFAULT_VISUAL);
    setSkeleton(false);
    setWeights(false);
    setSpin(false);
    setStyle('anime');
    setHeel(1);
    setForce(1);
    setTwist(1);
    setBagVisible(true);
    setLeftHand(false);
    setSpeed(1);
    setPaintFlow(0.6);
    setSavedNotice('');
    avatarRef.current?.resetLag();
    setMode('idle');
  };

  const handleSaveVisual = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(visual));
      setSavedNotice('Visual salvo neste navegador.');
    } catch {
      setSavedNotice('Não foi possível salvar.');
    }
  };

  const handleRestoreVisual = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setVisual({ ...DEFAULT_VISUAL, ...(JSON.parse(raw) as Partial<LunaVisualState>) });
        setSavedNotice('Visual recuperado.');
      } else {
        setSavedNotice('Nenhum visual salvo.');
      }
    } catch {
      setSavedNotice('Falha ao recuperar visual.');
    }
  };

  const renderSlider = (label: string, value: number, min: number, max: number, onChange: (val: number) => void, suffix = '%') => (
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

  const renderSwatches = (value: string, list: readonly string[], onChange: (hex: string) => void) => (
    <div className="flex items-center gap-2 flex-wrap pt-1">
      <button
        type="button"
        title="Cor original"
        aria-label="Cor original"
        onClick={() => onChange('')}
        className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
          value === '' ? 'border-[#f45831] scale-110' : 'border-[#d9d5cb]'
        }`}
        style={{ background: 'linear-gradient(135deg, #fff 46%, #c25944 47% 53%, #fff 54%)' }}
      />
      {list.map((hex) => (
        <button
          key={hex}
          type="button"
          title={hex}
          aria-label={hex}
          onClick={() => onChange(hex)}
          className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
            value === hex ? 'border-[#f45831] scale-110' : 'border-black/15'
          }`}
          style={{ backgroundColor: hex }}
        />
      ))}
      <input
        type="color"
        aria-label="Cor personalizada"
        value={value || list[0]}
        onChange={(e) => onChange(e.target.value)}
        className="w-6 h-6 rounded-full overflow-hidden border border-[#d9d5cb] cursor-pointer p-0 bg-transparent"
      />
    </div>
  );

  const cycleSpeed = () => {
    setSpeed((prev) => (prev === 1 ? 0.5 : prev === 0.5 ? 0.25 : prev === 0.25 ? 1.5 : prev === 1.5 ? 2 : 1));
  };

  const watchZipper = () => {
    onStudioTabChange?.('animacao');
    setMode('zip');
  };

  return (
    <div id="luna-stage-root" className="relative flex-1 min-h-0 w-full flex flex-col md:flex-row overflow-hidden bg-[#22222c]">
      {/* 3D VIEWPORT */}
      <section className="relative flex-1 min-w-0 min-h-[52dvh] md:min-h-0 overflow-hidden bg-[#22222c]">
        <div ref={mountRef} className="absolute inset-0" />

        {/* Quiet Editorial Label + Compact Render Toggle (Top-Left) */}
        <div className="absolute top-5 left-6 z-10 flex flex-col items-start gap-2.5">
          <div className="pointer-events-none">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white/65">
              <span className="inline-block w-[7px] h-[7px] rounded-full bg-[#f45831]" />
              <span>{renderMode === 'blender' ? 'Modular Anime · Blender 4.2' : 'Estudo 01 · Space Painted'}</span>
            </div>
            <h1 className="text-[40px] lg:text-[54px] font-medium leading-[1.05] tracking-[-0.06em] text-white/95 mt-1">
              Luna
            </h1>
          </div>
          <div className="inline-flex items-center gap-1 rounded-xl bg-white/95 p-1 shadow-[0_4px_16px_rgba(0,0,0,0.22)] border border-black/10">
            <button
              type="button"
              onClick={() => setRenderMode('pigment')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                renderMode === 'pigment'
                  ? 'bg-[#242420] text-white'
                  : 'text-[#242420] hover:bg-black/5'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Gotas 3D</span>
            </button>
            <button
              type="button"
              onClick={() => setRenderMode('blender')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                renderMode === 'blender'
                  ? 'bg-[#f45831] text-white'
                  : 'text-[#242420] hover:bg-black/5'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>Blender</span>
            </button>
          </div>
        </div>

        {/* Compact Vertical Camera Tool Rail (Top-Right, identical to ExperimentsStage) */}
        <div className="absolute top-5 right-5 z-10 flex flex-col gap-1 bg-white/95 text-[#242420] rounded-2xl p-1.5 shadow-[0_5px_20px_rgba(0,0,0,0.22)] border border-black/10">
          <button
            type="button"
            title="Corpo inteiro"
            aria-label="Corpo inteiro"
            onClick={() => {
              setSpin(false);
              frameFnRef.current?.('full');
            }}
            className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
              focus === 'full' ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5 text-[#242420]'
            }`}
          >
            <Maximize2 className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            title="Rosto"
            aria-label="Rosto"
            onClick={() => {
              setSpin(false);
              frameFnRef.current?.('face');
            }}
            className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
              focus === 'face' ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5 text-[#242420]'
            }`}
          >
            <User className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            title="Mãos"
            aria-label="Mãos"
            onClick={() => {
              setSpin(false);
              frameFnRef.current?.(isZip ? 'zipDetail' : 'hand');
            }}
            className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
              focus === 'hand' || focus === 'zipDetail' ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5 text-[#242420]'
            }`}
          >
            <Hand className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            title="Girar 360°"
            aria-label="Girar 360°"
            onClick={() => setSpin((v) => !v)}
            className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
              spin ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5 text-[#242420]'
            }`}
          >
            <RefreshCw className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            title="Mostrar esqueleto"
            aria-label="Mostrar esqueleto"
            onClick={() => setSkeleton((v) => !v)}
            className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
              skeleton ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5 text-[#242420]'
            }`}
          >
            <GitBranch className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Clean Floating Transport Bar (identical to ExperimentsStage) */}
        {(studioTab === 'animacao' || mode !== 'idle') && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(92%,600px)] bg-white/95 text-[#242420] rounded-2xl px-3.5 py-2 shadow-[0_5px_20px_rgba(0,0,0,0.22)] border border-black/10 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPlaying((v) => !v)}
              title={playing ? 'Pausar' : 'Reproduzir'}
              aria-label={playing ? 'Pausar' : 'Reproduzir'}
              className="w-9 h-9 rounded-full bg-[#242420] text-white hover:bg-[#464641] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={() => onStudioTabChange?.('animacao')}
              className="text-[13px] font-semibold text-[#242420] whitespace-nowrap shrink-0 hover:text-[#f45831] transition-colors cursor-pointer"
            >
              {currentAction.name}
            </button>

            <input
              type="range"
              aria-label="Posição da animação"
              min={0}
              max={1000}
              value={Math.round(phase * 1000)}
              onChange={(e) => {
                const nextPhase = Number(e.target.value) / 1000;
                runtimeRef.current.phase = nextPhase;
                runtimeRef.current.playing = false;
                avatarRef.current?.resetLag();
                setPlaying(false);
                setPhase(nextPhase);
              }}
              className="flex-1 min-w-[60px] h-1.5 accent-[#f45831] cursor-pointer"
            />

            <output className="font-mono text-[12px] text-[#726e67] tabular-nums whitespace-nowrap shrink-0">
              {(phase * currentAction.duration).toFixed(1)} / {currentAction.duration.toFixed(1)} s
            </output>

            <button
              type="button"
              onClick={cycleSpeed}
              className="px-2 py-1 rounded-lg text-[12px] font-mono font-medium bg-[#f2f1ed] text-[#242420] hover:bg-[#e6e4de] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {speed}×
            </button>

            {mode !== 'idle' && (
              <button
                type="button"
                onClick={() => setMode('idle')}
                className="px-2.5 py-1.5 rounded-lg text-[12px] font-medium bg-[#f2f1ed] text-[#242420] hover:bg-[#e6e4de] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Repouso
              </button>
            )}
          </div>
        )}

        {/* Loading Overlay */}
        {loading && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#22222c]/70 pointer-events-none">
            <div className="rounded-2xl bg-white text-[#242420] px-5 py-3 text-[13px] font-medium shadow-xl">
              Preparando Luna…
            </div>
          </div>
        )}

        {/* Error Overlay */}
        {errorMsg && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
            <div className="max-w-md rounded-2xl bg-white text-[#242420] p-5 space-y-3 shadow-2xl">
              <div className="font-semibold text-[15px] text-[#bf401e]">Erro ao carregar Luna</div>
              <p className="text-[13px] text-[#726e67]">{errorMsg}</p>
            </div>
          </div>
        )}
      </section>

      {/* UNIFIED CRISP WHITE INSPECTOR PANEL (identical to ExperimentsStage) */}
      <aside className="w-full md:w-[320px] lg:w-[340px] max-h-[46dvh] md:max-h-none shrink-0 overflow-y-auto bg-white text-[#242420] border-t md:border-t-0 md:border-l border-[#e6e4de] px-5 py-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#e6e4de]">
          <h2 className="text-[20px] font-semibold tracking-[-0.03em]">
            {studioTab === 'showroom' ? 'Apresentação' : studioTab === 'engine' ? 'Criação' : 'Animação'}
          </h2>
          <button
            type="button"
            title="Restaurar ajustes"
            aria-label="Restaurar ajustes"
            onClick={handleResetAll}
            className="p-2 rounded-lg text-[#726e67] hover:bg-[#f4f3ee] hover:text-[#242420] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* SHOWROOM TAB */}
        {studioTab === 'showroom' && (
          <div className="divide-y divide-[#e6e4de]">
            <div className="py-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Visualização</h3>
                <span className="font-mono text-[11px] text-[#726e67]">
                  {renderMode === 'blender' ? (blenderReady ? '6 peças · 136k tri' : 'Carregando…') : '302.119 gotas'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRenderMode('pigment')}
                  className={choiceClass(renderMode === 'pigment')}
                >
                  Gotas 3D
                </button>
                <button
                  type="button"
                  onClick={() => setRenderMode('blender')}
                  className={choiceClass(renderMode === 'blender')}
                >
                  Blender Modular
                </button>
              </div>
              <a
                href="/assets/experiments/luna-modular-blender.glb"
                download="luna-modular-blender.glb"
                className="w-full py-2 px-3 rounded-[10px] border border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[12px] font-semibold text-[#242420] inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Baixar malha modular (.GLB)</span>
              </a>
            </div>

            {renderMode === 'blender' && (
              <div className="py-5 space-y-3">
                <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Peças Removíveis</h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setClothesOn((v) => !v)}
                    className={choiceClass(clothesOn)}
                  >
                    {clothesOn ? 'Top e Shorts' : 'Roupa Base'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShoesOn((v) => !v)}
                    className={choiceClass(shoesOn)}
                  >
                    {shoesOn ? 'Com Tênis' : 'Descalça'}
                  </button>
                </div>
                <p className="text-[11px] text-[#726e67]">
                  Descalça revela os pés modelados com os 5 dedos; sem top/shorts exibe o traje base.
                </p>
              </div>
            )}

            <div className="py-5 space-y-3">
              <button
                type="button"
                onClick={() => {
                  setRenderMode('pigment');
                  watchZipper();
                }}
                className="w-full py-2.5 px-3 rounded-[10px] bg-[#242420] text-white hover:bg-[#464641] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#f45831]" />
                <span>Jaqueta · Abrir e fechar o zíper</span>
              </button>
            </div>

            <div className="py-5 space-y-3">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Outfit</h3>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['sport', 'Sport'],
                    ['mono', 'Macacão'],
                    ['contrast', 'Faixas'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setClothesOn(true);
                      setVisual((v) => ({ ...v, outfit: id }));
                    }}
                    className={choiceClass(visual.outfit === id && clothesOn)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {renderSwatches(visual.outfitColor, OUTFIT_SWATCHES, (hex) => {
                setClothesOn(true);
                setVisual((v) => ({ ...v, outfitColor: hex }));
              })}
            </div>

            <div className="py-5 space-y-3">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Cabelo</h3>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['long', 'Rabo alto'],
                    ['short', 'Curto'],
                    ['none', 'Raspado'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setVisual((v) => ({ ...v, hair: id }))}
                    className={choiceClass(visual.hair === id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {visual.hair !== 'none' &&
                renderSwatches(visual.hairColor, HAIR_SWATCHES, (hex) =>
                  setVisual((v) => ({ ...v, hairColor: hex }))
                )}
            </div>

            {renderMode === 'blender' && (
              <div className="py-5 space-y-3">
                <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Olhos e Expressões</h3>
                {renderSlider('Sorriso', Math.round(visual.smile * 100), 0, 100, (val) =>
                  setVisual((v) => ({ ...v, smile: val / 100 }))
                )}
                {renderSlider('Fechar olhos', Math.round(visual.blink * 100), 0, 100, (val) =>
                  setVisual((v) => ({ ...v, blink: val / 100 }))
                )}
                {renderSlider('Abrir boca', Math.round(visual.talk * 100), 0, 100, (val) =>
                  setVisual((v) => ({ ...v, talk: val / 100 }))
                )}
                {renderSlider('Olhar', Math.round(visual.gaze * 100), -100, 100, (val) =>
                  setVisual((v) => ({ ...v, gaze: val / 100 }))
                )}
              </div>
            )}

            <div className="py-5 space-y-3">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Enquadramento</h3>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ['front', 'Frente'],
                    ['back', 'Costas'],
                    ['face', 'Rosto'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSpin(false);
                      frameFnRef.current?.(id);
                    }}
                    className={choiceClass(focus === id)}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setSpin(false);
                    frameFeetFnRef.current?.();
                  }}
                  className={choiceClass(false)}
                >
                  Pés
                </button>
              </div>
            </div>

            {onOpenAriaZipper && (
              <div className="py-5">
                <button
                  type="button"
                  onClick={onOpenAriaZipper}
                  className="w-full py-2.5 px-3 rounded-xl border border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[13px] font-medium text-[#242420] transition-colors cursor-pointer"
                >
                  Comparar com Aria · Zíper
                </button>
              </div>
            )}
          </div>
        )}

        {/* ENGINE TAB */}
        {studioTab === 'engine' && (
          <div className="divide-y divide-[#e6e4de]">
            <div className="py-5 space-y-3">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Proporções e Expressão</h3>
              {renderSlider('Altura', Math.round(visual.height * 100), 85, 115, (val) =>
                setVisual((v) => ({ ...v, height: val / 100 }))
              )}
              {renderSlider('Sorriso', Math.round(visual.smile * 100), 0, 100, (val) =>
                setVisual((v) => ({ ...v, smile: val / 100 }))
              )}
              {renderSlider('Fechar olhos', Math.round(visual.blink * 100), 0, 100, (val) =>
                setVisual((v) => ({ ...v, blink: val / 100 }))
              )}
              {renderSlider('Abrir boca', Math.round(visual.talk * 100), 0, 100, (val) =>
                setVisual((v) => ({ ...v, talk: val / 100 }))
              )}
              {renderSlider('Olhar', Math.round(visual.gaze * 100), -100, 100, (val) =>
                setVisual((v) => ({ ...v, gaze: val / 100 }))
              )}
            </div>

            <div className="py-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Tinta viva</h3>
                <span className="font-mono text-[11px] text-[#726e67]">Presa nos ossos</span>
              </div>
              {renderSlider('Fluidez da tinta', Math.round(paintFlow * 100), 0, 100, (val) => setPaintFlow(val / 100))}
              <p className="text-[12px] text-[#726e67]">
                As gotas ficam grudadas nos ossos, mas esticam e acompanham o movimento como pinceladas vivas.
              </p>
            </div>

            <div className="py-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Rig</h3>
                <span className="font-mono text-[11px] text-[#726e67]">{jointNames.length} juntas</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setSkeleton(false)} className={choiceClass(!skeleton)}>
                  Pintura
                </button>
                <button type="button" onClick={() => setSkeleton(true)} className={choiceClass(skeleton)}>
                  Esqueleto
                </button>
              </div>
              {skeleton && (
                <>
                  <select
                    aria-label="Junta"
                    value={selectedJoint}
                    onChange={(e) => setSelectedJoint(Number(e.target.value))}
                    className="w-full py-2 px-2.5 rounded-[10px] border border-[#d9d5cb] bg-white text-[13px] text-[#242420]"
                  >
                    {jointNames.map((n, i) => (
                      <option key={`${i}-${n}`} value={i}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setWeights(false)} className={choiceClass(!weights)}>
                      Juntas
                    </button>
                    <button type="button" onClick={() => setWeights(true)} className={choiceClass(weights)}>
                      Pesos
                    </button>
                  </div>
                  {!isZip &&
                    renderSlider(
                      'Rotação local Z',
                      visual.angles[selectedJoint] ?? 0,
                      -60,
                      60,
                      (val) => setVisual((v) => ({ ...v, angles: { ...v.angles, [selectedJoint]: val } })),
                      '°'
                    )}
                </>
              )}
              {isZip ? (
                <p className="text-[12px] text-[#726e67]">
                  O gesto controla as 30 falanges durante a interação com a jaqueta.
                </p>
              ) : isPunch || mode.startsWith('Punch') ? (
                <p className="text-[12px] text-[#726e67]">O golpe fecha os dedos automaticamente.</p>
              ) : (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-5 gap-1">
                    {HAND_PRESETS.map((preset) => {
                      const active =
                        preset.values === null
                          ? visual.fingers === null && visual.grip < 0.01
                          : visual.fingers !== null &&
                            preset.values.every((v, idx) => Math.abs(v - visual.fingers![idx]) < 0.02);
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            setVisual((v) => ({
                              ...v,
                              grip: 0,
                              fingers: preset.values ? ([...preset.values] as [number, number, number, number, number]) : null,
                            }))
                          }
                          className={`py-1.5 px-1 rounded-[8px] border text-[11px] font-medium cursor-pointer ${
                            active
                              ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e] font-semibold'
                              : 'border-[#e6e4de] bg-white text-[#242420] hover:bg-[#f4f3ee]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                  {renderSlider('Fechar mãos', Math.round(visual.grip * 100), 0, 100, (val) =>
                    setVisual((v) => ({ ...v, grip: val / 100, fingers: null }))
                  )}
                  <div className="space-y-2 pt-1 border-t border-[#e6e4de]">
                    {FINGER_LABELS.map((label, idx) => {
                      const curVal = visual.fingers ? visual.fingers[idx] : visual.grip;
                      return renderSlider(label, Math.round(curVal * 100), 0, 100, (val) =>
                        setVisual((v) => {
                          const base: [number, number, number, number, number] = v.fingers
                            ? ([...v.fingers] as [number, number, number, number, number])
                            : [v.grip, v.grip, v.grip, v.grip, v.grip];
                          base[idx] = val / 100;
                          return { ...v, fingers: base };
                        })
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="py-5 space-y-3">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Outfit</h3>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['sport', 'Sport'],
                    ['mono', 'Macacão'],
                    ['contrast', 'Faixas'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setVisual((v) => ({ ...v, outfit: id }))}
                    className={choiceClass(visual.outfit === id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {renderSwatches(visual.outfitColor, OUTFIT_SWATCHES, (hex) =>
                setVisual((v) => ({ ...v, outfitColor: hex }))
              )}
            </div>

            <div className="py-5 space-y-3">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Cabelo</h3>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['long', 'Rabo alto'],
                    ['short', 'Curto'],
                    ['none', 'Raspado'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setVisual((v) => ({ ...v, hair: id }))}
                    className={choiceClass(visual.hair === id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {visual.hair !== 'none' &&
                renderSwatches(visual.hairColor, HAIR_SWATCHES, (hex) =>
                  setVisual((v) => ({ ...v, hairColor: hex }))
                )}
            </div>

            <div className="py-5 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleSaveVisual}
                  className="py-2 px-3 rounded-[10px] bg-[#242420] text-white hover:bg-[#464641] text-[13px] font-semibold cursor-pointer"
                >
                  Salvar visual
                </button>
                <button type="button" onClick={handleRestoreVisual} className={choiceClass(false)}>
                  Recuperar
                </button>
              </div>
              {savedNotice && <p className="text-[12px] text-[#726e67]">{savedNotice}</p>}
            </div>
          </div>
        )}

        {/* ANIMAÇÃO TAB */}
        {studioTab === 'animacao' && (
          <div className="divide-y divide-[#e6e4de]">
            <YouTubeMotionPanel activeClipId={mode} onApplyClip={handleApplyYouTubeClip} />
            <div className="py-5 space-y-3">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Estilo</h3>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setStyle('anime')} className={choiceClass(style === 'anime')}>
                  Anime
                </button>
                <button type="button" onClick={() => setStyle('pixel')} className={choiceClass(style === 'pixel')}>
                  Pixel art
                </button>
              </div>
              {renderSlider('Tinta viva', Math.round(paintFlow * 100), 0, 100, (val) => setPaintFlow(val / 100))}
            </div>

            <div className="py-5 space-y-3">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Movimento</h3>
              <button
                type="button"
                onClick={() => setMode('zip')}
                className={`${choiceClass(isZip)} w-full inline-flex items-center justify-center gap-2`}
              >
                <Sparkles className="w-4 h-4 text-[#f45831]" />
                <span>Jaqueta · Zíper</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                {baseMotionButtons.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setMode(a.id)}
                    className={choiceClass(mode === a.id)}
                  >
                    {a.name}
                  </button>
                ))}
                <button type="button" onClick={() => setMode('rest')} className={choiceClass(mode === 'rest')}>
                  Repouso
                </button>
              </div>
            </div>

            {isZip && (
              <>
                <div className="py-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Momentos</h3>
                    <span className="font-mono text-[11px] text-[#726e67]">7 s</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        ['Pegar', 0.226],
                        ['Abrir', 0.41],
                        ['Pausa', 0.5],
                        ['Fechar', 0.7],
                      ] as const
                    ).map(([label, ratio]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => {
                          runtimeRef.current.phase = ratio;
                          runtimeRef.current.playing = false;
                          avatarRef.current?.resetLag();
                          setPlaying(false);
                          setPhase(ratio);
                        }}
                        className={choiceClass(Math.abs(phase - ratio) < 0.025 && !playing)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="py-5 space-y-3">
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Enquadramento</h3>
                  <div className="grid grid-cols-3 gap-2">
                    <button type="button" onClick={() => frameFnRef.current?.('zip')} className={choiceClass(focus === 'zip')}>
                      Tronco
                    </button>
                    <button
                      type="button"
                      onClick={() => frameFnRef.current?.('zipDetail')}
                      className={choiceClass(focus === 'zipDetail')}
                    >
                      Mãos
                    </button>
                    <button type="button" onClick={() => frameFnRef.current?.('full')} className={choiceClass(focus === 'full')}>
                      Corpo
                    </button>
                  </div>
                </div>
              </>
            )}

            {isPunch && (
              <div className="py-5 space-y-3">
                <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Mão de ataque</h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLeftHand(false);
                      runtimeRef.current.leftHand = false;
                      frameFnRef.current?.(focus);
                    }}
                    className={choiceClass(!leftHand)}
                  >
                    Direita
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLeftHand(true);
                      runtimeRef.current.leftHand = true;
                      frameFnRef.current?.(focus);
                    }}
                    className={choiceClass(leftHand)}
                  >
                    Esquerda
                  </button>
                </div>
                {renderSlider('Alcance', Math.round(force * 100), 0, 100, (v) => setForce(v / 100))}
                {renderSlider('Giro do antebraço', Math.round(twist * 100), 0, 100, (v) => setTwist(v / 100))}
                {renderSlider('Elevação do calcanhar', Math.round(heel * 100), 0, 100, (v) => setHeel(v / 100))}
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setBagVisible(true)} className={choiceClass(bagVisible)}>
                    Com saco
                  </button>
                  <button type="button" onClick={() => setBagVisible(false)} className={choiceClass(!bagVisible)}>
                    Sem saco
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    runtimeRef.current.phase = 0.4;
                    runtimeRef.current.playing = false;
                    setPhase(0.4);
                    setPlaying(false);
                    frameFnRef.current?.('hand');
                  }}
                  className={`${choiceClass(false)} w-full`}
                >
                  Inspecionar impacto
                </button>
              </div>
            )}

            {!isZip && !isPunch && !mode.startsWith('Punch') && (
              <div className="py-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Mãos e Dedos</h3>
                  <span className="font-mono text-[11px] text-[#726e67]">30 falanges</span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {HAND_PRESETS.map((preset) => {
                    const active =
                      preset.values === null
                        ? visual.fingers === null && visual.grip < 0.01
                        : visual.fingers !== null &&
                          preset.values.every((v, idx) => Math.abs(v - visual.fingers![idx]) < 0.02);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setVisual((v) => ({
                            ...v,
                            grip: 0,
                            fingers: preset.values ? ([...preset.values] as [number, number, number, number, number]) : null,
                          }))
                        }
                        className={`py-1.5 px-1 rounded-[8px] border text-[11px] font-medium cursor-pointer ${
                          active
                            ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e] font-semibold'
                            : 'border-[#e6e4de] bg-white text-[#242420] hover:bg-[#f4f3ee]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                {renderSlider('Fechar mãos', Math.round(visual.grip * 100), 0, 100, (val) =>
                  setVisual((v) => ({ ...v, grip: val / 100, fingers: null }))
                )}
                <div className="space-y-2 pt-1 border-t border-[#e6e4de]">
                  {FINGER_LABELS.map((label, idx) => {
                    const curVal = visual.fingers ? visual.fingers[idx] : visual.grip;
                    return renderSlider(label, Math.round(curVal * 100), 0, 100, (val) =>
                      setVisual((v) => {
                        const base: [number, number, number, number, number] = v.fingers
                          ? ([...v.fingers] as [number, number, number, number, number])
                          : [v.grip, v.grip, v.grip, v.grip, v.grip];
                        base[idx] = val / 100;
                        return { ...v, fingers: base };
                      })
                    );
                  })}
                </div>
              </div>
            )}

            {/* CMU-FBX Universal Humanoid Library (identical to ExperimentsStage!) */}
            {cmuList.length > 0 && (
              <div className="py-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em]">CMU-FBX · Universal</h3>
                  <span className="font-mono text-[11px] text-[#726e67]">{cmuList.length} clipes</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {cmuList.map((clip) => (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => setMode(clip.id)}
                      className={choiceClass(mode === clip.id)}
                      title={`${clip.name} · ${clip.file ?? ''}`}
                    >
                      {clip.name}
                    </button>
                  ))}
                </div>

                <div className="pt-1 space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#726e67] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={cmuSearch}
                      onChange={(e) => {
                        setCmuSearch(e.target.value);
                        setCmuError(null);
                      }}
                      placeholder="Buscar 2.548 clipes CMU…"
                      className="w-full pl-8 pr-2.5 py-2 rounded-lg border border-[#d9d5cb] bg-white text-[12px] text-[#242420] placeholder:text-[#8c887f] focus:outline-none focus:border-[#f45831]"
                    />
                  </div>
                  {cmuLoadingFile && (
                    <p className="text-[11px] font-medium text-[#097885]">
                      Retargeting {cmuLoadingFile} no esqueleto universal…
                    </p>
                  )}
                  {cmuError && <p className="text-[11px] text-[#bf401e]">{cmuError}</p>}
                  {cmuSearch.trim().length >= 2 && !cmuLoadingFile && (
                    <div className="space-y-1.5">
                      {cmuCatalog === null ? (
                        <p className="text-[11px] text-[#726e67]">Carregando catálogo CMU…</p>
                      ) : filteredCatalog.length === 0 ? (
                        <p className="text-[11px] text-[#726e67]">Nenhum movimento encontrado.</p>
                      ) : (
                        filteredCatalog.map((entry) => (
                          <button
                            key={entry.file}
                            type="button"
                            onClick={() => handleSelectCatalogEntry(entry)}
                            className="w-full text-left px-2.5 py-2 rounded-lg border border-[#e6e4de] bg-[#faf9f6] hover:bg-[#fff6f0] hover:border-[#f45831] transition-colors cursor-pointer"
                          >
                            <span className="block text-[11px] font-semibold text-[#242420] truncate">
                              {entry.description}
                            </span>
                            <span className="block font-mono text-[10px] text-[#726e67]">{entry.file}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Quaternius CC0 Library */}
            {quatList.length > 0 && (
              <div className="py-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Biblioteca Base</h3>
                  <span className="font-mono text-[11px] text-[#726e67]">{String(quatList.length).padStart(2, '0')} clipes</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {quatList.map((clip) => (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => setMode(clip.id)}
                      className={choiceClass(mode === clip.id)}
                    >
                      {clip.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="py-5 space-y-2">
              <button
                type="button"
                onClick={handleExportBvh}
                className="w-full py-2.5 px-3 rounded-[10px] bg-[#242420] text-white hover:bg-[#464641] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Exportar movimento · BVH</span>
              </button>
              <p className="text-[11px] text-[#726e67]">Blender · 30 fps · Frente −Z · Cima Y · Escala 1</p>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
