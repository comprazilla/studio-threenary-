import React, { useMemo, useState } from 'react';
import { Eye, Palette, Scissors, Sparkles } from 'lucide-react';
import {
  DEFAULT_HUMANOIT_ANIME_LOOK,
  DEFAULT_HUMANOIT_GARMENT,
  DEFAULT_HUMANOIT_HAIR_GROOM,
  DEFAULT_SPECTRAL_SKIN_PARAMS,
  HUMANOIT_HAIR_PRESETS,
  HUMANOIT_LOOK_PRESETS,
  type HumanoitAnimeLook,
  type HumanoitGarmentState,
  type HumanoitGarmentTemplateId,
  type HumanoitHairGroomState,
  type SpectralSkinParams,
  buildHumanoitSewingPattern2D,
} from '../engine/humanoit';

export interface HumanoitStudioPanelProps {
  hasHair3D: boolean;
  isMecha: boolean;
  cursorGazeOn: boolean;
  onToggleCursorGaze: () => void;
  look: HumanoitAnimeLook;
  skin: SpectralSkinParams;
  onChangeLookAndSkin: (nextLook: HumanoitAnimeLook, nextSkin: SpectralSkinParams) => void;
  hairGroom: HumanoitHairGroomState;
  onChangeHairGroom: (next: HumanoitHairGroomState) => void;
  garment: HumanoitGarmentState;
  onChangeGarment: (next: HumanoitGarmentState) => void;
}

type HumanoitSubTab = 'look' | 'skin' | 'hair' | 'pattern';

const GARMENT_OPTIONS: ReadonlyArray<{ id: HumanoitGarmentTemplateId; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: 'knife-pleat-skirt', label: 'Saia Pregas' },
  { id: 'aline-skirt', label: 'Saia Evasê' },
  { id: 'draped-shawl', label: 'Xale Capa' },
];

const SWATCH_COLORS = ['#2f3548', '#1e1f26', '#8d2b3c', '#29574a', '#c9b79c', '#3c5f94'] as const;
const HAIR_SWATCHES = ['#603217', '#231c20', '#d8ba8a', '#b54a2e', '#3e5488', '#8f3968'] as const;

