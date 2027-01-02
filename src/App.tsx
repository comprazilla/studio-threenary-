import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Image as ImageIcon,
  Moon,
  RotateCw,
  Sun,
  X,
} from 'lucide-react';
import {
  ATLAS_CHARACTERS,
  ATLAS_FACIAL_PROOFS,
  ATLAS_TOOLS,
  type AtlasCharacter,
  type AtlasSheet,
  type FacialProof,
} from './data/atlasCatalog';

type SectionId = 'personagens' | 'rostos' | 'corpo';

function HeadImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-[#ebe6de] dark:bg-[#23201d] text-[#6d665d] dark:text-[#9c9489]">
        <ImageIcon className="w-5 h-5" />
        <span className="text-xs">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className ?? 'w-full h-full object-cover object-center block'}
      loading="lazy"
    />
  );
}

export function App() {
  const [section, setSection] = useState<SectionId>('personagens');
  const [activeCharacterId, setActiveCharacterId] = useState<string | null>(null);
  const [activeFacial3dId, setActiveFacial3dId] = useState<string | null>(null);
  const [sheetsOpen, setSheetsOpen] = useState<boolean>(false);
  const [activeProof, setActiveProof] = useState<FacialProof | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [reloadToken, setReloadToken] = useState<number>(0);
  const [frameLoading, setFrameLoading] = useState<boolean>(false);
  const [frameError, setFrameError] = useState<boolean>(false);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    if (!activeProof) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveProof(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProof]);

  const activeCharacter: AtlasCharacter | null = useMemo(() => {
    if (!activeCharacterId) return null;
    return ATLAS_CHARACTERS.find((c) => c.id === activeCharacterId) ?? null;
  }, [activeCharacterId]);

  const activeFacial3d: FacialProof | null = useMemo(() => {
    if (!activeFacial3dId) return null;
    return ATLAS_FACIAL_PROOFS.find((p) => p.id === activeFacial3dId && p.url) ?? null;
  }, [activeFacial3dId]);

  const openCharactersGallery = useCallback(() => {
    setSection('personagens');
    setActiveCharacterId(null);
    setActiveFacial3dId(null);
    setSheetsOpen(false);
    setFrameLoading(false);
    setFrameError(false);
  }, []);

  const openCharacter = useCallback((characterId: string) => {
    setSection('personagens');
    setActiveCharacterId(characterId);
    setActiveFacial3dId(null);
    setSheetsOpen(false);
    setReloadToken(0);
    setFrameLoading(true);
    setFrameError(false);
  }, []);

  const openFacialProof = useCallback((proof: FacialProof) => {
    if (proof.url) {
      setSection('personagens');
      setActiveCharacterId(null);
      setActiveFacial3dId(proof.id);
      setSheetsOpen(false);
      setReloadToken(0);
      setFrameLoading(true);
      setFrameError(false);
      return;
    }
    setActiveProof(proof);
  }, []);

  const openToolSection = useCallback((target: 'rostos' | 'corpo') => {
    setSection(target);
    setActiveCharacterId(null);
    setActiveFacial3dId(null);
    setSheetsOpen(false);
    setReloadToken(0);
    setFrameLoading(true);
    setFrameError(false);
  }, []);

  const handleReloadScene = useCallback(() => {
    setFrameLoading(true);
    setFrameError(false);
    setReloadToken((n) => n + 1);
  }, []);

  const activeScene = useMemo<{
    key: string;
    title: string;
    subtitle: string;
    url: string;
    summary?: string;
    sheets: readonly AtlasSheet[];
  } | null>(() => {
    if (section === 'personagens') {
      if (activeCharacter) {
        return {
          key: activeCharacter.id,
          title: activeCharacter.name,
          subtitle: activeCharacter.role,
          url: activeCharacter.url,
          summary: activeCharacter.summary,
          sheets: activeCharacter.sheets,
        };
      }
      if (activeFacial3d && activeFacial3d.url) {
        return {
          key: `facial-${activeFacial3d.id}`,
          title: activeFacial3d.name,
          subtitle: `Pipeline Facial · ${activeFacial3d.routeLabel}`,
          url: activeFacial3d.url,
          summary: activeFacial3d.summary,
          sheets: [{ label: `${activeFacial3d.name} · Prancha de Inspeção`, src: activeFacial3d.proofImage }],
        };
      }
      return null;
    }
    const tool = ATLAS_TOOLS[section];
    return {
      key: section,
      title: tool.title,
      subtitle: tool.subtitle,
      url: tool.url,
      sheets: tool.sheets,
    };
  }, [section, activeCharacter, activeFacial3d]);

  const iframeSrc = useMemo(() => {
    if (!activeScene) return '';
    if (reloadToken === 0) return activeScene.url;
    const sep = activeScene.url.includes('?') ? '&' : '?';
    return `${activeScene.url}${sep}r=${reloadToken}`;
  }, [activeScene, reloadToken]);

  const showingCharacterViewer =
    section === 'personagens' && (activeCharacter !== null || activeFacial3d !== null);

  return (
    <div className="h-dvh flex flex-col overflow-hidden bg-[#f6f4ef] dark:bg-[#141312] text-[#1f2926] dark:text-[#f2efe9] transition-colors">
      {/* Top Bar: strictly 3 zones */}
      <header className="h-14 shrink-0 px-5 md:px-8 flex items-center justify-between gap-8 border-b border-[#dfd9ce] dark:border-[#2a2724] bg-[#fbfaf6] dark:bg-[#1a1816]">
        <button
          type="button"
          onClick={openCharactersGallery}
          className="font-display text-2xl font-semibold italic tracking-tight text-[#125949] dark:text-[#7bc7b4] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Atlas
        </button>

        <nav
          aria-label="Navegação principal do Atlas"
          className="flex items-center gap-6 text-sm font-medium"
        >
          <button
            type="button"
            onClick={openCharactersGallery}
            className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
              section === 'personagens'
                ? 'border-[#125949] dark:border-[#7bc7b4] text-[#1f2926] dark:text-[#f6f4ef]'
                : 'border-transparent text-[#5e6864] dark:text-[#a29b91] hover:text-[#1f2926] dark:hover:text-[#f6f4ef]'
            }`}
          >
            Personagens
          </button>
          <button
            type="button"
            onClick={() => openToolSection('rostos')}
            className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
              section === 'rostos'
                ? 'border-[#125949] dark:border-[#7bc7b4] text-[#1f2926] dark:text-[#f6f4ef]'
                : 'border-transparent text-[#5e6864] dark:text-[#a29b91] hover:text-[#1f2926] dark:hover:text-[#f6f4ef]'
            }`}
          >
            Rostos
          </button>
          <button
            type="button"
            onClick={() => openToolSection('corpo')}
            className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
              section === 'corpo'
                ? 'border-[#125949] dark:border-[#7bc7b4] text-[#1f2926] dark:text-[#f6f4ef]'
                : 'border-transparent text-[#5e6864] dark:text-[#a29b91] hover:text-[#1f2926] dark:hover:text-[#f6f4ef]'
            }`}
          >
            Corpo
          </button>
        </nav>

        <div className="shrink-0">
          {showingCharacterViewer ? (
            <button
              type="button"
              onClick={openCharactersGallery}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#125949] text-white hover:bg-[#0d4337] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar à Galeria
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openToolSection(section === 'corpo' ? 'rostos' : 'corpo')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#125949] text-white hover:bg-[#0d4337] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {section === 'corpo' ? 'Abrir Rostos' : 'Abrir Corpo'}
            </button>
          )}
        </div>
      </header>

      {/* Content Area */}
      {activeScene === null ? (
        <main className="flex-1 min-h-0 overflow-y-auto">
          <div className="max-w-6xl mx-auto px-5 md:px-8 py-10 md:py-12">
            {/* Gallery Heading */}
            <div className="flex items-end justify-between gap-6 pb-8 border-b border-[#e3ddd3] dark:border-[#292623]">
              <div className="space-y-1.5">
                <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight text-balance">
                  Personagens
                </h1>
                <p className="text-sm text-[#5e6864] dark:text-[#a29b91]">
                  Clique em uma cabeça para carregar o personagem completo em 3D.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                aria-label={darkMode ? 'Ativar tema claro' : 'Ativar tema escuro'}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-[#dfd9ce] dark:border-[#302c28] bg-[#fbfaf6] dark:bg-[#1d1b19] text-[#45504c] dark:text-[#c7c0b6] hover:border-[#125949] dark:hover:border-[#7bc7b4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                {darkMode ? 'Tema claro' : 'Tema escuro'}
              </button>
            </div>

            {/* Head-Only Character Portrait Gallery */}
            <section aria-label="Galeria de cabeças dos personagens" className="py-10">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
                {ATLAS_CHARACTERS.map((character) => (
                  <button
                    key={character.id}
                    type="button"
                    onClick={() => openCharacter(character.id)}
                    className="group text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#125949] rounded-xl cursor-pointer"
                  >
                    <div className="aspect-square w-full overflow-hidden rounded-xl border border-[#dfd9ce] dark:border-[#2d2926] bg-[#f7f5f0] dark:bg-[#1e1c1a] transition-colors group-hover:border-[#125949] dark:group-hover:border-[#7bc7b4]">
                      <HeadImage
                        src={character.headThumb}
                        alt={`Cabeça de ${character.name}`}
                        className="w-full h-full object-cover object-center block transition-transform duration-200 ease-out group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="pt-3 px-0.5">
                      <h2 className="text-base font-semibold tracking-tight text-[#1f2926] dark:text-[#f2efe9] group-hover:text-[#125949] dark:group-hover:text-[#7bc7b4] transition-colors">
                        {character.name}
                      </h2>
                      <p className="text-xs text-[#646e6a] dark:text-[#9c958b] mt-0.5">
                        {character.role}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Pipeline Facial Proofs (Head-only gallery strip) */}
            <section
              aria-label="Provas do pipeline facial"
              className="pt-8 border-t border-[#e3ddd3] dark:border-[#292623]"
            >
              <div className="flex items-baseline justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-2xl font-semibold tracking-tight">
                    Pipeline Facial
                  </h2>
                  <p className="text-xs text-[#646e6a] dark:text-[#9c958b] mt-0.5">
                    Estudos e provas do motor facial · clique para inspecionar em 3D ou abrir a prancha
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
                {ATLAS_FACIAL_PROOFS.map((proof) => (
                  <button
                    key={proof.id}
                    type="button"
                    onClick={() => openFacialProof(proof)}
                    className="group text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#125949] rounded-xl cursor-pointer"
                  >
                    <div className="aspect-square w-full overflow-hidden rounded-xl border border-[#dfd9ce] dark:border-[#2d2926] bg-[#f4f3f1] dark:bg-[#1e1c1a] transition-colors group-hover:border-[#125949] dark:group-hover:border-[#7bc7b4]">
                      <HeadImage
                        src={proof.headThumb}
                        alt={`Cabeça de ${proof.name}`}
                        className="w-full h-full object-cover object-center block transition-transform duration-200 ease-out group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="pt-3 px-0.5">
                      <h3 className="text-sm font-semibold text-[#1f2926] dark:text-[#f2efe9] group-hover:text-[#125949] dark:group-hover:text-[#7bc7b4] transition-colors">
                        {proof.name}
                      </h3>
                      <p className="text-xs text-[#646e6a] dark:text-[#9c958b] mt-0.5">
                        {proof.routeLabel}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </main>
      ) : (
        <div className="flex-1 min-h-0 flex relative">
          <main className="flex-1 min-w-0 min-h-0 relative bg-[#efece4] dark:bg-[#141312]">
            {/* Subtle Floating Controls */}
            <div className="absolute bottom-3 left-3 z-10 flex items-center gap-2">
              {activeScene.sheets.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSheetsOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    sheetsOpen
                      ? 'bg-[#125949] border-[#125949] text-white'
                      : 'bg-[#fbfaf6]/92 dark:bg-[#1d1b19]/92 border-[#d4cfc5] dark:border-[#34302c] text-[#1f2926] dark:text-[#f2efe9] hover:border-[#125949]'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Pranchas ({activeScene.sheets.length})
                </button>
              )}
              <button
                type="button"
                onClick={handleReloadScene}
                aria-label="Recarregar cena 3D"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#fbfaf6]/92 dark:bg-[#1d1b19]/92 border border-[#d4cfc5] dark:border-[#34302c] text-[#1f2926] dark:text-[#f2efe9] hover:border-[#125949] transition-colors cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Recarregar
              </button>
            </div>

            {frameLoading && !frameError && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#efece4]/85 dark:bg-[#141312]/85 pointer-events-none">
                <div className="text-center px-4">
                  <p className="font-display text-3xl italic text-[#125949] dark:text-[#7bc7b4]">
                    {activeScene.title}
                  </p>
                  <p className="text-xs text-[#5e6864] dark:text-[#a29b91] mt-1">
                    Carregando modelo completo em 3D...
                  </p>
                </div>
              </div>
            )}

            {frameError ? (
              <div className="h-full w-full flex items-center justify-center p-6">
                <div className="max-w-sm w-full bg-[#fbfaf6] dark:bg-[#1d1b19] border border-[#dfd9ce] dark:border-[#302c28] rounded-xl p-6 text-center">
                  <h2 className="font-display text-2xl font-semibold mb-2">
                    Falha ao carregar {activeScene.title}
                  </h2>
                  <p className="text-xs text-[#5e6864] dark:text-[#a29b91] mb-4">
                    Verifique se o módulo está disponível em {activeScene.url}.
                  </p>
                  <button
                    type="button"
                    onClick={handleReloadScene}
                    className="px-4 py-2 rounded-lg text-xs font-medium bg-[#125949] text-white hover:bg-[#0d4337] transition-colors cursor-pointer"
                  >
                    Tentar novamente
                  </button>
                </div>
              </div>
            ) : (
              <iframe
                key={`${activeScene.key}-${reloadToken}`}
                title={`${activeScene.title} · ${activeScene.subtitle}`}
                src={iframeSrc}
                onLoad={() => setFrameLoading(false)}
                onError={() => {
                  setFrameLoading(false);
                  setFrameError(true);
                }}
                className="w-full h-full border-0 block"
              />
            )}
          </main>

          {/* Optional Proof Drawer */}
          {sheetsOpen && activeScene.sheets.length > 0 && (
            <aside
              aria-label="Pranchas do Atlas"
              className="w-80 shrink-0 border-l border-[#dfd9ce] dark:border-[#2a2724] bg-[#fbfaf6] dark:bg-[#1a1816] flex flex-col min-h-0"
            >
              <div className="px-4 py-3 border-b border-[#e8e2d8] dark:border-[#2a2724] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold truncate">{activeScene.title}</h2>
                  <p className="text-xs text-[#646e6a] dark:text-[#9c958b] truncate">
                    {activeScene.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSheetsOpen(false)}
                  aria-label="Fechar pranchas"
                  className="p-1.5 rounded-md text-[#5e6864] dark:text-[#a29b91] hover:bg-[#ebe6de] dark:hover:bg-[#2a2724] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {activeScene.summary && (
                  <p className="text-xs leading-relaxed text-[#5e6864] dark:text-[#a29b91]">
                    {activeScene.summary}
                  </p>
                )}
                {activeScene.sheets.map((sheet) => (
                  <figure key={sheet.src} className="space-y-1.5">
                    <div className="overflow-hidden rounded-lg border border-[#dfd9ce] dark:border-[#302c28] bg-[#efece4] dark:bg-[#23201d]">
                      <HeadImage
                        src={sheet.src}
                        alt={sheet.label}
                        className="w-full h-auto block object-cover"
                      />
                    </div>
                    <figcaption className="text-xs text-[#646e6a] dark:text-[#9c958b]">
                      {sheet.label}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </aside>
          )}
        </div>
      )}

      {/* Lightbox Modal for Pipeline Facial Proof Sheets */}
      {activeProof && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Prova facial de ${activeProof.name}`}
          onClick={() => setActiveProof(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 md:p-8"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="max-w-3xl w-full max-h-[90dvh] flex flex-col rounded-xl overflow-hidden bg-[#fbfaf6] dark:bg-[#1a1816] border border-[#dfd9ce] dark:border-[#302c28]"
          >
            <div className="px-5 py-3.5 border-b border-[#e3ddd3] dark:border-[#2a2724] flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold leading-tight">
                  {activeProof.name}
                </h2>
                <p className="text-xs text-[#646e6a] dark:text-[#9c958b]">
                  {activeProof.routeLabel} · {activeProof.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveProof(null)}
                aria-label="Fechar prova facial"
                className="p-2 rounded-lg text-[#5e6864] dark:text-[#a29b91] hover:bg-[#ebe6de] dark:hover:bg-[#2a2724] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 bg-[#f2efe8] dark:bg-[#141312]">
              <HeadImage
                src={activeProof.proofImage}
                alt={`Prancha completa de ${activeProof.name}`}
                className="w-full h-auto rounded-lg block mx-auto"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
