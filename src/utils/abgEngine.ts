import { ABGInput, ABGInterpretation, PrimaryDisorderCode, ReasoningStep, Tone } from '../types/abg';

const round = (val: number, decimals = 1): number => {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
};

const fmt = (val: number, decimals = 1): string =>
  val.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

export function interpretABG(input: ABGInput): ABGInterpretation {
  const {
    ph,
    paco2,
    hco3,
    pao2,
    fio2,
    spo2,
    age,
    patm,
    na,
    cl,
    k,
    albumin,
    lactate,
    chronicity,
    useElectrolytes,
  } = input;

  // Safeguard against divide-by-zero on extreme user typing
  const safePaco2 = Math.max(5, paco2);
  const safeHco3 = Math.max(1, hco3);
  const safeFio2Frac = Math.min(1, Math.max(0.21, fio2 / 100));

  // 1. Internal Consistency: Kassirer-Bleich & Henderson-Hasselbalch
  const hMeasured = Math.pow(10, 9 - ph); // nEq/L
  const hCalculated = (24 * safePaco2) / safeHco3; // nEq/L
  const phCalculated = 6.1 + Math.log10(safeHco3 / (0.03 * safePaco2));
  const consistencyDiffH = Math.abs(hMeasured - hCalculated);
  const consistencyDiffPh = Math.abs(ph - phCalculated);
  const isConsistent = consistencyDiffH <= 5 && consistencyDiffPh <= 0.05;

  // 2. Acid-base status
  const acidBaseStatus = ph < 7.35 ? 'acidemia' : ph > 7.45 ? 'alkalemia' : 'normal_ph';
  const acidBaseLabel =
    acidBaseStatus === 'acidemia'
      ? 'Acidemia'
      : acidBaseStatus === 'alkalemia'
      ? 'Alcalemia'
      : 'pH na faixa normal';

  // 3. Anion Gap & Figge Albumin Correction
  let agMeasured: number | null = null;
  let agCorrected: number | null = null;
  let agStatus: 'normal' | 'high' | 'low' | 'na' = 'na';
  let agAlbuminMasked = false;
  let deltaAg: number | null = null;
  let deltaHco3: number | null = null;
  let deltaRatio: number | null = null;
  let deltaGap: number | null = null;
  let deltaInterpretation: string | null = null;

  if (useElectrolytes && Number.isFinite(na) && Number.isFinite(cl)) {
    agMeasured = na - (cl + safeHco3);
    agCorrected = agMeasured + 2.5 * (4.0 - albumin);
    if (agCorrected > 12) {
      agStatus = 'high';
      if (agMeasured <= 12) {
        agAlbuminMasked = true;
      }
    } else if (agCorrected < 8) {
      agStatus = 'low';
    } else {
      agStatus = 'normal';
    }

    if (agCorrected > 12) {
      deltaAg = agCorrected - 12;
      deltaHco3 = 24 - safeHco3;
      deltaGap = safeHco3 + deltaAg;

      if (deltaHco3 <= 0) {
        deltaRatio = null;
        deltaInterpretation =
          'HCO₃⁻ ≥ 24 mEq/L mesmo com Anion Gap corrigido elevado indica fortemente alcalose metabólica concomitante (ou retenção crônica de HCO₃⁻ por acidose respiratória prévia).';
      } else {
        deltaRatio = deltaAg / deltaHco3;
        if (deltaRatio < 0.4) {
          deltaInterpretation =
            'Razão < 0,4: predomínio de acidose metabólica hiperclorêmica (AG normal), podendo coexistir com discreta elevação de ânions não mensurados.';
        } else if (deltaRatio < 0.8) {
          deltaInterpretation =
            'Razão entre 0,4 e 0,8: acidose metabólica mista (AG elevado + hiperclorêmica/AG normal concomitante).';
        } else if (deltaRatio <= 2.0) {
          deltaInterpretation =
            'Razão entre 0,8 e 2,0: compatível com acidose metabólica de AG elevado pura (acidose láctica tende a ~1,6; cetoacidose tende a ~1,0).';
        } else {
          deltaInterpretation =
            'Razão > 2,0: sugere bicarbonato basal previamente elevado — alcalose metabólica concomitante ou compensação renal de acidose respiratória crônica.';
        }
      }
    }
  }

  // 4. Identify Primary Disorder & Calculate Compensation
  let primaryDisorder: PrimaryDisorderCode = 'normal';
  let compensationName = 'Não aplicável';
  let compensationFormula = '—';
  let compensationExpectedLow: number | null = null;
  let compensationExpectedHigh: number | null = null;
  let compensationUnit: 'mmHg' | 'mEq/L' | null = null;
  let compensationStatus: 'compensated' | 'uncompensated_acid' | 'uncompensated_alkali' | 'na' = 'na';
  let compensationMessage = 'Parâmetros ventilatórios e metabólicos em equilíbrio fisiológico.';

  const hco3Dev = Math.abs(safeHco3 - 24);
  const paco2Dev = Math.abs(safePaco2 - 40);
  const paco2Abnormal = safePaco2 < 35 || safePaco2 > 45;
  const hco3Abnormal = safeHco3 < 22 || safeHco3 > 26;

  if (acidBaseStatus === 'normal_ph') {
    if (!paco2Abnormal && !hco3Abnormal) {
      primaryDisorder = agStatus === 'high' ? 'mixed_normal_ph' : 'normal';
    } else {
      primaryDisorder = 'mixed_normal_ph';
    }
  } else if (acidBaseStatus === 'acidemia') {
    if (safeHco3 < 22 && safePaco2 <= 45) {
      primaryDisorder = 'metabolic_acidosis';
    } else if (safePaco2 > 45 && safeHco3 >= 22) {
      primaryDisorder = 'respiratory_acidosis';
    } else if (safeHco3 < 22 && safePaco2 > 45) {
      // Mixed acute acidosis: pick dominant deviation for teaching Winter/Boston
      primaryDisorder = hco3Dev / 2 >= paco2Dev / 5 ? 'metabolic_acidosis' : 'respiratory_acidosis';
    } else {
      primaryDisorder = 'indeterminate';
    }
  } else {
    // alkalemia
    if (safeHco3 > 26 && safePaco2 >= 35) {
      primaryDisorder = 'metabolic_alkalosis';
    } else if (safePaco2 < 35 && safeHco3 <= 26) {
      primaryDisorder = 'respiratory_alkalosis';
    } else if (safeHco3 > 26 && safePaco2 < 35) {
      primaryDisorder = hco3Dev / 2 >= paco2Dev / 5 ? 'metabolic_alkalosis' : 'respiratory_alkalosis';
    } else {
      primaryDisorder = 'indeterminate';
    }
  }

  // Apply Compensation Rules
  if (primaryDisorder === 'indeterminate') {
    compensationMessage =
      'Não foi possível definir o distúrbio primário: o pH não combina com PaCO₂ e HCO₃⁻. Confira os valores digitados e a coleta.';
  }
  if (primaryDisorder === 'metabolic_acidosis') {
    compensationName = 'Fórmula de Winter';
    compensationFormula = 'PaCO₂ esperada = (1,5 × HCO₃⁻) + 8 ± 2';
    const center = 1.5 * safeHco3 + 8;
    compensationExpectedLow = round(center - 2, 1);
    compensationExpectedHigh = round(center + 2, 1);
    compensationUnit = 'mmHg';

    if (safePaco2 < compensationExpectedLow) {
      compensationStatus = 'uncompensated_alkali';
      compensationMessage = `PaCO₂ medida (${fmt(safePaco2)} mmHg) está abaixo da faixa esperada (${fmt(
        compensationExpectedLow
      )}–${fmt(compensationExpectedHigh)} mmHg), indicando alcalose respiratória associada (hiperventilação além da compensação).`;
    } else if (safePaco2 > compensationExpectedHigh) {
      compensationStatus = 'uncompensated_acid';
      compensationMessage = `PaCO₂ medida (${fmt(safePaco2)} mmHg) está acima da faixa esperada (${fmt(
        compensationExpectedLow
      )}–${fmt(compensationExpectedHigh)} mmHg), indicando acidose respiratória associada (fadiga ou hipoventilação).`;
    } else {
      compensationStatus = 'compensated';
      compensationMessage = `PaCO₂ medida (${fmt(safePaco2)} mmHg) dentro da faixa esperada (${fmt(
        compensationExpectedLow
      )}–${fmt(compensationExpectedHigh)} mmHg). Compensação respiratória adequada.`;
    }
  } else if (primaryDisorder === 'metabolic_alkalosis') {
    compensationName = 'Compensação da Alcalose Metabólica';
    compensationFormula = 'PaCO₂ esperada = (0,7 × HCO₃⁻) + 20 ± 5';
    const center = 0.7 * safeHco3 + 20;
    compensationExpectedLow = round(center - 5, 1);
    compensationExpectedHigh = round(center + 5, 1);
    compensationUnit = 'mmHg';

    if (safePaco2 < compensationExpectedLow) {
      compensationStatus = 'uncompensated_alkali';
      compensationMessage = `PaCO₂ medida (${fmt(safePaco2)} mmHg) está abaixo da faixa esperada (${fmt(
        compensationExpectedLow
      )}–${fmt(compensationExpectedHigh)} mmHg), indicando alcalose respiratória associada.`;
    } else if (safePaco2 > compensationExpectedHigh) {
      compensationStatus = 'uncompensated_acid';
      compensationMessage = `PaCO₂ medida (${fmt(safePaco2)} mmHg) está acima da faixa esperada (${fmt(
        compensationExpectedLow
      )}–${fmt(compensationExpectedHigh)} mmHg), indicando acidose respiratória associada.`;
    } else {
      compensationStatus = 'compensated';
      compensationMessage = `PaCO₂ medida (${fmt(safePaco2)} mmHg) dentro da faixa esperada (${fmt(
        compensationExpectedLow
      )}–${fmt(compensationExpectedHigh)} mmHg). Compensação respiratória esperada (limite fisiológico usual ~55 mmHg).`;
    }
  } else if (primaryDisorder === 'respiratory_acidosis') {
    const isChronic = chronicity === 'chronic';
    compensationName = isChronic
      ? 'Regra de Boston (Acidose Respiratória Crônica)'
      : 'Regra de Boston (Acidose Respiratória Aguda)';
    compensationFormula = isChronic
      ? 'HCO₃⁻ esperado = 24 + 0,4 × (PaCO₂ − 40) ± 2'
      : 'HCO₃⁻ esperado = 24 + 0,1 × (PaCO₂ − 40) ± 2';
    const center = isChronic ? 24 + 0.4 * (safePaco2 - 40) : 24 + 0.1 * (safePaco2 - 40);
    compensationExpectedLow = round(center - 2, 1);
    compensationExpectedHigh = round(center + 2, 1);
    compensationUnit = 'mEq/L';

    if (safeHco3 < compensationExpectedLow) {
      compensationStatus = 'uncompensated_acid';
      compensationMessage = `HCO₃⁻ medido (${fmt(safeHco3)} mEq/L) está abaixo do esperado (${fmt(
        compensationExpectedLow
      )}–${fmt(compensationExpectedHigh)} mEq/L) para quadro ${
        isChronic ? 'crônico' : 'agudo'
      }, sugerindo acidose metabólica associada ou retenção aguda sobreposta à crônica.`;
    } else if (safeHco3 > compensationExpectedHigh) {
      compensationStatus = 'uncompensated_alkali';
      compensationMessage = `HCO₃⁻ medido (${fmt(safeHco3)} mEq/L) está acima do esperado (${fmt(
        compensationExpectedLow
      )}–${fmt(compensationExpectedHigh)} mEq/L) para quadro ${
        isChronic ? 'crônico' : 'agudo'
      }, sugerindo alcalose metabólica associada ou componente crônico se classificado como agudo.`;
    } else {
      compensationStatus = 'compensated';
      compensationMessage = `HCO₃⁻ medido (${fmt(safeHco3)} mEq/L) compatível com compensação renal esperada (${fmt(
        compensationExpectedLow
      )}–${fmt(compensationExpectedHigh)} mEq/L) no contexto ${isChronic ? 'crônico' : 'agudo'}.`;
    }
  } else if (primaryDisorder === 'respiratory_alkalosis') {
    const isChronic = chronicity === 'chronic';
    compensationName = isChronic
      ? 'Regra de Boston (Alcalose Respiratória Crônica)'
      : 'Regra de Boston (Alcalose Respiratória Aguda)';
    compensationFormula = isChronic
      ? 'HCO₃⁻ esperado = 24 − 0,5 × (40 − PaCO₂) ± 2'
      : 'HCO₃⁻ esperado = 24 − 0,2 × (40 − PaCO₂) ± 2';
    const center = isChronic ? 24 - 0.5 * (40 - safePaco2) : 24 - 0.2 * (40 - safePaco2);
    compensationExpectedLow = round(center - 2, 1);
    compensationExpectedHigh = round(center + 2, 1);
    compensationUnit = 'mEq/L';

    if (safeHco3 < compensationExpectedLow) {
      compensationStatus = 'uncompensated_acid';
      compensationMessage = `HCO₃⁻ medido (${fmt(safeHco3)} mEq/L) está abaixo do esperado (${fmt(
        compensationExpectedLow
      )}–${fmt(compensationExpectedHigh)} mEq/L), sugerindo acidose metabólica associada.`;
    } else if (safeHco3 > compensationExpectedHigh) {
      compensationStatus = 'uncompensated_alkali';
      compensationMessage = `HCO₃⁻ medido (${fmt(safeHco3)} mEq/L) está acima do esperado (${fmt(
        compensationExpectedLow
      )}–${fmt(compensationExpectedHigh)} mEq/L), sugerindo alcalose metabólica associada ou fase aguda.`;
    } else {
      compensationStatus = 'compensated';
      compensationMessage = `HCO₃⁻ medido (${fmt(safeHco3)} mEq/L) dentro da faixa esperada (${fmt(
        compensationExpectedLow
      )}–${fmt(compensationExpectedHigh)} mEq/L) para quadro ${isChronic ? 'crônico' : 'agudo'}.`;
    }
  } else if (primaryDisorder === 'mixed_normal_ph') {
    compensationName = 'Rastreio de Distúrbio Misto (pH normal)';
    compensationFormula = 'Comparação direta de PaCO₂, HCO₃⁻ e Anion Gap corrigido';
    compensationMessage =
      'A fisiologia nunca hipercompensa um distúrbio primário a ponto de normalizar totalmente o pH (exceto raríssima alcalose respiratória crônica leve). Um pH entre 7,35–7,45 com alterações opostas indica distúrbio misto.';
  }

  // 5. Build Headline Diagnosis & Sub-diagnoses
  let headlineDiagnosis = 'Gasometria arterial sem distúrbio ácido-base';
  const subDiagnosticos: string[] = [];
  let tone: Tone = 'normal';

  const hasHiddenMetabolicAlk = agStatus === 'high' && (deltaRatio !== null ? deltaRatio > 2.0 : deltaHco3 !== null && deltaHco3 <= 0);
  const hasConcomitantNagma = agStatus === 'high' && deltaRatio !== null && deltaRatio < 0.8;

  if (primaryDisorder === 'normal') {
    headlineDiagnosis = 'Equilíbrio ácido-base preservado';
    tone = 'normal';
  } else if (primaryDisorder === 'metabolic_acidosis') {
    tone = 'acid';
    if (agStatus === 'high') {
      headlineDiagnosis = 'Acidose Metabólica com Anion Gap Elevado';
      if (agAlbuminMasked) {
        subDiagnosticos.push('AG elevado revelado apenas após correção pela albumina (Fórmula de Figge)');
      }
      if (hasConcomitantNagma) {
        subDiagnosticos.push('Acidose metabólica hiperclorêmica (AG normal) concomitante pela Razão Delta');
      }
      if (hasHiddenMetabolicAlk) {
        subDiagnosticos.push('Alcalose metabólica concomitante sugerida pela Razão Delta (> 2,0)');
      }
    } else if (agStatus === 'normal') {
      headlineDiagnosis = 'Acidose Metabólica Hiperclorêmica (AG Normal)';
    } else if (agStatus === 'low') {
      headlineDiagnosis = 'Acidose Metabólica com Anion Gap Baixo';
    } else {
      headlineDiagnosis = 'Acidose Metabólica';
    }

    if (compensationStatus === 'uncompensated_acid') {
      subDiagnosticos.push('Acidose respiratória associada (PaCO₂ acima da fórmula de Winter)');
    } else if (compensationStatus === 'uncompensated_alkali') {
      subDiagnosticos.push('Alcalose respiratória associada (PaCO₂ abaixo da fórmula de Winter)');
    } else if (compensationStatus === 'compensated') {
      subDiagnosticos.push('Compensação respiratória adequada (Winter)');
    }
  } else if (primaryDisorder === 'metabolic_alkalosis') {
    tone = 'alkali';
    headlineDiagnosis = 'Alcalose Metabólica';
    if (agStatus === 'high') {
      subDiagnosticos.push('Acidose metabólica de AG elevado oculta concomitante (AG corrigido > 12)');
    }
    if (compensationStatus === 'uncompensated_acid') {
      subDiagnosticos.push('Acidose respiratória associada');
    } else if (compensationStatus === 'uncompensated_alkali') {
      subDiagnosticos.push('Alcalose respiratória associada');
    } else if (compensationStatus === 'compensated') {
      subDiagnosticos.push('Compensação respiratória esperada');
    }
  } else if (primaryDisorder === 'respiratory_acidosis') {
    tone = 'acid';
    headlineDiagnosis =
      chronicity === 'chronic' ? 'Acidose Respiratória Crônica' : 'Acidose Respiratória Aguda';
    if (compensationStatus === 'uncompensated_acid') {
      subDiagnosticos.push(
        chronicity === 'chronic'
          ? 'Acidose respiratória crônica agudizada ou acidose metabólica associada'
          : 'Acidose metabólica associada'
      );
    } else if (compensationStatus === 'uncompensated_alkali') {
      subDiagnosticos.push('Alcalose metabólica associada (ou componente crônico se classificado como agudo)');
    } else if (compensationStatus === 'compensated') {
      subDiagnosticos.push('Compensação metabólica esperada (Boston)');
    }
    if (agStatus === 'high') {
      subDiagnosticos.push('Acidose metabólica de AG elevado concomitante (AG corrigido > 12)');
    }
  } else if (primaryDisorder === 'respiratory_alkalosis') {
    tone = 'alkali';
    headlineDiagnosis =
      chronicity === 'chronic' ? 'Alcalose Respiratória Crônica' : 'Alcalose Respiratória Aguda';
    if (compensationStatus === 'uncompensated_acid') {
      subDiagnosticos.push('Acidose metabólica associada');
    } else if (compensationStatus === 'uncompensated_alkali') {
      subDiagnosticos.push('Alcalose metabólica associada');
    } else if (compensationStatus === 'compensated') {
      subDiagnosticos.push('Compensação metabólica esperada (Boston)');
    }
    if (agStatus === 'high') {
      subDiagnosticos.push('Acidose metabólica de AG elevado concomitante (AG corrigido > 12)');
    }
  } else if (primaryDisorder === 'mixed_normal_ph') {
    tone = 'warning';
    if (agStatus === 'high' && hasHiddenMetabolicAlk) {
      headlineDiagnosis = 'Distúrbio Misto: Acidose Metabólica (AG Elevado) + Alcalose Metabólica';
      subDiagnosticos.push('pH mantido próximo ao normal por forças metabólicas opostas');
    } else if (safePaco2 > 45 && safeHco3 > 26) {
      headlineDiagnosis = 'Distúrbio Misto: Acidose Respiratória + Alcalose Metabólica';
    } else if (safePaco2 < 35 && safeHco3 < 22) {
      headlineDiagnosis = 'Distúrbio Misto: Alcalose Respiratória + Acidose Metabólica';
    } else if (agStatus === 'high') {
      headlineDiagnosis = 'Acidose Metabólica de AG Elevado com pH Normal (Distúrbio Misto)';
      subDiagnosticos.push('Investigar alcalose metabólica ou respiratória associada mascarando o pH');
    } else {
      headlineDiagnosis = 'Possível Distúrbio Misto com pH Compensado/Normal';
    }
  } else {
    tone = 'warning';
    headlineDiagnosis = 'Padrão Indeterminado — Revisar Coleta e Valores';
  }

  // 6. Oxygenation, A-a Gradient, P/F & S/F (2024 Global Definition of ARDS)
  const pAo2 = safeFio2Frac * (patm - 47) - safePaco2 / 0.8;
  const aaGradient = pAo2 - pao2;
  const aaExpected = age / 4 + 4;
  const aaElevated = aaGradient > aaExpected;
  const pao2IdealAge = Math.max(60, 109 - 0.43 * age); // Sorbini equation for seated/supine reference
  const pao2Expected = Math.max(60, 104 - 0.27 * age);

  const pfRatio = pao2 / safeFio2Frac;
  const sfEligible = spo2 !== null && spo2 > 0 && spo2 <= 97;
  const sfRatio = spo2 !== null && spo2 > 0 ? spo2 / safeFio2Frac : null;

  let ardsCategory: 'normal' | 'mild_hypoxemia' | 'mild' | 'moderate' | 'severe' = 'normal';
  let ardsLabel = 'Troca gasosa preservada (P/F > 300)';
  let hypoxemiaLabel = 'Normoxemia';

  if (pao2 < 60) {
    hypoxemiaLabel = 'Hipoxemia grave (PaO₂ < 60 mmHg)';
  } else if (pao2 < 80) {
    hypoxemiaLabel = 'Hipoxemia leve a moderada (PaO₂ 60–79 mmHg)';
  } else if (pao2 > 110 && fio2 <= 21) {
    hypoxemiaLabel = 'Hiperventilação / PaO₂ acima do usual em ar ambiente';
  } else if (pao2 > 120 && fio2 > 21) {
    hypoxemiaLabel = 'Hiperoxemia (considerar titulação de FiO₂)';
  }

  if (pfRatio <= 100) {
    ardsCategory = 'severe';
    ardsLabel = 'Faixa de SDRA Grave (P/F ≤ 100)';
  } else if (pfRatio <= 200) {
    ardsCategory = 'moderate';
    ardsLabel = 'Faixa de SDRA Moderada (P/F 100–200)';
  } else if (pfRatio <= 300) {
    ardsCategory = 'mild';
    ardsLabel = 'Faixa de SDRA Leve (P/F 200–300)';
  } else if (pao2 < 80) {
    ardsCategory = 'mild_hypoxemia';
    ardsLabel = 'Hipoxemia sem critério de SDRA (P/F > 300)';
  }

  const oxygenationCauses: string[] = [];
  if (pao2 < 80 || aaElevated) {
    if (aaElevated) {
      oxygenationCauses.push(
        'Gradiente A-a elevado sugere distúrbio V/Q (TEP, pneumonia, asma/DPOC), shunt intrapulmonar (SDRA, atelectasia, edema agudo) ou alteração de difusão.'
      );
      if (fio2 > 21) {
        oxygenationCauses.push(
          'Atenção: em FiO₂ > 21%, o gradiente A-a aumenta fisiologicamente; valorize principalmente a relação P/F e a S/F.'
        );
      }
    } else if (safePaco2 > 45) {
      oxygenationCauses.push(
        'Hipoxemia com gradiente A-a normal é compatível com hipoventilação alveolar pura (ex.: intoxicação por opioides/sedativos, doença neuromuscular).'
      );
    } else if (patm < 700) {
      oxygenationCauses.push(
        'Gradiente A-a normal em baixa pressão barométrica sugere hipoxemia por altitude.'
      );
    }
  } else {
    oxygenationCauses.push('Oxigenação alveolar e transferência gasosa compatíveis com a normalidade para a idade.');
  }

  // 7. Optional markers (Potassium pH correction & Lactate Sepsis-3)
  const potassiumCorrected =
    k !== null && Number.isFinite(k) ? k - ((7.4 - ph) / 0.1) * 0.6 : null;
  const lactateHigh = lactate !== null && lactate > 2.0;
  const lactateSepsisAlert = lactate !== null && lactate > 2.0;

  // 8. Differential Causes & Clinical Pearls
  const showGoldmark = agStatus === 'high';
  const differentialCauses: string[] = [];
  const clinicalPearls: string[] = [];

  if (primaryDisorder === 'metabolic_acidosis' && agStatus === 'normal') {
    differentialCauses.push(
      'Perdas gastrointestinais de bicarbonato (diarreia aguda/crônica, fístulas pancreáticas ou biliares).',
      'Perdas renais (acidose tubular renal tipos 1, 2 ou 4).',
      'Infusão excessiva de solução salina a 0,9% (acidose hiperclorêmica dilucional).',
      'Uso de inibidores da anidrase carbônica (acetazolamida) ou ureterossigmoidostomia.'
    );
  } else if (primaryDisorder === 'metabolic_alkalosis') {
    differentialCauses.push(
      'Cloro-responsiva (Cl⁻ urinário < 20 mEq/L): vômitos, drenagem por SNG, uso de diuréticos de alça/tiazídicos, contração de volume.',
      'Cloro-resistente (Cl⁻ urinário > 20 mEq/L): hiperaldosteronismo primário, síndrome de Cushing, hipocalemia grave, estenose de artéria renal.'
    );
  } else if (primaryDisorder === 'respiratory_acidosis') {
    differentialCauses.push(
      'Depressão do SNC (opioides, benzodiazepínicos, TCE, AVC de tronco).',
      'Fadiga muscular / neuromuscular (Guillain-Barré, miastenia gravis, distúrbios eletrolíticos graves).',
      'Obstrução de vias aéreas e doença parenquimatosa (DPOC exacerbado, asma grave, SDRA avançada).'
    );
  } else if (primaryDisorder === 'respiratory_alkalosis') {
    differentialCauses.push(
      'Hipoxemia e eventos pulmonares (TEP, pneumonia, edema pulmonar inicial, asma leve).',
      'Estímulo central (sepse precoce, dor, ansiedade, gestação, insuficiência hepática).',
      'Intoxicação precoce por salicilatos ou hiperventilação mecânica excessiva.'
    );
  } else if (primaryDisorder === 'mixed_normal_ph') {
    differentialCauses.push(
      'Sepse associada a vômitos ou uso prévio de diuréticos.',
      'Cetoacidose diabética concomitante com vômitos incoercíveis.',
      'Intoxicação por salicilatos (acidose metabólica AG elevado + alcalose respiratória primária).',
      'DPOC crônico em uso de diurético de alça ou corticoide.'
    );
  }

  if (agAlbuminMasked) {
    clinicalPearls.push(
      `Hipoalbuminemia mascarou o AG: sem Figge o valor era ${fmt(agMeasured ?? 0)} mEq/L (aparentemente normal), mas corrigido sobe para ${fmt(agCorrected ?? 0)} mEq/L.`
    );
  }

  if (lactateSepsisAlert) {
    clinicalPearls.push(
      `Lactato elevado (${fmt(lactate ?? 0)} mmol/L): valores > 2,0 mmol/L atendem ao critério bioquímico de alerta do Sepsis-3 quando há suspeita de infecção/hipoperfusão.`
    );
  }

  if (potassiumCorrected !== null && Math.abs(7.4 - ph) >= 0.05) {
    clinicalPearls.push(
      `Potássio estimado corrigido para pH 7,40: ${fmt(potassiumCorrected)} mEq/L (estimativa educacional: ~0,6 mEq/L por 0,1 unidade de pH; mais acentuada em acidoses inorgânicas).`
    );
  }

  if (sfEligible && sfRatio !== null) {
    clinicalPearls.push(
      `Razão S/F (Definição Global SDRA 2024): ${fmt(sfRatio, 0)} (elegível pois SpO₂ ≤ 97%). Limiares: leve 235–315 · moderada 148–235 · grave ≤ 148.`
    );
  } else if (spo2 !== null && spo2 > 97) {
    clinicalPearls.push(
      'SpO₂ > 97%: pela Definição Global de SDRA 2024, a razão S/F perde confiabilidade na parte plana da curva de dissociação da oxi-hemoglobina; utilize a razão P/F.'
    );
  }

  if (!isConsistent) {
    clinicalPearls.push(
      'Divergência matemática detectada entre pH, PaCO₂ e HCO₃⁻ (Kassirer-Bleich). Verifique se houve bolhas de ar na seringa, atraso no processamento, amostra venosa ou erro de digitação.'
    );
  }

  // 9. Build Step-by-Step Reasoning Array
  const steps: ReasoningStep[] = [
    {
      number: '01',
      title: 'Consistência Interna (Kassirer-Bleich)',
      summary: isConsistent
        ? 'Amostra matematicamente coerente'
        : 'Alerta de inconsistência analítica',
      tone: isConsistent ? 'normal' : 'warning',
      formula: '[H⁺] = 24 × (PaCO₂ ÷ HCO₃⁻)',
      calculation: `24 × (${fmt(safePaco2)} ÷ ${fmt(safeHco3)}) = ${fmt(hCalculated)} nEq/L`,
      expectedRange: `[H⁺] pelo pH medido: ${fmt(hMeasured)} nEq/L (tolerância ±5 nEq/L)`,
      measuredValue: `pH calc. ${fmt(phCalculated, 2)} vs medido ${fmt(ph, 2)}`,
      details: [
        isConsistent
          ? `Diferença absoluta de ${fmt(consistencyDiffH)} nEq/L (ΔpH = ${fmt(consistencyDiffPh, 2)}). Os valores são internamente válidos segundo Henderson-Hasselbalch.`
          : `Diferença de ${fmt(consistencyDiffH)} nEq/L (ΔpH = ${fmt(consistencyDiffPh, 2)}), acima do limite aceitável. Confirme coleta arterial sem bolhas e dados digitados.`,
      ],
    },
    {
      number: '02',
      title: 'Estado do pH e Distúrbio Primário',
      summary: `${acidBaseLabel} · ${headlineDiagnosis}`,
      tone,
      measuredValue: `pH ${fmt(ph, 2)} · PaCO₂ ${fmt(safePaco2)} · HCO₃⁻ ${fmt(safeHco3)}`,
      expectedRange: 'pH 7,35–7,45 · PaCO₂ 35–45 mmHg · HCO₃⁻ 22–26 mEq/L',
      details: [
        acidBaseStatus === 'acidemia'
          ? 'pH abaixo de 7,35 define acidemia. Avalia-se qual eixo (PaCO₂ alta ou HCO₃⁻ baixo) explica a queda do pH.'
          : acidBaseStatus === 'alkalemia'
          ? 'pH acima de 7,45 define alcalemia. Avalia-se qual eixo (PaCO₂ baixa ou HCO₃⁻ alto) explica a elevação do pH.'
          : 'pH dentro de 7,35–7,45 não exclui distúrbios mistos ou acidose de Anion Gap elevado compensada.',
        ...subDiagnosticos,
      ],
    },
    {
      number: '03',
      title: 'Avaliação da Compensação Fisiológica',
      summary:
        compensationStatus === 'compensated'
          ? 'Compensação esperada adequada'
          : primaryDisorder === 'indeterminate'
          ? 'Não avaliável'
          : primaryDisorder === 'mixed_normal_ph'
          ? 'Distúrbio misto'
          : compensationStatus === 'na'
          ? 'Sem compensação necessária'
          : 'Distúrbio secundário identificado',
      tone:
        primaryDisorder === 'indeterminate' || primaryDisorder === 'mixed_normal_ph'
          ? 'warning'
          : compensationStatus === 'compensated' || compensationStatus === 'na'
          ? 'normal'
          : compensationStatus === 'uncompensated_acid'
          ? 'acid'
          : 'alkali',
      formula: compensationFormula !== '—' ? `${compensationName}: ${compensationFormula}` : undefined,
      expectedRange:
        compensationExpectedLow !== null && compensationExpectedHigh !== null && compensationUnit
          ? `${fmt(compensationExpectedLow)} – ${fmt(compensationExpectedHigh)} ${compensationUnit}`
          : undefined,
      measuredValue:
        compensationUnit === 'mmHg'
          ? `PaCO₂: ${fmt(safePaco2)} mmHg`
          : compensationUnit === 'mEq/L'
          ? `HCO₃⁻: ${fmt(safeHco3)} mEq/L`
          : undefined,
      details: [compensationMessage],
    },
    {
      number: '04',
      title: 'Anion Gap (Figge) e Razão Delta',
      summary:
        agCorrected === null
          ? 'Eletrólitos desativados'
          : agStatus === 'high'
          ? agAlbuminMasked
            ? `AG corrigido elevado oculto (${fmt(agCorrected)} mEq/L)`
            : `AG corrigido elevado (${fmt(agCorrected)} mEq/L)`
          : agStatus === 'low'
          ? `AG corrigido reduzido (${fmt(agCorrected)} mEq/L)`
          : `AG corrigido normal (${fmt(agCorrected)} mEq/L)`,
      tone: agStatus === 'high' ? 'acid' : agStatus === 'low' ? 'warning' : 'normal',
      formula:
        agCorrected !== null
          ? 'AGc = [Na⁺ − (Cl⁻ + HCO₃⁻)] + 2,5 × (4,0 − Albumina)'
          : undefined,
      calculation:
        agCorrected !== null && agMeasured !== null
          ? `[${fmt(na, 0)} − (${fmt(cl, 0)} + ${fmt(safeHco3)})] + 2,5 × (4,0 − ${fmt(albumin)}) = ${fmt(agMeasured)} + ${fmt(2.5 * (4 - albumin))} = ${fmt(agCorrected)}`
          : undefined,
      expectedRange: agCorrected !== null ? 'AG normal: 8 – 12 mEq/L' : undefined,
      measuredValue:
        deltaRatio !== null
          ? `ΔAG/ΔHCO₃⁻ = ${fmt(deltaRatio, 2)}`
          : deltaGap !== null
          ? `HCO₃⁻ corrigido = ${fmt(deltaGap)} mEq/L`
          : undefined,
      details:
        agCorrected === null
          ? ['Ative o painel de eletrólitos e albumina à esquerda para calcular Anion Gap, correção de Figge e Razão Delta.']
          : [
              agAlbuminMasked
                ? `O AG não corrigido era ${fmt(agMeasured ?? 0)} mEq/L (aparentemente normal). Pela correção de Figge, subiu para ${fmt(agCorrected)} mEq/L.`
                : `AG não corrigido: ${fmt(agMeasured ?? 0)} mEq/L · AG corrigido pela albumina (${fmt(albumin)} g/dL): ${fmt(agCorrected)} mEq/L.`,
              ...(deltaInterpretation ? [deltaInterpretation] : []),
              ...(deltaGap !== null
                ? [
                    `Delta Gap (HCO₃⁻ corrigido): ${fmt(deltaGap)} mEq/L (ref. 22–26 mEq/L; < 22 sugere acidose hiperclorêmica adicional; > 26 sugere alcalose metabólica adicional).`,
                  ]
                : []),
            ],
    },
    {
      number: '05',
      title: 'Oxigenação, Gradiente A-a e SDRA 2024',
      summary: `${hypoxemiaLabel} · ${ardsLabel}`,
      tone:
        ardsCategory === 'severe' || pao2 < 60
          ? 'acid'
          : ardsCategory === 'moderate' || ardsCategory === 'mild' || aaElevated
          ? 'warning'
          : 'normal',
      formula: 'PAO₂ = FiO₂ × (Patm − 47) − (PaCO₂ ÷ 0,8) · A-a = PAO₂ − PaO₂',
      calculation: `PAO₂ = ${fmt(safeFio2Frac, 2)} × (${patm} − 47) − (${fmt(safePaco2)} ÷ 0,8) = ${fmt(pAo2)} mmHg`,
      expectedRange: `A-a esperado pela idade (${age}a): ≤ ${fmt(aaExpected)} mmHg`,
      measuredValue: `P/F = ${fmt(pfRatio, 0)} · A-a = ${fmt(aaGradient)} mmHg`,
      details: oxygenationCauses,
    },
  ];

  return {
    acidBaseStatus,
    acidBaseLabel,
    primaryDisorder,
    headlineDiagnosis,
    subDiagnosticos,
    tone,
    hMeasured,
    hCalculated,
    phCalculated,
    consistencyDiffH,
    consistencyDiffPh,
    isConsistent,
    compensationName,
    compensationFormula,
    compensationExpectedLow,
    compensationExpectedHigh,
    compensationUnit,
    compensationStatus,
    compensationMessage,
    agMeasured,
    agCorrected,
    agStatus,
    agAlbuminMasked,
    deltaAg,
    deltaHco3,
    deltaRatio,
    deltaGap,
    deltaInterpretation,
    pao2Expected,
    pao2IdealAge,
    pAo2,
    aaGradient,
    aaExpected,
    aaElevated,
    pfRatio,
    sfRatio,
    sfEligible,
    ardsCategory,
    ardsLabel,
    hypoxemiaLabel,
    oxygenationCauses,
    potassiumCorrected,
    lactateHigh,
    lactateSepsisAlert,
    showGoldmark,
    differentialCauses,
    clinicalPearls,
    steps,
  };
}

