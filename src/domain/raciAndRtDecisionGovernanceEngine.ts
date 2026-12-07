// AGPL-3.0-only - Clean-room Universal RACI Accountability Matrix, RT Technical Decision Governance & Dynamic Complexity Seal Pricing Engine.
// Pure Web + Node 22 TypeScript: ZERO node:* imports, ZERO DOM browser globals, ZERO any, ZERO emojis, ZERO em/en-dashes.

import type {
  Iso4217Code,
  ProjectRaciMatrix,
  RaciActivityRow,
  RaciAssigneeProfile,
  RaciRoleCode,
  RaciStakeholderId,
  RtDecisionLifecycleStatus,
  RtFailureEscalationTarget,
  RtFailureImpactBreakdown,
  RtFailureSeverity,
  RtTechnicalDecisionRecord,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import { isValidRtReviewerRegistryCode } from './blindPrizePoolMonetizationEngine.ts';
import {
  computeEcbtMetaComplexityProfile,
  deriveDynamicLean4MandateFromSnapshot,
  extractBaselineMetricFromSnapshot,
  validateAndNormalizeRlRtMandate,
} from './ecbtToLean4ObjectiveEngine.ts';
import { getIso4217MinorExponent } from './universalDimensionalAndCartridgeCore.ts';

export type {
  Iso4217Code,
  ProjectRaciMatrix,
  RaciActivityRow,
  RaciAssigneeProfile,
  RaciRoleCode,
  RaciStakeholderId,
  RtDecisionLifecycleStatus,
  RtFailureEscalationTarget,
  RtFailureImpactBreakdown,
  RtFailureSeverity,
  RtTechnicalDecisionRecord,
  TwinProjectSnapshot,
};

export const RACI_GOVERNANCE_SCHEMA_VERSION = 'ecbt.raci/1.0.0' as const;

export const UNBOUND_ASSIGNEE_PLACEHOLDER_PT_BR =
  'Não vinculado (definir responsável)' as const;

export const RACI_STAKEHOLDER_ORDER: readonly RaciStakeholderId[] = Object.freeze([
  'MODELER',
  'RT',
  'RL',
  'AUDITOR',
  'FIELD_LAB',
  'EXTERNAL_AUTHORITY',
]);

export const RACI_STAKEHOLDER_LABELS_PT_BR: Readonly<Record<RaciStakeholderId, string>> =
  Object.freeze({
    MODELER: 'Modelador Técnico (Isento R$ 0,00)',
    RT: 'Responsável Técnico (RT · CREA/CRQ/CFT)',
    RL: 'Responsável Legal / Diretoria (RL · Assinatura Grátis)',
    AUDITOR: 'Auditor / Verificador Independente (Assinatura Grátis)',
    FIELD_LAB: 'Campo & Laboratório Acreditado',
    EXTERNAL_AUTHORITY: 'Órgão Ambiental / Defesa Civil / Terceiros',
  });

export const RACI_ROLE_CODE_LABELS_PT_BR: Readonly<
  Record<
    RaciRoleCode,
    {
      readonly short: string;
      readonly fullPtBr: string;
      readonly hintPtBr: string;
    }
  >
> = Object.freeze({
  R: Object.freeze({
    short: 'R',
    fullPtBr: 'Responsável pela Execução',
    hintPtBr: 'Executa tecnicamente a etapa, coleta, ensaio ou modelagem.',
  }),
  A: Object.freeze({
    short: 'A',
    fullPtBr: 'Aprovador Final (Responde Legalmente · único por etapa)',
    hintPtBr:
      'Único aprovador final por etapa pela Navalha de Occam da Responsabilidade.',
  }),
  C: Object.freeze({
    short: 'C',
    fullPtBr: 'Consultado Antes da Decisão',
    hintPtBr: 'Contribui com parecer ou verificação prévia antes da deliberação.',
  }),
  I: Object.freeze({
    short: 'I',
    fullPtBr: 'Informado Após a Decisão',
    hintPtBr: 'Recebe ciência formal e rastreável após a conclusão da etapa.',
  }),
});

export const RT_SEVERITY_LABELS_PT_BR: Readonly<Record<RtFailureSeverity, string>> =
  Object.freeze({
    low: 'Baixa · Desvio Operacional Localizado',
    moderate: 'Moderada · Alerta Preventivo e Contenção Local',
    high: 'Alta · Superação Normativa ou Risco a Receptor',
    catastrophic: 'Catastrófica · Emergência Crítica de Segurança e Saúde',
  });

export const RT_DECISION_STATUS_LABELS_PT_BR: Readonly<
  Record<RtDecisionLifecycleStatus, string>
> = Object.freeze({
  draft: 'Rascunho Técnico (Aguardando Assinatura do RT)',
  decided_by_rt: 'Decidida e Assinada pelo RT (ART/TRT Vinculada)',
  ratified_by_rl: 'Ratificada pelo RL (Orçamento e Contingência Aprovados)',
  superseded: 'Substituída por Revisão Posterior',
});

export interface RaciValidationFinding {
  readonly activityId: string;
  readonly code:
    | 'ZERO_ACCOUNTABLE'
    | 'MULTIPLE_ACCOUNTABLE'
    | 'ZERO_RESPONSIBLE'
    | 'MISSING_RT_ON_TECHNICAL_STAGE'
    | 'MISSING_RL_ON_BUDGET_STAGE';
  readonly messagePtBr: string;
}

export interface RaciValidationReport {
  readonly valid: boolean;
  readonly findings: readonly RaciValidationFinding[];
  readonly accountableCoveragePct: number;
}

export interface RtGovernanceReadinessReport {
  readonly raciValidation: RaciValidationReport;
  readonly totalDecisionsCount: number;
  readonly decidedByRtCount: number;
  readonly ratifiedByRlCount: number;
  readonly draftCount: number;
  readonly totalContingencyExposureBrlCents: number;
  readonly readyForOfficialRtApproval: boolean;
  readonly blockingReasonsPtBr: readonly string[];
}

export interface DynamicComplexitySealQuote {
  readonly actorRole: RaciStakeholderId;
  readonly isExemptModeler: boolean;
  readonly isExemptInvitedSigner: boolean;
  readonly includedInPlanOrQuota: boolean;
  readonly pricingPolicyId: 'DEC-58_DOCUSIGN_FIXED_FLAT';
  readonly baseUnitCents: number;
  readonly currencyCode: Iso4217Code;
  readonly usefulStructuralBits: number;
  readonly modelResidueBloatBits: number;
  readonly netUsefulSignalBits: number;
  readonly complexityMultiplierBps: number;
  readonly complexityTierLabelPtBr: string;
  readonly finalAmountCents: number;
  readonly formattedAmountPtBr: string;
  readonly formulaSummaryPtBr: string;
}

export interface BoundRtProfileHint {
  readonly displayName?: string;
  readonly rtName?: string;
  readonly email?: string;
  readonly councilRegistry?: string;
  readonly registryCode?: string;
  readonly organizationName?: string;
}

export interface SignRtDecisionPayload {
  readonly decisionId?: string;
  readonly rtName: string;
  readonly rtRegistryCode: string;
  readonly artDocumentRef: string;
  readonly nowIso?: string;
  readonly decidedAtIso?: string;
  readonly jurisdictionCode?: string;
}

export interface SignRtDecisionResult {
  readonly ok: boolean;
  readonly nextDecisions: readonly RtTechnicalDecisionRecord[];
  readonly decision: RtTechnicalDecisionRecord | null;
  readonly signedDecision: RtTechnicalDecisionRecord | null;
  readonly errorCode?:
    | 'DECISION_NOT_FOUND'
    | 'MISSING_RT_NAME'
    | 'INVALID_RT_REGISTRY'
    | 'MISSING_ART_DOCUMENT_REF'
    | 'MISSING_FAILURE_SCENARIO'
    | 'MISSING_ESCALATION_CHAIN'
    | 'DECISION_SUPERSEDED';
  readonly messagePtBr: string;
}

export interface RatifyRtDecisionPayload {
  readonly decisionId?: string;
  readonly rlName?: string;
  readonly rlRatifiedBy?: string;
  readonly nowIso?: string;
  readonly rlRatifiedAtIso?: string;
}

export interface RatifyRtDecisionResult {
  readonly ok: boolean;
  readonly nextDecisions: readonly RtTechnicalDecisionRecord[];
  readonly decision: RtTechnicalDecisionRecord | null;
  readonly ratifiedDecision: RtTechnicalDecisionRecord | null;
  readonly errorCode?:
    | 'DECISION_NOT_FOUND'
    | 'RT_SIGNATURE_REQUIRED_FIRST'
    | 'MISSING_RL_IDENTITY';
  readonly messagePtBr: string;
}

export interface DynamicComplexitySealQuoteInput {
  readonly snapshot?: TwinProjectSnapshot | null;
  readonly actorRole?: RaciStakeholderId;
  readonly baseUnitCents?: number;
  readonly currencyCode?: Iso4217Code;
  readonly planTier?: 'free' | 'pro' | 'enterprise';
  readonly freeSealsUsed?: number;
  readonly isInvitedSigner?: boolean;
}

function cleanGovernanceText(raw: string | undefined | null): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s*[\u2014\u2013]\s*/g, ' · ').trim();
}

