// AGPL-3.0-only — Clean-room Supervisory HITL Review Drawer for AI Agent proposals (AT-101).

import { useState } from 'preact/hooks';
import type { HitlActionProposal, HitlProposalToolName } from '../agent/webMcpAdapter.ts';

export interface SupervisoryHitlDrawerProps {
  readonly proposals: readonly HitlActionProposal[];
  readonly onApprove: (proposalId: string, reviewNote?: string) => void;
  readonly onReject: (proposalId: string, reviewNote?: string) => void;
  readonly onSimulateProposal: () => void;
  readonly onClose?: () => void;
}

const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});

function formatBrl(value: number): string {
  return BRL_FORMATTER.format(value);
}

function formatDeltaBrl(before: number, after: number): string {
  const delta = after - before;
  if (Math.abs(delta) < 0.01) {
    return 'R$ 0 (sem impacto)';
  }
  const sign = delta > 0 ? '+' : '-';
  return `${sign}${BRL_FORMATTER.format(Math.abs(delta))}`;
}

function formatDeltaDecimal(before: number, after: number, digits = 2): string {
  const delta = after - before;
  if (Math.abs(delta) < 10 ** -(digits + 1)) {
    return '0,00 (estável)';
  }
  const sign = delta > 0 ? '+' : '-';
  return `${sign}${Math.abs(delta).toFixed(digits).replace('.', ',')}`;
}

