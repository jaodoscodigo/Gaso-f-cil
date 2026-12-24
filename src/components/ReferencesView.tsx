import React from 'react';
import { ExternalLink } from 'lucide-react';
import { REFERENCE_TABLE, SCIENTIFIC_REFERENCES } from '../data/presets';

const FORMULAS_SUMMARY = [
  {
    name: 'Kassirer-Bleich (Validade Interna)',
    formula: '[H⁺] = 24 × (PaCO₂ ÷ HCO₃⁻)',
    note: 'Tolerância de ±5 nEq/L em relação ao [H⁺] derivado do pH medido.',
  },
  {
    name: 'Fórmula de Winter (Acidose Metabólica)',
    formula: 'PaCO₂ esperada = (1,5 × HCO₃⁻) + 8 ± 2',
    note: 'Avalia adequação da compensação ventilatória.',
  },
  {
    name: 'Compensação da Alcalose Metabólica',
    formula: 'PaCO₂ esperada = (0,7 × HCO₃⁻) + 20 ± 5',
    note: 'Teto fisiológico habitual em torno de 55 mmHg.',
  },
  {
    name: 'Regras de Boston — Respiratórias',
    formula: 'Aguda: ΔHCO₃⁻ = +1 (acid) / −2 (alc) por 10 mmHg · Crônica: +4 (acid) / −5 (alc)',
    note: 'Base de referência: PaCO₂ = 40 mmHg e HCO₃⁻ = 24 mEq/L.',
  },
  {
    name: 'Anion Gap Corrigido (Figge)',
    formula: 'AGc = [Na⁺ − (Cl⁻ + HCO₃⁻)] + 2,5 × (4,0 − Albumina)',
    note: 'Indispensável em UTI e sepse devido à alta prevalência de hipoalbuminemia.',
  },
  {
    name: 'Razão Delta (ΔAG / ΔHCO₃⁻)',
    formula: '(AGc − 12) ÷ (24 − HCO₃⁻)',
    note: '< 0,8 sugere NAGMA associada · 0,8–2,0 AG elevado puro · > 2,0 alcalose metabólica associada.',
  },
  {
    name: 'Gradiente Alvéolo-Arterial (A-a)',
    formula: 'A-a = [FiO₂ × (Patm − 47) − (PaCO₂ ÷ 0,8)] − PaO₂',
    note: 'Valor esperado em ar ambiente: ≤ (Idade ÷ 4) + 4 mmHg.',
  },
  {
    name: 'Estratificação SDRA Global (2024)',
    formula: 'P/F = PaO₂ ÷ FiO₂ · S/F = SpO₂ ÷ FiO₂ (se SpO₂ ≤ 97%)',
    note: 'Leve: P/F 200–300 (S/F 235–315) · Mod: 100–200 (148–235) · Grave: ≤ 100 (≤ 148).',
  },
];

export const ReferencesView: React.FC = () => {
  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Embasamento Técnico e Referências
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-3xl leading-relaxed">
          Todas as equações e critérios diagnósticos adotados pelo GasEasy derivam de diretrizes internacionais e
          consensos nacionais amplamente validados em Medicina Intensiva, Pneumologia e Nefrologia.
        </p>
      </div>

      {/* Reference Values Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Valores de Referência (Nível do Mar)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">Parâmetro</th>
                <th className="py-2.5 px-3 font-mono">Faixa Normal</th>
                <th className="py-2.5 px-3 font-mono">Unidade</th>
                <th className="py-2.5 pl-3">Observação Clínica</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {REFERENCE_TABLE.map((row) => (
                <tr key={row.param}>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{row.param}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                    {row.range}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-500 text-xs">{row.unit}</td>
                  <td className="py-2.5 pl-3 text-slate-600 text-xs sm:text-sm">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Core Formulas */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Compêndio de Fórmulas Implementadas</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FORMULAS_SUMMARY.map((item) => (
            <div key={item.name} className="bg-slate-50 border border-slate-100 rounded-lg p-4 space-y-1.5">
              <h3 className="text-sm font-semibold text-slate-900">{item.name}</h3>
              <div className="font-mono text-xs text-blue-800 leading-relaxed">{item.formula}</div>
              <p className="text-xs text-slate-600 leading-relaxed">{item.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Scientific Citations */}
      <section className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        <div className="px-5 py-4 sm:px-6">
          <h2 className="text-base font-semibold text-slate-900">Fontes Científicas e Consensos</h2>
        </div>
        {SCIENTIFIC_REFERENCES.map((ref) => (
          <article key={ref.id} className="px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 max-w-3xl">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                <span className="font-medium text-slate-700">{ref.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{ref.year}</span>
                <span aria-hidden="true">·</span>
                <span>{ref.source}</span>
              </div>
              <h3 className="text-sm font-semibold text-slate-900">{ref.title}</h3>
              <div className="text-xs text-slate-500">{ref.authors}</div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-0.5">{ref.summary}</p>
            </div>
            <a
              href={ref.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0 mt-1"
            >
              <span>Acessar fonte</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </article>
        ))}
      </section>
    </div>
  );
};
