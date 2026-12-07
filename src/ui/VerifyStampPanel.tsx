// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-007).

import type { JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { DeclarationVisualRings } from '../domain/iso14021DeclarationEngine.ts';
import {
  buildDeterministicQrMatrix,
  buildDeterministicQrSvg,
  inspectPublicVerificationInput,
  type PublicVerificationReport,
  type VerificationBadgeTone,
} from '../domain/verifyStampViewModel.ts';

export interface VerifyStampPanelProps {
  readonly initialInput?: string | undefined;
  readonly latestDeclarationJson?: string | undefined;
  readonly onBackToStudio?: (() => void) | undefined;
}

interface TonePalette {
  readonly bg: string;
  readonly border: string;
  readonly text: string;
  readonly label: string;
}

const TONE_PALETTES: Readonly<Record<VerificationBadgeTone, TonePalette>> = {
  compliant: {
    bg: 'var(--status-compliant-bg)',
    border: 'var(--status-compliant-border)',
    text: 'var(--status-compliant-text)',
    label: 'VERIFICADO',
  },
  alert: {
    bg: 'var(--status-alert-bg)',
    border: 'var(--status-alert-border)',
    text: 'var(--status-alert-text)',
    label: 'LEGADO LIMITADO',
  },
  exceeded: {
    bg: 'var(--status-exceeded-bg)',
    border: 'var(--status-exceeded-border)',
    text: 'var(--status-exceeded-text)',
    label: 'INVÁLIDO',
  },
};

const STYLES = {
  panel: {
    backgroundColor: 'var(--bg-canvas)',
    color: 'var(--text-primary)',
    fontFamily: 'var(--font-sans)',
    padding: 'var(--space-6)',
    borderRadius: 'var(--radius-lg)',
    border: '1px solid var(--border-subtle)',
    boxShadow: 'var(--shadow-card)',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-5)',
    boxSizing: 'border-box',
    width: '100%',
  },
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 'var(--space-4)',
    borderBottom: '1px solid var(--border-subtle)',
    paddingBottom: 'var(--space-4)',
  },
  titleGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-1)',
    maxWidth: '46rem',
  },
  eyebrow: {
    fontSize: 'var(--text-xs)',
    fontFamily: 'var(--font-mono)',
    color: 'var(--accent-primary)',
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    margin: 0,
  },
  title: {
    fontSize: 'var(--text-2xl)',
    lineHeight: 1.2,
    fontWeight: 700,
    color: 'var(--text-primary)',
    margin: 0,
  },
  subtitle: {
    fontSize: 'var(--text-sm)',
    color: 'var(--text-secondary)',
    lineHeight: 1.5,
    margin: 0,
  },
  card: {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: 'var(--space-5)',
    boxShadow: 'var(--shadow-subtle)',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-4)',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-3)',
  },
  label: {
    fontSize: 'var(--text-sm)',
    fontWeight: 600,
    color: 'var(--text-primary)',
  },
  textarea: {
    width: '100%',
    minHeight: '7.5rem',
    backgroundColor: 'var(--bg-input)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-strong)',
    borderRadius: 'var(--radius-sm)',
    padding: 'var(--space-3)',
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-sm)',
    lineHeight: 1.5,
    resize: 'vertical',
    boxSizing: 'border-box',
  },
  actionsRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--space-3)',
  },
  primaryBtn: {
    backgroundColor: 'var(--accent-primary)',
    color: 'var(--accent-primary-ink)',
    border: '1px solid var(--accent-primary)',
    borderRadius: 'var(--radius-sm)',
    padding: 'var(--space-2) var(--space-4)',
    fontSize: 'var(--text-sm)',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
  },
  secondaryBtn: {
    backgroundColor: 'var(--bg-surface-elevated)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-strong)',
    borderRadius: 'var(--radius-sm)',
    padding: 'var(--space-2) var(--space-4)',
    fontSize: 'var(--text-sm)',
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
  },
  disabledBtn: {
    backgroundColor: 'var(--bg-surface-muted)',
    color: 'var(--text-muted)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-sm)',
    padding: 'var(--space-2) var(--space-4)',
    fontSize: 'var(--text-sm)',
    fontWeight: 500,
    cursor: 'not-allowed',
    opacity: 0.72,
  },
  ghostBtn: {
    backgroundColor: 'transparent',
    color: 'var(--text-secondary)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-sm)',
    padding: 'var(--space-2) var(--space-3)',
    fontSize: 'var(--text-sm)',
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
  },
  honestyGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: 'var(--space-4)',
  },
  ringsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: 'var(--space-4)',
  },
  qrDigestGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: 'var(--space-5)',
    alignItems: 'start',
  },
  sectionHeading: {
    fontSize: 'var(--text-base)',
    fontWeight: 700,
    color: 'var(--text-primary)',
    margin: 0,
  },
  list: {
    margin: 0,
    paddingLeft: 'var(--space-5)',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-2)',
    fontSize: 'var(--text-sm)',
    lineHeight: 1.5,
    color: 'var(--text-secondary)',
  },
  monoCode: {
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-xs)',
    color: 'var(--text-primary)',
    backgroundColor: 'var(--bg-surface-muted)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-sm)',
    padding: 'var(--space-1) var(--space-2)',
    wordBreak: 'break-all',
  },
  pill: {
    display: 'inline-block',
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-xs)',
    padding: 'var(--space-1) var(--space-2)',
    borderRadius: 'var(--radius-pill)',
    backgroundColor: 'var(--bg-surface-elevated)',
    border: '1px solid var(--border-subtle)',
    color: 'var(--text-secondary)',
  },
  preJson: {
    margin: 0,
    padding: 'var(--space-4)',
    backgroundColor: 'var(--bg-input)',
    color: 'var(--text-secondary)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-sm)',
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-xs)',
    lineHeight: 1.55,
    overflowX: 'auto',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  },
} as const satisfies Readonly<Record<string, JSX.CSSProperties>>;

