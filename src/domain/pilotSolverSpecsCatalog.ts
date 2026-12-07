// AGPL-3.0-only - Clean-room Official Pilot Declarative Solver Specifications Catalog (Etapa 0 R0).
// Pure deterministic TypeScript: zero node:* imports, zero host globals, zero any, browser + Node 22 safe.

import type { DeclarativeSolverSpec } from './solverCartridgeHostEngine.ts';

const STREETER_PHELPS_SOLVER_SPEC: DeclarativeSolverSpec = Object.freeze({
  solverId: 'solver.hydro.streeter-phelps.v1',
  slug: 'streeter-phelps-od-dbo',
  version: '1.0.0',
  sectorCode: 'sanitation_water_eta_ete',
  categoryPtBr: 'Recursos Hídricos e Efluentes',
  titlePtBr: 'Curva de Depleção de OD de Streeter-Phelps (Mistura Rio + Efluente)',
  summaryPtBr:
    'Balanço de massa na zona de mistura rio-efluente, déficit crítico (incluindo rios lentos com k2 < k1), distância crítica e oxigênio dissolvido mínimo frente ao piso CONAMA 357/2005.',
  primaryNormCitation:
    'CONAMA 357/2005 Art. 15 (OD >= 5,0 mg/L Classe 2) · CONAMA 430/2011 · Streeter & Phelps (1925) · Von Sperling (2014)',
  provenanceTier: 'CHECKED',
  formulaPlainText:
    'DBO0 = (Qr*DBOr + Qe*DBOe)/(Qr+Qe); OD0 = (Qr*ODr + Qe*ODe)/(Qr+Qe); D0 = ODsat - OD0; D(t) = [k1*DBO0/(k2-k1)]*(exp(-k1*t) - exp(-k2*t)) + D0*exp(-k2*t); OD(x) = ODsat - D(x/v)',
  inputs: Object.freeze([
    Object.freeze({
      key: 'Qr',
      labelPtBr: 'Vazão do Rio a Montante (Qr)',
      quantityKind: 'volumetric_flow',
      canonicalUnit: 'm3/s',
      allowedUnits: Object.freeze(['m3/s', 'L/s', 'm3/h', 'm3/d']),
      minPhysicalValue: 0,
      uncertaintyDefaultCvPct: 12,
      demoValue: 4.0,
      demoUnit: 'm3/s',
      hydrationHint: Object.freeze({ attributeKeys: Object.freeze(['riverFlowM3s', 'flowM3s']) }),
    }),
    Object.freeze({
      key: 'ODr',
      labelPtBr: 'OD do Rio a Montante (ODr)',
      quantityKind: 'mass_concentration',
      canonicalUnit: 'mg/L',
      allowedUnits: Object.freeze(['mg/L', 'g/m3', 'ug/L']),
      minPhysicalValue: 0,
      maxPhysicalValue: 25,
      allowLeftCensoredQualifier: true,
      defaultCensoredThresholdLimit: 0.5,
      uncertaintyDefaultCvPct: 8,
      demoValue: 7.5,
      demoUnit: 'mg/L',
      hydrationHint: Object.freeze({
        substanceKeys: Object.freeze(['dissolved_oxygen', 'od', 'do']),
      }),
    }),
    Object.freeze({
      key: 'DBOr',
      labelPtBr: 'DBO Última do Rio a Montante (DBOr)',
      quantityKind: 'mass_concentration',
      canonicalUnit: 'mg/L',
      allowedUnits: Object.freeze(['mg/L', 'g/m3', 'ug/L']),
      minPhysicalValue: 0,
      allowLeftCensoredQualifier: true,
      defaultCensoredThresholdLimit: 2.0,
      uncertaintyDefaultCvPct: 15,
      demoValue: 3.0,
      demoUnit: 'mg/L',
      hydrationHint: Object.freeze({ substanceKeys: Object.freeze(['bod', 'dbo', 'dbo5']) }),
    }),
    Object.freeze({
      key: 'Qe',
      labelPtBr: 'Vazão do Efluente Lançado (Qe)',
      quantityKind: 'volumetric_flow',
      canonicalUnit: 'm3/s',
      allowedUnits: Object.freeze(['m3/s', 'L/s', 'm3/h', 'm3/d']),
      minPhysicalValue: 0,
      uncertaintyDefaultCvPct: 10,
      demoValue: 1.0,
      demoUnit: 'm3/s',
      hydrationHint: Object.freeze({ attributeKeys: Object.freeze(['effluentFlowM3s']) }),
    }),
    Object.freeze({
      key: 'ODe',
      labelPtBr: 'OD no Efluente (ODe)',
      quantityKind: 'mass_concentration',
      canonicalUnit: 'mg/L',
      allowedUnits: Object.freeze(['mg/L', 'g/m3', 'ug/L']),
      minPhysicalValue: 0,
      maxPhysicalValue: 25,
      allowLeftCensoredQualifier: true,
      defaultCensoredThresholdLimit: 0.5,
      uncertaintyDefaultCvPct: 15,
      demoValue: 2.0,
      demoUnit: 'mg/L',
    }),
    Object.freeze({
      key: 'DBOe',
      labelPtBr: 'DBO Última do Efluente (DBOe)',
      quantityKind: 'mass_concentration',
      canonicalUnit: 'mg/L',
      allowedUnits: Object.freeze(['mg/L', 'g/m3', 'ug/L']),
      minPhysicalValue: 0,
      allowLeftCensoredQualifier: true,
      defaultCensoredThresholdLimit: 5.0,
      uncertaintyDefaultCvPct: 20,
      demoValue: 103.0,
      demoUnit: 'mg/L',
    }),
    Object.freeze({
      key: 'k1',
      labelPtBr: 'Coeficiente de Desoxigenação (k1)',
      quantityKind: 'first_order_rate',
      canonicalUnit: '1/d',
      allowedUnits: Object.freeze(['1/d', '1/h', '1/s']),
      minPhysicalValue: 1e-6,
      maxPhysicalValue: 20,
      uncertaintyDefaultCvPct: 20,
      demoValue: 0.23,
      demoUnit: '1/d',
    }),
    Object.freeze({
      key: 'k2',
      labelPtBr: 'Coeficiente de Reaeração Atmosférica (k2)',
      quantityKind: 'first_order_rate',
      canonicalUnit: '1/d',
      allowedUnits: Object.freeze(['1/d', '1/h', '1/s']),
      minPhysicalValue: 1e-6,
      maxPhysicalValue: 50,
      uncertaintyDefaultCvPct: 20,
      demoValue: 0.46,
      demoUnit: '1/d',
    }),
    Object.freeze({
      key: 'ODsat',
      labelPtBr: 'OD de Saturação (ODsat)',
      quantityKind: 'mass_concentration',
      canonicalUnit: 'mg/L',
      allowedUnits: Object.freeze(['mg/L', 'g/m3']),
      minPhysicalValue: 1.0,
      maxPhysicalValue: 25,
      uncertaintyDefaultCvPct: 5,
      demoValue: 8.5,
      demoUnit: 'mg/L',
    }),
    Object.freeze({
      key: 'v',
      labelPtBr: 'Velocidade Média do Rio (v)',
      quantityKind: 'velocity',
      canonicalUnit: 'm/s',
      allowedUnits: Object.freeze(['m/s', 'm/d', 'cm/s']),
      minPhysicalValue: 1e-4,
      maxPhysicalValue: 15,
      uncertaintyDefaultCvPct: 12,
      demoValue: 0.25,
      demoUnit: 'm/s',
    }),
    Object.freeze({
      key: 'x',
      labelPtBr: 'Distância a Jusante do Lançamento (x)',
      quantityKind: 'length',
      canonicalUnit: 'km',
      allowedUnits: Object.freeze(['km', 'm']),
      minPhysicalValue: 0,
      uncertaintyDefaultCvPct: 5,
      demoValue: 43.2,
      demoUnit: 'km',
    }),
  ]),
  outputs: Object.freeze([
    Object.freeze({
      key: 'DBO0',
      labelPtBr: 'DBO de Mistura (DBO0)',
      unit: 'mg/L',
      precisionDecimals: 4,
    }),
    Object.freeze({
      key: 'D0',
      labelPtBr: 'Déficit Inicial de OD (D0)',
      unit: 'mg/L',
      precisionDecimals: 4,
    }),
    Object.freeze({
      key: 'tc',
      labelPtBr: 'Tempo Crítico (tc)',
      unit: 'd',
      precisionDecimals: 4,
    }),
    Object.freeze({
      key: 'xc',
      labelPtBr: 'Distância Crítica (xc)',
      unit: 'km',
      precisionDecimals: 4,
    }),
    Object.freeze({
      key: 'Dc',
      labelPtBr: 'Déficit Crítico Máximo (Dc)',
      unit: 'mg/L',
      precisionDecimals: 4,
    }),
    Object.freeze({
      key: 'ODmin',
      labelPtBr: 'OD Mínimo Crítico (ODmin)',
      unit: 'mg/L',
      normativeLimitMin: 5.0,
      precisionDecimals: 4,
    }),
    Object.freeze({
      key: 'ODx',
      labelPtBr: 'OD na Distância x (OD(x))',
      unit: 'mg/L',
      normativeLimitMin: 5.0,
      precisionDecimals: 4,
    }),
  ]),
  goldenBenchmarks: Object.freeze([
    Object.freeze({
      caseId: 'sp-von-sperling-class2',
      sourceRef:
        'Streeter & Phelps (1925) Public Health Bulletin 146 · Von Sperling (2014) Cap. 4 (k2 > k1)',
      inputs: Object.freeze({
        Qr: { value: 4.0, unit: 'm3/s' },
        ODr: { value: 7.5, unit: 'mg/L' },
        DBOr: { value: 3.0, unit: 'mg/L' },
        Qe: { value: 1000, unit: 'L/s' },
        ODe: { value: 2.0, unit: 'mg/L' },
        DBOe: { value: 103.0, unit: 'mg/L' },
        k1: { value: 0.23, unit: '1/d' },
        k2: { value: 0.46, unit: '1/d' },
        ODsat: { value: 8.5, unit: 'mg/L' },
        v: { value: 0.25, unit: 'm/s' },
        x: { value: 43200, unit: 'm' },
      }),
      expectedOutputs: Object.freeze({
        DBO0: 23.0,
        D0: 2.1,
        tc: Math.log1p(18.8 / 23) / 0.23,
        xc: (21.6 * Math.log1p(18.8 / 23)) / 0.23,
        Dc: 264.5 / 41.8,
        ODmin: 8.5 - 264.5 / 41.8,
        ODx: 8.5 - (-23 * Math.expm1(-0.46) * Math.exp(-0.46) + 2.1 * Math.exp(-0.92)),
      }),
      relativeTolerance: 1e-12,
    }),
    Object.freeze({
      caseId: 'sp-slow-river-k2-less-than-k1',
      sourceRef:
        'Streeter & Phelps (1925) · Regime lótico lento (k2 = 0,20 d^-1 < k1 = 0,40 d^-1)',
      inputs: Object.freeze({
        Qr: { value: 3.0, unit: 'm3/s' },
        ODr: { value: 7.0, unit: 'mg/L' },
        DBOr: { value: 2.0, unit: 'mg/L' },
        Qe: { value: 1.0, unit: 'm3/s' },
        ODe: { value: 3.0, unit: 'mg/L' },
        DBOe: { value: 54.0, unit: 'mg/L' },
        k1: { value: 0.4, unit: '1/d' },
        k2: { value: 0.2, unit: '1/d' },
        ODsat: { value: 8.0, unit: 'mg/L' },
        v: { value: 0.1, unit: 'm/s' },
        x: { value: 17.28, unit: 'km' },
      }),
      // Qmix = 4, DBO0 = 15 mg/L, OD0 = 6 mg/L, D0 = 2 mg/L, k1*DBO0 = 6, k2*D0 = 0.4
      // logArgMinus1 = (-0.2 * 5.6) / (0.16 * 15) = -1.12 / 2.4 = -7/15 -> 1 + delta = 8/15
      // tc = log1p(-7/15) / (-0.2) = ln(15/8) / 0.2 > 0; DcRaw = (0.4*15/0.2)*exp(-0.4*tc) = 30*(8/15)^2 = 128/15 > 8 -> Dc = 8, ODmin = 0!
      expectedOutputs: Object.freeze({
        DBO0: 15.0,
        D0: 2.0,
        tc: Math.log1p(-7 / 15) / -0.2,
        xc: (8.64 * Math.log1p(-7 / 15)) / -0.2,
        Dc: 8.0,
        ODmin: 0.0,
        ODx: 8.0 - (6.0 * ((-Math.expm1(0.4) / -0.2) * Math.exp(-0.8)) + 2.0 * Math.exp(-0.4)),
      }),
      relativeTolerance: 1e-12,
    }),
  ]),
  computeCanonical: (vals: Readonly<Record<string, number>>) => {
    const Qr = vals['Qr'] ?? 0;
    const ODr = vals['ODr'] ?? 0;
    const DBOr = vals['DBOr'] ?? 0;
    const Qe = vals['Qe'] ?? 0;
    const ODe = vals['ODe'] ?? 0;
    const DBOe = vals['DBOe'] ?? 0;
    const k1 = vals['k1'] ?? 0.23;
    const k2 = vals['k2'] ?? 0.46;
    const ODsat = vals['ODsat'] ?? 8.5;
    const v = vals['v'] ?? 0.25;
    const x = vals['x'] ?? 0;

    const Qmix = Qr + Qe;
    const positiveTotalFlow = Qmix > 0;
    const odWithinSatInputs = ODr <= ODsat && ODe <= ODsat;

    const OD0 = positiveTotalFlow ? (Qr * ODr + Qe * ODe) / Qmix : 0;
    const DBO0 = positiveTotalFlow ? (Qr * DBOr + Qe * DBOe) / Qmix : 0;
    const massBalResidual = Math.abs(Qr * DBOr + Qe * DBOe - Qmix * DBO0);
    const massBalScale = Math.max(1, Qmix * DBO0);
    const massBalPassed = positiveTotalFlow && massBalResidual <= 1e-9 * massBalScale;

    const D0 = Math.max(0, ODsat - OD0);
    const vKmDay = v * 86.4;
    const tDays = vKmDay > 0 ? x / vKmDay : 0;

    let tc = 0;
    let DcRaw = D0;
    const isDegenerate = Math.abs(k2 - k1) <= 1e-7 * Math.max(k1, k2);

    if (DBO0 > 0 && k1 > 0 && k2 > 0) {
      if (isDegenerate) {
        const tcCand = (1 / k1) * (1 - D0 / DBO0);
        if (tcCand > 0) {
          tc = tcCand;
          DcRaw = (k1 * DBO0 * tc + D0) * Math.exp(-k1 * tc);
        }
      } else {
        const logArgMinus1 = ((k2 - k1) * (k1 * DBO0 - k2 * D0)) / (k1 * k1 * DBO0);
        if (logArgMinus1 > -1) {
          const tcCand = Math.log1p(logArgMinus1) / (k2 - k1);
          if (tcCand > 0) {
            tc = tcCand;
            DcRaw = ((k1 * DBO0) / k2) * Math.exp(-k1 * tc);
          }
        }
      }
    }

    const xc = vKmDay * tc;
    const Dc = Math.min(ODsat, Math.max(0, DcRaw));
    const ODmin = Math.max(0, Math.min(ODsat, ODsat - Dc));

    const deltaKt = (k2 - k1) * tDays;
    const expm1Kernel =
      Math.abs(deltaKt) <= 1e-9
        ? tDays * Math.exp(-k1 * tDays)
        : (-Math.expm1(-deltaKt) / (k2 - k1)) * Math.exp(-k1 * tDays);
    const DxRaw = k1 * DBO0 * expm1Kernel + D0 * Math.exp(-k2 * tDays);
    const Dx = Math.min(ODsat, Math.max(0, DxRaw));
    const ODx = Math.max(0, Math.min(ODsat, ODsat - Dx));

    const odPhysicalBoundsPassed =
      ODmin >= 0 && ODmin <= ODsat && ODx >= 0 && ODx <= ODsat;
    const odMinGlobalPassed = ODmin <= ODx + 1e-9;

    return {
      outputs: { DBO0, D0, tc, xc, Dc, ODmin, ODx },
      equationStepsPtBr: [
        `[MISTURA] Q_mix = ${Qr} + ${Qe} = ${Qmix} m3/s; DBO0 = ${DBO0.toFixed(4)} mg/L; OD0 = ${OD0.toFixed(4)} mg/L; D0 = ${D0.toFixed(4)} mg/L`,
        `[PONTO CRÍTICO] v = ${vKmDay.toFixed(4)} km/d; tc = ${tc.toFixed(4)} d; xc = ${xc.toFixed(4)} km; Dc = ${Dc.toFixed(4)} mg/L; ODmin = ${ODmin.toFixed(4)} mg/L`,
        `[PERFIL x=${x} km] t = ${tDays.toFixed(4)} d; D(x) = ${Dx.toFixed(4)} mg/L; OD(x) = ${ODx.toFixed(4)} mg/L`,
      ],
      invariantChecks: [
        {
          id: 'INV-SP-POSITIVE-FLOW',
          descriptionPtBr: 'Vazão total de mistura estritamente positiva (Qr + Qe > 0).',
          passed: positiveTotalFlow,
        },
        {
          id: 'INV-SP-MASS-BALANCE',
          descriptionPtBr: 'Conservação exata de carga mássica na mistura rio + efluente.',
          passed: massBalPassed,
        },
        {
          id: 'INV-SP-INPUT-OD-SAT',
          descriptionPtBr:
            'Concentrações de entrada de OD não excedem ODsat (0 <= ODr, ODe <= ODsat).',
          passed: odWithinSatInputs,
        },
        {
          id: 'INV-SP-OD-BOUNDS',
          descriptionPtBr: 'Oxigênio dissolvido fisicamente limitado em [0, ODsat].',
          passed: odPhysicalBoundsPassed,
        },
        {
          id: 'INV-SP-ODMIN-GLOBAL',
          descriptionPtBr:
            'Mínimo global da curva de depleção consistente (ODmin <= OD(x) para todo x >= 0).',
          passed: odMinGlobalPassed,
        },
      ],
      domainClassificationPtBr:
        ODmin < 5.0
          ? 'Atenção Normativa: ODmin abaixo de 5,0 mg/L (CONAMA 357/2005 Classe 2)'
          : 'Conforme: ODmin atende ao piso de 5,0 mg/L (CONAMA 357/2005 Classe 2)',
    };
  },
});

