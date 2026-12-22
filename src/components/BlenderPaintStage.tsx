import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Columns2,
  Download,
  Eye,
  EyeOff,
  Layers,
  Paintbrush,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { StudioTab } from './ExperimentsStage';

type RawStroke = [colorIndex: number, widthPx: number, flatPts: number[]];

interface PaintLayerData {
  name: string;
  strokes: RawStroke[];
}

interface PaintPayload {
  title: string;
  sourceRef: string;
  blendFile: string;
  width: number;
  height: number;
  meshCount: number;
  totalStrokes: number;
  totalPoints: number;
  palette: string[];
  layers: PaintLayerData[];
}

type BgTheme = 'paper' | 'white' | 'dark';

const LAYER_LABELS: Record<string, string> = {
  '01_Base_Fill': '01 · Base',
  '02_Cel_Shade': '02 · Sombras',
  '03_Highlights': '03 · Brilho e Olhos',
  '04_Lineart_Nanquim': '04 · Nanquim',
};

const BG_STYLES: Record<BgTheme, string> = {
  paper: '#f4f2ec',
  white: '#ffffff',
  dark: '#22222c',
};

const JSON_URL = '/assets/experiments/masculino-pintura-strokes.json';

interface BlenderPaintStageProps {
  studioTab: StudioTab;
  onStudioTabChange?: (tab: StudioTab) => void;
}

