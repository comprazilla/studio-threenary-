import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clapperboard,
  Hand,
  Loader2,
  Play,
  Sparkles,
  Trash2,
  User,
  Wand2,
  Youtube,
} from 'lucide-react';
import type { UniversalClip } from '../engine/universalSkeleton';
import {
  extractYouTubeIdClient,
  extractYouTubeStartSeconds,
  formatTimeMMSS,
  loadSavedYouTubeClips,
  removeYouTubeClipRecord,
  saveYouTubeClipRecord,
  type CompiledYouTubeClip,
  type SavedYouTubeClipRecord,
} from '../engine/youtubeMotionCompiler';
import {
  loadStudioTakeClip,
  resolveStudioMotionAutomatically,
  type StudioMotionTake,
} from '../engine/studioMotionResolver';

interface YTPlayerInstance {
  destroy: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  playVideo: () => void;
  pauseVideo: () => void;
}

interface YTGlobal {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (ev: { target: YTPlayerInstance }) => void;
      };
    }
  ) => YTPlayerInstance;
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTGlobal> | null = null;
function loadYouTubeIframeApi(): Promise<YTGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Indisponível fora do navegador.'));
  }
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobal>((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error('Falha ao inicializar player do YouTube.'));
    };
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Não foi possível carregar o player do YouTube.'));
      };
      document.head.appendChild(script);
    }
  });
  return ytApiPromise;
}

export interface YouTubeMotionPanelProps {
  activeClipId: string | null;
  onApplyClip: (clip: UniversalClip, record: SavedYouTubeClipRecord) => void;
}

interface QuickPreset {
  id: string;
  label: string;
  input: string;
  titleHint: string;
  mode: 'auto' | 'body' | 'hands';
}

const QUICK_PRESETS: QuickPreset[] = [
  {
    id: 'hand-test-2',
    label: 'Hand Test II · Dedos',
    input: 'https://youtu.be/J4ACew5GlNA?t=19',
    titleHint: 'Hand Test II (4K, 60fps)',
    mode: 'hands',
  },
  {
    id: 'boxer-mocap',
    label: 'Boxer raw mocap',
    input: 'https://www.youtube.com/watch?v=7B16hBcdV6A',
    titleHint: 'Boxer raw mocap',
    mode: 'body',
  },
  {
    id: 'ballet-dance',
    label: 'Dança / Pirueta',
    input: 'dança ballet pirueta expressiva',
    titleHint: 'Dança Expressiva',
    mode: 'body',
  },
  {
    id: 'kick-combat',
    label: 'Soco e Chute',
    input: 'soco e chute luta marcial',
    titleHint: 'Soco e Chute',
    mode: 'body',
  },
];

const DEFAULT_INPUT = 'https://youtu.be/J4ACew5GlNA?t=19';
const DEFAULT_VIDEO_ID = 'J4ACew5GlNA';

