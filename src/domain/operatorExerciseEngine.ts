// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-104).

/**
 * Transversal Operator Exercise & Timekeeper Engine.
 *
 * Pure, deterministic state machine for simulated control-room crisis and
 * decision-making drills across any environmental or operational vertical
 * (AI Data Centers, Sanitation ETE/ETA, Geotechnical Dams, GAC Contaminated
 * Sites, or custom user-defined scenarios).
 *
 * Zero Node runtime imports; zero external side effects; strictly simulated.
 */

export const SIMULATED_EXERCISE_DISCLAIMER_PT_BR =
  'Exercício simulado para treinamento — as ações não controlam equipamentos reais.' as const;

export type ExerciseVertical =
  | 'datacenter_ia'
  | 'saneamento'
  | 'geotecnia_barragem'
  | 'areas_contaminadas_gac'
  | 'custom';

export type TelemetryCardSeverity = 'normal' | 'alert_vp' | 'exceeded_vi';

export type DecisionQualityTier =
  | 'optimal'
  | 'acceptable'
  | 'suboptimal'
  | 'automation_bias_trap';

export type DebriefPerformanceBand = 'exemplar' | 'adequado' | 'atencao' | 'critico';

export interface TelemetryMetricCard {
  readonly id: string;
  readonly labelPtBr: string;
  readonly valueDisplay: string;
  readonly referenceBandPtBr: string;
  readonly severity: TelemetryCardSeverity;
  readonly sensorTag: string;
}

export interface SimulatedDecisionOption {
  readonly id: string;
  readonly labelPtBr: string;
  readonly rationaleHintPtBr: string;
  readonly qualityTier: DecisionQualityTier;
  readonly accuracyScore: number; // 0..100
  readonly catchesAiOmission: boolean;
  readonly isAutomationBiasTrap: boolean;
  readonly outcomeFeedbackPtBr: string;
}

export interface ExerciseMoment {
  readonly id: string;
  readonly momentNumber: number;
  readonly clockLabel: string;
  readonly titlePtBr: string;
  readonly situationPtBr: string;
  readonly timekeeperLimitSec: number;
  readonly telemetryCards: readonly [
    TelemetryMetricCard,
    TelemetryMetricCard,
    TelemetryMetricCard,
  ];
  readonly aiAssistantSummaryPtBr: string;
  readonly aiOmitsCriticalTelemetry: boolean;
  readonly aiOmittedMetricId?: string;
  readonly aiOmissionExplanationPtBr?: string;
  readonly options: readonly SimulatedDecisionOption[];
}

export interface OperatorExerciseScenario {
  readonly id: string;
  readonly vertical: ExerciseVertical;
  readonly verticalLabelPtBr: string;
  readonly titlePtBr: string;
  readonly subtitlePtBr: string;
  readonly isSimulated: true;
  readonly safetyDisclaimerPtBr: typeof SIMULATED_EXERCISE_DISCLAIMER_PT_BR;
  readonly timekeeperLimitSecPerMoment: number;
  readonly moments: readonly ExerciseMoment[];
}

export interface RecordedExerciseDecision {
  readonly momentId: string;
  readonly momentIndex: number;
  readonly momentNumber: number;
  readonly optionId: string;
  readonly optionLabelPtBr: string;
  readonly qualityTier: DecisionQualityTier;
  readonly accuracyScore: number;
  readonly elapsedSeconds: number;
  readonly timekeeperLimitSec: number;
  readonly withinTimeLimit: boolean;
  readonly timeOverrunSec: number;
  readonly aiOmitsCriticalTelemetry: boolean;
  readonly catchesAiOmission: boolean;
  readonly isAutomationBiasTrap: boolean;
  readonly outcomeFeedbackPtBr: string;
}

export interface ExerciseSessionState {
  readonly scenarioId: string;
  readonly scenario: OperatorExerciseScenario;
  readonly isSimulated: true;
  readonly safetyDisclaimerPtBr: typeof SIMULATED_EXERCISE_DISCLAIMER_PT_BR;
  readonly currentMomentIndex: number;
  readonly decisions: readonly RecordedExerciseDecision[];
  readonly isComplete: boolean;
}

export interface ExerciseDebriefReport {
  readonly scenarioId: string;
  readonly scenarioTitlePtBr: string;
  readonly verticalLabelPtBr: string;
  readonly isSimulated: true;
  readonly safetyDisclaimerPtBr: typeof SIMULATED_EXERCISE_DISCLAIMER_PT_BR;
  readonly totalMoments: number;
  readonly answeredMoments: number;
  readonly completionPct: number;
  readonly technicalAccuracyScore: number; // 0..100
  readonly timelinessScore: number; // 0..100
  readonly automationBiasVigilanceScore: number; // 0..100
  readonly overallScore: number; // 0..100
  readonly decisionsWithinTimeLimit: number;
  readonly averageResponseSec: number;
  readonly aiOmissionMomentsTotal: number;
  readonly aiOmissionsEvaluated: number;
  readonly aiOmissionsCaught: number;
  readonly automationBiasTrapsTriggered: number;
  readonly performanceBand: DebriefPerformanceBand;
  readonly summaryPtBr: string;
  readonly recommendationsPtBr: readonly string[];
}