export const BlenderPaintStage: React.FC<BlenderPaintStageProps> = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef<HTMLDivElement | null>(null);

  const [data, setData] = useState<PaintPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [visibleLayers, setVisibleLayers] = useState<Record<string, boolean>>({});
  const [refOpacity, setRefOpacity] = useState<number>(0);
  const [compareSideBySide, setCompareSideBySide] = useState<boolean>(false);
  const [bgTheme, setBgTheme] = useState<BgTheme>('paper');
  const [zoom, setZoom] = useState<number>(1.0);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; px: number; py: number }>({
    active: false,
    sx: 0,
    sy: 0,
    px: 0,
    py: 0,
  });

  // Live stroke-by-stroke painting replay (0..1)
  const [progress, setProgress] = useState<number>(1);
  const [playing, setPlaying] = useState<boolean>(false);

  useEffect(() => {
    let alive = true;
    fetch(JSON_URL)
      .then((res) => {
        if (!res.ok) throw new Error('Falha ao carregar os traços do Blender.');
        return res.json() as Promise<PaintPayload>;
      })
      .then((payload) => {
        if (!alive) return;
        const initVis: Record<string, boolean> = {};
        for (const ly of payload.layers) {
          initVis[ly.name] = true;
        }
        setVisibleLayers(initVis);
        setData(payload);
      })
      .catch(() => {
        if (!alive) return;
        setErrorMsg('Não foi possível carregar os traços de pintura do Blender.');
      });
    return () => {
      alive = false;
    };
  }, []);

  // Playback animation loop (replays every Grease Pencil stroke in layer order!)
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setProgress((prev) => {
        const next = prev + dt * 0.19; // ~5.2s full painting timelapse
        if (next >= 1) {
          setPlaying(false);
          return 1;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const totalVisibleStrokes = useMemo(() => {
    if (!data) return 0;
    let n = 0;
    for (const ly of data.layers) {
      if (visibleLayers[ly.name] !== false) {
        n += ly.strokes.length;
      }
    }
    return n;
  }, [data, visibleLayers]);

  const drawnStrokeCount = Math.round(totalVisibleStrokes * progress);

  // Render exact Grease Pencil vector strokes onto HiDPI canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(data.width * dpr);
    const targetH = Math.round(data.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, data.width, data.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const maxDraw = Math.round(totalVisibleStrokes * progress);
    let drawn = 0;

    for (const ly of data.layers) {
      if (visibleLayers[ly.name] === false) continue;
      const strokes = ly.strokes;
      for (let s = 0; s < strokes.length; s++) {
        if (drawn >= maxDraw) return;
        drawn++;

        const [ci, wp, fpts] = strokes[s];
        const col = data.palette[ci];
        const nPts = Math.floor(fpts.length / 3);
        if (nPts < 2) continue;

        ctx.strokeStyle = col;
        // Ink layer uses tapered variable-pressure brush segments; flat layers batch neatly per stroke
        if (ly.name === '04_Lineart_Nanquim' && nPts >= 2) {
          for (let i = 0; i < nPts - 1; i++) {
            const x0 = fpts[i * 3];
            const y0 = fpts[i * 3 + 1];
            const p0 = fpts[i * 3 + 2];
            const x1 = fpts[(i + 1) * 3];
            const y1 = fpts[(i + 1) * 3 + 1];
            const p1 = fpts[(i + 1) * 3 + 2];
            ctx.lineWidth = Math.max(0.7, wp * 0.5 * (p0 + p1));
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
          }
        } else {
          ctx.lineWidth = Math.max(0.8, wp);
          ctx.beginPath();
          ctx.moveTo(fpts[0], fpts[1]);
          for (let i = 1; i < nPts; i++) {
            ctx.lineTo(fpts[i * 3], fpts[i * 3 + 1]);
          }
          ctx.stroke();
        }
      }
    }
  }, [data, visibleLayers, progress, totalVisibleStrokes]);

  const toggleLayer = (name: string) => {
    setVisibleLayers((prev) => ({ ...prev, [name]: prev[name] === false }));
  };

  const handlePlayReplay = () => {
    if (progress >= 0.999) {
      setProgress(0);
    }
    setPlaying((v) => !v);
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    setZoom((z) => Math.max(0.6, Math.min(5.0, z * factor)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      active: true,
      sx: e.clientX,
      sy: e.clientY,
      px: pan.x,
      py: pan.y,
    };
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.px + (e.clientX - dragRef.current.sx),
      y: dragRef.current.py + (e.clientY - dragRef.current.sy),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div className="relative flex-1 min-h-0 flex w-full overflow-hidden bg-[#22222c]">
      {/* Painting Canvas Viewport */}
      <div
        ref={viewRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative flex-1 min-w-0 h-full overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing"
        style={{ backgroundColor: BG_STYLES[bgTheme] }}
      >
        {!data && !errorMsg && (
          <div className="text-[13px] font-medium text-[#6c6962]">
            Carregando traços Grease Pencil do Blender...
          </div>
        )}
        {errorMsg && (
          <div className="text-[13px] text-[#c0392b] px-6 text-center">{errorMsg}</div>
        )}

        {data && (
          <div
            className="flex items-center justify-center gap-6 select-none pointer-events-none"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
          >
            {/* Optional side-by-side reference card */}
            {compareSideBySide && (
              <div className="relative h-[82vh] max-h-[82vh] aspect-[496/1186] flex flex-col items-center">
                <img
                  src={data.sourceRef}
                  alt="Referência frontal original do Masculino"
                  draggable={false}
                  className="h-full w-auto object-contain rounded-lg shadow-[0_8px_28px_rgba(0,0,0,0.14)] bg-white"
                />
                <span className="mt-2 text-[11px] font-semibold tracking-[0.04em] uppercase px-2 py-0.5 rounded bg-black/65 text-white">
                  Referência 2D
                </span>
              </div>
            )}

            {/* Main Grease Pencil Painting Stack (Reference EMPTY underneath + Live Brush Strokes on top) */}
            <div className="relative h-[82vh] max-h-[82vh] flex flex-col items-center">
              <div
                className="relative h-full w-auto rounded-lg shadow-[0_8px_30px_rgba(0,0,0,0.16)] overflow-hidden"
                style={{
                  aspectRatio: `${data.width} / ${data.height}`,
                  backgroundColor: bgTheme === 'dark' ? '#1c1c24' : '#ffffff',
                }}
              >
                {/* Reference Image inside Blender EMPTY layer (onion-skin control) */}
                {refOpacity > 0 && (
                  <img
                    src={data.sourceRef}
                    alt="Referência por baixo da pintura"
                    draggable={false}
                    className="absolute inset-0 w-full h-full object-contain"
                    style={{ opacity: refOpacity }}
                  />
                )}

                {/* Pure Blender Grease Pencil Brush Strokes */}
                <canvas
                  ref={canvasRef}
                  className="relative z-10 w-full h-full block"
                />
              </div>
              {compareSideBySide && (
                <span className="mt-2 text-[11px] font-semibold tracking-[0.04em] uppercase px-2 py-0.5 rounded bg-[#f45831] text-white">
                  Pintura no Blender
                </span>
              )}
            </div>
          </div>
        )}

        {/* Top-left Playback & View Bar */}
        {data && (
          <div className="absolute left-4 top-4 flex items-center gap-1.5 bg-white/95 backdrop-blur-sm px-2.5 py-1.5 rounded-xl border border-[#e6e4de] shadow-[0_6px_20px_rgba(0,0,0,0.12)] text-[11px] text-[#242420]">
            <button
              type="button"
              onClick={handlePlayReplay}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold hover:bg-[#f4f3ee] cursor-pointer"
            >
              {playing ? (
                <Pause className="w-3.5 h-3.5 text-[#f45831]" />
              ) : (
                <Play className="w-3.5 h-3.5 text-[#f45831]" />
              )}
              <span>{playing ? 'Pausar' : progress >= 0.999 ? 'Rever Pintura' : 'Continuar'}</span>
            </button>
            <span className="w-px h-4 bg-[#e6e4de]" />
            <button
              type="button"
              onClick={() => setCompareSideBySide((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-medium cursor-pointer ${
                compareSideBySide ? 'bg-[#fff6f0] text-[#bf401e]' : 'hover:bg-[#f4f3ee]'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>Comparar</span>
            </button>
            <span className="w-px h-4 bg-[#e6e4de]" />
            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[#f4f3ee] cursor-pointer"
              title="Resetar zoom e posição"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{Math.round(zoom * 100)}%</span>
            </button>
          </div>
        )}
      </div>

      {/* Clean Right Inspector Panel */}
      <aside className="shrink-0 w-[290px] bg-white border-l border-[#e6e4de] h-full overflow-y-auto p-4 flex flex-col gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#f45831] mb-1">
            <Paintbrush className="w-3.5 h-3.5" />
            <span>Grease Pencil · Frontal</span>
          </div>
          <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#242420]">
            Masculino · Pintado no Blender
          </h2>
          <p className="text-[12px] text-[#6d6a63] mt-1 leading-snug">
            Imagem de referência colocada no Blender e pintada por cima só com traços de pincel (zero modelagem 3D).
          </p>
        </div>

        {/* Grease Pencil Layers */}
        {data && (
          <section className="pt-3 border-t border-[#e6e4de]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6d6a63] mb-2">
              <Layers className="w-3.5 h-3.5 text-[#f45831]" />
              <span>Camadas do Pincel</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {data.layers.map((ly) => {
                const on = visibleLayers[ly.name] !== false;
                return (
                  <button
                    key={ly.name}
                    type="button"
                    onClick={() => toggleLayer(ly.name)}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-[10px] border text-[12px] cursor-pointer transition-colors ${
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
                      <span>{LAYER_LABELS[ly.name] ?? ly.name}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#78756e]">
                      {ly.strokes.length.toLocaleString('pt-BR')}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Playback Scrubber */}
        {data && (
          <section className="pt-3 border-t border-[#e6e4de]">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6d6a63] mb-1.5">
              <span>Progresso dos Traços</span>
              <span className="font-mono text-[#242420]">{Math.round(progress * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.005}
              value={progress}
              onChange={(e) => {
                setPlaying(false);
                setProgress(parseFloat(e.target.value));
              }}
              className="w-full accent-[#f45831] cursor-pointer"
            />
            <div className="text-[11px] text-[#78756e] mt-1 font-mono">
              {drawnStrokeCount.toLocaleString('pt-BR')} / {totalVisibleStrokes.toLocaleString('pt-BR')} pinceladas
            </div>
          </section>
        )}

        {/* Reference Onion-Skin Opacity */}
        <section className="pt-3 border-t border-[#e6e4de]">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6d6a63] mb-1.5">
            <span>Referência por baixo</span>
            <span className="font-mono text-[#242420]">{Math.round(refOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={refOpacity}
            onChange={(e) => setRefOpacity(parseFloat(e.target.value))}
            className="w-full accent-[#f45831] cursor-pointer"
          />
          <div className="mt-2.5 flex items-center gap-1.5">
            {(
              [
                ['paper', 'Papel'],
                ['white', 'Branco'],
                ['dark', 'Escuro'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setBgTheme(id)}
                className={`flex-1 py-1.5 rounded-[8px] border text-[11px] font-medium cursor-pointer ${
                  bgTheme === id
                    ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e] font-semibold'
                    : 'border-[#e6e4de] bg-white text-[#242420] hover:bg-[#f4f3ee]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* Honest Summary */}
        {data && (
          <section className="pt-3 border-t border-[#e6e4de] text-[12px] text-[#5c5952] space-y-1">
            <div className="flex justify-between">
              <span>Malhas 3D na cena</span>
              <span className="font-mono font-semibold text-[#242420]">{data.meshCount}</span>
            </div>
            <div className="flex justify-between">
              <span>Total de pinceladas</span>
              <span className="font-mono font-semibold text-[#242420]">
                {data.totalStrokes.toLocaleString('pt-BR')}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Cores da paleta</span>
              <span className="font-mono font-semibold text-[#242420]">{data.palette.length}</span>
            </div>
          </section>
        )}

        {/* Real .blend download */}
        {data && (
          <div className="mt-auto pt-2 flex flex-col gap-2">
            <a
              href={data.blendFile}
              download="masculino-pintura.blend"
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