const ACID_MINE_DRAINAGE_ABA_SPEC: DeclarativeSolverSpec = Object.freeze({
  solverId: 'solver.mining.aba-sobek.v1',
  slug: 'drenagem-acida-mina-aba',
  version: '1.0.0',
  sectorCode: 'rare_earths_mining',
  categoryPtBr: 'Mineração e Geoquímica',
  titlePtBr: 'Contabilidade Ácido-Base de Drenagem Ácida de Mina (ABA · Sobek)',
  summaryPtBr:
    'Cálculo estequiométrico do Potencial de Acidez (AP), Potencial Líquido de Neutralização (NNP), razão NPR, classificação PAF/Incerto/NAF e demanda líquida de calcário corretivo.',
  primaryNormCitation:
    'Sobek et al. (1978) US EPA-600/2-78-054 · INAP Global Acid Rock Drainage (GARD) Guide · ABNT NBR 13028',
  provenanceTier: 'CHECKED',
  formulaPlainText:
    'AP = 31,25 * (%S_sulfeto); NNP = NP - AP; NPR = NP / AP (ou 999 se AP = 0); Calcario_liq (t CaCO3) = max(0, AP - NP) * Massa_esteril / 1000',
  inputs: Object.freeze([
    Object.freeze({
      key: 'sulfideSulfurPct',
      labelPtBr: 'Teor de Enxofre Sulfetado (%S)',
      quantityKind: 'mass_fraction',
      canonicalUnit: '%',
      allowedUnits: Object.freeze(['%', 'g/kg', 'mg/kg', 'kg/kg']),
      minPhysicalValue: 0,
      maxPhysicalValue: 100,
      allowLeftCensoredQualifier: true,
      defaultCensoredThresholdLimit: 0.05,
      uncertaintyDefaultCvPct: 18,
      demoValue: 1.6,
      demoUnit: '%',
      hydrationHint: Object.freeze({
        substanceKeys: Object.freeze(['sulfide_sulfur', 'sulfur']),
        attributeKeys: Object.freeze(['sulfideSulfurPct']),
      }),
    }),
    Object.freeze({
      key: 'neutralizationPotentialKgT',
      labelPtBr: 'Potencial de Neutralização Medido (NP eq. CaCO3)',
      quantityKind: 'mass_fraction',
      canonicalUnit: 'kg/t',
      allowedUnits: Object.freeze(['kg/t', 'g/kg', '%', 'kg/kg']),
      minPhysicalValue: 0,
      maxPhysicalValue: 1000,
      allowLeftCensoredQualifier: true,
      defaultCensoredThresholdLimit: 1.0,
      uncertaintyDefaultCvPct: 15,
      demoValue: 30.0,
      demoUnit: 'kg/t',
      hydrationHint: Object.freeze({
        attributeKeys: Object.freeze(['neutralizationPotentialKgT']),
      }),
    }),
    Object.freeze({
      key: 'wasteRockMassTonnes',
      labelPtBr: 'Massa do Lote de Estéril / Rejeito',
      quantityKind: 'mass',
      canonicalUnit: 't',
      allowedUnits: Object.freeze(['t', 'kg', 'g']),
      minPhysicalValue: 0,
      uncertaintyDefaultCvPct: 10,
      demoValue: 50000,
      demoUnit: 't',
      hydrationHint: Object.freeze({
        attributeKeys: Object.freeze(['wasteRockMassTonnes', 'massTonnes']),
      }),
    }),
  ]),
  outputs: Object.freeze([
    Object.freeze({
      key: 'AP',
      labelPtBr: 'Potencial de Acidez (AP)',
      unit: 'kg/t',
      precisionDecimals: 4,
    }),
    Object.freeze({
      key: 'NNP',
      labelPtBr: 'Potencial Líquido de Neutralização (NNP)',
      unit: 'kg/t',
      precisionDecimals: 4,
    }),
    Object.freeze({
      key: 'NPR',
      labelPtBr: 'Razão de Potencial de Neutralização (NPR = NP/AP)',
      unit: 'adim',
      normativeLimitMin: 2.0,
      precisionDecimals: 4,
    }),
    Object.freeze({
      key: 'limestoneDemandTonnes',
      labelPtBr: 'Demanda Líquida Estequiométrica de Calcário (CaCO3)',
      unit: 't',
      precisionDecimals: 4,
    }),
  ]),
  goldenBenchmarks: Object.freeze([
    Object.freeze({
      caseId: 'aba-sobek-paf-lot',
      sourceRef:
        'Sobek et al. (1978) EPA-600/2-78-054 Section 3.2.3 (fator 31,25 kg CaCO3/t por 1% S) · INAP GARD Guide',
      inputs: Object.freeze({
        sulfideSulfurPct: { value: 16, unit: 'g/kg' },
        neutralizationPotentialKgT: { value: 30.0, unit: 'kg/t' },
        wasteRockMassTonnes: { value: 50000, unit: 't' },
      }),
      expectedOutputs: Object.freeze({
        AP: 50.0,
        NNP: -20.0,
        NPR: 0.6,
        limestoneDemandTonnes: 1000.0,
      }),
      relativeTolerance: 1e-9,
    }),
  ]),
  computeCanonical: (vals: Readonly<Record<string, number>>) => {
    const sPct = vals['sulfideSulfurPct'] ?? 0;
    const np = vals['neutralizationPotentialKgT'] ?? 0;
    const massT = vals['wasteRockMassTonnes'] ?? 0;

    const AP = 31.25 * sPct;
    const NNP = np - AP;
    // When AP === 0 (%S === 0), rock contains zero acid-generating sulfides -> NAF (NPR = 999) even if NP === 0.
    const NPR = AP > 0 ? np / AP : 999;
    const limestoneDemandTonnes = (Math.max(0, AP - np) * massT) / 1000;

    const classification =
      NPR < 1.0
        ? 'PAF - Potencial Gerador de Drenagem Ácida (NPR < 1,0)'
        : NPR < 2.0
          ? 'Incerto - Zona de Transição Geoquímica (1,0 <= NPR < 2,0 · requer ensaio cinético)'
          : 'NAF - Não Formador de Acidez (NPR >= 2,0)';

    return {
      outputs: { AP, NNP, NPR, limestoneDemandTonnes },
      equationStepsPtBr: [
        `[ESTEQUIOMETRIA SOBEK] AP = 31,25 * ${sPct}% = ${AP.toFixed(4)} kg CaCO3/t`,
        `[CONTABILIDADE ABA] NNP = ${np.toFixed(4)} - ${AP.toFixed(4)} = ${NNP.toFixed(4)} kg CaCO3/t; NPR = ${NPR.toFixed(4)}`,
        `[CLASSIFICAÇÃO GARD] ${classification}; Demanda líquida CaCO3 = ${limestoneDemandTonnes.toFixed(4)} t`,
      ],
      invariantChecks: [
        {
          id: 'INV-ABA-NONNEG-MASS',
          descriptionPtBr: 'Massa de estéril e teor sulfetado não negativos (%S >= 0 e M >= 0).',
          passed: sPct >= 0 && massT >= 0 && np >= 0,
        },
        {
          id: 'INV-ABA-CALCITE-CAP',
          descriptionPtBr:
            'Potencial de neutralização dentro do teto físico da calcita pura (NP <= 1000 kg/t).',
          passed: np <= 1000,
        },
      ],
      domainClassificationPtBr: classification,
    };
  },
});