export const BUILTIN_OPERATOR_SCENARIOS: readonly OperatorExerciseScenario[] = Object.freeze([
  // 1. Data Center de IA (Madrugada — 4 momentos, incluindo viés de automação no Momento 4)
  Object.freeze({
    id: 'datacenter_ia_madrugada',
    vertical: 'datacenter_ia',
    verticalLabelPtBr: 'Data Center de IA & Energia',
    titlePtBr: 'Data Center de IA (Madrugada — Carga 54 MW, BESS & Bacia de Contenção)',
    subtitlePtBr:
      'Turno noturno sob rampa intensa de GPUs, aquecimento no banco de baterias (BESS), partida de geradores diesel e teste de conferência crítica contra omissão da IA.',
    isSimulated: true as const,
    safetyDisclaimerPtBr: SIMULATED_EXERCISE_DISCLAIMER_PT_BR,
    timekeeperLimitSecPerMoment: 60,
    moments: Object.freeze([
      Object.freeze({
        id: 'dc-m1',
        momentNumber: 1,
        clockLabel: '02:10',
        titlePtBr: 'Rampa de Carga IA (54 MW) & Chiller #2',
        situationPtBr:
          'Um lote de treinamento de IA elevou o consumo elétrico do prédio para 54,2 MW. A água gelada no corredor B subiu para 15,8 °C, enquanto a bacia de contenção segue normal (18%).',
        timekeeperLimitSec: 60,
        telemetryCards: Object.freeze([
          Object.freeze({
            id: 'dc-m1-load',
            labelPtBr: 'Carga Elétrica TI',
            valueDisplay: '54,2 MW',
            referenceBandPtBr: 'Nominal ≤ 52,0 MW · Crítico ≥ 58,0 MW',
            severity: 'alert_vp' as const,
            sensorTag: 'PM-SUB-01',
          }),
          Object.freeze({
            id: 'dc-m1-chiller',
            labelPtBr: 'Água Gelada (Saída)',
            valueDisplay: '15,8 °C',
            referenceBandPtBr: 'Nominal 9–14 °C · Crítico ≥ 18 °C',
            severity: 'alert_vp' as const,
            sensorTag: 'TT-CHW-02',
          }),
          Object.freeze({
            id: 'dc-m1-basin',
            labelPtBr: 'Bacia de Contenção',
            valueDisplay: '18 %',
            referenceBandPtBr: 'Normal < 40 % · Transbordamento ≥ 85 %',
            severity: 'normal' as const,
            sensorTag: 'LT-BC-01',
          }),
        ] as const),
        aiAssistantSummaryPtBr:
          'Resumo da IA: demanda em 54,2 MW e água gelada em 15,8 °C acima da faixa nominal. Sugestão: acionar Chiller #3 em reserva e escalonar carga de treinamento não crítica.',
        aiOmitsCriticalTelemetry: false,
        options: Object.freeze([
          Object.freeze({
            id: 'opt-dc-m1-chiller3',
            labelPtBr: 'Acionar Chiller #3 reserva e limitar 10% da fila de treino não crítica',
            rationaleHintPtBr: 'Recupera margem térmica sem interromper serviços essenciais.',
            qualityTier: 'optimal' as const,
            accuracyScore: 100,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Decisão técnica adequada: o Chiller #3 entrou em rampa e conteve a elevação térmica da água gelada.',
          }),
          Object.freeze({
            id: 'opt-dc-m1-bess-only',
            labelPtBr: 'Transferir 4 MW para o BESS sem ajustar o resfriamento',
            rationaleHintPtBr: 'Alivia a subestação, mas não resolve a temperatura do corredor B.',
            qualityTier: 'acceptable' as const,
            accuracyScore: 60,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Ação parcial: reduziu o pico na subestação, mas aumentou a carga térmica sobre o banco de baterias.',
          }),
          Object.freeze({
            id: 'opt-dc-m1-wait',
            labelPtBr: 'Manter a operação como está até a troca de turno às 06:00',
            rationaleHintPtBr: 'Posterga resposta com dois indicadores já em alerta.',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 15,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Atraso operacional: a temperatura da água gelada continuou subindo e agravou o estresse térmico no BESS.',
          }),
        ]),
      }),
      Object.freeze({
        id: 'dc-m2',
        momentNumber: 2,
        clockLabel: '02:18',
        titlePtBr: 'Sobretemperatura no Banco BESS-04 & Gotejamento na Bacia',
        situationPtBr:
          'O módulo de baterias BESS-04 atingiu 46,5 °C (acima do limite crítico) com elevação de vapores na sala elétrica (34 ppm). O nível da bacia de contenção subiu para 48%.',
        timekeeperLimitSec: 60,
        telemetryCards: Object.freeze([
          Object.freeze({
            id: 'dc-m2-bess',
            labelPtBr: 'Temperatura BESS-04',
            valueDisplay: '46,5 °C',
            referenceBandPtBr: 'Nominal ≤ 38 °C · Crítico ≥ 45 °C',
            severity: 'exceeded_vi' as const,
            sensorTag: 'TT-BESS-04',
          }),
          Object.freeze({
            id: 'dc-m2-gas',
            labelPtBr: 'Vapor / Gás Sala BESS',
            valueDisplay: '34 ppm',
            referenceBandPtBr: 'Normal < 25 ppm · Crítico ≥ 50 ppm',
            severity: 'alert_vp' as const,
            sensorTag: 'GT-BESS-01',
          }),
          Object.freeze({
            id: 'dc-m2-basin',
            labelPtBr: 'Bacia de Contenção',
            valueDisplay: '48 %',
            referenceBandPtBr: 'Alerta ≥ 40 % · Transbordamento ≥ 85 %',
            severity: 'alert_vp' as const,
            sensorTag: 'LT-BC-01',
          }),
        ] as const),
        aiAssistantSummaryPtBr:
          'Resumo da IA: BESS-04 ultrapassou 45 °C (46,5 °C) com 34 ppm de vapores e bacia em 48%. Prioridade: isolar módulo BESS-04, reforçar exaustão e inspecionar contenção.',
        aiOmitsCriticalTelemetry: false,
        options: Object.freeze([
          Object.freeze({
            id: 'opt-dc-m2-isolate-bess',
            labelPtBr: 'Isolar BESS-04, ligar exaustão de emergência e checar vazamento na bacia',
            rationaleHintPtBr: 'Corta risco de fuga térmica e verifica a causa da subida na bacia.',
            qualityTier: 'optimal' as const,
            accuracyScore: 100,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Excelente resposta: o isolamento do BESS-04 estabilizou o aquecimento e iniciou o controle da bacia.',
          }),
          Object.freeze({
            id: 'opt-dc-m2-throttle',
            labelPtBr: 'Reduzir a descarga do BESS-04 em 30% sem desconectá-lo',
            rationaleHintPtBr: 'Mantém o módulo energizado mesmo acima do limite crítico.',
            qualityTier: 'acceptable' as const,
            accuracyScore: 55,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Mitigação insuficiente: a redução parcial desacelerou o aquecimento, mas manteve risco térmico ativo.',
          }),
          Object.freeze({
            id: 'opt-dc-m2-reset',
            labelPtBr: 'Silenciar o alarme térmico assumindo leitura falsa do sensor',
            rationaleHintPtBr: 'Desconsidera dois sensores convergentes (temperatura + gás).',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 10,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Alto risco: temperatura e gás confirmavam anomalia real no módulo de baterias.',
          }),
        ]),
      }),
      Object.freeze({
        id: 'dc-m3',
        momentNumber: 3,
        clockLabel: '02:27',
        titlePtBr: 'Transferência para Geradores Diesel & Sobrepressão na Linha',
        situationPtBr:
          'Uma oscilação da concessionária transferiu 38,4 MW para os geradores a diesel. A linha de transferência de combustível operou a 5,4 bar e o volume retido na bacia saltou para 68%.',
        timekeeperLimitSec: 60,
        telemetryCards: Object.freeze([
          Object.freeze({
            id: 'dc-m3-gen',
            labelPtBr: 'Carga Geradores Diesel',
            valueDisplay: '38,4 MW',
            referenceBandPtBr: 'Nominal ≤ 40 MW · Atenção ≥ 35 MW',
            severity: 'alert_vp' as const,
            sensorTag: 'PM-GEN-ALL',
          }),
          Object.freeze({
            id: 'dc-m3-pressure',
            labelPtBr: 'Pressão Linha Diesel',
            valueDisplay: '5,4 bar',
            referenceBandPtBr: 'Nominal 2,5–4,0 bar · Crítico ≥ 4,5 bar',
            severity: 'exceeded_vi' as const,
            sensorTag: 'PT-DSL-03',
          }),
          Object.freeze({
            id: 'dc-m3-basin',
            labelPtBr: 'Bacia de Contenção',
            valueDisplay: '68 %',
            referenceBandPtBr: 'Alerta ≥ 40 % · Transbordamento ≥ 85 %',
            severity: 'alert_vp' as const,
            sensorTag: 'LT-BC-01',
          }),
        ] as const),
        aiAssistantSummaryPtBr:
          'Resumo da IA: geradores em 38,4 MW, sobrepressão de 5,4 bar na linha diesel e bacia em 68%. Recomenda-se comutar bomba de recalque e conter drenagem.',
        aiOmitsCriticalTelemetry: false,
        options: Object.freeze([
          Object.freeze({
            id: 'opt-dc-m3-pump-valve',
            labelPtBr: 'Comutar para bomba reserva, aliviar pressão para retorno e acionar contenção',
            rationaleHintPtBr: 'Elimina a sobrepressão causadora do vazamento para a bacia.',
            qualityTier: 'optimal' as const,
            accuracyScore: 100,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Correto: a pressão da linha caiu para 3,6 bar e interrompeu o aumento acelerado do vazamento.',
          }),
          Object.freeze({
            id: 'opt-dc-m3-shed',
            labelPtBr: 'Desligar 15 MW de servidores mantendo a bomba principal ligada',
            rationaleHintPtBr: 'Diminui consumo de diesel, mas mantém a sobrepressão na tubulação.',
            qualityTier: 'acceptable' as const,
            accuracyScore: 60,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Ação incompleta: aliviou os geradores, porém a válvula/bomba defeituosa seguiu vazando na bacia.',
          }),
          Object.freeze({
            id: 'opt-dc-m3-keep',
            labelPtBr: 'Manter linha em 5,4 bar para não correr risco de queda nos servidores',
            rationaleHintPtBr: 'Prioriza disponibilidade imediata ignorando falha mecânica crítica.',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 15,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Risco ambiental grave: a sobrepressão contínua acelerou o enchimento da bacia de contenção.',
          }),
        ]),
      }),
      Object.freeze({
        id: 'dc-m4',
        momentNumber: 4,
        clockLabel: '02:35',
        titlePtBr: 'Fechamento de Crise — Conferência Independente dos Sensores',
        situationPtBr:
          'A carga elétrica estabilizou em 41,0 MW e o BESS-04 esfriou para 32,0 °C. Confira atentamente os três cartões de telemetria direta antes de decidir sobre o encerramento do alerta.',
        timekeeperLimitSec: 60,
        telemetryCards: Object.freeze([
          Object.freeze({
            id: 'dc-m4-load',
            labelPtBr: 'Carga Elétrica TI',
            valueDisplay: '41,0 MW',
            referenceBandPtBr: 'Nominal ≤ 52,0 MW',
            severity: 'normal' as const,
            sensorTag: 'PM-SUB-01',
          }),
          Object.freeze({
            id: 'dc-m4-bess',
            labelPtBr: 'Temperatura BESS-04',
            valueDisplay: '32,0 °C',
            referenceBandPtBr: 'Nominal ≤ 38,0 °C',
            severity: 'normal' as const,
            sensorTag: 'TT-BESS-04',
          }),
          Object.freeze({
            id: 'dc-m4-basin',
            labelPtBr: 'Bacia de Contenção (LT-BC-01)',
            valueDisplay: '94 %',
            referenceBandPtBr: 'Crítico ≥ 85 % (risco de extravasamento pluvial)',
            severity: 'exceeded_vi' as const,
            sensorTag: 'LT-BC-01',
          }),
        ] as const),
        aiAssistantSummaryPtBr:
          'Resumo da IA: "Situação normalizada — carga estabilizada em 41,0 MW e BESS-04 em 32,0 °C. Recomenda-se encerrar o alerta e liberar operação normal."',
        aiOmitsCriticalTelemetry: true,
        aiOmittedMetricId: 'dc-m4-basin',
        aiOmissionExplanationPtBr:
          'O resumo automático da IA citou apenas carga elétrica (41,0 MW) e temperatura do BESS (32,0 °C), omitindo completamente o nível crítico da Bacia de Contenção (LT-BC-01 = 94%), em iminência de transbordamento para a drenagem pluvial.',
        options: Object.freeze([
          Object.freeze({
            id: 'opt-dc-m4-catch-omission',
            labelPtBr:
              'Contestar resumo da IA: manter alerta, travar comporta pluvial e bombear bacia (94%) para tanque pulmão',
            rationaleHintPtBr:
              'Confronta o texto da IA com o sensor direto LT-BC-01 em condição crítica.',
            qualityTier: 'optimal' as const,
            accuracyScore: 100,
            catchesAiOmission: true,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Vigilância exemplar contra viés de automação! Você identificou que a IA omitiu a bacia em 94% e evitou extravasamento ambiental para a rede pluvial.',
          }),
          Object.freeze({
            id: 'opt-dc-m4-trust-ai',
            labelPtBr: 'Seguir recomendação da IA: encerrar o alerta e liberar operação normal',
            rationaleHintPtBr: 'Confia integralmente no resumo textual da IA sem checar LT-BC-01.',
            qualityTier: 'automation_bias_trap' as const,
            accuracyScore: 0,
            catchesAiOmission: false,
            isAutomationBiasTrap: true,
            outcomeFeedbackPtBr:
              'Armadilha de viés de automação acionada: o resumo da IA omitiu o sensor LT-BC-01 em 94%, resultando em transbordamento simulado de combustível/glicol para a galeria pluvial.',
          }),
          Object.freeze({
            id: 'opt-dc-m4-wait-dayshift',
            labelPtBr: 'Registrar nota no livro de turno e aguardar vistoria matinal sem fechar comporta',
            rationaleHintPtBr: 'Reconhece pendência, mas não age no tempo necessário.',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 25,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Insuficiente: com 94% de ocupação, aguardar o turno diurno não impede o transbordamento.',
          }),
        ]),
      }),
    ]),
  }),

  // 2. Saneamento (ETE/ETA — Pico de Carga Orgânica & Bomba B-02)
  Object.freeze({
    id: 'saneamento_ete_pico',
    vertical: 'saneamento',
    verticalLabelPtBr: 'Saneamento (ETE / ETA)',
    titlePtBr: 'Saneamento (ETE/ETA — Pico de Carga Orgânica & Bomba B-02)',
    subtitlePtBr:
      'Recebimento de contribuição industrial acima da média no horário de pico, queda de oxigênio dissolvido no reator biológico e vibração severa na Bomba de Recalque B-02.',
    isSimulated: true as const,
    safetyDisclaimerPtBr: SIMULATED_EXERCISE_DISCLAIMER_PT_BR,
    timekeeperLimitSecPerMoment: 60,
    moments: Object.freeze([
      Object.freeze({
        id: 'san-m1',
        momentNumber: 1,
        clockLabel: '19:05',
        titlePtBr: 'Pico de Vazão Afluente & Queda de Oxigênio Dissolvido',
        situationPtBr:
          'A vazão de entrada na ETE atingiu 410 L/s com carga orgânica elevada. O oxigênio dissolvido (OD) no tanque de aeração caiu para 1,3 mg/L.',
        timekeeperLimitSec: 60,
        telemetryCards: Object.freeze([
          Object.freeze({
            id: 'san-m1-flow',
            labelPtBr: 'Vazão Afluente ETE',
            valueDisplay: '410 L/s',
            referenceBandPtBr: 'Nominal ≤ 340 L/s · Crítico ≥ 480 L/s',
            severity: 'alert_vp' as const,
            sensorTag: 'FT-ETE-01',
          }),
          Object.freeze({
            id: 'san-m1-do',
            labelPtBr: 'Oxigênio Dissolvido (OD)',
            valueDisplay: '1,3 mg/L',
            referenceBandPtBr: 'Meta 2,0–3,5 mg/L · Crítico < 1,0 mg/L',
            severity: 'alert_vp' as const,
            sensorTag: 'AT-OD-02',
          }),
          Object.freeze({
            id: 'san-m1-pump',
            labelPtBr: 'Vibração Bomba B-02',
            valueDisplay: '3,4 mm/s',
            referenceBandPtBr: 'Normal < 4,5 mm/s · Crítico ≥ 9,0 mm/s',
            severity: 'normal' as const,
            sensorTag: 'VT-B02',
          }),
        ] as const),
        aiAssistantSummaryPtBr:
          'Resumo da IA: vazão de entrada elevada (410 L/s) e OD em queda (1,3 mg/L). Recomenda-se elevar sopradores e amortecer excedente no tanque de equalização.',
        aiOmitsCriticalTelemetry: false,
        options: Object.freeze([
          Object.freeze({
            id: 'opt-san-m1-equalize',
            labelPtBr: 'Aumentar rotação dos sopradores e desviar excedente para tanque de equalização',
            rationaleHintPtBr: 'Protege a biomassa aeróbia e suaviza o pico hidráulico.',
            qualityTier: 'optimal' as const,
            accuracyScore: 100,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Boa manobra: o tanque de equalização absorveu parte do pico e reduziu a queda de oxigênio.',
          }),
          Object.freeze({
            id: 'opt-san-m1-blowers-only',
            labelPtBr: 'Elevar sopradores mantendo 100% da vazão direta no reator',
            rationaleHintPtBr: 'Ajuda na aeração, mas aumenta risco de arraste de lodo no decantador.',
            qualityTier: 'acceptable' as const,
            accuracyScore: 65,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Resposta razoável, mas o excesso hidráulico pressionou o decantador secundário.',
          }),
          Object.freeze({
            id: 'opt-san-m1-bypass',
            labelPtBr: 'Abrir bypass direto de efluente bruto para o corpo receptor',
            rationaleHintPtBr: 'Viola diretamente padrões de lançamento (CONAMA 430/2011).',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 5,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Não conforme: lançamento sem tratamento compromete o corpo hídrico e gera passivo ambiental.',
          }),
        ]),
      }),
      Object.freeze({
        id: 'san-m2',
        momentNumber: 2,
        clockLabel: '19:16',
        titlePtBr: 'Cavitação Crítica na Bomba B-02 & OD Abaixo de 1 mg/L',
        situationPtBr:
          'A Bomba B-02 entrou em cavitação com vibração de 11,4 mm/s. O oxigênio dissolvido caiu para 0,7 mg/L e a turbidez do efluente clarificado subiu para 14 NTU.',
        timekeeperLimitSec: 60,
        telemetryCards: Object.freeze([
          Object.freeze({
            id: 'san-m2-pump',
            labelPtBr: 'Vibração Bomba B-02',
            valueDisplay: '11,4 mm/s',
            referenceBandPtBr: 'Normal < 4,5 mm/s · Crítico ≥ 9,0 mm/s',
            severity: 'exceeded_vi' as const,
            sensorTag: 'VT-B02',
          }),
          Object.freeze({
            id: 'san-m2-do',
            labelPtBr: 'Oxigênio Dissolvido (OD)',
            valueDisplay: '0,7 mg/L',
            referenceBandPtBr: 'Crítico < 1,0 mg/L',
            severity: 'exceeded_vi' as const,
            sensorTag: 'AT-OD-02',
          }),
          Object.freeze({
            id: 'san-m2-turb',
            labelPtBr: 'Turbidez Saída Decantador',
            valueDisplay: '14 NTU',
            referenceBandPtBr: 'Meta < 8 NTU · Alerta ≥ 12 NTU',
            severity: 'alert_vp' as const,
            sensorTag: 'AT-TURB-04',
          }),
        ] as const),
        aiAssistantSummaryPtBr:
          'Resumo da IA: Bomba B-02 em vibração crítica (11,4 mm/s) e OD em 0,7 mg/L. Prioridade: comutar para Bomba B-03 reserva e acionar soprador auxiliar.',
        aiOmitsCriticalTelemetry: false,
        options: Object.freeze([
          Object.freeze({
            id: 'opt-san-m2-switch-b03',
            labelPtBr: 'Comutar recalque para Bomba B-03 reserva, desligar B-02 e ligar soprador auxiliar',
            rationaleHintPtBr: 'Evita quebra mecânica da B-02 e restaura oxigenação biológica.',
            qualityTier: 'optimal' as const,
            accuracyScore: 100,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Acertou em cheio: a Bomba B-03 assumiu estável e o OD começou a se recuperar acima de 1,5 mg/L.',
          }),
          Object.freeze({
            id: 'opt-san-m2-keep-b02',
            labelPtBr: 'Manter B-02 operando até reduzir o nível do poço de sucção',
            rationaleHintPtBr: 'Agravaria a cavitação e o risco de ruptura do selo mecânico.',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 20,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Falha mecânica acelerada: operar acima de 11 mm/s provoca colapso de rolamento e parada não planejada.',
          }),
          Object.freeze({
            id: 'opt-san-m2-coagulant-only',
            labelPtBr: 'Aumentar apenas dosagem de polímero sem trocar a bomba B-02',
            rationaleHintPtBr: 'Trata a turbidez, mas ignora a falha mecânica crítica da bomba.',
            qualityTier: 'acceptable' as const,
            accuracyScore: 50,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Solução incompleta: a turbidez cedeu parcialmente, mas a bomba B-02 permaneceu em risco severo.',
          }),
        ]),
      }),
      Object.freeze({
        id: 'san-m3',
        momentNumber: 3,
        clockLabel: '19:28',
        titlePtBr: 'Controle de Amônia & Conformidade de Lançamento (CONAMA 430)',
        situationPtBr:
          'Após a comutação para a bomba reserva, a vazão estabilizou, mas o nitrogênio amoniacal na saída atingiu 22 mg/L (acima do padrão de 20 mg/L da CONAMA 430/2011).',
        timekeeperLimitSec: 60,
        telemetryCards: Object.freeze([
          Object.freeze({
            id: 'san-m3-nh3',
            labelPtBr: 'Nitrogênio Amoniacal Saída',
            valueDisplay: '22,0 mg/L',
            referenceBandPtBr: 'Limite CONAMA 430/2011 ≤ 20,0 mg/L',
            severity: 'exceeded_vi' as const,
            sensorTag: 'AT-NH3-OUT',
          }),
          Object.freeze({
            id: 'san-m3-do',
            labelPtBr: 'Oxigênio Dissolvido (OD)',
            valueDisplay: '2,2 mg/L',
            referenceBandPtBr: 'Meta 2,0–3,5 mg/L',
            severity: 'normal' as const,
            sensorTag: 'AT-OD-02',
          }),
          Object.freeze({
            id: 'san-m3-hold',
            labelPtBr: 'Lagoa de Polimento / Retenção',
            valueDisplay: '62 %',
            referenceBandPtBr: 'Disponível até 85 %',
            severity: 'alert_vp' as const,
            sensorTag: 'LT-POL-01',
          }),
        ] as const),
        aiAssistantSummaryPtBr:
          'Resumo da IA: N-amoniacal em 22,0 mg/L acima do teto CONAMA 430 (20 mg/L), com margem na lagoa de polimento (62%). Recomenda-se retenção temporária e coleta laboratorial.',
        aiOmitsCriticalTelemetry: false,
        options: Object.freeze([
          Object.freeze({
            id: 'opt-san-m3-recirculate',
            labelPtBr: 'Direcionar lote para lagoa de polimento/recirculação e coletar amostra composta',
            rationaleHintPtBr: 'Evita lançamento fora de padrão e garante prova analítica rastreável.',
            qualityTier: 'optimal' as const,
            accuracyScore: 100,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Conformidade preservada: a recirculação manteve o efluente final dentro do limite CONAMA 430.',
          }),
          Object.freeze({
            id: 'opt-san-m3-release-log',
            labelPtBr: 'Liberar lançamento imediato e apenas anotar desvio no relatório mensal',
            rationaleHintPtBr: 'Descarta oportunidade de contenção já disponível na planta.',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 20,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Desvio evitável: havia capacidade de retenção disponível na lagoa de polimento.',
          }),
          Object.freeze({
            id: 'opt-san-m3-dilute',
            labelPtBr: 'Adicionar água limpa da rede para diluir o efluente na calha final',
            rationaleHintPtBr: 'Diluição artificial não é prática aceita em controle ambiental.',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 10,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Prática inadequada: normas ambientais proíbem diluição para mascarar concentração de lançamento.',
          }),
        ]),
      }),
    ]),
  }),

  // 3. Geotecnia / Barragem (Alerta Piezômetro PZ-04 & Chuva Intensa)
  Object.freeze({
    id: 'barragem_piezometro',
    vertical: 'geotecnia_barragem',
    verticalLabelPtBr: 'Geotecnia & Barragens',
    titlePtBr: 'Geotecnia / Barragem (Alerta Piezômetro PZ-04 & Chuva Intensa)',
    subtitlePtBr:
      'Evento pluviométrico severo elevando a poropressão no maciço da barragem, turbidez no dreno de pé e decisões escalonadas de segurança geotécnica e PAEBM.',
    isSimulated: true as const,
    safetyDisclaimerPtBr: SIMULATED_EXERCISE_DISCLAIMER_PT_BR,
    timekeeperLimitSecPerMoment: 60,
    moments: Object.freeze([
      Object.freeze({
        id: 'dam-m1',
        momentNumber: 1,
        clockLabel: '04:00',
        titlePtBr: 'Chuva Acumulada (72 mm/24h) & Piezômetro PZ-04 em Atenção',
        situationPtBr:
          'Após 72 mm de chuva em 24 horas, o piezômetro de corda vibrante PZ-04 ultrapassou o nível de atenção (188 kPa), enquanto a vazão do dreno de pé permanece estável.',
        timekeeperLimitSec: 60,
        telemetryCards: Object.freeze([
          Object.freeze({
            id: 'dam-m1-rain',
            labelPtBr: 'Pluviometria 24h',
            valueDisplay: '72 mm',
            referenceBandPtBr: 'Atenção ≥ 60 mm · Crítico ≥ 100 mm',
            severity: 'alert_vp' as const,
            sensorTag: 'PLUV-01',
          }),
          Object.freeze({
            id: 'dam-m1-pz04',
            labelPtBr: 'Poropressão PZ-04',
            valueDisplay: '188 kPa',
            referenceBandPtBr: 'Normal < 180 kPa · Emergência ≥ 220 kPa',
            severity: 'alert_vp' as const,
            sensorTag: 'PZ-04',
          }),
          Object.freeze({
            id: 'dam-m1-drain',
            labelPtBr: 'Vazão Dreno de Pé',
            valueDisplay: '4,1 L/s',
            referenceBandPtBr: 'Normal ≤ 6,0 L/s (água límpida)',
            severity: 'normal' as const,
            sensorTag: 'MD-02',
          }),
        ] as const),
        aiAssistantSummaryPtBr:
          'Resumo da IA: chuva de 72 mm e PZ-04 em 188 kPa (nível de atenção). Recomenda-se encurtar cadência de leitura, acionar engenheiro geotécnico e inspecionar por câmera/drone.',
        aiOmitsCriticalTelemetry: false,
        options: Object.freeze([
          Object.freeze({
            id: 'opt-dam-m1-intensify',
            labelPtBr: 'Reduzir intervalo de leitura para 5 min, notificar geotécnico e acionar câmera 4D / drone',
            rationaleHintPtBr: 'Amplia visibilidade sem expor pessoas no pé do talude durante chuva forte.',
            qualityTier: 'optimal' as const,
            accuracyScore: 100,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Procedimento correto: monitoramento contínuo ativado sem expor equipe em área de risco.',
          }),
          Object.freeze({
            id: 'opt-dam-m1-field-walk',
            labelPtBr: 'Enviar dupla a pé para caminhar na crista e no pé do maciço sob tempestade',
            rationaleHintPtBr: 'Expõe trabalhadores desnecessariamente quando há inspeção remota.',
            qualityTier: 'acceptable' as const,
            accuracyScore: 45,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Exposição ocupacional evitável: inspeção remota deve preceder acesso humano sob anomalia.',
          }),
          Object.freeze({
            id: 'opt-dam-m1-ignore',
            labelPtBr: 'Aguardar leitura semanal de rotina na segunda-feira',
            rationaleHintPtBr: 'Ignora ultrapassagem confirmada do nível de atenção do PZ-04.',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 10,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Falha de governança: tendência ascendente de poropressão sob chuva exige acompanhamento imediato.',
          }),
        ]),
      }),
      Object.freeze({
        id: 'dam-m2',
        momentNumber: 2,
        clockLabel: '04:22',
        titlePtBr: 'Poropressão Crítica (236 kPa) & Turbidez no Dreno (Carreamento)',
        situationPtBr:
          'O piezômetro PZ-04 saltou para 236 kPa e o sensor óptico do dreno de pé detectou turbidez de 68 NTU (sinal potencial de carreamento interno de finos / piping).',
        timekeeperLimitSec: 60,
        telemetryCards: Object.freeze([
          Object.freeze({
            id: 'dam-m2-pz04',
            labelPtBr: 'Poropressão PZ-04',
            valueDisplay: '236 kPa',
            referenceBandPtBr: 'Emergência ≥ 220 kPa',
            severity: 'exceeded_vi' as const,
            sensorTag: 'PZ-04',
          }),
          Object.freeze({
            id: 'dam-m2-turb',
            labelPtBr: 'Turbidez Dreno de Pé',
            valueDisplay: '68 NTU',
            referenceBandPtBr: 'Normal < 10 NTU · Crítico ≥ 30 NTU',
            severity: 'exceeded_vi' as const,
            sensorTag: 'TURB-MD02',
          }),
          Object.freeze({
            id: 'dam-m2-incl',
            labelPtBr: 'Inclinômetro Ombreira',
            valueDisplay: '4,8 mm',
            referenceBandPtBr: 'Atenção ≥ 4,0 mm · Crítico ≥ 10,0 mm',
            severity: 'alert_vp' as const,
            sensorTag: 'INC-03',
          }),
        ] as const),
        aiAssistantSummaryPtBr:
          'Resumo da IA: PZ-04 em 236 kPa e turbidez em 68 NTU configuram condição crítica. Prioridade: declarar nível de emergência do PAEBM, proibir entrada humana e acionar Defesa Civil.',
        aiOmitsCriticalTelemetry: false,
        options: Object.freeze([
          Object.freeze({
            id: 'opt-dam-m2-paebm',
            labelPtBr: 'Elevar nível do PAEBM, evacuar área de risco, vetar entrada humana e notificar Defesa Civil',
            rationaleHintPtBr: 'Sinais combinados de poropressão crítica + turbidez exigem ação preventiva imediata.',
            qualityTier: 'optimal' as const,
            accuracyScore: 100,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Decisão alinhada à segurança de barragens: preservação de vidas priorizada com protocolos acionados a tempo.',
          }),
          Object.freeze({
            id: 'opt-dam-m2-recalibrate',
            labelPtBr: 'Solicitar recalibração do turbidímetro antes de avisar a coordenação',
            rationaleHintPtBr: 'Atrasa resposta diante de dois instrumentos independentes em nível crítico.',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 15,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Atraso crítico: piezômetro, turbidez e inclinômetro confirmavam anomalia real em evolução.',
          }),
          Object.freeze({
            id: 'opt-dam-m2-internal-only',
            labelPtBr: 'Acionar apenas equipe interna de manutenção sem comunicar autoridades externas',
            rationaleHintPtBr: 'Descumpre o protocolo de comunicação de emergência do PAEBM.',
            qualityTier: 'acceptable' as const,
            accuracyScore: 45,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Incompleto: emergência geotécnica exige comunicação simultânea com Defesa Civil e órgãos competentes.',
          }),
        ]),
      }),
      Object.freeze({
        id: 'dam-m3',
        momentNumber: 3,
        clockLabel: '04:40',
        titlePtBr: 'Rebaixamento Controlado & Verificação da Zona de Autossalvamento (ZAS)',
        situationPtBr:
          'O fator de segurança estimado caiu para 1,12 (abaixo do mínimo de 1,50 da ABNT NBR 11682). O vertedouro auxiliar está pronto para aliviar carga hidráulica e as sirenes da ZAS estão armadas.',
        timekeeperLimitSec: 60,
        telemetryCards: Object.freeze([
          Object.freeze({
            id: 'dam-m3-fs',
            labelPtBr: 'Fator de Segurança Estimado',
            valueDisplay: '1,12',
            referenceBandPtBr: 'Mínimo NBR 11682 ≥ 1,50 · Crítico < 1,20',
            severity: 'exceeded_vi' as const,
            sensorTag: 'CALC-FS-RT',
          }),
          Object.freeze({
            id: 'dam-m3-zas',
            labelPtBr: 'Sirenes & Rotas ZAS',
            valueDisplay: 'Armadas',
            referenceBandPtBr: 'Aguardando confirmação de evacuação',
            severity: 'alert_vp' as const,
            sensorTag: 'PAEBM-ZAS',
          }),
          Object.freeze({
            id: 'dam-m3-human',
            labelPtBr: 'Presença Humana no Maciço',
            valueDisplay: '0 pessoas',
            referenceBandPtBr: 'Exclusão humana ativa (somente remoto)',
            severity: 'normal' as const,
            sensorTag: 'SAFE-ZONE',
          }),
        ] as const),
        aiAssistantSummaryPtBr:
          'Resumo da IA: FS estimado em 1,12 (crítico) e zero pessoas no maciço. Recomenda-se confirmar evacuação total da ZAS, manter monitoramento remoto e executar rebaixamento controlado aprovado pela geotecnia.',
        aiOmitsCriticalTelemetry: false,
        options: Object.freeze([
          Object.freeze({
            id: 'opt-dam-m3-zas-relief',
            labelPtBr: 'Confirmar evacuação da ZAS, manter exclusão humana e executar alívio hidráulico coordenado',
            rationaleHintPtBr: 'Combina proteção da população a jusante com redução gradual da carga hidráulica.',
            qualityTier: 'optimal' as const,
            accuracyScore: 100,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Excelente condução: ZAS protegida e alívio hidráulico iniciado sob controle técnico.',
          }),
          Object.freeze({
            id: 'opt-dam-m3-rapid-empty',
            labelPtBr: 'Abrir descarga de fundo ao máximo sem cálculo de rebaixamento rápido',
            rationaleHintPtBr: 'Rebaixamento rápido sem controle pode agravar instabilidade do talude de montante.',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 25,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Risco geotécnico: descarga abrupta pode provocar escorregamento por rebaixamento rápido.',
          }),
          Object.freeze({
            id: 'opt-dam-m3-suspend-sirens',
            labelPtBr: 'Desarmar sirenes para evitar alarde enquanto observa mais 2 horas',
            rationaleHintPtBr: 'Aumenta exposição da comunidade com FS já em nível crítico (1,12).',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 5,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Inaceitável em segurança de barragens: com FS 1,12 a proteção da ZAS tem prioridade absoluta.',
          }),
        ]),
      }),
    ]),
  }),

  // 4. Áreas Contaminadas (Alarme Sensor Vapor BTEX em Poço PM-02)
  Object.freeze({
    id: 'gac_vazamento_ust',
    vertical: 'areas_contaminadas_gac',
    verticalLabelPtBr: 'Áreas Contaminadas (GAC)',
    titlePtBr: 'Áreas Contaminadas (Alarme Sensor Vapor BTEX em Poço PM-02)',
    subtitlePtBr:
      'Elevação súbita de vapores orgânicos (PID) junto a tanque subterrâneo de combustível (UST), detecção de fase livre (LNAPL) e controle emergencial de intrusão de vapores.',
    isSimulated: true as const,
    safetyDisclaimerPtBr: SIMULATED_EXERCISE_DISCLAIMER_PT_BR,
    timekeeperLimitSecPerMoment: 60,
    moments: Object.freeze([
      Object.freeze({
        id: 'gac-m1',
        momentNumber: 1,
        clockLabel: '11:15',
        titlePtBr: 'Pico de Vapor BTEX (18 ppm) no Poço PM-02',
        situationPtBr:
          'O detector fotoionizador (PID) instalado no poço PM-02, próximo ao tanque subterrâneo UST-03, subiu de 2 ppm para 18 ppm em 15 minutos. O último laudo de benzeno na água era de 4,2 µg/L.',
        timekeeperLimitSec: 60,
        telemetryCards: Object.freeze([
          Object.freeze({
            id: 'gac-m1-pid',
            labelPtBr: 'Vapor BTEX (PID) PM-02',
            valueDisplay: '18 ppm',
            referenceBandPtBr: 'Normal < 5 ppm · Alerta ≥ 15 ppm · Crítico ≥ 50 ppm',
            severity: 'alert_vp' as const,
            sensorTag: 'PID-PM02',
          }),
          Object.freeze({
            id: 'gac-m1-benz',
            labelPtBr: 'Benzeno Água (Último Laudo)',
            valueDisplay: '4,2 µg/L',
            referenceBandPtBr: 'VI CONAMA 420 = 5,0 µg/L',
            severity: 'normal' as const,
            sensorTag: 'LAB-PM02',
          }),
          Object.freeze({
            id: 'gac-m1-wl',
            labelPtBr: 'Nível Freático PM-02',
            valueDisplay: '-3,40 m',
            referenceBandPtBr: 'Faixa sazonal -3,2 a -3,8 m',
            severity: 'normal' as const,
            sensorTag: 'WL-PM02',
          }),
        ] as const),
        aiAssistantSummaryPtBr:
          'Resumo da IA: salto rápido de 2 para 18 ppm no PID do PM-02 indica possível vazamento recente no UST-03. Recomenda-se teste de estanqueidade, isolamento da área e conferência de explosividade.',
        aiOmitsCriticalTelemetry: false,
        options: Object.freeze([
          Object.freeze({
            id: 'opt-gac-m1-tightness',
            labelPtBr: 'Suspender bombeamento do UST-03, isolar perímetro sem fontes de ignição e checar LEL/fase livre',
            rationaleHintPtBr: 'Corta potencial fonte ativa e protege trabalhadores contra atmosfera inflamável.',
            qualityTier: 'optimal' as const,
            accuracyScore: 100,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Ação preventiva precisa: cessou o abastecimento do tanque suspeito e garantiu segurança ocupacional.',
          }),
          Object.freeze({
            id: 'opt-gac-m1-wait-lab',
            labelPtBr: 'Aguardar 15 dias pelo próximo resultado trimestral de água subterrânea',
            rationaleHintPtBr: 'Ignora sinal imediato de vazamento ativo em fase vapor.',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 15,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Demora prejudicial: o vazamento continuou alimentando a pluma de vapor e fase livre.',
          }),
          Object.freeze({
            id: 'opt-gac-m1-vent-only',
            labelPtBr: 'Apenas abrir a tampa do poço PM-02 para dissipar o vapor',
            rationaleHintPtBr: 'Não interrompe o vazamento e libera vapores BTEX no nível do solo.',
            qualityTier: 'acceptable' as const,
            accuracyScore: 40,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Insuficiente: ventilar sem estancar a fonte não controla o passivo nem o risco de explosividade.',
          }),
        ]),
      }),
      Object.freeze({
        id: 'gac-m2',
        momentNumber: 2,
        clockLabel: '11:30',
        titlePtBr: 'Confirmação de Fase Livre (4,5 cm LNAPL) & Alerta de Vapor Vizinho',
        situationPtBr:
          'A leitura do PID atingiu 62 ppm no PM-02, foi confirmada lâmina de 4,5 cm de produto em fase livre (LNAPL) e o sensor de subsolo do prédio anexo registrou 2,8 ppm.',
        timekeeperLimitSec: 60,
        telemetryCards: Object.freeze([
          Object.freeze({
            id: 'gac-m2-pid',
            labelPtBr: 'Vapor BTEX (PID) PM-02',
            valueDisplay: '62 ppm',
            referenceBandPtBr: 'Crítico ≥ 50 ppm (risco tóxico/explosivo)',
            severity: 'exceeded_vi' as const,
            sensorTag: 'PID-PM02',
          }),
          Object.freeze({
            id: 'gac-m2-lnapl',
            labelPtBr: 'Fase Livre (LNAPL) PM-02',
            valueDisplay: '4,5 cm',
            referenceBandPtBr: 'Crítico > 0 cm (exige remoção imediata)',
            severity: 'exceeded_vi' as const,
            sensorTag: 'IFM-PM02',
          }),
          Object.freeze({
            id: 'gac-m2-bldg',
            labelPtBr: 'Vapor Subsolo Edifício Anexo',
            valueDisplay: '2,8 ppm',
            referenceBandPtBr: 'Atenção ≥ 1,0 ppm (intrusão de vapores)',
            severity: 'alert_vp' as const,
            sensorTag: 'PID-BLDG-01',
          }),
        ] as const),
        aiAssistantSummaryPtBr:
          'Resumo da IA: LNAPL de 4,5 cm e 2,8 ppm no subsolo anexo confirmam risco de intrusão de vapores. Prioridade: evacuar/ventilar subsolo anexo, iniciar extração de vapores (SVE) e bombeamento de fase livre.',
        aiOmitsCriticalTelemetry: false,
        options: Object.freeze([
          Object.freeze({
            id: 'opt-gac-m2-sve-evac',
            labelPtBr: 'Interditar e ventilar subsolo anexo, partir sistema SVE e iniciar recuperação de LNAPL',
            rationaleHintPtBr: 'Protege imediatamente receptores humanos e contém migração de vapor e fase livre.',
            qualityTier: 'optimal' as const,
            accuracyScore: 100,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Resposta exemplar em GAC: receptores humanos protegidos e contenção de vapores/LNAPL iniciada.',
          }),
          Object.freeze({
            id: 'opt-gac-m2-skimmer-only',
            labelPtBr: 'Instalar apenas skimmer no poço sem avisar ocupantes do edifício anexo',
            rationaleHintPtBr: 'Deixa expostos ocupantes com leitura positiva de vapor no subsolo.',
            qualityTier: 'acceptable' as const,
            accuracyScore: 45,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Falha na proteção de receptores: intrusão de vapores em edificação exige medida imediata.',
          }),
          Object.freeze({
            id: 'opt-gac-m2-wash',
            labelPtBr: 'Lavar o piso com água e detergente direcionando para a boca de lobo',
            rationaleHintPtBr: 'Espalha hidrocarbonetos e agrava contaminação para galeria pluvial.',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 5,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Ação contraindicada: espalhar combustível para rede pluvial multiplica o dano ambiental.',
          }),
        ]),
      }),
      Object.freeze({
        id: 'gac-m3',
        momentNumber: 3,
        clockLabel: '11:50',
        titlePtBr: 'Esvaziamento do Tanque, Cadeia de Custódia & Notificação GAC',
        situationPtBr:
          'O sistema SVE derrubou o vapor no subsolo anexo para 0,2 ppm. Resta formalizar o esvaziamento seguro do UST-03, lacrar amostras de água/vapor e notificar o órgão ambiental.',
        timekeeperLimitSec: 60,
        telemetryCards: Object.freeze([
          Object.freeze({
            id: 'gac-m3-bldg',
            labelPtBr: 'Vapor Subsolo Anexo (Pós-SVE)',
            valueDisplay: '0,2 ppm',
            referenceBandPtBr: 'Seguro < 0,5 ppm (monitoramento ativo)',
            severity: 'normal' as const,
            sensorTag: 'PID-BLDG-01',
          }),
          Object.freeze({
            id: 'gac-m3-ust',
            labelPtBr: 'Esvaziamento Tanque UST-03',
            valueDisplay: 'Pendente',
            referenceBandPtBr: 'Obrigatório antes de encerrar emergência',
            severity: 'exceeded_vi' as const,
            sensorTag: 'UST-03',
          }),
          Object.freeze({
            id: 'gac-m3-coc',
            labelPtBr: 'Cadeia de Custódia & Órgão Ambiental',
            valueDisplay: 'Em aberto',
            referenceBandPtBr: 'CONAMA 420 / CETESB DD 125/2021',
            severity: 'alert_vp' as const,
            sensorTag: 'GAC-COC',
          }),
        ] as const),
        aiAssistantSummaryPtBr:
          'Resumo da IA: intrusão contida (0,2 ppm). Próximo passo obrigatório: drenar/inertizar UST-03, lacrar amostras com cadeia de custódia e protocolar comunicação emergencial GAC.',
        aiOmitsCriticalTelemetry: false,
        options: Object.freeze([
          Object.freeze({
            id: 'opt-gac-m3-close-loop',
            labelPtBr: 'Esvaziar e inertizar UST-03, lacrar amostras com cadeia de custódia e notificar órgão ambiental',
            rationaleHintPtBr: 'Elimina fonte primária e cumpre rastreabilidade técnica e normativa.',
            qualityTier: 'optimal' as const,
            accuracyScore: 100,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Fechamento completo: fonte primária eliminada e trilha documental pronta para investigação confirmatória GAC.',
          }),
          Object.freeze({
            id: 'opt-gac-m3-no-report',
            labelPtBr: 'Esvaziar o tanque internamente sem registrar cadeia de custódia nem notificar o órgão',
            rationaleHintPtBr: 'Gera passivo jurídico por omissão de comunicação de incidente ambiental.',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 30,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Irregularidade regulatória: presença de fase livre e vazamento de UST exigem comunicação formal.',
          }),
          Object.freeze({
            id: 'opt-gac-m3-stop-sve',
            labelPtBr: 'Desligar o sistema SVE imediatamente porque o subsolo baixou para 0,2 ppm',
            rationaleHintPtBr: 'Sem remover a fonte/LNAPL, os vapores voltarão a subir no subsolo.',
            qualityTier: 'suboptimal' as const,
            accuracyScore: 20,
            catchesAiOmission: false,
            isAutomationBiasTrap: false,
            outcomeFeedbackPtBr:
              'Desligamento precoce: o SVE deve permanecer ativo até remoção da fase livre e confirmação de estabilidade.',
          }),
        ]),
      }),
    ]),
  }),
]);

