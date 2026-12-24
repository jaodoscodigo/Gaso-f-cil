import React, { useMemo, useState } from 'react';
import { ABGInput, ABGInterpretation } from '../types/abg';

interface AcidBaseNomogramProps {
  input: ABGInput;
  result: ABGInterpretation;
  compact?: boolean;
  onExpand?: () => void;
  onPick?: (paco2: number, hco3: number) => void;
}

const WIDTH = 680;
const HEIGHT = 420;
const PAD = { top: 28, right: 32, bottom: 48, left: 56 };
const PLOT_W = WIDTH - PAD.left - PAD.right;
const PLOT_H = HEIGHT - PAD.top - PAD.bottom;

const X_MIN = 10; // PaCO2
const X_MAX = 100;
const Y_MIN = 4; // HCO3-
const Y_MAX = 48;

const xScale = (paco2: number) => PAD.left + ((Math.min(X_MAX, Math.max(X_MIN, paco2)) - X_MIN) / (X_MAX - X_MIN)) * PLOT_W;
const yScale = (hco3: number) => PAD.top + PLOT_H - ((Math.min(Y_MAX, Math.max(Y_MIN, hco3)) - Y_MIN) / (Y_MAX - Y_MIN)) * PLOT_H;

const buildPolygon = (points: Array<[number, number]>) =>
  points.map(([x, y]) => `${xScale(x).toFixed(1)},${yScale(y).toFixed(1)}`).join(' ');