function formatDeltaInteger(before: number, after: number): string {
  const delta = after - before;
  if (delta === 0) {
    return '0 (estável)';
  }
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta}`;
}

function formatToolKindLabel(toolName: HitlProposalToolName): string {
  switch (toolName) {
    case 'ecbyts_propose_observation':
      return 'Nova amostra laboratorial';
    case 'ecbyts_propose_sampling_well':
      return 'Novo poço de monitoramento';
    case 'ecbyts_propose_workspace_switch':
      return 'Troca de área de trabalho';
  }
}

function formatTimestampPtBr(isoString: string): string {
  const parsed = Date.parse(isoString);
  if (Number.isNaN(parsed)) {
    return isoString;
  }
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(parsed));
  } catch (err) {
    void err;
    return isoString;
  }
}

export function SupervisoryHitlDrawer({
  proposals,
  onApprove,
  onReject,
  onSimulateProposal,
  onClose,
}: SupervisoryHitlDrawerProps) {
  const [reviewNotes, setReviewNotes] = useState<Readonly<Record<string, string>>>({});

  const pendingProposals = proposals.filter((item) => item.status === 'pending');
  const reviewedProposals = proposals.filter((item) => item.status !== 'pending');

  function handleNoteChange(proposalId: string, nextValue: string): void {
    setReviewNotes((prev) => ({ ...prev, [proposalId]: nextValue }));
  }

  function clearNote(proposalId: string): void {
    setReviewNotes((prev) => {
      const next: Record<string, string> = { ...prev };
      delete next[proposalId];
      return next;
    });
  }

  function handleApproveClick(proposalId: string): void {
    const note = reviewNotes[proposalId]?.trim();
    onApprove(proposalId, note && note.length > 0 ? note : undefined);
    clearNote(proposalId);
  }

  function handleRejectClick(proposalId: string): void {
    const note = reviewNotes[proposalId]?.trim();
    onReject(proposalId, note && note.length > 0 ? note : undefined);
    clearNote(proposalId);
  }

  return (
    <aside
      class="panel-card"
      data-ecbyts-panel="supervisory-hitl"
      aria-label="Supervisão de Agentes IA (Aprovação Humana)"
    >
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Supervisão de Agentes IA (Aprovação Humana)</h2>
          <p class="panel-subtitle">
            Nenhuma alteração sugerida por assistentes de IA altera seu Gêmeo Digital sem sua
            autorização. Revise o impacto previsto antes de aprovar ou rejeitar.
          </p>
        </div>

        <div class="tour-banner-actions">
          <span
            class="status-badge"
            data-status={pendingProposals.length > 0 ? 'alert_vp' : 'compliant'}
            data-ecbyts-hitl-pending-count={String(pendingProposals.length)}
          >
            {pendingProposals.length}{' '}
            {pendingProposals.length === 1 ? 'proposta pendente' : 'propostas pendentes'}
          </span>

          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="hitl-simulate"
            onClick={onSimulateProposal}
          >
            Simular proposta de agente
          </button>

          {onClose && (
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="hitl-close"
              onClick={onClose}
            >
              Fechar
            </button>
          )}
        </div>
      </div>

      {pendingProposals.length === 0 ? (
        <div class="alert-banner alert-banner-ok" data-ecbyts-hitl-empty="true">
          <span>
            Fila limpa: não há alterações de agentes aguardando sua decisão. Use &ldquo;Simular
            proposta de agente&rdquo; para testar a aprovação humana em 1 clique.
          </span>
        </div>
      ) : (
        <div class="view-container" data-ecbyts-hitl-section="pending-list">
          {pendingProposals.map((proposal) => {
            const impact = proposal.impactPreview;
            const currentNote = reviewNotes[proposal.proposalId] ?? '';
            const exceedanceWorsened = impact.exceedancesAfter > impact.exceedancesBefore;

            return (
              <article
                key={proposal.proposalId}
                class="module-card"
                data-ecbyts-hitl-proposal-id={proposal.proposalId}
              >
                <div class="panel-header" style={{ marginBlockEnd: '0.5rem' }}>
                  <div>
                    <span class="module-code">
                      {formatToolKindLabel(proposal.toolName)} · {proposal.proposalId}
                    </span>
                    <h3 class="module-title">{proposal.title}</h3>
                  </div>

                  <span
                    class="status-badge"
                    data-status={exceedanceWorsened ? 'exceeded_vi' : 'alert_vp'}
                  >
                    Agente: {proposal.agentId}
                  </span>
                </div>

                <p class="module-desc">
                  <strong>Justificativa do agente:</strong> {proposal.rationale}
                </p>

                <p class="panel-subtitle" style={{ margin: 0 }}>
                  Recebida em {formatTimestampPtBr(proposal.createdAtIso)} · Aguardando decisão do
                  responsável técnico.
                </p>

                <div class="table-scroll">
                  <table class="data-table" aria-label={`Prévia de impacto de ${proposal.title}`}>
                    <thead>
                      <tr>
                        <th>Indicador</th>
                        <th>Antes</th>
                        <th>Depois (previsto)</th>
                        <th>Variação</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>EIS (Índice de Sustentabilidade 0–5)</td>
                        <td class="mono-cell">{impact.eisBefore.toFixed(2).replace('.', ',')}</td>
                        <td class="mono-cell">{impact.eisAfter.toFixed(2).replace('.', ',')}</td>
                        <td class="mono-cell">
                          {formatDeltaDecimal(impact.eisBefore, impact.eisAfter, 2)}
                        </td>
                      </tr>
                      <tr>
                        <td>ECBT Score (valor líquido em R$)</td>
                        <td class="mono-cell">{formatBrl(impact.ecbtNetBrlBefore)}</td>
                        <td class="mono-cell">{formatBrl(impact.ecbtNetBrlAfter)}</td>
                        <td class="mono-cell">
                          {formatDeltaBrl(impact.ecbtNetBrlBefore, impact.ecbtNetBrlAfter)}
                        </td>
                      </tr>
                      <tr>
                        <td>Excedências VI (acima do limite legal)</td>
                        <td class="mono-cell">{impact.exceedancesBefore}</td>
                        <td class="mono-cell">{impact.exceedancesAfter}</td>
                        <td class="mono-cell">
                          {formatDeltaInteger(impact.exceedancesBefore, impact.exceedancesAfter)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <label class="control-field">
                  <span class="control-label">Observação da revisão humana (opcional)</span>
                  <input
                    class="text-input"
                    type="text"
                    value={currentNote}
                    placeholder="Ex.: Conferido com o boletim laboratorial assinado."
                    onInput={(event) =>
                      handleNoteChange(proposal.proposalId, event.currentTarget.value)
                    }
                  />
                </label>

                <div class="tour-banner-actions">
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    data-ecbyts-action="hitl-approve"
                    data-proposal-id={proposal.proposalId}
                    onClick={() => handleApproveClick(proposal.proposalId)}
                  >
                    Aprovar alteração
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    data-ecbyts-action="hitl-reject"
                    data-proposal-id={proposal.proposalId}
                    onClick={() => handleRejectClick(proposal.proposalId)}
                  >
                    Rejeitar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <hr class="divider" />

      <section data-ecbyts-hitl-section="audit-history">
        <div class="panel-header" style={{ marginBlockEnd: '0.75rem' }}>
          <div>
            <h3 class="panel-title" style={{ fontSize: '1rem' }}>
              Histórico de Decisões (Trilha de Auditoria)
            </h3>
            <p class="panel-subtitle">
              Registro imutável das propostas aprovadas ou rejeitadas durante a sessão.
            </p>
          </div>
          <span class="status-badge" data-status="compliant">
            {reviewedProposals.length}{' '}
            {reviewedProposals.length === 1 ? 'decisão registrada' : 'decisões registradas'}
          </span>
        </div>

        {reviewedProposals.length === 0 ? (
          <p class="panel-subtitle" style={{ margin: 0 }}>
            Nenhuma proposta foi aprovada ou rejeitada ainda nesta sessão.
          </p>
        ) : (
          <div class="table-scroll">
            <table class="data-table" aria-label="Histórico de auditoria de propostas de agentes">
              <thead>
                <tr>
                  <th>Decisão</th>
                  <th>Proposta</th>
                  <th>Agente</th>
                  <th>Impacto EIS / VI</th>
                  <th>Revisão</th>
                </tr>
              </thead>
              <tbody>
                {reviewedProposals.map((item) => (
                  <tr key={item.proposalId} data-ecbyts-hitl-history-id={item.proposalId}>
                    <td>
                      <span
                        class="status-badge"
                        data-status={item.status === 'approved' ? 'compliant' : 'exceeded_vi'}
                      >
                        {item.status === 'approved' ? 'Aprovada' : 'Rejeitada'}
                      </span>
                    </td>
                    <td>
                      <div>{item.title}</div>
                      <div class="mono-cell">{item.proposalId}</div>
                    </td>
                    <td class="mono-cell">{item.agentId}</td>
                    <td class="mono-cell">
                      EIS {item.impactPreview.eisBefore.toFixed(2)} →{' '}
                      {item.impactPreview.eisAfter.toFixed(2)} · VI{' '}
                      {item.impactPreview.exceedancesBefore} → {item.impactPreview.exceedancesAfter}
                    </td>
                    <td>
                      <div>
                        {item.reviewedAtIso ? formatTimestampPtBr(item.reviewedAtIso) : '—'}
                      </div>
                      {item.reviewNote && <div class="panel-subtitle">{item.reviewNote}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </aside>
  );
}