export function generateClinicalReportText(input: ABGInput, result: ABGInterpretation): string {
  const lines: string[] = [
    '=== LAUDO ESTRUTURADO — GASOMETRIA ARTERIAL (GasEasy) ===',
    `pH: ${fmt(input.ph, 2)} | PaCO2: ${fmt(input.paco2)} mmHg | HCO3-: ${fmt(input.hco3)} mEq/L | BE: ${
      input.be !== null ? fmt(input.be) : '—'
    }`,
    `PaO2: ${fmt(input.pao2)} mmHg | FiO2: ${fmt(input.fio2, 0)}% | SpO2: ${
      input.spo2 !== null ? `${fmt(input.spo2, 0)}%` : '—'
    } | Idade: ${input.age} anos`,
  ];

  if (input.useElectrolytes) {
    lines.push(
      `Na+: ${fmt(input.na, 0)} | Cl-: ${fmt(input.cl, 0)} | K+: ${
        input.k !== null ? fmt(input.k) : '—'
      } | Albumina: ${fmt(input.albumin)} g/dL | Lactato: ${
        input.lactate !== null ? `${fmt(input.lactate)} mmol/L` : '—'
      }`
    );
  }

  lines.push('');
  lines.push(`DIAGNÓSTICO PRINCIPAL: ${result.headlineDiagnosis}`);
  if (result.subDiagnosticos.length > 0) {
    lines.push(`ACHADOS ASSOCIADOS: ${result.subDiagnosticos.join('; ')}`);
  }
  lines.push(
    `CONSISTÊNCIA (Kassirer-Bleich): ${
      result.isConsistent ? 'Coerente' : 'ALERTA — divergência analítica'
    } ([H+] medido ${fmt(result.hMeasured)} vs calc. ${fmt(result.hCalculated)} nEq/L)`
  );

  if (result.compensationExpectedLow !== null && result.compensationExpectedHigh !== null) {
    lines.push(
      `COMPENSAÇÃO (${result.compensationName}): esperado ${fmt(result.compensationExpectedLow)}–${fmt(
        result.compensationExpectedHigh
      )} ${result.compensationUnit} — ${result.compensationMessage}`
    );
  }

  if (result.agCorrected !== null) {
    lines.push(
      `ANION GAP: medido ${fmt(result.agMeasured ?? 0)} mEq/L | corrigido (Figge) ${fmt(
        result.agCorrected
      )} mEq/L${result.deltaRatio !== null ? ` | Razão Delta: ${fmt(result.deltaRatio, 2)}` : ''}`
    );
  }

  lines.push(
    `OXIGENAÇÃO: P/F = ${fmt(result.pfRatio, 0)} mmHg (${result.ardsLabel}) | Gradiente A-a = ${fmt(
      result.aaGradient
    )} mmHg (esperado ≤ ${fmt(result.aaExpected)} mmHg)`
  );
  if (result.sfEligible && result.sfRatio !== null) {
    lines.push(`RAZÃO S/F (SDRA 2024): ${fmt(result.sfRatio, 0)}`);
  }
  lines.push('');
  lines.push('Nota: Apoio educacional e à decisão clínica. Sempre correlacionar com o quadro do paciente.');

  return lines.join('\n');
}
