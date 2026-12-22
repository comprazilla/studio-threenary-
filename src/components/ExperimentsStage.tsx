import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createSafeWebGLRenderer, isRendererSoftwareGl } from '../engine/safeWebgl';
import { YouTubeMotionPanel } from './YouTubeMotionPanel';
import { HumanoitStudioPanel } from './HumanoitStudioPanel';
import {
  DEFAULT_HUMANOIT_ANIME_LOOK,
  DEFAULT_HUMANOIT_GARMENT,
  DEFAULT_HUMANOIT_HAIR_GROOM,
  DEFAULT_SPECTRAL_SKIN_PARAMS,
  type BoundHumanoitPatternGarment,
  type HumanoitAnimeLook,
  type HumanoitGarmentState,
  type HumanoitHairGroomState,
  type SpectralSkinParams,
  applyHumanoitHairGroomToMeshes,
  computeCursorGazeTarget,
  createBoundHumanoitPatternGarment,
  extractCharacterBodyEnvelope,
  stepSmoothGaze,
  syncHumanoitAnimeUniforms,
} from '../engine/humanoit';
import {
  EXPERIMENT_PERIOD,
  EXPERIMENT_PROFILES,
  EXPERIMENT_UNIT,
  type ExperimentAction,
  type ExperimentCharacterId,
  type MotionSample,
  attachExperimentDetails,
  cleanExperimentPalette,
  createExperimentContours,
  createExperimentMotion,
  createExperimentStageProps,
  createGpuSkinnedPigmentMaterial,
  createGpuSkinnedPointMaterial,
  loadExperimentCloud,
  prepareExperimentHead,
  sampleExperimentAction,
  sampleFemaleJacketZipperTabCenter,
  sculptExperimentFace,
} from '../engine/experimentIdentityEngine';
import {
  type AriaPaintFlowRig,
  createAriaPaintFlowOverlay,
  createAriaPaintFlowRig,
  createPaintFlowMeshMaterial,
  createPaintFlowPointMaterial,
} from '../engine/ariaPaintFlowRig';
import {
  GLB_HAND_CLIPS,
  GLB_HAND_CLIP_LIST,
  type GlbHandClipId,
} from '../engine/glbHandRetarget';
import {
  type BoundElfWardrobePiece,
  bindElfWardrobeV2,
  buildElfWardrobeV2Data,
} from '../engine/elfWardrobeV2';
import {
  type BoundElfHair,
  type ElfHairMode,
  bindElfHairV2,
  buildElfHairV2Data,
} from '../engine/elfHairV2';
import {
  type BoundMaleWardrobePiece,
  bindMaleWardrobeV1,
  buildMaleWardrobeV1Data,
} from '../engine/maleWardrobeV1';
import {
  type BoundMaleWardrobeV2Piece,
  bindMaleWardrobeV2,
  buildMaleWardrobeV2Data,
} from '../engine/maleWardrobeV2';
import {
  type BoundMaleHair,
  bindMaleHairV2,
  buildMaleHairV2Data,
} from '../engine/maleHairV2';
import {
  type BoundFemaleWardrobeV1Piece,
  bindFemaleWardrobeV1,
  bindFemaleWardrobeV1PaintFlow,
  buildFemaleWardrobeV1Data,
} from '../engine/femaleWardrobeV1';
import {
  type BoundFemaleWardrobeV2Piece,
  bindFemaleWardrobeV2,
  bindFemaleWardrobeV2PaintFlow,
  buildFemaleWardrobeV2Data,
} from '../engine/femaleWardrobeV2';
import {
  type BoundFemaleHair,
  bindFemaleHairV2,
  buildFemaleHairV2Data,
} from '../engine/femaleHairV2';
import {
  type BoundSolHair,
  type BoundSolWardrobePiece,
  bindSolHair,
  bindSolWardrobe,
  buildSolHairData,
  buildSolWardrobeData,
} from '../engine/solWardrobeAndHair';
import {
  type SoraGpuHairWig,
  type SoraGpuWardrobePiece,
  buildSoraNativeCharacter,
  loadSoraNativeAssets,
} from '../engine/soraNativeAdapter';
import {
  type CmuCatalogEntry,
  type UniversalClip,
  createEmptyUniversalPose,
  fetchAndRetargetCmuFbx,
  loadUniversalCmuCatalog,
  loadUniversalCmuPack,
  sampleUniversalClip,
  sampleUniversalClipHands,
} from '../engine/universalSkeleton';
import {
  Download,
  Eye,
  EyeOff,
  GitBranch,
  Hand,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  User,
} from 'lucide-react';

export type StudioTab = 'showroom' | 'engine' | 'animacao';

interface ExperimentsStageProps {
  studioTab?: StudioTab;
  onStudioTabChange?: (tab: StudioTab) => void;
  characterId?: ExperimentCharacterId;
  onCharacterChange?: (id: ExperimentCharacterId) => void;
  initialCharacter?: ExperimentCharacterId;
  initialAriaPaintFlow?: boolean;
  zipperTrigger?: number;
  onOpenLuna?: (mode?: 'idle' | 'zip') => void;
  onClose?: () => void;
  embeddedCompare?: boolean;
}

type DetailView = null | 'hands' | 'feet' | 'zipper' | 'zipperHands';
type FemaleOutfitMode = 'social' | 'casual' | 'mannequin';

interface SlidersState {
  gaze: number;
  blink: number;
  open: number;
  smile: number;
  head: number;
  raise: number;
  bend: number;
  armTwist: number;
  forearmTwist: number;
  closeLegs: number;
  tiptoe: number;
  toeCurl: number;
  zipOpen: number;
}

interface OutfitLayersState {
  hair: boolean;
  shirt: boolean;
  blazer: boolean;
  skort: boolean;
  bracelet: boolean;
  boots: boolean;
}

const DEFAULT_SLIDERS: SlidersState = {
  gaze: 0,
  blink: 0,
  open: 0,
  smile: 0,
  head: 0,
  raise: 0,
  bend: 0,
  armTwist: 0,
  forearmTwist: 0,
  closeLegs: 0,
  tiptoe: 0,
  toeCurl: 0,
  zipOpen: 0,
};

const FINGER_LABELS = ['Polegar', 'Indicador', 'Médio', 'Anelar', 'Mindinho'] as const;
const HAND_PRESETS: Array<{ id: string; label: string; values: [number, number, number, number, number] | null }> = [
  { id: 'auto', label: 'Auto', values: null },
  { id: 'open', label: 'Aberta', values: [0, 0, 0, 0, 0] },
  { id: 'relax', label: 'Relaxada', values: [0.18, 0.22, 0.28, 0.34, 0.4] },
  { id: 'pinch', label: 'Pinça', values: [0.62, 0.72, 0.88, 0.94, 0.98] },
  { id: 'fist', label: 'Punho', values: [0.92, 0.96, 0.96, 0.96, 0.96] },
];

const ALL_LAYERS_ON: OutfitLayersState = {
  hair: true,
  shirt: true,
  blazer: true,
  skort: true,
  bracelet: true,
  boots: true,
};

const ALL_LAYERS_OFF: OutfitLayersState = {
  hair: false,
  shirt: false,
  blazer: false,
  skort: false,
  bracelet: false,
  boots: false,
};

interface EngineController {
  focus: (faceView: boolean, part?: DetailView) => void;
  setViewDeg: (deg: number) => void;
  setTopView: () => void;
  toggleHands: () => void;
  toggleSpin: () => void;
  setAction: (next: ExperimentAction) => void;
  setGlbHandClip: (clipId: GlbHandClipId) => void;
  setCmuClip: (clip: UniversalClip) => void;
  togglePlay: () => void;
  scrubTime: (ratio01: number) => void;
  resetRest: () => void;
  toggleTalk: () => void;
  setNeutralFace: () => void;
  updateSliders: (next: SlidersState) => void;
  setHandGrip: (grip01: number) => void;
  setFingerCurls: (curls: [number, number, number, number, number] | null) => void;
  toggleLayer: (key: keyof OutfitLayersState) => void;
  setAllLayers: (on: boolean) => void;
  setFemaleOutfit: (mode: FemaleOutfitMode) => void;
  setHairMode: (mode: ElfHairMode) => void;
  toggleHairFlow: () => void;
  toggleIsolateClothes: () => void;
  toggleIsolateHair: () => void;
  exportClothesGlb: () => void;
  exportHairGlb: () => void;
  toggleHideArms: () => void;
  toggleEdges: () => void;
  toggleAnime2d: () => void;
  toggleClay: () => void;
  toggleWire: () => void;
  toggleBones: () => void;
  togglePaintSmear: () => void;
  setPaintFlow: (flow01: number) => void;
  toggleAnimeFps: () => void;
  togglePaint: () => void;
  undoPaint: () => void;
  applyTestMark: () => void;
  savePly: () => void;
  resetAll: () => void;
  setInkHex: (hex: string) => void;
  setBrushRadiusMm: (mm: number) => void;
  setHumanoitLookAndSkin: (look: HumanoitAnimeLook, skin: SpectralSkinParams) => void;
  setHumanoitHairGroom: (groom: HumanoitHairGroomState) => void;
  setHumanoitGarment: (garment: HumanoitGarmentState) => void;
  setHumanoitCursorGaze: (enabled: boolean) => void;
}