export const HumanoitStudioPanel: React.FC<HumanoitStudioPanelProps> = ({
  hasHair3D,
  isMecha,
  cursorGazeOn,
  onToggleCursorGaze,
  look,
  skin,
  onChangeLookAndSkin,
  hairGroom,
  onChangeHairGroom,
  garment,
  onChangeGarment,
}) => {
  const [subTab, setSubTab] = useState<HumanoitSubTab>('look');
  const patternPanels = useMemo(
    () => (garment.template === 'off' ? [] : buildHumanoitSewingPattern2D(garment)),
    [garment]
  );

  const btnChoice = (active: boolean) =>
    `px-2 py-1.5 rounded-[9px] text-[12px] font-medium border transition-colors cursor-pointer whitespace-nowrap text-center ${
      active
        ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e] font-semibold'
        : 'border-[#e6e4de] bg-white text-[#242420] hover:bg-[#f7f6f2]'
    }`;

  const renderRange = (
    label: string,
    value: number,
    min: number,
    max: number,
    suffix: string,
    onChange: (val: number) => void
  ) => (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-[12px] text-[#242420]">
        <span>{label}</span>
        <output className="font-mono text-[11px] text-[#726e67] tabular-nums">
          {Math.round(value)}
          {suffix}
        </output>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={Math.round(value)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#f45831] cursor-pointer"
      />
    </label>
  );

  const resetAllHumanoit = () => {
    onChangeLookAndSkin({ ...DEFAULT_HUMANOIT_ANIME_LOOK }, { ...DEFAULT_SPECTRAL_SKIN_PARAMS });
    onChangeHairGroom({ ...DEFAULT_HUMANOIT_HAIR_GROOM });
    onChangeGarment({ ...DEFAULT_HUMANOIT_GARMENT });
  };

  return (
    <div className="py-5 border-b border-[#e6e4de] space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[#242420]">
            Humanoit Core
          </h3>
          <p className="text-[11px] text-[#726e67]">
            Olhar · Shader Anime · Pele · Mechas · Molde 2D
          </p>
        </div>
        <button
          type="button"
          onClick={resetAllHumanoit}
          className="text-[11px] font-medium text-[#726e67] hover:text-[#242420] cursor-pointer whitespace-nowrap"
        >
          Resetar
        </button>
      </div>

      {/* Live Cursor Gaze Toggle (Humanoit Hero Feature) */}
      {!isMecha && (
        <button
          type="button"
          onClick={onToggleCursorGaze}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-[10px] border text-[12px] font-medium transition-colors cursor-pointer ${
            cursorGazeOn
              ? 'border-[#f45831] bg-[#fff6f0] text-[#bf401e] font-semibold'
              : 'border-[#e6e4de] bg-[#faf9f6] text-[#242420] hover:bg-[#f2f0ea]'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span>Olhar segue o cursor</span>
          </span>
          <span className="font-mono text-[11px]">{cursorGazeOn ? 'ON' : 'OFF'}</span>
        </button>
      )}

      {/* Segmented Sub-Tab Bar */}
      <div className="grid grid-cols-4 gap-1 p-1 bg-[#f4f4f1] rounded-[11px]">
        {(
          [
            { id: 'look', label: 'Anime', Icon: Sparkles },
            { id: 'skin', label: 'Pele', Icon: Palette },
            { id: 'hair', label: 'Mechas', Icon: Scissors },
            { id: 'pattern', label: 'Molde', Icon: Scissors },
          ] as const
        ).map(({ id, label }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`py-1.5 px-1 rounded-[8px] text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-white text-[#242420] shadow-[0_1px_4px_rgba(20,16,8,0.10)]'
                  : 'text-[#6e6b64] hover:text-[#242420]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: ANIME CEL SHADING & LIGHT DIRECTION */}
      {subTab === 'look' && (
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-2 gap-1.5">
            {HUMANOIT_LOOK_PRESETS.map((preset) => {
              const active =
                Math.abs(look.strength - preset.look.strength) < 2 &&
                Math.abs(look.bands - preset.look.bands) < 3 &&
                Math.abs(look.warmth - preset.look.warmth) < 3;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeLookAndSkin({ ...preset.look }, { ...preset.skin })}
                  className={btnChoice(active)}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          {renderRange('Intensidade Cel', look.strength, 0, 100, '%', (v) =>
            onChangeLookAndSkin({ ...look, strength: v }, skin)
          )}
          {renderRange('Azimute da luz', look.azimuth, -180, 180, '°', (v) =>
            onChangeLookAndSkin({ ...look, azimuth: v, strength: Math.max(look.strength, 45) }, skin)
          )}
          {renderRange('Elevação da luz', look.elevation, -20, 85, '°', (v) =>
            onChangeLookAndSkin({ ...look, elevation: v, strength: Math.max(look.strength, 45) }, skin)
          )}
          {renderRange('Bandas Cel', look.bands, 0, 100, '%', (v) =>
            onChangeLookAndSkin({ ...look, bands: v, strength: Math.max(look.strength, 45) }, skin)
          )}
          {renderRange('Calor da sombra', look.warmth, 0, 100, '%', (v) =>
            onChangeLookAndSkin({ ...look, warmth: v, strength: Math.max(look.strength, 45) }, skin)
          )}
          {renderRange('Traço (Ink)', look.ink, 0, 100, '%', (v) =>
            onChangeLookAndSkin({ ...look, ink: v, strength: Math.max(look.strength, 45) }, skin)
          )}
        </div>
      )}

      {/* SUB-TAB 2: SPECTRAL SKIN (OMLC HEMOGLOBIN + MELANIN) */}
      {subTab === 'skin' && (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between text-[11px] text-[#726e67]">
            <span>Modelo espectral OMLC (400–700 nm)</span>
            <button
              type="button"
              onClick={() => onChangeLookAndSkin(look, { ...DEFAULT_SPECTRAL_SKIN_PARAMS })}
              className="text-[#f45831] hover:underline cursor-pointer"
            >
              Neutro
            </button>
          </div>
          {renderRange('Melanina', skin.skinMelanin, -45, 55, '', (v) =>
            onChangeLookAndSkin(look, { ...skin, skinMelanin: v })
          )}
          {renderRange('Rubor dérmico', skin.skinBlood, 10, 90, '%', (v) =>
            onChangeLookAndSkin(look, { ...skin, skinBlood: v })
          )}
          {renderRange('Subtom quente', skin.skinWarmth, -40, 40, '', (v) =>
            onChangeLookAndSkin(look, { ...skin, skinWarmth: v })
          )}
          {renderRange('Subtom oliva', skin.skinOlive, -40, 40, '', (v) =>
            onChangeLookAndSkin(look, { ...skin, skinOlive: v })
          )}
        </div>
      )}

      {/* SUB-TAB 3: STRAND HAIR GROOMING (ROOT PIGMENT, STREAKS, TRIM, VOLUME) */}
      {subTab === 'hair' && (
        <div className="space-y-3 pt-1">
          {!hasHair3D ? (
            <p className="text-[12px] text-[#726e67]">
              Este personagem usa pintura volumétrica direta sem peruca separada em malha 3D.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-1.5">
                {HUMANOIT_HAIR_PRESETS.map((p) => {
                  const active =
                    (!hairGroom.enabled && p.id === 'original') ||
                    (hairGroom.enabled &&
                      p.state.baseTintHex === hairGroom.baseTintHex &&
                      p.state.accentColorHex === hairGroom.accentColorHex &&
                      p.state.lengthPercent === hairGroom.lengthPercent);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        onChangeHairGroom({
                          ...DEFAULT_HUMANOIT_HAIR_GROOM,
                          ...p.state,
                        })
                      }
                      className={btnChoice(active)}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[12px] text-[#242420]">
                  <span>Tintura base</span>
                  {hairGroom.baseTintHex && (
                    <button
                      type="button"
                      onClick={() => onChangeHairGroom({ ...hairGroom, baseTintHex: null })}
                      className="text-[11px] text-[#f45831] hover:underline cursor-pointer"
                    >
                      Usar original
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {HAIR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Cor ${hex}`}
                      onClick={() =>
                        onChangeHairGroom({ ...hairGroom, enabled: true, baseTintHex: hex })
                      }
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                        hairGroom.baseTintHex === hex
                          ? 'border-[#f45831] scale-110'
                          : 'border-white shadow-sm'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={hairGroom.baseTintHex ?? '#603217'}
                    onChange={(e) =>
                      onChangeHairGroom({ ...hairGroom, enabled: true, baseTintHex: e.target.value })
                    }
                    className="w-7 h-6 rounded border border-[#e6e4de] cursor-pointer"
                    title="Cor personalizada do cabelo"
                  />
                </div>
              </div>

              {renderRange('Raiz escura (óptica)', hairGroom.rootLengthMm, 0, 110, ' mm', (v) =>
                onChangeHairGroom({ ...hairGroom, enabled: true, rootLengthMm: v })
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[#242420]">Mechas (Tint)</span>
                <input
                  type="color"
                  value={hairGroom.accentColorHex}
                  onChange={(e) =>
                    onChangeHairGroom({
                      ...hairGroom,
                      enabled: true,
                      accentColorHex: e.target.value,
                      accentStrength: Math.max(hairGroom.accentStrength, 50),
                    })
                  }
                  className="w-7 h-6 rounded border border-[#e6e4de] cursor-pointer"
                />
              </div>
              {renderRange('Intensidade mechas', hairGroom.accentStrength, 0, 100, '%', (v) =>
                onChangeHairGroom({ ...hairGroom, enabled: true, accentStrength: v })
              )}
              {renderRange('Corte / Comprimento', hairGroom.lengthPercent, 32, 100, '%', (v) =>
                onChangeHairGroom({ ...hairGroom, enabled: true, lengthPercent: v })
              )}
              {renderRange('Volume / Abertura', hairGroom.volumeSpread, -25, 55, '%', (v) =>
                onChangeHairGroom({ ...hairGroom, enabled: true, volumeSpread: v })
              )}
            </>
          )}
        </div>
      )}

      {/* SUB-TAB 4: 2D SEWING PATTERN & PBD CLOTH DRAPE */}
      {subTab === 'pattern' && (
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-2 gap-1.5">
            {GARMENT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeGarment({ ...garment, template: opt.id })}
                className={btnChoice(garment.template === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {garment.template !== 'off' && (
            <>
              {/* Live 2D Sewing Pattern SVG Blueprint */}
              <div className="rounded-xl border border-[#e6e4de] bg-[#faf9f6] p-2.5">
                <div className="flex items-center justify-between text-[10px] font-mono text-[#726e67] mb-1.5">
                  <span>Molde 2D · Costura &amp; Pregas</span>
                  <span>{patternPanels.length} painéis</span>
                </div>
                <svg
                  viewBox="0 0 260 112"
                  className="w-full h-[96px] block"
                  aria-label="Prévia do molde de costura 2D"
                >
                  {patternPanels.map((panel, pIdx) => {
                    const offsetX = pIdx === 0 ? 68 : 192;
                    const scale = 0.145;
                    const offsetY = 12;
                    const ptsStr = panel.outline
                      .map((p) => `${(offsetX + p.x * scale).toFixed(1)},${(offsetY + p.y * scale).toFixed(1)}`)
                      .join(' ');
                    return (
                      <g key={panel.id}>
                        <polygon
                          points={ptsStr}
                          fill={garment.fabricHex}
                          fillOpacity={0.18}
                          stroke={garment.fabricHex}
                          strokeWidth={1.4}
                        />
                        {panel.foldLines.map((line, lIdx) => (
                          <line
                            key={lIdx}
                            x1={offsetX + line.x0 * scale}
                            y1={offsetY + line.y0 * scale}
                            x2={offsetX + line.x1 * scale}
                            y2={offsetY + line.y1 * scale}
                            stroke="#8a867e"
                            strokeWidth={0.75}
                            strokeDasharray="2.5 2"
                          />
                        ))}
                        {panel.trimLines.map((line, tIdx) => (
                          <line
                            key={tIdx}
                            x1={offsetX + line.x0 * scale}
                            y1={offsetY + line.y0 * scale}
                            x2={offsetX + line.x1 * scale}
                            y2={offsetY + line.y1 * scale}
                            stroke={garment.trimHex}
                            strokeWidth={1.6}
                          />
                        ))}
                        <text
                          x={offsetX}
                          y={107}
                          textAnchor="middle"
                          fontSize="8"
                          fill="#6e6b64"
                          fontFamily="monospace"
                        >
                          {panel.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {renderRange('Comprimento', garment.lengthPercent, 60, 145, '%', (v) =>
                onChangeGarment({ ...garment, lengthPercent: v })
              )}
              {renderRange('Pregas / Abertura', garment.pleatDepth, 10, 100, '%', (v) =>
                onChangeGarment({ ...garment, pleatDepth: v })
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[12px] text-[#242420]">
                  <span>Cor do tecido (Dye)</span>
                  <button
                    type="button"
                    onClick={() => onChangeGarment({ ...garment, showTrim: !garment.showTrim })}
                    className="text-[11px] text-[#f45831] hover:underline cursor-pointer"
                  >
                    Listras: {garment.showTrim ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  {SWATCH_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Tecido ${hex}`}
                      onClick={() => onChangeGarment({ ...garment, fabricHex: hex })}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                        garment.fabricHex === hex
                          ? 'border-[#f45831] scale-110'
                          : 'border-white shadow-sm'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={garment.fabricHex}
                    onChange={(e) => onChangeGarment({ ...garment, fabricHex: e.target.value })}
                    className="w-7 h-6 rounded border border-[#e6e4de] cursor-pointer"
                    title="Cor personalizada do tecido"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
