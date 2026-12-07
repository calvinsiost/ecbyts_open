// AGPL-3.0-only - Lazy-loaded Expandable ISO 14021 Self-Declaration Seal Card (DP-35/36 & INV-ORIG-008).
// Displays exact title "Declaração ECBYTS (ISO 14021)", 20 free seals quota, modeler fee exemption,
// functional denominator, Academic vs Professional study mode, 4 roles (RT / Auditor / RL / Gestor de Dados),
// zoom button #seal-decl-zoom with accessible modal focus trap, and strict fail-closed blocking for SANDBOX_DEMO / synthetic_demo data.

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import {
  buildIso14021ExpandableDeclarationModel,
  type Iso14021ExpandableDeclarationModel,
  type Iso14021StudyMode,
} from '../domain/cadVertexAndSealZoomEngine.ts';

export interface ExpandableIso14021SealCardProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly verificationHash?: string;
  readonly rtDeclarantName?: string;
  readonly freeSealsUsed?: number;
}

const MODAL_FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ExpandableIso14021SealCard({
  snapshot,
  verificationHash,
  rtDeclarantName,
  freeSealsUsed = 0,
}: ExpandableIso14021SealCardProps) {
  const [zoomed, setZoomed] = useState<boolean>(false);
  const [studyMode, setStudyMode] = useState<Iso14021StudyMode>('professional');
  const [functionalDenominator, setFunctionalDenominator] = useState<string>(
    '1 m3 tratado / 1 ha monitorado (ano-base 2026)',
  );
  const [auditorName, setAuditorName] = useState<string>('');
  const [rlName, setRlName] = useState<string>('');
  const [dataManagerName, setDataManagerName] = useState<string>('');

  const triggerButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const dialogPanelRef = useRef<HTMLDivElement | null>(null);
  const wasZoomedRef = useRef<boolean>(false);

  const raciDefaults = useMemo(() => {
    const stakeholders = snapshot.raciMatrix?.stakeholders ?? [];
    const findName = (roleId: string): string =>
      stakeholders.find((s) => s.roleId === roleId)?.displayName ?? '';
    return {
      rt: findName('RT'),
      auditor: findName('AUDITOR'),
      rl: findName('RL'),
      dataManager: findName('MODELER'),
    };
  }, [snapshot.raciMatrix]);

  const model: Iso14021ExpandableDeclarationModel = useMemo(
    () =>
      buildIso14021ExpandableDeclarationModel({
        snapshot,
        studyMode,
        functionalDenominator,
        freeSealsUsed,
        ...(verificationHash !== undefined ? { verificationHash } : {}),
        roles: {
          rt: (rtDeclarantName ?? '').trim() || raciDefaults.rt,
          auditor: auditorName.trim() || raciDefaults.auditor,
          rl: rlName.trim() || raciDefaults.rl,
          dataManager: dataManagerName.trim() || raciDefaults.dataManager,
        },
      }),
    [
      snapshot,
      studyMode,
      functionalDenominator,
      freeSealsUsed,
      verificationHash,
      rtDeclarantName,
      auditorName,
      rlName,
      dataManagerName,
      raciDefaults,
    ],
  );

  // Move focus into modal on open, trap Tab/Shift+Tab, close on Escape, and restore focus to #seal-decl-zoom on close
  useEffect(() => {
    if (!zoomed) {
      if (wasZoomedRef.current) {
        wasZoomedRef.current = false;
        triggerButtonRef.current?.focus();
      }
      return undefined;
    }
    wasZoomedRef.current = true;
    closeButtonRef.current?.focus();

    const onKeyDown = (ev: KeyboardEvent): void => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        setZoomed(false);
        return;
      }
      if (ev.key !== 'Tab') {
        return;
      }
      const panel = dialogPanelRef.current;
      if (!panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(MODAL_FOCUSABLE_SELECTOR),
      );
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
      if (ev.shiftKey) {
        if (activeEl === first || !panel.contains(activeEl)) {
          ev.preventDefault();
          last.focus();
        }
      } else if (activeEl === last || !panel.contains(activeEl)) {
        ev.preventDefault();
        first.focus();
      }
    };
    globalThis.addEventListener?.('keydown', onKeyDown);
    return () => {
      globalThis.removeEventListener?.('keydown', onKeyDown);
    };
  }, [zoomed]);

  function renderCardBody(isExpandedView: boolean) {
    const isBackgroundBehindModal = !isExpandedView && zoomed;
    return (
      <div
        data-ecbyts-panel={
          isExpandedView ? 'iso14021-seal-zoom-dialog-body' : 'iso14021-seal-card-compact'
        }
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.6rem',
        }}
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
            <h3 class="panel-title" style={{ margin: 0 }}>
              {model.title}
            </h3>
            <p class="kpi-meta" style={{ margin: '0.15rem 0 0 0' }}>
              {model.standardLabel} · Modo: <strong>{model.studyModeLabel}</strong> · Hash:{' '}
              <code>{model.verificationHashPrefix}</code>
            </p>
          </div>
          <div style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
            <span
              class="status-badge"
              data-status={model.canIssueRealSeal ? 'compliant' : 'exceeded_vi'}
              data-ecbyts-seal-epistemic-status={
                isBackgroundBehindModal ? undefined : model.canIssueRealSeal ? 'allowed' : 'blocked'
              }
            >
              {model.canIssueRealSeal ? 'Apto para emissão real' : 'Emissão bloqueada (INV-ORIG-008)'}
            </span>
            {!isExpandedView ? (
              <button
                ref={triggerButtonRef}
                id="seal-decl-zoom"
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="seal-decl-zoom"
                aria-expanded={zoomed}
                tabIndex={isBackgroundBehindModal ? -1 : undefined}
                onClick={() => setZoomed(true)}
              >
                Ampliar cartão
              </button>
            ) : (
              <button
                ref={closeButtonRef}
                type="button"
                class="btn btn-primary btn-sm"
                data-ecbyts-action="seal-decl-zoom-close"
                onClick={() => setZoomed(false)}
              >
                Fechar ampliação (Esc)
              </button>
            )}
          </div>
        </div>

        <div
          class="alert-banner alert-banner-ok"
          data-ecbyts-quota={isBackgroundBehindModal ? undefined : 'free-seals-20'}
          style={{ fontSize: '0.82rem' }}
        >
          <strong>
            Franquia gratuita: {model.freeQuotaRemaining} de {model.totalFreeQuota} selos gratuitos disponíveis.
          </strong>{' '}
          {model.modelerExemptNote}
        </div>

        {!model.canIssueRealSeal && (
          <div
            class="alert-banner alert-banner-danger"
            role="alert"
            data-ecbyts-seal-blocked={isBackgroundBehindModal ? undefined : 'inv-orig-008'}
            style={{ fontSize: '0.82rem' }}
          >
            <strong>Emissão real bloqueada (fail-closed INV-ORIG-008):</strong>
            <ul style={{ margin: '0.35rem 0 0 1.1rem', padding: 0 }}>
              {model.blockReasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        )}

        <div class="form-grid">
          <div class="control-field">
            <span class="control-label">Modo da Declaração</span>
            <div
              role="group"
              aria-label="Modo de Estudo da Declaração ISO 14021"
              style={{ display: 'flex', gap: '0.35rem' }}
            >
              <button
                type="button"
                class={studyMode === 'academic' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                data-ecbyts-study-mode={isBackgroundBehindModal ? undefined : 'academic'}
                aria-pressed={studyMode === 'academic'}
                tabIndex={isBackgroundBehindModal ? -1 : undefined}
                onClick={() => setStudyMode('academic')}
              >
                Estudo Acadêmico
              </button>
              <button
                type="button"
                class={studyMode === 'professional' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                data-ecbyts-study-mode={isBackgroundBehindModal ? undefined : 'professional'}
                aria-pressed={studyMode === 'professional'}
                tabIndex={isBackgroundBehindModal ? -1 : undefined}
                onClick={() => setStudyMode('professional')}
              >
                Profissional
              </button>
            </div>
          </div>

          <label class="control-field">
            <span class="control-label">Denominador Funcional (ISO 14021)</span>
            <input
              type="text"
              class="text-input"
              data-ecbyts-input={isBackgroundBehindModal ? undefined : 'seal-functional-denominator'}
              tabIndex={isBackgroundBehindModal ? -1 : undefined}
              value={functionalDenominator}
              onInput={(ev) => setFunctionalDenominator(ev.currentTarget.value)}
              placeholder="Ex.: 1 m3 tratado ou 1 ha monitorado"
            />
          </label>
        </div>

        <div data-ecbyts-panel={isBackgroundBehindModal ? undefined : 'iso14021-four-roles'}>
          <strong style={{ fontSize: '0.82rem', display: 'block', marginBottom: '0.35rem' }}>
            Papéis da Governança (RT / Auditor / RL / Gestor de Dados)
          </strong>
          <dl class="kv-list">
            {model.roleSummary.map((entry) => (
              <div
                class="kv-item"
                key={entry.roleCode}
                data-ecbyts-role-code={isBackgroundBehindModal ? undefined : entry.roleCode}
              >
                <dt class="kv-term">{entry.roleLabelPtBr}</dt>
                <dd class="kv-detail">{entry.assignedName}</dd>
              </div>
            ))}
          </dl>
          {isExpandedView && (
            <div class="form-grid" style={{ marginTop: '0.5rem' }}>
              <label class="control-field">
                <span class="control-label">Auditor Independente (assinatura gratuita · R$ 0,00)</span>
                <input
                  type="text"
                  class="text-input"
                  value={auditorName}
                  placeholder="Nome do auditor independente (opcional)"
                  onInput={(ev) => setAuditorName(ev.currentTarget.value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Responsável Legal · RL (assinatura gratuita · R$ 0,00)</span>
                <input
                  type="text"
                  class="text-input"
                  value={rlName}
                  placeholder="Nome do responsável legal da organização"
                  onInput={(ev) => setRlName(ev.currentTarget.value)}
                />
              </label>
              <label class="control-field form-grid-full">
                <span class="control-label">Gestor de Dados / Modelador (isento de cobrança)</span>
                <input
                  type="text"
                  class="text-input"
                  value={dataManagerName}
                  placeholder="Nome do modelador ou gestor de dados"
                  onInput={(ev) => setDataManagerName(ev.currentTarget.value)}
                />
              </label>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <section
      class="panel-card"
      data-ecbyts-card="expandable-iso14021-seal"
      style={{ marginBottom: '0.85rem' }}
    >
      <div aria-hidden={zoomed ? 'true' : undefined}>{renderCardBody(false)}</div>

      {zoomed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Declaração ECBYTS (ISO 14021) ampliada para auditoria"
          data-ecbyts-dialog="iso14021-seal-zoom"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            background: 'rgba(6, 12, 18, 0.78)',
          }}
          onClick={(ev) => {
            if (ev.target === ev.currentTarget) {
              setZoomed(false);
            }
          }}
        >
          <div
            ref={dialogPanelRef}
            class="panel-card"
            style={{
              width: 'min(760px, 96vw)',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '1.15rem',
            }}
          >
            {renderCardBody(true)}
          </div>
        </div>
      )}
    </section>
  );
}

export default ExpandableIso14021SealCard;