export const ExperimentsStage: React.FC<ExperimentsStageProps> = ({
  studioTab = 'showroom',
  onStudioTabChange,
  characterId: controlledCharacterId,
  onCharacterChange,
  onClose,
  initialCharacter,
  initialAriaPaintFlow = false,
  zipperTrigger = 0,
  onOpenLuna,
  embeddedCompare = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const ctrlRef = useRef<EngineController | null>(null);
  const autoZipperRef = useRef<boolean>(zipperTrigger > 0);
  const lastZipTriggerRef = useRef<number>(zipperTrigger);
  const pendingCmuClipRef = useRef<UniversalClip | null>(null);

  const [internalCharacterId, setInternalCharacterId] = useState<ExperimentCharacterId>(() => {
    if (controlledCharacterId) return controlledCharacterId;
    if (initialCharacter) return initialCharacter;
    try {
      const saved = window.localStorage.getItem('fbs_experiments_char_v4');
      if (saved === 'female1' || saved === 'female2') return 'female';
      if (saved && saved in EXPERIMENT_PROFILES) return saved as ExperimentCharacterId;
    } catch {
      // ignore storage errors
    }
    return 'female';
  });

  const characterId = controlledCharacterId ?? internalCharacterId;
  const selectCharacter = (nextId: ExperimentCharacterId) => {
    if (onCharacterChange) onCharacterChange(nextId);
    else setInternalCharacterId(nextId);
  };

  const [ariaPaintFlow, setAriaPaintFlow] = useState<boolean>(Boolean(initialAriaPaintFlow));
  const [paintSmear, setPaintSmear] = useState<boolean>(true);
  const useAriaPaintFlow = characterId === 'female' && ariaPaintFlow;

  useEffect(() => {
    try {
      window.localStorage.setItem('fbs_experiments_char_v4', characterId);
    } catch {
      // ignore storage errors
    }
  }, [characterId]);

  useEffect(() => {
    if (zipperTrigger > lastZipTriggerRef.current) {
      lastZipTriggerRef.current = zipperTrigger;
      if (characterId === 'female') {
        if (ctrlRef.current) {
          ctrlRef.current.setAction('zipper');
        } else {
          autoZipperRef.current = true;
        }
      }
    }
  }, [zipperTrigger, characterId]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pointCount, setPointCount] = useState(0);
  const [showRefSheet, setShowRefSheet] = useState(false);

  const [focusMode, setFocusMode] = useState<'whole' | 'face' | 'hands' | 'feet' | 'zipper' | 'zipperHands'>('whole');
  const [activeDeg, setActiveDeg] = useState<number | 'top' | null>(0);
  const [spin, setSpin] = useState(false);

  const [action, setAction] = useState<ExperimentAction>('idle');
  const [glbHandClip, setGlbHandClipState] = useState<GlbHandClipId>('openClose');
  const [cmuClips, setCmuClips] = useState<UniversalClip[]>([]);
  const [activeCmuClipId, setActiveCmuClipId] = useState<string | null>(null);
  const [activeCmuClipName, setActiveCmuClipName] = useState<string>('CMU-FBX');
  const [cmuCatalog, setCmuCatalog] = useState<CmuCatalogEntry[] | null>(null);
  const [cmuSearch, setCmuSearch] = useState('');
  const [cmuLoadingFile, setCmuLoadingFile] = useState<string | null>(null);
  const [cmuError, setCmuError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [timeRatio, setTimeRatio] = useState(0);
  const [sitLabel, setSitLabel] = useState<'Sentar' | 'Levantar'>('Sentar');
  const [playLabel, setPlayLabel] = useState<'Animar' | 'Pausar' | 'Continuar' | 'Levantar' | 'Sentar'>('Animar');
  const [hidePlayBtn, setHidePlayBtn] = useState(false);

  useEffect(() => {
    let alive = true;
    loadUniversalCmuPack()
      .then((clips) => {
        if (alive) setCmuClips(clips);
      })
      .catch(() => {
        // pack optional
      });
    return () => {
      alive = false;
    };
  }, []);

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

  const playUniversalCmuClip = (clip: UniversalClip) => {
    setCmuError(null);
    setCmuClips((prev) => (prev.some((c) => c.id === clip.id) ? prev : [...prev, clip]));
    if (useAriaPaintFlow) {
      pendingCmuClipRef.current = clip;
      setAriaPaintFlow(false);
      return;
    }
    ctrlRef.current?.setCmuClip(clip);
  };

  const handleSelectCmuCatalogEntry = async (entry: CmuCatalogEntry) => {
    setCmuError(null);
    setCmuLoadingFile(entry.file);
    try {
      const clip = await fetchAndRetargetCmuFbx(entry.file, entry.description, true);
      setCmuLoadingFile(null);
      playUniversalCmuClip(clip);
    } catch (err) {
      setCmuLoadingFile(null);
      setCmuError(err instanceof Error ? err.message : 'Falha ao carregar clipe CMU-FBX.');
    }
  };

  const [talking, setTalking] = useState(false);
  const [sliders, setSliders] = useState<SlidersState>(DEFAULT_SLIDERS);
  const [handGrip, setHandGripState] = useState<number>(0);
  const [fingerCurls, setFingerCurlsState] = useState<[number, number, number, number, number] | null>(null);
  const [femaleOutfit, setFemaleOutfitState] = useState<FemaleOutfitMode>('social');
  const [layers, setLayers] = useState<OutfitLayersState>(ALL_LAYERS_ON);
  const [hairMode, setHairModeState] = useState<ElfHairMode>('full');
  const [hairFlow, setHairFlow] = useState(true);
  const [isolateClothes, setIsolateClothes] = useState(false);
  const [isolateHair, setIsolateHair] = useState(false);
  const [hiddenArms, setHiddenArms] = useState(false);
  const [showEdges, setShowEdges] = useState(true);
  const [anime2d, setAnime2d] = useState(true);
  const [clay, setClay] = useState(false);
  const [wire, setWire] = useState(false);
  const [showBones, setShowBones] = useState(false);
  const [paintFlow, setPaintFlowState] = useState<number>(0.6);
  const [animeFps, setAnimeFps] = useState(false);
  const [paintOn, setPaintOn] = useState(false);
  const [inkColor, setInkColor] = useState('#b14456');
  const [brushRadius, setBrushRadius] = useState(14);
  const [infoText, setInfoText] = useState('Arraste para girar a câmera. Use os controles para ajustar a pose.');
  const [humanoitCursorGaze, setHumanoitCursorGaze] = useState(false);
  const [humanoitLook, setHumanoitLook] = useState<HumanoitAnimeLook>(DEFAULT_HUMANOIT_ANIME_LOOK);
  const [humanoitSkin, setHumanoitSkin] = useState<SpectralSkinParams>(DEFAULT_SPECTRAL_SKIN_PARAMS);
  const [humanoitHair, setHumanoitHair] = useState<HumanoitHairGroomState>(DEFAULT_HUMANOIT_HAIR_GROOM);
  const [humanoitGarment, setHumanoitGarment] = useState<HumanoitGarmentState>(DEFAULT_HUMANOIT_GARMENT);

  const profile = EXPERIMENT_PROFILES[characterId];

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const mountEl: HTMLDivElement = container;
    let disposed = false;

    const initCloseLegs = Math.round((EXPERIMENT_PROFILES[characterId].defaultCloseLegs ?? 0) * 100);
    if (!EXPERIMENT_PROFILES[characterId].referenceUrl) setShowRefSheet(false);
    setLoading(true);
    setErrorMsg(null);
    setFocusMode('whole');
    setActiveDeg(0);
    setSpin(false);
    setAction('idle');
    setPlaying(false);
    setSeconds(0);
    setTimeRatio(0);
    setSitLabel('Sentar');
    setPlayLabel('Animar');
    setHidePlayBtn(false);
    setTalking(false);
    setSliders({ ...DEFAULT_SLIDERS, closeLegs: initCloseLegs });
    setFemaleOutfitState('social');
    setLayers(ALL_LAYERS_ON);
    setHairModeState('full');
    setHairFlow(true);
    setIsolateClothes(false);
    setIsolateHair(false);
    setHiddenArms(false);
    setShowEdges(true);
    const defaultAnime2d = !EXPERIMENT_PROFILES[characterId].photoHuman;
    setAnime2d(defaultAnime2d);
    setClay(false);
    setWire(false);
    setShowBones(false);
    setPaintSmear(true);
    setAnimeFps(false);
    setPaintOn(false);
    setHumanoitCursorGaze(false);
    setHumanoitLook({ ...DEFAULT_HUMANOIT_ANIME_LOOK });
    setHumanoitSkin({ ...DEFAULT_SPECTRAL_SKIN_PARAMS });
    setHumanoitHair({ ...DEFAULT_HUMANOIT_HAIR_GROOM });
    setHumanoitGarment({ ...DEFAULT_HUMANOIT_GARMENT });
    setInfoText(
      useAriaPaintFlow
        ? 'Rig de Tinta ativo (0 ossos): coluna, braços, dedos e lapelas movidos por fluxo contínuo de pinceladas.'
        : 'Arraste para girar a câmera. Use os controles para ajustar a pose.'
    );

    const scene = new THREE.Scene();
    // Three-point studio lighting for PBR Humanoit 2D pattern garments (unlit pigment shaders unaffected)
    const hemiLight = new THREE.HemisphereLight(0xf6f4ff, 0x3b3848, 1.35);
    const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.45);
    keyLight.position.set(1.6, 2.4, 2.2);
    const rimLight = new THREE.DirectionalLight(0xcfe0ff, 0.72);
    rimLight.position.set(-1.8, 1.6, -1.8);
    scene.add(hemiLight, keyLight, rimLight);
    const safeRenderer = createSafeWebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    if (!safeRenderer) {
      setLoading(false);
      setErrorMsg('Não foi possível inicializar o contexto WebGL neste navegador. Verifique se a aceleração gráfica está ativada ou tente recarregar.');
      return;
    }
    const renderer = safeRenderer;
    const isSoftwareGl = isRendererSoftwareGl(renderer);
    renderer.setClearColor(0x22222c);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.minZoom = 0.4;
    controls.maxZoom = 7;

    const contours = createExperimentContours(renderer, scene, camera);
    const stageProps = createExperimentStageProps(scene);

    const disposables: Array<{ dispose: () => void }> = [contours, stageProps];
    let animActive = true;
    let cleanupListeners: (() => void) | null = null;

    (async () => {
      try {
        const activeProfile = EXPERIMENT_PROFILES[characterId];
        let soraBuilt: ReturnType<typeof buildSoraNativeCharacter> | null = null;
        let detail: ReturnType<typeof attachExperimentDetails>;
        let features: ReturnType<typeof sculptExperimentFace> | ReturnType<typeof buildSoraNativeCharacter>['features'];

        if (activeProfile.useSoraNative) {
          const soraAssets = await loadSoraNativeAssets();
          if (disposed) return;
          soraBuilt = buildSoraNativeCharacter(scene, soraAssets);
          detail = soraBuilt.detail;
          features = soraBuilt.features;
        } else {
          const loaded = await loadExperimentCloud(activeProfile);
          if (disposed) return;
          cleanExperimentPalette(loaded.rest, loaded.base, loaded.groups, activeProfile);
          detail = attachExperimentDetails(loaded.rest, loaded.base, loaded.size, loaded.groups, activeProfile);
          const Z = prepareExperimentHead(detail.rest, detail.base, detail.bones, detail.size, activeProfile);
          features = sculptExperimentFace(Z, activeProfile);
        }

        const { rest, base, size } = detail;
        const n = detail.start;
        setPointCount(n);

        // Lazy CPU posed vertex buffer — only allocated & synced on-demand for 3D brush painting or PLY export
        let cpuXyz: Float32Array | null = null;
        let cpuPoseDirty = true;
        const rgb = base.slice();

        let rig: ReturnType<typeof createExperimentMotion> | null = null;
        let ariaPaintRig: AriaPaintFlowRig | null = null;
        let flowBinding: Float32Array | null = null;
        let pointMat: THREE.ShaderMaterial;
        let extMat: THREE.ShaderMaterial;

        const bodyGeo = new THREE.BufferGeometry();
        bodyGeo.setAttribute('position', new THREE.BufferAttribute(rest, 3));
        bodyGeo.setAttribute('pigment', new THREE.BufferAttribute(rgb, 3, true));
        bodyGeo.setAttribute('diameter', new THREE.BufferAttribute(size, 1));

        const fingersGeo = new THREE.BufferGeometry();
        fingersGeo.setIndex(detail.extra.indices);
        fingersGeo.setAttribute('position', new THREE.BufferAttribute(rest.subarray(3 * n), 3));
        fingersGeo.setAttribute('pigment', new THREE.BufferAttribute(rgb.subarray(3 * n), 3, true));

        if (useAriaPaintFlow) {
          // 100% Bone-Free Paint-Flow Rig (ZERO THREE.Bone / ZERO Skeleton / ZERO LBS)
          ariaPaintRig = createAriaPaintFlowRig();
          flowBinding = ariaPaintRig.buildFlowBinding(rest, detail.bones, n);
          disposables.push({ dispose: () => ariaPaintRig?.dispose() });

          pointMat = createPaintFlowPointMaterial(ariaPaintRig);
          extMat = createPaintFlowMeshMaterial(ariaPaintRig);
          disposables.push(pointMat);

          bodyGeo.setAttribute('aFlow', new THREE.BufferAttribute(flowBinding, 4));
          fingersGeo.setAttribute('aFlow', new THREE.BufferAttribute(flowBinding.subarray(4 * n), 4));
        } else {
          rig = createExperimentMotion(
            rest,
            detail.bones,
            activeProfile.arm,
            activeProfile.leg,
            activeProfile.maxLegAdduction ?? 0,
            activeProfile.faceOffsetY ?? 0,
            Boolean(activeProfile.isMecha),
            Boolean(activeProfile.hasTacticalRobotics),
            activeProfile.customFingerOffsets,
            Boolean(activeProfile.photoHuman)
          );
          scene.add(rig.bones[0]);
          disposables.push({ dispose: () => rig?.disposeGpu() });

          pointMat = createGpuSkinnedPointMaterial(rig.boneTex, rig.sitParams, rig.lagBoneTex);
          extMat = createGpuSkinnedPigmentMaterial(rig.boneTex, rig.sitParams);
          disposables.push(pointMat);

          bodyGeo.setAttribute('aSkin', new THREE.BufferAttribute(rig.skinData, 4));
          fingersGeo.setAttribute('aSkin', new THREE.BufferAttribute(rig.skinData.subarray(4 * n), 4));
        }

        const extremities = new THREE.Mesh(fingersGeo, extMat);
        extremities.frustumCulled = false;
        scene.add(extremities);
        disposables.push(fingersGeo, extMat);

        const bodyPoints = new THREE.Points(bodyGeo, pointMat);
        bodyPoints.frustumCulled = false;
        scene.add(bodyPoints);
        disposables.push(bodyGeo);

        scene.add(features.mesh);
        disposables.push(features.mesh.geometry, features.mesh.material);

        const ensureCpuPoseSynced = () => {
          if (!cpuXyz) cpuXyz = new Float32Array(rest.length);
          if (cpuPoseDirty) {
            if (ariaPaintRig && flowBinding) {
              ariaPaintRig.syncCpu(rest, flowBinding, cpuXyz);
              features.syncWorldXyz(ariaPaintRig.headMatrix);
            } else if (rig) {
              rig.syncCpu(rest, cpuXyz);
              features.syncWorldXyz(rig.head);
            }
            cpuPoseDirty = false;
          }
          return cpuXyz;
        };

        const visibleArr: number[] = [];
        for (let i = 0; i < size.length; i++) if (size[i] > 0) visibleArr.push(i);
        const visible = new Uint32Array(visibleArr);
        const isArm = new Uint8Array(size.length);
        const layerTag = new Uint8Array(size.length);
        const underMask = new Uint8Array(size.length);

        const armAngle = activeProfile.extremityPose?.armRotateZ ?? 0;
        const [armPx, armPy] = activeProfile.extremityPose?.armPivot ?? [76, 326];
        const armCa = Math.cos(armAngle);
        const armSa = Math.sin(armAngle);

        if (soraBuilt) {
          underMask.set(soraBuilt.underMask);
        }

        for (const [tag, a, b] of detail.bones) {
          if (
            /^(Braços|Dedo)/.test(tag) ||
            tag === 'Mãos · Pintadas' ||
            tag === 'Roupa · Camiseta · mangas' ||
            tag === 'Roupa · Bracelete'
          ) {
            isArm.fill(1, a, b);
          }
          if (activeProfile.useSoraNative) continue;
          if (activeProfile.hasOutfitLayers && activeProfile.useMaleWardrobeV2) {
            if (tag === 'Tronco' || tag === 'Flancos' || tag === 'Costas') {
              for (let i = a; i < b; i++) {
                const ax = Math.abs(rest[3 * i]) / EXPERIMENT_UNIT;
                const y = activeProfile.floor - rest[3 * i + 1] / EXPERIMENT_UNIT;
                const z = rest[3 * i + 2] / EXPERIMENT_UNIT;
                if (y > 292 && y < 548) underMask[i] |= 1;
                if (y >= 544) underMask[i] |= 2;
                if (y > 256 && y < 548 && (tag !== 'Tronco' || z < 16 || ax > 28)) underMask[i] |= 8;
              }
            } else if (tag.startsWith('Braços')) {
              for (let i = a; i < b; i++) {
                const y = activeProfile.floor - rest[3 * i + 1] / EXPERIMENT_UNIT;
                if (y > 292 && y < 350) underMask[i] |= 1;
                if (y > 266 && y < 544) underMask[i] |= 8;
              }
            } else if (tag.startsWith('Pernas')) {
              for (let i = a; i < b; i++) {
                const y = activeProfile.floor - rest[3 * i + 1] / EXPERIMENT_UNIT;
                if (y > 544 && y < 1026) underMask[i] |= 2;
                if (y > 1004) underMask[i] |= 4;
              }
            }
          } else if (activeProfile.hasOutfitLayers && activeProfile.useFemaleWardrobeV2) {
            if (tag === 'Tronco' || tag === 'Flancos' || tag === 'Costas') {
              for (let i = a; i < b; i++) {
                const ax = Math.abs(rest[3 * i]) / EXPERIMENT_UNIT;
                const y = activeProfile.floor - rest[3 * i + 1] / EXPERIMENT_UNIT;
                const z = rest[3 * i + 2] / EXPERIMENT_UNIT;
                if (y > 264 && y < 496 && (y > 358 || ax < 32)) underMask[i] |= 1;
                if (y >= 474 && y < 650) underMask[i] |= 2;
                if (y > 258 && y < 464 && (tag !== 'Tronco' || z < 20 || ax > 24)) underMask[i] |= 8;
              }
            } else if (tag.startsWith('Braços')) {
              for (let i = a; i < b; i++) {
                const y = activeProfile.floor - rest[3 * i + 1] / EXPERIMENT_UNIT;
                if (y > 274 && y < 538) underMask[i] |= 8;
              }
            } else if (tag.startsWith('Pernas')) {
              for (let i = a; i < b; i++) {
                const y = activeProfile.floor - rest[3 * i + 1] / EXPERIMENT_UNIT;
                if (y > 498 && y < 692) underMask[i] |= 2;
                if (y > 936) underMask[i] |= 4;
              }
            }
          } else if (
            activeProfile.hasOutfitLayers &&
            !activeProfile.useMaleWardrobeV1 &&
            !activeProfile.useFemaleWardrobeV1 &&
            !activeProfile.useSolWardrobeAndHair
          ) {
            if (tag === 'Cabelo') layerTag.fill(1, a, b);
            else if (tag === 'Roupa · Camiseta' || tag === 'Roupa · Camiseta · mangas') layerTag.fill(2, a, b);
            else if (tag === 'Roupa · Shorts' || tag === 'Roupa · Saia') layerTag.fill(3, a, b);
            else if (tag === 'Roupa · Bracelete') layerTag.fill(4, a, b);
            else if (tag === 'Roupa · Botas') layerTag.fill(5, a, b);
            else if (!activeProfile.photoHuman && (tag === 'Tronco' || tag === 'Flancos' || tag === 'Costas')) {
              for (let i = a; i < b; i++) {
                const y = activeProfile.floor - rest[3 * i + 1] / EXPERIMENT_UNIT;
                if (y > 332 && y < 498) underMask[i] |= 1;
                if (y > 514 && y < 658) underMask[i] |= 2;
              }
            } else if (!activeProfile.photoHuman && tag.startsWith('Braços')) {
              for (let i = a; i < b; i++) {
                const gx = Math.abs(rest[3 * i]) / EXPERIMENT_UNIT;
                const gy = activeProfile.floor - rest[3 * i + 1] / EXPERIMENT_UNIT;
                const uy = armAngle ? armPy + (gx - armPx) * armSa + (gy - armPy) * armCa : gy;
                if (uy < 382) underMask[i] |= 1;
              }
            } else if (!activeProfile.photoHuman && tag.startsWith('Pernas')) {
              for (let i = a; i < b; i++) {
                const y = activeProfile.floor - rest[3 * i + 1] / EXPERIMENT_UNIT;
                if (y > 514 && y < 658) underMask[i] |= 2;
                if (y > 988) underMask[i] |= 4;
              }
            }
          }
        }

        // Optional gerador-v2 triangulated 3D mesh wardrobe & layered spring-physics hair wig
        const hasV2WardrobeOrHair = Boolean(
          activeProfile.useMeshWardrobeV2 ||
            activeProfile.useMaleWardrobeV2 ||
            activeProfile.useFemaleWardrobeV2 ||
            activeProfile.useSolWardrobeAndHair ||
            activeProfile.useSoraNative
        );
        let wardrobePieces: Array<
          | BoundElfWardrobePiece
          | SoraGpuWardrobePiece
          | BoundMaleWardrobeV2Piece
          | BoundFemaleWardrobeV2Piece
          | BoundSolWardrobePiece
        > = [];
        let hairWig: BoundElfHair | SoraGpuHairWig | BoundMaleHair | BoundFemaleHair | BoundSolHair | null = null;
        if (soraBuilt && rig) {
          wardrobePieces = soraBuilt.bindWardrobeGpu(rig.boneTex, rig.sitParams);
          hairWig = soraBuilt.hairWig;
          for (const p of wardrobePieces) disposables.push(p);
          disposables.push(hairWig);
        } else if (activeProfile.useMeshWardrobeV2) {
          wardrobePieces = bindElfWardrobeV2(
            scene,
            buildElfWardrobeV2Data(),
            activeProfile.arm,
            activeProfile.leg,
            activeProfile.maxLegAdduction ?? 0
          );
          hairWig = bindElfHairV2(scene, buildElfHairV2Data());
          for (const p of wardrobePieces) disposables.push(p);
          disposables.push(hairWig);
        } else if (activeProfile.useMaleWardrobeV2) {
          wardrobePieces = bindMaleWardrobeV2(
            scene,
            buildMaleWardrobeV2Data(),
            activeProfile.arm,
            activeProfile.leg,
            activeProfile.maxLegAdduction ?? 0,
            activeProfile.faceOffsetY ?? 0
          );
          hairWig = bindMaleHairV2(scene, buildMaleHairV2Data());
          for (const p of wardrobePieces) disposables.push(p);
          disposables.push(hairWig);
        } else if (activeProfile.useFemaleWardrobeV2) {
          wardrobePieces = ariaPaintRig
            ? bindFemaleWardrobeV2PaintFlow(scene, buildFemaleWardrobeV2Data(), ariaPaintRig)
            : bindFemaleWardrobeV2(
                scene,
                buildFemaleWardrobeV2Data(),
                activeProfile.arm,
                activeProfile.leg,
                activeProfile.maxLegAdduction ?? 0,
                activeProfile.faceOffsetY ?? 0
              );
          hairWig = bindFemaleHairV2(scene, buildFemaleHairV2Data());
          for (const p of wardrobePieces) disposables.push(p);
          disposables.push(hairWig);
        } else if (activeProfile.useSolWardrobeAndHair) {
          wardrobePieces = bindSolWardrobe(
            scene,
            buildSolWardrobeData(),
            activeProfile.arm,
            activeProfile.leg,
            activeProfile.maxLegAdduction ?? 0,
            activeProfile.faceOffsetY ?? 0
          );
          hairWig = bindSolHair(scene, buildSolHairData());
          for (const p of wardrobePieces) disposables.push(p);
          disposables.push(hairWig);
        }

        // Separate 3D triangulated cloth layers for V1 (loose sporty/athletic garments)
        let v1WardrobePieces: Array<BoundMaleWardrobePiece | BoundFemaleWardrobeV1Piece> = [];
        if (activeProfile.useMaleWardrobeV1) {
          v1WardrobePieces = bindMaleWardrobeV1(
            scene,
            buildMaleWardrobeV1Data(),
            activeProfile.arm,
            activeProfile.leg,
            activeProfile.maxLegAdduction ?? 0,
            activeProfile.faceOffsetY ?? 0
          );
          for (const p of v1WardrobePieces) disposables.push(p);
        } else if (activeProfile.useFemaleWardrobeV1) {
          v1WardrobePieces = ariaPaintRig
            ? bindFemaleWardrobeV1PaintFlow(scene, buildFemaleWardrobeV1Data(), ariaPaintRig)
            : bindFemaleWardrobeV1(
                scene,
                buildFemaleWardrobeV1Data(),
                activeProfile.arm,
                activeProfile.leg,
                activeProfile.maxLegAdduction ?? 0,
                activeProfile.faceOffsetY ?? 0
              );
          for (const p of v1WardrobePieces) disposables.push(p);
        }

        // Humanoit 2D Sewing Pattern & PBD Draped Garment (bound to extracted live body silhouette)
        const bodyEnvelope = extractCharacterBodyEnvelope(rest);
        const humanoitGarmentBound: BoundHumanoitPatternGarment = createBoundHumanoitPatternGarment(
          scene,
          bodyEnvelope,
          DEFAULT_HUMANOIT_GARMENT
        );
        disposables.push(humanoitGarmentBound);

        let humanoitCursorGazeOn = false;
        let gazeTarget = { gazeX: 0, gazeY: 0, headYawDeg: 0, limited: false };
        let smoothGaze = { gazeX: 0, gazeY: 0, headYawDeg: 0 };
        let gazeSettled = true;
        const eyeOriginWorld = new THREE.Vector3(0, activeProfile.headFocusY ?? 1.54, 0.09);

        const collectHairMeshes = (): THREE.Mesh[] => {
          if (!hairWig) return [];
          const maybePieces = (hairWig as { pieces?: Array<{ mesh: THREE.Mesh }> }).pieces;
          if (Array.isArray(maybePieces)) return maybePieces.map((p) => p.mesh);
          const out: THREE.Mesh[] = [];
          const maybeGroup = (hairWig as { group?: THREE.Object3D }).group;
          maybeGroup?.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) out.push(obj as THREE.Mesh);
          });
          return out;
        };

        const baseBodyPoints = visible.filter((i) => i < n);
        const allTipsSource = fingersGeo.index ? Array.from(fingersGeo.index.array as ArrayLike<number>) : [];
        const isFemaleUnified = Boolean(activeProfile.supportsFemaleOutfitSwitch);
        let femaleOutfitCur: FemaleOutfitMode = 'social';
        const layerState: OutfitLayersState = { ...ALL_LAYERS_ON };
        let hairModeCur: ElfHairMode = 'full';
        let hairFlowOn = true;
        let isolateClothesOn = false;
        let isolateHairOn = false;

        const isPointVisible = (idx: number): boolean => {
          if (armsHidden && isArm[idx]) return false;
          if (!activeProfile.hasOutfitLayers) return true;
          const lt = layerTag[idx];
          if (activeProfile.photoHuman && isolateClothesOn) {
            if (lt === 2) return layerState.shirt;
            if (lt === 3) return layerState.skort;
            return false;
          }
          if (lt === 1) return layerState.hair;
          if (lt === 2) return layerState.shirt;
          if (lt === 3) return layerState.skort;
          if (lt === 4) return layerState.bracelet;
          if (lt === 5) return layerState.boots;
          if (!isFemaleUnified || femaleOutfitCur === 'social') {
            const um = underMask[idx];
            if ((um & 1) && layerState.shirt) return false;
            if ((um & 2) && layerState.skort) return false;
            if ((um & 4) && layerState.boots) return false;
            if ((um & 8) && layerState.blazer) return false;
          }
          return true;
        };

        const slotEnabled = (
          slot:
            | BoundElfWardrobePiece['slot']
            | BoundMaleWardrobeV2Piece['slot']
            | BoundFemaleWardrobeV2Piece['slot']
            | BoundSolWardrobePiece['slot']
        ): boolean => {
          if (slot === 'top' || slot === 'shirt') return layerState.shirt;
          if (slot === 'blazer') return layerState.blazer;
          if (slot === 'shorts' || slot === 'skort') return layerState.skort;
          if (slot === 'bracelet') return layerState.bracelet;
          return layerState.boots;
        };

        const rebuildVisibility = () => {
          const pts: number[] = [];
          for (let k = 0; k < baseBodyPoints.length; k++) {
            const idx = baseBodyPoints[k];
            if (isPointVisible(idx)) pts.push(idx);
          }
          bodyGeo.setIndex(new THREE.BufferAttribute(new Uint32Array(pts), 1));

          const hideBareFeet = Boolean(
            activeProfile.hasOutfitLayers &&
            !activeProfile.photoHuman &&
            !activeProfile.useSoraNative &&
            !activeProfile.useSolWardrobeAndHair &&
            (isFemaleUnified
              ? femaleOutfitCur === 'social' && layerState.boots
              : !activeProfile.useMaleWardrobeV1 && !activeProfile.useFemaleWardrobeV1 && layerState.boots)
          );
          const tips: number[] = [];
          for (let k = 0; k < allTipsSource.length; k += 3) {
            const a = allTipsSource[k];
            const handTri = isArm[n + a] === 1;
            if (handTri && armsHidden) continue;
            if (!handTri && hideBareFeet) continue;
            tips.push(a, allTipsSource[k + 1], allTipsSource[k + 2]);
          }
          fingersGeo.setIndex(new THREE.BufferAttribute(new Uint32Array(tips), 1));

          if (isFemaleUnified) {
            const anyCloth =
              femaleOutfitCur === 'social'
                ? layerState.shirt || layerState.blazer || layerState.skort || layerState.boots
                : femaleOutfitCur === 'casual'
                  ? layerState.shirt || layerState.skort
                  : false;
            if (!anyCloth && isolateClothesOn) {
              isolateClothesOn = false;
              setIsolateClothes(false);
            }
            if (hairModeCur === 'off' && isolateHairOn) {
              isolateHairOn = false;
              setIsolateHair(false);
            }
            const isolateAny = isolateClothesOn || isolateHairOn;
            bodyPoints.visible = !isolateAny;
            extremities.visible = !isolateAny;
            features.mesh.visible = !isolateAny;
            if (isolateAny && lines.visible) {
              lines.visible = false;
              setWire(false);
            }
            for (const p of wardrobePieces) {
              p.mesh.visible =
                femaleOutfitCur === 'social' &&
                !isolateHairOn &&
                slotEnabled(p.slot) &&
                !(armsHidden && p.zone === 'Braços');
            }
            for (const p of v1WardrobePieces) {
              p.mesh.visible =
                femaleOutfitCur === 'casual' &&
                !isolateHairOn &&
                (p.slot === 'shirt' ? layerState.shirt : layerState.skort);
            }
            hairWig?.show(isolateClothesOn ? 'off' : hairModeCur, hairFlowOn);
            return;
          }

          if (hasV2WardrobeOrHair) {
            const anyCloth =
              activeProfile.useSoraNative || activeProfile.useSolWardrobeAndHair
                ? layerState.shirt || layerState.skort
                : layerState.shirt ||
                  layerState.skort ||
                  layerState.boots ||
                  (activeProfile.useMaleWardrobeV2 || activeProfile.useFemaleWardrobeV2
                    ? layerState.blazer
                    : layerState.bracelet);
            if (!anyCloth && isolateClothesOn) {
              isolateClothesOn = false;
              setIsolateClothes(false);
            }
            if (hairModeCur === 'off' && isolateHairOn) {
              isolateHairOn = false;
              setIsolateHair(false);
            }
            const isolateAny = isolateClothesOn || isolateHairOn;
            bodyPoints.visible = !isolateAny;
            extremities.visible = !isolateAny;
            features.mesh.visible = !isolateAny;
            if (isolateAny && lines.visible) {
              lines.visible = false;
              setWire(false);
            }
            for (const p of wardrobePieces) {
              p.mesh.visible = !isolateHairOn && slotEnabled(p.slot) && !(armsHidden && p.zone === 'Braços');
            }
            hairWig?.show(isolateClothesOn ? 'off' : hairModeCur, hairFlowOn);
          }

          if (activeProfile.useMaleWardrobeV1 || activeProfile.useFemaleWardrobeV1) {
            const anyCloth = layerState.shirt || layerState.skort;
            if (!anyCloth && isolateClothesOn) {
              isolateClothesOn = false;
              setIsolateClothes(false);
            }
            bodyPoints.visible = !isolateClothesOn;
            extremities.visible = !isolateClothesOn;
            features.mesh.visible = !isolateClothesOn;
            if (isolateClothesOn && lines.visible) {
              lines.visible = false;
              setWire(false);
            }
            for (const p of v1WardrobePieces) {
              p.mesh.visible = p.slot === 'shirt' ? layerState.shirt : layerState.skort;
            }
          }

          if (activeProfile.photoHuman) {
            const anyCloth = layerState.shirt || layerState.skort;
            if (!anyCloth && isolateClothesOn) {
              isolateClothesOn = false;
              setIsolateClothes(false);
              const ptsAll: number[] = [];
              for (let k = 0; k < baseBodyPoints.length; k++) {
                const idx = baseBodyPoints[k];
                if (isPointVisible(idx)) ptsAll.push(idx);
              }
              bodyGeo.setIndex(new THREE.BufferAttribute(new Uint32Array(ptsAll), 1));
            }
            bodyPoints.visible = true;
            extremities.visible = !isolateClothesOn;
            features.mesh.visible = !isolateClothesOn;
            if (isolateClothesOn && lines.visible) {
              lines.visible = false;
              setWire(false);
            }
          }
        };

        // Wireframe diagnostic grid for facial sculpted strips
        const wireIndices: number[] = [];
        for (const { start, n: pn, m: pm } of features.pieces) {
          const dx = Math.ceil(pn / 17);
          const dy = Math.ceil(pm / 6);
          for (let i = 0; i <= pn; i++) {
            for (let j = 0; j <= pm; j++) {
              const p = start + i * (pm + 1) + j;
              if (i < pn && (j % dy === 0 || j === pm)) wireIndices.push(p, p + pm + 1);
              if (j < pm && (i % dx === 0 || i === pn)) wireIndices.push(p, p + 1);
            }
          }
        }
        const wireGeo = new THREE.BufferGeometry();
        wireGeo.setAttribute('position', features.mesh.geometry.attributes.position);
        wireGeo.setIndex(wireIndices);
        const wireMat = new THREE.LineBasicMaterial({ color: 0x275362, transparent: true, opacity: 0.72 });
        const lines = new THREE.LineSegments(wireGeo, wireMat);
        lines.matrixAutoUpdate = false;
        lines.frustumCulled = false;
        lines.visible = false;
        scene.add(lines);
        disposables.push(wireGeo, wireMat);

        features.mesh.material.polygonOffset = true;
        features.mesh.material.polygonOffsetFactor = 1;
        features.mesh.material.polygonOffsetUnits = 1;

        // X-ray overlay: Paint-Flow 3D brushstroke splines when in Rig de Tinta, or classic anatomical skeleton otherwise
        let boneOverlayScene = new THREE.Scene();
        let overlayVisible = false;
        let boneCount = 0;
        let syncBoneOverlay: () => void;
        let setOverlayVisible: (v: boolean) => void;

        if (ariaPaintRig) {
          const paintOverlay = createAriaPaintFlowOverlay(ariaPaintRig, renderer.getPixelRatio());
          boneOverlayScene = paintOverlay.scene;
          disposables.push(paintOverlay);
          syncBoneOverlay = () => {
            paintOverlay.sync(overlayVisible, renderer.getPixelRatio());
          };
          setOverlayVisible = (v: boolean) => {
            overlayVisible = v;
            paintOverlay.setVisible(v);
          };
        } else {
          const activeRig = rig!;
          const helper = new THREE.SkeletonHelper(activeRig.bones[0]);
          const helperMat = helper.material as THREE.LineBasicMaterial;
          helperMat.depthTest = false;
          helperMat.depthWrite = false;
          helperMat.transparent = true;
          helperMat.opacity = 0.94;
          helper.renderOrder = 50;
          helper.visible = false;
          boneOverlayScene.add(helper);
          disposables.push(helper);

          boneCount = activeRig.bones.length;
          const jointPositions = new Float32Array(boneCount * 3);
          const jointColors = new Float32Array(boneCount * 3);
          const jointSizes = new Float32Array(boneCount);
          for (let bi = 0; bi < boneCount; bi++) {
            const bName = activeRig.bones[bi].name || '';
            const isFingerOrToe = /Polegar|Indicador|Médio|Anelar|Mínimo|Mindinho|DedosPé/.test(bName);
            const isMidJoint = /Antebraço|Palma|Mandíbula|TopoCabeça|Metatarso|Calcanhar/.test(bName);
            if (isFingerOrToe) {
              jointColors[3 * bi] = 0.48;
              jointColors[3 * bi + 1] = 0.96;
              jointColors[3 * bi + 2] = 0.78;
              jointSizes[bi] = 5.4;
            } else if (isMidJoint) {
              jointColors[3 * bi] = 0.44;
              jointColors[3 * bi + 1] = 0.90;
              jointColors[3 * bi + 2] = 1.0;
              jointSizes[bi] = 7.4;
            } else {
              jointColors[3 * bi] = 1.0;
              jointColors[3 * bi + 1] = 0.81;
              jointColors[3 * bi + 2] = 0.42;
              jointSizes[bi] = 9.4;
            }
          }
          const jointGeo = new THREE.BufferGeometry();
          jointGeo.setAttribute('position', new THREE.BufferAttribute(jointPositions, 3));
          jointGeo.setAttribute('jColor', new THREE.BufferAttribute(jointColors, 3));
          jointGeo.setAttribute('jSize', new THREE.BufferAttribute(jointSizes, 1));
          const jointMat = new THREE.ShaderMaterial({
            uniforms: { dpr: { value: renderer.getPixelRatio() } },
            depthTest: false,
            depthWrite: false,
            transparent: true,
            vertexShader: `attribute vec3 jColor; attribute float jSize; uniform float dpr; varying vec3 vCol;
            void main(){
              vCol = jColor;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              gl_PointSize = jSize * dpr;
            }`,
            fragmentShader: `varying vec3 vCol;
            void main(){
              vec2 uv = gl_PointCoord - 0.5;
              float r = length(uv);
              if(r > 0.5) discard;
              float rim = smoothstep(0.32, 0.48, r);
              vec3 col = mix(vCol, vec3(0.08, 0.09, 0.14), rim * 0.88);
              gl_FragColor = vec4(col, 0.96);
            }`,
          });
          const jointPoints = new THREE.Points(jointGeo, jointMat);
          jointPoints.frustumCulled = false;
          jointPoints.renderOrder = 51;
          jointPoints.visible = false;
          boneOverlayScene.add(jointPoints);
          disposables.push(jointGeo, jointMat);

          syncBoneOverlay = () => {
            if (!overlayVisible) return;
            activeRig.bones[0].updateMatrixWorld(true);
            for (let bi = 0; bi < boneCount; bi++) {
              const e = activeRig.bones[bi].matrixWorld.elements;
              jointPositions[3 * bi] = e[12];
              jointPositions[3 * bi + 1] = e[13];
              jointPositions[3 * bi + 2] = e[14];
            }
            jointGeo.attributes.position.needsUpdate = true;
            jointMat.uniforms.dpr.value = renderer.getPixelRatio();
          };
          setOverlayVisible = (v: boolean) => {
            overlayVisible = v;
            helper.visible = v;
            jointPoints.visible = v;
          };
        }

        // Mutable loop state
        let handSide = 1;
        let detailView: DetailView = null;
        let face = false;
        let spinning = false;
        let painting = false;
        let dirty = true;
        let isPlaying = false;
        let startMs = 0;
        let currentAction: ExperimentAction = 'idle';
        let currentSeconds = 0;
        let rate = 1;
        let trackZ = 0;
        let trackY = 0;
        let armsHidden = false;
        let edgesOn = true;
        let anime2dOn = !activeProfile.photoHuman;
        let clayOn = false;
        let animeFpsOn = false;
        let isTalking = false;
        let voiceTime = 0;
        let inkHex = '#b14456';
        let brushRadiusMeters = 0.014;
        const history: Array<Map<number, Uint8Array | null>> = [];
        const facePaint = new Map<number, Uint8Array>();

        const defaultClose = activeProfile.defaultCloseLegs ?? 0;
        const state = {
          blink: 0,
          gaze: 0,
          open: 0,
          smile: 0,
          head: 0,
          raise: 0,
          bend: 0,
          armTwist: 0,
          forearmTwist: 0,
          closeLegs: defaultClose,
          tiptoe: 0,
          toeCurl: 0,
          zipOpen: 0,
          handGrip: 0,
          fingerCurls: null as [number, number, number, number, number] | null,
        };
        const pivot = rig
          ? rig.bones[3].getWorldPosition(new THREE.Vector3())
          : new THREE.Vector3(0, (activeProfile.floor - 248) * EXPERIMENT_UNIT, -6 * EXPERIMENT_UNIT);
        const tmpHeadTrack = new THREE.Vector3();
        const tracked = new THREE.Vector3();
        let lastZipOpen = 0;
        let lastZipTilt = 0;
        let paintSmearOn = true;
        let paintFlowVal = 0.6;
        if (!ariaPaintRig && pointMat.uniforms.uPaintFlow) {
          pointMat.uniforms.uPaintFlow.value = paintFlowVal;
        }
        let currentGlbHandClip: GlbHandClipId = 'openClose';
        let activeCmuClip: UniversalClip | null = null;
        const universalPoseScratch = createEmptyUniversalPose();
        const cmuFingerCurlScratch: [[number, number, number, number, number], [number, number, number, number, number]] = [
          [0.14, 0.18, 0.24, 0.3, 0.36],
          [0.14, 0.18, 0.24, 0.3, 0.36],
        ];
        const cmuFingerSplayScratch: [[number, number, number, number, number], [number, number, number, number, number]] = [
          [0, 0, 0, 0, 0],
          [0, 0, 0, 0, 0],
        ];
        const cmuMovementScratch: MotionSample = {
          drop: 0,
          back: 0,
          lean: 0,
          travel: 0,
          reach: 0,
          swing: 0,
          feet: [
            [0, 0, 0],
            [0, 0, 0],
          ],
          toeBend: [0, 0],
          sit: 0,
          universalPose: universalPoseScratch,
          fingerCurl: cmuFingerCurlScratch,
          fingerSplay: cmuFingerSplayScratch,
        };
        const paintMovement: MotionSample = {
          drop: 0,
          back: 0,
          lean: 0,
          travel: 0,
          reach: 0,
          swing: 0,
          feet: [
            [0, 0, 0],
            [0, 0, 0],
          ],
          toeBend: [0, 0],
          sit: 0,
          zipOpen: 0,
          zipPullTilt: 0,
          zipFlutter: 0,
          zipHold: 0,
          zipTravel: 0,
          zipPull: 0,
          armElbowBend: [0, 0],
        };
        const duration = () =>
          currentAction === 'walk'
            ? EXPERIMENT_PERIOD * 4
            : currentAction === 'tiptoe'
              ? 6.0
              : currentAction === 'zipper'
                ? 7.0
                : currentAction === 'handsGlb'
                  ? GLB_HAND_CLIPS[currentGlbHandClip].duration
                  : currentAction === 'cmu' && activeCmuClip
                    ? activeCmuClip.duration
                    : 2;

        const factor = (k: keyof SlidersState) =>
          k === 'head' || k === 'raise' || k === 'bend' || k === 'armTwist' || k === 'forearmTwist' || k === 'toeCurl'
            ? Math.PI / 180
            : 0.01;

        function detailCenter() {
          if (ariaPaintRig && flowBinding) {
            if (detailView === 'hands') {
              const part = detail.extra.parts.find((p) => p.side === handSide && p.name === 'palma');
              if (part) {
                const ptIdx = n + part.start + Math.floor((part.end - part.start) / 2) + 8;
                const j = 3 * ptIdx;
                const o = 4 * ptIdx;
                return ariaPaintRig.evalMatrixAtFlow(
                  rest[j],
                  rest[j + 1],
                  rest[j + 2],
                  flowBinding[o],
                  flowBinding[o + 1],
                  flowBinding[o + 2],
                  flowBinding[o + 3],
                  new THREE.Vector3()
                );
              }
              return ariaPaintRig.handCenterWorld(handSide > 0 ? 1 : -1, new THREE.Vector3());
            }
            if (detailView === 'zipperHands') {
              const zc = ariaPaintRig.zipperTabWorld(new THREE.Vector3());
              zc.x -= 0.012;
              return zc;
            }
            if (detailView === 'zipper') {
              const zc = ariaPaintRig.zipperTabWorld(new THREE.Vector3());
              return new THREE.Vector3(zc.x * 0.28, (activeProfile.floor - 386) * EXPERIMENT_UNIT, zc.z);
            }
            return new THREE.Vector3(0, 0.056, 0.053);
          }
          const activeRig = rig!;
          if (detailView === 'hands') {
            const part = detail.extra.parts.find((p) => p.side === handSide && p.name === 'palma');
            if (!part) {
              const wr = activeRig.bones[handSide === 1 ? 6 : 9].matrixWorld.elements;
              return new THREE.Vector3(wr[12], wr[13] - (activeProfile.photoHuman ? 0.072 : 0.04), wr[14]);
            }
            const ptIdx = n + part.start + Math.floor((part.end - part.start) / 2) + 8;
            return activeRig.evalPoint(ptIdx, rest, new THREE.Vector3());
          }
          if (detailView === 'zipperHands') {
            const [tx, ty, tz] = sampleFemaleJacketZipperTabCenter(lastZipOpen, lastZipTilt);
            return new THREE.Vector3(
              tx * EXPERIMENT_UNIT,
              (activeProfile.floor - ty) * EXPERIMENT_UNIT,
              tz * EXPERIMENT_UNIT
            );
          }
          if (detailView === 'zipper') {
            const [tx, , tz] = sampleFemaleJacketZipperTabCenter(lastZipOpen, lastZipTilt);
            return new THREE.Vector3(
              tx * EXPERIMENT_UNIT * 0.28,
              (activeProfile.floor - 386) * EXPERIMENT_UNIT,
              tz * EXPERIMENT_UNIT
            );
          }
          const a = activeRig.bones[12].matrixWorld.elements;
          const b = activeRig.bones[15].matrixWorld.elements;
          return new THREE.Vector3(0, 0.056, (a[14] + b[14]) / 2 + 0.053);
        }

        function track(z: number, y: number) {
          const dz = z - trackZ;
          const dy = y - trackY;
          camera.position.z += dz;
          controls.target.z += dz;
          camera.position.y += dy;
          controls.target.y += dy;
          trackZ = z;
          trackY = y;
        }

        let lastHudSyncMs = 0;
        let lastSitOut: boolean | null = null;
        let lastHidePlay: boolean | null = null;
        let lastSliderSyncMs = 0;

        function apply() {
          const sampleSec =
            animeFpsOn && isPlaying && currentAction !== 'idle'
              ? Math.floor(currentSeconds * 12) / 12
              : currentSeconds;
          stageProps.setAction(currentAction);

          let travel = 0;
          let back = 0;
          let fo: MotionSample['faceOverride'];
          let headMatrix: THREE.Matrix4;

          if (ariaPaintRig) {
            const rigPoseState = {
              ...state,
              closeLegs: state.closeLegs,
              armTwist: state.armTwist,
              forearmTwist: state.forearmTwist,
              jawOpen: isTalking
                ? 0.07 + 0.89 * Math.pow(Math.sin(voiceTime * 10), 2) * (0.61 + 0.39 * Math.pow(Math.cos(voiceTime * 3), 2))
                : state.open,
              tiptoe: state.tiptoe,
              toeCurl: state.toeCurl,
              zipOpen: state.zipOpen,
            };
            const pf = ariaPaintRig.update(currentAction, sampleSec, rigPoseState);
            lastZipOpen = pf.zipOpen;
            lastZipTilt = pf.zipPullTilt;
            fo = pf.faceOverride;
            paintMovement.zipOpen = pf.zipOpen;
            paintMovement.zipPullTilt = pf.zipPullTilt;
            paintMovement.zipFlutter = pf.zipFlutter + pf.lapelLag * 0.45;
            paintMovement.zipHold = pf.zipHold;
            paintMovement.zipTravel = pf.zipTravel;
            paintMovement.zipPull = pf.zipPull;
            paintMovement.armElbowBend = pf.armElbowBend;
            cpuPoseDirty = true;

            if (femaleOutfitCur === 'social') {
              for (const p of wardrobePieces) p.pose(rigPoseState, paintMovement);
            } else if (femaleOutfitCur === 'casual') {
              for (const p of v1WardrobePieces) p.pose(rigPoseState, paintMovement);
            }
            (hairWig as BoundFemaleHair | null)?.pose(rigPoseState, paintMovement, {
              head: ariaPaintRig.headMatrix,
              torsoMatrix: ariaPaintRig.torsoMatrix,
            });
            headMatrix = ariaPaintRig.headMatrix;
          } else {
            const activeRig = rig!;
            let movement: MotionSample;
            if (currentAction === 'cmu' && activeCmuClip) {
              sampleUniversalClip(activeCmuClip, sampleSec, universalPoseScratch);
              cmuMovementScratch.universalPose = universalPoseScratch;
              const hasCapturedHands = sampleUniversalClipHands(
                activeCmuClip,
                sampleSec,
                cmuFingerCurlScratch,
                cmuFingerSplayScratch
              );
              if (!hasCapturedHands) {
                const tag = `${activeCmuClip.category} ${activeCmuClip.name}`.toLowerCase();
                const isCombat = /combat|punch|box|soco|lut|kick|chut|sword|espada|attack/.test(tag);
                const isWave = /wave|aceno|hello|greet|sauda/.test(tag);
                const isDance = /dance|danç|danc|ballet|salsa|disco/.test(tag);
                const isWalkRun = /walk|andar|run|corr|sprint|jog|march|salto|jump|pulo/.test(tag);
                const ph = (sampleSec / Math.max(0.2, activeCmuClip.duration)) * Math.PI * 2;
                for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
                  const sign = sideIdx === 0 ? 1 : -1;
                  const dstC = cmuFingerCurlScratch[sideIdx];
                  const dstS = cmuFingerSplayScratch[sideIdx];
                  for (let f = 0; f < 5; f++) {
                    if (isCombat) {
                      dstC[f] = 0.92 + (f === 0 ? -0.02 : 0.04) + 0.03 * Math.sin(ph + f * 0.25);
                      dstS[f] = 0;
                    } else if (isWave && sideIdx === 1) {
                      dstC[f] = 0.04 + 0.03 * Math.sin(ph * 2 + f * 0.45);
                      dstS[f] = (2 - f) * 0.05;
                    } else if (isDance) {
                      dstC[f] = 0.12 + f * 0.065 + 0.08 * Math.sin(ph * 2 + f * 0.55 + sign);
                      dstS[f] = (2 - f) * 0.036;
                    } else if (isWalkRun) {
                      dstC[f] = 0.18 + f * 0.055 + 0.06 * Math.cos(ph) * sign;
                      dstS[f] = (2 - f) * 0.012;
                    } else {
                      dstC[f] = 0.14 + f * 0.05 + 0.045 * Math.sin(ph + f * 0.35 + sign * 0.25);
                      dstS[f] = (2 - f) * 0.018;
                    }
                  }
                }
              }
              cmuMovementScratch.fingerCurl = cmuFingerCurlScratch;
              cmuMovementScratch.fingerSplay = cmuFingerSplayScratch;
              movement = cmuMovementScratch;
            } else {
              movement = sampleExperimentAction(
                currentAction,
                sampleSec,
                activeProfile.arm,
                activeProfile.leg,
                currentGlbHandClip
              );
            }
            lastZipOpen = movement.zipOpen ?? state.zipOpen ?? 0;
            lastZipTilt = movement.zipPullTilt ?? 0;
            travel = movement.travel;
            back = movement.back;
            fo = movement.faceOverride;
            const effectiveClose =
              (activeProfile.maxLegAdduction ?? 0) > 0 && currentAction !== 'idle'
                ? Math.max(state.closeLegs, 0.92)
                : state.closeLegs;
            const rigPoseState = {
              ...state,
              closeLegs: effectiveClose,
              armTwist: state.armTwist,
              forearmTwist: state.forearmTwist,
              jawOpen: isTalking
                ? 0.07 + 0.89 * Math.pow(Math.sin(voiceTime * 10), 2) * (0.61 + 0.39 * Math.pow(Math.cos(voiceTime * 3), 2))
                : fo
                  ? Math.min(1, Math.max(state.open, fo.open ?? 0))
                  : state.open,
              tiptoe: state.tiptoe,
              toeCurl: state.toeCurl,
              zipOpen: state.zipOpen,
              handGrip: state.handGrip,
              fingerCurls: state.fingerCurls,
            };
            // 100% GPU bone-palette skinning (uploads 20 KB DataTexture instead of 12.5 MB vertex buffers!)
            activeRig.poseGpu(rigPoseState, movement);
            cpuPoseDirty = true;

            if (isFemaleUnified) {
              if (femaleOutfitCur === 'social') {
                for (const p of wardrobePieces) p.pose(rigPoseState, movement);
              } else if (femaleOutfitCur === 'casual') {
                for (const p of v1WardrobePieces) p.pose(rigPoseState, movement);
              }
              hairWig?.pose(rigPoseState, movement, activeRig);
            } else {
              if (hasV2WardrobeOrHair) {
                for (const p of wardrobePieces) p.pose(rigPoseState, movement);
                hairWig?.pose(rigPoseState, movement, activeRig);
              }
              if (activeProfile.useMaleWardrobeV1 || activeProfile.useFemaleWardrobeV1) {
                for (const p of v1WardrobePieces) p.pose(rigPoseState, movement);
              }
            }
            headMatrix = activeRig.head;
          }

          const poseState = isTalking
            ? {
                ...state,
                open: 0.07 + 0.89 * Math.pow(Math.sin(voiceTime * 10), 2) * (0.61 + 0.39 * Math.pow(Math.cos(voiceTime * 3), 2)),
                blink: Math.max(0, 1 - Math.abs((voiceTime % 3.1) - 2.45) / 0.14),
              }
            : fo
              ? {
                  ...state,
                  blink: Math.min(1, Math.max(state.blink, fo.blink ?? 0)),
                  gaze: THREE.MathUtils.clamp(state.gaze + (fo.gaze ?? 0), -1, 1),
                  open: Math.min(1, Math.max(state.open, fo.open ?? 0)),
                  smile: Math.min(1, Math.max(state.smile, fo.smile ?? 0)),
                }
              : state;

          syncBoneOverlay();
          if (detailView) {
            const center = detailCenter();
            const delta = center.clone().sub(tracked);
            controls.target.add(delta);
            camera.position.add(delta);
            tracked.add(delta);
          } else if (face) {
            if (ariaPaintRig) {
              tmpHeadTrack.copy(pivot).applyMatrix4(ariaPaintRig.headMatrix);
              track(tmpHeadTrack.z - pivot.z, tmpHeadTrack.y - pivot.y);
            } else {
              const neck = rig!.bones[3].matrixWorld.elements;
              track(neck[14] - pivot.z, neck[13] - pivot.y);
            }
          } else {
            track(travel - back * (currentAction === 'tiptoe' ? 0.32 : 0.5), 0);
          }

          // Throttle React HUD state updates during continuous animation (~10 Hz) to avoid 60 Hz DOM reconciliation
          const nowMs = performance.now();
          if (!isPlaying || nowMs - lastHudSyncMs >= 100) {
            lastHudSyncMs = nowMs;
            setSeconds(currentSeconds);
            setTimeRatio(duration() > 0 ? currentSeconds / duration() : 0);
          }
          const sitOut = currentAction === 'sit' && currentSeconds >= 2;
          if (sitOut !== lastSitOut) {
            lastSitOut = sitOut;
            setSitLabel(sitOut ? 'Levantar' : 'Sentar');
          }
          const hidePlay = currentAction === 'sit' && !isPlaying && (currentSeconds >= 2 || currentSeconds <= 0);
          if (hidePlay !== lastHidePlay) {
            lastHidePlay = hidePlay;
            setHidePlayBtn(hidePlay);
          }

          // Face runs head transform on GPU and skips vertex rebuild whenever expressions are unchanged
          features.update(poseState, headMatrix);
          lines.matrix.copy(headMatrix);
          lines.matrixWorldNeedsUpdate = true;
          if (facePaint.size > 0) {
            for (const [i, c] of facePaint) features.colors.set(c, i);
            features.mesh.geometry.attributes.pigment.needsUpdate = true;
          }
          dirty = true;
        }

        function resize() {
          const w = Math.max(1, mountEl.clientWidth);
          const hPx = Math.max(1, mountEl.clientHeight);
          renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
          renderer.setSize(w, hPx, false);
          const aspect = w / hPx;
          const h =
            detailView === 'hands'
              ? Math.max(activeProfile.isMecha ? 0.22 : 0.138, (activeProfile.isMecha ? 0.18 : 0.128) / aspect)
              : detailView === 'zipperHands'
                ? Math.max(0.148, 0.135 / aspect)
                : detailView === 'zipper'
                  ? Math.max(0.32, 0.27 / aspect)
                  : detailView === 'feet'
                  ? Math.max(activeProfile.isMecha ? 0.34 : 0.205, (activeProfile.isMecha ? 0.36 : 0.24) / aspect)
                  : face
                    ? Math.max(
                        activeProfile.hasTacticalRobotics ? 0.30 : activeProfile.isMecha ? 0.48 : 0.215,
                        (activeProfile.hasTacticalRobotics ? 0.24 : activeProfile.isMecha ? 0.42 : 0.165) / aspect
                      )
                    : currentAction === 'tiptoe'
                      ? Math.max(1.22, 0.54 / aspect)
                      : currentAction === 'zipper'
                        ? Math.max(0.68, 0.42 / aspect)
                        : currentAction === 'handsGlb'
                          ? Math.max(0.56, 0.36 / aspect)
                          : Math.max(activeProfile.isMecha ? 1.12 : 1.04, (activeProfile.isMecha ? 0.72 : 0.46) / aspect);
          camera.clearViewOffset();
          camera.left = -h * aspect;
          camera.right = h * aspect;
          camera.top = h;
          camera.bottom = -h;
          camera.updateProjectionMatrix();
          dirty = true;
        }

        function view(deg: number) {
          const a = (deg * Math.PI) / 180;
          trackZ = 0;
          trackY = 0;
          controls.target.set(
            0,
            face
              ? (activeProfile.headFocusY ?? 1.543)
              : currentAction === 'tiptoe'
                ? 0.98
                : currentAction === 'zipper'
                  ? 1.24
                  : currentAction === 'handsGlb'
                    ? 1.26
                    : 0.84,
            0
          );
          if (detailView) controls.target.copy(tracked.copy(detailCenter()));
          const up =
            detailView === 'feet'
              ? 2.75
              : detailView === 'hands'
                ? (currentAction === 'sit' && currentSeconds > 1 ? 5 : 0.38)
                : detailView === 'zipperHands'
                  ? 0.24
                  : detailView === 'zipper'
                    ? 0.28
                    : 0;
          camera.position.copy(controls.target).add(new THREE.Vector3(4 * Math.sin(a), up, 4 * Math.cos(a)));
          camera.zoom = 1;
          controls.update();
          resize();
          apply();
          setActiveDeg(deg);
        }

        function viewTop() {
          trackZ = 0;
          trackY = 0;
          detailView = null;
          face = false;
          setFocusMode('whole');
          controls.target.set(0, 1.12, 0.02);
          camera.position.copy(controls.target).add(new THREE.Vector3(0, 3.85, 0.82));
          camera.zoom = 1.45;
          controls.update();
          resize();
          apply();
          setActiveDeg('top');
        }

        function focus(faceView: boolean, part: DetailView = null) {
          detailView = part;
          face = faceView;
          setFocusMode(part ?? (faceView ? 'face' : 'whole'));
          const defaultHandDeg =
            activeProfile.useMaleExtremities ||
            activeProfile.useFemaleExtremities ||
            activeProfile.photoHuman
              ? 0
              : 180;
          view(
            part === 'hands'
              ? (currentAction === 'sit' && currentSeconds > 1 ? 12 : defaultHandDeg)
              : part === 'zipperHands'
                ? 16
                : part === 'zipper'
                  ? 14
                  : part === 'feet'
                    ? 24
                    : 0
          );
        }

        function pause() {
          isPlaying = false;
          setPlaying(false);
          setPlayLabel(currentAction === 'idle' ? 'Animar' : 'Continuar');
        }

        function speak(v: boolean) {
          if (v && currentAction === 'idle') pause();
          isTalking = v;
          voiceTime = 0;
          setTalking(v);
        }

        function setRotate(v: boolean) {
          spinning = v;
          setSpin(v);
        }

        function setBrush(on: boolean) {
          painting = on;
          setPaintOn(on);
          if (on) {
            pause();
            speak(false);
            setRotate(false);
            ensureCpuPoseSynced();
          }
          controls.enabled = !on;
          renderer.domElement.style.cursor = on ? 'crosshair' : 'grab';
          setInfoText(
            on
              ? 'Pinte na pose atual e depois anime. A cor fica ligada aos pontos.'
              : 'Arraste para girar a câmera. Use os controles para ajustar a pose.'
          );
        }

        function begin() {
          setBrush(false);
          isPlaying = true;
          setPlaying(true);
          setHidePlayBtn(false);
          startMs = performance.now() - rate * currentSeconds * 1000;
          setPlayLabel('Pausar');
        }

        function stroke() {
          history.push(new Map());
          if (history.length > 20) history.shift();
        }

        function tint(i: number, w: number, c: [number, number, number]) {
          const edits = history[history.length - 1];
          if (edits && !edits.has(i)) edits.set(i, base.slice(i, i + 3));
          for (let j = 0; j < 3; j++) {
            rgb[i + j] = base[i + j] = Math.round(base[i + j] * (1 - w) + w * c[j]);
          }
        }

        function dab(e: PointerEvent) {
          const xyz = ensureCpuPoseSynced();
          const rect = renderer.domElement.getBoundingClientRect();
          const ray = new THREE.Raycaster();
          ray.setFromCamera(
            new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2),
            camera
          );
          const { origin: o, direction: d } = ray.ray;
          let depth = Infinity;
          let best = Infinity;
          for (let i = 0; i < xyz.length; i += 3) {
            const ptIdx = i / 3;
            if (!size[ptIdx] || !isPointVisible(ptIdx)) continue;
            const x = xyz[i] - o.x;
            const y = xyz[i + 1] - o.y;
            const z = xyz[i + 2] - o.z;
            const t = x * d.x + y * d.y + z * d.z;
            const dist = x * x + y * y + z * z - t * t;
            if (dist > 0.000009) continue;
            const score = t + dist * 1500;
            if (score < best) {
              best = score;
              depth = t;
            }
          }
          features.mesh.geometry.boundingSphere = null;
          features.mesh.updateMatrixWorld(true);
          const hit = ray.intersectObjects([features.mesh], false)[0];
          if (hit) depth = Math.min(depth, hit.distance);
          if (!Number.isFinite(depth)) return;
          const p = ray.ray.at(depth, new THREE.Vector3());
          const c = parseInt(inkHex.slice(1), 16);
          const ink: [number, number, number] = [c >> 16, (c >> 8) & 255, c & 255];
          const r2 = brushRadiusMeters * brushRadiusMeters;
          for (let i = 0; i < xyz.length; i += 3) {
            const dist = (xyz[i] - p.x) ** 2 + (xyz[i + 1] - p.y) ** 2 + (xyz[i + 2] - p.z) ** 2;
            if (isPointVisible(i / 3) && dist < r2) tint(i, 0.84 * (1 - dist / r2), ink);
          }
          const points = features.xyz;
          const col = features.colors;
          const edits = history[history.length - 1];
          for (let i = 0; i < points.length; i += 3) {
            const w = 1 - ((points[i] - p.x) ** 2 + (points[i + 1] - p.y) ** 2 + (points[i + 2] - p.z) ** 2) / r2;
            if (w <= 0) continue;
            if (edits && !edits.has(i + base.length)) edits.set(i + base.length, facePaint.get(i) ?? null);
            for (let j = 0; j < 3; j++) col[i + j] += (ink[j] - col[i + j]) * 0.84 * w;
            facePaint.set(i, col.slice(i, i + 3));
          }
          bodyGeo.attributes.pigment.needsUpdate = true;
          if (fingersGeo.attributes.pigment) fingersGeo.attributes.pigment.needsUpdate = true;
          features.mesh.geometry.attributes.pigment.needsUpdate = true;
          dirty = true;
        }

        let drag = false;
        const onPointerDown = (e: PointerEvent) => {
          if (!painting) return;
          pause();
          stroke();
          drag = true;
          renderer.domElement.setPointerCapture(e.pointerId);
          dab(e);
        };
        const onPointerMove = (e: PointerEvent) => {
          if (humanoitCursorGazeOn && !activeProfile.isMecha) {
            const rect = renderer.domElement.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
              const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
              gazeTarget = computeCursorGazeTarget(camera, eyeOriginWorld, nx, ny);
              gazeSettled = false;
            }
          }
          if (drag && painting) dab(e);
        };
        const onPointerUp = () => {
          drag = false;
        };
        renderer.domElement.addEventListener('pointerdown', onPointerDown);
        renderer.domElement.addEventListener('pointermove', onPointerMove);
        renderer.domElement.addEventListener('pointerup', onPointerUp);
        renderer.domElement.addEventListener('pointercancel', onPointerUp);
        renderer.domElement.addEventListener('lostpointercapture', onPointerUp);

        const onControlsStart = () => setRotate(false);
        const onControlsChange = () => {
          const polar = controls.getPolarAngle();
          if (polar < 0.38) {
            setActiveDeg('top');
          } else {
            const az = controls.getAzimuthalAngle();
            const match = [0, 40, 90, 180].find((deg) => Math.cos(az - (deg * Math.PI) / 180) > 0.999) ?? null;
            setActiveDeg(match);
          }
          dirty = true;
        };
        controls.addEventListener('start', onControlsStart);
        controls.addEventListener('change', onControlsChange);
        window.addEventListener('resize', resize);

        const syncSliderInputsFromState = () => {
          setSliders({
            gaze: Math.round(state.gaze / factor('gaze')),
            blink: Math.round(state.blink / factor('blink')),
            open: Math.round(state.open / factor('open')),
            smile: Math.round(state.smile / factor('smile')),
            head: Math.round(state.head / factor('head')),
            raise: Math.round(state.raise / factor('raise')),
            bend: Math.round(state.bend / factor('bend')),
            armTwist: Math.round(state.armTwist / factor('armTwist')),
            forearmTwist: Math.round(state.forearmTwist / factor('forearmTwist')),
            closeLegs: Math.round(state.closeLegs / factor('closeLegs')),
            tiptoe: Math.round(state.tiptoe / factor('tiptoe')),
            toeCurl: Math.round(state.toeCurl / factor('toeCurl')),
            zipOpen: Math.round(state.zipOpen / factor('zipOpen')),
          });
        };

        const animateIdle = (tSec: number) => {
          const phase = ((tSec % 6) * Math.PI) / 3;
          const pulse = (center: number, w: number) => Math.exp(-Math.pow(((tSec % 6) - center) / w, 2));
          state.gaze = 0.55 * Math.sin(phase + 0.5);
          state.head = 0.39 * Math.sin(phase);
          state.blink = Math.min(1, 1.22 * (pulse(1.2, 0.112) + pulse(4.37, 0.12)));
          state.smile = 0.8 * pulse(3.8, 1.15);
          state.open = (0.28 + 0.64 * Math.pow(Math.sin(10 * tSec), 2)) * (pulse(1, 0.6) + pulse(2.1, 0.42) + pulse(4.8, 0.48));
          state.raise = 0.82 * (1 - Math.cos(phase)) * 0.5;
          state.bend = 1.2 * (1 - Math.cos(phase * 2)) * 0.5;
          const nowMs = performance.now();
          if (nowMs - lastSliderSyncMs >= 100) {
            lastSliderSyncMs = nowMs;
            syncSliderInputsFromState();
          }
          apply();
        };

        const controller: EngineController = {
          focus,
          setViewDeg: (deg) => {
            setRotate(false);
            view(deg);
          },
          setTopView: () => {
            setRotate(false);
            viewTop();
          },
          toggleHands: () => {
            if (armsHidden) controller.toggleHideArms();
            setRotate(false);
            if (detailView === 'hands') handSide *= -1;
            focus(false, 'hands');
            setInfoText('Toque em Mãos outra vez para alternar o lado.');
          },
          toggleSpin: () => {
            setBrush(false);
            setRotate(!spinning);
          },
          setAction: (next) => {
            const reverse = next === 'sit' && currentAction === 'sit' && currentSeconds >= 2;
            const keepDetailFocus =
              (detailView === 'feet' && (next === 'walk' || next === 'tiptoe')) ||
              (detailView === 'hands' && next === 'tiptoe') ||
              ((detailView === 'zipper' || detailView === 'zipperHands') && next === 'zipper');
            currentAction = next;
            setAction(next);
            if (next !== 'cmu') setActiveCmuClipId(null);
            rate = reverse ? -1 : 1;
            currentSeconds = reverse ? 2 : 0;
            setRotate(false);
            if (next === 'zipper' && isFemaleUnified) {
              if (femaleOutfitCur !== 'social') {
                femaleOutfitCur = 'social';
                setFemaleOutfitState('social');
              }
              if (!layerState.blazer) {
                layerState.blazer = true;
                setLayers({ ...layerState });
              }
              if (!layerState.shirt) {
                layerState.shirt = true;
                setLayers({ ...layerState });
              }
              rebuildVisibility();
            }
            if (!reverse) {
              state.raise = 0;
              state.bend = 0;
              state.armTwist = 0;
              state.forearmTwist = 0;
              if (next === 'tiptoe') state.tiptoe = 0;
              if (next === 'zipper') state.zipOpen = 0;
              syncSliderInputsFromState();
              if (keepDetailFocus) {
                view(detailView === 'zipper' || detailView === 'zipperHands' ? 16 : detailView === 'hands' ? 18 : 52);
              } else if (next === 'zipper') {
                focus(false, 'zipper');
                view(16);
              } else {
                focus(false);
                view(
                  next === 'tiptoe'
                    ? 38
                    : next === 'handsGlb'
                      ? 14
                      : 67
                );
              }
            }
            apply();
            begin();
          },
          setGlbHandClip: (clipId) => {
            currentGlbHandClip = clipId;
            setGlbHandClipState(clipId);
            setActiveCmuClipId(null);
            if (currentAction !== 'handsGlb') {
              currentAction = 'handsGlb';
              setAction('handsGlb');
              focus(false);
              view(14);
            }
            currentSeconds = 0;
            rate = 1;
            const clip = GLB_HAND_CLIPS[clipId];
            setInfoText(`Mãos GLB: ${clip.label} (${clip.source})`);
            apply();
            begin();
          },
          setCmuClip: (clip) => {
            activeCmuClip = clip;
            setActiveCmuClipId(clip.id);
            setActiveCmuClipName(clip.name);
            currentAction = 'cmu';
            setAction('cmu');
            currentSeconds = 0;
            rate = 1;
            setRotate(false);
            state.raise = 0;
            state.bend = 0;
            state.armTwist = 0;
            state.forearmTwist = 0;
            syncSliderInputsFromState();
            if (clip.focusHint === 'hands') {
              handSide = 1;
              focus(false, 'hands');
              view(18);
            } else {
              focus(false);
              view(24);
            }
            const clipSourceLabel =
              clip.file.startsWith('studio-') || clip.id.startsWith('studio_')
                ? 'Estúdio 3D'
                : clip.file.startsWith('mediapipe') || clip.file.startsWith('youtube:')
                  ? 'YouTube 3D'
                  : 'CMU-FBX';
            setInfoText(`${clipSourceLabel} · ${clip.name} (${clip.file})`);
            apply();
            begin();
          },
          togglePlay: () => {
            if (isPlaying) return pause();
            if (currentAction === 'idle') {
              speak(false);
              currentSeconds = 0;
              rate = 1;
            }
            if (currentSeconds >= duration()) rate = -1;
            if (currentSeconds <= 0) rate = 1;
            begin();
          },
          scrubTime: (ratio01) => {
            currentSeconds = duration() * ratio01;
            pause();
            apply();
            rig?.resetLag();
          },
          resetRest: () => {
            currentAction = 'idle';
            setAction('idle');
            setActiveCmuClipId(null);
            currentSeconds = 0;
            rate = 1;
            Object.assign(state, DEFAULT_SLIDERS, { closeLegs: defaultClose, handGrip: 0, fingerCurls: null });
            setSliders({ ...DEFAULT_SLIDERS, closeLegs: Math.round(defaultClose * 100) });
            setHandGripState(0);
            setFingerCurlsState(null);
            speak(false);
            pause();
            focus(false);
            apply();
            rig?.resetLag();
          },
          toggleTalk: () => {
            setBrush(false);
            speak(!isTalking);
            apply();
          },
          setNeutralFace: () => {
            speak(false);
            if (currentAction === 'idle') pause();
            state.gaze = 0;
            state.blink = 0;
            state.open = 0;
            state.smile = 0;
            syncSliderInputsFromState();
            apply();
          },
          updateSliders: (next) => {
            speak(false);
            if (currentAction === 'idle') pause();
            setSliders(next);
            state.gaze = next.gaze * factor('gaze');
            state.blink = next.blink * factor('blink');
            state.open = next.open * factor('open');
            state.smile = next.smile * factor('smile');
            state.head = next.head * factor('head');
            state.raise = next.raise * factor('raise');
            state.bend = next.bend * factor('bend');
            state.armTwist = next.armTwist * factor('armTwist');
            state.forearmTwist = next.forearmTwist * factor('forearmTwist');
            state.closeLegs = next.closeLegs * factor('closeLegs');
            state.tiptoe = next.tiptoe * factor('tiptoe');
            state.toeCurl = next.toeCurl * factor('toeCurl');
            state.zipOpen = next.zipOpen * factor('zipOpen');
            apply();
          },
          setHandGrip: (grip01) => {
            state.handGrip = THREE.MathUtils.clamp(grip01, 0, 1);
            state.fingerCurls = null;
            setHandGripState(state.handGrip);
            setFingerCurlsState(null);
            apply();
          },
          setFingerCurls: (curls) => {
            state.fingerCurls = curls ? ([...curls] as [number, number, number, number, number]) : null;
            if (curls) state.handGrip = 0;
            setHandGripState(state.handGrip);
            setFingerCurlsState(state.fingerCurls);
            apply();
          },
          toggleLayer: (key) => {
            layerState[key] = !layerState[key];
            if (key === 'hair' && hasV2WardrobeOrHair) {
              hairModeCur = layerState.hair ? 'full' : 'off';
              setHairModeState(hairModeCur);
            }
            setLayers({ ...layerState });
            rebuildVisibility();
            apply();
          },
          setAllLayers: (on) => {
            if (isFemaleUnified) {
              controller.setFemaleOutfit(on ? (femaleOutfitCur === 'casual' ? 'casual' : 'social') : 'mannequin');
              return;
            }
            Object.assign(layerState, on ? ALL_LAYERS_ON : ALL_LAYERS_OFF);
            if (
              hasV2WardrobeOrHair ||
              activeProfile.useMaleWardrobeV1 ||
              activeProfile.useFemaleWardrobeV1 ||
              activeProfile.photoHuman
            ) {
              if (hasV2WardrobeOrHair) {
                hairModeCur = on ? 'full' : 'off';
                setHairModeState(hairModeCur);
              }
              isolateClothesOn = false;
              isolateHairOn = false;
              setIsolateClothes(false);
              setIsolateHair(false);
            }
            setLayers({ ...layerState });
            rebuildVisibility();
            apply();
          },
          setFemaleOutfit: (mode) => {
            if (!isFemaleUnified) return;
            femaleOutfitCur = mode;
            setFemaleOutfitState(mode);
            isolateClothesOn = false;
            isolateHairOn = false;
            setIsolateClothes(false);
            setIsolateHair(false);
            if (mode === 'mannequin') {
              Object.assign(layerState, ALL_LAYERS_OFF);
              hairModeCur = 'off';
            } else {
              Object.assign(layerState, ALL_LAYERS_ON);
              if (hairModeCur === 'off') hairModeCur = 'full';
              layerState.hair = true;
            }
            setHairModeState(hairModeCur);
            setLayers({ ...layerState });
            rebuildVisibility();
            apply();
          },
          setHairMode: (mode) => {
            hairModeCur = mode;
            layerState.hair = mode !== 'off';
            setHairModeState(mode);
            setLayers({ ...layerState });
            rebuildVisibility();
            apply();
          },
          toggleHairFlow: () => {
            hairFlowOn = !hairFlowOn;
            setHairFlow(hairFlowOn);
            rebuildVisibility();
            apply();
          },
          toggleIsolateClothes: () => {
            isolateClothesOn = !isolateClothesOn;
            if (isolateClothesOn) {
              isolateHairOn = false;
              setIsolateHair(false);
            }
            setIsolateClothes(isolateClothesOn);
            rebuildVisibility();
            apply();
          },
          toggleIsolateHair: () => {
            isolateHairOn = !isolateHairOn;
            if (isolateHairOn) {
              isolateClothesOn = false;
              setIsolateClothes(false);
            }
            setIsolateHair(isolateHairOn);
            rebuildVisibility();
            apply();
          },
          exportClothesGlb: () => {
            const sourcePieces =
              isFemaleUnified && femaleOutfitCur === 'casual'
                ? v1WardrobePieces
                : wardrobePieces.length
                  ? wardrobePieces
                  : v1WardrobePieces;
            if (!sourcePieces.length) return;
            void (async () => {
              const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
              const group = new THREE.Group();
              const colorHelper = new THREE.Color();
              for (const pieceItem of sourcePieces) {
                const { mesh } = pieceItem;
                if (!mesh.visible) continue;
                const g = mesh.geometry.clone();
                if ('bakeCurrentPose' in pieceItem && typeof pieceItem.bakeCurrentPose === 'function') {
                  g.setAttribute('position', new THREE.BufferAttribute(pieceItem.bakeCurrentPose(), 3));
                  g.deleteAttribute('aSkin');
                }
                const pigment = g.attributes.pigment as THREE.BufferAttribute;
                const linearRgb = new Float32Array(pigment.count * 3);
                for (let i = 0; i < pigment.count; i++) {
                  colorHelper.fromBufferAttribute(pigment, i).convertSRGBToLinear().toArray(linearRgb, 3 * i);
                }
                g.setAttribute('color', new THREE.BufferAttribute(linearRgb, 3));
                g.deleteAttribute('pigment');
                const piece = new THREE.Mesh(
                  g,
                  new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
                );
                piece.name = mesh.name;
                group.add(piece);
              }
              if (!group.children.length) return;
              const data = (await new GLTFExporter().parseAsync(group, { binary: true })) as ArrayBuffer;
              const url = URL.createObjectURL(new Blob([data], { type: 'model/gltf-binary' }));
              const link = document.createElement('a');
              link.href = url;
              link.download = `${activeProfile.id}-${isFemaleUnified ? femaleOutfitCur : 'roupa'}.glb`;
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 30000);
              setInfoText('GLB das peças de roupa visíveis exportado na pose atual.');
            })();
          },
          exportHairGlb: () => {
            if (!hairWig) return;
            void (async () => {
              const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
              const group = new THREE.Group();
              const colorHelper = new THREE.Color();
              for (const { mesh } of hairWig.pieces) {
                if (!mesh.visible) continue;
                const g = mesh.geometry.clone();
                if ('bakePiecePose' in hairWig && typeof hairWig.bakePiecePose === 'function') {
                  g.setAttribute('position', new THREE.BufferAttribute(hairWig.bakePiecePose(mesh), 3));
                  g.deleteAttribute('aBobWeight');
                }
                const pigment = g.attributes.pigment as THREE.BufferAttribute;
                const linearRgb = new Float32Array(pigment.count * 3);
                for (let i = 0; i < pigment.count; i++) {
                  colorHelper.fromBufferAttribute(pigment, i).convertSRGBToLinear().toArray(linearRgb, 3 * i);
                }
                g.setAttribute('color', new THREE.BufferAttribute(linearRgb, 3));
                g.deleteAttribute('pigment');
                const piece = new THREE.Mesh(
                  g,
                  new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
                );
                piece.name = mesh.name;
                group.add(piece);
              }
              if (!group.children.length) return;
              const data = (await new GLTFExporter().parseAsync(group, { binary: true })) as ArrayBuffer;
              const url = URL.createObjectURL(new Blob([data], { type: 'model/gltf-binary' }));
              const link = document.createElement('a');
              link.href = url;
              link.download = `${activeProfile.id}-cabelo-v2.glb`;
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 30000);
              setInfoText('GLB do cabelo em camadas exportado na pose atual.');
            })();
          },
          toggleHideArms: () => {
            armsHidden = !armsHidden;
            setHiddenArms(armsHidden);
            rebuildVisibility();
            apply();
          },
          toggleEdges: () => {
            if (clayOn) {
              clayOn = false;
              setClay(false);
            }
            edgesOn = !edgesOn;
            setShowEdges(edgesOn);
            dirty = true;
          },
          toggleAnime2d: () => {
            if (clayOn) {
              clayOn = false;
              setClay(false);
            }
            anime2dOn = !anime2dOn;
            setAnime2d(anime2dOn);
            if (anime2dOn && !edgesOn) {
              edgesOn = true;
              setShowEdges(true);
            }
            setInfoText(
              anime2dOn
                ? 'Acabamento Anime 2D ligado (cel-shading direcional, sombras projetadas, linha colorida iro-tore e rim light).'
                : 'Modo contorno clássico restaurado.'
            );
            dirty = true;
          },
          toggleClay: () => {
            clayOn = !clayOn;
            setClay(clayOn);
            if (clayOn && lines.visible) {
              lines.visible = false;
              setWire(false);
            }
            dirty = true;
          },
          toggleWire: () => {
            if (clayOn) {
              clayOn = false;
              setClay(false);
            }
            lines.visible = !lines.visible;
            setWire(lines.visible);
            dirty = true;
          },
          toggleBones: () => {
            const nextVis = !overlayVisible;
            setOverlayVisible(nextVis);
            setShowBones(nextVis);
            if (nextVis) {
              syncBoneOverlay();
              setInfoText(
                ariaPaintRig
                  ? 'Fluxo de Tinta ligado (0 ossos): linhas de pincelada 3D da coluna, braços, dedos, trilho do zíper e lapelas.'
                  : `Esqueleto completo ligado (${boneCount} ossos: coluna, clavículas, mãos com 30 falanges e pés com 10 dedos).`
              );
            } else {
              setInfoText(
                ariaPaintRig
                  ? 'Rig de Tinta ativo (0 ossos): coluna, braços, dedos e lapelas movidos por fluxo contínuo de pinceladas.'
                  : 'Arraste para girar a câmera. Use os controles para ajustar a pose.'
              );
            }
            dirty = true;
          },
          togglePaintSmear: () => {
            if (!ariaPaintRig) return;
            paintSmearOn = !paintSmearOn;
            ariaPaintRig.uSmear.value = paintSmearOn ? 0.55 : 0.0;
            setPaintSmear(paintSmearOn);
            setInfoText(
              paintSmearOn
                ? 'Arrasto de tinta ligado: pinceladas rápidas esticam levemente no sentido do traço.'
                : 'Arrasto de tinta desligado: volume 100% limpo no movimento.'
            );
            dirty = true;
          },
          setPaintFlow: (flow01) => {
            paintFlowVal = THREE.MathUtils.clamp(flow01, 0, 1);
            setPaintFlowState(paintFlowVal);
            if (!ariaPaintRig && pointMat.uniforms.uPaintFlow) {
              pointMat.uniforms.uPaintFlow.value = paintFlowVal;
              if (paintFlowVal < 0.001) rig?.resetLag();
            }
            dirty = true;
          },
          toggleAnimeFps: () => {
            animeFpsOn = !animeFpsOn;
            setAnimeFps(animeFpsOn);
            setInfoText(
              animeFpsOn
                ? 'Cadência Anime 12 fps (on 2s) ativada nas animações — câmera 3D continua fluida.'
                : 'Cadência fluida 60 fps restaurada.'
            );
            apply();
          },
          togglePaint: () => setBrush(!painting),
          undoPaint: () => {
            const edits = history.pop();
            if (!edits) return;
            for (const [i, orig] of edits) {
              if (i >= base.length) {
                if (orig) {
                  facePaint.set(i - base.length, orig);
                  features.colors.set(orig, i - base.length);
                } else {
                  facePaint.delete(i - base.length);
                }
              } else if (orig) {
                base.set(orig, i);
                rgb.set(orig, i);
              }
            }
            bodyGeo.attributes.pigment.needsUpdate = true;
            if (fingersGeo.attributes.pigment) fingersGeo.attributes.pigment.needsUpdate = true;
            features.mesh.geometry.attributes.pigment.needsUpdate = true;
            apply();
          },
          applyTestMark: () => {
            stroke();
            for (let i = 0; i < rest.length; i += 3) {
              const x = rest[i] / EXPERIMENT_UNIT;
              const y = activeProfile.floor - rest[i + 1] / EXPERIMENT_UNIT;
              const z = rest[i + 2] / EXPERIMENT_UNIT;
              if ((Math.abs(x - 26) + Math.abs(y - 222) < 4.4 && z > 38) || (Math.abs(y - 533) < 5 && x > 100)) {
                tint(i, 0.95, [33, 125, 137]);
              }
            }
            bodyGeo.attributes.pigment.needsUpdate = true;
            if (fingersGeo.attributes.pigment) fingersGeo.attributes.pigment.needsUpdate = true;
            apply();
            setInfoText('A marca na bochecha e a faixa no braço acompanham a pose. Desfaça em Pintar.');
          },
          savePly: () => {
            const xyz = ensureCpuPoseSynced();
            const sel: number[] = [];
            for (let i = 0; i < visible.length; i++) {
              const idx = visible[i];
              if (idx < n && isPointVisible(idx)) sel.push(idx);
              else if (idx >= n) {
                const handPt = isArm[idx] === 1;
                if (handPt && !armsHidden) sel.push(idx);
                else if (
                  !handPt &&
                  !(
                    activeProfile.hasOutfitLayers &&
                    !activeProfile.useSoraNative &&
                    !activeProfile.useSolWardrobeAndHair &&
                    (isFemaleUnified
                      ? femaleOutfitCur === 'social' && layerState.boots
                      : !activeProfile.useMaleWardrobeV1 && !activeProfile.useFemaleWardrobeV1 && layerState.boots)
                  )
                ) {
                  sel.push(idx);
                }
              }
            }
            const count = sel.length + features.xyz.length / 3;
            const header = [
              'ply',
              'format binary_little_endian 1.0',
              `element vertex ${count}`,
              'property float x',
              'property float y',
              'property float z',
              'property uchar red',
              'property uchar green',
              'property uchar blue',
              'end_header',
              '',
            ].join('\n');
            const bytes = new DataView(new ArrayBuffer(15 * count));
            for (let i = 0; i < count; i++) {
              for (let k = 0; k < 3; k++) {
                const isBody = i < sel.length;
                const j = (isBody ? sel[i] : i - sel.length) * 3 + k;
                bytes.setFloat32(i * 15 + k * 4, (isBody ? xyz : features.xyz)[j], true);
                bytes.setUint8(i * 15 + 12 + k, (isBody ? rgb : features.colors)[j]);
              }
            }
            const url = URL.createObjectURL(new Blob([header, bytes.buffer]));
            const link = document.createElement('a');
            link.href = url;
            link.download = `${activeProfile.id}-experiment05-pose.ply`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 15000);
          },
          resetAll: () => {
            if (armsHidden) controller.toggleHideArms();
            if (isFemaleUnified) controller.setFemaleOutfit('social');
            else if (activeProfile.hasOutfitLayers) controller.setAllLayers(true);
            if (lines.visible) controller.toggleWire();
            if (clayOn) controller.toggleClay();
            if (!edgesOn) controller.toggleEdges();
            if (overlayVisible) controller.toggleBones();
            setRotate(false);
            setBrush(false);
            controller.resetRest();
            focus(false);
          },
          setInkHex: (hex) => {
            inkHex = hex;
            setInkColor(hex);
          },
          setBrushRadiusMm: (mm) => {
            brushRadiusMeters = mm * 0.001;
            setBrushRadius(mm);
          },
          setHumanoitLookAndSkin: (nextLook, nextSkin) => {
            setHumanoitLook(nextLook);
            setHumanoitSkin(nextSkin);
            syncHumanoitAnimeUniforms(pointMat.uniforms, nextLook, nextSkin);
            syncHumanoitAnimeUniforms(extMat.uniforms, nextLook, nextSkin);
            const faceMat = features.mesh.material as THREE.ShaderMaterial;
            if (faceMat?.uniforms) syncHumanoitAnimeUniforms(faceMat.uniforms, nextLook, nextSkin);
            dirty = true;
          },
          setHumanoitHairGroom: (nextGroom) => {
            setHumanoitHair(nextGroom);
            const meshes = collectHairMeshes();
            if (meshes.length > 0) {
              applyHumanoitHairGroomToMeshes(meshes, nextGroom);
              dirty = true;
            }
          },
          setHumanoitGarment: (nextGarment) => {
            setHumanoitGarment(nextGarment);
            humanoitGarmentBound.rebuild(nextGarment, bodyEnvelope);
            dirty = true;
          },
          setHumanoitCursorGaze: (enabled) => {
            humanoitCursorGazeOn = enabled;
            setHumanoitCursorGaze(enabled);
            if (!enabled) {
              smoothGaze = { gazeX: 0, gazeY: 0, headYawDeg: 0 };
              state.gaze = 0;
              state.head = 0;
              syncSliderInputsFromState();
              apply();
            } else {
              setInfoText('Olhar Humanoit ativo: mova o cursor sobre o palco 3D para os olhos e a cabeça acompanharem.');
            }
            dirty = true;
          },
        };

        ctrlRef.current = controller;
        rebuildVisibility();
        focus(false);
        apply();
        if (pendingCmuClipRef.current && !ariaPaintRig) {
          const pendingClip = pendingCmuClipRef.current;
          pendingCmuClipRef.current = null;
          controller.setCmuClip(pendingClip);
        } else if (activeProfile.useFemaleWardrobeV2 && autoZipperRef.current) {
          autoZipperRef.current = false;
          controller.setAction('zipper');
        }
        setLoading(false);

        let pageHidden = document.hidden;
        let prev = 0;
        const onVisibilityChange = () => {
          pageHidden = document.hidden;
          if (!pageHidden) {
            prev = 0;
            dirty = true;
          }
        };
        document.addEventListener('visibilitychange', onVisibilityChange);
        const resizeObserver = new ResizeObserver(() => resize());
        resizeObserver.observe(mountEl);

        renderer.setAnimationLoop((t) => {
          if (!animActive || disposed || pageHidden) return;
          const dt = prev ? Math.min(0.1, (t - prev) * 0.001) : 0;
          if (isTalking) {
            voiceTime += dt;
            if (!isPlaying) apply();
          }
          if (isPlaying) {
            if (currentAction === 'idle') {
              animateIdle(Math.max(0, t - startMs) * 0.001);
            } else {
              const d = duration();
              currentSeconds = (t - startMs) * rate * 0.001;
              if (
                (currentAction === 'walk' ||
                  currentAction === 'tiptoe' ||
                  currentAction === 'zipper' ||
                  currentAction === 'handsGlb' ||
                  currentAction === 'cmu') &&
                currentSeconds >= d
              ) {
                currentSeconds %= d;
                startMs = t - currentSeconds * 1000;
              }
              if (currentAction === 'sit' && ((currentSeconds >= d && rate > 0) || (currentSeconds <= 0 && rate < 0))) {
                currentSeconds = rate > 0 ? d : 0;
                pause();
                setPlayLabel(rate > 0 ? 'Levantar' : 'Sentar');
              }
              currentSeconds = Math.max(0, Math.min(d, currentSeconds));
              apply();
            }
          }
          if (!ariaPaintRig && rig && dt > 0 && paintFlowVal > 0.001 && rig.stepLag(dt)) {
            dirty = true;
          }
          if (hairWig && dt > 0 && hairWig.tick(dt)) {
            dirty = true;
          }
          if (humanoitCursorGazeOn && !gazeSettled && dt > 0 && !activeProfile.isMecha) {
            const nextSmooth = stepSmoothGaze(smoothGaze, gazeTarget, dt, 14);
            const remGaze = Math.abs(gazeTarget.gazeX - nextSmooth.gazeX);
            const remHead = Math.abs(gazeTarget.headYawDeg - nextSmooth.headYawDeg);
            if (remGaze < 0.01 && remHead < 0.15) {
              smoothGaze = {
                gazeX: gazeTarget.gazeX,
                gazeY: gazeTarget.gazeY,
                headYawDeg: gazeTarget.headYawDeg,
              };
              gazeSettled = true;
            } else {
              smoothGaze = nextSmooth;
            }
            state.gaze = THREE.MathUtils.clamp(smoothGaze.gazeX, -1, 1);
            state.head = THREE.MathUtils.clamp((smoothGaze.headYawDeg * Math.PI) / 180, -0.35, 0.35);
            apply();
          }
          if (humanoitGarmentBound.group.visible && isPlaying) {
            humanoitGarmentBound.updateMotion(t * 0.001, 1.35);
            dirty = true;
          }
          if (spinning) {
            camera.position
              .sub(controls.target)
              .applyAxisAngle(camera.up, Math.min(60, t - prev) * 0.00055)
              .add(controls.target);
            controls.update();
          }
          prev = t;
          if (!dirty) return;
          const pointUnit = activeProfile.unit ?? EXPERIMENT_UNIT;
          pointMat.uniforms.scale.value =
            activeProfile.scale * pointUnit * renderer.domElement.height * camera.zoom / (camera.top - camera.bottom);
          if ((edgesOn || clayOn) && !lines.visible) contours.render(clayOn, anime2dOn, Boolean(activeProfile.photoHuman));
          else renderer.render(scene, camera);
          if (overlayVisible) {
            renderer.autoClear = false;
            renderer.clearDepth();
            renderer.render(boneOverlayScene, camera);
            renderer.autoClear = true;
          }
          dirty = false;
        });

        cleanupListeners = () => {
          resizeObserver.disconnect();
          document.removeEventListener('visibilitychange', onVisibilityChange);
          window.removeEventListener('resize', resize);
          controls.removeEventListener('start', onControlsStart);
          controls.removeEventListener('change', onControlsChange);
          renderer.domElement.removeEventListener('pointerdown', onPointerDown);
          renderer.domElement.removeEventListener('pointermove', onPointerMove);
          renderer.domElement.removeEventListener('pointerup', onPointerUp);
          renderer.domElement.removeEventListener('pointercancel', onPointerUp);
          renderer.domElement.removeEventListener('lostpointercapture', onPointerUp);
        };
        if (disposed) {
          cleanupListeners();
          cleanupListeners = null;
        }
      } catch (err) {
        if (!disposed) {
          setErrorMsg(err instanceof Error ? err.message : 'Erro ao montar cena do experimento.');
          setLoading(false);
        }
      }
    })();

    return () => {
      disposed = true;
      animActive = false;
      ctrlRef.current = null;
      if (cleanupListeners) {
        cleanupListeners();
        cleanupListeners = null;
      }
      renderer.setAnimationLoop(null);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      disposables.length = 0;
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [characterId, useAriaPaintFlow]);

  const choiceClass = (active: boolean) =>
    `px-2.5 py-2 rounded-[10px] text-[13px] font-medium border transition-colors cursor-pointer whitespace-nowrap text-center ${
      active
        ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e] shadow-[inset_0_0_0_0.5px_#f45831]'
        : 'border-[#e6e4de] bg-white text-[#242420] hover:bg-[#f7f6f2]'
    }`;

  const shortName =
    characterId === 'sol'
      ? 'Sol'
      : characterId === 'female'
        ? 'Aria'
        : characterId === 'sora'
        ? 'Sora'
        : characterId === 'maya'
          ? 'Maya'
          : characterId === 'kira'
            ? 'Kira'
            : characterId === 'elf'
              ? 'Elfa'
              : characterId === 'elf2'
                ? 'Elfa V2'
                : characterId === 'male1'
                  ? 'Masculino'
                  : characterId === 'male2'
                    ? 'Masculino V2'
                    : characterId === 'mecha'
                      ? 'Mecha'
                      : characterId === 'mecha2'
                        ? 'Robô Tático'
                        : 'Estudo Real';

  const actionLabel =
    action === 'zipper'
      ? 'Zíper'
      : action === 'walk'
        ? 'Andar'
        : action === 'tiptoe'
          ? 'Equilíbrio'
          : action === 'sit'
            ? sitLabel
            : action === 'handsGlb'
              ? 'Mãos GLB'
              : action === 'cmu'
                ? activeCmuClipName
                : 'Repouso';

  const filteredCmuCatalog =
    cmuSearch.trim().length >= 2 && cmuCatalog
      ? cmuCatalog
          .filter((item) => {
            const q = cmuSearch.trim().toLowerCase();
            return item.description.toLowerCase().includes(q) || item.file.toLowerCase().includes(q);
          })
          .slice(0, 6)
      : [];

  const faceSliders = profile.isMecha
    ? ([[profile.hasTacticalRobotics ? 'Virar cabeça' : 'Girar torso', 'head', -45, 45]] as const)
    : ([
        ['Olhar', 'gaze', -100, 100],
        ['Piscar', 'blink', 0, 100],
        ['Abrir boca', 'open', 0, 100],
        ['Sorrir', 'smile', 0, 100],
        ['Virar cabeça', 'head', -35, 35],
      ] as const);

  const poseSliders = profile.isMecha
    ? ([
        ['Erguer braços', 'raise', -15, 135],
        ['Dobrar cotovelos', 'bend', 0, 120],
        ['Girar braço', 'armTwist', -60, 60],
        [profile.hasTacticalRobotics ? 'Girar antebraço' : 'Girar pulso', 'forearmTwist', -85, 85],
      ] as const)
    : ([
        ['Erguer braços', 'raise', -15, 150],
        ['Dobrar cotovelos', 'bend', 0, 135],
        ['Girar braço', 'armTwist', -75, 90],
        ['Girar antebraço', 'forearmTwist', -85, 95],
        ['Ponta dos pés', 'tiptoe', 0, 100],
        ['Dedos do pé', 'toeCurl', -35, 45],
        ...((profile.maxLegAdduction ?? 0) > 0 ? ([['Fechar pernas', 'closeLegs', 0, 100]] as const) : []),
      ] as const);

  const hasHair3D = Boolean(
    profile.supportsFemaleOutfitSwitch ||
      profile.useMeshWardrobeV2 ||
      profile.useMaleWardrobeV2 ||
      profile.useFemaleWardrobeV2 ||
      profile.useSolWardrobeAndHair ||
      profile.useSoraNative
  );

  const hasVisibleClothes = profile.supportsFemaleOutfitSwitch
    ? femaleOutfit === 'social'
      ? layers.shirt || layers.blazer || layers.skort || layers.boots
      : femaleOutfit === 'casual'
        ? layers.shirt || layers.skort
        : false
    : profile.useSoraNative ||
        profile.useSolWardrobeAndHair ||
        profile.useMaleWardrobeV1 ||
        profile.useFemaleWardrobeV1 ||
        profile.photoHuman
      ? layers.shirt || layers.skort
      : profile.useMaleWardrobeV2 || profile.useFemaleWardrobeV2
        ? layers.shirt || layers.blazer || layers.skort || layers.boots
        : layers.shirt || layers.skort || layers.boots || layers.bracelet;

  const watchAriaZipper = () => {
    onStudioTabChange?.('animacao');
    ctrlRef.current?.setAction('zipper');
  };

  const renderSliderRow = (label: string, key: keyof SlidersState, min: number, max: number, suffix = '') => (
    <label key={key} className="block space-y-1">
      <div className="flex items-center justify-between text-[13px] text-[#242420]">
        <span>{label}</span>
        <output className="font-mono text-[12px] text-[#726e67] tabular-nums">
          {sliders[key]}
          {suffix}
        </output>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={sliders[key]}
        onChange={(e) => {
          const next = { ...sliders, [key]: Number(e.target.value) };
          ctrlRef.current?.updateSliders(next);
        }}
        className="w-full h-1.5 accent-[#f45831] cursor-pointer"
      />
    </label>
  );

  return (
    <div id="experiments-stage-root" className="relative flex-1 min-h-0 w-full flex flex-col md:flex-row overflow-hidden bg-[#22222c]">
      {/* 3D VIEWPORT */}
      <section className="relative flex-1 min-w-0 min-h-[52dvh] md:min-h-0 overflow-hidden bg-[#22222c]">
        <div ref={mountRef} className="absolute inset-0" />

        {/* Quiet Editorial Label (Top-Left, matching Luna) */}
        {!embeddedCompare && (
          <div className="pointer-events-none absolute top-5 left-6 z-10">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white/65">
              <span className="inline-block w-[7px] h-[7px] rounded-full bg-[#f45831]" />
              <span>{useAriaPaintFlow ? 'Rig de Tinta' : profile.study}</span>
            </div>
            <h1 className="text-[40px] lg:text-[54px] font-medium leading-[1.05] tracking-[-0.06em] text-white/95 mt-1">
              {shortName}
            </h1>
          </div>
        )}

        {/* Optional Reference Sheet */}
        {showRefSheet && profile.referenceUrl && (
          <div className="absolute left-6 bottom-20 z-10 w-[210px] rounded-2xl bg-white/95 p-2 shadow-xl border border-black/10">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#726e67] px-1 pb-1">
              <span className="truncate">{profile.referenceLabel}</span>
              <button
                type="button"
                onClick={() => setShowRefSheet(false)}
                className="text-[#242420] hover:text-[#f45831] cursor-pointer pl-2"
                aria-label="Fechar referência"
              >
                ×
              </button>
            </div>
            <img
              src={profile.referenceUrl}
              alt={profile.referenceLabel}
              className="w-full h-auto rounded-xl object-contain bg-[#f5efe6]"
            />
          </div>
        )}

        {/* Compact Vertical Camera Tool Rail (Top-Right, matching Luna #tools) */}
        {!embeddedCompare && (
        <div className="absolute top-5 right-5 z-10 flex flex-col gap-1 bg-white/95 text-[#242420] rounded-2xl p-1.5 shadow-[0_5px_20px_rgba(0,0,0,0.22)] border border-black/10">
          <button
            type="button"
            title="Corpo inteiro"
            aria-label="Corpo inteiro"
            onClick={() => ctrlRef.current?.focus(false)}
            className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
              focusMode === 'whole' ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5 text-[#242420]'
            }`}
          >
            <Maximize2 className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            title={profile.hasTacticalRobotics ? 'Cabeça' : profile.isMecha ? 'Visor' : 'Rosto'}
            aria-label="Rosto"
            onClick={() => ctrlRef.current?.focus(true)}
            className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
              focusMode === 'face' ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5 text-[#242420]'
            }`}
          >
            <User className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            title="Mãos"
            aria-label="Mãos"
            onClick={() => ctrlRef.current?.toggleHands()}
            className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
              focusMode === 'hands' || focusMode === 'zipperHands'
                ? 'bg-[#fff0e8] text-[#f45831]'
                : 'hover:bg-black/5 text-[#242420]'
            }`}
          >
            <Hand className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            title="Girar 360°"
            aria-label="Girar 360°"
            onClick={() => ctrlRef.current?.toggleSpin()}
            className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
              spin ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5 text-[#242420]'
            }`}
          >
            <RefreshCw className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            title={useAriaPaintFlow ? 'Mostrar fluxo de tinta' : 'Mostrar esqueleto'}
            aria-label={useAriaPaintFlow ? 'Fluxo de tinta' : 'Esqueleto'}
            onClick={() => ctrlRef.current?.toggleBones()}
            className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
              showBones ? 'bg-[#fff0e8] text-[#f45831]' : 'hover:bg-black/5 text-[#242420]'
            }`}
          >
            <GitBranch className="w-[18px] h-[18px]" />
          </button>
        </div>
        )}

        {/* Clean Floating Transport Bar (matching Luna #transport) */}
        {(studioTab === 'animacao' || action !== 'idle') && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(92%,560px)] bg-white/95 text-[#242420] rounded-2xl px-3.5 py-2 shadow-[0_5px_20px_rgba(0,0,0,0.22)] border border-black/10 flex items-center gap-3">
            {!hidePlayBtn && (
              <button
                type="button"
                onClick={() => ctrlRef.current?.togglePlay()}
                title={playLabel}
                aria-label={playLabel}
                className="w-9 h-9 rounded-full bg-[#242420] text-white hover:bg-[#464641] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => onStudioTabChange?.('animacao')}
              className="text-[13px] font-semibold text-[#242420] whitespace-nowrap shrink-0 hover:text-[#f45831] transition-colors cursor-pointer"
            >
              {actionLabel}
            </button>

            <input
              type="range"
              aria-label="Posição da animação"
              min={0}
              max={1000}
              value={Math.round(timeRatio * 1000)}
              onChange={(e) => ctrlRef.current?.scrubTime(Number(e.target.value) / 1000)}
              className="flex-1 min-w-[60px] h-1.5 accent-[#f45831] cursor-pointer"
            />

            <output className="font-mono text-[12px] text-[#726e67] tabular-nums whitespace-nowrap shrink-0">
              {seconds.toFixed(2)} s
            </output>

            {action !== 'idle' && (
              <button
                type="button"
                onClick={() => ctrlRef.current?.resetRest()}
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
              Preparando {shortName}…
            </div>
          </div>
        )}

        {/* Error Overlay */}
        {errorMsg && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
            <div className="max-w-md rounded-2xl bg-white text-[#242420] p-5 space-y-3 shadow-2xl">
              <div className="font-semibold text-[15px] text-[#bf401e]">Erro ao carregar {shortName}</div>
              <p className="text-[13px] text-[#726e67]">{errorMsg}</p>
              <button
                type="button"
                onClick={onClose ?? (() => setErrorMsg(null))}
                className="px-4 py-2 rounded-xl text-[13px] font-semibold bg-[#242420] text-white hover:bg-[#464641] cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        )}
      </section>

      {/* UNIFIED RIGHT INSPECTOR PANEL (matches Luna's crisp white <aside>) */}
      {!embeddedCompare && (
      <aside className="w-full md:w-[350px] lg:w-[390px] shrink-0 bg-white text-[#242420] border-t md:border-t-0 md:border-l border-[#e6e4de] overflow-y-auto px-6 py-6">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-[22px] font-semibold tracking-[-0.04em]">
            {studioTab === 'showroom' ? 'Apresentação' : studioTab === 'engine' ? 'Criação' : 'Animação'}
          </h2>
          <button
            type="button"
            title="Restaurar ajustes"
            aria-label="Restaurar ajustes"
            onClick={() => ctrlRef.current?.resetAll()}
            className="p-2 rounded-xl text-[#242420] hover:bg-black/5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-[17px] h-[17px]" />
          </button>
        </div>

        {/* ==================== SHOWROOM TAB ==================== */}
        {studioTab === 'showroom' && (
          <div>
            {/* Quick Character Switch */}
            <div className="py-5 border-b border-[#e6e4de]">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Personagem</h3>
                <span className="font-mono text-[11px] uppercase tracking-[0.11em] text-[#726e67]">Elenco</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {onOpenLuna && (
                  <button type="button" onClick={() => onOpenLuna('idle')} className={choiceClass(false)}>
                    Luna
                  </button>
                )}
                {(
                  [
                    ['Sol', 'sol'],
                    ['Aria', 'female'],
                    ['Sora', 'sora'],
                    ['Maya', 'maya'],
                    ['Kira', 'kira'],
                    ['Elfa', 'elf'],
                  ] as const
                ).map(([label, id]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => selectCharacter(id)}
                    className={choiceClass(characterId === id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Featured Aria Zipper CTA (mirrors Luna's black CTA) */}
            {profile.useFemaleWardrobeV2 && (
              <div className="py-5 border-b border-[#e6e4de]">
                <button
                  type="button"
                  onClick={watchAriaZipper}
                  className="w-full py-3 px-4 rounded-xl bg-[#242420] text-white hover:bg-[#464641] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#f45831]" />
                  <span>Jaqueta · Abrir e fechar o zíper</span>
                </button>
              </div>
            )}

            {/* Outfit Controls */}
            {profile.hasOutfitLayers && (
              <div className="py-5 border-b border-[#e6e4de] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Outfit</h3>
                  {!profile.supportsFemaleOutfitSwitch && (
                    <button
                      type="button"
                      onClick={() => ctrlRef.current?.setAllLayers(!hasVisibleClothes)}
                      className="text-[12px] font-medium text-[#f45831] hover:underline cursor-pointer"
                    >
                      {hasVisibleClothes ? 'Manequim' : 'Completo'}
                    </button>
                  )}
                </div>

                {profile.supportsFemaleOutfitSwitch && (
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['Completo', 'social'],
                        ['Casual', 'casual'],
                        ['Manequim', 'mannequin'],
                      ] as const
                    ).map(([label, mode]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => ctrlRef.current?.setFemaleOutfit(mode)}
                        className={choiceClass(femaleOutfit === mode)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}

                {(!profile.supportsFemaleOutfitSwitch || femaleOutfit !== 'mannequin') && (
                  <div className="grid grid-cols-2 gap-2">
                    {(profile.supportsFemaleOutfitSwitch
                      ? femaleOutfit === 'social'
                        ? ([
                            ['Top', 'shirt'],
                            ['Jaqueta', 'blazer'],
                            ['Saia', 'skort'],
                            ['Botas', 'boots'],
                          ] as const)
                        : ([
                            ['Regata', 'shirt'],
                            ['Shorts', 'skort'],
                          ] as const)
                      : profile.useSoraNative || profile.useSolWardrobeAndHair || profile.useFemaleWardrobeV1
                        ? ([
                            ['Regata', 'shirt'],
                            ['Shorts', 'skort'],
                          ] as const)
                        : profile.photoHuman
                          ? ([
                              ['Top', 'shirt'],
                              ['Shorts', 'skort'],
                            ] as const)
                          : profile.useMaleWardrobeV1
                            ? ([
                                ['Regata', 'shirt'],
                                ['Bermuda', 'skort'],
                              ] as const)
                            : profile.useMaleWardrobeV2
                              ? ([
                                  ['Camiseta', 'shirt'],
                                  ['Blazer', 'blazer'],
                                  ['Calça', 'skort'],
                                  ['Sapatênis', 'boots'],
                                ] as const)
                              : ([
                                  ...(!profile.useMeshWardrobeV2 ? ([['Cabelo', 'hair']] as const) : []),
                                  ['Camiseta', 'shirt'],
                                  ['Shorts-Saia', 'skort'],
                                  ['Bracelete', 'bracelet'],
                                  ['Botas', 'boots'],
                                ] as const)
                    ).map(([label, key]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => ctrlRef.current?.toggleLayer(key)}
                        className={choiceClass(layers[key])}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}

                {profile.supportsFemaleOutfitSwitch && femaleOutfit === 'social' && layers.blazer && (
                  <div className="pt-1">{renderSliderRow('Zíper da jaqueta', 'zipOpen', 0, 100, '%')}</div>
                )}
              </div>
            )}

            {/* 3D Hair Controls */}
            {hasHair3D && (
              <div className="py-5 border-b border-[#e6e4de] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Cabelo</h3>
                  <button
                    type="button"
                    onClick={() => ctrlRef.current?.toggleHairFlow()}
                    disabled={hairMode === 'off' || hairMode === 'cap'}
                    className={`text-[12px] font-medium cursor-pointer disabled:opacity-40 ${
                      hairFlow ? 'text-[#f45831]' : 'text-[#726e67]'
                    }`}
                  >
                    {hairFlow ? 'Movimento ON' : 'Movimento OFF'}
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      ['Longo', 'full'],
                      ['Curto', 'short'],
                      ['Touca', 'cap'],
                      ['Off', 'off'],
                    ] as const
                  ).map(([label, mode]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => ctrlRef.current?.setHairMode(mode)}
                      className={choiceClass(hairMode === mode)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Framing / Camera Angles */}
            <div className="py-5 space-y-3">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Enquadramento</h3>
              <div className="grid grid-cols-3 gap-2">
                <button type="button" onClick={() => ctrlRef.current?.setViewDeg(0)} className={choiceClass(activeDeg === 0)}>
                  Frente
                </button>
                <button type="button" onClick={() => ctrlRef.current?.setViewDeg(40)} className={choiceClass(activeDeg === 40)}>
                  ¾
                </button>
                <button type="button" onClick={() => ctrlRef.current?.setViewDeg(90)} className={choiceClass(activeDeg === 90)}>
                  Perfil
                </button>
                <button type="button" onClick={() => ctrlRef.current?.setViewDeg(180)} className={choiceClass(activeDeg === 180)}>
                  Costas
                </button>
                <button type="button" onClick={() => ctrlRef.current?.focus(true)} className={choiceClass(focusMode === 'face')}>
                  {profile.hasTacticalRobotics ? 'Cabeça' : profile.isMecha ? 'Visor' : 'Rosto'}
                </button>
                <button type="button" onClick={() => ctrlRef.current?.focus(false, 'feet')} className={choiceClass(focusMode === 'feet')}>
                  Pés
                </button>
              </div>
              {profile.referenceUrl && (
                <button
                  type="button"
                  onClick={() => setShowRefSheet((v) => !v)}
                  className={`${choiceClass(showRefSheet)} w-full inline-flex items-center justify-center gap-2`}
                >
                  {showRefSheet ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  <span>{showRefSheet ? 'Ocultar referência' : 'Mostrar referência'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* ==================== ENGINE TAB ==================== */}
        {studioTab === 'engine' && (
          <div>
            {/* Humanoit Core Port (Gaze · Anime Cel · OMLC Skin · Optical Hair Groom · 2D Pattern Sewing) */}
            <HumanoitStudioPanel
              hasHair3D={hasHair3D}
              isMecha={Boolean(profile.isMecha)}
              cursorGazeOn={humanoitCursorGaze}
              onToggleCursorGaze={() => ctrlRef.current?.setHumanoitCursorGaze(!humanoitCursorGaze)}
              look={humanoitLook}
              skin={humanoitSkin}
              onChangeLookAndSkin={(l, s) => ctrlRef.current?.setHumanoitLookAndSkin(l, s)}
              hairGroom={humanoitHair}
              onChangeHairGroom={(g) => ctrlRef.current?.setHumanoitHairGroom(g)}
              garment={humanoitGarment}
              onChangeGarment={(g) => ctrlRef.current?.setHumanoitGarment(g)}
            />

            {/* Aria Paint-Flow Motor */}
            {characterId === 'female' && (
              <div className="py-5 border-b border-[#e6e4de] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Motor de Rig</h3>
                  <span className="font-mono text-[11px] text-[#726e67]">{useAriaPaintFlow ? '0 ossos' : 'Clássico'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      autoZipperRef.current = false;
                      setAriaPaintFlow(true);
                    }}
                    className={choiceClass(ariaPaintFlow)}
                  >
                    Rig de Tinta
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      autoZipperRef.current = false;
                      setAriaPaintFlow(false);
                    }}
                    className={choiceClass(!ariaPaintFlow)}
                  >
                    Rig Comum
                  </button>
                </div>
                {useAriaPaintFlow && (
                  <button
                    type="button"
                    onClick={() => ctrlRef.current?.togglePaintSmear()}
                    className={`${choiceClass(paintSmear)} w-full`}
                  >
                    Arrasto de tinta: {paintSmear ? 'Ligado' : 'Desligado'}
                  </button>
                )}
              </div>
            )}

            {/* Facial Expressions */}
            <div className="py-5 border-b border-[#e6e4de] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Expressões</h3>
                <div className="flex items-center gap-2">
                  {!profile.isMecha && (
                    <button
                      type="button"
                      onClick={() => ctrlRef.current?.toggleTalk()}
                      className={`text-[12px] font-medium cursor-pointer ${talking ? 'text-[#f45831]' : 'text-[#726e67] hover:text-[#242420]'}`}
                    >
                      {talking ? 'Parar fala' : 'Falar'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => ctrlRef.current?.setNeutralFace()}
                    className="text-[12px] font-medium text-[#726e67] hover:text-[#242420] cursor-pointer"
                  >
                    Neutro
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                {faceSliders.map(([label, key, min, max]) => renderSliderRow(label, key, min, max))}
              </div>
            </div>

            {/* Body Articulation */}
            <div className="py-5 border-b border-[#e6e4de] space-y-3">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Articulação</h3>
              <div className="space-y-3">
                {poseSliders.map(([label, key, min, max]) => renderSliderRow(label, key, min, max))}
              </div>
            </div>

            {/* Hands & Fingers (40 phalanx bones) */}
            {(!profile.isMecha || profile.hasTacticalRobotics) && (
              <div className="py-5 border-b border-[#e6e4de] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Mãos e Dedos</h3>
                  <span className="font-mono text-[11px] text-[#726e67]">
                    {useAriaPaintFlow ? 'Fluxo Tinta' : '40 falanges'}
                  </span>
                </div>
                {useAriaPaintFlow ? (
                  <button
                    type="button"
                    onClick={() => setAriaPaintFlow(false)}
                    className={`${choiceClass(false)} w-full`}
                  >
                    Ativar ossos nos dedos (Rig Comum)
                  </button>
                ) : action === 'zipper' ? (
                  <p className="text-[12px] text-[#726e67]">
                    O gesto controla as pinças de polegar e indicador sobre o zíper.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-5 gap-1">
                      {HAND_PRESETS.map((preset) => {
                        const active =
                          preset.values === null
                            ? fingerCurls === null && handGrip < 0.01
                            : fingerCurls !== null &&
                              preset.values.every((v, idx) => Math.abs(v - fingerCurls[idx]) < 0.02);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              if (preset.values === null) {
                                ctrlRef.current?.setHandGrip(0);
                              } else {
                                ctrlRef.current?.setFingerCurls([
                                  ...preset.values,
                                ] as [number, number, number, number, number]);
                              }
                            }}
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
                    <label className="block space-y-1">
                      <div className="flex items-center justify-between text-[13px] text-[#242420]">
                        <span>Fechar mãos</span>
                        <output className="font-mono text-[12px] text-[#726e67] tabular-nums">
                          {Math.round(handGrip * 100)}
                        </output>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(handGrip * 100)}
                        onChange={(e) => ctrlRef.current?.setHandGrip(Number(e.target.value) / 100)}
                        className="w-full accent-[#f45831] cursor-pointer"
                      />
                    </label>
                    <div className="space-y-2 pt-2 border-t border-[#e6e4de]">
                      {FINGER_LABELS.map((label, idx) => {
                        const curVal = fingerCurls ? fingerCurls[idx] : handGrip;
                        return (
                          <label key={label} className="block space-y-1">
                            <div className="flex items-center justify-between text-[12px] text-[#242420]">
                              <span>{label}</span>
                              <output className="font-mono text-[11px] text-[#726e67] tabular-nums">
                                {Math.round(curVal * 100)}
                              </output>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={Math.round(curVal * 100)}
                              onChange={(e) => {
                                const nextBase: [number, number, number, number, number] = fingerCurls
                                  ? ([...fingerCurls] as [number, number, number, number, number])
                                  : [handGrip, handGrip, handGrip, handGrip, handGrip];
                                nextBase[idx] = Number(e.target.value) / 100;
                                ctrlRef.current?.setFingerCurls(nextBase);
                              }}
                              className="w-full accent-[#f45831] cursor-pointer"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Rig & Inspection Modes */}
            <div className="py-5 border-b border-[#e6e4de] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Inspeção &amp; Pintura</h3>
                {pointCount > 0 && (
                  <span className="font-mono text-[11px] text-[#726e67]">{(pointCount / 1000).toFixed(0)}k pts</span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => ctrlRef.current?.toggleBones()} className={choiceClass(showBones)}>
                  {useAriaPaintFlow ? 'Fluxo Tinta' : 'Ossos'}
                </button>
                <button type="button" onClick={() => ctrlRef.current?.toggleWire()} className={choiceClass(wire)}>
                  Malha facial
                </button>
                <button type="button" onClick={() => ctrlRef.current?.toggleClay()} className={choiceClass(clay)}>
                  Relevo
                </button>
                <button type="button" onClick={() => ctrlRef.current?.toggleEdges()} className={choiceClass(showEdges)}>
                  Contorno
                </button>
                <button type="button" onClick={() => ctrlRef.current?.toggleHideArms()} className={choiceClass(hiddenArms)}>
                  Ocultar braços
                </button>
                <button type="button" onClick={() => ctrlRef.current?.togglePaint()} className={choiceClass(paintOn)}>
                  Pincel 3D
                </button>
                {profile.hasOutfitLayers && (
                  <button
                    type="button"
                    onClick={() => ctrlRef.current?.toggleIsolateClothes()}
                    disabled={!hasVisibleClothes}
                    className={`${choiceClass(isolateClothes)} disabled:opacity-40`}
                  >
                    Isolar roupa
                  </button>
                )}
                {hasHair3D && (
                  <button
                    type="button"
                    onClick={() => ctrlRef.current?.toggleIsolateHair()}
                    disabled={hairMode === 'off'}
                    className={`${choiceClass(isolateHair)} disabled:opacity-40`}
                  >
                    Isolar cabelo
                  </button>
                )}
              </div>

              {!useAriaPaintFlow && (
                <div className="pt-2 border-t border-[#e6e4de] space-y-1.5">
                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-[13px] text-[#242420]">
                      <span>Tinta viva</span>
                      <output className="font-mono text-[12px] text-[#726e67] tabular-nums">
                        {Math.round(paintFlow * 100)}%
                      </output>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(paintFlow * 100)}
                      onChange={(e) => ctrlRef.current?.setPaintFlow(Number(e.target.value) / 100)}
                      className="w-full h-1.5 accent-[#f45831] cursor-pointer"
                    />
                  </label>
                  <p className="text-[11px] text-[#726e67]">
                    Mantém as gotas presas nos ossos, mas estica o traço no movimento como tinta molhada.
                  </p>
                </div>
              )}

              {paintOn && (
                <div className="rounded-xl bg-[#f7f6f2] border border-[#e6e4de] p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium">Cor da tinta</span>
                    <input
                      type="color"
                      aria-label="Cor da tinta"
                      value={inkColor}
                      onChange={(e) => ctrlRef.current?.setInkHex(e.target.value)}
                      className="w-8 h-7 rounded cursor-pointer border border-[#e6e4de]"
                    />
                  </div>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[12px] text-[#726e67]">
                      <span>Raio do pincel</span>
                      <span className="font-mono">{brushRadius} mm</span>
                    </div>
                    <input
                      type="range"
                      min={3}
                      max={45}
                      value={brushRadius}
                      onChange={(e) => ctrlRef.current?.setBrushRadiusMm(Number(e.target.value))}
                      className="w-full h-1.5 accent-[#f45831] cursor-pointer"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => ctrlRef.current?.undoPaint()} className={choiceClass(false)}>
                      Desfazer
                    </button>
                    <button type="button" onClick={() => ctrlRef.current?.applyTestMark()} className={choiceClass(false)}>
                      Testar marca
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Export */}
            <div className="py-5 space-y-2.5">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Exportação</h3>
              <div className="grid grid-cols-2 gap-2">
                {hasHair3D && (
                  <>
                    <button
                      type="button"
                      onClick={() => ctrlRef.current?.exportClothesGlb()}
                      disabled={!hasVisibleClothes}
                      className={`${choiceClass(false)} inline-flex items-center justify-center gap-1.5 disabled:opacity-40`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Roupa GLB</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => ctrlRef.current?.exportHairGlb()}
                      disabled={hairMode === 'off'}
                      className={`${choiceClass(false)} inline-flex items-center justify-center gap-1.5 disabled:opacity-40`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Cabelo GLB</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => ctrlRef.current?.savePly()}
                  className={`${choiceClass(false)} col-span-2 inline-flex items-center justify-center gap-1.5`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Salvar pose PLY</span>
                </button>
              </div>
              <p className="text-[12px] leading-relaxed text-[#726e67] pt-1">{infoText}</p>
            </div>
          </div>
        )}

        {/* ==================== ANIMAÇÃO TAB ==================== */}
        {studioTab === 'animacao' && (
          <div>
            {/* YouTube Clip Motion Extractor (zero download, zero webcam) */}
            <YouTubeMotionPanel
              activeClipId={action === 'cmu' ? activeCmuClipId : null}
              onApplyClip={(clip) => playUniversalCmuClip(clip)}
            />

            {/* Visual Style */}
            <div className="py-5 border-b border-[#e6e4de] space-y-3">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Estilo</h3>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => ctrlRef.current?.toggleAnime2d()}
                  className={choiceClass(anime2d && showEdges && !clay)}
                >
                  Anime 2D
                </button>
                <button
                  type="button"
                  onClick={() => ctrlRef.current?.toggleAnimeFps()}
                  className={choiceClass(animeFps)}
                >
                  12 fps
                </button>
                <button
                  type="button"
                  onClick={() => ctrlRef.current?.toggleEdges()}
                  className={choiceClass(showEdges)}
                >
                  Contorno
                </button>
              </div>
            </div>

            {/* Motions */}
            <div className="py-5 border-b border-[#e6e4de] space-y-3">
              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Movimento</h3>

              {profile.useFemaleWardrobeV2 && (
                <button
                  type="button"
                  onClick={() => ctrlRef.current?.setAction('zipper')}
                  className={`${choiceClass(action === 'zipper')} w-full inline-flex items-center justify-center gap-2`}
                >
                  <Sparkles className="w-4 h-4 text-[#f45831]" />
                  <span>Jaqueta · Zíper</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                {!useAriaPaintFlow && (
                  <>
                    <button type="button" onClick={() => ctrlRef.current?.setAction('walk')} className={choiceClass(action === 'walk')}>
                      Andar
                    </button>
                    <button type="button" onClick={() => ctrlRef.current?.setAction('tiptoe')} className={choiceClass(action === 'tiptoe')}>
                      Equilíbrio
                    </button>
                    <button type="button" onClick={() => ctrlRef.current?.setAction('sit')} className={choiceClass(action === 'sit')}>
                      {sitLabel}
                    </button>
                    {(!profile.isMecha || profile.hasTacticalRobotics) && (
                      <button
                        type="button"
                        onClick={() => ctrlRef.current?.setAction('handsGlb')}
                        className={choiceClass(action === 'handsGlb')}
                      >
                        Mãos GLB
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => ctrlRef.current?.resetRest()}
                  className={`${choiceClass(action === 'idle')} ${useAriaPaintFlow ? 'col-span-2' : ''}`}
                >
                  Repouso
                </button>
              </div>
            </div>

            {/* Zipper Moments & Focus (matching Luna's Momentos + Enquadramento!) */}
            {action === 'zipper' && profile.useFemaleWardrobeV2 && (
              <>
                <div className="py-5 border-b border-[#e6e4de] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Momentos</h3>
                    <span className="font-mono text-[11px] text-[#726e67]">7 s</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        ['Pegar', 0.226],
                        ['Abrir', 0.41],
                        ['Pausa', 0.50],
                        ['Fechar', 0.70],
                      ] as const
                    ).map(([label, ratio]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => ctrlRef.current?.scrubTime(ratio)}
                        className={choiceClass(Math.abs(timeRatio - ratio) < 0.025 && !playing)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="py-5 border-b border-[#e6e4de] space-y-3">
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Enquadramento</h3>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => ctrlRef.current?.focus(false, 'zipper')}
                      className={choiceClass(focusMode === 'zipper')}
                    >
                      Tronco
                    </button>
                    <button
                      type="button"
                      onClick={() => ctrlRef.current?.focus(false, 'zipperHands')}
                      className={choiceClass(focusMode === 'zipperHands')}
                    >
                      Mãos
                    </button>
                    <button
                      type="button"
                      onClick={() => ctrlRef.current?.focus(false)}
                      className={choiceClass(focusMode === 'whole')}
                    >
                      Corpo
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* GLB Hand Clips */}
            {action === 'handsGlb' && (
              <div className="py-5 border-b border-[#e6e4de] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Clipes de Mãos</h3>
                  <span className="font-mono text-[11px] text-[#726e67]">{GLB_HAND_CLIP_LIST.length} clipes</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {GLB_HAND_CLIP_LIST.map((clip) => (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => ctrlRef.current?.setGlbHandClip(clip.id)}
                      className={choiceClass(glbHandClip === clip.id)}
                      title={clip.source}
                    >
                      {clip.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* CMU-FBX Universal Humanoid Library (inherited by EVERY character) */}
            {cmuClips.length > 0 && (
              <div className="py-5 border-b border-[#e6e4de] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em]">CMU-FBX · Universal</h3>
                  <span className="font-mono text-[11px] text-[#726e67]">{cmuClips.length} clipes</span>
                </div>
                {useAriaPaintFlow && (
                  <p className="text-[11px] leading-snug text-[#726e67]">
                    Ao escolher um clipe, Aria ativa o esqueleto universal automaticamente.
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  {cmuClips.map((clip) => (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => playUniversalCmuClip(clip)}
                      className={choiceClass(action === 'cmu' && activeCmuClipId === clip.id)}
                      title={`${clip.name} · ${clip.file}`}
                    >
                      {clip.name}
                    </button>
                  ))}
                </div>

                {/* Live Search across all 2,548 motions in gbionics/cmu-fbx */}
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
                      ) : filteredCmuCatalog.length === 0 ? (
                        <p className="text-[11px] text-[#726e67]">Nenhum movimento encontrado.</p>
                      ) : (
                        filteredCmuCatalog.map((entry) => (
                          <button
                            key={entry.file}
                            type="button"
                            onClick={() => handleSelectCmuCatalogEntry(entry)}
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

            {/* Quick Cross-Link to Luna Zipper */}
            {onOpenLuna && (
              <div className="py-5">
                <button
                  type="button"
                  onClick={() => onOpenLuna('zip')}
                  className="w-full py-2.5 px-3 rounded-xl border border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[13px] font-medium text-[#242420] transition-colors cursor-pointer"
                >
                  Comparar com Luna · Zíper
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
      )}
    </div>
  );
};
