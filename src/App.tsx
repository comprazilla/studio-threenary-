import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  Camera,
  ChevronDown,
  Film,
  Image as ImageIcon,
  Maximize2,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import maleBaseSheetUrl from './assets/images/male_base_sheet1_1797348072649.jpg';
import maleOutfitSheetUrl from './assets/images/male_outfit_sheet2_1797348074613.jpg';
import { BlenderPaintStage } from './components/BlenderPaintStage';
import { ExperimentsStage, type StudioTab } from './components/ExperimentsStage';
import { FaceLabStage } from './components/FaceLabStage';
import { LunaStage } from './components/LunaStage';
import { Masculino3DPaintStage } from './components/Masculino3DPaintStage';
import { VideoCaptureStage } from './components/VideoCaptureStage';
import { EXPERIMENT_PROFILES, type ExperimentCharacterId } from './engine/experimentIdentityEngine';

export type WorkshopStudyId =
  | 'luna-3d'
  | 'aventureira-3d'
  | 'masculino-pipeline'
  | 'masculino-integral'
  | 'personagem-completa-v1'
  | 'rosto-anime-teste'
  | 'rosto-teste'
  | 'pe-teste'
  | 'mao-teste'
  | 'personagem-careca'
  | 'luna-punch'
  | 'luna-walk'
  | 'luna-lite'
  | 'mecha-industrial'
  | 'mecha-atlas'
  | 'masculino';

type StageView =
  | { kind: 'scan3d' }
  | { kind: 'masculino-3d-paint' }
  | { kind: 'blender-paint' }
  | { kind: 'video3d' }
  | { kind: 'luna' }
  | { kind: 'native'; character: ExperimentCharacterId }
  | { kind: 'workshop'; id: WorkshopStudyId };

interface ReferenceSheetItem {
  id: string;
  shortLabel: string;
  label: string;
  caption: string;
  url: string;
}

interface WorkshopItem {
  id: WorkshopStudyId;
  label: string;
  subtitle: string;
  url: string;
  references?: readonly ReferenceSheetItem[];
}

const LUNA_3D_REFERENCE_SHEETS: readonly ReferenceSheetItem[] = [
  { id: 'sheet2', shortLabel: 'Cabelo', label: 'Folha 1 · Frente com Cabelo', caption: 'Visual completo com rabo de cavalo alto loiro', url: '/assets/luna-3d/luna_frente_cabelo.png' },
  { id: 'sheet1', shortLabel: 'Careca', label: 'Folha 2 · Frente Careca', caption: 'Base anatômica, traje esportivo e tênis', url: '/assets/luna-3d/luna_frente_careca.png' },
  { id: 'perfil', shortLabel: 'Perfil', label: 'Folha 3 · Perfil', caption: 'Silhueta lateral alinhada para +Z', url: '/assets/luna-3d/luna_perfil.png' },
  { id: 'costa', shortLabel: 'Costa', label: 'Folha 4 · Costa', caption: 'Top nadador, shorts e rabo de cavalo', url: '/assets/luna-3d/luna_costa.png' },
  { id: 'rosto-f', shortLabel: 'Rosto F', label: 'Folha 5 · Cabeça Frontal', caption: 'Close 1024×1024 de olhos, sobrancelhas e lábios', url: '/assets/luna-3d/luna_cabeca_frente.png' },
  { id: 'rosto-p', shortLabel: 'Rosto P', label: 'Folha 6 · Cabeça Lateral', caption: 'Close 1024×1024 de perfil, orelha e brincos', url: '/assets/luna-3d/luna_cabeca_perfil.png' },
];

const ADVENTURER_REFERENCE_SHEETS: readonly ReferenceSheetItem[] = [
  { id: 'sheet2', shortLabel: 'Frente', label: 'Folha 1 · Frente (Careca)', caption: 'Pose frontal separada em folha vertical 1080×1920', url: '/assets/aventureira-3d/folha-frente.png' },
  { id: 'sheet1', shortLabel: 'Perfil', label: 'Folha 2 · Perfil (Careca)', caption: 'Pose lateral separada em folha vertical 1080×1920', url: '/assets/aventureira-3d/folha-perfil.png' },
];