async function copyTextSafely(text: string): Promise<boolean> {
  const clipboard = globalThis.navigator?.clipboard;
  if (!clipboard || typeof clipboard.writeText !== 'function') {
    return false;
  }
  try {
    await clipboard.writeText(text);
    return true;
  } catch (err: unknown) {
    void err;
    return false;
  }
}

interface RingGaugeProps {
  readonly title: string;
  readonly percent: number;
  readonly valueText: string;
  readonly caption: string;
  readonly accentColor: string;
  readonly badges?: readonly string[] | undefined;
}

function RingGauge(props: RingGaugeProps): JSX.Element {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(props.percent) ? props.percent : 0));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div
      className="ecbt-verify-ring-card"
      style={{
        backgroundColor: 'var(--bg-surface-elevated)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-md)',
        padding: 'var(--space-4)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 'var(--space-2)',
      }}
    >
      <svg
        width={88}
        height={88}
        viewBox="0 0 88 88"
        role="img"
        aria-label={`${props.title}: ${props.valueText}`}
      >
        <circle
          cx={44}
          cy={44}
          r={radius}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={7}
        />
        <circle
          cx={44}
          cy={44}
          r={radius}
          fill="none"
          stroke={props.accentColor}
          strokeWidth={7}
          strokeLinecap="round"
          strokeDasharray={circumference.toFixed(2)}
          strokeDashoffset={dashOffset.toFixed(2)}
          transform="rotate(-90 44 44)"
        />
        <text
          x={44}
          y={48}
          textAnchor="middle"
          fill="var(--text-primary)"
          fontSize="14"
          fontWeight="700"
          fontFamily="var(--font-mono)"
        >
          {props.valueText}
        </text>
      </svg>
      <div
        style={{
          fontSize: 'var(--text-sm)',
          fontWeight: 700,
          color: 'var(--text-primary)',
        }}
      >
        {props.title}
      </div>
      <div
        style={{
          fontSize: 'var(--text-xs)',
          color: 'var(--text-muted)',
          lineHeight: 1.4,
        }}
      >
        {props.caption}
      </div>
      {props.badges && props.badges.length > 0 ? (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 'var(--space-1)',
            marginTop: 'var(--space-1)',
          }}
        >
          {props.badges.map((badge) => (
            <span key={badge} style={STYLES.pill}>
              {badge}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function DeclarationRingsSection(props: { readonly rings: DeclarationVisualRings }): JSX.Element {
  const { rings } = props;
  const eisAccent = rings.eisVetoLocked
    ? 'var(--status-exceeded-border)'
    : 'var(--accent-primary)';
  const eisCaption = rings.eisVetoLocked
    ? 'Travado em 0% por veto não compensatório 3CTA+T'
    : 'Índice de Integridade Ambiental da partição';

  const spatialAccent =
    rings.logicalShadowCells > 0 ? 'var(--status-alert-border)' : 'var(--accent-secondary)';
  const spatialCaption =
    rings.logicalShadowCells > 0
      ? `${rings.coveredGridCells}/${rings.totalGridCells} células cobertas (${rings.logicalShadowCells} em Sombra Lógica)`
      : `${rings.coveredGridCells}/${rings.totalGridCells} células com suporte amostral`;

  const sdgBadges = rings.alignedSdgs.map((num) => `ODS ${num}`);
  const sdgCaption =
    rings.sdgAlignmentCount > 0
      ? `${rings.sdgAlignmentCount} de 17 ODS da ONU com evidência rastreável`
      : 'Nenhum ODS da ONU vinculado com evidência rastreável';

  return (
    <div style={STYLES.card}>
      <h3 style={STYLES.sectionHeading}>Anéis Visuais da Autodeclaração ISO 14021</h3>
      <div style={STYLES.ringsGrid}>
        <RingGauge
          title="Anel EIS"
          percent={rings.eisRingPct}
          valueText={`${rings.eisRingPct}%`}
          caption={eisCaption}
          accentColor={eisAccent}
        />
        <RingGauge
          title="Cobertura Espacial"
          percent={rings.spatialCoveragePct}
          valueText={`${rings.spatialCoveragePct}%`}
          caption={spatialCaption}
          accentColor={spatialAccent}
        />
        <RingGauge
          title="Alinhamento ODS ONU"
          percent={rings.sdgRingPct}
          valueText={`${rings.sdgAlignmentCount}/17`}
          caption={sdgCaption}
          accentColor="var(--status-compliant-border)"
          badges={sdgBadges}
        />
      </div>
    </div>
  );
}

function DeterministicQrFigure(props: { readonly payload: string }): JSX.Element {
  const [copyFeedback, setCopyFeedback] = useState<'idle' | 'copied' | 'failed'>('idle');

  const qrMatrix = useMemo(() => buildDeterministicQrMatrix(props.payload), [props.payload]);
  const qrSvgMarkup = useMemo(() => buildDeterministicQrSvg(props.payload, 180), [props.payload]);

  const finderOrigins = [
    { key: 'top-left', x: qrMatrix.quietZone, y: qrMatrix.quietZone },
    {
      key: 'top-right',
      x: qrMatrix.gridSize - 7 + qrMatrix.quietZone,
      y: qrMatrix.quietZone,
    },
    {
      key: 'bottom-left',
      x: qrMatrix.quietZone,
      y: qrMatrix.gridSize - 7 + qrMatrix.quietZone,
    },
  ] as const;

  const handleCopySvg = async (): Promise<void> => {
    const ok = await copyTextSafely(qrSvgMarkup);
    setCopyFeedback(ok ? 'copied' : 'failed');
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 'var(--space-3)',
        backgroundColor: 'var(--bg-surface-elevated)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-md)',
        padding: 'var(--space-4)',
      }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={176}
        height={176}
        viewBox={`0 0 ${qrMatrix.viewBoxSize} ${qrMatrix.viewBoxSize}`}
        role="img"
        aria-label={qrMatrix.ariaLabel}
        shapeRendering="crispEdges"
      >
        <title>{qrMatrix.ariaLabel}</title>
        <rect
          x={0}
          y={0}
          width={qrMatrix.viewBoxSize}
          height={qrMatrix.viewBoxSize}
          rx={1.2}
          fill="#ffffff"
        />
        {finderOrigins.map((origin) => (
          <g key={origin.key}>
            <rect x={origin.x} y={origin.y} width={7} height={7} fill="#0b1420" />
            <rect x={origin.x + 1} y={origin.y + 1} width={5} height={5} fill="#ffffff" />
            <rect x={origin.x + 2} y={origin.y + 2} width={3} height={3} fill="#0b1420" />
          </g>
        ))}
        <path fill="#0b1420" d={qrMatrix.dataPathD} />
      </svg>

      <div
        style={{
          fontSize: 'var(--text-xs)',
          color: 'var(--text-muted)',
          textAlign: 'center',
          fontFamily: 'var(--font-mono)',
          wordBreak: 'break-all',
        }}
      >
        QR SHA-256: {qrMatrix.sha256Hex.slice(0, 16)}…
      </div>

      <button
        type="button"
        style={STYLES.ghostBtn}
        onClick={() => {
          void handleCopySvg();
        }}
      >
        {copyFeedback === 'copied'
          ? 'SVG copiado'
          : copyFeedback === 'failed'
            ? 'Área de transferência indisponível'
            : 'Copiar SVG do QR'}
      </button>
    </div>
  );
}

export function VerifyStampPanel(props: VerifyStampPanelProps): JSX.Element {
  const [rawInput, setRawInput] = useState<string>(props.initialInput ?? '');
  const [report, setReport] = useState<PublicVerificationReport | null>(null);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [jsonCopyState, setJsonCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const requestSeqRef = useRef<number>(0);

  const hasLatestDeclaration =
    typeof props.latestDeclarationJson === 'string' &&
    props.latestDeclarationJson.trim().length > 0;

  const runVerification = async (candidate: string): Promise<void> => {
    const seq = requestSeqRef.current + 1;
    requestSeqRef.current = seq;
    setIsVerifying(true);
    setJsonCopyState('idle');
    try {
      const nextReport = await inspectPublicVerificationInput(candidate);
      if (requestSeqRef.current === seq) {
        setReport(nextReport);
      }
    } catch (err: unknown) {
      if (requestSeqRef.current === seq) {
        const message = err instanceof Error ? err.message : 'erro inesperado na verificação';
        const fallback = await inspectPublicVerificationInput('');
        setReport({
          ...fallback,
          headline: 'Falha interna ao inspecionar entrada',
          summary: message,
        });
      }
    } finally {
      if (requestSeqRef.current === seq) {
        setIsVerifying(false);
      }
    }
  };

  useEffect(() => {
    const seeded = props.initialInput;
    if (typeof seeded !== 'string' || seeded.trim().length === 0) {
      return;
    }
    setRawInput(seeded);
    void runVerification(seeded);
  }, [props.initialInput]);

  useEffect(() => {
    return () => {
      requestSeqRef.current += 1;
    };
  }, []);

  const machineJsonText = useMemo(
    () => (report ? JSON.stringify(report.machineJson, null, 2) : ''),
    [report],
  );

  const handleLoadLatest = (): void => {
    if (!hasLatestDeclaration || !props.latestDeclarationJson) {
      return;
    }
    setRawInput(props.latestDeclarationJson);
    void runVerification(props.latestDeclarationJson);
  };

  const handleClear = (): void => {
    requestSeqRef.current += 1;
    setRawInput('');
    setReport(null);
    setIsVerifying(false);
    setJsonCopyState('idle');
  };

  const handleCopyMachineJson = async (): Promise<void> => {
    if (machineJsonText.length === 0) {
      return;
    }
    const ok = await copyTextSafely(machineJsonText);
    setJsonCopyState(ok ? 'copied' : 'failed');
  };

  const statusAttr = report ? report.status : 'idle';
  const palette = report ? TONE_PALETTES[report.badgeTone] : null;

  return (
    <section
      className="ecbt-verify-panel"
      data-ecbyts-component="verify-stamp"
      data-ecbyts-status={statusAttr}
      aria-label="Painel Público de Verificação de Selo e Chave"
      style={STYLES.panel}
    >
      <header style={STYLES.header}>
        <div style={STYLES.titleGroup}>
          <p style={STYLES.eyebrow}>verify-stamp · sala limpa · ISO 14021 / .ecbt v2</p>
          <h2 style={STYLES.title}>Verificação Pública de Selo e Chave</h2>
          <p style={STYLES.subtitle}>
            Inspecione chaves portáteis legadas (ECO1..4, ECBT.A/B/C/D), contêineres nativos .ecbt
            v2 ou Autodeclarações Ambientais de primeira parte (ABNT NBR ISO 14021) com transparência
            explícita sobre o que é e o que não é comprovado.
          </p>
        </div>
        {props.onBackToStudio ? (
          <button type="button" style={STYLES.secondaryBtn} onClick={props.onBackToStudio}>
            Voltar ao Estúdio
          </button>
        ) : null}
      </header>

      <div style={STYLES.card}>
        <form
          style={STYLES.form}
          onSubmit={(ev) => {
            ev.preventDefault();
            void runVerification(rawInput);
          }}
        >
          <label htmlFor="ecbt-verify-stamp-input" style={STYLES.label}>
            Cole uma chave compacta (ECO1..4 / ECBT.A..D), um JSON de Autodeclaração ISO 14021 ou um
            contêiner .ecbt v2:
          </label>
          <textarea
            id="ecbt-verify-stamp-input"
            value={rawInput}
            onInput={(ev) => setRawInput(ev.currentTarget.value)}
            placeholder='Ex.: ECBT.B0000001-...-B.TBCE, ECO1-..., ou {"declarationId":"iso14021-..."}'
            spellcheck={false}
            style={STYLES.textarea}
          />
          <div style={STYLES.actionsRow}>
            <button type="submit" style={STYLES.primaryBtn} disabled={isVerifying}>
              {isVerifying ? 'Verificando…' : 'Verificar Agora'}
            </button>
            <button
              type="button"
              style={hasLatestDeclaration ? STYLES.secondaryBtn : STYLES.disabledBtn}
              disabled={!hasLatestDeclaration || isVerifying}
              title={
                hasLatestDeclaration
                  ? 'Carrega e verifica imediatamente a última Autodeclaração ISO 14021 emitida'
                  : 'Nenhuma declaração emitida nesta sessão ainda'
              }
              onClick={handleLoadLatest}
            >
              Carregar última declaração emitida
            </button>
            <button type="button" style={STYLES.ghostBtn} onClick={handleClear}>
              Limpar
            </button>
          </div>
        </form>
      </div>

      <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        {report && palette ? (
          <>
            <div
              className="ecbt-verify-verdict"
              style={{
                backgroundColor: palette.bg,
                border: `1px solid ${palette.border}`,
                borderRadius: 'var(--radius-md)',
                padding: 'var(--space-5)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-3)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 'var(--space-2)',
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    padding: 'var(--space-1) var(--space-3)',
                    borderRadius: 'var(--radius-pill)',
                    border: `1px solid ${palette.border}`,
                    color: palette.text,
                    fontFamily: 'var(--font-mono)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 700,
                    letterSpacing: '0.05em',
                  }}
                >
                  {palette.label}
                </span>
                <span style={STYLES.pill}>trustTier: {report.trustTier}</span>
              </div>

              <h3
                style={{
                  margin: 0,
                  fontSize: 'var(--text-xl)',
                  fontWeight: 700,
                  color: palette.text,
                  lineHeight: 1.3,
                }}
              >
                {report.headline}
              </h3>

              <p
                style={{
                  margin: 0,
                  fontSize: 'var(--text-sm)',
                  color: 'var(--text-primary)',
                  lineHeight: 1.55,
                }}
              >
                {report.summary}
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                {report.machineCodes.map((code) => (
                  <span key={code} style={STYLES.pill}>
                    {code}
                  </span>
                ))}
              </div>
            </div>

            <div style={STYLES.honestyGrid}>
              <article
                className="ecbt-verify-proves"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--status-compliant-border)',
                  borderRadius: 'var(--radius-md)',
                  padding: 'var(--space-5)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-3)',
                }}
              >
                <h3
                  style={{
                    ...STYLES.sectionHeading,
                    color: 'var(--status-compliant-text)',
                  }}
                >
                  Selo de Honestidade · O que prova
                </h3>
                {report.whatItProves.length > 0 ? (
                  <ul style={STYLES.list}>
                    {report.whatItProves.map((item, idx) => (
                      <li key={`proves-${idx}`}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>
                    Nenhum atributo verificável pôde ser comprovado para a entrada informada.
                  </p>
                )}
              </article>

              <article
                className="ecbt-verify-not-proves"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--status-alert-border)',
                  borderRadius: 'var(--radius-md)',
                  padding: 'var(--space-5)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-3)',
                }}
              >
                <h3
                  style={{
                    ...STYLES.sectionHeading,
                    color: 'var(--status-alert-text)',
                  }}
                >
                  Selo de Honestidade · O que NÃO prova
                </h3>
                <ul style={STYLES.list}>
                  {report.whatItDoesNotProve.map((item, idx) => (
                    <li key={`not-proves-${idx}`}>{item}</li>
                  ))}
                </ul>
              </article>
            </div>

            {report.rings !== null ? <DeclarationRingsSection rings={report.rings} /> : null}

            <div style={STYLES.card}>
              <h3 style={STYLES.sectionHeading}>Digests Criptográficos e Selo Visual QR</h3>
              <div style={STYLES.qrDigestGrid}>
                {report.qrPayload !== null ? (
                  <DeterministicQrFigure payload={report.qrPayload} />
                ) : (
                  <div
                    style={{
                      backgroundColor: 'var(--bg-surface-muted)',
                      border: '1px dashed var(--status-exceeded-border)',
                      borderRadius: 'var(--radius-md)',
                      padding: 'var(--space-4)',
                      fontSize: 'var(--text-sm)',
                      color: 'var(--status-exceeded-text)',
                      lineHeight: 1.5,
                    }}
                  >
                    QR de verificação omitido propositalmente: a entrada foi reprovada na auditoria
                    e não gera selo visual válido.
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  {report.declaration !== null ? (
                    <div
                      style={{
                        backgroundColor: 'var(--bg-surface-elevated)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        padding: 'var(--space-3)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 'var(--space-1)',
                        fontSize: 'var(--text-sm)',
                      }}
                    >
                      <div>
                        <strong>Declaração:</strong>{' '}
                        <span style={{ fontFamily: 'var(--font-mono)' }}>
                          {report.declaration.declarationId}
                        </span>
                      </div>
                      <div>
                        <strong>Partição / Projeto:</strong> {report.declaration.partitionId} ·{' '}
                        {report.declaration.projectTitle}
                      </div>
                      <div>
                        <strong>Responsável Técnico:</strong> {report.declaration.declarantName} (
                        {report.declaration.declarantCouncil}{' '}
                        {report.declaration.declarantRegistrationCode}
                        {report.declaration.declarantDocumentRef
                          ? `, ${report.declaration.declarantDocumentRef}`
                          : ''}
                        )
                      </div>
                      <div>
                        <strong>Emissão (ISO 8601):</strong>{' '}
                        <span style={{ fontFamily: 'var(--font-mono)' }}>
                          {report.declaration.issuedAtIso}
                        </span>
                      </div>
                    </div>
                  ) : null}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                      SHA-256 declarado{' '}
                      {report.digests.sha256Matched === true
                        ? '(confere)'
                        : report.digests.sha256Matched === false
                          ? '(DIVERGENTE)'
                          : '(não recalculável neste formato)'}
                    </span>
                    <code style={STYLES.monoCode}>{report.digests['sha-256'] ?? 'ausente'}</code>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                      SHA3-256 declarado{' '}
                      {report.digests.sha3Matched === true
                        ? '(confere)'
                        : report.digests.sha3Matched === false
                          ? '(DIVERGENTE)'
                          : '(não recalculável neste formato)'}
                    </span>
                    <code style={STYLES.monoCode}>{report.digests['sha3-256'] ?? 'ausente'}</code>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                      Fingerprint SHA-256 da entrada recebida
                    </span>
                    <code style={STYLES.monoCode}>{report.digests.inputSha256}</code>
                  </div>
                </div>
              </div>
            </div>

            <details
              className="ecbt-verify-agent-json"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: 'var(--space-4)',
              }}
            >
              <summary
                style={{
                  cursor: 'pointer',
                  fontSize: 'var(--text-sm)',
                  fontWeight: 600,
                  color: 'var(--accent-secondary)',
                }}
              >
                Bloco JSON estruturado para agentes de IA (ecbt.verify-stamp.report/1.0.0)
              </summary>
              <div
                style={{
                  marginTop: 'var(--space-3)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-3)',
                }}
              >
                <div style={STYLES.actionsRow}>
                  <button
                    type="button"
                    style={STYLES.ghostBtn}
                    onClick={() => {
                      void handleCopyMachineJson();
                    }}
                  >
                    {jsonCopyState === 'copied'
                      ? 'JSON copiado'
                      : jsonCopyState === 'failed'
                        ? 'Área de transferência indisponível'
                        : 'Copiar JSON'}
                  </button>
                </div>
                <pre style={STYLES.preJson}>{machineJsonText}</pre>
              </div>
            </details>
          </>
        ) : (
          <div
            style={{
              backgroundColor: 'var(--bg-surface-muted)',
              border: '1px dashed var(--border-strong)',
              borderRadius: 'var(--radius-md)',
              padding: 'var(--space-5)',
              fontSize: 'var(--text-sm)',
              color: 'var(--text-secondary)',
              lineHeight: 1.55,
            }}
          >
            Cole uma chave portátil ou documento JSON acima e clique em{' '}
            <strong>Verificar Agora</strong> para auditar a integridade, visualizar os anéis ISO
            14021, inspecionar o selo de honestidade e gerar a matriz QR determinística em SVG puro.
          </div>
        )}
      </div>
    </section>
  );
}
