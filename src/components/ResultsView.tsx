import React from 'react';
import { BookmarkPlus, Trash2, ArrowUpRight, AlertTriangle } from 'lucide-react';
import { ABGInput, ABGInterpretation, SavedCase, Tone } from '../types/abg';
import { GOLDMARK_ITEMS } from '../data/presets';
import { AcidBaseNomogram } from './AcidBaseNomogram';

interface ResultsViewProps {
  input: ABGInput;
  result: ABGInterpretation;
  savedCases: SavedCase[];
  onSaveCase: () => void;
  onLoadCase: (entry: SavedCase) => void;
  onDeleteCase: (id: string) => void;
  onOpenNomogram: () => void;
  onPickPoint: (paco2: number, hco3: number) => void;
}

const fmt = (val: number, decimals = 1): string =>
  val.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

const toneText: Record<Tone, string> = {
  normal: 'text-emerald-700',
  acid: 'text-red-700',
  alkali: 'text-sky-700',
  warning: 'text-amber-700',
  neutral: 'text-slate-700',
};

const toneGlyph: Record<Tone, string> = {
  normal: '●',
  acid: '▲',
  alkali: '▼',
  warning: '◆',
  neutral: '○',
};

export const ResultsView: React.FC<ResultsViewProps> = ({
  input,
  result,
  savedCases,
  onSaveCase,
  onLoadCase,
  onDeleteCase,
  onOpenNomogram,
  onPickPoint,
}) => {
  return (
    <div className="flex-1 min-w-0 space-y-6">
      {/* Primary Diagnosis Banner */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium">
              <span className={toneText[result.tone]}>
                {toneGlyph[result.tone]} {result.acidBaseLabel}
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-slate-600">
                {result.isConsistent ? 'Consistência interna válida' : 'Revisar consistência (Kassirer-Bleich)'}
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-500">
                pH {fmt(input.ph, 2)} / PaCO₂ {fmt(input.paco2)} / HCO₃⁻ {fmt(input.hco3)}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 leading-snug">
              {result.headlineDiagnosis}
            </h1>

            {result.subDiagnosticos.length > 0 && (
              <ul className="space-y-1 text-sm text-slate-600 pt-1">
                {result.subDiagnosticos.map((item, idx) => (
                  <li key={idx} className="leading-relaxed">
                    — {item}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="button"
            onClick={onSaveCase}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Salvar no Histórico</span>
          </button>
        </div>

        {/* Analytical Mismatch Alert */}
        {!result.isConsistent && (
          <div className="mt-4 pt-4 border-t border-amber-200/70 flex items-start gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              Divergência na equação de <strong>Kassirer-Bleich</strong>: o [H⁺] medido pelo pH é{' '}
              <span className="font-mono tabular-nums font-medium">{fmt(result.hMeasured)} nEq/L</span>, mas o
              calculado por PaCO₂/HCO₃⁻ é{' '}
              <span className="font-mono tabular-nums font-medium">{fmt(result.hCalculated)} nEq/L</span>{' '}
              (Δ = {fmt(result.consistencyDiffH)} nEq/L). Verifique bolhas de ar, atraso na análise ou troca de amostra.
            </p>
          </div>
        )}
      </section>

      {/* Key Calculated Indices Strip */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Relação PaO₂ / FiO₂</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {fmt(result.pfRatio, 0)}
            </span>
            <span className="text-[11px] font-mono text-slate-400">mmHg</span>
          </div>
          <div
            className={`mt-1 text-xs font-medium ${
              result.ardsCategory === 'severe'
                ? 'text-red-700'
                : result.ardsCategory === 'moderate' || result.ardsCategory === 'mild'
                ? 'text-amber-700'
                : 'text-emerald-700'
            }`}
          >
            {result.ardsCategory === 'severe'
              ? '▲ Faixa SDRA Grave'
              : result.ardsCategory === 'moderate'
              ? '◆ Faixa SDRA Moderada'
              : result.ardsCategory === 'mild'
              ? '◆ Faixa SDRA Leve'
              : '● > 300 preservada'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Gradiente A-a</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {fmt(result.aaGradient)}
            </span>
            <span className="text-[11px] font-mono text-slate-400">mmHg</span>
          </div>
          <div className={`mt-1 text-xs ${result.aaElevated ? 'text-amber-700 font-medium' : 'text-slate-500'}`}>
            {result.aaElevated
              ? `◆ Elevado (esp. ≤ ${fmt(result.aaExpected)})`
              : `● Normal (esp. ≤ ${fmt(result.aaExpected)})`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">AG Corrigido (Figge)</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
              {result.agCorrected !== null ? fmt(result.agCorrected) : '—'}
            </span>
            <span className="text-[11px] font-mono text-slate-400">mEq/L</span>
          </div>
          <div
            className={`mt-1 text-xs ${
              result.agStatus === 'high' ? 'text-red-700 font-medium' : 'text-slate-500'
            }`}
          >
            {result.agCorrected === null
              ? 'Eletrólitos off'
              : result.agAlbuminMasked
              ? `▲ Oculto (bruto ${fmt(result.agMeasured ?? 0)})`
              : result.agStatus === 'high'
              ? '▲ Elevado (> 12)'
              : result.agStatus === 'low'
              ? '▼ Reduzido (< 8)'
              : '● Normal (8–12)'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {result.agStatus === 'high' ? 'Razão Delta (Δ/Δ)' : 'Lactato / S/F'}
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            {result.agStatus === 'high' ? (
              <>
                <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                  {result.deltaRatio !== null ? fmt(result.deltaRatio, 2) : '∞'}
                </span>
                <span className="text-[11px] font-mono text-slate-400">razão</span>
              </>
            ) : input.lactate !== null ? (
              <>
                <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                  {fmt(input.lactate)}
                </span>
                <span className="text-[11px] font-mono text-slate-400">mmol/L</span>
              </>
            ) : (
              <>
                <span className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                  {result.sfRatio !== null ? fmt(result.sfRatio, 0) : '—'}
                </span>
                <span className="text-[11px] font-mono text-slate-400">S/F</span>
              </>
            )}
          </div>
          <div
            className={`mt-1 text-xs ${
              result.agStatus === 'high'
                ? 'text-slate-600'
                : result.lactateSepsisAlert
                ? 'text-red-700 font-medium'
                : 'text-slate-500'
            }`}
          >
            {result.agStatus === 'high'
              ? result.deltaRatio === null || result.deltaRatio > 2
                ? 'Alc. metabólica associada'
                : result.deltaRatio < 0.8
                ? 'Acid. hiperclorêmica assoc.'
                : 'AG elevado puro (0,8–2,0)'
              : result.lactateSepsisAlert
              ? '▲ Alerta Sepsis-3 (> 2,0)'
              : input.lactate !== null
              ? '● Lactato normal (≤ 2,0)'
              : result.sfEligible
              ? 'Elegível SDRA 2024'
              : 'SpO₂ > 97% (usar P/F)'}
          </div>
        </div>
      </section>

      {/* Step-by-step Clinical Reasoning */}
      <section className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        <div className="px-5 py-4 sm:px-6 flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">Roteiro de Interpretação em 5 Etapas</h2>
          <span className="text-xs text-slate-400 hidden sm:inline">Baseado em StatPearls, Boston, Winter e ATS/ESICM 2024</span>
        </div>

        {result.steps.map((step) => (
          <div key={step.number} className="px-5 py-4 sm:px-6 space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-xs font-medium text-slate-400 tabular-nums">
                  {step.number}.
                </span>
                <h3 className="text-sm font-semibold text-slate-900">{step.title}</h3>
              </div>
              <span className={`text-xs font-medium ${toneText[step.tone]}`}>
                {toneGlyph[step.tone]} {step.summary}
              </span>
            </div>

            {(step.formula || step.expectedRange || step.measuredValue) && (
              <div className="bg-slate-50 border border-slate-100 rounded-lg px-3.5 py-2.5 text-xs font-mono tabular-nums space-y-1 text-slate-700">
                {step.formula && (
                  <div className="text-slate-600">{step.formula}</div>
                )}
                {step.calculation && (
                  <div className="text-slate-900 font-medium">{step.calculation}</div>
                )}
                {(step.expectedRange || step.measuredValue) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-[11.5px] text-slate-500">
                    {step.expectedRange && <span>Esperado: {step.expectedRange}</span>}
                    {step.measuredValue && (
                      <span className="text-slate-800 font-medium">Atual: {step.measuredValue}</span>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1 text-sm text-slate-600 leading-relaxed">
              {step.details.map((detail, idx) => (
                <p key={idx}>{detail}</p>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* GOLDMARK Differential (only when HAGMA) */}
      {result.showGoldmark && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Etiologias de Acidose com AG Elevado — Mnemônico GOLDMARK
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Referência contemporânea (The Lancet) em substituição ao antigo MUDPILES.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
            {GOLDMARK_ITEMS.map((item) => (
              <div key={item.letter} className="flex items-start gap-3 py-1.5 border-b border-slate-100 last:border-b-0">
                <span className="font-mono text-sm font-bold text-slate-900 w-5 shrink-0">{item.letter}</span>
                <div className="text-xs leading-relaxed">
                  <span className="font-semibold text-slate-900">{item.name}: </span>
                  <span className="text-slate-600">{item.detail}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Differential Causes & Clinical Pearls */}
      {(result.differentialCauses.length > 0 || result.clinicalPearls.length > 0) && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {result.differentialCauses.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-sm font-semibold text-slate-900">Principais Etiologias a Investigar</h2>
              <ul className="space-y-2 text-sm text-slate-600 leading-relaxed">
                {result.differentialCauses.map((cause, idx) => (
                  <li key={idx} className="pl-3.5 relative">
                    <span className="absolute left-0 top-2 w-1.5 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
                    {cause}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.clinicalPearls.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-sm font-semibold text-slate-900">Observações Técnicas e Alertas</h2>
              <ul className="space-y-2 text-sm text-slate-600 leading-relaxed">
                {result.clinicalPearls.map((pearl, idx) => (
                  <li key={idx} className="pl-3.5 relative">
                    <span className="absolute left-0 top-2 w-1.5 h-1.5 rounded-full bg-blue-600" aria-hidden="true" />
                    {pearl}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Compact Interactive Nomogram */}
      <AcidBaseNomogram input={input} result={result} compact onExpand={onOpenNomogram} onPick={onPickPoint} />

      {/* Serial Blood Gas History (localStorage) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Histórico Serial Local</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare gasometrias salvas neste navegador para acompanhar evolução clínica.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {savedCases.length} {savedCases.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        {savedCases.length === 0 ? (
          <div className="text-sm text-slate-500 py-5 text-center border border-dashed border-slate-200 rounded-lg">
            Nenhum caso salvo ainda. Clique em <strong>Salvar no Histórico</strong> acima para registrar a amostra atual.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-medium">
                  <th className="py-2 pr-3">Horário / Rótulo</th>
                  <th className="py-2 px-2 font-mono text-right">pH</th>
                  <th className="py-2 px-2 font-mono text-right">PaCO₂</th>
                  <th className="py-2 px-2 font-mono text-right">HCO₃⁻</th>
                  <th className="py-2 px-2 font-mono text-right">AGc</th>
                  <th className="py-2 px-2 font-mono text-right">P/F</th>
                  <th className="py-2 px-3">Diagnóstico</th>
                  <th className="py-2 pl-2 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {savedCases.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-900">{entry.label}</div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-400">{entry.timestamp}</div>
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-right text-slate-900">
                      {fmt(entry.input.ph, 2)}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-right text-slate-700">
                      {fmt(entry.input.paco2)}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-right text-slate-700">
                      {fmt(entry.input.hco3)}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-right text-slate-700">
                      {entry.agCorrected !== null ? fmt(entry.agCorrected) : '—'}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-right text-slate-700">
                      {fmt(entry.pfRatio, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 max-w-[220px] truncate">
                      {entry.headlineDiagnosis}
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onLoadCase(entry)}
                        title="Carregar valores no analisador"
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 mr-2.5 cursor-pointer"
                      >
                        <span>Abrir</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCase(entry.id)}
                        aria-label={`Remover registro ${entry.label}`}
                        className="inline-flex items-center text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