export const YouTubeMotionPanel: React.FC<YouTubeMotionPanelProps> = ({
  activeClipId,
  onApplyClip,
}) => {
  const [queryInput, setQueryInput] = useState(DEFAULT_INPUT);
  const [videoId, setVideoId] = useState<string | null>(DEFAULT_VIDEO_ID);
  const [videoTitle, setVideoTitle] = useState('Hand Test II (4K, 60fps)');
  const [startSec, setStartSec] = useState(19);
  const [modePref, setModePref] = useState<'auto' | 'body' | 'hands'>('auto');
  const [inPlace, setInPlace] = useState(true);

  const [loading, setLoading] = useState(false);
  const [loadingTakeId, setLoadingTakeId] = useState<string | null>(null);
  const [takes, setTakes] = useState<StudioMotionTake[]>([]);
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);
  const [lastSummary, setLastSummary] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedClips, setSavedClips] = useState<CompiledYouTubeClip[]>(() => loadSavedYouTubeClips());

  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const pendingStartRef = useRef<number>(19);

  const lookupYouTubeTitle = useCallback(async (id: string): Promise<string> => {
    try {
      const res = await fetch(
        `/api/youtube/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`
      );
      if (!res.ok) return '';
      const data = (await res.json()) as { title?: string };
      return typeof data?.title === 'string' ? data.title : '';
    } catch {
      return '';
    }
  }, []);

  // Fetch video title automatically when videoId changes
  useEffect(() => {
    if (!videoId) return;
    let alive = true;
    lookupYouTubeTitle(videoId).then((t) => {
      if (alive && t) setVideoTitle(t);
    });
    return () => {
      alive = false;
    };
  }, [videoId, lookupYouTubeTitle]);

  // Mount clean embedded YouTube reference player when a YouTube link is pasted
  useEffect(() => {
    if (!videoId) {
      playerRef.current?.destroy();
      playerRef.current = null;
      return;
    }

    let cancelled = false;
    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !playerHostRef.current) return;
        playerRef.current?.destroy();
        playerHostRef.current.innerHTML = '';
        const mountNode = document.createElement('div');
        mountNode.className = 'w-full h-full';
        playerHostRef.current.appendChild(mountNode);

        const initStart = Math.max(0, Math.floor(pendingStartRef.current || 0));
        playerRef.current = new YT.Player(mountNode, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            enablejsapi: 1,
            start: initStart,
            origin: window.location.origin,
          },
          events: {
            onReady: (ev) => {
              if (cancelled) return;
              if (initStart > 0) {
                ev.target.seekTo(initStart, true);
                ev.target.pauseVideo?.();
              }
            },
          },
        });
      })
      .catch(() => {
        // player embed is optional visual reference
      });

    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [videoId]);

  const handleInputChange = (nextVal: string) => {
    setQueryInput(nextVal);
    setErrorMsg(null);
    const id = extractYouTubeIdClient(nextVal);
    const urlStart = extractYouTubeStartSeconds(nextVal) ?? 0;
    if (id) {
      pendingStartRef.current = urlStart;
      setStartSec(urlStart);
      if (id !== videoId) {
        setVideoId(id);
        setVideoTitle('');
      } else if (urlStart > 0) {
        playerRef.current?.seekTo(urlStart, true);
      }
    } else {
      setVideoId(null);
      setVideoTitle('');
      setStartSec(0);
    }
  };

  const runResolveAndApply = useCallback(
    async (opts: {
      rawInput: string;
      explicitTitle?: string;
      explicitMode?: 'auto' | 'body' | 'hands';
    }) => {
      const trimmed = opts.rawInput.trim();
      if (!trimmed) {
        setErrorMsg('Cole um link do YouTube ou escreva o movimento que deseja.');
        return;
      }

      setLoading(true);
      setErrorMsg(null);
      try {
        const ytId = extractYouTubeIdClient(trimmed);
        const ytStart = extractYouTubeStartSeconds(trimmed) ?? 0;
        let resolvedTitle = opts.explicitTitle ?? (ytId === videoId ? videoTitle : '');
        if (ytId && !resolvedTitle) {
          resolvedTitle = await lookupYouTubeTitle(ytId);
          if (resolvedTitle) setVideoTitle(resolvedTitle);
        }

        const resolved = await resolveStudioMotionAutomatically({
          queryText: ytId ? '' : trimmed,
          videoId: ytId ?? `prompt_${Date.now().toString(36)}`,
          youtubeUrl: ytId ? `https://www.youtube.com/watch?v=${ytId}` : '',
          videoTitle: resolvedTitle || (ytId ? `YouTube (${ytId})` : trimmed.slice(0, 34)),
          startSec: ytStart,
          endSec: ytStart + 8,
          inPlace,
          forceMode: opts.explicitMode ?? modePref,
        });

        setTakes(resolved.takes);
        setActiveTakeId(resolved.activeTakeId);
        saveYouTubeClipRecord(resolved.compiled.record);
        setSavedClips(loadSavedYouTubeClips());
        setLastSummary(resolved.compiled.record.summary);
        onApplyClip(resolved.compiled.clip, resolved.compiled.record);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Não foi possível preparar o movimento agora. Tente novamente.'
        );
      } finally {
        setLoading(false);
      }
    },
    [videoId, videoTitle, inPlace, modePref, lookupYouTubeTitle, onApplyClip]
  );

  const handleSelectTake = async (take: StudioMotionTake) => {
    setLoadingTakeId(take.id);
    setErrorMsg(null);
    try {
      const compiled = await loadStudioTakeClip(take, {
        videoId: videoId ?? take.id,
        youtubeUrl: videoId ? `https://www.youtube.com/watch?v=${videoId}` : '',
        videoTitle: videoTitle || take.label,
        startSec,
        endSec: startSec + 8,
        inPlace,
      });
      setActiveTakeId(take.id);
      saveYouTubeClipRecord(compiled.record);
      setSavedClips(loadSavedYouTubeClips());
      setLastSummary(compiled.record.summary);
      onApplyClip(compiled.clip, compiled.record);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao carregar este take.');
    } finally {
      setLoadingTakeId(null);
    }
  };

  const handleQuickPreset = (preset: QuickPreset) => {
    setQueryInput(preset.input);
    setModePref(preset.mode);
    const id = extractYouTubeIdClient(preset.input);
    const urlStart = extractYouTubeStartSeconds(preset.input) ?? 0;
    pendingStartRef.current = urlStart;
    setStartSec(urlStart);
    setVideoId(id);
    setVideoTitle(preset.titleHint);
    void runResolveAndApply({
      rawInput: preset.input,
      explicitTitle: preset.titleHint,
      explicitMode: preset.mode,
    });
  };

  const handlePlaySaved = (item: CompiledYouTubeClip) => {
    setErrorMsg(null);
    setLastSummary(item.record.summary);
    const ytId = extractYouTubeIdClient(item.record.videoId);
    if (ytId && ytId !== videoId) {
      setQueryInput(item.record.youtubeUrl);
      pendingStartRef.current = item.record.startSec;
      setStartSec(item.record.startSec);
      setVideoId(ytId);
      setVideoTitle(item.record.videoTitle);
    }
    onApplyClip(item.clip, item.record);
  };

  const handleDeleteSaved = (id: string) => {
    removeYouTubeClipRecord(id);
    setSavedClips(loadSavedYouTubeClips());
  };

  return (
    <div className="py-5 border-b border-[#e6e4de] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 min-w-0">
          <Wand2 className="w-4 h-4 text-[#f45831] shrink-0" />
          <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[#242420] truncate">
            Movimento automático
          </h3>
        </div>
        <span className="font-mono text-[10.5px] text-[#726e67] shrink-0">Estúdio 3D</span>
      </div>

      <p className="text-[11.5px] leading-snug text-[#726e67]">
        Cole um link do YouTube ou digite o movimento — o estúdio aplica mocap 3D limpo ou animação de 5 dedos direto na personagem, sem você precisar gravar nada.
      </p>

      {/* Instant 1-click studio presets (including both user videos!) */}
      <div className="grid grid-cols-2 gap-1.5">
        {QUICK_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            disabled={loading}
            onClick={() => handleQuickPreset(preset)}
            className="py-1.5 px-2 rounded-[8px] border border-[#e6e4de] bg-[#faf9f6] hover:bg-[#fff6f0] hover:border-[#f45831] text-[11px] font-medium text-[#242420] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 truncate"
          >
            {preset.mode === 'hands' ? (
              <Hand className="w-3.5 h-3.5 text-[#f45831] shrink-0" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-[#f45831] shrink-0" />
            )}
            <span className="truncate">{preset.label}</span>
          </button>
        ))}
      </div>

      {/* Unified YouTube URL or Movement Description Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runResolveAndApply({ rawInput: queryInput });
        }}
        className="space-y-2"
      >
        <input
          type="text"
          value={queryInput}
          onChange={(e) => handleInputChange(e.target.value)}
          disabled={loading}
          placeholder="Cole link do YouTube ou ex: boxe, dança, mexer dedos…"
          aria-label="Link do YouTube ou movimento"
          className="w-full px-3 py-2 rounded-[10px] border border-[#d9d5cb] bg-white text-[12px] text-[#242420] placeholder:text-[#8c887f] focus:outline-none focus:border-[#f45831] disabled:opacity-60"
        />

        {/* Focus selector: Auto / Corpo / Mãos */}
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'auto', label: 'Automático', icon: Wand2 },
              { id: 'body', label: 'Corpo', icon: User },
              { id: 'hands', label: 'Mãos / Dedos', icon: Hand },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const active = modePref === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={loading}
                onClick={() => setModePref(opt.id)}
                className={`py-1.5 px-1.5 rounded-[8px] border text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                  active
                    ? 'border-[#242420] bg-[#242420] text-white font-semibold'
                    : 'border-[#d9d5cb] bg-white text-[#242420] hover:bg-[#f4f3ee]'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>

        {/* Clean Primary 1-Click Action */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 px-3 rounded-[10px] bg-[#f45831] hover:bg-[#db4822] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-65"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Preparando movimento limpo…</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Aplicar movimento na personagem</span>
            </>
          )}
        </button>
      </form>

      {/* Optional Reference YouTube Preview (no recording required) */}
      {videoId && (
        <div className="space-y-2 rounded-[12px] border border-[#e6e4de] bg-[#faf9f6] p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 min-w-0 text-[11.5px] font-semibold text-[#242420]">
              <Youtube className="w-3.5 h-3.5 text-[#f45831] shrink-0" />
              <span className="truncate" title={videoTitle || videoId}>
                {videoTitle || `YouTube (${videoId})`}
              </span>
            </span>
            {startSec > 0 && (
              <span className="font-mono text-[10px] text-[#726e67] shrink-0">
                @{formatTimeMMSS(startSec)}
              </span>
            )}
          </div>
          <div className="relative w-full aspect-video rounded-[8px] overflow-hidden bg-[#18181f]">
            <div ref={playerHostRef} className="w-full h-full" />
          </div>
          <div className="flex items-center justify-between text-[10.5px] text-[#726e67]">
            <span>Referência visual · sem gravar tela</span>
            <button
              type="button"
              onClick={() => setInPlace((v) => !v)}
              className="font-mono underline underline-offset-2 hover:text-[#242420] cursor-pointer"
            >
              {inPlace ? 'No lugar: ON' : 'No lugar: OFF'}
            </button>
          </div>
        </div>
      )}

      {/* Matching Clean Studio Takes (1-click switching) */}
      {takes.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#726e67]">
              Takes limpos encontrados
            </span>
            <span className="font-mono text-[10.5px] text-[#726e67]">{takes.length}</span>
          </div>
          <div className="space-y-1">
            {takes.map((take) => {
              const isSelected = activeTakeId === take.id;
              const isBusyTake = loadingTakeId === take.id;
              return (
                <button
                  key={take.id}
                  type="button"
                  disabled={loading || loadingTakeId !== null}
                  onClick={() => void handleSelectTake(take)}
                  className={`w-full flex items-center gap-2 rounded-[9px] border px-2.5 py-1.5 text-left transition-colors cursor-pointer disabled:opacity-60 ${
                    isSelected
                      ? 'border-[#f45831] bg-[#fff6f0]'
                      : 'border-[#e6e4de] bg-white hover:bg-[#faf9f6]'
                  }`}
                >
                  {isBusyTake ? (
                    <Loader2 className="w-3.5 h-3.5 text-[#f45831] animate-spin shrink-0" />
                  ) : take.kind === 'hand' ? (
                    <Hand
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-[#f45831]' : 'text-[#726e67]'
                      }`}
                    />
                  ) : (
                    <Play
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-[#f45831]' : 'text-[#726e67]'
                      }`}
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] font-semibold text-[#242420] truncate">
                      {take.label}
                    </span>
                    <span className="block text-[10.5px] text-[#726e67] truncate">
                      {take.subtitle}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {lastSummary && !errorMsg && (
        <div className="rounded-[10px] border border-[#e6e4de] bg-[#faf9f6] px-2.5 py-2 text-[11.5px] text-[#464641] leading-snug">
          {lastSummary}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-[10px] border border-[#f2c6bb] bg-[#fff5f2] px-2.5 py-2 text-[11.5px] text-[#bf401e] leading-snug">
          {errorMsg}
        </div>
      )}

      {/* Saved Studio Clips */}
      {savedClips.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#726e67]">
              <Clapperboard className="w-3 h-3" />
              Movimentos salvos
            </span>
            <span className="font-mono text-[10.5px] text-[#726e67]">{savedClips.length}</span>
          </div>
          <div className="space-y-1.5">
            {savedClips.map((item) => {
              const isActive = activeClipId === item.clip.id;
              return (
                <div
                  key={item.record.id}
                  className={`flex items-center gap-1.5 rounded-[9px] border px-2 py-1.5 transition-colors ${
                    isActive
                      ? 'border-[#f45831] bg-[#fff6f0]'
                      : 'border-[#e6e4de] bg-white hover:bg-[#faf9f6]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handlePlaySaved(item)}
                    className="flex-1 min-w-0 text-left inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Play
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? 'text-[#f45831]' : 'text-[#726e67]'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12px] font-semibold text-[#242420] truncate">
                        {item.clip.name}
                      </span>
                      <span className="block font-mono text-[10px] text-[#726e67] truncate">
                        {item.record.videoTitle}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSaved(item.record.id)}
                    aria-label={`Remover ${item.clip.name}`}
                    className="p-1 rounded-md text-[#8c887f] hover:text-[#bf401e] hover:bg-[#fff0ec] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
