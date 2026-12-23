export type RespiratoryChronicity = 'acute' | 'chronic';

export interface ABGInput {
  ph: number;
  paco2: number; // mmHg
  hco3: number; // mEq/L
  be: number | null; // mEq/L (optional)
  pao2: number; // mmHg
  fio2: number; // % (21 - 100)
  spo2: number | null; // % (optional, for S/F ratio - Global ARDS 2024)
  age: number; // years
  patm: number; // mmHg (760 sea level)
  na: number; // mEq/L
  cl: number; // mEq/L
  k: number | null; // mEq/L (optional)
  albumin: number; // g/dL
  lactate: number | null; // mmol/L (optional)
  chronicity: RespiratoryChronicity;
  useElectrolytes: boolean;
}

export type Tone = 'normal' | 'acid' | 'alkali' | 'warning' | 'neutral';

export type AcidBaseStatus = 'acidemia' | 'alkalemia' | 'normal_ph';

export type PrimaryDisorderCode =
  | 'normal'
  | 'metabolic_acidosis'
  | 'metabolic_alkalosis'
  | 'respiratory_acidosis'
  | 'respiratory_alkalosis'
  | 'mixed_normal_ph'
  | 'indeterminate';

export interface ReasoningStep {
  number: string;
  title: string;
  summary: string;
  tone: Tone;
  formula?: string;
  calculation?: string;
  expectedRange?: string;
  measuredValue?: string;
  details: string[];
}

export interface ABGInterpretation {
  acidBaseStatus: AcidBaseStatus;
  acidBaseLabel: string;
  primaryDisorder: PrimaryDisorderCode;
  headlineDiagnosis: string;
  subDiagnosticos: string[];
  tone: Tone;

  // Consistency (Kassirer-Bleich / Henderson-Hasselbalch)
  hMeasured: number;
  hCalculated: number;
  phCalculated: number;
  consistencyDiffH: number;
  consistencyDiffPh: number;
  isConsistent: boolean;

  // Compensation
  compensationName: string;
  compensationFormula: string;
  compensationExpectedLow: number | null;
  compensationExpectedHigh: number | null;
  compensationUnit: 'mmHg' | 'mEq/L' | null;
  compensationStatus: 'compensated' | 'uncompensated_acid' | 'uncompensated_alkali' | 'na';
  compensationMessage: string;

  // Anion Gap & Delta Ratio
  agMeasured: number | null;
  agCorrected: number | null;
  agStatus: 'normal' | 'high' | 'low' | 'na';
  agAlbuminMasked: boolean;
  deltaAg: number | null;
  deltaHco3: number | null;
  deltaRatio: number | null;
  deltaGap: number | null;
  deltaInterpretation: string | null;

  // Oxygenation
  pao2Expected: number;
  pao2IdealAge: number;
  pAo2: number; // Alveolar O2
  aaGradient: number;
  aaExpected: number;
  aaElevated: boolean;
  pfRatio: number;
  sfRatio: number | null;
  sfEligible: boolean;
  ardsCategory: 'normal' | 'mild_hypoxemia' | 'mild' | 'moderate' | 'severe';
  ardsLabel: string;
  hypoxemiaLabel: string;
  oxygenationCauses: string[];

  // Optional markers
  potassiumCorrected: number | null;
  lactateHigh: boolean;
  lactateSepsisAlert: boolean;

  // Clinical guidance
  showGoldmark: boolean;
  differentialCauses: string[];
  clinicalPearls: string[];
  steps: ReasoningStep[];
}

export interface ClinicalPreset {
  id: string;
  label: string;
  description: string;
  input: ABGInput;
}

export interface SavedCase {
  id: string;
  label: string;
  timestamp: string;
  input: ABGInput;
  headlineDiagnosis: string;
  pfRatio: number;
  agCorrected: number | null;
}

export interface ScientificReference {
  id: string;
  category: string;
  authors: string;
  title: string;
  source: string;
  year: string;
  url: string;
  summary: string;
}
