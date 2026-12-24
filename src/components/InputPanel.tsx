import React, { useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { ABGInput } from '../types/abg';
import { CLINICAL_PRESETS } from '../data/presets';

interface InputPanelProps {
  input: ABGInput;
  onChange: (next: ABGInput) => void;
  onReset: () => void;
  activePresetId: string | null;
  onSelectPreset: (id: string, next: ABGInput) => void;
}

interface NumberFieldProps {
  id: string;
  label: string;
  unit: string;
  refRange: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
  withSlider?: boolean;
  isAbnormal?: boolean;
}

// Guarda o texto enquanto a pessoa digita, para o campo poder ficar vazio antes do novo valor
const NumInput: React.FC<
  Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onBlur'> & {
    value: number;
    onValue: (val: number) => void;
  }
> = ({ value, onValue, ...props }) => {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      {...props}
      type="number"
      value={draft ?? (Number.isNaN(value) ? '' : value)}
      onChange={(e) => {
        setDraft(e.target.value);
        const parsed = parseFloat(e.target.value);
        if (!Number.isNaN(parsed)) onValue(parsed);
      }}
      onBlur={() => setDraft(null)}
    />
  );
};

const NumberField: React.FC<NumberFieldProps> = ({
  id,
  label,
  unit,
  refRange,
  value,
  min,
  max,
  step,
  onChange,
  withSlider = true,
  isAbnormal = false,
}) => {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-slate-800 whitespace-nowrap">
          {label}
          {unit && <span className="text-slate-400 font-normal ml-1">{unit}</span>}
        </label>
        <span className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
          ref {refRange}
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        {withSlider && (
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={Math.min(max, Math.max(min, value))}
            onChange={(e) => onChange(parseFloat(e.target.value))}
            aria-label={`${label} controle deslizante`}
            className="flex-1 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
          />
        )}
        <NumInput
          id={id}
          min={min}
          max={max}
          step={step}
          value={value}
          onValue={onChange}
          className={`font-mono tabular-nums text-sm font-medium text-right rounded-lg border px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors ${
            withSlider ? 'w-[78px]' : 'w-full text-left'
          } ${isAbnormal ? 'border-amber-400 text-slate-950' : 'border-slate-200 text-slate-900'}`}
        />
      </div>
    </div>
  );
};