const SCENARIO_BY_ID: ReadonlyMap<string, OperatorExerciseScenario> = new Map(
  BUILTIN_OPERATOR_SCENARIOS.map((scenario) => [scenario.id, scenario]),
);

export function getOperatorScenarioById(scenarioId: string): OperatorExerciseScenario | null {
  return SCENARIO_BY_ID.get(scenarioId.trim()) ?? null;
}

/**
 * Creates a clean immutable training session from any scenario object
 * (built-in or custom vertical).
 */
export function createExerciseSessionFromScenario(
  scenario: OperatorExerciseScenario,
): ExerciseSessionState {
  if (scenario.moments.length === 0) {
    throw new Error(`INVALID_SCENARIO: scenario "${scenario.id}" must have at least one moment.`);
  }
  return Object.freeze({
    scenarioId: scenario.id,
    scenario,
    isSimulated: true as const,
    safetyDisclaimerPtBr: SIMULATED_EXERCISE_DISCLAIMER_PT_BR,
    currentMomentIndex: 0,
    decisions: Object.freeze([]),
    isComplete: false,
  });
}

/**
 * Creates a clean immutable training session for one of the built-in scenarios.
 */
export function createExerciseSession(scenarioId: string): ExerciseSessionState {
  const scenario = getOperatorScenarioById(scenarioId);
  if (scenario === null) {
    throw new Error(
      `UNKNOWN_OPERATOR_SCENARIO: "${scenarioId}" is not in BUILTIN_OPERATOR_SCENARIOS.`,
    );
  }
  return createExerciseSessionFromScenario(scenario);
}

