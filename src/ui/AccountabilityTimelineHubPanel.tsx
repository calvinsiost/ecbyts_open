// AGPL-3.0-only — Universal Accountability Hub ("WhatsApp + Instagram" of Work Done/Planned),
// Double-Check ✓✓ Impact Acknowledgment, What-If Comparator & Interactive 4D Timeline Bar (AT-166).
// Pure lazy Preact UI: zero 3D engine imports, zero Node builtins, zero raw HTML sinks, strictly typed.

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import { buildMultiDigestEnvelopeV2 } from '../domain/custodyV2.ts';
import {
  AccountabilityEngineError,
  MANDATORY_HUMAN_RESPONSIBILITY_NOTE_PT_BR,
  UNIVERSAL_ROLE_KINDS,
  UNIVERSAL_ROLE_META,
  WORK_LIFECYCLE_STAGES,
  WORK_LIFECYCLE_STAGE_META,
  buildAccountabilityShareText,
  buildInteractiveTimelineFrames,
  buildShareableAccountabilityCardSvg,
  buildUnifiedProjectFeed,
  buildUniversalWhatIfComparison,
  computeSnapshotDigestSync,
  formatMoneyCompact,
  recordImpactAcknowledgment,
  resolveAccountabilityVerifyUrl,
  type AcknowledgmentKind,
  type AcknowledgmentMoment,
  type FeedEntryKind,
  type FutureProjectionMode,
  type ImpactAcknowledgmentReceipt,
  type Timeline4dFrame,
  type UniversalRoleKind,
  type WhatIfSimulationEvent,
  type WorkLifecycleStage,
} from '../domain/universalAccountabilityTimelineEngine.ts';

// ---------------------------------------------------------------------------
// Formatting & Safe Helpers
// ---------------------------------------------------------------------------

function formatShortDatePtBr(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso.slice(0, 10);
  const d = new Date(ms);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = String(d.getUTCFullYear());
  return `${dd}/${mm}/${yyyy}`;
}

function formatDateTimePtBr(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso.slice(0, 16);
  const d = new Date(ms);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = String(d.getUTCFullYear());
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

function stageBadgeStatus(stage: WorkLifecycleStage): 'compliant' | 'alert_vp' | 'exceeded_vi' {
  if (stage === 'completed') return 'compliant';
  if (stage === 'in_progress') return 'alert_vp';
  return 'compliant';
}

function resolveBrowserOrigin(): string {
  const origin = globalThis.location?.origin;
  if (typeof origin === 'string' && /^https?:\/\//i.test(origin)) {
    return origin;
  }
  return 'https://ecbyts.com';
}

// ---------------------------------------------------------------------------
// Component 1: StudioTimeline4dBar (Compact Play/Pause 4D Scrubber below 3D)
// ---------------------------------------------------------------------------

export interface StudioTimeline4dBarProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly futureMode?: FutureProjectionMode;
  readonly planRiskReductionPct?: number;
  readonly activeFrameIndex?: number;
  readonly acknowledgmentCount?: number;
  readonly onSelectFrame?: (frame: Timeline4dFrame) => void;
  readonly onOpenAccountabilityHub?: () => void;
  readonly onToggleFutureMode?: (mode: FutureProjectionMode) => void;
}