const MNA_RETARDATION_PLUME_SPEC: DeclarativeSolverSpec = Object.freeze({
  solverId: 'solver.hydrogeo.mna-1d.v1',
  slug: 'atenuacao-natural-mna-pluma',
  version: '1.0.0',
  sectorCode: 'contaminated_sites',
  categoryPtBr: 'Hidrogeologia e Áreas Contaminadas',
  titlePtBr: 'Atenuação Natural Monitorada e Fator de Retardamento 1D (MNA)',
  summaryPtBr:
    'Transporte reativo unidimensional em regime estacionário com sorção linear (fator R), velocidade retardada do soluto, meia-vida de biodegradação e concentração no receptor frente ao VI.',
  primaryNormCitation:
    'US EPA OSWER Directive 9200.4-17P (1999) · Buscheck & Alcantar (1995) · CONAMA 420/2009 · CETESB DD 038/2017',
  provenanceTier: 'CHECKED',
  formulaPlainText:
    'R = 1 + (rhob * Kd) / ne; vc = vx / R; t_transito = x / vc; t_1/2 = ln(2) / lambda; C(x) = C0 * exp(-lambda * t_transito)',
  inputs: Object.freeze([
    Object.freeze({
      key: 'C0',
      labelPtBr: 'Concentração na Fonte (C0)',
      quantityKind: 'mass_concentration',
      canonicalUnit: 'ug/L',
      allowedUnits: Object.freeze(['ug/L', 'mg/L', 'ng/L', 'g/m3']),
      minPhysicalValue: 0,
      allowLeftCensoredQualifier: true,
      defaultCensoredThresholdLimit: 5.0,
      uncertaintyDefaultCvPct: 25,
      demoValue: 500,
      demoUnit: 'ug/L',
      hydrationHint: Object.freeze({
        substanceKeys: Object.freeze(['benzene', 'toluene', 'trichloroethene', 'vinyl_chloride']),
        matrix: 'groundwater',
      }),
    }),
    Object.freeze({
      key: 'vx',
      labelPtBr: 'Velocidade Linear da Água Subterrânea (vx)',
      quantityKind: 'velocity',
      canonicalUnit: 'm/d',
      allowedUnits: Object.freeze(['m/d', 'm/s', 'cm/s']),
      minPhysicalValue: 1e-6,
      maxPhysicalValue: 500,
      uncertaintyDefaultCvPct: 20,
      demoValue: 0.2,
      demoUnit: 'm/d',
      hydrationHint: Object.freeze({ attributeKeys: Object.freeze(['seepageVelocityMDay']) }),
    }),
    Object.freeze({
      key: 'ne',
      labelPtBr: 'Porosidade Efetiva do Aquífero (ne)',
      quantityKind: 'dimensionless_ratio',
      canonicalUnit: 'adim',
      allowedUnits: Object.freeze(['adim']),
      minPhysicalValue: 0.01,
      maxPhysicalValue: 0.7,
      uncertaintyDefaultCvPct: 12,
      demoValue: 0.25,
      demoUnit: 'adim',
      hydrationHint: Object.freeze({ attributeKeys: Object.freeze(['effectivePorosity']) }),
    }),
    Object.freeze({
      key: 'rhob',
      labelPtBr: 'Densidade Aparente Seca do Solo (rhob)',
      quantityKind: 'mass_concentration',
      canonicalUnit: 'kg/L',
      allowedUnits: Object.freeze(['kg/L', 'g/cm3', 'kg/m3']),
      minPhysicalValue: 0.5,
      maxPhysicalValue: 3.2,
      uncertaintyDefaultCvPct: 8,
      demoValue: 1.75,
      demoUnit: 'kg/L',
      hydrationHint: Object.freeze({ attributeKeys: Object.freeze(['bulkDensityKgL']) }),
    }),
    Object.freeze({
      key: 'Kd',
      labelPtBr: 'Coeficiente de Partição Solo-Água (Kd)',
      quantityKind: 'partition_coefficient',
      canonicalUnit: 'L/kg',
      allowedUnits: Object.freeze(['L/kg', 'm3/kg']),
      minPhysicalValue: 0,
      uncertaintyDefaultCvPct: 25,
      demoValue: 0.3,
      demoUnit: 'L/kg',
    }),
    Object.freeze({
      key: 'lambda',
      labelPtBr: 'Constante de Decaimento de 1ª Ordem (lambda)',
      quantityKind: 'first_order_rate',
      canonicalUnit: '1/d',
      allowedUnits: Object.freeze(['1/d', '1/a', '1/h', '1/s']),
      minPhysicalValue: 1e-7,
      maxPhysicalValue: 10,
      uncertaintyDefaultCvPct: 30,
      demoValue: 0.005,
      demoUnit: '1/d',
    }),
    Object.freeze({
      key: 'x',
      labelPtBr: 'Distância ao Receptor / Poço Sentinela (x)',
      quantityKind: 'length',
      canonicalUnit: 'm',
      allowedUnits: Object.freeze(['m', 'km']),
      minPhysicalValue: 0,
      uncertaintyDefaultCvPct: 5,
      demoValue: 62,
      demoUnit: 'm',
    }),
  ]),
  outputs: Object.freeze([
    Object.freeze({
      key: 'retardationFactorR',
      labelPtBr: 'Fator de Retardamento (R)',
      unit: 'adim',
      precisionDecimals: 4,
    }),
    Object.freeze({
      key: 'retardedVelocityMDay',
      labelPtBr: 'Velocidade Retardada do Soluto (vc)',
      unit: 'm/d',
      precisionDecimals: 5,
    }),
    Object.freeze({
      key: 'travelTimeDays',
      labelPtBr: 'Tempo de Trânsito Retardado até x',
      unit: 'd',
      precisionDecimals: 2,
    }),
    Object.freeze({
      key: 'halfLifeDays',
      labelPtBr: 'Meia-Vida de Biodegradação (t1/2)',
      unit: 'd',
      precisionDecimals: 2,
    }),
    Object.freeze({
      key: 'Cx',
      labelPtBr: 'Concentração no Receptor C(x) (VI Benzeno = 5 ug/L)',
      unit: 'ug/L',
      normativeLimitMax: 5.0,
      precisionDecimals: 4,
    }),
  ]),
  goldenBenchmarks: Object.freeze([
    Object.freeze({
      caseId: 'mna-epa-oswer-1d-benzene',
      sourceRef: 'US EPA OSWER 9200.4-17P (1999) · Equação de Retardamento Linear e Decaimento 1D',
      inputs: Object.freeze({
        C0: { value: 0.5, unit: 'mg/L' },
        vx: { value: 0.2, unit: 'm/d' },
        ne: { value: 0.25, unit: 'adim' },
        rhob: { value: 1750, unit: 'kg/m3' },
        Kd: { value: 0.3, unit: 'L/kg' },
        lambda: { value: 0.005, unit: '1/d' },
        x: { value: 62, unit: 'm' },
      }),
      expectedOutputs: Object.freeze({
        retardationFactorR: 3.1,
        retardedVelocityMDay: 0.2 / 3.1,
        travelTimeDays: 961.0,
        halfLifeDays: Math.LN2 / 0.005,
        Cx: 500 * Math.exp(-4.805),
      }),
      relativeTolerance: 1e-12,
    }),
  ]),
  computeCanonical: (vals: Readonly<Record<string, number>>) => {
    const C0 = vals['C0'] ?? 0;
    const vx = vals['vx'] ?? 0.2;
    const ne = vals['ne'] ?? 0.25;
    const rhob = vals['rhob'] ?? 1.75;
    const Kd = vals['Kd'] ?? 0;
    const lambda = vals['lambda'] ?? 0.005;
    const x = vals['x'] ?? 0;

    const porosityValid = ne > 0 && ne < 1;
    const retardationFactorR = porosityValid ? 1 + (rhob * Kd) / ne : 1;
    const retardedVelocityMDay = vx / retardationFactorR;
    const travelTimeDays = retardedVelocityMDay > 0 ? x / retardedVelocityMDay : 0;
    const halfLifeDays = lambda > 0 ? Math.LN2 / lambda : 0;
    const Cx = C0 * Math.exp(-lambda * travelTimeDays);

    return {
      outputs: {
        retardationFactorR,
        retardedVelocityMDay,
        travelTimeDays,
        halfLifeDays,
        Cx,
      },
      equationStepsPtBr: [
        `[SORÇÃO LINEAR] R = 1 + (${rhob} kg/L * ${Kd} L/kg) / ${ne} = ${retardationFactorR.toFixed(4)}`,
        `[CINEMÁTICA] vc = ${vx} / ${retardationFactorR.toFixed(4)} = ${retardedVelocityMDay.toFixed(5)} m/d; t_transito = ${travelTimeDays.toFixed(2)} d`,
        `[ATENUAÇÃO 1ª ORDEM] t_1/2 = ${halfLifeDays.toFixed(2)} d; C(${x} m) = ${C0} * exp(-${lambda} * ${travelTimeDays.toFixed(2)}) = ${Cx.toFixed(4)} ug/L`,
      ],
      invariantChecks: [
        {
          id: 'INV-MNA-POROSITY',
          descriptionPtBr: 'Porosidade efetiva estritamente no intervalo físico (0 < ne < 1).',
          passed: porosityValid,
        },
        {
          id: 'INV-MNA-RETARDATION-GE-1',
          descriptionPtBr:
            'Fator de retardamento R >= 1,0 (soluto não excede velocidade linear da água).',
          passed: retardationFactorR >= 1,
        },
        {
          id: 'INV-MNA-MASS-DECAY-BOUND',
          descriptionPtBr:
            'Concentração atenuada limitada em [0, C0] sem geração espúria de massa.',
          passed: Cx >= 0 && Cx <= C0 + 1e-12,
        },
      ],
      domainClassificationPtBr:
        Cx <= 5.0
          ? 'Pluma Atenuada Abaixo do VI de Referência (C(x) <= 5,0 ug/L)'
          : 'Pluma Acima do VI no Receptor (C(x) > 5,0 ug/L · requer contenção ou barreira)',
    };
  },
});