export const InputPanel: React.FC<InputPanelProps> = ({
  input,
  onChange,
  onReset,
  activePresetId,
  onSelectPreset,
}) => {
  const [showOptional, setShowOptional] = useState(true);

  const update = <K extends keyof ABGInput>(key: K, val: ABGInput[K]) => {
    onChange({ ...input, [key]: val });
  };

  return (
    <aside className="w-full lg:w-[360px] lg:shrink-0 space-y-5">
      {/* Presets Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-xs font-semibold text-slate-900">Casos Clínicos Rápidos</h2>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Limpar</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CLINICAL_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id, { ...preset.input })}
                title={preset.description}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Parameters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Parâmetros Gasométricos</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ajuste pelos controles ou digite os valores exatos do laudo.
          </p>
        </div>

        {/* Core Acid-Base */}
        <div className="space-y-4">
          <NumberField
            id="input-ph"
            label="pH arterial"
            unit=""
            refRange="7,35–7,45"
            value={input.ph}
            min={6.7}
            max={7.8}
            step={0.01}
            onChange={(v) => update('ph', v)}
            isAbnormal={input.ph < 7.35 || input.ph > 7.45}
          />
          <NumberField
            id="input-paco2"
            label="PaCO₂"
            unit="mmHg"
            refRange="35–45"
            value={input.paco2}
            min={10}
            max={120}
            step={0.5}
            onChange={(v) => update('paco2', v)}
            isAbnormal={input.paco2 < 35 || input.paco2 > 45}
          />
          <NumberField
            id="input-hco3"
            label="HCO₃⁻"
            unit="mEq/L"
            refRange="22–26"
            value={input.hco3}
            min={2}
            max={55}
            step={0.5}
            onChange={(v) => update('hco3', v)}
            isAbnormal={input.hco3 < 22 || input.hco3 > 26}
          />
        </div>

        {/* Respiratory context toggle */}
        <div className="pt-3 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-700">Evolução respiratória (Boston)</span>
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => update('chronicity', 'acute')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                input.chronicity === 'acute'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Quadro Agudo
            </button>
            <button
              type="button"
              onClick={() => update('chronicity', 'chronic')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                input.chronicity === 'chronic'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Quadro Crônico
            </button>
          </div>
        </div>

        {/* Oxygenation */}
        <div className="pt-4 border-t border-slate-100 space-y-4">
          <h3 className="text-xs font-semibold text-slate-800">Oxigenação e Ventilação</h3>
          <NumberField
            id="input-pao2"
            label="PaO₂"
            unit="mmHg"
            refRange="80–100"
            value={input.pao2}
            min={25}
            max={400}
            step={1}
            onChange={(v) => update('pao2', v)}
            isAbnormal={input.pao2 < 80}
          />
          <NumberField
            id="input-fio2"
            label="FiO₂"
            unit="%"
            refRange="21–100"
            value={input.fio2}
            min={21}
            max={100}
            step={1}
            onChange={(v) => update('fio2', v)}
          />
          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label htmlFor="input-spo2" className="text-[11px] font-medium text-slate-700 block">
                SpO₂ (%)
              </label>
              <input
                id="input-spo2"
                type="number"
                min={50}
                max={100}
                step={1}
                placeholder="98"
                value={input.spo2 ?? ''}
                onChange={(e) => update('spo2', e.target.value === '' ? null : parseFloat(e.target.value))}
                className="w-full font-mono tabular-nums text-xs font-medium rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="input-age" className="text-[11px] font-medium text-slate-700 block">
                Idade (anos)
              </label>
              <NumInput
                id="input-age"
                min={0}
                max={120}
                step={1}
                value={input.age}
                onValue={(val) => update('age', val)}
                className="w-full font-mono tabular-nums text-xs font-medium rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="input-patm" className="text-[11px] font-medium text-slate-700 block">
                Patm (mmHg)
              </label>
              <NumInput
                id="input-patm"
                min={400}
                max={800}
                step={5}
                value={input.patm}
                onValue={(val) => update('patm', val)}
                className="w-full font-mono tabular-nums text-xs font-medium rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>
        </div>

        {/* Electrolytes & Lactate Collapsible */}
        <div className="pt-4 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowOptional((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 hover:text-slate-950 cursor-pointer"
            >
              <span>Eletrólitos, Albumina e Lactato</span>
              {showOptional ? (
                <ChevronUp className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              )}
            </button>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={input.useElectrolytes}
                onChange={(e) => update('useElectrolytes', e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Calcular AG
            </label>
          </div>

          {showOptional && (
            <div
              className={`mt-4 grid grid-cols-2 gap-3 ${
                input.useElectrolytes ? 'opacity-100' : 'opacity-50 pointer-events-none'
              }`}
            >
              <NumberField
                id="input-na"
                label="Na⁺"
                unit="mEq/L"
                refRange="135–145"
                value={input.na}
                min={100}
                max={180}
                step={1}
                withSlider={false}
                onChange={(v) => update('na', v)}
              />
              <NumberField
                id="input-cl"
                label="Cl⁻"
                unit="mEq/L"
                refRange="98–107"
                value={input.cl}
                min={60}
                max={140}
                step={1}
                withSlider={false}
                onChange={(v) => update('cl', v)}
              />
              <NumberField
                id="input-albumin"
                label="Albumina"
                unit="g/dL"
                refRange="3,5–5,0"
                value={input.albumin}
                min={0.5}
                max={6.5}
                step={0.1}
                withSlider={false}
                onChange={(v) => update('albumin', v)}
                isAbnormal={input.albumin < 3.5}
              />
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="input-lactate" className="text-xs font-medium text-slate-800 whitespace-nowrap">
                    Lactato <span className="text-slate-400 font-normal">mmol/L</span>
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">0,5–2,0</span>
                </div>
                <input
                  id="input-lactate"
                  type="number"
                  min={0}
                  max={30}
                  step={0.1}
                  placeholder="opc."
                  value={input.lactate ?? ''}
                  onChange={(e) =>
                    update('lactate', e.target.value === '' ? null : parseFloat(e.target.value))
                  }
                  className={`w-full font-mono tabular-nums text-sm font-medium rounded-lg border px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 ${
                    input.lactate !== null && input.lactate > 2
                      ? 'border-amber-400 text-slate-950'
                      : 'border-slate-200 text-slate-900'
                  }`}
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="input-k" className="text-xs font-medium text-slate-800 whitespace-nowrap">
                    K⁺ <span className="text-slate-400 font-normal">mEq/L</span>
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">3,5–5,0</span>
                </div>
                <input
                  id="input-k"
                  type="number"
                  min={1}
                  max={10}
                  step={0.1}
                  placeholder="opc."
                  value={input.k ?? ''}
                  onChange={(e) => update('k', e.target.value === '' ? null : parseFloat(e.target.value))}
                  className="w-full font-mono tabular-nums text-sm font-medium rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="input-be" className="text-xs font-medium text-slate-800 whitespace-nowrap">
                    BE <span className="text-slate-400 font-normal">mEq/L</span>
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">-2 a +2</span>
                </div>
                <input
                  id="input-be"
                  type="number"
                  min={-35}
                  max={35}
                  step={0.5}
                  placeholder="opc."
                  value={input.be ?? ''}
                  onChange={(e) => update('be', e.target.value === '' ? null : parseFloat(e.target.value))}
                  className="w-full font-mono tabular-nums text-sm font-medium rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