const MALE_REFERENCE_SHEETS: readonly ReferenceSheetItem[] = [
  { id: 'sheet2', shortLabel: 'Folha 2', label: 'Folha 2 · Visual', caption: 'Traje completo, cabelo e rosto', url: maleOutfitSheetUrl },
  { id: 'sheet1', shortLabel: 'Folha 1', label: 'Folha 1 · Base', caption: 'Corpo base, proporções e bermuda', url: maleBaseSheetUrl },
];

interface NativeCharacterOption {
  id: ExperimentCharacterId;
  label: string;
  note: string;
}

const WORKSHOPS: readonly WorkshopItem[] = [
  { id: 'luna-3d', label: 'Luna 3D · 4 Modos', subtitle: '6 folhas · Base careca / rabo alto · Binário puro (zero PNG)', url: '/assets/luna-3d/Luna3D.html', references: LUNA_3D_REFERENCE_SHEETS },
  { id: 'aventureira-3d', label: 'Aventureira 3D · Careca', subtitle: 'Ref 3D estilizada vs 2D · 2 folhas separadas · Rig + Expressões', url: '/assets/aventureira-3d/Aventureira3D.html', references: ADVENTURER_REFERENCE_SHEETS },
  { id: 'masculino-pipeline', label: 'Masculino Pipeline · 9/9', subtitle: 'Pipeline oficial 9 etapas · 100% repintado · Rig + Expressões', url: '/assets/masculino-pipeline/MasculinoPipeline.html', references: MALE_REFERENCE_SHEETS },
  { id: 'masculino-integral', label: 'Masculino Integral · V1', subtitle: 'Folhas 1 e 2 · PCHIP + Rig Universal', url: '/assets/masculino-integral/MasculinoIntegral.html', references: MALE_REFERENCE_SHEETS },
  { id: 'personagem-completa-v1', label: 'Personagem Completa · V1', subtitle: 'Do zero · Anime + nariz humano · Rosto, mãos e pés', url: '/assets/personagem-completa-v1/PersonagemCompleta.html' },
  { id: 'rosto-anime-teste', label: 'Rosto Anime · Teste 3D', subtitle: 'Estilo VRoid / Genshin · Olhos joia e wink', url: '/assets/rosto-anime-teste/RostoAnime.html' },
  { id: 'rosto-teste', label: 'Rosto Feminino · Teste 3D', subtitle: 'Sem imagem · Olhos, lábios e expressões', url: '/assets/rosto-teste/Rosto.html' },
  { id: 'pe-teste', label: 'Pé Feminino · Teste 3D', subtitle: 'Sem imagem · Arco e 5 dedos', url: '/assets/pe-teste/Pe.html' },
  { id: 'mao-teste', label: 'Mão · Teste 3D', subtitle: 'Sem imagem · 16 juntas', url: '/assets/mao-teste/Mao.html' },
  { id: 'personagem-careca', label: 'Estudo Careca · 3D', subtitle: 'Pintura espacial · Só frontal', url: '/assets/personagem-careca-teste/Personagem.html?view=body' },
  { id: 'luna-punch', label: 'Luna · Soco 3D', subtitle: 'Impacto e saco', url: '/space-painted/experiments/luna-impacto/index.html' },
  { id: 'luna-walk', label: 'Luna · Caminhada', subtitle: 'Ciclo de passo', url: '/space-painted/experiments/luna-movimento/index.html' },
  { id: 'luna-lite', label: 'Luna Leve', subtitle: 'WASM / WebGPU', url: '/space-painted/experiments/luna-leve/index.html' },
  { id: 'mecha-industrial', label: 'Mecha Industrial', subtitle: 'Pintura mecânica', url: '/space-painted/experiments/mechas/' },
  { id: 'mecha-atlas', label: 'Mecha Atlas', subtitle: 'Armadura branca', url: '/space-painted/experiments/mechas/?model=atlas' },
  { id: 'masculino', label: 'Masculino 2.5.3D', subtitle: 'Estudo de folhas', url: '/space-painted/experiments/masculino/', references: MALE_REFERENCE_SHEETS },
];

