// AGPL-3.0-only - Clean-room Private Technical Merit (IAT v2 & DP-40 Milestones) Panel for ecbyts-zero.
// Zero boot-bundle cost (imported only by lazy panels), zero window globals, zero any, zero em/en-dashes, zero emojis.

import { useMemo, useState } from 'preact/hooks';
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import {
  IAT_ANTI_FARMING_MATURITY_DAYS,
  IAT_AUTHORITY_THRESHOLD,
  IAT_CONSTRUCTOR_THRESHOLD,
  IAT_EVENT_CATALOG,
  IAT_HALF_LIFE_DAYS,
  PRIVATE_COHORT_MIN_SIZE,
  TECHNICAL_AUTHORITY_TIER_LABELS_PT_BR,
  evaluatePrivateMasteryReport,
  evaluateTechnicalAuthorityIndex,
  type PrivateMasteryMilestoneId,
  type TechnicalAuthorityEventInput,
} from '../domain/technicalMeritAndMarketplaceHonestyEngine.ts';
import { hasSyntheticDemoContamination } from '../domain/universalCartridgeRuntime.ts';
import { CollapsibleSection } from './CollapsibleRegions.tsx';

export interface TechnicalMeritPrivatePanelProps {
  readonly professionalRegistryCode?: string | null;
  readonly credentialVerifiedByServer?: boolean;
  readonly isAuthenticated: boolean;
  readonly snapshot: TwinProjectSnapshot;
  readonly logicalShadowCells: number;
  readonly completedMilestoneIds?: readonly PrivateMasteryMilestoneId[];
  readonly authorityEvents?: readonly TechnicalAuthorityEventInput[];
  readonly cohortSize?: number;
  readonly userRankFromTop?: number;
  readonly asOfIso?: string;
  readonly idPrefix?: string;
}

function formatWeightPtBr(weight: number): string {
  return weight >= 0 ? `+${weight}` : String(weight);
}