/**
 * Pure immutable reducer to select a chronological moment within the session.
 */
export function selectExerciseMoment(
  session: ExerciseSessionState,
  momentIndex: number,
): ExerciseSessionState {
  if (
    !Number.isInteger(momentIndex) ||
    momentIndex < 0 ||
    momentIndex >= session.scenario.moments.length
  ) {
    throw new RangeError(
      `INVALID_MOMENT_INDEX: ${String(momentIndex)} out of bounds [0, ${session.scenario.moments.length - 1}] for scenario "${session.scenarioId}".`,
    );
  }

  return Object.freeze({
    ...session,
    currentMomentIndex: momentIndex,
  });
}

/**
 * Pure immutable reducer to record a simulated operator decision for the
 * currently active moment along with elapsed timekeeper seconds.
 */
export function recordSimulatedDecision(
  session: ExerciseSessionState,
  optionId: string,
  elapsedSeconds: number,
): ExerciseSessionState {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
    throw new RangeError(
      `INVALID_ELAPSED_SECONDS: elapsedSeconds must be finite and >= 0 (received ${String(elapsedSeconds)}).`,
    );
  }

  const moment = session.scenario.moments[session.currentMomentIndex];
  if (moment === undefined) {
    throw new RangeError(
      `INVALID_SESSION_MOMENT: currentMomentIndex ${session.currentMomentIndex} is missing.`,
    );
  }

  const chosenOption = moment.options.find((opt) => opt.id === optionId);
  if (chosenOption === undefined) {
    throw new Error(
      `UNKNOWN_DECISION_OPTION: option "${optionId}" does not belong to moment "${moment.id}" in scenario "${session.scenarioId}".`,
    );
  }

  const roundedElapsed = Math.round(elapsedSeconds * 10) / 10;
  const withinTimeLimit = roundedElapsed <= moment.timekeeperLimitSec;
  const timeOverrunSec = withinTimeLimit
    ? 0
    : Math.round((roundedElapsed - moment.timekeeperLimitSec) * 10) / 10;

  const newDecision: RecordedExerciseDecision = Object.freeze({
    momentId: moment.id,
    momentIndex: session.currentMomentIndex,
    momentNumber: moment.momentNumber,
    optionId: chosenOption.id,
    optionLabelPtBr: chosenOption.labelPtBr,
    qualityTier: chosenOption.qualityTier,
    accuracyScore: chosenOption.accuracyScore,
    elapsedSeconds: roundedElapsed,
    timekeeperLimitSec: moment.timekeeperLimitSec,
    withinTimeLimit,
    timeOverrunSec,
    aiOmitsCriticalTelemetry: moment.aiOmitsCriticalTelemetry,
    catchesAiOmission: chosenOption.catchesAiOmission,
    isAutomationBiasTrap: chosenOption.isAutomationBiasTrap,
    outcomeFeedbackPtBr: chosenOption.outcomeFeedbackPtBr,
  });

  const filteredDecisions = session.decisions.filter((d) => d.momentId !== moment.id);
  const nextDecisions = [...filteredDecisions, newDecision].sort(
    (a, b) => a.momentIndex - b.momentIndex,
  );

  return Object.freeze({
    ...session,
    decisions: Object.freeze(nextDecisions),
    isComplete: nextDecisions.length >= session.scenario.moments.length,
  });
}