const NATIVE_CHARACTERS: readonly NativeCharacterOption[] = [
  { id: 'sol', label: 'Sol', note: 'Pintura espacial' },
  { id: 'female', label: 'Aria', note: 'Rig de tinta · Zíper' },
  { id: 'sora', label: 'Sora', note: 'Índigo' },
  { id: 'maya', label: 'Maya', note: 'Identidade original' },
  { id: 'kira', label: 'Kira', note: 'Bob curto' },
  { id: 'elf', label: 'Elfa', note: 'Folha 1' },
  { id: 'elf2', label: 'Elfa V2', note: 'Roupas 3D' },
  { id: 'male1', label: 'Masculino', note: 'Folha 1' },
  { id: 'male2', label: 'Masculino V2', note: 'Jaqueta 3D' },
  { id: 'mecha', label: 'Mecha', note: 'Industrial' },
  { id: 'mecha2', label: 'Robô Tático', note: 'Módulo 2' },
  { id: 'humanTex', label: 'Estudo Real', note: 'Textura' },
];

interface InitialLaunch {
  view: StageView;
  tab: StudioTab;
  lunaMode: string;
  ariaPaintFlow: boolean;
  autoAriaZipper: boolean;
}

function getInitialLaunchFromUrl(): InitialLaunch {
  try {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab')?.toLowerCase();
    if (tabParam === 'scan3d' || tabParam === 'scan') {
      return { view: { kind: 'scan3d' }, tab: 'showroom', lunaMode: 'idle', ariaPaintFlow: false, autoAriaZipper: false };
    }
    const parsedTab: StudioTab =
      tabParam === 'engine' ? 'engine' : tabParam === 'showroom' ? 'showroom' : 'animacao';

    const studyParam = params.get('study');
    if (studyParam === 'luna-zipper') {
      return { view: { kind: 'luna' }, tab: 'animacao', lunaMode: 'zip', ariaPaintFlow: false, autoAriaZipper: false };
    }
    if (studyParam === 'gallery' || studyParam === 'luna-studio') {
      return { view: { kind: 'luna' }, tab: parsedTab, lunaMode: 'idle', ariaPaintFlow: false, autoAriaZipper: false };
    }
    if (studyParam) {
      const workshop = WORKSHOPS.find((w) => w.id === studyParam);
      if (workshop) {
        return { view: { kind: 'workshop', id: workshop.id }, tab: 'showroom', lunaMode: 'idle', ariaPaintFlow: false, autoAriaZipper: false };
      }
    }

    const charParam = params.get('character');
    const paintParam = params.get('paintFlow');
    const zipParam = params.get('zipper');
    if (charParam && charParam in EXPERIMENT_PROFILES) {
      const charId = charParam as ExperimentCharacterId;
      const paintFlow = charId === 'female' && paintParam === '1';
      const autoZip = charId === 'female' && (zipParam === '1' || parsedTab === 'animacao');
      return {
        view: { kind: 'native', character: charId },
        tab: autoZip ? 'animacao' : parsedTab,
        lunaMode: 'idle',
        ariaPaintFlow: paintFlow,
        autoAriaZipper: autoZip,
      };
    }
    if (studyParam === 'sol' || studyParam === 'sol-spatial-paint') {
      return { view: { kind: 'native', character: 'sol' }, tab: parsedTab, lunaMode: 'idle', ariaPaintFlow: false, autoAriaZipper: false };
    }
    if (studyParam === 'masculino-3d-paint') {
      return { view: { kind: 'masculino-3d-paint' }, tab: parsedTab, lunaMode: 'idle', ariaPaintFlow: false, autoAriaZipper: false };
    }
    if (studyParam === 'blender-paint') {
      return { view: { kind: 'blender-paint' }, tab: parsedTab, lunaMode: 'idle', ariaPaintFlow: false, autoAriaZipper: false };
    }
    if (studyParam === 'video3d') {
      return { view: { kind: 'video3d' }, tab: parsedTab, lunaMode: 'idle', ariaPaintFlow: false, autoAriaZipper: false };
    }
    if (!tabParam && !studyParam && !charParam) {
      return { view: { kind: 'workshop', id: 'luna-3d' }, tab: 'showroom', lunaMode: 'idle', ariaPaintFlow: false, autoAriaZipper: false };
    }
    return { view: { kind: 'native', character: 'sol' }, tab: parsedTab, lunaMode: 'idle', ariaPaintFlow: false, autoAriaZipper: false };
  } catch {
    // ignore URL errors
  }

  return { view: { kind: 'workshop', id: 'luna-3d' }, tab: 'showroom', lunaMode: 'idle', ariaPaintFlow: false, autoAriaZipper: false };
}