const HUMAN_HEALTH_HQ_ELCR_SPEC: DeclarativeSolverSpec = Object.freeze({
  solverId: 'solver.risk.rags-hq-elcr.v1',
  slug: 'quociente-perigo-risco-saude',
  version: '1.0.0',
  sectorCode: 'contaminated_sites',
  categoryPtBr: 'Saúde Humana e Toxicologia',
  titlePtBr: 'Avaliação de Risco à Saúde Humana: Dose (ADD/LADD), HQ e ELCR',
  summaryPtBr:
    'Ingestão crônica diária (ADD), dose vitalícia (LADD em 70 anos), Quociente de Perigo não carcinogênico (HQ <= 1,0) e risco carcinogênico incremental (ELCR <= 1e-5).',
  primaryNormCitation:
    'US EPA RAGS Volume I Part A (EPA/540/1-89/002) · CETESB DD 038/2017/C (HQ <= 1,0 · ELCR <= 1e-5)',
  provenanceTier: 'CHECKED',
  formulaPlainText:
    'ADD = (C * IR * EF * ED) / (BW * ED * 365); LADD = (C * IR * EF * ED) / (BW * 70 * 365); HQ = ADD / RfD; ELCR = LADD * SF',
  inputs: Object.freeze([
    Object.freeze({
      key: 'C',
      labelPtBr: 'Concentração na Água de Exposição (C)',
      quantityKind: 'mass_concentration',
      canonicalUnit: 'mg/L',
      allowedUnits: Object.freeze(['mg/L', 'ug/L', 'ng/L', 'g/m3']),
      minPhysicalValue: 0,
      allowLeftCensoredQualifier: true,
      defaultCensoredThresholdLimit: 0.005,
      uncertaintyDefaultCvPct: 25,
      demoValue: 0.03,
      demoUnit: 'mg/L',
      hydrationHint: Object.freeze({
        substanceKeys: Object.freeze(['benzene', 'trichloroethene', 'arsenic', 'vinyl_chloride']),
        matrix: 'groundwater',
      }),
    }),
    Object.freeze({
      key: 'IR',
      labelPtBr: 'Taxa de Ingestão Diária (IR)',
      quantityKind: 'volumetric_flow',
      canonicalUnit: 'L/d',
      allowedUnits: Object.freeze(['L/d', 'm3/d', 'L/s']),
      minPhysicalValue: 0.01,
      maxPhysicalValue: 20,
      uncertaintyDefaultCvPct: 15,
      demoValue: 2.0,
      demoUnit: 'L/d',
    }),
    Object.freeze({
      key: 'EF',
      labelPtBr: 'Frequência de Exposição (EF)',
      quantityKind: 'dimensionless_ratio',
      canonicalUnit: 'd/a',
      allowedUnits: Object.freeze(['d/a']),
      minPhysicalValue: 1,
      maxPhysicalValue: 365,
      uncertaintyDefaultCvPct: 8,
      demoValue: 350,
      demoUnit: 'd/a',
    }),
    Object.freeze({
      key: 'ED',
      labelPtBr: 'Duração da Exposição (ED)',
      quantityKind: 'time_duration',
      canonicalUnit: 'a',
      allowedUnits: Object.freeze(['a', 'd']),
      minPhysicalValue: 0.1,
      maxPhysicalValue: 100,
      uncertaintyDefaultCvPct: 15,
      demoValue: 30,
      demoUnit: 'a',
    }),
    Object.freeze({
      key: 'BW',
      labelPtBr: 'Massa Corporal do Receptor (BW)',
      quantityKind: 'mass',
      canonicalUnit: 'kg',
      allowedUnits: Object.freeze(['kg', 'g']),
      minPhysicalValue: 1,
      maxPhysicalValue: 250,
      uncertaintyDefaultCvPct: 12,
      demoValue: 70,
      demoUnit: 'kg',
    }),
    Object.freeze({
      key: 'RfD',
      labelPtBr: 'Dose de Referência Crônica Oral (RfD)',
      quantityKind: 'chronic_daily_dose',
      canonicalUnit: 'mg/(kg*d)',
      allowedUnits: Object.freeze(['mg/(kg*d)', 'ug/(kg*d)']),
      minPhysicalValue: 1e-9,
      uncertaintyDefaultCvPct: 20,
      demoValue: 0.004,
      demoUnit: 'mg/(kg*d)',
    }),
    Object.freeze({
      key: 'SF',
      labelPtBr: 'Fator de Carcinogenicidade Oral (SF)',
      quantityKind: 'cancer_slope_factor',
      canonicalUnit: '(mg/(kg*d))^-1',
      allowedUnits: Object.freeze(['(mg/(kg*d))^-1']),
      minPhysicalValue: 0,
      uncertaintyDefaultCvPct: 20,
      demoValue: 0.055,
      demoUnit: '(mg/(kg*d))^-1',
    }),
  ]),
  outputs: Object.freeze([
    Object.freeze({
      key: 'ADD',
      labelPtBr: 'Dose Diária Média Não Carcinogênica (ADD)',
      unit: 'mg/(kg*d)',
      precisionDecimals: 7,
    }),
    Object.freeze({
      key: 'LADD',
      labelPtBr: 'Dose Média Vitalícia Carcinogênica (LADD · 70 anos)',
      unit: 'mg/(kg*d)',
      precisionDecimals: 7,
    }),
    Object.freeze({
      key: 'HQ',
      labelPtBr: 'Quociente de Perigo (HQ = ADD / RfD)',
      unit: 'adim',
      normativeLimitMax: 1.0,
      precisionDecimals: 5,
    }),
    Object.freeze({
      key: 'ELCR',
      labelPtBr: 'Risco Carcinogênico Incremental (ELCR = LADD * SF)',
      unit: 'adim',
      normativeLimitMax: 1e-5,
      precisionDecimals: 8,
    }),
  ]),
  goldenBenchmarks: Object.freeze([
    Object.freeze({
      caseId: 'rags-part-a-adult-residential-benzene',
      sourceRef:
        'US EPA RAGS Part A Cap. 6 & 8 (AT_nc = ED*365 d; AT_c = 25550 d) · CETESB DD 038/2017',
      inputs: Object.freeze({
        C: { value: 30, unit: 'ug/L' },
        IR: { value: 2.0, unit: 'L/d' },
        EF: { value: 350, unit: 'd/a' },
        ED: { value: 30, unit: 'a' },
        BW: { value: 70, unit: 'kg' },
        RfD: { value: 4, unit: 'ug/(kg*d)' },
        SF: { value: 0.055, unit: '(mg/(kg*d))^-1' },
      }),
      expectedOutputs: Object.freeze({
        ADD: 0.3 / 365,
        LADD: 9 / 25550,
        HQ: 15 / 73,
        ELCR: 0.495 / 25550,
      }),
      relativeTolerance: 1e-9,
    }),
  ]),
  computeCanonical: (vals: Readonly<Record<string, number>>) => {
    const C = vals['C'] ?? 0;
    const IR = vals['IR'] ?? 2;
    const EF = vals['EF'] ?? 350;
    const ED = vals['ED'] ?? 30;
    const BW = vals['BW'] ?? 70;
    const RfD = vals['RfD'] ?? 0.004;
    const SF = vals['SF'] ?? 0;

    const atNonCancerDays = ED * 365;
    const atCancerDays = 70 * 365;
    const numerator = C * IR * EF * ED;

    const ADD = BW > 0 && atNonCancerDays > 0 ? numerator / (BW * atNonCancerDays) : 0;
    const LADD = BW > 0 ? numerator / (BW * atCancerDays) : 0;
    const HQ = RfD > 0 ? ADD / RfD : 0;
    const ELCR = LADD * SF;

    return {
      outputs: { ADD, LADD, HQ, ELCR },
      equationStepsPtBr: [
        `[INGESTÃO CRÔNICA] AT_nc = ${atNonCancerDays.toFixed(1)} d; ADD = (${C} * ${IR} * ${EF} * ${ED}) / (${BW} * ${atNonCancerDays.toFixed(1)}) = ${ADD.toExponential(6)} mg/(kg*d)`,
        `[DOSE VITALÍCIA 70a] AT_c = 25550 d; LADD = ${LADD.toExponential(6)} mg/(kg*d)`,
        `[RISCO] HQ = ${HQ.toFixed(5)} (limite <= 1,0); ELCR = ${ELCR.toExponential(5)} (limite CETESB <= 1,0e-5)`,
      ],
      invariantChecks: [
        {
          id: 'INV-RAGS-EXPOSURE-BOUNDS',
          descriptionPtBr: 'Frequência de exposição em (0, 365] d/a e massa corporal BW > 0.',
          passed: EF > 0 && EF <= 365 && BW > 0 && ED > 0 && RfD > 0,
        },
        {
          id: 'INV-RAGS-NONNEG-RISK',
          descriptionPtBr:
            'Doses (ADD, LADD), HQ e probabilidade carcinogênica ELCR não negativos.',
          passed: ADD >= 0 && LADD >= 0 && HQ >= 0 && ELCR >= 0 && ELCR <= 1,
        },
      ],
      domainClassificationPtBr:
        HQ > 1.0 || ELCR > 1e-5
          ? 'Risco Acima da Meta Aceitável CETESB/EPA (HQ > 1,0 ou ELCR > 1e-5)'
          : 'Risco Aceitável (HQ <= 1,0 e ELCR <= 1e-5)',
    };
  },
});

