// AGPL-3.0-only - Lazy-loaded ISO 14021 First-Party Self-Declaration Seal & .ecbt v2 Custody Tab Panel.

import { Suspense, lazy } from 'preact/compat';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { FunctionComponent } from 'preact';
import type {
  MultiDigestEnvelopeV2,
  PhysicalInvariantCheck,
  SelfDeclarationSeal,
  SupportedLocale,
  TwinProjectSnapshot,
  TwinScoreReport,
} from '../contracts/types.ts';
import {
  canonicalSnapshotDigest, canonicalSnapshotDigestSync, readProjectSealRevision, saveProjectSeal, SEAL_EIS_SCHEMA,
  type ProjectSealHistory,
  computeSealStateDigestSync,
  issueSelfDeclarationSeal,
  type SealRegistrationStatus,
} from '../domain/sealAttestation.ts';
import { evaluateSealEpistemicEligibility } from '../domain/cadVertexAndSealZoomEngine.ts';
import { t } from '../i18n/bootCore.ts';
import { EcbytsQrSealBadge } from './EcbytsQrSealBadge.tsx';
import {
  enrollMfaTotpOnServer,
  fetchProfessionalProfileFromServer,
  persistSealToCloud,
  revokeSealOnCloud,
  verifyStepUp2faOnServer,
} from './localPersistenceClient.ts';
import type { VerifyStampPanelProps } from './VerifyStampPanel.tsx';

const LazyExpandableIso14021SealCard = lazy(() =>
  import('./ExpandableIso14021SealCard.tsx').then((mod) => ({
    default: mod.ExpandableIso14021SealCard,
  })),
);

export interface SealAttestationTabPanelProps {
  readonly locale: SupportedLocale;
  readonly snapshot: TwinProjectSnapshot;
  readonly sealHistory: ProjectSealHistory;
  readonly scores: TwinScoreReport;
  readonly invariantsReport: {
    readonly checks: readonly PhysicalInvariantCheck[];
    readonly logicalShadowCells: number;
  };
  readonly envelopeV2: MultiDigestEnvelopeV2 | null;
  readonly authToken: string | null;
  readonly authUserEmail?: string | null;
  readonly onUpdateAuthToken: (token: string) => void;
  readonly onBackToStudio: () => void;
}