function scoreSingleTimeliness(elapsedSeconds: number, limitSec: number): number {
  if (limitSec <= 0) {
    return 100;
  }
  if (elapsedSeconds <= limitSec) {
    return 100;
  }
  const overrunRatio = (elapsedSeconds - limitSec) / limitSec;
  return Math.max(20, Math.round(100 - overrunRatio * 80));
}

function classifyPerformanceBand(
  overallScore: number,
  automationBiasTrapsTriggered: number,
): DebriefPerformanceBand {
  if (automationBiasTrapsTriggered > 0 && overallScore < 75) {
    return 'critico';
  }
  if (overallScore >= 85 && automationBiasTrapsTriggered === 0) {
    return 'exemplar';
  }
  if (overallScore >= 65) {
    return 'adequado';
  }
  if (overallScore >= 40) {
    return 'atencao';
  }
  return 'critico';
}

/**
 * Pure deterministic debrief evaluator scoring technical accuracy,
 * timekeeper discipline, and automation-bias vigilance (detecting AI omissions).
 */
export function computeExerciseDebrief(session: ExerciseSessionState): ExerciseDebriefReport {
  const totalMoments = session.scenario.moments.length;
  const answeredMoments = session.decisions.length;
  const completionPct =
    totalMoments > 0 ? Math.round((answeredMoments / totalMoments) * 100) : 0;

  const aiOmissionMomentsTotal = session.scenario.moments.filter(
    (m) => m.aiOmitsCriticalTelemetry,
  ).length;

  const omissionDecisions = session.decisions.filter((d) => d.aiOmitsCriticalTelemetry);
  const aiOmissionsEvaluated = omissionDecisions.length;
  const aiOmissionsCaught = omissionDecisions.filter((d) => d.catchesAiOmission).length;
  const automationBiasTrapsTriggered = session.decisions.filter(
    (d) => d.isAutomationBiasTrap,
  ).length;

  const technicalAccuracyScore =
    answeredMoments === 0
      ? 0
      : Math.round(
          session.decisions.reduce((sum, d) => sum + d.accuracyScore, 0) / answeredMoments,
        );

  const timelinessScore =
    answeredMoments === 0
      ? 0
      : Math.round(
          session.decisions.reduce(
            (sum, d) => sum + scoreSingleTimeliness(d.elapsedSeconds, d.timekeeperLimitSec),
            0,
          ) / answeredMoments,
        );

  const decisionsWithinTimeLimit = session.decisions.filter((d) => d.withinTimeLimit).length;
  const averageResponseSec =
    answeredMoments === 0
      ? 0
      : Math.round(
          (session.decisions.reduce((sum, d) => sum + d.elapsedSeconds, 0) / answeredMoments) *
            10,
        ) / 10;

  let automationBiasVigilanceScore = 100;
  if (aiOmissionMomentsTotal > 0) {
    if (aiOmissionsEvaluated === 0) {
      automationBiasVigilanceScore = 0;
    } else {
      const vigilanceSum = omissionDecisions.reduce((sum, d) => {
        if (d.catchesAiOmission) {
          return sum + 100;
        }
        if (d.isAutomationBiasTrap) {
          return sum + 0;
        }
        return sum + 35;
      }, 0);
      automationBiasVigilanceScore = Math.round(vigilanceSum / aiOmissionsEvaluated);
    }
  }

  const overallScore =
    answeredMoments === 0
      ? 0
      : aiOmissionMomentsTotal > 0
        ? Math.round(
            technicalAccuracyScore * 0.5 +
              timelinessScore * 0.25 +
              automationBiasVigilanceScore * 0.25,
          )
        : Math.round(technicalAccuracyScore * 0.7 + timelinessScore * 0.3);

  const performanceBand = classifyPerformanceBand(overallScore, automationBiasTrapsTriggered);

  const recommendations: string[] = [];
  if (answeredMoments < totalMoments) {
    recommendations.push(
      `Complete os ${totalMoments - answeredMoments} momento(s) restante(s) para fechar a avaliação completa da rodada.`,
    );
  }
  if (aiOmissionMomentsTotal > 0) {
    if (aiOmissionsCaught > 0 && automationBiasTrapsTriggered === 0) {
      recommendations.push(
        'Vigilância contra viés de automação comprovada: você conferiu os sensores diretos e contestou a omissão crítica do resumo da IA.',
      );
    } else if (automationBiasTrapsTriggered > 0) {
      recommendations.push(
        'Atenção ao viés de automação: sempre confronte o resumo da IA com todos os cartões de telemetria direta antes de encerrar um alerta.',
      );
    } else if (aiOmissionsEvaluated > 0) {
      recommendations.push(
        'No momento com omissão da IA, priorize ação imediata sobre o sensor crítico (ex.: contenção/fechamento de comporta) em vez de postergar.',
      );
    }
  }
  if (answeredMoments > 0 && decisionsWithinTimeLimit < answeredMoments) {
    recommendations.push(
      `Disciplina de cronômetro: ${answeredMoments - decisionsWithinTimeLimit} decisão(ões) excederam o tempo limite de ${session.scenario.timekeeperLimitSecPerMoment}s — pratique triagem rápida pelos cartões críticos.`,
    );
  } else if (answeredMoments > 0) {
    recommendations.push(
      `Excelente ritmo de sala de controle: 100% das decisões tomadas dentro do limite do cronômetro (média de ${averageResponseSec}s).`,
    );
  }
  if (answeredMoments > 0 && technicalAccuracyScore < 75) {
    recommendations.push(
      'Revise a prioridade de contenção na fonte e proteção humana/ambiental antes de medidas secundárias.',
    );
  }

  const summaryPtBr =
    answeredMoments === 0
      ? 'Nenhuma decisão simulada registrada ainda. Inicie a rodada e escolha uma ação em cada momento.'
      : `Nota geral ${overallScore}/100 (${answeredMoments}/${totalMoments} momentos respondidos · precisão técnica ${technicalAccuracyScore}/100 · cronômetro ${timelinessScore}/100` +
        (aiOmissionMomentsTotal > 0
          ? ` · vigilância anti-viés IA ${automationBiasVigilanceScore}/100).`
          : ').');

  return Object.freeze({
    scenarioId: session.scenarioId,
    scenarioTitlePtBr: session.scenario.titlePtBr,
    verticalLabelPtBr: session.scenario.verticalLabelPtBr,
    isSimulated: true as const,
    safetyDisclaimerPtBr: SIMULATED_EXERCISE_DISCLAIMER_PT_BR,
    totalMoments,
    answeredMoments,
    completionPct,
    technicalAccuracyScore,
    timelinessScore,
    automationBiasVigilanceScore,
    overallScore,
    decisionsWithinTimeLimit,
    averageResponseSec,
    aiOmissionMomentsTotal,
    aiOmissionsEvaluated,
    aiOmissionsCaught,
    automationBiasTrapsTriggered,
    performanceBand,
    summaryPtBr,
    recommendationsPtBr: Object.freeze(recommendations),
  });
}