function isPlaceholderPersonName(raw: string): boolean {
  const norm = raw.trim().toLowerCase();
  return (
    norm.length < 2 ||
    norm.includes('não vinculado') ||
    norm.includes('nao vinculado') ||
    norm.includes('sem conta vinculada') ||
    norm === 'tbd' ||
    norm === 'n/a' ||
    norm === 'placeholder'
  );
}

function formatMinorUnitsDeterministicPtBr(
  minorUnits: number,
  currencyCode: Iso4217Code,
): string {
  const safeMinor = Number.isFinite(minorUnits) ? Math.round(minorUnits) : 0;
  const sign = safeMinor < 0 ? '-' : '';
  const absMinor = Math.abs(safeMinor);
  const code = (currencyCode || 'BRL').trim().toUpperCase();
  const exp = getIso4217MinorExponent(code);
  const prefix = code === 'BRL' ? 'R$' : code;

  if (exp === 0) {
    const intFormatted = String(absMinor).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${sign}${prefix} ${intFormatted}`;
  }

  const divisor = 10 ** exp;
  const whole = Math.floor(absMinor / divisor);
  const frac = String(absMinor % divisor).padStart(exp, '0');
  const wholeFormatted = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${prefix} ${wholeFormatted},${frac}`;
}

export function createDefaultProjectRaciMatrix(
  snapshot: TwinProjectSnapshot,
  boundRt?: BoundRtProfileHint | null,
): ProjectRaciMatrix {
  const updatedAtIso =
    cleanGovernanceText(snapshot?.updatedAtIso) || new Date().toISOString();

  const rtCandidateName = cleanGovernanceText(boundRt?.displayName ?? boundRt?.rtName);
  const rtDisplayName =
    rtCandidateName.length > 0 && !isPlaceholderPersonName(rtCandidateName)
      ? rtCandidateName
      : UNBOUND_ASSIGNEE_PLACEHOLDER_PT_BR;
  const rtCouncil = cleanGovernanceText(
    boundRt?.councilRegistry ?? boundRt?.registryCode,
  );
  const rtEmail = cleanGovernanceText(boundRt?.email);
  const rtOrg = cleanGovernanceText(boundRt?.organizationName);

  const stakeholders: readonly RaciAssigneeProfile[] = Object.freeze(
    RACI_STAKEHOLDER_ORDER.map((roleId) => {
      if (roleId === 'RT') {
        return Object.freeze({
          roleId: 'RT',
          displayName: rtDisplayName,
          ...(rtEmail.length > 0 ? { email: rtEmail } : {}),
          ...(rtCouncil.length > 0 ? { councilRegistry: rtCouncil } : {}),
          ...(rtOrg.length > 0 ? { organizationName: rtOrg } : {}),
        });
      }
      return Object.freeze({
        roleId,
        displayName: UNBOUND_ASSIGNEE_PLACEHOLDER_PT_BR,
      });
    }),
  );

  const activities: readonly RaciActivityRow[] = Object.freeze([
    Object.freeze({
      activityId: 'act-01-field-qaqc',
      phaseLabelPtBr: 'Coleta de Campo e Custódia Laboratorial',
      deliverablePtBr:
        'Amostragem georreferenciada, cadeia de custódia e laudo acreditado ISO/IEC 17025',
      assignments: Object.freeze({
        FIELD_LAB: 'R',
        RT: 'A',
        MODELER: 'C',
        RL: 'I',
      }),
    }),
    Object.freeze({
      activityId: 'act-02-csm-3d',
      phaseLabelPtBr: 'Modelagem Conceitual 3D/4D e Malha de Incerteza',
      deliverablePtBr:
        'Modelo conceitual 3D/4D, vetores de transporte e máscara de sombra lógica',
      assignments: Object.freeze({
        MODELER: 'R',
        RT: 'A',
        FIELD_LAB: 'C',
        AUDITOR: 'I',
      }),
    }),
    Object.freeze({
      activityId: 'act-03-rt-risk-decisions',
      phaseLabelPtBr: 'Decisões Técnicas Críticas, Limites Normativos e Hipóteses',
      deliverablePtBr:
        'Registro de decisões técnicas do RT, cenários de falha, impactos e escalonamento',
      assignments: Object.freeze({
        RT: 'A',
        MODELER: 'R',
        AUDITOR: 'C',
        RL: 'I',
      }),
    }),
    Object.freeze({
      activityId: 'act-04-budget-dre',
      phaseLabelPtBr: 'Aprovação de Orçamento, Provisão Contábil e Contingência',
      deliverablePtBr:
        'Teto orçamentário, demonstração de ativos/passivos e reserva financeira de risco',
      assignments: Object.freeze({
        RL: 'A',
        RT: 'R',
        MODELER: 'C',
        AUDITOR: 'I',
      }),
    }),
    Object.freeze({
      activityId: 'act-05-art-seal',
      phaseLabelPtBr: 'Emissão de ART/TRT e Registro Público do Selo',
      deliverablePtBr:
        'Vinculação documental ART/TRT/RRT e emissão verificável do selo técnico',
      assignments: Object.freeze({
        RT: 'A',
        RL: 'C',
        AUDITOR: 'R',
        EXTERNAL_AUTHORITY: 'I',
      }),
    }),
    Object.freeze({
      activityId: 'act-06-emergency-escalation',
      phaseLabelPtBr: 'Acionamento de Contingência e Comunicação a Órgãos/Vizinhos',
      deliverablePtBr:
        'Resposta operacional imediata e notificação formal a órgãos e receptores sensíveis',
      assignments: Object.freeze({
        RL: 'A',
        RT: 'R',
        FIELD_LAB: 'R',
        EXTERNAL_AUTHORITY: 'I',
      }),
    }),
  ]);

  return Object.freeze({
    schemaVersion: RACI_GOVERNANCE_SCHEMA_VERSION,
    updatedAtIso,
    stakeholders,
    activities,
  });
}

export function ensureProjectRaciMatrix(
  snapshot: TwinProjectSnapshot,
  boundRt?: BoundRtProfileHint | null,
): ProjectRaciMatrix {
  if (
    snapshot.raciMatrix !== undefined &&
    Array.isArray(snapshot.raciMatrix.activities) &&
    snapshot.raciMatrix.activities.length > 0
  ) {
    const rtCandidateName = cleanGovernanceText(boundRt?.displayName ?? boundRt?.rtName);
    const rtCouncil = cleanGovernanceText(
      boundRt?.councilRegistry ?? boundRt?.registryCode,
    );
    const existingRt = snapshot.raciMatrix.stakeholders.find((s) => s.roleId === 'RT');
    if (
      rtCandidateName.length > 0 &&
      !isPlaceholderPersonName(rtCandidateName) &&
      (!existingRt || isPlaceholderPersonName(existingRt.displayName))
    ) {
      return updateRaciStakeholderAssignee(
        snapshot.raciMatrix,
        'RT',
        {
          displayName: rtCandidateName,
          ...(rtCouncil.length > 0 ? { councilRegistry: rtCouncil } : {}),
          ...(boundRt?.email ? { email: cleanGovernanceText(boundRt.email) } : {}),
          ...(boundRt?.organizationName
            ? { organizationName: cleanGovernanceText(boundRt.organizationName) }
            : {}),
        },
        snapshot.raciMatrix.updatedAtIso,
      );
    }
    return snapshot.raciMatrix;
  }
  return createDefaultProjectRaciMatrix(snapshot, boundRt);
}

export function validateProjectRaciMatrix(
  matrix: ProjectRaciMatrix,
): RaciValidationReport {
  if (!matrix || !Array.isArray(matrix.activities) || matrix.activities.length === 0) {
    return Object.freeze({
      valid: false,
      findings: Object.freeze([
        Object.freeze({
          activityId: 'raci-empty',
          code: 'ZERO_ACCOUNTABLE' as const,
          messagePtBr:
            'Matriz RACI sem etapas cadastradas: toda operação exige etapas com 1 Aprovador Final (A).',
        }),
      ]),
      accountableCoveragePct: 0,
    });
  }

  const findings: RaciValidationFinding[] = [];
  let singleAccountableRows = 0;

  for (const row of matrix.activities) {
    const entries = Object.entries(row.assignments ?? {}) as readonly [
      RaciStakeholderId,
      RaciRoleCode | undefined,
    ][];
    let countA = 0;
    let countR = 0;
    for (const [, code] of entries) {
      if (code === 'A') countA += 1;
      if (code === 'R') countR += 1;
    }

    if (countA === 1) {
      singleAccountableRows += 1;
    } else if (countA === 0) {
      findings.push(
        Object.freeze({
          activityId: row.activityId,
          code: 'ZERO_ACCOUNTABLE',
          messagePtBr: `Etapa "${row.phaseLabelPtBr}" está sem Aprovador Final (A): defina exatamente 1 responsável legal/técnico pela aprovação.`,
        }),
      );
    } else {
      findings.push(
        Object.freeze({
          activityId: row.activityId,
          code: 'MULTIPLE_ACCOUNTABLE',
          messagePtBr: `Etapa "${row.phaseLabelPtBr}" possui ${countA} Aprovadores Finais (A): a Navalha de Occam exige exatamente 1 Aprovador Final por etapa.`,
        }),
      );
    }

    if (countR === 0) {
      findings.push(
        Object.freeze({
          activityId: row.activityId,
          code: 'ZERO_RESPONSIBLE',
          messagePtBr: `Etapa "${row.phaseLabelPtBr}" está sem Responsável pela Execução (R): atribua ao menos 1 executor.`,
        }),
      );
    }

    if (
      (row.activityId === 'act-03-rt-risk-decisions' ||
        row.activityId === 'act-05-art-seal') &&
      row.assignments?.RT !== 'A'
    ) {
      findings.push(
        Object.freeze({
          activityId: row.activityId,
          code: 'MISSING_RT_ON_TECHNICAL_STAGE',
          messagePtBr: `Etapa técnica "${row.phaseLabelPtBr}" exige o Responsável Técnico (RT) como Aprovador Final (A).`,
        }),
      );
    }

    if (
      (row.activityId === 'act-04-budget-dre' ||
        row.activityId === 'act-06-emergency-escalation') &&
      row.assignments?.RL !== 'A'
    ) {
      findings.push(
        Object.freeze({
          activityId: row.activityId,
          code: 'MISSING_RL_ON_BUDGET_STAGE',
          messagePtBr: `Etapa executiva/orçamentária "${row.phaseLabelPtBr}" exige o Responsável Legal (RL) como Aprovador Final (A).`,
        }),
      );
    }
  }

  const accountableCoveragePct = Math.round(
    (singleAccountableRows / matrix.activities.length) * 100,
  );

  return Object.freeze({
    valid: findings.length === 0,
    findings: Object.freeze(findings),
    accountableCoveragePct,
  });
}

export function updateRaciCellAssignment(
  matrix: ProjectRaciMatrix,
  activityId: string,
  stakeholderId: RaciStakeholderId,
  nextCode: RaciRoleCode | null | undefined,
  nowIso?: string,
): ProjectRaciMatrix {
  const updatedAtIso = cleanGovernanceText(nowIso) || new Date().toISOString();
  const nextActivities = matrix.activities.map((row) => {
    if (row.activityId !== activityId) return row;
    const nextAssignments: Partial<Record<RaciStakeholderId, RaciRoleCode>> = {
      ...row.assignments,
    };
    if (
      nextCode === 'R' ||
      nextCode === 'A' ||
      nextCode === 'C' ||
      nextCode === 'I'
    ) {
      nextAssignments[stakeholderId] = nextCode;
    } else {
      delete nextAssignments[stakeholderId];
    }
    return Object.freeze({
      ...row,
      assignments: Object.freeze(nextAssignments),
    });
  });

  return Object.freeze({
    ...matrix,
    updatedAtIso,
    activities: Object.freeze(nextActivities),
  });
}

export function assignSingleAccountableRaciCell(
  matrix: ProjectRaciMatrix,
  activityId: string,
  stakeholderId: RaciStakeholderId,
  nowIso?: string,
): ProjectRaciMatrix {
  const updatedAtIso = cleanGovernanceText(nowIso) || new Date().toISOString();
  const nextActivities = matrix.activities.map((row) => {
    if (row.activityId !== activityId) return row;
    const nextAssignments: Partial<Record<RaciStakeholderId, RaciRoleCode>> = {};
    for (const roleKey of RACI_STAKEHOLDER_ORDER) {
      const existing = row.assignments[roleKey];
      if (roleKey === stakeholderId) {
        nextAssignments[roleKey] = 'A';
      } else if (existing === 'A') {
        nextAssignments[roleKey] = 'C';
      } else if (existing !== undefined) {
        nextAssignments[roleKey] = existing;
      }
    }
    return Object.freeze({
      ...row,
      assignments: Object.freeze(nextAssignments),
    });
  });

  return Object.freeze({
    ...matrix,
    updatedAtIso,
    activities: Object.freeze(nextActivities),
  });
}

export function updateRaciStakeholderAssignee(
  matrix: ProjectRaciMatrix,
  roleId: RaciStakeholderId,
  patch: Partial<Omit<RaciAssigneeProfile, 'roleId'>>,
  nowIso?: string,
): ProjectRaciMatrix {
  const updatedAtIso = cleanGovernanceText(nowIso) || new Date().toISOString();
  let matched = false;
  const nextStakeholders = matrix.stakeholders.map((item) => {
    if (item.roleId !== roleId) return item;
    matched = true;
    const nextName =
      patch.displayName !== undefined
        ? cleanGovernanceText(patch.displayName) || UNBOUND_ASSIGNEE_PLACEHOLDER_PT_BR
        : item.displayName;
    const nextEmail =
      patch.email !== undefined ? cleanGovernanceText(patch.email) : item.email ?? '';
    const nextCouncil =
      patch.councilRegistry !== undefined
        ? cleanGovernanceText(patch.councilRegistry)
        : item.councilRegistry ?? '';
    const nextOrg =
      patch.organizationName !== undefined
        ? cleanGovernanceText(patch.organizationName)
        : item.organizationName ?? '';
    return Object.freeze({
      roleId,
      displayName: nextName,
      ...(nextEmail.length > 0 ? { email: nextEmail } : {}),
      ...(nextCouncil.length > 0 ? { councilRegistry: nextCouncil } : {}),
      ...(nextOrg.length > 0 ? { organizationName: nextOrg } : {}),
    });
  });

  const finalStakeholders = matched
    ? nextStakeholders
    : [
        ...nextStakeholders,
        Object.freeze({
          roleId,
          displayName:
            cleanGovernanceText(patch.displayName) || UNBOUND_ASSIGNEE_PLACEHOLDER_PT_BR,
          ...(cleanGovernanceText(patch.email).length > 0
            ? { email: cleanGovernanceText(patch.email) }
            : {}),
          ...(cleanGovernanceText(patch.councilRegistry).length > 0
            ? { councilRegistry: cleanGovernanceText(patch.councilRegistry) }
            : {}),
          ...(cleanGovernanceText(patch.organizationName).length > 0
            ? { organizationName: cleanGovernanceText(patch.organizationName) }
            : {}),
        }),
      ];

  return Object.freeze({
    ...matrix,
    updatedAtIso,
    stakeholders: Object.freeze(finalStakeholders),
  });
}

function buildStandardEscalationChain(params: {
  readonly step1TriggerPtBr: string;
  readonly step1ActionPtBr: string;
  readonly step2TriggerPtBr: string;
  readonly step2ActionPtBr: string;
  readonly step3TriggerPtBr: string;
  readonly step3RecipientPtBr: string;
  readonly step3ActionPtBr: string;
}): readonly RtFailureEscalationTarget[] {
  return Object.freeze([
    Object.freeze({
      stepOrder: 1,
      triggerConditionPtBr: params.step1TriggerPtBr,
      initiatedByRole: 'FIELD_LAB',
      addressedToRole: 'RT',
      recipientNameOrEntityPtBr: 'Responsável Técnico Vinculado ao Projeto (RT)',
      contactChannelPtBr: 'Alerta imediato no painel operacional + telefone de plantão técnico',
      maxResponseHours: 1,
      mandatoryActionPtBr: params.step1ActionPtBr,
    }),
    Object.freeze({
      stepOrder: 2,
      triggerConditionPtBr: params.step2TriggerPtBr,
      initiatedByRole: 'RT',
      addressedToRole: 'RL',
      recipientNameOrEntityPtBr: 'Responsável Legal / Diretoria Executiva (RL)',
      contactChannelPtBr: 'Despacho formal registrado na sala de governança com recibo SHA-256',
      maxResponseHours: 2,
      mandatoryActionPtBr: params.step2ActionPtBr,
    }),
    Object.freeze({
      stepOrder: 3,
      triggerConditionPtBr: params.step3TriggerPtBr,
      initiatedByRole: 'RL',
      addressedToRole: 'EXTERNAL_AUTHORITY',
      recipientNameOrEntityPtBr: params.step3RecipientPtBr,
      contactChannelPtBr: 'Protocolo eletrônico oficial e comunicado rastreável às partes afetadas',
      maxResponseHours: 24,
      mandatoryActionPtBr: params.step3ActionPtBr,
    }),
  ]);
}

export function createDefaultRtDecisionsForSnapshot(
  snapshot: TwinProjectSnapshot,
): readonly RtTechnicalDecisionRecord[] {
  const topElements = snapshot.elements.slice(0, 3);
  const linkedIdsPrimary = Object.freeze(topElements.slice(0, 2).map((e) => e.id));
  const linkedIdsAll = Object.freeze(topElements.map((e) => e.id));
  const targetLabelSummary =
    topElements.length > 0
      ? topElements
          .map((e) => cleanGovernanceText(e.label) || e.id)
          .join(', ')
      : 'malha principal do projeto';

  const projSlug =
    cleanGovernanceText(snapshot.projectId)
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .slice(0, 32) || 'proj';

  if (snapshot.vertical === 'geotech_dams') {
    return Object.freeze([
      Object.freeze({
        decisionId: `rt-dec-${projSlug}-01`,
        titlePtBr: 'Critério de Alerta Piezométrico e Fator de Segurança Drenado',
        decisionTakenPtBr: `Manter operação normal condicionada a Fator de Segurança >= 1,50 e controle de poropressão nos elementos monitorados (${targetLabelSummary}).`,
        technicalBasisAndAssumptionsPtBr:
          'Equilíbrio limite drenado calibrado com leituras de instrumentos ativos, borda livre mínima verificada e ausência de surgências no talude de jusante.',
        linkedElementIds: linkedIdsAll,
        status: 'draft',
        whatCanGoWrongPtBr:
          'Elevação rápida da superfície freática após evento extremo de chuva ou obstrução dos drenos internos reduzindo a resistência efetiva ao cisalhamento.',
        failureConsequences: Object.freeze({
          humanHealthAndSafetyPtBr:
            'Risco potencial à integridade física de equipes de campo e ocupantes da zona de autossalvamento a jusante.',
          environmentalMediaPtBr:
            'Carreamento de sólidos e assoreamento de corpos hídricos superficiais receptores.',
          legalAndRegulatoryPtBr:
            'Interdição operacional cautelar, sanções administrativas e acionamento imediato do PAEBM.',
          financialAndOperationalPtBr:
            'Paralisação emergencial, obras de reforço de berma e recomposição de drenagem profunda.',
          estimatedContingencyBrlCents: 185_000_000,
          severity: 'catastrophic',
        }),
        addressingAndEscalation: buildStandardEscalationChain({
          step1TriggerPtBr:
            'Leitura piezométrica acima do limiar de atenção ou recalque anômalo em campo',
          step1ActionPtBr:
            'Inspeção visual in loco imediata, repetição da leitura e verificação de vazão dos drenos.',
          step2TriggerPtBr:
            'Confirmação técnica pelo RT de tendência ascendente de poropressão ou FS < 1,50',
          step2ActionPtBr:
            'Liberação imediata da verba de contingência, rebaixamento operacional de nível e isolamento de área.',
          step3TriggerPtBr:
            'Atingimento de nível de emergência ou risco de galgamento/instabilidade externa',
          step3RecipientPtBr:
            'Agência Reguladora de Barragens, Defesa Civil Municipal e comunidade a jusante',
          step3ActionPtBr:
            'Acionamento formal do Plano de Ação de Emergência, sirenes/alertas e evacuação preventiva.',
        }),
      }),
      Object.freeze({
        decisionId: `rt-dec-${projSlug}-02`,
        titlePtBr: 'Frequência de Auditoria Instrumental e Fechamento de Sombra Lógica',
        decisionTakenPtBr: `Adotar janela quinzenal de reconciliação hidrogeotécnica nos pontos ${targetLabelSummary} com instalação de piezômetro complementar nas zonas sem cobertura.`,
        technicalBasisAndAssumptionsPtBr:
          'Continuidade estratigráfica interpolada entre seções instrumentadas sob regime hidrostático estacionário.',
        linkedElementIds: linkedIdsPrimary,
        status: 'draft',
        whatCanGoWrongPtBr:
          'Lente permeável não interceptada entre instrumentos formando subpressão localizada fora do raio amostral atual.',
        failureConsequences: Object.freeze({
          humanHealthAndSafetyPtBr:
            'Exposição operacional de equipes de manutenção em crista e bermas sem alerta prévio.',
          environmentalMediaPtBr:
            'Percolação interna concentrada e erosão tubular regressiva (piping) incipiente.',
          legalAndRegulatoryPtBr:
            'Exigência técnica complementar do órgão fiscalizador e revisão extraordinária de estabilidade.',
          financialAndOperationalPtBr:
            'Custo de sondagens adicionais de emergência e injeção localizada de vedação/drenagem.',
          estimatedContingencyBrlCents: 42_000_000,
          severity: 'high',
        }),
        addressingAndEscalation: buildStandardEscalationChain({
          step1TriggerPtBr:
            'Surgência úmida localizada, turbidez nos drenos ou falha de telemetria > 6h',
          step1ActionPtBr:
            'Coleta de turbidez na saída do dreno e medição manual redundante no trecho.',
          step2TriggerPtBr:
            'Parecer do RT indicando necessidade de furo de alívio ou sondagem complementar',
          step2ActionPtBr:
            'Autorização executiva em até 2h para mobilização de sonda e filtro invertido.',
          step3TriggerPtBr:
            'Persistência de carreamento de finos ou evolução piezométrica fora do envelope',
          step3RecipientPtBr:
            'Órgão Ambiental Licenciador e Auditoria Técnica Independente',
          step3ActionPtBr:
            'Comunicação técnica formal com cronograma vinculante de intervenção corretiva.',
        }),
      }),
    ]);
  }

  return Object.freeze([
    Object.freeze({
      decisionId: `rt-dec-${projSlug}-01`,
      titlePtBr: 'Estratégia de Contenção e Controle de Migração rumo a Receptores',
      decisionTakenPtBr: `Estabelecer barreira de controle e monitoramento prioritário nos elementos ${targetLabelSummary}, bloqueando avanço de pluma ou emissões acima dos valores orientadores.`,
      technicalBasisAndAssumptionsPtBr:
        'Gradiente hidráulico/dispersivo local calibrado pelas campanhas analíticas válidas, respeitando conservação de massa L1 e limites normativos aplicáveis.',
      linkedElementIds: linkedIdsAll,
      status: 'draft',
      whatCanGoWrongPtBr:
        'Caminho preferencial subterrâneo (paleocanal/fratura/vala técnica) ou variação sazonal acelerando a migração além da taxa prevista no modelo conceitual.',
      failureConsequences: Object.freeze({
        humanHealthAndSafetyPtBr:
          'Potencial exposição de usuários de água subterrânea, trabalhadores em escavação ou vizinhança por intrusão de vapores/contato.',
        environmentalMediaPtBr:
          'Expansão da pluma dissolvida no aquífero livre ou aporte de carga poluente para corpo hídrico lindeiro.',
        legalAndRegulatoryPtBr:
          'Autuação ambiental, exigência de intervenção emergencial e averbação de restrição adicional de uso.',
        financialAndOperationalPtBr:
          'Ampliação do escopo de remediação ativa, poços adicionais de bombeamento/tratamento e provisão contábil suplementar.',
        estimatedContingencyBrlCents: 68_000_000,
        severity: 'high',
      }),
      addressingAndEscalation: buildStandardEscalationChain({
        step1TriggerPtBr:
          'Amostra sentinela apresentando tendência de alta ou superação do Valor de Prevenção/Investigação',
        step1ActionPtBr:
          'Reamostragem confirmatória imediata sob cadeia de custódia ISO/IEC 17025 e checagem de nível/vazão.',
        step2TriggerPtBr:
          'Confirmação pelo RT de avanço na borda da pluma ou perda de captura hidráulica',
        step2ActionPtBr:
          'Aprovação executiva pelo RL em até 2h para ativar contingência financeira e ajuste de bombeamento/dosagem.',
        step3TriggerPtBr:
          'Risco iminente de atingimento de receptor sensível externo ou fronteira do imóvel',
        step3RecipientPtBr:
          'Órgão Ambiental Competente, Vigilância Sanitária e titulares lindeiros potencialmente expostos',
        step3ActionPtBr:
          'Notificação formal em até 24h com medidas imediatas de interrupção de rota de exposição.',
      }),
    }),
    Object.freeze({
      decisionId: `rt-dec-${projSlug}-02`,
      titlePtBr: 'Redução de Zona de Sombra Lógica e Garantia Metrológica (<LQ)',
      decisionTakenPtBr: `Condicionar o encerramento de metas nas imediações de ${targetLabelSummary} à eliminação das células de sombra lógica críticas e validação analítica com LQ inferior ao limite aplicável.`,
      technicalBasisAndAssumptionsPtBr:
        'Malha espacial 5x5 auditada sem substituição de não-detectados (<LD/<LQ) por zero artificial.',
      linkedElementIds: linkedIdsPrimary,
      status: 'draft',
      whatCanGoWrongPtBr:
        'Subestimação de massa residual em setor sem cobertura amostral direta ou diluição analítica elevando o LQ acima do critério regulatório.',
      failureConsequences: Object.freeze({
        humanHealthAndSafetyPtBr:
          'Liberação prematura de uso de área com bolsão residual não mapeado.',
        environmentalMediaPtBr:
          'Rebote (rebound) de concentração na fase dissolvida após desligamento precoce da intervenção.',
        legalAndRegulatoryPtBr:
          'Indeferimento de termo de reabilitação pelo órgão ambiental e reabertura de condicionantes.',
        financialAndOperationalPtBr:
          'Retrabalho de campanha de investigação detalhada e extensão de monitoramento pós-remediação.',
        estimatedContingencyBrlCents: 24_500_000,
        severity: 'moderate',
      }),
      addressingAndEscalation: buildStandardEscalationChain({
        step1TriggerPtBr:
          'Laudo laboratorial com LQ acima do limite normativo ou desvio de QA/QC em duplicata/branco',
        step1ActionPtBr:
          'Quarentena imediata do lote no Gatekeeper e solicitação de reensaio analítico ao laboratório.',
        step2TriggerPtBr:
          'Identificação pelo RT de rebote de concentração ou célula de sombra lógica adjacente a fonte',
        step2ActionPtBr:
          'Deliberação conjunta RT + RL em até 2h liberando sondagens de fechamento de malha.',
        step3TriggerPtBr:
          'Impacto em cronograma oficial de condicionante ou termo de compromisso vigente',
        step3RecipientPtBr:
          'Órgão Ambiental Licenciador e Auditoria Independente',
        step3ActionPtBr:
          'Protocolo tempestivo de justificativa técnica e aditivo de cronograma em até 24h.',
      }),
    }),
  ]);
}

export function ensureProjectRtDecisions(
  snapshot: TwinProjectSnapshot,
): readonly RtTechnicalDecisionRecord[] {
  if (Array.isArray(snapshot.rtDecisions) && snapshot.rtDecisions.length > 0) {
    return snapshot.rtDecisions;
  }
  return createDefaultRtDecisionsForSnapshot(snapshot);
}

function normalizeDecisionRecord(
  record: RtTechnicalDecisionRecord,
  fallbackIndex = 1,
): RtTechnicalDecisionRecord {
  const cleanId =
    cleanGovernanceText(record.decisionId) || `rt-dec-custom-${fallbackIndex}`;
  const sortedSteps = [...(record.addressingAndEscalation ?? [])]
    .map((s, idx) =>
      Object.freeze({
        stepOrder: Number.isSafeInteger(s.stepOrder) && s.stepOrder > 0 ? s.stepOrder : idx + 1,
        triggerConditionPtBr: cleanGovernanceText(s.triggerConditionPtBr),
        initiatedByRole: s.initiatedByRole,
        addressedToRole: s.addressedToRole,
        recipientNameOrEntityPtBr: cleanGovernanceText(s.recipientNameOrEntityPtBr),
        contactChannelPtBr: cleanGovernanceText(s.contactChannelPtBr),
        maxResponseHours:
          Number.isFinite(s.maxResponseHours) && s.maxResponseHours >= 0
            ? Math.round(s.maxResponseHours * 10) / 10
            : 24,
        mandatoryActionPtBr: cleanGovernanceText(s.mandatoryActionPtBr),
      }),
    )
    .sort((a, b) => a.stepOrder - b.stepOrder);

  const rawCont = record.failureConsequences?.estimatedContingencyBrlCents ?? 0;
  const safeContingency =
    Number.isFinite(rawCont) && rawCont >= 0 ? Math.round(rawCont) : 0;

  return Object.freeze({
    decisionId: cleanId,
    titlePtBr: cleanGovernanceText(record.titlePtBr) || 'Decisão Técnica do RT',
    decisionTakenPtBr: cleanGovernanceText(record.decisionTakenPtBr),
    technicalBasisAndAssumptionsPtBr: cleanGovernanceText(
      record.technicalBasisAndAssumptionsPtBr,
    ),
    linkedElementIds: Object.freeze(
      (record.linkedElementIds ?? []).map((id) => cleanGovernanceText(id)).filter(Boolean),
    ),
    status: record.status,
    ...(cleanGovernanceText(record.rtName).length > 0
      ? { rtName: cleanGovernanceText(record.rtName) }
      : {}),
    ...(cleanGovernanceText(record.rtRegistryCode).length > 0
      ? { rtRegistryCode: cleanGovernanceText(record.rtRegistryCode) }
      : {}),
    ...(cleanGovernanceText(record.artDocumentRef).length > 0
      ? { artDocumentRef: cleanGovernanceText(record.artDocumentRef) }
      : {}),
    ...(cleanGovernanceText(record.decidedAtIso).length > 0
      ? { decidedAtIso: cleanGovernanceText(record.decidedAtIso) }
      : {}),
    ...(cleanGovernanceText(record.rlRatifiedBy).length > 0
      ? { rlRatifiedBy: cleanGovernanceText(record.rlRatifiedBy) }
      : {}),
    ...(cleanGovernanceText(record.rlRatifiedAtIso).length > 0
      ? { rlRatifiedAtIso: cleanGovernanceText(record.rlRatifiedAtIso) }
      : {}),
    whatCanGoWrongPtBr: cleanGovernanceText(record.whatCanGoWrongPtBr),
    failureConsequences: Object.freeze({
      humanHealthAndSafetyPtBr: cleanGovernanceText(
        record.failureConsequences?.humanHealthAndSafetyPtBr,
      ),
      environmentalMediaPtBr: cleanGovernanceText(
        record.failureConsequences?.environmentalMediaPtBr,
      ),
      legalAndRegulatoryPtBr: cleanGovernanceText(
        record.failureConsequences?.legalAndRegulatoryPtBr,
      ),
      financialAndOperationalPtBr: cleanGovernanceText(
        record.failureConsequences?.financialAndOperationalPtBr,
      ),
      estimatedContingencyBrlCents: safeContingency,
      severity: record.failureConsequences?.severity ?? 'high',
    }),
    addressingAndEscalation: Object.freeze(sortedSteps),
  });
}

export function upsertRtTechnicalDecision(
  decisions: readonly RtTechnicalDecisionRecord[],
  record: RtTechnicalDecisionRecord,
): readonly RtTechnicalDecisionRecord[] {
  const normalized = normalizeDecisionRecord(record, decisions.length + 1);
  const existingIdx = decisions.findIndex((d) => d.decisionId === normalized.decisionId);
  if (existingIdx >= 0) {
    return Object.freeze(
      decisions.map((d, idx) => (idx === existingIdx ? normalized : d)),
    );
  }
  return Object.freeze([...decisions, normalized]);
}

export function signRtTechnicalDecision(
  decisions: readonly RtTechnicalDecisionRecord[],
  decisionIdOrPayload: string | SignRtDecisionPayload,
  maybePayload?: SignRtDecisionPayload,
): SignRtDecisionResult {
  const decisionId =
    typeof decisionIdOrPayload === 'string'
      ? decisionIdOrPayload.trim()
      : cleanGovernanceText(decisionIdOrPayload.decisionId);
  const payload: SignRtDecisionPayload =
    typeof decisionIdOrPayload === 'string'
      ? (maybePayload ?? { rtName: '', rtRegistryCode: '', artDocumentRef: '' })
      : decisionIdOrPayload;

  const target = decisions.find((d) => d.decisionId === decisionId);
  if (!target) {
    return Object.freeze({
      ok: false,
      nextDecisions: decisions,
      decision: null,
      signedDecision: null,
      errorCode: 'DECISION_NOT_FOUND',
      messagePtBr: 'Decisão técnica não localizada para assinatura do RT.',
    });
  }

  const cleanRtName = cleanGovernanceText(payload.rtName);
  if (cleanRtName.length < 3 || isPlaceholderPersonName(cleanRtName)) {
    return Object.freeze({
      ok: false,
      nextDecisions: decisions,
      decision: null,
      signedDecision: null,
      errorCode: 'MISSING_RT_NAME',
      messagePtBr:
        'Informe o nome completo do Responsável Técnico habilitado antes de assinar a decisão.',
    });
  }

  const cleanRegistry = cleanGovernanceText(payload.rtRegistryCode);
  const validRegistry = isValidRtReviewerRegistryCode(
    cleanRegistry,
    payload.jurisdictionCode ? { jurisdictionCode: payload.jurisdictionCode } : undefined,
  );
  if (!validRegistry) {
    return Object.freeze({
      ok: false,
      nextDecisions: decisions,
      decision: null,
      signedDecision: null,
      errorCode: 'INVALID_RT_REGISTRY',
      messagePtBr:
        'Registro profissional do RT inválido ou ausente (ex.: CREA-SP 5061239870, CRQ-IV 04411223 ou credencial equivalente).',
    });
  }

  const cleanArtRef = cleanGovernanceText(payload.artDocumentRef);
  if (cleanArtRef.length < 3 || /^(?:tbd|n\/?a|0+|none|pending)$/i.test(cleanArtRef)) {
    return Object.freeze({
      ok: false,
      nextDecisions: decisions,
      decision: null,
      signedDecision: null,
      errorCode: 'MISSING_ART_DOCUMENT_REF',
      messagePtBr:
        'Informe o número da ART/TRT/RRT ou documento formal de responsabilidade técnica vinculado.',
    });
  }

  if (cleanGovernanceText(target.whatCanGoWrongPtBr).length < 5) {
    return Object.freeze({
      ok: false,
      nextDecisions: decisions,
      decision: null,
      signedDecision: null,
      errorCode: 'MISSING_FAILURE_SCENARIO',
      messagePtBr:
        'A decisão do RT deve explicitar claramente o cenário de falha ("O que pode dar errado") antes da assinatura.',
    });
  }

  const hasValidEscalation =
    Array.isArray(target.addressingAndEscalation) &&
    target.addressingAndEscalation.length >= 1 &&
    target.addressingAndEscalation.every(
      (step) =>
        cleanGovernanceText(step.triggerConditionPtBr).length >= 3 &&
        cleanGovernanceText(step.mandatoryActionPtBr).length >= 3,
    );
  if (!hasValidEscalation) {
    return Object.freeze({
      ok: false,
      nextDecisions: decisions,
      decision: null,
      signedDecision: null,
      errorCode: 'MISSING_ESCALATION_CHAIN',
      messagePtBr:
        'Defina ao menos 1 etapa válida na cadeia de endereçamento e escalonamento antes de assinar.',
    });
  }

  if (target.status === 'superseded') {
    return Object.freeze({
      ok: false,
      nextDecisions: decisions,
      decision: null,
      signedDecision: null,
      errorCode: 'DECISION_SUPERSEDED',
      messagePtBr: 'Decisões já substituídas (superseded) não podem ser reassinadas.',
    });
  }

  const decidedAtIso =
    cleanGovernanceText(payload.decidedAtIso ?? payload.nowIso) ||
    new Date().toISOString();

  const { rlRatifiedBy: _prevRlBy, rlRatifiedAtIso: _prevRlAt, ...targetWithoutRlRatification } =
    target;
  void _prevRlBy;
  void _prevRlAt;

  const signedDecision: RtTechnicalDecisionRecord = normalizeDecisionRecord({
    ...targetWithoutRlRatification,
    status: 'decided_by_rt',
    rtName: cleanRtName,
    rtRegistryCode: cleanRegistry,
    artDocumentRef: cleanArtRef,
    decidedAtIso,
  });

  const nextDecisions = Object.freeze(
    decisions.map((d) => (d.decisionId === decisionId ? signedDecision : d)),
  );

  return Object.freeze({
    ok: true,
    nextDecisions,
    decision: signedDecision,
    signedDecision,
    messagePtBr: `Decisão "${signedDecision.titlePtBr}" assinada pelo RT (${cleanRegistry} · ${cleanArtRef}).`,
  });
}

export function ratifyRtDecisionByRl(
  decisions: readonly RtTechnicalDecisionRecord[],
  decisionIdOrPayload: string | RatifyRtDecisionPayload,
  maybePayload?: RatifyRtDecisionPayload,
): RatifyRtDecisionResult {
  const decisionId =
    typeof decisionIdOrPayload === 'string'
      ? decisionIdOrPayload.trim()
      : cleanGovernanceText(decisionIdOrPayload.decisionId);
  const payload: RatifyRtDecisionPayload =
    typeof decisionIdOrPayload === 'string'
      ? (maybePayload ?? {})
      : decisionIdOrPayload;

  const target = decisions.find((d) => d.decisionId === decisionId);
  if (!target) {
    return Object.freeze({
      ok: false,
      nextDecisions: decisions,
      decision: null,
      ratifiedDecision: null,
      errorCode: 'DECISION_NOT_FOUND',
      messagePtBr: 'Decisão técnica não localizada para ratificação pelo RL.',
    });
  }

  if (target.status !== 'decided_by_rt' && target.status !== 'ratified_by_rl') {
    return Object.freeze({
      ok: false,
      nextDecisions: decisions,
      decision: null,
      ratifiedDecision: null,
      errorCode: 'RT_SIGNATURE_REQUIRED_FIRST',
      messagePtBr:
        'Ordem de governança obrigatória: o Responsável Técnico (RT) deve assinar a decisão técnica antes da ratificação orçamentária pelo RL.',
    });
  }

  const cleanRlName = cleanGovernanceText(payload.rlRatifiedBy ?? payload.rlName);
  if (cleanRlName.length < 2 || isPlaceholderPersonName(cleanRlName)) {
    return Object.freeze({
      ok: false,
      nextDecisions: decisions,
      decision: null,
      ratifiedDecision: null,
      errorCode: 'MISSING_RL_IDENTITY',
      messagePtBr:
        'Informe a identificação do Responsável Legal / Diretoria (RL) que ratifica a exposição e contingência.',
    });
  }

  const rlRatifiedAtIso =
    cleanGovernanceText(payload.rlRatifiedAtIso ?? payload.nowIso) ||
    new Date().toISOString();

  const ratifiedDecision: RtTechnicalDecisionRecord = normalizeDecisionRecord({
    ...target,
    status: 'ratified_by_rl',
    rlRatifiedBy: cleanRlName,
    rlRatifiedAtIso,
  });

  const nextDecisions = Object.freeze(
    decisions.map((d) => (d.decisionId === decisionId ? ratifiedDecision : d)),
  );

  return Object.freeze({
    ok: true,
    nextDecisions,
    decision: ratifiedDecision,
    ratifiedDecision,
    messagePtBr: `Decisão "${ratifiedDecision.titlePtBr}" ratificada pelo RL (${cleanRlName}).`,
  });
}

export function evaluateRtGovernanceReadiness(
  snapshot: TwinProjectSnapshot,
): RtGovernanceReadinessReport {
  const matrix = snapshot.raciMatrix ?? createDefaultProjectRaciMatrix(snapshot);
  const raciValidation = validateProjectRaciMatrix(matrix);
  const decisions =
    snapshot.rtDecisions !== undefined
      ? snapshot.rtDecisions
      : createDefaultRtDecisionsForSnapshot(snapshot);

  const activeDecisions = decisions.filter((d) => d.status !== 'superseded');
  const totalDecisionsCount = activeDecisions.length;
  const decidedByRtCount = activeDecisions.filter(
    (d) => d.status === 'decided_by_rt',
  ).length;
  const ratifiedByRlCount = activeDecisions.filter(
    (d) => d.status === 'ratified_by_rl',
  ).length;
  const draftCount = activeDecisions.filter((d) => d.status === 'draft').length;

  const totalContingencyExposureBrlCents = activeDecisions.reduce((sum, d) => {
    const raw = d.failureConsequences?.estimatedContingencyBrlCents ?? 0;
    return sum + (Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0);
  }, 0);

  const validSignedDecisionsCount = activeDecisions.filter(
    (d) =>
      (d.status === 'decided_by_rt' || d.status === 'ratified_by_rl') &&
      cleanGovernanceText(d.rtName).length >= 3 &&
      isValidRtReviewerRegistryCode(d.rtRegistryCode) &&
      cleanGovernanceText(d.artDocumentRef).length >= 3 &&
      cleanGovernanceText(d.whatCanGoWrongPtBr).length >= 5 &&
      Array.isArray(d.addressingAndEscalation) &&
      d.addressingAndEscalation.length >= 1,
  ).length;

  const blockingReasons: string[] = [];
  if (!raciValidation.valid) {
    for (const f of raciValidation.findings) {
      blockingReasons.push(f.messagePtBr);
    }
  }
  if (totalDecisionsCount < 1) {
    blockingReasons.push(
      'Cadastre ao menos 1 decisão técnica crítica do RT vinculada aos elementos do modelo.',
    );
  }
  if (validSignedDecisionsCount < 1) {
    blockingReasons.push(
      'Exige ao menos 1 decisão técnica assinada pelo RT (com registro profissional válido, ART/TRT, cenário de falha e cadeia de endereçamento).',
    );
  }

  return Object.freeze({
    raciValidation,
    totalDecisionsCount,
    decidedByRtCount,
    ratifiedByRlCount,
    draftCount,
    totalContingencyExposureBrlCents,
    readyForOfficialRtApproval: blockingReasons.length === 0,
    blockingReasonsPtBr: Object.freeze(blockingReasons),
  });
}

const DEC58_FREE_SEAL_QUOTA = 20 as const;

function measureCleanStructuralComplexityBits(snapshot: TwinProjectSnapshot): {
  readonly usefulStructuralBits: number;
  readonly modelResidueBloatBits: number;
  readonly netUsefulSignalBits: number;
} {
  try {
    const derived = deriveDynamicLean4MandateFromSnapshot(snapshot);
    const normalizedMandate = validateAndNormalizeRlRtMandate(derived.mandate);
    const baseline = extractBaselineMetricFromSnapshot(snapshot, normalizedMandate);
    const meta = computeEcbtMetaComplexityProfile(snapshot, baseline, normalizedMandate);
    return {
      usefulStructuralBits: meta.usefulStructuralBits,
      modelResidueBloatBits: meta.modelResidueBloatBits,
      netUsefulSignalBits: meta.netUsefulSignalBits,
    };
  } catch {
    return {
      usefulStructuralBits: 0,
      modelResidueBloatBits: 0,
      netUsefulSignalBits: 0,
    };
  }
}

export function computeDynamicComplexitySealQuote(
  input?: DynamicComplexitySealQuoteInput,
): DynamicComplexitySealQuote {
  const actorRole: RaciStakeholderId = input?.actorRole ?? 'RT';
  const baseUnitCents =
    input?.baseUnitCents !== undefined && Number.isFinite(input.baseUnitCents)
      ? Math.max(0, Math.round(input.baseUnitCents))
      : 2500;
  const rawCurrency = (
    input?.currencyCode ??
    input?.snapshot?.baseCurrency ??
    'BRL'
  )
    .trim()
    .toUpperCase();
  const currencyCode: Iso4217Code =
    /^[A-Z]{3}$/.test(rawCurrency) ? (rawCurrency as Iso4217Code) : 'BRL';

  const snapshot = input?.snapshot ?? null;
  const bits = snapshot
    ? measureCleanStructuralComplexityBits(snapshot)
    : { usefulStructuralBits: 0, modelResidueBloatBits: 0, netUsefulSignalBits: 0 };

  const formattedZero = formatMinorUnitsDeterministicPtBr(0, currencyCode);

  // DEC-58 (Modelo DocuSign): Modelador e sempre 100% isento (R$ 0,00).
  if (actorRole === 'MODELER') {
    return Object.freeze({
      actorRole: 'MODELER',
      isExemptModeler: true,
      isExemptInvitedSigner: false,
      includedInPlanOrQuota: true,
      pricingPolicyId: 'DEC-58_DOCUSIGN_FIXED_FLAT',
      baseUnitCents,
      currencyCode,
      usefulStructuralBits: bits.usefulStructuralBits,
      modelResidueBloatBits: bits.modelResidueBloatBits,
      netUsefulSignalBits: bits.netUsefulSignalBits,
      complexityMultiplierBps: 0,
      complexityTierLabelPtBr: '0,00x · Isento para Modelador Técnico',
      finalAmountCents: 0,
      formattedAmountPtBr: formattedZero,
      formulaSummaryPtBr:
        'Modelador Técnico (MODELER) é 100% isento (R$ 0,00). Convidados (RL e Auditor) também assinam sem custo.',
    });
  }

  // DEC-58 (Modelo DocuSign): RL convidado e Auditor convidado nunca pagam para revisar ou assinar.
  if (input?.isInvitedSigner === true || actorRole === 'RL' || actorRole === 'AUDITOR') {
    return Object.freeze({
      actorRole,
      isExemptModeler: false,
      isExemptInvitedSigner: true,
      includedInPlanOrQuota: true,
      pricingPolicyId: 'DEC-58_DOCUSIGN_FIXED_FLAT',
      baseUnitCents,
      currencyCode,
      usefulStructuralBits: bits.usefulStructuralBits,
      modelResidueBloatBits: bits.modelResidueBloatBits,
      netUsefulSignalBits: bits.netUsefulSignalBits,
      complexityMultiplierBps: 0,
      complexityTierLabelPtBr: '0,00x · Assinatura Gratuita para Convidado (RL / Auditor)',
      finalAmountCents: 0,
      formattedAmountPtBr: formattedZero,
      formulaSummaryPtBr:
        'Assinatura e revisão por Responsável Legal (RL) ou Auditor convidado são sempre gratuitas (R$ 0,00 · Modelo DocuSign DEC-58).',
    });
  }

  // DEC-58: Planos Pro e Enterprise incluem selos publicos ilimitados para a conta/equipe.
  if (input?.planTier === 'pro' || input?.planTier === 'enterprise') {
    return Object.freeze({
      actorRole,
      isExemptModeler: false,
      isExemptInvitedSigner: false,
      includedInPlanOrQuota: true,
      pricingPolicyId: 'DEC-58_DOCUSIGN_FIXED_FLAT',
      baseUnitCents,
      currencyCode,
      usefulStructuralBits: bits.usefulStructuralBits,
      modelResidueBloatBits: bits.modelResidueBloatBits,
      netUsefulSignalBits: bits.netUsefulSignalBits,
      complexityMultiplierBps: 0,
      complexityTierLabelPtBr: 'Incluído no Plano Pro / Enterprise (Selos Ilimitados)',
      finalAmountCents: 0,
      formattedAmountPtBr: formattedZero,
      formulaSummaryPtBr:
        'Selos públicos ISO 14021 ilimitados já incluídos no Plano Pro / Enterprise (R$ 0,00 adicional por emissão).',
    });
  }

  // DEC-58 + DP-36: Conta Free inclui franquia de 20 selos publicos gratuitos.
  if (
    input?.freeSealsUsed !== undefined &&
    Number.isFinite(input.freeSealsUsed) &&
    Math.max(0, Math.floor(input.freeSealsUsed)) < DEC58_FREE_SEAL_QUOTA
  ) {
    const remaining = DEC58_FREE_SEAL_QUOTA - Math.max(0, Math.floor(input.freeSealsUsed));
    return Object.freeze({
      actorRole,
      isExemptModeler: false,
      isExemptInvitedSigner: false,
      includedInPlanOrQuota: true,
      pricingPolicyId: 'DEC-58_DOCUSIGN_FIXED_FLAT',
      baseUnitCents,
      currencyCode,
      usefulStructuralBits: bits.usefulStructuralBits,
      modelResidueBloatBits: bits.modelResidueBloatBits,
      netUsefulSignalBits: bits.netUsefulSignalBits,
      complexityMultiplierBps: 0,
      complexityTierLabelPtBr: `Franquia Gratuita (${remaining} de 20 selos grátis restantes)`,
      finalAmountCents: 0,
      formattedAmountPtBr: formattedZero,
      formulaSummaryPtBr: `Coberto pela franquia gratuita da conta Free (${remaining} de ${DEC58_FREE_SEAL_QUOTA} selos públicos grátis disponíveis; reemissão no mesmo modelo não consome nova vaga).`,
    });
  }

  // DEC-58: Apos os 20 selos gratis no Free, emissao avulsa opcional tem preco FIXO (1,00x),
  // pago uma unica vez por quem publica o projeto. Bits limpos permanecem como indicador tecnico de qualidade.
  const formattedBase = formatMinorUnitsDeterministicPtBr(baseUnitCents, currencyCode);
  return Object.freeze({
    actorRole,
    isExemptModeler: false,
    isExemptInvitedSigner: false,
    includedInPlanOrQuota: false,
    pricingPolicyId: 'DEC-58_DOCUSIGN_FIXED_FLAT',
    baseUnitCents,
    currencyCode,
    usefulStructuralBits: bits.usefulStructuralBits,
    modelResidueBloatBits: bits.modelResidueBloatBits,
    netUsefulSignalBits: bits.netUsefulSignalBits,
    complexityMultiplierBps: 10000,
    complexityTierLabelPtBr: '1,00x · Preço Fixo por Projeto Publicado (Avulso Free)',
    finalAmountCents: baseUnitCents,
    formattedAmountPtBr: formattedBase,
    formulaSummaryPtBr: `Preço fixo de ${formattedBase} por projeto publicado no plano Free após esgotar os 20 selos grátis (ilimitado no Pro/Enterprise; convidados RL/Auditor e Modelador pagam ${formattedZero}; qualidade limpa medida: ${bits.netUsefulSignalBits} bits úteis sem resíduo).`,
  });
}