export default function App() {
  const [initialLaunch] = useState(getInitialLaunchFromUrl);
  const [stageView, setStageView] = useState<StageView>(initialLaunch.view);
  const [studioTab, setStudioTab] = useState<StudioTab>(initialLaunch.tab);
  const [lunaMode, setLunaMode] = useState<string>(initialLaunch.lunaMode);
  const [lunaModeReq, setLunaModeReq] = useState<{ mode: string; token: number }>(() => ({
    mode: initialLaunch.lunaMode,
    token: 0,
  }));
  const [ariaZipRequest, setAriaZipRequest] = useState<number>(initialLaunch.autoAriaZipper ? 1 : 0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showReference, setShowReference] = useState(true);
  const [refTab, setRefTab] = useState<string>('sheet2');
  const [zoomedRef, setZoomedRef] = useState<ReferenceSheetItem | null>(null);

  const lunaCaptureRef = useRef<(() => void) | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const openLuna = useCallback(
    (opts?: { tab?: StudioTab; mode?: string }) => {
      const targetMode = opts?.mode ?? (stageView.kind === 'luna' ? lunaMode : 'idle');
      const targetTab: StudioTab = opts?.mode === 'zip' ? 'animacao' : opts?.tab ?? studioTab;
      setMenuOpen(false);
      setStudioTab(targetTab);
      setLunaMode(targetMode);
      setLunaModeReq((prev) => ({ mode: targetMode, token: prev.token + 1 }));
      setStageView({ kind: 'luna' });
    },
    [lunaMode, stageView.kind, studioTab]
  );

  const openNativeCharacter = useCallback(
    (character: ExperimentCharacterId, opts?: { tab?: StudioTab; triggerZipper?: boolean }) => {
      setMenuOpen(false);
      const nextTab = opts?.triggerZipper ? 'animacao' : opts?.tab ?? studioTab;
      setStudioTab(nextTab);
      setStageView({ kind: 'native', character });
      if (opts?.triggerZipper && character === 'female') {
        setAriaZipRequest((n) => n + 1);
      }
    },
    [studioTab]
  );

  const openWorkshop = useCallback((id: WorkshopStudyId) => {
    setMenuOpen(false);
    setRefTab('sheet2');
    setStageView({ kind: 'workshop', id });
  }, []);

  const handleTabSelect = useCallback(
    (nextTab: StudioTab | 'scan3d') => {
      setMenuOpen(false);
      if (nextTab === 'scan3d') {
        setStageView({ kind: 'scan3d' });
        return;
      }
      setStudioTab(nextTab);
      if (nextTab === 'showroom' && stageView.kind === 'scan3d') {
        setStageView({ kind: 'workshop', id: 'personagem-careca' });
        return;
      }
      if (stageView.kind === 'workshop' && nextTab !== 'showroom') {
        setStageView({ kind: 'native', character: 'sol' });
      } else if (stageView.kind === 'scan3d') {
        setStageView({ kind: 'native', character: 'sol' });
      }
    },
    [stageView.kind]
  );

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as {
        type?: unknown;
        character?: unknown;
      } | null;
      if (!data) return;

      if (data.type === 'open-native-character') {
        if (typeof data.character === 'string' && data.character in EXPERIMENT_PROFILES) {
          openNativeCharacter(data.character as ExperimentCharacterId);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [openNativeCharacter]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const activeWorkshop =
    stageView.kind === 'workshop' ? WORKSHOPS.find((w) => w.id === stageView.id) ?? WORKSHOPS[0] : null;
  const activeReferences = activeWorkshop?.references ?? null;

  const activeCharacterLabel =
    stageView.kind === 'scan3d'
      ? 'Face + DoG Lab'
      : stageView.kind === 'masculino-3d-paint'
        ? 'Masculino · 3D Pintado'
        : stageView.kind === 'blender-paint'
          ? 'Masculino · Frontal 2D'
          : stageView.kind === 'video3d'
            ? 'Vídeo 360°'
            : stageView.kind === 'luna'
              ? lunaMode === 'zip'
                ? 'Luna · Zíper'
                : 'Luna'
              : stageView.kind === 'workshop'
                ? activeWorkshop?.label ?? 'Oficina'
                : stageView.character === 'sol'
                  ? 'Sol · Pintura Espacial'
                  : NATIVE_CHARACTERS.find((c) => c.id === stageView.character)?.label ?? 'Personagem';

  return (
    <div className="flex flex-col w-screen h-screen overflow-hidden bg-[#22222c] text-[#242420] select-none">
      {/* SINGLE UNIFIED STUDIO TOP BAR (3-Zone Contract) */}
      <header className="relative z-30 shrink-0 h-14 px-4 sm:px-6 bg-white border-b border-[#e6e4de] flex items-center justify-between gap-3">
        {/* Zone 1: Brand */}
        <button
          type="button"
          onClick={() => openLuna({ tab: 'showroom', mode: 'idle' })}
          className="inline-flex items-center gap-2 text-[17px] font-semibold tracking-[-0.04em] text-[#242420] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 36 36"
            fill="none"
            stroke="#f45831"
            strokeWidth="4.6"
            className="shrink-0"
            aria-hidden="true"
          >
            <ellipse cx="18" cy="18" rx="9" ry="15" transform="rotate(42 18 18)" />
            <path d="M2 24 Q15 28 34 11" strokeWidth="3" />
          </svg>
          <span>Space Painted</span>
        </button>

        {/* Zone 2: Primary Mode Switcher (Showroom · Engine · Animação · Scan 3D) */}
        <nav
          aria-label="Modos do estúdio"
          className="inline-flex items-center gap-1 bg-[#f4f4f1] p-1 rounded-[13px] shrink-0"
        >
          {(
            [
              { id: 'showroom', label: 'Showroom', Icon: Box },
              { id: 'engine', label: 'Engine', Icon: SlidersHorizontal },
              { id: 'animacao', label: 'Animação', Icon: Film },
              { id: 'scan3d', label: 'Scan 3D', Icon: ScanLine },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active =
              id === 'scan3d'
                ? stageView.kind === 'scan3d'
                : id === 'showroom' && stageView.kind === 'workshop'
                  ? true
                  : stageView.kind !== 'workshop' && stageView.kind !== 'scan3d' && studioTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTabSelect(id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[10px] text-[13px] font-semibold whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-[#242420] shadow-[0_2px_5px_rgba(35,24,0,0.10)]'
                    : 'text-[#696962] hover:text-[#242420]'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#f45831]' : 'text-[#7b7870]'}`}
                  strokeWidth={2}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Reference Toggle + Character Switcher + Capture */}
        <div className="flex items-center gap-2 shrink-0" ref={menuRef}>
          {activeReferences && (
            <button
              type="button"
              onClick={() => setShowReference((v) => !v)}
              aria-pressed={showReference}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] text-[13px] font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                showReference
                  ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                  : 'border-[#e6e4de] bg-white text-[#242420] hover:bg-[#f7f6f2]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#f45831] shrink-0" />
              <span className="hidden sm:inline">Referência</span>
            </button>
          )}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className={`inline-flex items-center gap-2 h-9 px-3 rounded-[10px] text-[13px] font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                menuOpen
                  ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                  : 'border-[#e6e4de] bg-white text-[#242420] hover:bg-[#f7f6f2]'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-[#f45831] shrink-0" />
              <span>{activeCharacterLabel}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#726e67] transition-transform ${menuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-[calc(100%+8px)] w-[330px] max-h-[calc(100vh-80px)] overflow-y-auto rounded-2xl bg-white border border-[#e6e4de] shadow-[0_14px_38px_rgba(30,24,14,0.14)] p-3.5 z-50"
              >
                <div className="mb-3">
                  <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#726e67] px-1 mb-2">
                    Destaques
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setStudioTab('showroom');
                        openWorkshop('luna-3d');
                      }}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'workshop' && stageView.id === 'luna-3d'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Luna 3D · 4 Modos (Binário)</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">6 folhas · Base careca / rabo alto · Kuwahara, Fortiche, Gotas e Procedural</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStudioTab('showroom');
                        openWorkshop('aventureira-3d');
                      }}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'workshop' && stageView.id === 'aventureira-3d'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Aventureira 3D · Careca (Ref 3D)</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">2 folhas verticais separadas · 100% repintada · Rig + Expressões</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStudioTab('showroom');
                        openWorkshop('masculino-pipeline');
                      }}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'workshop' && stageView.id === 'masculino-pipeline'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Masculino Pipeline · 9 Etapas</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">Processo completo 9/9 · 100% repintado · Folhas 1 e 2 + Rig + Expressões</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStudioTab('showroom');
                        openWorkshop('masculino-integral');
                      }}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'workshop' && stageView.id === 'masculino-integral'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Masculino Integral · V1</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">Folhas 1 e 2 sincronizadas · Regata, blazer, chinelo, tênis e rig vivo</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStudioTab('showroom');
                        openWorkshop('personagem-completa-v1');
                      }}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'workshop' && stageView.id === 'personagem-completa-v1'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Personagem Completa · V1</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">100% do zero · Anatomia, rosto anime + nariz humano, mãos e pés</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStudioTab('showroom');
                        openWorkshop('rosto-anime-teste');
                      }}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'workshop' && stageView.id === 'rosto-anime-teste'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Rosto Anime · Teste 3D</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">Estilo VRoid / Genshin / Sora · Íris recolorível, wink e expressões</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStudioTab('showroom');
                        openWorkshop('rosto-teste');
                      }}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'workshop' && stageView.id === 'rosto-teste'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Rosto Feminino · Teste 3D</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">Sem imagem de referência · Olhos 3D, lábios, piscar e expressões</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStudioTab('showroom');
                        openWorkshop('pe-teste');
                      }}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'workshop' && stageView.id === 'pe-teste'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Pé Feminino · Teste 3D</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">Sem imagem de referência · Arco, tornozelo e 5 dedos</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStudioTab('showroom');
                        openWorkshop('mao-teste');
                      }}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'workshop' && stageView.id === 'mao-teste'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Mão Direita · Teste 3D</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">Sem imagem de referência · Unhas 3D, poses e rig de 16 juntas</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStudioTab('showroom');
                        openWorkshop('personagem-careca');
                      }}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'workshop' && stageView.id === 'personagem-careca'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Estudo Careca · Pintura Espacial 3D</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">Teste só com folha frontal · Expressões, camadas e PLY</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openNativeCharacter('sol', { tab: studioTab })}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'native' && stageView.character === 'sol'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Sol · Pintura Espacial 3D</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">Corpo base + cabelo longo + regata e shorts jeans 3D</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setStageView({ kind: 'masculino-3d-paint' });
                      }}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'masculino-3d-paint'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Masculino · Girar e Pintar 3D</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">Grease Pencil 360° sobre frente + perfil</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setStageView({ kind: 'blender-paint' });
                      }}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'blender-paint'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Masculino · Pintura Frontal 2D</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">Grease Pencil sobre referência (pose frontal)</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setStageView({ kind: 'video3d' });
                      }}
                      className={`col-span-2 text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'video3d'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5 text-[#f45831]" />
                        <span>Explorador · Vídeo 360°</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">Captura multi-vista vs só imagem</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openLuna({ tab: studioTab, mode: 'idle' })}
                      className={`text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'luna' && lunaMode !== 'zip'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold">Luna</div>
                      <div className="text-[11px] text-[#726e67]">Studio 3D</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openLuna({ tab: 'animacao', mode: 'zip' })}
                      className={`text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'luna' && lunaMode === 'zip'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-[#f45831]" />
                        <span>Luna · Zíper</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">Jaqueta animada</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openNativeCharacter('female', { tab: studioTab })}
                      className={`text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                        stageView.kind === 'native' && stageView.character === 'female'
                          ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e]'
                          : 'border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold">Aria</div>
                      <div className="text-[11px] text-[#726e67]">Rig de tinta</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openNativeCharacter('female', { tab: 'animacao', triggerZipper: true })}
                      className="text-left px-2.5 py-2 rounded-xl border border-[#e6e4de] bg-[#faf9f6] hover:bg-[#f3f1eb] text-[#242420] transition-colors cursor-pointer"
                    >
                      <div className="text-[13px] font-semibold inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-[#f45831]" />
                        <span>Aria · Zíper</span>
                      </div>
                      <div className="text-[11px] text-[#726e67]">Jaqueta 3D</div>
                    </button>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#e6e4de] mb-3">
                  <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#726e67] px-1 mb-2">
                    Elenco 3D
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {NATIVE_CHARACTERS.filter((c) => c.id !== 'female' && c.id !== 'sol').map((char) => {
                      const active = stageView.kind === 'native' && stageView.character === char.id;
                      return (
                        <button
                          key={char.id}
                          type="button"
                          onClick={() => openNativeCharacter(char.id)}
                          className={`text-left px-2.5 py-1.5 rounded-lg text-[12px] transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#fff6f0] text-[#bf401e] font-semibold'
                              : 'text-[#242420] hover:bg-[#f4f3ee]'
                          }`}
                        >
                          <span className="font-medium">{char.label}</span>
                          <span className="block text-[10px] text-[#726e67]">{char.note}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#e6e4de]">
                  <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#726e67] px-1 mb-2">
                    Oficinas &amp; Estudos
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {WORKSHOPS.map((w) => {
                      const active = stageView.kind === 'workshop' && stageView.id === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => openWorkshop(w.id)}
                          className={`text-left px-2.5 py-1.5 rounded-lg text-[12px] transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#fff6f0] text-[#bf401e] font-semibold'
                              : 'text-[#242420] hover:bg-[#f4f3ee]'
                          }`}
                        >
                          <span className="font-medium">{w.label}</span>
                          <span className="block text-[10px] text-[#726e67]">{w.subtitle}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {stageView.kind === 'luna' && (
            <button
              type="button"
              onClick={() => lunaCaptureRef.current?.()}
              title="Capturar imagem"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] text-[13px] font-semibold bg-[#242420] text-white hover:bg-[#464641] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Capturar</span>
            </button>
          )}
        </div>
      </header>

      {/* ACTIVE WORKSPACE STAGE */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {stageView.kind === 'scan3d' && <FaceLabStage />}

        {stageView.kind === 'masculino-3d-paint' && (
          <Masculino3DPaintStage
            studioTab={studioTab}
            onStudioTabChange={setStudioTab}
          />
        )}

        {stageView.kind === 'blender-paint' && (
          <BlenderPaintStage
            studioTab={studioTab}
            onStudioTabChange={setStudioTab}
          />
        )}

        {stageView.kind === 'video3d' && (
          <VideoCaptureStage
            studioTab={studioTab}
            onStudioTabChange={setStudioTab}
          />
        )}

        {stageView.kind === 'luna' && (
          <LunaStage
            studioTab={studioTab}
            onStudioTabChange={setStudioTab}
            modeRequest={lunaModeReq}
            captureRef={lunaCaptureRef}
            onModeChange={setLunaMode}
            onOpenAriaZipper={() => openNativeCharacter('female', { tab: 'animacao', triggerZipper: true })}
            defaultRenderMode="blender"
          />
        )}

        {stageView.kind === 'native' && (
          <ExperimentsStage
            studioTab={studioTab}
            onStudioTabChange={setStudioTab}
            characterId={stageView.character}
            onCharacterChange={(id) => setStageView({ kind: 'native', character: id })}
            initialAriaPaintFlow={initialLaunch.ariaPaintFlow}
            zipperTrigger={ariaZipRequest}
            onOpenLuna={(mode) => openLuna({ tab: mode === 'zip' ? 'animacao' : studioTab, mode: mode ?? 'idle' })}
          />
        )}

        {stageView.kind === 'workshop' && activeWorkshop && (
          <div className="flex flex-col md:flex-row w-full h-full min-w-0 min-h-0">
            {activeReferences && showReference && (
              <aside
                aria-label="Imagens de referência"
                className="shrink-0 w-full md:w-[340px] lg:w-[400px] h-[34dvh] md:h-full bg-[#151821] border-b md:border-b-0 md:border-r border-[#2b3142] text-[#f2eee7] flex flex-col min-h-0"
              >
                <div className="shrink-0 px-3 py-2.5 border-b border-[#262c3b] flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1 bg-[#1e2330] p-0.5 rounded-lg">
                    {activeReferences.map((refItem) => (
                      <button
                        key={refItem.id}
                        type="button"
                        onClick={() => setRefTab(refItem.id)}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                          refTab === refItem.id
                            ? 'bg-[#f45831] text-white'
                            : 'text-[#aeb7c6] hover:text-white'
                        }`}
                      >
                        {refItem.shortLabel}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setRefTab('both')}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        refTab === 'both'
                          ? 'bg-[#f45831] text-white'
                          : 'text-[#aeb7c6] hover:text-white'
                      }`}
                    >
                      {activeReferences.length > 2 ? 'Todas' : 'Ambas'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowReference(false)}
                    title="Ocultar referência"
                    className="p-1.5 rounded-lg text-[#9ca6b8] hover:text-white hover:bg-[#232938] transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
                  {activeReferences
                    .filter((refItem) => refTab === 'both' || refItem.id === refTab)
                    .map((refItem) => (
                      <figure
                        key={refItem.id}
                        className="rounded-xl overflow-hidden border border-[#2b3142] bg-[#0f1219]"
                      >
                        <div className="px-2.5 py-1.5 bg-[#1b202c] border-b border-[#262c3b] flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[12px] font-semibold text-[#f5efe6] leading-tight">
                              {refItem.label}
                            </div>
                            <div className="text-[10.5px] text-[#9aa5b8] leading-tight">
                              {refItem.caption}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setZoomedRef(refItem)}
                            title="Ampliar imagem"
                            className="p-1.5 rounded-md text-[#b6c0d0] hover:text-white hover:bg-[#283044] transition-colors cursor-pointer"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => setZoomedRef(refItem)}
                          className="block w-full bg-[#e9e8e4] cursor-zoom-in"
                        >
                          <img
                            src={refItem.url}
                            alt={refItem.label}
                            className="w-full h-auto max-h-[calc(100dvh-160px)] object-contain block mx-auto"
                          />
                        </button>
                      </figure>
                    ))}
                </div>
              </aside>
            )}

            <iframe
              key={activeWorkshop.url}
              src={activeWorkshop.url}
              title={activeWorkshop.label}
              className="flex-1 min-w-0 min-h-0 w-full h-full border-0 block bg-[#1b1b21]"
            />
          </div>
        )}
      </div>

      {zoomedRef && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={zoomedRef.label}
          onClick={() => setZoomedRef(null)}
          className="fixed inset-0 z-50 bg-black/82 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8 cursor-zoom-out"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-[92vw] max-h-[92vh] rounded-2xl overflow-hidden border border-[#32394d] bg-[#161a24] shadow-2xl flex flex-col cursor-default"
          >
            <div className="px-4 py-2.5 bg-[#1b202d] border-b border-[#2b3142] flex items-center justify-between gap-4 text-[#f5efe6]">
              <div>
                <div className="text-[13px] font-semibold">{zoomedRef.label}</div>
                <div className="text-[11px] text-[#9aa5b8]">{zoomedRef.caption}</div>
              </div>
              <button
                type="button"
                onClick={() => setZoomedRef(null)}
                className="p-1.5 rounded-lg text-[#b6c0d0] hover:text-white hover:bg-[#2a3144] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-auto bg-[#e9e8e4] p-2">
              <img
                src={zoomedRef.url}
                alt={zoomedRef.label}
                className="max-w-full max-h-[82vh] w-auto h-auto object-contain block mx-auto"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
