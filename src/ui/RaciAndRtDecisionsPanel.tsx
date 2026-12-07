// AGPL-3.0-only - Clean-room Lazy-Loaded RACI Matrix & RT Technical Decisions Governance Panel (v0.0.53).
// ZERO DOM window globals, ZERO Unicode pictographic emojis, ZERO em/en-dashes, ZERO node:*, ZERO any.

import { useMemo, useState } from 'preact/hooks';
import type {
  ProjectRaciMatrix,
  RaciRoleCode,
  RaciStakeholderId,
  RtFailureEscalationTarget,
  RtFailureSeverity,
  RtTechnicalDecisionRecord,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import {
  RACI_ROLE_CODE_LABELS_PT_BR,
  RACI_STAKEHOLDER_LABELS_PT_BR,
  RT_DECISION_STATUS_LABELS_PT_BR,
  RT_SEVERITY_LABELS_PT_BR,
  assignSingleAccountableRaciCell,
  computeDynamicComplexitySealQuote,
  ensureProjectRaciMatrix,
  ensureProjectRtDecisions,
  evaluateRtGovernanceReadiness,
  ratifyRtDecisionByRl,
  signRtTechnicalDecision,
  updateRaciCellAssignment,
  updateRaciStakeholderAssignee,
  upsertRtTechnicalDecision,
  validateProjectRaciMatrix,
} from '../domain/raciAndRtDecisionGovernanceEngine.ts';
import { CollapsibleSection } from './CollapsibleRegions.tsx';

export type RaciPanelAccordionId = 'summary' | 'raci' | 'decisions';

export interface RaciAndRtDecisionsPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly actorRole?: RaciStakeholderId;
  readonly boundRtProfile?: {
    readonly displayName: string;
    readonly verifiedRegistryCode: string;
    readonly defaultArtRef: string;
    readonly credentialVerified: boolean;
  };
  readonly rlDefaultName?: string;
  readonly activeAccordionId?: RaciPanelAccordionId | null;
  readonly onToggleAccordion?: (sectionId: RaciPanelAccordionId) => void;
  readonly onCommitSnapshot: (
    nextSnapshot: TwinProjectSnapshot,
    feedbackPtBr?: string,
  ) => void;
  readonly onRtDecisionSigned?: (decision: RtTechnicalDecisionRecord) => void;
  readonly onRejectedActionNotice?: (messagePtBr: string) => void;
  readonly onFocusElementIn3d?: (elementId: string) => void;
}

const STAKEHOLDER_COLUMNS: readonly {
  readonly id: RaciStakeholderId;
  readonly shortHeaderPtBr: string;
}[] = Object.freeze([
  { id: 'MODELER', shortHeaderPtBr: 'Modelador' },
  { id: 'RT', shortHeaderPtBr: 'RT (Técnico)' },
  { id: 'RL', shortHeaderPtBr: 'RL (Diretor)' },
  { id: 'AUDITOR', shortHeaderPtBr: 'Auditor' },
  { id: 'FIELD_LAB', shortHeaderPtBr: 'Campo/Lab' },
  { id: 'EXTERNAL_AUTHORITY', shortHeaderPtBr: 'Órgão/Externos' },
]);

const ROLE_CYCLE_ORDER: readonly (RaciRoleCode | null)[] = Object.freeze([
  null,
  'R',
  'A',
  'C',
  'I',
]);

function nextRaciRoleInCycle(current: RaciRoleCode | undefined): RaciRoleCode | null {
  const idx = ROLE_CYCLE_ORDER.indexOf(current ?? null);
  if (idx < 0 || idx >= ROLE_CYCLE_ORDER.length - 1) {
    return null;
  }
  return ROLE_CYCLE_ORDER[idx + 1] ?? null;
}