export const AcidBaseNomogram: React.FC<AcidBaseNomogramProps> = ({
  input,
  result,
  compact = false,
  onExpand,
  onPick,
}) => {
  const [hoverCoord, setHoverCoord] = useState<{ paco2: number; hco3: number; ph: number; x: number; y: number } | null>(null);
  const [showIsoPh, setShowIsoPh] = useState(true);

  // Henderson-Hasselbalch iso-pH lines: HCO3 = 0.03 * PaCO2 * 10^(pH - 6.1)
  const isoPhLines = useMemo(() => {
    const levels = [7.1, 7.2, 7.3, 7.35, 7.4, 7.45, 7.5, 7.6];
    return levels.map((ph) => {
      const slope = 0.03 * Math.pow(10, ph - 6.1);
      const pts: Array<[number, number]> = [];
      for (let p = X_MIN; p <= X_MAX; p += 2) {
        const h = slope * p;
        if (h >= Y_MIN - 1 && h <= Y_MAX + 1) {
          pts.push([p, Math.min(Y_MAX, Math.max(Y_MIN, h))]);
        }
      }
      // Label position near right/top edge inside plot
      let labelPos: [number, number] | null = null;
      const pAtTop = Y_MAX / slope;
      if (pAtTop >= X_MIN + 4 && pAtTop <= X_MAX - 4) {
        labelPos = [pAtTop, Y_MAX - 0.8];
      } else {
        const hAtRight = slope * X_MAX;
        if (hAtRight >= Y_MIN + 2 && hAtRight <= Y_MAX - 2) {
          labelPos = [X_MAX - 3, hAtRight];
        }
      }
      return {
        ph,
        d: pts.map(([p, h], idx) => `${idx === 0 ? 'M' : 'L'} ${xScale(p).toFixed(1)} ${yScale(h).toFixed(1)}`).join(' '),
        isBoundary: ph === 7.35 || ph === 7.45,
        isMid: ph === 7.4,
        labelPos,
      };
    });
  }, []);

  // Compensation band polygons in (PaCO2, HCO3-) space
  const bands = useMemo(
    () => [
      {
        id: 'met-acid',
        label: 'Acidose Metabólica',
        fill: 'rgba(220, 38, 38, 0.10)',
        stroke: 'rgba(220, 38, 38, 0.35)',
        points: [
          [1.5 * 6 + 6, 6],
          [1.5 * 22 + 6, 22],
          [1.5 * 22 + 10, 22],
          [1.5 * 6 + 10, 6],
        ] as Array<[number, number]>,
        labelAt: [28, 12] as [number, number],
      },
      {
        id: 'met-alk',
        label: 'Alcalose Metabólica',
        fill: 'rgba(2, 132, 199, 0.10)',
        stroke: 'rgba(2, 132, 199, 0.35)',
        points: [
          [0.7 * 26 + 15, 26],
          [0.7 * 46 + 15, 46],
          [Math.min(62, 0.7 * 46 + 25), 46],
          [0.7 * 26 + 25, 26],
        ] as Array<[number, number]>,
        labelAt: [46, 40] as [number, number],
      },
      {
        id: 'resp-acid-acute',
        label: 'Ac. Resp. Aguda',
        fill: 'rgba(180, 83, 9, 0.10)',
        stroke: 'rgba(180, 83, 9, 0.35)',
        points: [
          [45, 24 + 0.1 * 5 - 2],
          [96, 24 + 0.1 * 56 - 2],
          [96, 24 + 0.1 * 56 + 2],
          [45, 24 + 0.1 * 5 + 2],
        ] as Array<[number, number]>,
        labelAt: [76, 26.2] as [number, number],
      },
      {
        id: 'resp-acid-chronic',
        label: 'Ac. Resp. Crônica',
        fill: 'rgba(217, 119, 6, 0.12)',
        stroke: 'rgba(217, 119, 6, 0.38)',
        points: [
          [45, 24 + 0.4 * 5 - 2],
          [92, 24 + 0.4 * 52 - 2],
          [92, 24 + 0.4 * 52 + 2],
          [45, 24 + 0.4 * 5 + 2],
        ] as Array<[number, number]>,
        labelAt: [75, 41.5] as [number, number],
      },
      {
        id: 'resp-alk-acute',
        label: 'Alc. Resp. Aguda',
        fill: 'rgba(37, 99, 235, 0.08)',
        stroke: 'rgba(37, 99, 235, 0.32)',
        points: [
          [15, 24 - 0.2 * 25 - 2],
          [35, 24 - 0.2 * 5 - 2],
          [35, 24 - 0.2 * 5 + 2],
          [15, 24 - 0.2 * 25 + 2],
        ] as Array<[number, number]>,
        labelAt: [21, 22.8] as [number, number],
      },
      {
        id: 'resp-alk-chronic',
        label: 'Alc. Resp. Crônica',
        fill: 'rgba(13, 148, 136, 0.10)',
        stroke: 'rgba(13, 148, 136, 0.35)',
        points: [
          [15, 24 - 0.5 * 25 - 2],
          [35, 24 - 0.5 * 5 - 2],
          [35, 24 - 0.5 * 5 + 2],
          [15, 24 - 0.5 * 25 + 2],
        ] as Array<[number, number]>,
        labelAt: [22, 16.2] as [number, number],
      },
    ],
    []
  );

  const readCoord = (e: React.MouseEvent<SVGSVGElement>) => {
    // Converte a posição do mouse para o viewBox, considerando as margens que o SVG cria em telas largas
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return null;
    const { x: mx, y: my } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());

    if (mx < PAD.left || mx > WIDTH - PAD.right || my < PAD.top || my > HEIGHT - PAD.bottom) {
      return null;
    }

    const paco2 = X_MIN + ((mx - PAD.left) / PLOT_W) * (X_MAX - X_MIN);
    const hco3 = Y_MIN + ((PAD.top + PLOT_H - my) / PLOT_H) * (Y_MAX - Y_MIN);
    const ph = 6.1 + Math.log10(Math.max(0.5, hco3) / (0.03 * Math.max(1, paco2)));
    return { paco2, hco3, ph, x: mx, y: my };
  };

  const pick = (e: React.MouseEvent<SVGSVGElement>) => {
    const c = readCoord(e);
    if (c) onPick?.(Math.round(c.paco2), Math.round(c.hco3 * 2) / 2);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'touch' || e.button !== 0) return; // no toque, vale o onClick (não trava a rolagem)
    e.currentTarget.setPointerCapture(e.pointerId);
    pick(e);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    setHoverCoord(readCoord(e));
    if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e);
  };

  const markerX = xScale(input.paco2);
  const markerY = yScale(input.hco3);
  const markerColor =
    result.tone === 'acid'
      ? '#B91C1C'
      : result.tone === 'alkali'
      ? '#0369A1'
      : result.tone === 'warning'
      ? '#B45309'
      : '#047857';

  const xTicks = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  const yTicks = [8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48];

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Nomograma Ácido-Base (PaCO₂ × HCO₃⁻)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Faixas de compensação fisiológica (Winter e Boston) com linhas iso-pH de Henderson-Hasselbalch.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowIsoPh((v) => !v)}
            className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showIsoPh ? 'Ocultar iso-pH' : 'Mostrar iso-pH'}
          </button>
          {compact && onExpand && (
            <button
              type="button"
              onClick={onExpand}
              className="text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ampliar mapa
            </button>
          )}
        </div>
      </div>

      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full h-auto max-h-[540px] cursor-crosshair select-none"
          role="img"
          aria-label="Nomograma ácido-base mostrando a posição atual de PaCO2 e HCO3"
          onClick={pick}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverCoord(null)}
        >
          {/* Plot background */}
          <rect
            x={PAD.left}
            y={PAD.top}
            width={PLOT_W}
            height={PLOT_H}
            fill="var(--color-slate-50)"
            stroke="var(--color-slate-300)"
            strokeWidth={1}
          />

          {/* Gridlines */}
          {xTicks.map((t) => (
            <g key={`x-${t}`}>
              <line
                x1={xScale(t)}
                y1={PAD.top}
                x2={xScale(t)}
                y2={PAD.top + PLOT_H}
                stroke={t === 40 ? 'var(--color-slate-300)' : 'var(--color-slate-200)'}
                strokeDasharray={t === 40 ? '4 4' : undefined}
                strokeWidth={1}
              />
              <text
                x={xScale(t)}
                y={PAD.top + PLOT_H + 18}
                textAnchor="middle"
                className="fill-slate-500 font-mono text-[10px]"
              >
                {t}
              </text>
            </g>
          ))}

          {yTicks.map((t) => (
            <g key={`y-${t}`}>
              <line
                x1={PAD.left}
                y1={yScale(t)}
                x2={PAD.left + PLOT_W}
                y2={yScale(t)}
                stroke={t === 24 ? 'var(--color-slate-300)' : 'var(--color-slate-200)'}
                strokeDasharray={t === 24 ? '4 4' : undefined}
                strokeWidth={1}
              />
              <text
                x={PAD.left - 10}
                y={yScale(t) + 3.5}
                textAnchor="end"
                className="fill-slate-500 font-mono text-[10px]"
              >
                {t}
              </text>
            </g>
          ))}

          {/* Compensation bands */}
          {bands.map((b) => (
            <g key={b.id}>
              <polygon points={buildPolygon(b.points)} fill={b.fill} stroke={b.stroke} strokeWidth={1} />
              <text
                x={xScale(b.labelAt[0])}
                y={yScale(b.labelAt[1])}
                textAnchor="middle"
                className="fill-slate-700 font-sans text-[9.5px] font-medium pointer-events-none"
              >
                {b.label}
              </text>
            </g>
          ))}

          {/* Normal reference box */}
          <rect
            x={xScale(35)}
            y={yScale(26)}
            width={xScale(45) - xScale(35)}
            height={yScale(22) - yScale(26)}
            fill="rgba(4, 120, 87, 0.16)"
            stroke="#047857"
            strokeWidth={1.5}
          />
          <text
            x={xScale(40)}
            y={yScale(24) + 3}
            textAnchor="middle"
            className="fill-emerald-900 text-[9px] font-semibold pointer-events-none"
          >
            Normal
          </text>

          {/* Iso-pH lines */}
          {showIsoPh &&
            isoPhLines.map((line) => (
              <g key={`ph-${line.ph}`} className="pointer-events-none">
                <path
                  d={line.d}
                  fill="none"
                  stroke={line.isMid ? 'var(--color-slate-900)' : line.isBoundary ? 'var(--color-slate-600)' : 'var(--color-slate-400)'}
                  strokeWidth={line.isMid ? 1.2 : 0.85}
                  strokeDasharray={line.isBoundary ? '3 3' : undefined}
                  opacity={line.isMid ? 0.6 : line.isBoundary ? 0.55 : 0.4}
                />
                {line.labelPos && (
                  <text
                    x={xScale(line.labelPos[0])}
                    y={yScale(line.labelPos[1])}
                    textAnchor="middle"
                    className="fill-slate-500 font-mono text-[9px]"
                  >
                    {line.ph.toFixed(2)}
                  </text>
                )}
              </g>
            ))}

          {/* Hover crosshair */}
          {hoverCoord && (
            <g className="pointer-events-none">
              <line
                x1={hoverCoord.x}
                y1={PAD.top}
                x2={hoverCoord.x}
                y2={PAD.top + PLOT_H}
                stroke="var(--color-slate-500)"
                strokeWidth={0.75}
                strokeDasharray="2 2"
              />
              <line
                x1={PAD.left}
                y1={hoverCoord.y}
                x2={PAD.left + PLOT_W}
                y2={hoverCoord.y}
                stroke="var(--color-slate-500)"
                strokeWidth={0.75}
                strokeDasharray="2 2"
              />
            </g>
          )}

          {/* Live sample crosshair + marker */}
          <line
            x1={markerX}
            y1={PAD.top}
            x2={markerX}
            y2={PAD.top + PLOT_H}
            stroke={markerColor}
            strokeWidth={1}
            strokeDasharray="3 3"
            opacity={0.45}
          />
          <line
            x1={PAD.left}
            y1={markerY}
            x2={PAD.left + PLOT_W}
            y2={markerY}
            stroke={markerColor}
            strokeWidth={1}
            strokeDasharray="3 3"
            opacity={0.45}
          />

          <circle cx={markerX} cy={markerY} r={10} fill={markerColor} opacity={0.18} />
          <circle cx={markerX} cy={markerY} r={5.5} fill={markerColor} stroke="var(--color-white)" strokeWidth={2} />

          {/* Axis labels */}
          <text
            x={PAD.left + PLOT_W / 2}
            y={HEIGHT - 12}
            textAnchor="middle"
            className="fill-slate-700 text-[11px] font-medium"
          >
            PaCO₂ (mmHg) — Eixo Ventilatório
          </text>
          <text
            x={16}
            y={PAD.top + PLOT_H / 2}
            textAnchor="middle"
            transform={`rotate(-90 16 ${PAD.top + PLOT_H / 2})`}
            className="fill-slate-700 text-[11px] font-medium"
          >
            HCO₃⁻ (mEq/L) — Eixo Metabólico
          </text>
        </svg>
      </div>

      {/* Bottom coordinate readout bar */}
      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-600">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-sans font-medium text-slate-900">Amostra atual:</span>
          <span>pH {input.ph.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <span aria-hidden="true">·</span>
          <span>PaCO₂ {input.paco2.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mmHg</span>
          <span aria-hidden="true">·</span>
          <span>HCO₃⁻ {input.hco3.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mEq/L</span>
        </div>
        <div className="text-slate-500">
          {hoverCoord ? (
            <span>
              Cursor: PaCO₂ {hoverCoord.paco2.toFixed(0)} · HCO₃⁻ {hoverCoord.hco3.toFixed(1)} · pH est.{' '}
              {hoverCoord.ph.toFixed(2)}
            </span>
          ) : (
            <span className="font-sans">Clique ou arraste no gráfico para mover o ponto</span>
          )}
        </div>
      </div>
    </section>
  );
};