export function SealAttestationTabPanel({
  locale,
  snapshot,
  sealHistory,
  scores,
  invariantsReport,
  envelopeV2,
  authToken,
  authUserEmail,
  onUpdateAuthToken,
  onBackToStudio,
}: SealAttestationTabPanelProps) {
  const isAuthenticated = Boolean(authToken || authUserEmail);
  const [declarantName, setDeclarantName] = useState('');
  const [registryCode, setRegistryCode] = useState('');
  const [artDocumentRef, setArtDocumentRef] = useState('');
  const [humanJudgmentConfirmed, setHumanJudgmentConfirmed] = useState(false);
  const [issueError, setIssueError] = useState('');
  const [, refreshSeal] = useState(0);
  const rawSnapSha = useMemo(() => canonicalSnapshotDigestSync(snapshot), [snapshot]);
  const revision = readProjectSealRevision(sealHistory, snapshot.projectId, rawSnapSha);
  const issuedSeal = revision.matching?.seal ?? null;
  const sealCloudRegistered = revision.matching?.registered ?? false;
  const issuedDeclarationJson = revision.matching?.declarationJson ?? '';
  const [verifyStatus, setVerifyStatus] = useState<string>('');
  const [cloudArchiveNotice, setCloudArchiveNotice] = useState<{
    readonly tone: 'ok' | 'warn';
    readonly message: string;
  } | null>(null);

  // Inline 2FA Enroll + Step-Up state (triggered automatically on ENROLL_2FA_FIRST / STEP_UP_2FA_REQUIRED)
  const [mfaPromptMode, setMfaPromptMode] = useState<'none' | 'enroll' | 'step_up'>('none');
  const [mfaPendingAction, setMfaPendingAction] = useState<'issue_seal' | 'revoke_seal' | null>(
    null,
  );
  const [mfaPassword, setMfaPassword] = useState('');
  const [mfaSecretBase32, setMfaSecretBase32] = useState<string | null>(null);
  const [mfaOtpAuthUri, setMfaOtpAuthUri] = useState<string | null>(null);
  const [mfaTotpCode, setMfaTotpCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaFeedback, setMfaFeedback] = useState('');

  // Revocation UI state
  const [revokeReason, setRevokeReason] = useState('');
  const [revokeBusy, setRevokeBusy] = useState(false);
  const [revokedAtIso, setRevokedAtIso] = useState<string | null>(null);

  const [LazyVerifyPanel, setLazyVerifyPanel] =
    useState<FunctionComponent<VerifyStampPanelProps> | null>(null);

  const violatedInvariants = invariantsReport.checks.filter((c) => c.verdict === 'violated');
  const hasL1Violation = violatedInvariants.length > 0;
  const epistemicEligibility = useMemo(
    () => evaluateSealEpistemicEligibility(snapshot),
    [snapshot],
  );
  const epistemicBlocked = !epistemicEligibility.canIssueRealSeal;
  const epistemicBlockReasons = epistemicEligibility.blockReasons;
  const trimmedName = declarantName.trim();
  const trimmedRegistry = registryCode.trim();
  const trimmedArt = artDocumentRef.trim();
  const missingRequiredFields =
    trimmedName.length === 0 ||
    trimmedRegistry.length === 0 ||
    trimmedArt.length === 0 ||
    !humanJudgmentConfirmed;
  const canIssueSeal = !hasL1Violation && !epistemicBlocked && !missingRequiredFields;

  useEffect(() => {
    setRevokedAtIso(null);
    setVerifyStatus('');
    setIssueError('');
    setCloudArchiveNotice(null);
  }, [snapshot, sealHistory]);

  useEffect(() => {
    if (!isAuthenticated) {
      setDeclarantName('');
      setRegistryCode('');
      setArtDocumentRef('');
      setRevokedAtIso(null);
      setMfaPromptMode('none');
      return undefined;
    }
    let cancelled = false;
    void fetchProfessionalProfileFromServer(authToken)
      .then((prof) => {
        if (cancelled || !prof) return;
        if (prof.displayName) setDeclarantName((prev) => prev || prof.displayName);
        if (prof.registryCode) setRegistryCode((prev) => prev || prof.registryCode);
        if (prof.defaultArtRef) setArtDocumentRef((prev) => prev || prof.defaultArtRef);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, authUserEmail, authToken]);

  useEffect(() => {
    let mounted = true;
    void import('./VerifyStampPanel.tsx').then((mod) => {
      if (mounted) setLazyVerifyPanel(() => mod.VerifyStampPanel);
    });
    return () => {
      mounted = false;
    };
  }, []);

  async function executeSealPublishFlow(): Promise<void> {
    setIssueError('');
    setCloudArchiveNotice(null);

    if (epistemicBlocked) {
      setIssueError(
        epistemicBlockReasons[0] ??
          'Emissão bloqueada (INV-ORIG-008): projeto classificado como SANDBOX_DEMO ou com dados synthetic_demo/unverified_legacy.',
      );
      return;
    }
    if (hasL1Violation) {
      setIssueError(
        `Emissão bloqueada: ${violatedInvariants.length} invariante(s) físico(s) L1 violado(s) (${violatedInvariants.map((v) => v.code).join(', ')}). Corrija os dados antes de emitir o selo.`,
      );
      return;
    }
    if (trimmedName.length === 0 || trimmedRegistry.length === 0 || trimmedArt.length === 0) {
      setIssueError(
        'Preencha o nome completo do Responsável Técnico, o registro no conselho (CREA/CRQ/CFT/CAU) e o número da ART / TRT / RRT.',
      );
      return;
    }
    if (!humanJudgmentConfirmed) {
      setIssueError(
        'Confirme expressamente o julgamento humano e a revisão técnica pessoal antes de emitir a autodeclaração.',
      );
      return;
    }

    const partitionId = snapshot.elements[0]?.partitionId ?? 'part-default';
    let seal: SelfDeclarationSeal;
    let declarationSha256: string | undefined;
    let declarationJson = '';
    try {
      seal = await issueSelfDeclarationSeal({
        partitionId,
        projectTitle: snapshot.title,
        declarantName: trimmedName,
        technicalRegistryCode: `${trimmedRegistry} · ${trimmedArt}`,
        snapshot,
      });
      const { buildIso14021PartitionDeclaration } = await import(
        '../domain/iso14021DeclarationEngine.ts'
      );
      const isoBuild = await buildIso14021PartitionDeclaration({
        partitionId,
        projectId: snapshot.projectId,
        projectTitle: snapshot.title,
        claimText: `Autodeclaração ambiental de primeira parte para ${snapshot.title} com evidências analíticas, revisão técnica pessoal (${trimmedArt}) e verificação física L1.`,
        physicalSealingAllowed: !hasL1Violation && !epistemicBlocked,
        declarant: {
          name: trimmedName,
          council: trimmedRegistry.split(/\s+/)[0] ?? 'CREA',
          registrationCode: trimmedRegistry,
          documentRef: trimmedArt,
        },
        ringsInput: {
          eisScore5: scores.eisScore5,
          vetoTriggered: scores.eisAxes.vetoTriggered,
          totalGridCells: 25,
          logicalShadowCells: invariantsReport.logicalShadowCells,
          sdgEvidences: [
            { sdgNumber: 6, evidenceRef: `gac:${snapshot.projectId}`, verified: true },
            { sdgNumber: 12, evidenceRef: `lca:${snapshot.projectId}`, verified: true },
            { sdgNumber: 13, evidenceRef: `ghg:${snapshot.projectId}`, verified: true },
          ],
        },
        evidenceDigests: [seal.payloadSha256],
      });
      declarationSha256 =
        isoBuild.ok && isoBuild.declaration ? isoBuild.declaration.digests['sha-256'] : undefined;
      declarationJson =
        isoBuild.ok && isoBuild.declaration ? JSON.stringify(isoBuild.declaration, null, 2) : '';
    } catch (err: unknown) {
      setIssueError(
        err instanceof Error
          ? err.message
          : 'Emissão bloqueada: erro ao validar ou assinar a autodeclaração ISO 14021.',
      );
      return;
    }
    const enrichedSeal: SelfDeclarationSeal = {
      ...seal,
      technicalDocumentRef: trimmedArt,
      ...(declarationSha256 ? { declarationSha256 } : {}),
    };

    if (!isAuthenticated) {
      saveProjectSeal(sealHistory, snapshot.projectId, { seal: enrichedSeal, registered: false, declarationJson });
      refreshSeal((version) => version + 1);
      setCloudArchiveNotice({
        tone: 'warn',
        message:
          'Rascunho local de autodeclaração gerado sem validade pública externa. Entre na sua conta RT verificada para publicar oficialmente em /verify-stamp.',
      });
      const recomputedLocal = await canonicalSnapshotDigest(snapshot);
      setVerifyStatus(
        recomputedLocal === seal.payloadSha256
          ? `Rascunho local íntegro: SHA-256 recalculado confere (${recomputedLocal.slice(0, 16)}…)`
          : 'Divergência detectada no manifesto!',
      );
      return;
    }

    const sealSync = await persistSealToCloud(
      {
        ...enrichedSeal,
        rtReviewerRegistryCode: trimmedRegistry,
        technicalDocumentRef: trimmedArt,
        ...(declarationSha256 ? { declarationSha256 } : {}),
        snapshot,
        enforceCommercialEntitlement: true,
        humanJudgmentConfirmed: true,
      },
      authToken,
    );
    if (sealSync.token) {
      onUpdateAuthToken(sealSync.token);
    }

    if (sealSync.ok) {
      saveProjectSeal(sealHistory, snapshot.projectId, { seal: enrichedSeal, registered: true, declarationJson });
      refreshSeal((version) => version + 1);
      setRevokedAtIso(null);
      setMfaPromptMode('none');
      setMfaPendingAction(null);
      setCloudArchiveNotice({
        tone: 'ok',
        message: `Selo SHA-256 e QR Code publicados oficialmente em /verify-stamp?hash=${enrichedSeal.payloadSha256}.`,
      });
      const recomputed = await canonicalSnapshotDigest(snapshot);
      setVerifyStatus(
        recomputed === seal.payloadSha256
          ? `Íntegro: SHA-256 recalculado confere (${recomputed.slice(0, 16)}…)`
          : 'Divergência detectada no manifesto!',
      );
      return;
    }

    // FAIL-CLOSED (B1): Never mark model or badge as rt_approved / sealed when server returns 4xx/5xx!

    if (
      sealSync.status === 403 &&
      (sealSync.errorCode === 'ENROLL_2FA_FIRST' || sealSync.errorCode === 'STEP_UP_2FA_REQUIRED')
    ) {
      const nextMode = sealSync.errorCode === 'ENROLL_2FA_FIRST' ? 'enroll' : 'step_up';
      setMfaPromptMode(nextMode);
      setMfaPendingAction('issue_seal');
      setMfaFeedback(
        sealSync.serverMessage ??
          (nextMode === 'enroll'
            ? 'Para assinar selo oficial como RT, ative primeiro o 2FA (TOTP) abaixo e confirme os 6 dígitos.'
            : 'Confirme abaixo o código de 6 dígitos do seu aplicativo autenticador (Step-Up 2FA) para concluir a publicação do selo.'),
      );
      return;
    }

    setIssueError(
      sealSync.serverMessage ??
        (sealSync.status === 402
          ? 'Contrate o Registro Público do Selo ISO 14021 ou assine o Plano Pro antes de publicar em /verify-stamp.'
          : sealSync.status === 422
            ? 'Informe um registro profissional válido do Responsável Técnico (ex.: CREA-SP 5069871234) para publicar no servidor.'
            : 'Publicação bloqueada pelo servidor. Verifique sua credencial RT e permissões.'),
    );
  }

  async function handleIssueSeal(ev: Event): Promise<void> {
    ev.preventDefault();
    await executeSealPublishFlow();
  }

  async function handleEnrollMfaSubmit(ev: Event): Promise<void> {
    ev.preventDefault();
    setMfaBusy(true);
    try {
      const res = await enrollMfaTotpOnServer(mfaPassword, authToken);
      if (!res.ok) {
        if (res.status === 409) {
          setMfaPromptMode('step_up');
        }
        setMfaFeedback(res.messagePtBr);
        return;
      }
      setMfaSecretBase32(res.secretBase32 ?? null);
      setMfaOtpAuthUri(res.otpauthUri ?? null);
      setMfaFeedback(res.messagePtBr);
    } finally {
      setMfaBusy(false);
    }
  }

  async function handleVerifyStepUpSubmit(ev: Event): Promise<void> {
    ev.preventDefault();
    setMfaBusy(true);
    try {
      const res = await verifyStepUp2faOnServer(mfaTotpCode, authToken);
      if (!res.ok) {
        if (res.error === 'ENROLL_2FA_FIRST') {
          setMfaPromptMode('enroll');
        }
        setMfaFeedback(res.messagePtBr);
        return;
      }
      setMfaTotpCode('');
      setMfaFeedback(res.messagePtBr);
      const pending = mfaPendingAction;
      setMfaPromptMode('none');
      setMfaPendingAction(null);
      if (pending === 'issue_seal') {
        await executeSealPublishFlow();
      } else if (pending === 'revoke_seal' && issuedSeal) {
        await executeRevokeFlow(issuedSeal.sealId);
      }
    } finally {
      setMfaBusy(false);
    }
  }

  async function executeRevokeFlow(sealId: string): Promise<void> {
    if (revokeReason.trim().length < 5) {
      setIssueError('Informe o motivo técnico da revogação do selo (mínimo de 5 caracteres).');
      return;
    }
    setRevokeBusy(true);
    try {
      const rev = await revokeSealOnCloud(sealId, revokeReason, authToken);
      if (!rev.ok) {
        if (
          rev.status === 403 &&
          (rev.errorCode === 'ENROLL_2FA_FIRST' || rev.errorCode === 'STEP_UP_2FA_REQUIRED')
        ) {
          setMfaPromptMode(rev.errorCode === 'ENROLL_2FA_FIRST' ? 'enroll' : 'step_up');
          setMfaPendingAction('revoke_seal');
          setMfaFeedback(rev.messagePtBr);
          return;
        }
        setIssueError(rev.messagePtBr);
        return;
      }
      const revokedAt = rev.revokedAtIso ?? new Date().toISOString();
      if (revision.matching?.seal.sealId === sealId) {
        saveProjectSeal(sealHistory, snapshot.projectId, { ...revision.matching, revokedAtIso: revokedAt });
        refreshSeal((version) => version + 1);
      }
      setRevokedAtIso(revokedAt);
      setCloudArchiveNotice({
        tone: 'warn',
        message: rev.messagePtBr,
      });
    } finally {
      setRevokeBusy(false);
    }
  }

  return (
    <main class="view-container">
      <Suspense fallback={null}>
        <LazyExpandableIso14021SealCard
          snapshot={snapshot}
          verificationHash={rawSnapSha}
          rtDeclarantName={declarantName}
          freeSealsUsed={sealHistory.size}
        />
      </Suspense>
      <div class="split-grid-2">
        <section class="panel-card">
          <div class="panel-header">
            <h2 class="panel-title">{t(locale, 'seal.title')}</h2>
          </div>
          <p class="panel-subtitle">{t(locale, 'seal.disclaimer')}</p>
          <div
            class="alert-banner alert-banner-warn"
            data-ecbyts-rule="mandatory-human-judgment"
            style={{ marginTop: '0.5rem' }}
          >
            <strong>Julgamento Humano Obrigatório:</strong> empreendimentos com impactos ambientais ou sobre seres humanos só podem seguir após análise e aprovação de profissional humano habilitado (RT · ART/TRT/RRT). A IA apoia cálculos, mas nunca decide nem aprova sozinha.
          </div>
          {hasL1Violation && (
            <div
              class="alert-banner alert-banner-danger"
              role="alert"
              data-ecbyts-seal-blocked="l1-violation"
              style={{ marginTop: '0.5rem' }}
            >
              <strong>Emissão bloqueada por invariante físico L1:</strong> corrija as violações listadas ao lado ({violatedInvariants.map((v) => v.code).join(', ')}) antes de emitir o selo.
            </div>
          )}
          {issueError.length > 0 && (
            <div
              class="alert-banner alert-banner-danger"
              role="alert"
              data-ecbyts-seal-error="true"
              style={{ marginTop: '0.5rem', position: 'sticky', top: '0.5rem', zIndex: 35 }}
            >
              {issueError}
            </div>
          )}

          {mfaPromptMode !== 'none' && (
            <div
              class="messenger-point-picker"
              data-ecbyts-panel="inline-2fa-stepup"
              style={{ marginTop: '0.6rem' }}
            >
              <strong>
                {mfaPromptMode === 'enroll'
                  ? 'Ativação Rápida em 2 Etapas (App Autenticador) p/ Assinatura do RT'
                  : 'Confirmação de Segurança em 2 Etapas (válida por 10 min)'}
              </strong>
              {mfaFeedback && <p class="kpi-meta">{mfaFeedback}</p>}

              {mfaPromptMode === 'enroll' && !mfaSecretBase32 && (
                <form class="form-grid" onSubmit={(ev) => void handleEnrollMfaSubmit(ev)}>
                  <label class="control-field form-grid-full">
                    <span class="control-label">Senha atual da sua conta Ecbyts</span>
                    <input
                      type="password"
                      class="text-input"
                      data-ecbyts-input="mfa-enroll-password"
                      placeholder="Confirme sua senha atual"
                      value={mfaPassword}
                      onInput={(e) => setMfaPassword(e.currentTarget.value)}
                    />
                  </label>
                  <button
                    type="submit"
                    class="btn btn-primary btn-sm form-grid-full"
                    disabled={mfaBusy}
                    data-ecbyts-action="submit-mfa-enroll"
                  >
                    {mfaBusy ? 'Gerando chave 2FA...' : 'Gerar Chave do Aplicativo Autenticador'}
                  </button>
                </form>
              )}

              {mfaSecretBase32 && (
                <div class="hash-box" data-ecbyts-mfa-secret="true">
                  <div>
                    <strong>Chave do aplicativo autenticador:</strong> <code>{mfaSecretBase32}</code>
                  </div>
                  {mfaOtpAuthUri && (
                    <div class="kpi-meta" style={{ wordBreak: 'break-all' }}>
                      URI: {mfaOtpAuthUri}
                    </div>
                  )}
                </div>
              )}

              {(mfaPromptMode === 'step_up' || mfaSecretBase32 !== null) && (
                <form class="form-grid" onSubmit={(ev) => void handleVerifyStepUpSubmit(ev)}>
                  <label class="control-field form-grid-full">
                    <span class="control-label">Código de 6 dígitos do aplicativo autenticador</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      class="text-input"
                      data-ecbyts-input="stepup-totp-code"
                      placeholder="000000"
                      value={mfaTotpCode}
                      onInput={(e) =>
                        setMfaTotpCode(e.currentTarget.value.replace(/\D/g, '').slice(0, 6))
                      }
                    />
                  </label>
                  <button
                    type="submit"
                    class="btn btn-primary btn-sm form-grid-full"
                    disabled={mfaBusy}
                    data-ecbyts-action="submit-stepup-totp"
                  >
                    {mfaBusy ? 'Validando 2FA...' : 'Confirmar Código 2FA e Concluir'}
                  </button>
                </form>
              )}
            </div>
          )}

          <hr class="divider" />
          <div class="alert-banner alert-banner-warn" style={{ marginBottom: '0.5rem' }}>
            <span>
              <strong>Autodeclaração de 1ª parte (ISO 14021):</strong> a publicação oficial com Selo
              Aprovado exige conta autenticada, credencial profissional RT verificada e confirmação 2FA;
              rascunhos locais não possuem validade externa.
            </span>
          </div>
          <form class="form-grid" noValidate data-ecbyts-form="iso14021-declaration" onSubmit={(e) => void handleIssueSeal(e)}>
            <label class="control-field">
              <span class="control-label">Nome do Responsável Técnico (Declarante)</span>
              <input
                class="text-input"
                required
                placeholder="Ex.: Eng. Ana Souza"
                value={declarantName}
                onInput={(e) => setDeclarantName(e.currentTarget.value)}
              />
            </label>
            <label class="control-field">
              <span class="control-label">Registro Profissional (CREA / CRQ / CFT / CAU / PE / CEng / RPGeo)</span>
              <input
                class="text-input"
                required
                placeholder="Ex.: CREA-SP 5069871234 ou PE-CA-88210"
                value={registryCode}
                onInput={(e) => setRegistryCode(e.currentTarget.value)}
              />
            </label>
            <label class="control-field form-grid-full">
              <span class="control-label">ART / TRT / RRT ou Documento de Responsabilidade Técnica</span>
              <input
                class="text-input"
                required
                data-ecbyts-input="seal-art-ref"
                placeholder="Ex.: ART-2026-0001234 ou PE-STAMP-2026-01"
                value={artDocumentRef}
                onInput={(e) => setArtDocumentRef(e.currentTarget.value)}
              />
            </label>
            <label
              class="form-grid-full"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.5rem',
                fontSize: '0.84rem',
                color: 'var(--text-primary)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                data-ecbyts-input="seal-human-judgment-confirm"
                checked={humanJudgmentConfirmed}
                onChange={(e) => setHumanJudgmentConfirmed(e.currentTarget.checked)}
                style={{ marginTop: '0.18rem', flexShrink: 0 }}
              />
              <span>
                <strong>Confirmo julgamento humano e revisão técnica pessoal</strong> de todos os
                parâmetros, premissas e limites ambientais desta partição.
              </span>
            </label>
            <button
              type="submit"
              class="btn btn-primary form-grid-full"
              data-ecbyts-action="issue-iso14021-seal"
              disabled={!canIssueSeal}
            >
              {epistemicBlocked
                ? 'Emissão bloqueada (INV-ORIG-008: SANDBOX_DEMO / dados não verificados)'
                : hasL1Violation
                  ? 'Emissão bloqueada (violação L1)'
                  : t(locale, 'seal.issueBtn')}
            </button>
          </form>
        </section>

        <section class="panel-card" data-ecbyts-panel="ecbt-container-v2">
          <div class="panel-header">
            <h2 class="panel-title">{t(locale, 'seal.verifyTitle')}</h2>
          </div>
          {(() => {
            const badgeRegistrationStatus: SealRegistrationStatus = issuedSeal
              ? sealCloudRegistered
                ? 'cloud_registered'
                : 'local_signed'
              : 'local_demo';
            const badgeHierarchyLevel = revision.revisionRequired || (hasL1Violation && issuedSeal)
              ? 'revision_requested'
              : issuedSeal && sealCloudRegistered
                ? 'rt_approved'
                : 'draft';
            const badgePayloadSha =
              issuedSeal && sealCloudRegistered
                ? issuedSeal.payloadSha256
                : rawSnapSha !== '0'.repeat(64)
                  ? computeSealStateDigestSync({
                      snapshotSha256: rawSnapSha,
                      projectId: snapshot.projectId,
                      hierarchyLevel: badgeHierarchyLevel,
                      eisScore5: scores.eisScore5,
                      eisSchemaVersion: SEAL_EIS_SCHEMA.core6,
                      declarantRegistry: issuedSeal ? issuedSeal.technicalRegistryCode : '',
                      registrationStatus: badgeRegistrationStatus,
                    })
                  : '0'.repeat(64);
            return (
              <EcbytsQrSealBadge
                projectTitle={snapshot.title}
                payloadSha256={badgePayloadSha}
                rawSnapshotSha256={rawSnapSha}
                snapshot={snapshot}
                hierarchyLevel={badgeHierarchyLevel}
                registrationStatus={badgeRegistrationStatus}
                eisSchemaVersion={SEAL_EIS_SCHEMA.core6}
                eisScore5={scores.eisScore5}
                ecbtScore100={Math.max(0, Math.min(100, scores.ecbtIndex / 10))}
                coveragePercent={Math.max(0, Math.min(100, ((25 - invariantsReport.logicalShadowCells) / 25) * 100))}
                l1ViolationCount={violatedInvariants.length}
                sealId={issuedSeal && sealCloudRegistered ? issuedSeal.sealId : null}
                declarantName={issuedSeal?.declarantName ?? null}
                technicalRegistry={issuedSeal ? issuedSeal.technicalRegistryCode : null}
                issuedAtIso={issuedSeal?.issuedAtIso ?? null}
              />
            );
          })()}
          {revision.revisionRequired && (
            <p role="status">Os dados do projeto mudaram após a emissão. A declaração da versão anterior permanece no histórico.</p>
          )}
          {cloudArchiveNotice !== null && (
            <div
              role="status"
              aria-live="polite"
              style={{ marginTop: '0.65rem' }}
              data-ecbyts-seal-cloud-status={cloudArchiveNotice.tone}
              class={
                cloudArchiveNotice.tone === 'ok'
                  ? 'alert-banner alert-banner-ok'
                  : 'alert-banner alert-banner-warn'
              }
            >
              {cloudArchiveNotice.message}
            </div>
          )}
          {revokedAtIso && (
            <div class="alert-banner alert-banner-warn" data-ecbyts-seal-revoked="true" style={{ marginTop: '0.5rem' }}>
              Selo revogado oficialmente em {revokedAtIso}.
            </div>
          )}
          {issuedSeal ? (
            <div class="view-container" style={{ marginTop: '0.65rem' }}>
              <div class="alert-banner alert-banner-ok">{verifyStatus}</div>
              <dl class="kv-list">
                <div class="kv-item"><dt class="kv-term">ID da Declaração</dt><dd class="kv-detail">{issuedSeal.sealId}</dd></div>
                <div class="kv-item"><dt class="kv-term">Padrão</dt><dd class="kv-detail">{issuedSeal.claimStandard}</dd></div>
              </dl>
              <div class="hash-box">Hash do arquivo .ecbt: {issuedSeal.payloadSha256}</div>
              {sealCloudRegistered && (
                <div class="messenger-point-picker" data-ecbyts-panel="revoke-seal-box">
                  <strong>Revogar Selo Oficial (/verify-stamp)</strong>
                  <div class="messenger-inline-actions">
                    <input
                      type="text"
                      class="text-input messenger-flex-fill"
                      data-ecbyts-input="revoke-seal-reason"
                      placeholder="Motivo técnico da revogação (ex.: Nova campanha analítica v2)..."
                      value={revokeReason}
                      onInput={(e) => setRevokeReason(e.currentTarget.value)}
                    />
                    <button
                      type="button"
                      class="btn btn-sm"
                      disabled={revokeBusy}
                      data-ecbyts-action="revoke-official-seal"
                      onClick={() => void executeRevokeFlow(issuedSeal.sealId)}
                    >
                      {revokeBusy ? 'Revogando...' : 'Revogar Selo'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p class="panel-subtitle" style={{ marginTop: '0.5rem' }}>
              Prévia local de autodeclaração. Preencha os dados do RT ao lado para assinar o envelope <code>.ecbt v2</code> localmente ou registrá-lo no servidor para verificação pública.
            </p>
          )}
          <hr class="divider" />
          <div class="panel-header">
            <h3 class="panel-title">Envelope .ecbt v2 (Multihash + Invariantes Físicos L1)</h3>
          </div>
          {envelopeV2 && (
            <div class="view-container">
              <div class="hash-box">SHA-256 (RFC 8785 JCS): {envelopeV2.digests['sha-256']}</div>
              <div class="hash-box">SHA3-256 (FIPS 202): {envelopeV2.digests['sha3-256']}</div>
              <div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Invariante</th>
                      <th>Regra Física</th>
                      <th>Veredito</th>
                      <th>Resumo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {envelopeV2.invariantsL1.map((inv) => (
                      <tr key={inv.code}>
                        <td class="mono-cell">{inv.code}</td>
                        <td>{inv.title}</td>
                        <td>
                          <span
                            class="status-badge"
                            data-status={
                              inv.verdict === 'violated'
                                ? 'exceeded_vi'
                                : inv.verdict === 'logical_shadow_masked'
                                  ? 'alert_vp'
                                  : 'compliant'
                            }
                          >
                            {inv.verdict === 'passed'
                              ? 'Aprovado'
                              : inv.verdict === 'violated'
                                ? 'Violado'
                                : inv.verdict === 'logical_shadow_masked'
                                  ? 'Sem amostra'
                                  : inv.verdict}
                          </span>
                        </td>
                        <td>{inv.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
      {LazyVerifyPanel ? (
        <LazyVerifyPanel
          latestDeclarationJson={issuedDeclarationJson || undefined}
          onBackToStudio={onBackToStudio}
        />
      ) : (
        <section class="panel-card">
          <p class="panel-subtitle">Carregando verificador público de declarações e chaves legadas sob demanda…</p>
        </section>
      )}
    </main>
  );
}