export function TechnicalMeritPrivatePanel({
  professionalRegistryCode,
  credentialVerifiedByServer,
  isAuthenticated,
  snapshot,
  logicalShadowCells,
  completedMilestoneIds,
  authorityEvents,
  cohortSize,
  userRankFromTop,
  asOfIso: asOfIsoProp,
  idPrefix = 'merit',
}: TechnicalMeritPrivatePanelProps) {
  const [iatTableOpen, setIatTableOpen] = useState<boolean>(false);
  const [milestonesOpen, setMilestonesOpen] = useState<boolean>(true);

  const syntheticContamination = useMemo(
    () => hasSyntheticDemoContamination(snapshot),
    [snapshot],
  );

  const inferredAndExplicitMilestones = useMemo<readonly PrivateMasteryMilestoneId[]>(() => {
    const collected: PrivateMasteryMilestoneId[] = [];
    if (completedMilestoneIds) {
      for (const id of completedMilestoneIds) {
        collected.push(id);
      }
    }
    if (snapshot.epistemicClass !== 'SANDBOX_DEMO') {
      const hasRealCensoredLqObservation = snapshot.observations.some(
        (obs) =>
          obs.dataOrigin !== 'synthetic_demo' &&
          (obs.belowDetectionLimit === true ||
            (typeof obs.loq === 'number' && obs.loq > 0 && obs.concentration <= obs.loq)),
      );
      if (hasRealCensoredLqObservation) {
        collected.push('first_real_lims_lq_audited');
      }
      if (
        !syntheticContamination.contaminated &&
        snapshot.elements.length > 0 &&
        logicalShadowCells === 0
      ) {
        collected.push('first_logical_shadow_reduced');
      }
    }
    return collected;
  }, [
    completedMilestoneIds,
    snapshot.epistemicClass,
    snapshot.observations,
    snapshot.elements.length,
    syntheticContamination.contaminated,
    logicalShadowCells,
  ]);

  const asOfIso = useMemo(
    () => asOfIsoProp ?? new Date().toISOString(),
    [asOfIsoProp],
  );

  const iatReport = useMemo(
    () =>
      evaluateTechnicalAuthorityIndex({
        events: authorityEvents ?? [],
        asOfIso,
        professionalRegistryCode: professionalRegistryCode ?? null,
        ...(credentialVerifiedByServer !== undefined ? { credentialVerifiedByServer } : {}),
      }),
    [authorityEvents, asOfIso, professionalRegistryCode, credentialVerifiedByServer],
  );

  const masteryReport = useMemo(
    () =>
      evaluatePrivateMasteryReport({
        completedMilestoneIds: inferredAndExplicitMilestones,
        ...(cohortSize !== undefined ? { cohortSize } : {}),
        ...(userRankFromTop !== undefined ? { userRankFromTop } : {}),
      }),
    [inferredAndExplicitMilestones, cohortSize, userRankFromTop],
  );

  const tierLabel = TECHNICAL_AUTHORITY_TIER_LABELS_PT_BR[iatReport.tier];
  const uncappedTierLabel = TECHNICAL_AUTHORITY_TIER_LABELS_PT_BR[iatReport.uncappedTier];
  const scoreDisplay = Number.isInteger(iatReport.effectiveScore)
    ? String(iatReport.effectiveScore)
    : iatReport.effectiveScore.toFixed(1).replace('.', ',');

  return (
    <section
      class="messenger-unified-card"
      data-ecbyts-panel="technical-merit-private"
      data-ecbyts-merit-visibility={masteryReport.visibilityScope}
      role="region"
      aria-label="Mérito Técnico Privado (IAT e Marcos DP-40)"
    >
      <div class="messenger-bound-account-head" style={{ gap: '8px', flexWrap: 'wrap' }}>
        <div>
          <strong>Mérito Técnico Privado (IAT v2 &amp; Marcos DP-40)</strong>
          <div class="kpi-meta">
            {isAuthenticated
              ? 'Conta autenticada · eventos verificados acumulam conforme validações reais.'
              : 'Sessão local · nenhum evento fictício é inventado; marcos observáveis refletem apenas o projeto atual.'}
          </div>
        </div>
        <span
          class="messenger-calm-draft-pill"
          data-ecbyts-badge="private-self-only"
        >
          Privado · Visível apenas para você
        </span>
      </div>

      <div class="messenger-mini-kpi-row" style={{ marginTop: '8px' }}>
        <div class="messenger-mini-kpi">
          <span>IAT Efetivo</span>
          <strong data-ecbyts-merit-iat-score={String(iatReport.effectiveScore)}>
            {scoreDisplay} pts
          </strong>
        </div>
        <div class="messenger-mini-kpi">
          <span>Nível Atual</span>
          <strong data-ecbyts-merit-tier={iatReport.tier}>{tierLabel}</strong>
        </div>
        <div class="messenger-mini-kpi">
          <span>Marcos DP-40</span>
          <strong data-ecbyts-merit-milestones={`${masteryReport.completedCount}/${masteryReport.totalCount}`}>
            {masteryReport.completedCount}/{masteryReport.totalCount} ({masteryReport.completionPct}%)
          </strong>
        </div>
        <div class="messenger-mini-kpi">
          <span>Percentil Anônimo</span>
          <strong
            data-ecbyts-percentile-status={
              masteryReport.cohortPercentileBand ?? masteryReport.percentileSuppressedReason ?? 'suppressed'
            }
          >
            {masteryReport.cohortPercentileBand !== null
              ? `${masteryReport.cohortPercentileBand} (n >= ${PRIVATE_COHORT_MIN_SIZE})`
              : masteryReport.percentileSuppressedReason === 'invalid_or_missing_rank'
                ? 'Posição na coorte indisponível'
                : 'Coorte < 50: faixa suprimida por privacidade'}
          </strong>
        </div>
      </div>

      <div
        class="kpi-meta"
        style={{ marginTop: '8px', lineHeight: 1.45 }}
        data-ecbyts-merit-credential-gate={iatReport.hasVerifiedCredential ? 'unlocked' : 'locked_explorador'}
      >
        {iatReport.hasVerifiedCredential ? (
          <span>
            <strong>Trava de Conselho Profissional:</strong> Credencial autenticada e validada (
            {iatReport.credentialValidation.normalizedCode ?? professionalRegistryCode ?? 'Servidor'}
            ) libera progressão para <strong>Construtor Verificado</strong> ({IAT_CONSTRUCTOR_THRESHOLD}+ pts) e{' '}
            <strong>Autoridade Técnica</strong> ({IAT_AUTHORITY_THRESHOLD}+ pts).
          </span>
        ) : iatReport.credentialValidation.valid ? (
          <span>
            <strong>Trava de Conselho Profissional:</strong> Registro local com formato válido (
            {iatReport.credentialValidation.normalizedCode}), aguardando sessão autenticada no
            servidor. O nível permanece travado em <strong>Explorador</strong>
            {iatReport.cappedByMissingCredential
              ? ` (pontuação bruta equivaleria a ${uncappedTierLabel})`
              : ' até autenticação'}
            .
          </span>
        ) : (
          <span>
            <strong>Trava de Conselho Profissional:</strong> Sem registro profissional validado
            (CREA, CRQ, CRBio, CAU, CFT, PE, PG, CEng ou EUR ING), o nível permanece travado em{' '}
            <strong>Explorador</strong>
            {iatReport.cappedByMissingCredential
              ? ` (pontuação bruta equivaleria a ${uncappedTierLabel})`
              : ' mesmo ao ultrapassar 100 pontos'}
            .
          </span>
        )}
        {iatReport.pendingMaturationScore > 0 && (
          <div style={{ marginTop: '4px' }}>
            Em carência anti-farming ({IAT_ANTI_FARMING_MATURITY_DAYS} dias): +
            {iatReport.pendingMaturationScore} pts aguardando maturação.
          </div>
        )}
      </div>

      <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <CollapsibleSection
          sectionId={`${idPrefix}-iat-scoring-table`}
          titlePtBr="Como o IAT v2 pontua (regras transparentes)"
          summaryPtBr={`Carência ${IAT_ANTI_FARMING_MATURITY_DAYS}d · Meia-vida ${IAT_HALF_LIFE_DAYS}d · Penalidade -150 imediata`}
          expanded={iatTableOpen}
          onToggle={() => setIatTableOpen((prev) => !prev)}
        >
          <div class="table-scroll">
            <table
              class="data-table"
              data-ecbyts-table="iat-v2-scoring-rules"
              aria-label="Tabela transparente de pontuação do Índice de Autoridade Técnica"
            >
              <thead>
                <tr>
                  <th>Evento Verificável</th>
                  <th>Peso</th>
                  <th>Carência / Decaimento</th>
                </tr>
              </thead>
              <tbody>
                {IAT_EVENT_CATALOG.map((rule) => (
                  <tr key={rule.kind}>
                    <td>
                      <strong>{rule.labelPtBr}</strong>
                      <div class="kpi-meta">{rule.criteriaPtBr}</div>
                    </td>
                    <td class="mono-cell">{formatWeightPtBr(rule.weight)}</td>
                    <td>
                      {rule.immediatePenalty
                        ? `Imediato (0 dias) · meia-vida ${IAT_HALF_LIFE_DAYS}d`
                        : `${rule.maturityDays} dias · meia-vida ${IAT_HALF_LIFE_DAYS}d`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          sectionId={`${idPrefix}-dp40-milestones`}
          titlePtBr={`Marcos Privados de Maestria (${masteryReport.completedCount}/${masteryReport.totalCount})`}
          summaryPtBr="Zero XP · Zero sequências diárias · Apenas uso técnico real"
          expanded={milestonesOpen}
          onToggle={() => setMilestonesOpen((prev) => !prev)}
        >
          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
            data-ecbyts-list="dp40-private-milestones"
          >
            {masteryReport.items.map(({ milestone, completed }) => (
              <li
                key={milestone.id}
                class="messenger-link-row"
                data-ecbyts-milestone-id={milestone.id}
                data-ecbyts-milestone-done={completed ? 'true' : 'false'}
              >
                <div>
                  <strong>
                    {milestone.order}. {milestone.titlePtBr}
                  </strong>
                  <div class="kpi-meta">{milestone.descriptionPtBr}</div>
                </div>
                <span class={completed ? 'messenger-lean4-check-pill' : 'messenger-calm-draft-pill'}>
                  {completed ? 'Concluído' : 'Pendente'}
                </span>
              </li>
            ))}
          </ul>
        </CollapsibleSection>
      </div>

      <p
        class="kpi-meta"
        role="note"
        data-ecbyts-notice="private-mastery-non-certification"
        style={{ marginTop: '8px', marginBottom: 0, lineHeight: 1.4 }}
      >
        {masteryReport.nonCertificationNoticePtBr}
      </p>
    </section>
  );
}