export function StudioTimeline4dBar({
  snapshot,
  futureMode,
  planRiskReductionPct = 72,
  activeFrameIndex,
  acknowledgmentCount = 0,
  onSelectFrame,
  onOpenAccountabilityHub,
  onToggleFutureMode,
}: StudioTimeline4dBarProps) {
  const [internalFutureMode, setInternalFutureMode] = useState<FutureProjectionMode>(
    futureMode ?? 'apply_plan',
  );
  const resolvedFutureMode = futureMode ?? internalFutureMode;

  const frames = useMemo(
    () =>
      buildInteractiveTimelineFrames(snapshot, {
        futureMode: resolvedFutureMode,
        planRiskReductionPct,
      }),
    [snapshot, resolvedFutureMode, planRiskReductionPct],
  );

  const presentIndex = useMemo(() => {
    const idx = frames.findIndex((f) => f.stage === 'in_progress');
    return idx >= 0 ? idx : 0;
  }, [frames]);

  const [internalIndex, setInternalIndex] = useState<number>(presentIndex);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);

  const maxIndex = Math.max(0, frames.length - 1);
  const currentIndex = Math.min(
    maxIndex,
    Math.max(0, activeFrameIndex !== undefined ? activeFrameIndex : internalIndex),
  );
  const currentFrame = frames[currentIndex] ?? frames[0];

  useEffect(() => {
    setInternalIndex(presentIndex);
    setIsPlaying(false);
  }, [snapshot.projectId, presentIndex]);

  useEffect(() => {
    if (!isPlaying || frames.length <= 1) return undefined;
    const stepMs = speedMultiplier === 2 ? 750 : 1450;
    const timerId = globalThis.setInterval(() => {
      setInternalIndex((prev) => {
        const nextIdx = prev >= frames.length - 1 ? 0 : prev + 1;
        const nextFrame = frames[nextIdx];
        if (nextFrame !== undefined) {
          onSelectFrame?.(nextFrame);
        }
        return nextIdx;
      });
    }, stepMs);
    return () => {
      globalThis.clearInterval(timerId);
    };
  }, [isPlaying, speedMultiplier, frames, onSelectFrame]);

  function handleScrub(nextIdx: number): void {
    const bounded = Math.min(maxIndex, Math.max(0, nextIdx));
    setInternalIndex(bounded);
    const frame = frames[bounded];
    if (frame !== undefined) {
      onSelectFrame?.(frame);
    }
  }

  function handleToggleProjection(): void {
    const nextMode: FutureProjectionMode =
      resolvedFutureMode === 'apply_plan' ? 'do_nothing' : 'apply_plan';
    setInternalFutureMode(nextMode);
    onToggleFutureMode?.(nextMode);
  }

  if (currentFrame === undefined) {
    return null;
  }

  const stageMeta = WORK_LIFECYCLE_STAGE_META[currentFrame.stage];
  const riskTone =
    currentFrame.riskIndex0to100 >= 65
      ? 'exceeded_vi'
      : currentFrame.riskIndex0to100 >= 35
        ? 'alert_vp'
        : 'compliant';

  return (
    <section
      class="panel-card"
      data-ecbyts-widget="studio-timeline-4d-bar"
      data-timeline-stage={currentFrame.stage}
      aria-label="Linha do tempo interativa 4D: Realizado, Hoje e A Ser Realizado"
      style={{
        padding: '0.65rem 0.9rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-md)',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.55rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            class={isPlaying ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
            data-ecbyts-action="timeline4d-play-toggle"
            aria-pressed={isPlaying}
            onClick={() => setIsPlaying((playing) => !playing)}
          >
            {isPlaying ? '⏸ Pausar' : '▶ Play'}
          </button>

          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="timeline4d-speed"
            onClick={() => setSpeedMultiplier((prev) => (prev === 1 ? 2 : 1))}
            title="Alternar velocidade da linha do tempo 4D"
          >
            {speedMultiplier}×
          </button>

          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="timeline4d-projection-mode"
            onClick={handleToggleProjection}
            title="Alternar projeção futura: aplicando o plano ou sem agir"
          >
            {resolvedFutureMode === 'apply_plan'
              ? 'Futuro: Com Plano'
              : 'Futuro: Sem Ação'}
          </button>

          <span
            class="status-badge"
            data-status={stageBadgeStatus(currentFrame.stage)}
            data-ecbyts-timeline-stage-pill="true"
          >
            {stageMeta.shortTimelineLabelPtBr}
          </span>

          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 'var(--text-xs)',
              color: 'var(--text-secondary)',
            }}
          >
            {formatShortDatePtBr(currentFrame.dateIso)} · {currentFrame.labelPtBr}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <span class="status-badge" data-status={riskTone}>
            Risco {currentFrame.riskIndex0to100}/100
          </span>

          {onOpenAccountabilityHub && (
            <button
              type="button"
              class="btn btn-primary btn-sm"
              data-ecbyts-action="open-accountability-hub"
              onClick={onOpenAccountabilityHub}
            >
              ✓✓ Ciência &amp; E Se?
              {acknowledgmentCount > 0 ? ` (${acknowledgmentCount})` : ''}
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        <input
          type="range"
          min={0}
          max={maxIndex}
          step={1}
          value={currentIndex}
          aria-label="Navegar pela linha do tempo 4D entre Realizado, Hoje e A Ser Realizado"
          data-ecbyts-input="timeline4d-scrubber"
          onInput={(ev) => handleScrub(Number(ev.currentTarget.value))}
          style={{ width: '100%', accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
        />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 'var(--text-xs)',
            color: 'var(--text-muted)',
            gap: '0.5rem',
          }}
        >
          <span>Realizado ✓</span>
          <span>◀─── Hoje · Em Execução ───▶</span>
          <span>A Realizar (+365d)</span>
        </div>
      </div>

      <p
        style={{
          margin: 0,
          fontSize: 'var(--text-xs)',
          color: 'var(--text-secondary)',
          lineHeight: 1.4,
        }}
        data-ecbyts-timeline-summary="true"
      >
        {currentFrame.summaryPtBr}
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Component 2: AccountabilityTimelineHubPanel (Full Universal Hub)
// ---------------------------------------------------------------------------

export interface AccountabilityTimelineHubPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly snapshotSha256?: string;
  readonly initialStage?: WorkLifecycleStage;
  readonly initialAcknowledgments?: readonly ImpactAcknowledgmentReceipt[];
  readonly onAcknowledgmentRecorded?: (receipt: ImpactAcknowledgmentReceipt) => void;
  readonly onSelectTimelineFrame?: (frame: Timeline4dFrame) => void;
  readonly onClose?: () => void;
}

type FeedFilterMode = 'all' | 'acknowledgments' | 'measurements' | 'simulations';

export function AccountabilityTimelineHubPanel({
  snapshot,
  snapshotSha256,
  initialStage = 'in_progress',
  initialAcknowledgments = [],
  onAcknowledgmentRecorded,
  onSelectTimelineFrame,
  onClose,
}: AccountabilityTimelineHubPanelProps) {
  const [stage, setStage] = useState<WorkLifecycleStage>(initialStage);
  const [resolvedSha, setResolvedSha] = useState<string>(() =>
    typeof snapshotSha256 === 'string' && /^[0-9a-fA-F]{64}$/.test(snapshotSha256.trim())
      ? snapshotSha256.trim().toLowerCase()
      : computeSnapshotDigestSync(snapshot),
  );

  // Sync canonical SHA-256 asynchronously via Web Crypto when prop is omitted
  useEffect(() => {
    if (
      typeof snapshotSha256 === 'string' &&
      /^[0-9a-fA-F]{64}$/.test(snapshotSha256.trim())
    ) {
      setResolvedSha(snapshotSha256.trim().toLowerCase());
      return undefined;
    }
    let active = true;
    setResolvedSha(computeSnapshotDigestSync(snapshot));
    void buildMultiDigestEnvelopeV2(snapshot)
      .then((env) => {
        if (active) setResolvedSha(env.digests['sha-256']);
      })
      .catch(() => {
        // Keep deterministic SHA3-256 digest if Web Crypto is unavailable
      });
    return () => {
      active = false;
    };
  }, [snapshot, snapshotSha256]);

  // What-If interactive sliders
  const [plannedInvestmentBrl, setPlannedInvestmentBrl] = useState<number>(120_000);
  const [expectedRiskReductionPct, setExpectedRiskReductionPct] = useState<number>(72);
  const [futureMode, setFutureMode] = useState<FutureProjectionMode>('apply_plan');
  const [savedSimulations, setSavedSimulations] = useState<readonly WhatIfSimulationEvent[]>([]);

  // Double-Check ✓✓ Impact Acknowledgment mini-form state
  const [ackFormOpen, setAckFormOpen] = useState<boolean>(true);
  const [recipientName, setRecipientName] = useState<string>('');
  const [recipientRoleLabel, setRecipientRoleLabel] = useState<string>('');
  const [roleKind, setRoleKind] = useState<UniversalRoleKind>('decision_recipient');
  const [moment, setMoment] = useState<AcknowledgmentMoment>(
    initialStage === 'completed' ? 'ex_post_after_work' : 'ex_ante_before_work',
  );
  const [acknowledgmentKind, setAcknowledgmentKind] =
    useState<AcknowledgmentKind>('acknowledged');
  const [ackNote, setAckNote] = useState<string>('');
  const [acceptedKnownUncertainties, setAcceptedKnownUncertainties] =
    useState<boolean>(false);
  const [acknowledgments, setAcknowledgments] = useState<
    readonly ImpactAcknowledgmentReceipt[]
  >(() => [...initialAcknowledgments]);
  const [ackError, setAckError] = useState<string>('');
  const [ackSuccess, setAckSuccess] = useState<string>('');

  // Feed filter & share feedback
  const [feedFilter, setFeedFilter] = useState<FeedFilterMode>('all');
  const [shareFeedback, setShareFeedback] = useState<string>('');

  // Live What-If comparison
  const whatIf = useMemo(
    () =>
      buildUniversalWhatIfComparison(snapshot, {
        plannedInvestmentBrl,
        expectedRiskReductionPct,
        stage,
      }),
    [snapshot, plannedInvestmentBrl, expectedRiskReductionPct, stage],
  );

  // Unified chronological WhatsApp-style feed
  const fullFeed = useMemo(
    () =>
      buildUnifiedProjectFeed(snapshot, {
        stage,
        acknowledgments,
        simulations: savedSimulations,
        ...(savedSimulations.length === 0 ? { whatIfComparison: whatIf } : {}),
        snapshotSha256: resolvedSha,
      }),
    [snapshot, stage, acknowledgments, savedSimulations, whatIf, resolvedSha],
  );

  const visibleFeed = useMemo(() => {
    if (feedFilter === 'all') return fullFeed;
    const allowedKinds: ReadonlySet<FeedEntryKind> =
      feedFilter === 'acknowledgments'
        ? new Set<FeedEntryKind>(['acknowledgment'])
        : feedFilter === 'measurements'
          ? new Set<FeedEntryKind>(['campaign', 'observation'])
          : new Set<FeedEntryKind>(['simulation']);
    return fullFeed.filter((entry) => allowedKinds.has(entry.kind));
  }, [fullFeed, feedFilter]);

  const latestAck = acknowledgments[acknowledgments.length - 1];
  const verifyOrigin = resolveBrowserOrigin();

  const cardSvg = useMemo(
    () =>
      buildShareableAccountabilityCardSvg({
        snapshot,
        snapshotSha256: resolvedSha,
        stage,
        acknowledgmentCount: acknowledgments.length,
        ...(latestAck !== undefined
          ? { latestAcknowledgerLabel: `${latestAck.recipientName} (${latestAck.recipientRoleLabel})` }
          : {}),
        verifyOrigin,
        whatIfComparison: whatIf,
      }),
    [snapshot, resolvedSha, stage, acknowledgments.length, latestAck, verifyOrigin, whatIf],
  );

  const cardSvgDataUri = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cardSvg)}`,
    [cardSvg],
  );

  function handleSelectStage(nextStage: WorkLifecycleStage): void {
    setStage(nextStage);
    setMoment(
      nextStage === 'completed' ? 'ex_post_after_work' : 'ex_ante_before_work',
    );
  }

  function handleSaveWhatIfToFeed(): void {
    const event: WhatIfSimulationEvent = {
      id: `sim-${Date.now()}`,
      timestampIso: new Date().toISOString(),
      actorLabel: 'Simulação salva na sessão',
      stage,
      comparison: whatIf,
    };
    setSavedSimulations((prev) => [...prev, event]);
    setShareFeedback('Simulação "E Se?" registrada no histórico cronológico.');
  }

  function handleSubmitAcknowledgment(ev: Event): void {
    ev.preventDefault();
    setAckError('');
    setAckSuccess('');
    try {
      const receipt = recordImpactAcknowledgment({
        snapshotSha256: resolvedSha,
        stage,
        moment,
        recipientName,
        recipientRoleLabel,
        roleKind,
        acknowledgmentKind,
        ...(ackNote.trim().length > 0 ? { notePtBr: ackNote.trim() } : {}),
        acceptedKnownUncertainties,
      });
      setAcknowledgments((prev) => [...prev, receipt]);
      setAckSuccess(
        `${receipt.acknowledgmentLabelPtBr} · Recibo ${receipt.receiptId} (SHA ${receipt.receiptSha256.slice(0, 14)}…).`,
      );
      setAckNote('');
      onAcknowledgmentRecorded?.(receipt);
    } catch (err) {
      if (err instanceof AccountabilityEngineError) {
        setAckError(err.message);
      } else {
        setAckError('Não foi possível registrar a ciência dos impactos.');
      }
    }
  }

  function handleDownloadCardSvg(): void {
    const blob = new Blob([cardSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ecbyts-responsabilizacao-${stage}-${resolvedSha.slice(0, 10)}.svg`;
    link.click();
    URL.revokeObjectURL(url);
    setShareFeedback('Cartão SVG (760×400 com QR Code real) baixado.');
  }

  async function handleCopyWhatsappSummary(): Promise<void> {
    const summaryText = buildAccountabilityShareText({
      snapshot,
      snapshotSha256: resolvedSha,
      stage,
      acknowledgmentCount: acknowledgments.length,
      verifyOrigin,
      whatIfComparison: whatIf,
    });
    try {
      await globalThis.navigator?.clipboard?.writeText(summaryText);
      setShareFeedback('Resumo pronto para WhatsApp copiado para a área de transferência.');
    } catch {
      setShareFeedback('Resumo gerado — copie o link abaixo para compartilhar.');
    }
  }

  async function handleCopyVerifyLink(): Promise<void> {
    const url = resolveAccountabilityVerifyUrl(
      resolvedSha,
      stage,
      acknowledgments.length,
      verifyOrigin,
    );
    try {
      await globalThis.navigator?.clipboard?.writeText(url);
      setShareFeedback('Link público de verificação copiado.');
    } catch {
      setShareFeedback(url);
    }
  }

  const stageMeta = WORK_LIFECYCLE_STAGE_META[stage];

  return (
    <section
      class="panel-card"
      data-ecbyts-panel="accountability-timeline-hub"
      aria-label="Central Universal de Responsabilização, Ciência de Impactos e Simulador E Se"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.1rem',
      }}
    >
      {/* Header + Stage Switcher */}
      <div class="panel-header" style={{ marginBlockEnd: 0 }}>
        <div>
          <span class="control-label">
            HISTÓRICO VERIFICÁVEL · CIÊNCIA DUPLA (✓✓) · SIMULADOR &ldquo;E SE?&rdquo;
          </span>
          <h2 class="panel-title">
            Responsabilização &amp; Linha do Tempo — {snapshot.title}
          </h2>
          <p class="panel-subtitle">
            {stageMeta.descriptionPtBr} Funciona para qualquer trabalho, setor, país ou moeda.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <div
            role="group"
            aria-label="Etapa do trabalho"
            data-ecbyts-stage-switcher="true"
            style={{
              display: 'inline-flex',
              gap: '0.25rem',
              padding: '0.2rem',
              borderRadius: 'var(--radius-pill)',
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface-muted)',
            }}
          >
            {WORK_LIFECYCLE_STAGES.map((stageId) => {
              const meta = WORK_LIFECYCLE_STAGE_META[stageId];
              const active = stage === stageId;
              return (
                <button
                  key={stageId}
                  type="button"
                  class={active ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                  data-ecbyts-stage={stageId}
                  aria-pressed={active}
                  onClick={() => handleSelectStage(stageId)}
                  style={{ borderRadius: 'var(--radius-pill)' }}
                >
                  {meta.labelPtBr}
                </button>
              );
            })}
          </div>

          {onClose && (
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="close-accountability-hub"
              onClick={onClose}
            >
              Fechar
            </button>
          )}
        </div>
      </div>

      {/* Embedded Interactive 4D Timeline Bar */}
      <StudioTimeline4dBar
        snapshot={snapshot}
        futureMode={futureMode}
        planRiskReductionPct={expectedRiskReductionPct}
        acknowledgmentCount={acknowledgments.length}
        onToggleFutureMode={setFutureMode}
        {...(onSelectTimelineFrame !== undefined
          ? { onSelectFrame: onSelectTimelineFrame }
          : {})}
      />

      {/* Section 1: 3-Card What-If Comparator ("E Se?") */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          padding: '0.9rem',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--border-subtle)',
          background: 'var(--bg-surface-elevated)',
        }}
        data-ecbyts-section="what-if-comparator"
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
          }}
        >
          <div>
            <h3 class="panel-title" style={{ fontSize: 'var(--text-base)' }}>
              Comparador &ldquo;E Se?&rdquo; — Compare 3 caminhos em segundos
            </h3>
            <p class="panel-subtitle">
              Ajuste o investimento previsto e a redução esperada para ver o efeito na hora.
            </p>
          </div>
          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="record-whatif-simulation"
            onClick={handleSaveWhatIfToFeed}
          >
            + Registrar simulação no histórico
          </button>
        </div>

        {/* 2 Friendly Sliders */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <label class="control-field">
            <span class="control-label">
              Investimento previsto: {formatMoneyCompact(plannedInvestmentBrl)}
            </span>
            <input
              type="range"
              min={10_000}
              max={1_200_000}
              step={5_000}
              value={plannedInvestmentBrl}
              data-ecbyts-input="whatif-investment"
              onInput={(ev) => setPlannedInvestmentBrl(Number(ev.currentTarget.value))}
              style={{ accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
            />
          </label>

          <label class="control-field">
            <span class="control-label">
              Redução esperada de risco: {expectedRiskReductionPct}%
            </span>
            <input
              type="range"
              min={10}
              max={95}
              step={5}
              value={expectedRiskReductionPct}
              data-ecbyts-input="whatif-reduction"
              onInput={(ev) => setExpectedRiskReductionPct(Number(ev.currentTarget.value))}
              style={{ accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
            />
          </label>
        </div>

        {/* 3 Plain-Language Decision Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(225px, 1fr))',
            gap: '0.75rem',
          }}
        >
          {whatIf.cards.map((card) => (
            <article
              key={card.id}
              class="kpi-card"
              data-tone={card.tone}
              data-whatif-card={card.id}
              style={{
                borderWidth: card.recommended ? '2px' : '1px',
                borderColor: card.recommended
                  ? 'var(--status-compliant-border)'
                  : 'var(--border-subtle)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.4rem',
                  flexWrap: 'wrap',
                }}
              >
                <strong style={{ fontSize: 'var(--text-base)' }}>{card.titlePtBr}</strong>
                {card.recommended && (
                  <span class="status-badge" data-status="compliant">
                    Melhor equilíbrio
                  </span>
                )}
              </div>

              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                {card.subtitlePtBr}
              </span>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '0.35rem 0.5rem',
                  fontSize: 'var(--text-xs)',
                }}
              >
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block' }}>
                    Investimento
                  </span>
                  <strong style={{ fontFamily: 'var(--font-mono)' }}>
                    {formatMoneyCompact(card.investmentBrl, whatIf.currencyCode)}
                  </strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block' }}>
                    Redução de risco
                  </span>
                  <strong style={{ fontFamily: 'var(--font-mono)' }}>
                    {card.expectedRiskReductionPct}%
                  </strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block' }}>
                    Saldo estimado
                  </span>
                  <strong style={{ fontFamily: 'var(--font-mono)' }}>
                    {formatMoneyCompact(card.netBalanceBrl, whatIf.currencyCode)}
                  </strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block' }}>
                    Áreas sem medição
                  </span>
                  <strong style={{ fontFamily: 'var(--font-mono)' }}>
                    {card.remainingBlindspots}/{card.totalGridCells}
                  </strong>
                </div>
              </div>

              <p
                style={{
                  margin: 0,
                  fontSize: 'var(--text-xs)',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.4,
                }}
              >
                {card.summaryPtBr}
              </p>
            </article>
          ))}
        </div>

        <div class="alert-banner alert-banner-ok" role="status">
          <span>{whatIf.recommendationExplanationPtBr}</span>
        </div>
      </div>

      {/* Section 2: Double-Check ✓✓ Impact Acknowledgment Mini-Form */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.7rem',
          padding: '0.9rem',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--border-subtle)',
          background: 'var(--bg-surface-elevated)',
        }}
        data-ecbyts-section="impact-acknowledgment"
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
          }}
        >
          <div>
            <h3 class="panel-title" style={{ fontSize: 'var(--text-base)' }}>
              ✓✓ Registrar Ciência dos Impactos (Recibo Verificável)
            </h3>
            <p class="panel-subtitle">
              Quem decide, valida ou recebe o trabalho confirma ciência dos impactos e áreas sem medição desta versão ({resolvedSha.slice(0, 12)}…).
            </p>
          </div>
          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="toggle-ack-form"
            aria-expanded={ackFormOpen}
            onClick={() => setAckFormOpen((open) => !open)}
          >
            {ackFormOpen ? 'Recolher formulário' : '✓✓ Abrir registro de ciência'}
          </button>
        </div>

        {ackFormOpen && (
          <form
            onSubmit={handleSubmitAcknowledgment}
            style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}
            data-ecbyts-form="impact-ack"
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: '0.65rem',
              }}
            >
              <label class="control-field">
                <span class="control-label">Seu nome completo</span>
                <input
                  type="text"
                  class="text-input"
                  placeholder="Ex.: Mariana Silva"
                  value={recipientName}
                  data-ecbyts-input="ack-recipient-name"
                  onInput={(ev) => setRecipientName(ev.currentTarget.value)}
                />
              </label>

              <label class="control-field">
                <span class="control-label">Seu papel neste trabalho</span>
                <input
                  type="text"
                  class="text-input"
                  placeholder="Ex.: Gestor, Cliente, Validador, Comunidade"
                  value={recipientRoleLabel}
                  data-ecbyts-input="ack-recipient-role"
                  onInput={(ev) => setRecipientRoleLabel(ev.currentTarget.value)}
                />
              </label>

              <label class="control-field">
                <span class="control-label">Categoria de responsabilidade</span>
                <select
                  class="select-input"
                  value={roleKind}
                  data-ecbyts-input="ack-role-kind"
                  onChange={(ev) =>
                    setRoleKind(ev.currentTarget.value as UniversalRoleKind)
                  }
                >
                  {UNIVERSAL_ROLE_KINDS.map((rk) => (
                    <option key={rk} value={rk}>
                      {UNIVERSAL_ROLE_META[rk].labelPtBr}
                    </option>
                  ))}
                </select>
              </label>

              <label class="control-field">
                <span class="control-label">Momento da ciência</span>
                <select
                  class="select-input"
                  value={moment}
                  data-ecbyts-input="ack-moment"
                  onChange={(ev) =>
                    setMoment(ev.currentTarget.value as AcknowledgmentMoment)
                  }
                >
                  <option value="ex_ante_before_work">
                    Ciência Prévia (Antes de Realizar)
                  </option>
                  <option value="ex_post_after_work">
                    Ciência de Entrega (Realizado)
                  </option>
                </select>
              </label>

              <label class="control-field">
                <span class="control-label">Manifestação</span>
                <select
                  class="select-input"
                  value={acknowledgmentKind}
                  data-ecbyts-input="ack-kind"
                  onChange={(ev) =>
                    setAcknowledgmentKind(ev.currentTarget.value as AcknowledgmentKind)
                  }
                >
                  <option value="acknowledged">Ciente dos impactos (✓✓)</option>
                  <option value="approved">Aprovado para seguir / entrega (✓✓)</option>
                  <option value="revision_requested">Solicitar revisão (✓)</option>
                </select>
              </label>
            </div>

            <label class="control-field">
              <span class="control-label">Observação ou ressalva (opcional)</span>
              <textarea
                class="textarea-input"
                rows={2}
                placeholder="Ex.: Aprovado iniciar a etapa 1 desde que a área sem medição leste seja monitorada."
                value={ackNote}
                data-ecbyts-input="ack-note"
                onInput={(ev) => setAckNote(ev.currentTarget.value)}
              />
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.5rem',
                fontSize: 'var(--text-sm)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={acceptedKnownUncertainties}
                data-ecbyts-input="ack-accept-uncertainties"
                onChange={(ev) =>
                  setAcceptedKnownUncertainties(ev.currentTarget.checked)
                }
                style={{ marginTop: '0.2rem' }}
              />
              <span>
                Estou ciente dos impactos, riscos e áreas sem medição desta versão
              </span>
            </label>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button
                type="submit"
                class="btn btn-primary"
                data-ecbyts-action="submit-impact-ack"
              >
                ✓✓ Registrar Ciência dos Impactos
              </button>
              <span
                style={{
                  fontSize: 'var(--text-xs)',
                  color: 'var(--text-muted)',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                Versão: {resolvedSha.slice(0, 16)}…
              </span>
            </div>

            {ackError.length > 0 && (
              <div class="alert-banner alert-banner-danger" role="alert">
                <span>{ackError}</span>
              </div>
            )}
            {ackSuccess.length > 0 && (
              <div class="alert-banner alert-banner-ok" role="status">
                <span>{ackSuccess}</span>
              </div>
            )}
          </form>
        )}
      </div>

      {/* Section 3: Two-column Feed ("WhatsApp") + Shareable Social Card ("Instagram") */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '0.9rem',
          alignItems: 'start',
        }}
      >
        {/* WhatsApp-Style Chronological Unified Project Feed */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            padding: '0.9rem',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface-elevated)',
          }}
          data-ecbyts-section="whatsapp-project-feed"
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.45rem',
            }}
          >
            <h3 class="panel-title" style={{ fontSize: 'var(--text-base)' }}>
              Linha de Conversa &amp; Evidências ({visibleFeed.length})
            </h3>
            <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
              {(
                [
                  ['all', 'Tudo'],
                  ['acknowledgments', 'Ciências ✓✓'],
                  ['measurements', 'Medições'],
                  ['simulations', 'Simulações'],
                ] as const
              ).map(([filterId, label]) => (
                <button
                  key={filterId}
                  type="button"
                  class={feedFilter === filterId ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                  onClick={() => setFeedFilter(filterId)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.55rem',
              maxHeight: '420px',
              overflowY: 'auto',
              paddingInlineEnd: '0.2rem',
            }}
          >
            {visibleFeed.length === 0 ? (
              <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>
                Nenhum registro encontrado neste filtro ainda.
              </p>
            ) : (
              visibleFeed.map((entry) => {
                const isDouble = entry.checkMarks === 2;
                const isAck = entry.kind === 'acknowledgment';
                return (
                  <article
                    key={entry.id}
                    data-feed-kind={entry.kind}
                    data-feed-checkmarks={entry.checkMarks}
                    style={{
                      padding: '0.6rem 0.75rem',
                      borderRadius: 'var(--radius-md)',
                      border: `1px solid ${
                        isAck
                          ? 'var(--status-compliant-border)'
                          : 'var(--border-subtle)'
                      }`,
                      background: isAck
                        ? 'var(--status-compliant-bg)'
                        : 'var(--bg-surface)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.28rem',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.4rem',
                        flexWrap: 'wrap',
                        fontSize: 'var(--text-xs)',
                      }}
                    >
                      <strong style={{ color: 'var(--text-primary)' }}>
                        {entry.actorLabel}
                      </strong>
                      <span
                        style={{
                          padding: '0.1rem 0.45rem',
                          borderRadius: 'var(--radius-pill)',
                          background: 'var(--bg-surface-muted)',
                          color: 'var(--text-secondary)',
                          fontWeight: 600,
                        }}
                      >
                        {entry.badgeText}
                      </span>
                    </div>

                    <div
                      style={{
                        fontSize: 'var(--text-sm)',
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {entry.headlinePtBr}
                    </div>

                    <p
                      style={{
                        margin: 0,
                        fontSize: 'var(--text-xs)',
                        color: 'var(--text-secondary)',
                        lineHeight: 1.4,
                      }}
                    >
                      {entry.detailPtBr}
                    </p>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.72rem',
                        color: 'var(--text-muted)',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      <span>
                        {formatDateTimePtBr(entry.timestampIso)} · #{entry.digestShort}
                      </span>
                      <span
                        aria-label={
                          isDouble
                            ? 'Confirmação dupla registrada'
                            : 'Registro salvo aguardando confirmação'
                        }
                        style={{
                          fontWeight: 700,
                          color: isDouble
                            ? 'var(--status-compliant-text)'
                            : 'var(--text-muted)',
                        }}
                      >
                        {isDouble ? '✓✓' : '✓'}
                      </span>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>

        {/* Shareable Accountability Social Card Preview + 1-Click Actions */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.7rem',
            padding: '0.9rem',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface-elevated)',
          }}
          data-ecbyts-section="shareable-accountability-card"
        >
          <div>
            <h3 class="panel-title" style={{ fontSize: 'var(--text-base)' }}>
              Cartão Compartilhável com QR Code Real (ISO/IEC 18004)
            </h3>
            <p class="panel-subtitle">
              Pronto para enviar no WhatsApp, relatório executivo ou rede social com verificação pública.
            </p>
          </div>

          <img
            src={cardSvgDataUri}
            alt={`Prévia do Cartão de Responsabilização Ecbyts — ${snapshot.title} (${stageMeta.cardBadgePtBr})`}
            width={760}
            height={400}
            data-ecbyts-preview="accountability-card-svg"
            style={{
              width: '100%',
              height: 'auto',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              display: 'block',
            }}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            <button
              type="button"
              class="btn btn-primary btn-sm"
              data-ecbyts-action="download-accountability-svg"
              onClick={handleDownloadCardSvg}
            >
              Baixar Cartão SVG
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="copy-whatsapp-summary"
              onClick={() => void handleCopyWhatsappSummary()}
            >
              Copiar Resumo WhatsApp
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="copy-verify-link"
              onClick={() => void handleCopyVerifyLink()}
            >
              Copiar Link de Verificação
            </button>
          </div>

          {shareFeedback.length > 0 && (
            <div class="alert-banner alert-banner-ok" role="status">
              <span>{shareFeedback}</span>
            </div>
          )}

          <p
            style={{
              margin: 0,
              fontSize: 'var(--text-xs)',
              color: 'var(--text-muted)',
              lineHeight: 1.4,
            }}
          >
            {MANDATORY_HUMAN_RESPONSIBILITY_NOTE_PT_BR}
          </p>
        </div>
      </div>
    </section>
  );
}