const INDUSTRIAL_WATER_BALANCE_REUSE_SPEC: DeclarativeSolverSpec = Object.freeze({
  solverId: 'solver.water.industrial-reuse-balance.v1',
  slug: 'balanco-hidrico-reuso-industrial',
  version: '1.0.0',
  sectorCode: 'sanitation_water_eta_ete',
  categoryPtBr: 'Recursos Hídricos e Indústria',
  titlePtBr: 'Balanço Hídrico Industrial, Ciclos de Concentração e Índice de Reúso',
  summaryPtBr:
    'Demanda hídrica bruta, índice de circularidade/reúso (%), ciclos de concentração (CC) e verificação de fechamento físico do balanço hídrico para outorga e ISO 14046.',
  primaryNormCitation:
    'ANA Manual de Estudos de Disponibilidade Hídrica para Outorga · ABNT NBR ISO 14046:2017',
  provenanceTier: 'CHECKED',
  formulaPlainText:
    'Q_bruta = Q_cap + Q_reuso; I_reuso (%) = 100 * Q_reuso / Q_bruta; CC = Q_cap / Q_eflu; Delta_Q = Q_cap - (Q_evap + Q_eflu)',
  inputs: Object.freeze([
    Object.freeze({
      key: 'Qcap',
      labelPtBr: 'Vazão de Captação Nova / Make-up (Qcap)',
      quantityKind: 'volumetric_flow',
      canonicalUnit: 'm3/h',
      allowedUnits: Object.freeze(['m3/h', 'm3/d', 'L/s', 'm3/s']),
      minPhysicalValue: 0,
      uncertaintyDefaultCvPct: 8,
      demoValue: 120,
      demoUnit: 'm3/h',
      hydrationHint: Object.freeze({
        attributeKeys: Object.freeze(['waterIntakeM3h', 'intakeFlowM3h']),
      }),
    }),
    Object.freeze({
      key: 'Qreuso',
      labelPtBr: 'Vazão Recirculada / Reúso Interno (Qreuso)',
      quantityKind: 'volumetric_flow',
      canonicalUnit: 'm3/h',
      allowedUnits: Object.freeze(['m3/h', 'm3/d', 'L/s', 'm3/s']),
      minPhysicalValue: 0,
      uncertaintyDefaultCvPct: 10,
      demoValue: 280,
      demoUnit: 'm3/h',
      hydrationHint: Object.freeze({
        attributeKeys: Object.freeze(['waterReuseM3h', 'recirculatedFlowM3h']),
      }),
    }),
    Object.freeze({
      key: 'Qevap',
      labelPtBr: 'Perdas Evaporativas e Consumo no Produto (Qevap)',
      quantityKind: 'volumetric_flow',
      canonicalUnit: 'm3/h',
      allowedUnits: Object.freeze(['m3/h', 'm3/d', 'L/s', 'm3/s']),
      minPhysicalValue: 0,
      uncertaintyDefaultCvPct: 12,
      demoValue: 80,
      demoUnit: 'm3/h',
    }),
    Object.freeze({
      key: 'Qeflu',
      labelPtBr: 'Descarte de Efluente / Purga (Qeflu)',
      quantityKind: 'volumetric_flow',
      canonicalUnit: 'm3/h',
      allowedUnits: Object.freeze(['m3/h', 'm3/d', 'L/s', 'm3/s']),
      minPhysicalValue: 0,
      uncertaintyDefaultCvPct: 10,
      demoValue: 40,
      demoUnit: 'm3/h',
    }),
  ]),
  outputs: Object.freeze([
    Object.freeze({
      key: 'grossWaterDemandM3h',
      labelPtBr: 'Demanda Hídrica Bruta (Qcap + Qreuso)',
      unit: 'm3/h',
      precisionDecimals: 3,
    }),
    Object.freeze({
      key: 'reuseCircularityPct',
      labelPtBr: 'Índice de Circularidade / Reúso',
      unit: '%',
      precisionDecimals: 2,
    }),
    Object.freeze({
      key: 'cyclesOfConcentration',
      labelPtBr: 'Ciclos de Concentração (CC = Qcap / Qeflu)',
      unit: 'adim',
      precisionDecimals: 3,
    }),
    Object.freeze({
      key: 'balanceResidualM3h',
      labelPtBr: 'Resíduo do Balanço Hídrico (Delta Q = Qcap - Qevap - Qeflu)',
      unit: 'm3/h',
      precisionDecimals: 4,
    }),
    Object.freeze({
      key: 'closureErrorPct',
      labelPtBr: 'Desvio Relativo de Fechamento Hidrométrico',
      unit: '%',
      normativeLimitMax: 5.0,
      precisionDecimals: 2,
    }),
  ]),
  goldenBenchmarks: Object.freeze([
    Object.freeze({
      caseId: 'ana-iso14046-industrial-cooling-reuse',
      sourceRef:
        'ANA Manual de Outorga Indústria · ABNT NBR ISO 14046:2017 (Balanço Hídrico Fechado)',
      inputs: Object.freeze({
        Qcap: { value: 2880, unit: 'm3/d' },
        Qreuso: { value: 280, unit: 'm3/h' },
        Qevap: { value: 80, unit: 'm3/h' },
        Qeflu: { value: 960, unit: 'm3/d' },
      }),
      expectedOutputs: Object.freeze({
        grossWaterDemandM3h: 400.0,
        reuseCircularityPct: 70.0,
        cyclesOfConcentration: 3.0,
        balanceResidualM3h: 0.0,
        closureErrorPct: 0.0,
      }),
      relativeTolerance: 1e-9,
    }),
  ]),
  computeCanonical: (vals: Readonly<Record<string, number>>) => {
    const Qcap = vals['Qcap'] ?? 0;
    const Qreuso = vals['Qreuso'] ?? 0;
    const Qevap = vals['Qevap'] ?? 0;
    const Qeflu = vals['Qeflu'] ?? 0;

    const grossWaterDemandM3h = Qcap + Qreuso;
    const totalOutM3h = Qevap + Qeflu;
    const reuseCircularityPct =
      grossWaterDemandM3h > 0 ? (100 * Qreuso) / grossWaterDemandM3h : 0;
    const positivePurge = Qeflu > 0;
    const cyclesOfConcentration = positivePurge ? Qcap / Qeflu : 0;
    const balanceResidualM3h = Qcap - totalOutM3h;
    const refFlow = Math.max(1e-9, Qcap, totalOutM3h);
    const closureErrorPct = (100 * Math.abs(balanceResidualM3h)) / refFlow;

    const efficiencyBounded = reuseCircularityPct >= 0 && reuseCircularityPct <= 100;
    const positiveDemand = grossWaterDemandM3h > 0 && Qcap > 0;
    const conservationPassed = positiveDemand && closureErrorPct <= 10.0;

    return {
      outputs: {
        grossWaterDemandM3h,
        reuseCircularityPct,
        cyclesOfConcentration,
        balanceResidualM3h,
        closureErrorPct,
      },
      equationStepsPtBr: [
        `[DEMANDA BRUTA] Q_bruta = ${Qcap} + ${Qreuso} = ${grossWaterDemandM3h.toFixed(3)} m3/h`,
        `[CIRCULARIDADE & CC] I_reuso = ${reuseCircularityPct.toFixed(2)}%; CC = ${Qcap} / ${Qeflu} = ${cyclesOfConcentration.toFixed(3)}`,
        `[CONSERVAÇÃO HÍDRICA] Delta_Q = ${Qcap} - (${Qevap} + ${Qeflu}) = ${balanceResidualM3h.toFixed(4)} m3/h (desvio = ${closureErrorPct.toFixed(2)}%)`,
      ],
      invariantChecks: [
        {
          id: 'INV-WB-POSITIVE-PURGE',
          descriptionPtBr:
            'Vazão de purga/efluente estritamente positiva (Qeflu > 0) para ciclos de concentração estacionários finitos.',
          passed: positivePurge,
        },
        {
          id: 'INV-WB-EFFICIENCY-0-100',
          descriptionPtBr: 'Índice de circularidade/reúso fisicamente limitado em [0%, 100%].',
          passed: efficiencyBounded,
        },
        {
          id: 'INV-WB-CONSERVATION-CLOSURE',
          descriptionPtBr:
            'Conservação física de massa hídrica (desvio de fechamento |Delta Q| <= 10% da vazão).',
          passed: conservationPassed,
        },
      ],
      domainClassificationPtBr:
        closureErrorPct <= 2.0
          ? `Balanço Hídrico Fechado (Reúso ${reuseCircularityPct.toFixed(1)}% · CC ${cyclesOfConcentration.toFixed(2)})`
          : `Atenção Hidrométrica: Resíduo Delta Q = ${balanceResidualM3h.toFixed(2)} m3/h (${closureErrorPct.toFixed(1)}%)`,
    };
  },
});

export const OFFICIAL_PILOT_SOLVER_PACKS: readonly DeclarativeSolverSpec[] = Object.freeze([
  STREETER_PHELPS_SOLVER_SPEC,
  ACID_MINE_DRAINAGE_ABA_SPEC,
  MNA_RETARDATION_PLUME_SPEC,
  HUMAN_HEALTH_HQ_ELCR_SPEC,
  INDUSTRIAL_WATER_BALANCE_REUSE_SPEC,
]);

export function getPilotSolverBySlug(slug: string): DeclarativeSolverSpec | null {
  if (typeof slug !== 'string') return null;
  const clean = slug.trim().toLowerCase();
  if (
    clean.length === 0 ||
    clean === '__proto__' ||
    clean === 'constructor' ||
    clean === 'prototype'
  ) {
    return null;
  }
  return OFFICIAL_PILOT_SOLVER_PACKS.find((s) => s.slug === clean || s.solverId === clean) ?? null;
}