function formatCentsToBrlPtBr(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.max(0, Math.round(cents)) : 0;
  return (safe / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function parseBrlInputToCents(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const normalized = trimmed.includes(',')
    ? trimmed.replace(/\./g, '').replace(',', '.')
    : trimmed;
  const parsed = Number(normalized.replace(/[^0-9.-]/g, ''));
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.round(parsed * 100);
}

interface DraftEscalationStepInput {
  readonly triggerConditionPtBr: string;
  readonly initiatedByRole: RaciStakeholderId;
  readonly addressedToRole: RaciStakeholderId;
  readonly recipientNameOrEntityPtBr: string;
  readonly contactChannelPtBr: string;
  readonly maxResponseHours: string;
  readonly mandatoryActionPtBr: string;
}

function createInitialEscalationSteps(): readonly DraftEscalationStepInput[] {
  return [
    {
      triggerConditionPtBr:
        'Desvio analítico ou operacional detectado acima do limiar de alerta',
      initiatedByRole: 'FIELD_LAB',
      addressedToRole: 'RT',
      recipientNameOrEntityPtBr: 'Responsável Técnico do Projeto (RT)',
      contactChannelPtBr: 'Alerta imediato no painel + telefone técnico',
      maxResponseHours: '2',
      mandatoryActionPtBr:
        'Conferir cadeia de custódia, repetir leitura e isolar trecho sob suspeita.',
    },
    {
      triggerConditionPtBr:
        'Confirmação pelo RT de risco a receptor ou superação de limite normativo',
      initiatedByRole: 'RT',
      addressedToRole: 'RL',
      recipientNameOrEntityPtBr: 'Diretoria / Responsável Legal (RL) e Órgão Competente',
      contactChannelPtBr: 'Despacho formal com recibo SHA-256 e protocolo oficial',
      maxResponseHours: '24',
      mandatoryActionPtBr:
        'Liberar contingência financeira aprovada e protocolar comunicação obrigatória.',
    },
  ];
}

export function RaciAndRtDecisionsPanel({
  snapshot,
  actorRole = 'RT',
  boundRtProfile,
  rlDefaultName,
  activeAccordionId,
  onToggleAccordion,
  onCommitSnapshot,
  onRtDecisionSigned,
  onRejectedActionNotice,
  onFocusElementIn3d,
}: RaciAndRtDecisionsPanelProps) {
  const [localAccordion, setLocalAccordion] = useState<RaciPanelAccordionId | null>('summary');
  const resolvedAccordion =
    activeAccordionId !== undefined ? activeAccordionId : localAccordion;
  const toggleSection = (secId: RaciPanelAccordionId): void => {
    if (onToggleAccordion) {
      onToggleAccordion(secId);
    } else {
      setLocalAccordion((prev) => (prev === secId ? null : secId));
    }
  };
  const boundHint = useMemo(
    () =>
      boundRtProfile && boundRtProfile.credentialVerified
        ? {
            displayName: boundRtProfile.displayName,
            councilRegistry: boundRtProfile.verifiedRegistryCode,
          }
        : null,
    [boundRtProfile],
  );

  const raciMatrix: ProjectRaciMatrix = useMemo(
    () => ensureProjectRaciMatrix(snapshot, boundHint),
    [snapshot, boundHint],
  );
  const raciValidation = useMemo(
    () => validateProjectRaciMatrix(raciMatrix),
    [raciMatrix],
  );
  const rtDecisions: readonly RtTechnicalDecisionRecord[] = useMemo(
    () => ensureProjectRtDecisions(snapshot),
    [snapshot],
  );
  const enrichedSnapshot: TwinProjectSnapshot = useMemo(
    () => ({
      ...snapshot,
      raciMatrix,
      rtDecisions,
    }),
    [snapshot, raciMatrix, rtDecisions],
  );
  const readiness = useMemo(
    () => evaluateRtGovernanceReadiness(enrichedSnapshot),
    [enrichedSnapshot],
  );
  const modelerQuote = useMemo(
    () =>
      computeDynamicComplexitySealQuote({
        snapshot: enrichedSnapshot,
        actorRole: 'MODELER',
      }),
    [enrichedSnapshot],
  );
  const rtSealQuote = useMemo(
    () =>
      computeDynamicComplexitySealQuote({
        snapshot: enrichedSnapshot,
        actorRole: 'RT',
      }),
    [enrichedSnapshot],
  );

  const [stakeholderEditorOpen, setStakeholderEditorOpen] = useState<boolean>(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    readonly tone: 'ok' | 'warn' | 'danger';
    readonly text: string;
  } | null>(null);

  // Inline RT signature & RL ratification prompt state per decision card
  const [signingDecisionId, setSigningDecisionId] = useState<string | null>(null);
  const [inlineRtName, setInlineRtName] = useState<string>(
    boundRtProfile?.credentialVerified ? boundRtProfile.displayName : '',
  );
  const [inlineRtRegistry, setInlineRtRegistry] = useState<string>(
    boundRtProfile?.credentialVerified ? boundRtProfile.verifiedRegistryCode : '',
  );
  const [inlineRtArt, setInlineRtArt] = useState<string>(
    boundRtProfile?.defaultArtRef || '',
  );
  const [ratifyingDecisionId, setRatifyingDecisionId] = useState<string | null>(null);
  const [inlineRlName, setInlineRlName] = useState<string>(rlDefaultName ?? '');

  // "+ Nova Decisão Técnica do RT" creation form state
  const [newDecisionOpen, setNewDecisionOpen] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newDecisionTaken, setNewDecisionTaken] = useState<string>('');
  const [newTechnicalBasis, setNewTechnicalBasis] = useState<string>('');
  const [newSelectedElementIds, setNewSelectedElementIds] = useState<readonly string[]>(() =>
    snapshot.elements.slice(0, 2).map((e) => e.id),
  );
  const [newWhatCanGoWrong, setNewWhatCanGoWrong] = useState<string>('');
  const [newSeverity, setNewSeverity] = useState<RtFailureSeverity>('high');
  const [newHealthImpact, setNewHealthImpact] = useState<string>(
    'Exposição potencial de operadores ou receptores vizinhos caso a contenção falhe.',
  );
  const [newEnvImpact, setNewEnvImpact] = useState<string>(
    'Avanço de pluma ou carga residual para solo, água subterrânea ou corpo receptor.',
  );
  const [newLegalImpact, setNewLegalImpact] = useState<string>(
    'Notificação de órgão ambiental, revisão de condicionantes e exigência corretiva.',
  );
  const [newFinancialImpact, setNewFinancialImpact] = useState<string>(
    'Mobilização emergencial de contenção, reamostragem e reforço de barreira.',
  );
  const [newContingencyBrl, setNewContingencyBrl] = useState<string>('85000');
  const [newEscalationSteps, setNewEscalationSteps] = useState<
    readonly DraftEscalationStepInput[]
  >(createInitialEscalationSteps);

  function commitGovernanceUpdate(
    nextMatrix: ProjectRaciMatrix,
    nextDecisions: readonly RtTechnicalDecisionRecord[],
    messagePtBr: string,
  ): void {
    const nextSnapshot: TwinProjectSnapshot = {
      ...snapshot,
      updatedAtIso: new Date().toISOString(),
      raciMatrix: nextMatrix,
      rtDecisions: nextDecisions,
    };
    setFeedbackBanner({ tone: 'ok', text: messagePtBr });
    onCommitSnapshot(nextSnapshot, messagePtBr);
  }

  function handleCycleRaciCell(activityId: string, roleId: RaciStakeholderId): void {
    const row = raciMatrix.activities.find((a) => a.activityId === activityId);
    const currentCode = row?.assignments[roleId];
    const nextCode = nextRaciRoleInCycle(currentCode);
    const updatedMatrix =
      nextCode === 'A'
        ? assignSingleAccountableRaciCell(raciMatrix, activityId, roleId)
        : updateRaciCellAssignment(raciMatrix, activityId, roleId, nextCode);
    const codeLabel = nextCode ?? 'vazio';
    commitGovernanceUpdate(
      updatedMatrix,
      rtDecisions,
      nextCode === 'A'
        ? `Matriz RACI atualizada (${roleId} assumiu Aprovador Final 'A' nesta etapa).`
        : `Matriz RACI atualizada (${roleId} -> ${codeLabel}).`,
    );
  }

  function handleUpdateAssigneeField(
    roleId: RaciStakeholderId,
    field: 'displayName' | 'email' | 'councilRegistry',
    value: string,
  ): void {
    const updatedMatrix = updateRaciStakeholderAssignee(raciMatrix, roleId, {
      [field]: value,
    });
    commitGovernanceUpdate(
      updatedMatrix,
      rtDecisions,
      `Vínculo nominal de ${roleId} atualizado na Matriz RACI.`,
    );
  }

  function handleToggleElementSelection(elementId: string): void {
    setNewSelectedElementIds((prev) =>
      prev.includes(elementId)
        ? prev.filter((id) => id !== elementId)
        : [...prev, elementId],
    );
  }

  function handleAddEscalationStep(): void {
    setNewEscalationSteps((prev) => [
      ...prev,
      {
        triggerConditionPtBr: '',
        initiatedByRole: 'RT',
        addressedToRole: 'EXTERNAL_AUTHORITY',
        recipientNameOrEntityPtBr: '',
        contactChannelPtBr: 'Protocolo oficial + telefone de emergência',
        maxResponseHours: '12',
        mandatoryActionPtBr: '',
      },
    ]);
  }

  function handleUpdateEscalationStep(
    idx: number,
    patch: Partial<DraftEscalationStepInput>,
  ): void {
    setNewEscalationSteps((prev) =>
      prev.map((step, i) => (i === idx ? { ...step, ...patch } : step)),
    );
  }

  function handleRemoveEscalationStep(idx: number): void {
    setNewEscalationSteps((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx),
    );
  }

  function handleCreateRtDecision(ev: Event): void {
    ev.preventDefault();
    if (newTitle.trim().length < 4 || newDecisionTaken.trim().length < 6) {
      setFeedbackBanner({
        tone: 'warn',
        text: 'Preencha o título e a descrição clara da decisão técnica tomada pelo RT.',
      });
      return;
    }
    if (newWhatCanGoWrong.trim().length < 6) {
      setFeedbackBanner({
        tone: 'warn',
        text: 'Explicite o que pode dar errado caso a hipótese ou intervenção falhe.',
      });
      return;
    }
    const builtEscalation: RtFailureEscalationTarget[] = newEscalationSteps
      .map((s, idx) => ({
        stepOrder: idx + 1,
        triggerConditionPtBr: s.triggerConditionPtBr.trim(),
        initiatedByRole: s.initiatedByRole,
        addressedToRole: s.addressedToRole,
        recipientNameOrEntityPtBr:
          s.recipientNameOrEntityPtBr.trim() || RACI_STAKEHOLDER_LABELS_PT_BR[s.addressedToRole],
        contactChannelPtBr: s.contactChannelPtBr.trim() || 'Comunicação formal rastreável',
        maxResponseHours: Math.max(0.5, Number(s.maxResponseHours.replace(',', '.')) || 24),
        mandatoryActionPtBr: s.mandatoryActionPtBr.trim(),
      }))
      .filter(
        (s) =>
          s.triggerConditionPtBr.length >= 3 && s.mandatoryActionPtBr.length >= 3,
      );

    if (builtEscalation.length === 0) {
      setFeedbackBanner({
        tone: 'warn',
        text: 'Adicione ao menos 1 destinatário válido na cadeia de aviso e ação obrigatória.',
      });
      return;
    }

    const newRecord: RtTechnicalDecisionRecord = {
      decisionId: `rt-dec-${Date.now()}`,
      titlePtBr: newTitle.trim(),
      decisionTakenPtBr: newDecisionTaken.trim(),
      technicalBasisAndAssumptionsPtBr:
        newTechnicalBasis.trim() ||
        'Premissas físicas e normativas verificadas sobre os elementos selecionados do gêmeo.',
      linkedElementIds: newSelectedElementIds,
      status: 'draft',
      whatCanGoWrongPtBr: newWhatCanGoWrong.trim(),
      failureConsequences: {
        humanHealthAndSafetyPtBr: newHealthImpact.trim(),
        environmentalMediaPtBr: newEnvImpact.trim(),
        legalAndRegulatoryPtBr: newLegalImpact.trim(),
        financialAndOperationalPtBr: newFinancialImpact.trim(),
        estimatedContingencyBrlCents: parseBrlInputToCents(newContingencyBrl),
        severity: newSeverity,
      },
      addressingAndEscalation: builtEscalation,
    };

    const nextDecisions = upsertRtTechnicalDecision(rtDecisions, newRecord);
    setNewTitle('');
    setNewDecisionTaken('');
    setNewTechnicalBasis('');
    setNewWhatCanGoWrong('');
    setNewDecisionOpen(false);
    commitGovernanceUpdate(
      raciMatrix,
      nextDecisions,
      `Nova decisão técnica "${newRecord.titlePtBr}" registrada no modelo .ecbt.`,
    );
  }

  function handleOpenSignPrompt(dec: RtTechnicalDecisionRecord): void {
    if (actorRole !== 'RT') {
      const msg =
        'Permissão negada: somente um Responsável Técnico (RT) habilitado (CREA/CRQ/CFT/CAU/CRBio) pode assinar Decisões Técnicas. Atualize sua Credencial Profissional na aba Conta.';
      setFeedbackBanner({ tone: 'danger', text: msg });
      onRejectedActionNotice?.(msg);
      return;
    }
    const effectiveArt = (boundRtProfile?.defaultArtRef || inlineRtArt || dec.artDocumentRef || '').trim();
    if (boundRtProfile?.credentialVerified && effectiveArt.length >= 4) {
      const directRes = signRtTechnicalDecision(rtDecisions, dec.decisionId, {
        rtName: boundRtProfile.displayName,
        rtRegistryCode: boundRtProfile.verifiedRegistryCode,
        artDocumentRef: effectiveArt,
      });
      if (directRes.ok) {
        setSigningDecisionId(null);
        commitGovernanceUpdate(raciMatrix, directRes.nextDecisions, directRes.messagePtBr);
        const signed = directRes.nextDecisions.find((d) => d.decisionId === dec.decisionId);
        if (signed) onRtDecisionSigned?.(signed);
        return;
      }
    }
    setInlineRtName(dec.rtName ?? boundRtProfile?.displayName ?? inlineRtName);
    setInlineRtRegistry(
      dec.rtRegistryCode ?? boundRtProfile?.verifiedRegistryCode ?? inlineRtRegistry,
    );
    setInlineRtArt(
      dec.artDocumentRef ?? boundRtProfile?.defaultArtRef ?? inlineRtArt,
    );
    setSigningDecisionId((prev) => (prev === dec.decisionId ? null : dec.decisionId));
  }

  function handleConfirmInlineRtSignature(ev: Event, decisionId: string): void {
    ev.preventDefault();
    if (actorRole !== 'RT') {
      const msg =
        'Permissão negada: somente um Responsável Técnico (RT) habilitado pode assinar Decisões Técnicas.';
      setFeedbackBanner({ tone: 'danger', text: msg });
      onRejectedActionNotice?.(msg);
      return;
    }
    const res = signRtTechnicalDecision(rtDecisions, decisionId, {
      rtName: inlineRtName,
      rtRegistryCode: inlineRtRegistry,
      artDocumentRef: inlineRtArt,
    });
    if (!res.ok) {
      setFeedbackBanner({ tone: 'danger', text: res.messagePtBr });
      onRejectedActionNotice?.(res.messagePtBr);
      return;
    }
    setSigningDecisionId(null);
    commitGovernanceUpdate(raciMatrix, res.nextDecisions, res.messagePtBr);
    const signed = res.nextDecisions.find((d) => d.decisionId === decisionId);
    if (signed) onRtDecisionSigned?.(signed);
  }

  function handleOpenRatifyPrompt(dec: RtTechnicalDecisionRecord): void {
    if (actorRole !== 'RL' && actorRole !== 'RT') {
      const msg =
        'Permissão negada: somente o Responsável Legal / Diretoria (RL) ou RT autorizado pode ratificar contingência.';
      setFeedbackBanner({ tone: 'danger', text: msg });
      onRejectedActionNotice?.(msg);
      return;
    }
    const rlStakeholder = raciMatrix.stakeholders.find((s) => s.roleId === 'RL');
    const candidateRl =
      rlDefaultName?.trim() ||
      (rlStakeholder && !rlStakeholder.displayName.toLowerCase().includes('não vinculado')
        ? rlStakeholder.displayName
        : '');
    if (candidateRl.length >= 3) {
      const directRes = ratifyRtDecisionByRl(rtDecisions, dec.decisionId, {
        rlName: candidateRl,
      });
      if (directRes.ok) {
        setRatifyingDecisionId(null);
        commitGovernanceUpdate(raciMatrix, directRes.nextDecisions, directRes.messagePtBr);
        return;
      }
      setFeedbackBanner({ tone: 'warn', text: directRes.messagePtBr });
      return;
    }
    setInlineRlName(dec.rlRatifiedBy ?? candidateRl);
    setRatifyingDecisionId((prev) => (prev === dec.decisionId ? null : dec.decisionId));
  }

  function handleConfirmInlineRlRatification(ev: Event, decisionId: string): void {
    ev.preventDefault();
    if (actorRole !== 'RL' && actorRole !== 'RT') {
      const msg =
        'Permissão negada: somente o Responsável Legal / Diretoria (RL) pode ratificar contingência.';
      setFeedbackBanner({ tone: 'danger', text: msg });
      onRejectedActionNotice?.(msg);
      return;
    }
    const res = ratifyRtDecisionByRl(rtDecisions, decisionId, {
      rlName: inlineRlName,
    });
    if (!res.ok) {
      setFeedbackBanner({ tone: 'danger', text: res.messagePtBr });
      return;
    }
    setRatifyingDecisionId(null);
    commitGovernanceUpdate(raciMatrix, res.nextDecisions, res.messagePtBr);
  }

  const multFactorFormatted = (rtSealQuote.complexityMultiplierBps / 10000)
    .toFixed(2)
    .replace('.', ',');

  return (
    <section
      class="messenger-unified-card"
      data-ecbyts-raci-rt-panel="true"
      aria-label="Matriz RACI e Registro de Decisões Técnicas do RT"
    >
      <div class="messenger-bound-account-head">
        <div>
          <strong>
            Matriz RACI de Responsabilidade e Decisões Técnicas do RT (Gravadas no .ecbt)
          </strong>
          <div class="kpi-meta">
            Navalha de Occam: exatamente 1 Aprovador Final (A) por etapa · Consequências em 4
            dimensões · Cadeia de escalonamento rastreável por SHA-256
          </div>
        </div>
        <span
          class={
            readiness.readyForOfficialRtApproval
              ? 'messenger-lean4-check-pill'
              : 'messenger-revision-alert-tag'
          }
          data-ecbyts-governance-readiness={
            readiness.readyForOfficialRtApproval ? 'ready' : 'pending'
          }
        >
          {readiness.readyForOfficialRtApproval
            ? 'Pronto para Aprovação Oficial RT'
            : `${readiness.blockingReasonsPtBr.length} pendência(s) p/ Selo RT`}
        </span>
      </div>

      {feedbackBanner && !(onRejectedActionNotice && feedbackBanner.tone === 'danger') && (
        <div
          role="status"
          aria-live="polite"
          data-ecbyts-raci-feedback={feedbackBanner.tone}
          class={
            feedbackBanner.tone === 'ok'
              ? 'alert-banner alert-banner-ok'
              : feedbackBanner.tone === 'danger'
                ? 'alert-banner alert-banner-danger'
                : 'alert-banner alert-banner-warn'
          }
        >
          <span>{feedbackBanner.text}</span>
        </div>
      )}

      {/* 1. ACCORDION 1: RESUMO & PRONTIDÃO DE APROVAÇÃO RT */}
      <CollapsibleSection
        sectionId="gov-acc-summary"
        titlePtBr="1. Resumo e Prontidão de Aprovação RT"
        summaryPtBr={`RACI ${raciValidation.accountableCoveragePct}% · ${readiness.decidedByRtCount + readiness.ratifiedByRlCount} assinada(s) · Contingência ${formatCentsToBrlPtBr(readiness.totalContingencyExposureBrlCents)}`}
        badgePtBr={
          readiness.readyForOfficialRtApproval
            ? 'Pronto RT'
            : `${readiness.blockingReasonsPtBr.length} pendência(s)`
        }
        badgeTone={readiness.readyForOfficialRtApproval ? 'ok' : 'warn'}
        expanded={resolvedAccordion === 'summary'}
        onToggle={() => toggleSection('summary')}
      >
        <div
          class="messenger-dre-kpi-strip"
          data-ecbyts-raci-summary-strip="true"
        >
          <div class="messenger-mini-kpi">
            <span>Status da Matriz RACI</span>
            <strong>
              {raciValidation.valid
                ? "1 Aprovador Final 'A' por etapa"
                : `Alerta: ${raciValidation.findings.length} desvio(s) de 'A'/'R'`}
            </strong>
            <span class="kpi-meta">
              Cobertura de aprovação única: {raciValidation.accountableCoveragePct}%
            </span>
          </div>

          <div class="messenger-mini-kpi">
            <span>Decisões Técnicas do RT</span>
            <strong>
              {readiness.decidedByRtCount + readiness.ratifiedByRlCount} Assinadas pelo RT ·{' '}
              {readiness.ratifiedByRlCount} Ratificadas pelo RL
            </strong>
            <span class="kpi-meta">{readiness.draftCount} Em rascunho</span>
          </div>

          <div class="messenger-mini-kpi">
            <span>Exposição Total de Contingência se Der Errado</span>
            <strong data-ecbyts-contingency-total="true">
              {formatCentsToBrlPtBr(readiness.totalContingencyExposureBrlCents)}
            </strong>
            <span class="kpi-meta">Soma auditável de reserva de falha ativa</span>
          </div>

          <div class="messenger-mini-kpi" data-ecbyts-seal-fair-price-card="true">
            <span>Selo ISO 14021 (Padrão DocuSign · Preço Fixo)</span>
            <strong>Convidados (Modelador / RL / Auditor): {modelerQuote.formattedAmountPtBr}</strong>
            <span class="kpi-meta">
              20 grátis no Free · Ilimitado no Pro · Avulso fixo: {rtSealQuote.formattedAmountPtBr}{' '}
              (Qualidade limpa: {rtSealQuote.netUsefulSignalBits} bits · {multFactorFormatted}x)
            </span>
          </div>
        </div>
      </CollapsibleSection>

      {/* 2. ACCORDION 2: INTERACTIVE MATRIZ RACI TABLE */}
      <CollapsibleSection
        sectionId="gov-acc-raci"
        titlePtBr={`2. Matriz RACI (${raciValidation.accountableCoveragePct}% de cobertura)`}
        summaryPtBr={
          raciValidation.valid
            ? `${raciMatrix.activities.length} etapas · 1 Aprovador Final 'A' por etapa`
            : `${raciValidation.findings.length} ajuste(s) pendente(s) na matriz`
        }
        badgePtBr={`${raciValidation.accountableCoveragePct}%`}
        badgeTone={raciValidation.valid ? 'ok' : 'warn'}
        expanded={resolvedAccordion === 'raci'}
        onToggle={() => toggleSection('raci')}
      >
      <div data-ecbyts-raci-matrix="true">
        <div class="messenger-bound-account-head">
          <div>
            <strong>1. Matriz RACI por Etapa (Clique em qualquer célula para alternar)</strong>
            <div class="kpi-meta">
              Legenda: <strong>R</strong> = Executa ({RACI_ROLE_CODE_LABELS_PT_BR.R.fullPtBr}) ·{' '}
              <strong>A</strong> = Responde Legalmente (único por linha) ·{' '}
              <strong>C</strong> = Consultado antes · <strong>I</strong> = Informado depois
            </div>
          </div>
          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="toggle-raci-assignees"
            onClick={() => setStakeholderEditorOpen((v) => !v)}
          >
            {stakeholderEditorOpen
              ? 'Ocultar nomes e registros por papel'
              : 'Vincular nomes, e-mails e conselhos aos papéis'}
          </button>
        </div>

        {stakeholderEditorOpen && (
          <div class="form-grid" data-ecbyts-panel="raci-stakeholder-bindings">
            {STAKEHOLDER_COLUMNS.map((col) => {
              const assigned = raciMatrix.stakeholders.find((s) => s.roleId === col.id);
              const rawDisplay =
                assigned && !assigned.displayName.toLowerCase().includes('não vinculado')
                  ? assigned.displayName
                  : '';
              return (
                <div key={col.id} class="messenger-point-picker">
                  <strong>{RACI_STAKEHOLDER_LABELS_PT_BR[col.id]}</strong>
                  <input
                    type="text"
                    class="text-input"
                    placeholder="Nome completo ou entidade responsável"
                    value={rawDisplay}
                    onInput={(e) =>
                      handleUpdateAssigneeField(col.id, 'displayName', e.currentTarget.value)
                    }
                  />
                  <input
                    type="email"
                    class="text-input"
                    placeholder="E-mail institucional (opcional)"
                    value={assigned?.email ?? ''}
                    onInput={(e) =>
                      handleUpdateAssigneeField(col.id, 'email', e.currentTarget.value)
                    }
                  />
                  <input
                    type="text"
                    class="text-input"
                    placeholder="Conselho / Registro (ex.: CREA-SP 5061239870)"
                    value={assigned?.councilRegistry ?? ''}
                    onInput={(e) =>
                      handleUpdateAssigneeField(col.id, 'councilRegistry', e.currentTarget.value)
                    }
                  />
                </div>
              );
            })}
          </div>
        )}

        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Etapa da Jornada</th>
                {STAKEHOLDER_COLUMNS.map((col) => (
                  <th key={col.id} title={RACI_STAKEHOLDER_LABELS_PT_BR[col.id]}>
                    {col.shortHeaderPtBr}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {raciMatrix.activities.map((row) => {
                const countA = STAKEHOLDER_COLUMNS.filter(
                  (col) => row.assignments[col.id] === 'A',
                ).length;
                const hasAccountableViolation = countA !== 1;
                return (
                  <tr key={row.activityId} data-ecbyts-raci-row={row.activityId}>
                    <td>
                      <strong>{row.phaseLabelPtBr}</strong>
                      <div class="kpi-meta">{row.deliverablePtBr}</div>
                      {hasAccountableViolation && (
                        <div
                          class="messenger-revision-alert-tag"
                          data-ecbyts-raci-row-warning="true"
                        >
                          Jogo de empurra detectado: defina exatamente 1 Aprovador Final (A) para
                          esta etapa
                        </div>
                      )}
                    </td>
                    {STAKEHOLDER_COLUMNS.map((col) => {
                      const code = row.assignments[col.id] ?? null;
                      return (
                        <td key={col.id} class="mono-cell">
                          <button
                            type="button"
                            class={
                              code === 'A'
                                ? 'btn btn-primary btn-sm'
                                : code !== null
                                  ? 'btn btn-sm'
                                  : 'messenger-filter-chip'
                            }
                            data-ecbyts-raci-cell={`${row.activityId}:${col.id}`}
                            data-raci-code={code ?? 'NONE'}
                            title={
                              code
                                ? `${col.shortHeaderPtBr}: ${RACI_ROLE_CODE_LABELS_PT_BR[code].fullPtBr} (clique p/ alternar)`
                                : `${col.shortHeaderPtBr}: sem papel nesta etapa (clique p/ atribuir R/A/C/I)`
                            }
                            onClick={() => handleCycleRaciCell(row.activityId, col.id)}
                          >
                            {code ?? '-'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!raciValidation.valid && (
          <div class="alert-banner alert-banner-warn" data-ecbyts-raci-validation-alerts="true">
            <div>
              <strong>Ajustes obrigatórios na Matriz RACI:</strong>
              {raciValidation.findings.map((f, idx) => (
                <div key={`${f.activityId}-${f.code}-${idx}`} class="kpi-meta">
                  • {f.messagePtBr}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      </CollapsibleSection>

      {/* 3. ACCORDION 3: INTERACTIVE REGISTRO DE DECISÕES DO RT */}
      <CollapsibleSection
        sectionId="gov-acc-decisions"
        titlePtBr={`3. Decisões Técnicas do RT (${readiness.decidedByRtCount + readiness.ratifiedByRlCount} assinada(s))`}
        summaryPtBr={`${rtDecisions.length} decisão(ões) registrada(s) · ${readiness.draftCount} em rascunho · Contingência ${formatCentsToBrlPtBr(readiness.totalContingencyExposureBrlCents)}`}
        badgePtBr={`${readiness.decidedByRtCount + readiness.ratifiedByRlCount}/${rtDecisions.length}`}
        badgeTone={readiness.draftCount === 0 && rtDecisions.length > 0 ? 'ok' : 'neutral'}
        expanded={resolvedAccordion === 'decisions'}
        onToggle={() => toggleSection('decisions')}
      >
      <div data-ecbyts-rt-decisions="true">
        <div class="messenger-bound-account-head">
          <div>
            <strong>
              2. Registro de Decisões do RT, Consequências de Erro e Quem Endereçar
            </strong>
            <div class="kpi-meta">
              Cada decisão grava no .ecbt o que foi decidido, o que pode dar errado, o custo de
              contingência e quem acionar imediatamente
            </div>
          </div>
          <button
            type="button"
            class="btn btn-primary btn-sm"
            data-ecbyts-action="toggle-new-rt-decision-form"
            onClick={() => setNewDecisionOpen((v) => !v)}
          >
            {newDecisionOpen ? 'Cancelar nova decisão' : '+ Nova Decisão Técnica do RT'}
          </button>
        </div>

        {newDecisionOpen && (
          <form
            class="messenger-point-picker"
            data-ecbyts-form="new-rt-decision"
            onSubmit={handleCreateRtDecision}
          >
            <strong>1. Qual decisão está sendo tomada pelo RT</strong>
            <div class="form-grid">
              <label class="control-field form-grid-full">
                <span class="control-label">Título curto da decisão técnica</span>
                <input
                  type="text"
                  class="text-input"
                  data-ecbyts-input="rt-decision-title"
                  placeholder="Ex.: Barreira hidráulica de contenção na borda leste"
                  value={newTitle}
                  onInput={(e) => setNewTitle(e.currentTarget.value)}
                />
              </label>
              <label class="control-field form-grid-full">
                <span class="control-label">Decisão tomada pelo RT</span>
                <textarea
                  class="textarea-input"
                  rows={2}
                  data-ecbyts-input="rt-decision-taken"
                  placeholder="Descreva objetivamente a intervenção, critério de parada ou restrição operacional decidida..."
                  value={newDecisionTaken}
                  onInput={(e) => setNewDecisionTaken(e.currentTarget.value)}
                />
              </label>
              <label class="control-field form-grid-full">
                <span class="control-label">Base técnica, normas e premissas adotadas</span>
                <input
                  type="text"
                  class="text-input"
                  data-ecbyts-input="rt-decision-basis"
                  placeholder="Ex.: Gradiente hidráulico medido em 3 campanhas e limite CONAMA 420"
                  value={newTechnicalBasis}
                  onInput={(e) => setNewTechnicalBasis(e.currentTarget.value)}
                />
              </label>
            </div>

            {snapshot.elements.length > 0 && (
              <div>
                <span class="control-label">Elementos 3D afetados pela decisão:</span>
                <div class="messenger-filter-pills">
                  {snapshot.elements.map((el) => {
                    const checked = newSelectedElementIds.includes(el.id);
                    return (
                      <span key={el.id} class="messenger-filter-chip">
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleElementSelection(el.id)}
                          />
                          <span>{el.label}</span>
                        </label>
                        {onFocusElementIn3d && (
                          <button
                            type="button"
                            class="btn btn-sm"
                            onClick={() => onFocusElementIn3d(el.id)}
                          >
                            Focar no 3D
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <strong>2. O que pode dar errado e quais as consequências/impactos</strong>
            <div class="form-grid">
              <label class="control-field form-grid-full">
                <span class="control-label">O que pode dar errado (cenário de falha)</span>
                <textarea
                  class="textarea-input"
                  rows={2}
                  data-ecbyts-input="rt-what-can-go-wrong"
                  placeholder="Ex.: Falha de bombeamento ou paleocanal permeável permitindo avanço da pluma..."
                  value={newWhatCanGoWrong}
                  onInput={(e) => setNewWhatCanGoWrong(e.currentTarget.value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Severidade da falha</span>
                <select
                  class="select-input"
                  value={newSeverity}
                  onChange={(e) =>
                    setNewSeverity(e.currentTarget.value as RtFailureSeverity)
                  }
                >
                  {(
                    ['low', 'moderate', 'high', 'catastrophic'] as readonly RtFailureSeverity[]
                  ).map((sev) => (
                    <option key={sev} value={sev}>
                      {RT_SEVERITY_LABELS_PT_BR[sev]}
                    </option>
                  ))}
                </select>
              </label>
              <label class="control-field">
                <span class="control-label">Contingência estimada se falhar (R$)</span>
                <input
                  type="text"
                  class="text-input"
                  data-ecbyts-input="rt-contingency-brl"
                  value={newContingencyBrl}
                  onInput={(e) => setNewContingencyBrl(e.currentTarget.value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Impacto à saúde e segurança humana</span>
                <input
                  type="text"
                  class="text-input"
                  value={newHealthImpact}
                  onInput={(e) => setNewHealthImpact(e.currentTarget.value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Impacto aos meios ambientais (água/solo/ar)</span>
                <input
                  type="text"
                  class="text-input"
                  value={newEnvImpact}
                  onInput={(e) => setNewEnvImpact(e.currentTarget.value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Impacto legal e regulatório</span>
                <input
                  type="text"
                  class="text-input"
                  value={newLegalImpact}
                  onInput={(e) => setNewLegalImpact(e.currentTarget.value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Impacto financeiro e operacional</span>
                <input
                  type="text"
                  class="text-input"
                  value={newFinancialImpact}
                  onInput={(e) => setNewFinancialImpact(e.currentTarget.value)}
                />
              </label>
            </div>

            <div class="messenger-bound-account-head">
              <strong>3. A quem precisa ser endereçado (Cadeia de Aviso e Ação Obrigatória)</strong>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="add-escalation-step"
                onClick={handleAddEscalationStep}
              >
                + Adicionar Destinatário de Escalonamento
              </button>
            </div>

            {newEscalationSteps.map((step, idx) => (
              <div key={idx} class="form-grid" data-ecbyts-escalation-draft-row={String(idx + 1)}>
                <label class="control-field">
                  <span class="control-label">Gatilho de Disparo (#{idx + 1})</span>
                  <input
                    type="text"
                    class="text-input"
                    placeholder="Quando disparar este alerta..."
                    value={step.triggerConditionPtBr}
                    onInput={(e) =>
                      handleUpdateEscalationStep(idx, {
                        triggerConditionPtBr: e.currentTarget.value,
                      })
                    }
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Quem Aciona</span>
                  <select
                    class="select-input"
                    value={step.initiatedByRole}
                    onChange={(e) =>
                      handleUpdateEscalationStep(idx, {
                        initiatedByRole: e.currentTarget.value as RaciStakeholderId,
                      })
                    }
                  >
                    {STAKEHOLDER_COLUMNS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortHeaderPtBr}
                      </option>
                    ))}
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">Papel Endereçado</span>
                  <select
                    class="select-input"
                    value={step.addressedToRole}
                    onChange={(e) =>
                      handleUpdateEscalationStep(idx, {
                        addressedToRole: e.currentTarget.value as RaciStakeholderId,
                      })
                    }
                  >
                    {STAKEHOLDER_COLUMNS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortHeaderPtBr}
                      </option>
                    ))}
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">A Quem Endereçar (Pessoa / Órgão / Vizinhos)</span>
                  <input
                    type="text"
                    class="text-input"
                    placeholder="Ex.: RL Diretoria, CETESB/IBAMA, Vizinhos"
                    value={step.recipientNameOrEntityPtBr}
                    onInput={(e) =>
                      handleUpdateEscalationStep(idx, {
                        recipientNameOrEntityPtBr: e.currentTarget.value,
                      })
                    }
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Canal de Aviso</span>
                  <input
                    type="text"
                    class="text-input"
                    value={step.contactChannelPtBr}
                    onInput={(e) =>
                      handleUpdateEscalationStep(idx, {
                        contactChannelPtBr: e.currentTarget.value,
                      })
                    }
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Prazo Máximo (horas)</span>
                  <input
                    type="text"
                    class="text-input"
                    value={step.maxResponseHours}
                    onInput={(e) =>
                      handleUpdateEscalationStep(idx, {
                        maxResponseHours: e.currentTarget.value,
                      })
                    }
                  />
                </label>
                <label class="control-field form-grid-full">
                  <span class="control-label">Ação Obrigatória Imediata</span>
                  <div class="messenger-inline-actions">
                    <input
                      type="text"
                      class="text-input messenger-flex-fill"
                      placeholder="Qual providência imediata deve ser cumprida..."
                      value={step.mandatoryActionPtBr}
                      onInput={(e) =>
                        handleUpdateEscalationStep(idx, {
                          mandatoryActionPtBr: e.currentTarget.value,
                        })
                      }
                    />
                    {newEscalationSteps.length > 1 && (
                      <button
                        type="button"
                        class="btn btn-sm"
                        onClick={() => handleRemoveEscalationStep(idx)}
                      >
                        Remover
                      </button>
                    )}
                  </div>
                </label>
              </div>
            ))}

            <button
              type="submit"
              class="btn btn-primary btn-sm"
              data-ecbyts-action="submit-new-rt-decision"
            >
              Gravar Decisão Técnica no Modelo (.ecbt)
            </button>
          </form>
        )}

        {rtDecisions.map((dec) => (
          <article
            key={dec.decisionId}
            class="messenger-point-picker"
            data-ecbyts-rt-decision-card={dec.decisionId}
            data-decision-status={dec.status}
          >
            <div class="messenger-bound-account-head">
              <div>
                <strong>{dec.titlePtBr}</strong>
                <div class="kpi-meta">
                  Status: <strong>{RT_DECISION_STATUS_LABELS_PT_BR[dec.status]}</strong> ·
                  Severidade:{' '}
                  <strong>
                    {RT_SEVERITY_LABELS_PT_BR[dec.failureConsequences.severity]}
                  </strong>{' '}
                  · Contingência se falhar:{' '}
                  <strong>
                    {formatCentsToBrlPtBr(
                      dec.failureConsequences.estimatedContingencyBrlCents,
                    )}
                  </strong>
                </div>
              </div>
              <div class="messenger-inline-actions">
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-ecbyts-action="sign-rt-decision"
                  onClick={() => handleOpenSignPrompt(dec)}
                >
                  Assinar Decisão como RT
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="ratify-rl-decision"
                  onClick={() => handleOpenRatifyPrompt(dec)}
                >
                  Ratificar Ciência e Contingência (RL)
                </button>
              </div>
            </div>

            <p class="messenger-bubble-text">
              <strong>Decisão do RT:</strong> {dec.decisionTakenPtBr}
            </p>
            <div class="kpi-meta">
              <strong>Base técnica e premissas:</strong> {dec.technicalBasisAndAssumptionsPtBr}
            </div>

            {dec.linkedElementIds.length > 0 && (
              <div class="messenger-filter-pills">
                <span class="kpi-meta">Elementos 3D vinculados:</span>
                {dec.linkedElementIds.map((elId) => {
                  const found = snapshot.elements.find((e) => e.id === elId);
                  return (
                    <button
                      key={elId}
                      type="button"
                      class="btn btn-sm"
                      data-ecbyts-action="focus-decision-element-3d"
                      onClick={() => onFocusElementIn3d?.(elId)}
                    >
                      {found ? `${found.label} · Focar no 3D` : `${elId} · Focar no 3D`}
                    </button>
                  );
                })}
              </div>
            )}

            {dec.rtName && (
              <div class="kpi-meta" data-ecbyts-rt-signed-stamp="true">
                Assinado pelo RT: <strong>{dec.rtName}</strong> ({dec.rtRegistryCode} ·{' '}
                {dec.artDocumentRef})
                {dec.rlRatifiedBy ? ` · Ratificado pelo RL: ${dec.rlRatifiedBy}` : ''}
              </div>
            )}

            {signingDecisionId === dec.decisionId && (
              <form
                class="form-grid"
                data-ecbyts-form="inline-sign-rt-decision"
                onSubmit={(ev) => handleConfirmInlineRtSignature(ev, dec.decisionId)}
              >
                <label class="control-field">
                  <span class="control-label">Nome completo do RT</span>
                  <input
                    type="text"
                    class="text-input"
                    placeholder="Ex.: Eng. Carlos Eduardo Silva"
                    value={inlineRtName}
                    onInput={(e) => setInlineRtName(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Registro Profissional (CREA/CRQ/CFT/CAU/CRBio)</span>
                  <input
                    type="text"
                    class="text-input"
                    placeholder="Ex.: CREA-SP 5061239870"
                    value={inlineRtRegistry}
                    onInput={(e) => setInlineRtRegistry(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">ART / TRT / RRT vinculada</span>
                  <input
                    type="text"
                    class="text-input"
                    placeholder="Ex.: ART-2026-88412"
                    value={inlineRtArt}
                    onInput={(e) => setInlineRtArt(e.currentTarget.value)}
                  />
                </label>
                <button type="submit" class="btn btn-primary btn-sm form-grid-full">
                  Confirmar Assinatura Técnica do RT no .ecbt
                </button>
              </form>
            )}

            {ratifyingDecisionId === dec.decisionId && (
              <form
                class="messenger-inline-actions"
                data-ecbyts-form="inline-ratify-rl-decision"
                onSubmit={(ev) => handleConfirmInlineRlRatification(ev, dec.decisionId)}
              >
                <input
                  type="text"
                  class="text-input messenger-flex-fill"
                  placeholder="Nome do Responsável Legal / Diretoria (RL) que aprova a contingência..."
                  value={inlineRlName}
                  onInput={(e) => setInlineRlName(e.currentTarget.value)}
                />
                <button type="submit" class="btn btn-primary btn-sm">
                  Confirmar Ratificação pelo RL
                </button>
              </form>
            )}

            <div class="kpi-meta">
              <strong>O que pode dar errado:</strong> {dec.whatCanGoWrongPtBr}
            </div>
            <div class="split-grid-2">
              <div class="kpi-meta">
                <strong>Saúde e Segurança:</strong>{' '}
                {dec.failureConsequences.humanHealthAndSafetyPtBr}
              </div>
              <div class="kpi-meta">
                <strong>Meio Ambiente:</strong> {dec.failureConsequences.environmentalMediaPtBr}
              </div>
              <div class="kpi-meta">
                <strong>Legal e Regulatório:</strong>{' '}
                {dec.failureConsequences.legalAndRegulatoryPtBr}
              </div>
              <div class="kpi-meta">
                <strong>Financeiro e Operacional:</strong>{' '}
                {dec.failureConsequences.financialAndOperationalPtBr}
              </div>
            </div>

            <div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Gatilho de Disparo</th>
                    <th>Quem Aciona e A Quem Endereçar</th>
                    <th>Canal e Prazo</th>
                    <th>Ação Obrigatória Imediata</th>
                  </tr>
                </thead>
                <tbody>
                  {dec.addressingAndEscalation.map((step) => (
                    <tr key={step.stepOrder}>
                      <td class="mono-cell">{step.stepOrder}</td>
                      <td>{step.triggerConditionPtBr}</td>
                      <td>
                        <strong>{RACI_STAKEHOLDER_LABELS_PT_BR[step.initiatedByRole]}</strong> para{' '}
                        <strong>{step.recipientNameOrEntityPtBr}</strong> (
                        {RACI_STAKEHOLDER_LABELS_PT_BR[step.addressedToRole]})
                      </td>
                      <td class="mono-cell">
                        {step.contactChannelPtBr} · até {step.maxResponseHours}h
                      </td>
                      <td>{step.mandatoryActionPtBr}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ))}
      </div>
      </CollapsibleSection>
    </section>
  );
}
