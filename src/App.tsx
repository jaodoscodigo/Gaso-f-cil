import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Moon, Sun } from 'lucide-react';
import { ABGInput, SavedCase } from './types/abg';
import { CLINICAL_PRESETS, DEFAULT_INPUT } from './data/presets';
import { generateClinicalReportText, interpretABG } from './utils/abgEngine';
import { InputPanel } from './components/InputPanel';
import { ResultsView } from './components/ResultsView';
import { AcidBaseNomogram } from './components/AcidBaseNomogram';
import { ReferencesView } from './components/ReferencesView';

type ActiveTab = 'analyzer' | 'nomogram' | 'references';

const STORAGE_KEY = 'gasolab_saved_cases_v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('analyzer');
  const [input, setInput] = useState<ABGInput>(CLINICAL_PRESETS[1].input); // Start on CAD preset for immediate visual insight
  const [activePresetId, setActivePresetId] = useState<string | null>('cad');
  const [copied, setCopied] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('gasolab_theme', next ? 'dark' : 'light');
    } catch {
      // Ignore storage write errors
    }
  };

  const [savedCases, setSavedCases] = useState<SavedCase[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage access errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedCases));
    } catch {
      // Ignore storage write errors
    }
  }, [savedCases]);

  const result = useMemo(() => interpretABG(input), [input]);

  const handleInputChange = (next: ABGInput) => {
    setInput(next);
    setActivePresetId(null);
  };

  // Ponto movido no nomograma: o pH é recalculado (Henderson-Hasselbalch) para manter a amostra coerente
  const handlePickPoint = (paco2: number, hco3: number) => {
    const ph = Math.round((6.1 + Math.log10(hco3 / (0.03 * paco2))) * 100) / 100;
    handleInputChange({ ...input, paco2, hco3, ph, be: null });
  };

  const handleSelectPreset = (id: string, next: ABGInput) => {
    setInput(next);
    setActivePresetId(id);
  };

  const handleReset = () => {
    setInput({ ...DEFAULT_INPUT });
    setActivePresetId('normal');
  };

  const handleCopyReport = async () => {
    const text = generateClinicalReportText(input, result);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.focus();
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const handleSaveCase = () => {
    const now = new Date();
    const timestamp = now.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    const presetName = activePresetId
      ? CLINICAL_PRESETS.find((p) => p.id === activePresetId)?.label
      : null;
    const entry: SavedCase = {
      id: `${Date.now()}`,
      label: presetName ?? `Amostra #${savedCases.length + 1}`,
      timestamp,
      input: { ...input },
      headlineDiagnosis: result.headlineDiagnosis,
      pfRatio: result.pfRatio,
      agCorrected: result.agCorrected,
    };
    setSavedCases((prev) => [entry, ...prev].slice(0, 20));
  };

  const handleLoadCase = (entry: SavedCase) => {
    setInput({ ...entry.input });
    setActivePresetId(null);
    setActiveTab('analyzer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteCase = (id: string) => {
    setSavedCases((prev) => prev.filter((item) => item.id !== id));
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'analyzer', label: 'Analisador' },
    { id: 'nomogram', label: 'Nomograma' },
    { id: 'references', label: 'Referências' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Clean 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('analyzer')}
            className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img src="./favicon.svg" alt="" className="w-7 h-7" />
            <span className="hidden sm:inline">GasEasy</span>
            <span className="sr-only sm:hidden">GasEasy</span>
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="order-last w-full justify-center sm:order-none sm:w-auto flex items-center gap-5 sm:gap-7" aria-label="Navegação principal">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                    active
                      ? 'text-slate-950 border-blue-700'
                      : 'text-slate-500 border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? 'Ativar modo claro' : 'Ativar modo escuro'}
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            {dark ? <Sun className="w-4 h-4" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={handleCopyReport}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Copiar Laudo</span>
                <span className="sm:hidden">Copiar</span>
              </>
            )}
          </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'analyzer' && (
          <div className="flex flex-col lg:flex-row items-start gap-6 lg:gap-8">
            <InputPanel
              input={input}
              onChange={handleInputChange}
              onReset={handleReset}
              activePresetId={activePresetId}
              onSelectPreset={handleSelectPreset}
            />
            <ResultsView
              input={input}
              result={result}
              savedCases={savedCases}
              onSaveCase={handleSaveCase}
              onLoadCase={handleLoadCase}
              onDeleteCase={handleDeleteCase}
              onOpenNomogram={() => setActiveTab('nomogram')}
              onPickPoint={handlePickPoint}
            />
          </div>
        )}

        {activeTab === 'nomogram' && (
          <div className="flex flex-col lg:flex-row items-start gap-6 lg:gap-8">
            <InputPanel
              input={input}
              onChange={handleInputChange}
              onReset={handleReset}
              activePresetId={activePresetId}
              onSelectPreset={handleSelectPreset}
            />
            <div className="flex-1 min-w-0 space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
                <h1 className="text-xl font-bold text-slate-900">
                  {result.headlineDiagnosis}
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Mova os controles à esquerda para observar em tempo real o deslocamento do ponto gasométrico
                  pelas bandas de compensação e pelas linhas iso-pH de Henderson-Hasselbalch.
                </p>
              </div>
              <AcidBaseNomogram input={input} result={result} onPick={handlePickPoint} />
              <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
                <h2 className="text-sm font-semibold text-slate-900 mb-3">
                  Guia Rápido de Leitura do Mapa
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  <div>
                    <span className="font-semibold text-slate-900">Pontos dentro das faixas coloridas: </span>
                    tendem a representar distúrbios ácido-base simples com resposta fisiológica compensatória esperada
                    (Winter ou Boston).
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">Pontos fora das faixas ou sobrepostos: </span>
                    indicam distúrbio misto (ex.: acidose metabólica com hiperventilação excessiva ou DPOC crônico
                    agudizado). Sempre avalie em conjunto com o Anion Gap corrigido.
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        {activeTab === 'references' && <ReferencesView />}
      </main>

      {/* Quiet Clinical Footer */}
      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
          <p className="max-w-3xl leading-relaxed">
            GasEasy é uma ferramenta educacional e de apoio à interpretação técnica da gasometria arterial. Os
            cálculos não substituem o julgamento médico nem a correlação com o quadro clínico completo do paciente.
          </p>
          <div className="whitespace-nowrap shrink-0 text-slate-400">
            Referências: StatPearls · ATS/ESICM 2024 · AMIB/SBPT
          </div>
        </div>
      </footer>
    </div>
  );
}
