// AGPL-3.0-only - Reusable scannable ISO/IEC 18004 Hierarchical Color QR Code & Real-Model Emblem Seal Badge (ISO 14021 1st-party self-declaration).
// Pure lazy UI component: zero dangerouslySetInnerHTML, zero eager Three.js, zero forbidden claims.

import { useMemo, useState } from 'preact/hooks';
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import {
  buildHierarchicalModelQrPlan,
  buildStandaloneHierarchicalQrSealSvg,
  isOfficiallyApprovedSealLevel,
  resolveBadgeHierarchyLevel,
  type SealApprovalHierarchyLevel,
} from '../domain/qrCodeIso18004Encoder.ts';
import {
  computeSealStateDigestSync,
  type SealRegistrationStatus,
} from '../domain/sealAttestation.ts';

export interface EcbytsQrSealBadgeProps {
  readonly projectTitle: string;
  readonly payloadSha256: string;
  readonly eisScore5: number;
  readonly eisSchemaVersion: string;
  readonly ecbtScore100: number;
  readonly coveragePercent: number;
  readonly l1ViolationCount: number;
  readonly sealId?: string | null;
  readonly declarantName?: string | null;
  readonly technicalRegistry?: string | null;
  readonly issuedAtIso?: string | null;
  readonly compact?: boolean;
  readonly snapshot?: TwinProjectSnapshot | null;
  readonly hierarchyLevel?: SealApprovalHierarchyLevel;
  readonly registrationStatus?: SealRegistrationStatus;
  readonly rawSnapshotSha256?: string | null;
  readonly odsTargetsSummaryPtBr?: string | null;
  readonly onOpenSealTab?: () => void;
}

function clampPct(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, val));
}

function resolveVerifyStampUrl(
  payloadSha256: string,
  _isCloudRegistered: boolean,
  projectId?: string | null,
): string {
  const cleanHash = payloadSha256.trim().toLowerCase();
  const rawOrigin =
    typeof globalThis.location?.origin === 'string' &&
    /^https?:\/\//i.test(globalThis.location.origin)
      ? globalThis.location.origin
      : 'https://ecbyts.com';
  const origin = rawOrigin.length <= 35 ? rawOrigin : 'https://ecbyts.com';
  if (/^[0-9a-f]{64}$/.test(cleanHash) && cleanHash !== '0'.repeat(64)) {
    const cleanProject = typeof projectId === 'string' ? projectId.trim() : '';
    const withProj =
      cleanProject.length > 0
        ? `${origin}/verify-stamp?hash=${encodeURIComponent(cleanHash)}&project=${encodeURIComponent(cleanProject)}`
        : `${origin}/verify-stamp?hash=${encodeURIComponent(cleanHash)}`;
    return withProj.length <= 118 ? withProj : `${origin}/verify-stamp?hash=${encodeURIComponent(cleanHash)}`;
  }
  return `${origin}/verify-stamp`;
}

export function buildStandaloneQrSealSvg(props: EcbytsQrSealBadgeProps): string {
  return buildStandaloneHierarchicalQrSealSvg(props);
}

export function EcbytsQrSealBadge(props: EcbytsQrSealBadgeProps) {
  const [copyFeedback, setCopyFeedback] = useState<string>('');
  const effectiveRegistrationStatus: SealRegistrationStatus =
    props.registrationStatus ?? 'local_demo';
  const cleanHash = props.payloadSha256.trim().toLowerCase();
  const rawEcbtCandidate = (props.rawSnapshotSha256 ?? props.payloadSha256).trim().toLowerCase();
  const hasValidRawHash =
    /^[0-9a-f]{64}$/.test(rawEcbtCandidate) && rawEcbtCandidate !== '0'.repeat(64);
  const rawEcbtHash = hasValidRawHash ? rawEcbtCandidate : '0'.repeat(64);
  const hasValidInputHash = /^[0-9a-f]{64}$/.test(cleanHash) && cleanHash !== '0'.repeat(64);
  const effectiveLevel = resolveBadgeHierarchyLevel(props);
  const isOfficiallyApproved = isOfficiallyApprovedSealLevel(effectiveLevel);
  const isRevisionAlert = effectiveLevel === 'revision_requested';
  const isCloudRegistered =
    effectiveRegistrationStatus === 'cloud_registered' && hasValidInputHash;
  const stateBoundDigest = useMemo(
    () =>
      hasValidRawHash
        ? computeSealStateDigestSync({
            snapshotSha256: rawEcbtHash,
            projectId: props.snapshot?.projectId ?? props.projectTitle,
            hierarchyLevel: effectiveLevel,
            eisScore5: props.eisScore5,
            eisSchemaVersion: props.eisSchemaVersion,
            declarantRegistry: props.technicalRegistry ?? '',
            registrationStatus: effectiveRegistrationStatus,
          })
        : '0'.repeat(64),
    [
      hasValidRawHash,
      rawEcbtHash,
      props.snapshot?.projectId,
      props.projectTitle,
      effectiveLevel,
      props.eisScore5,
      props.eisSchemaVersion,
      props.technicalRegistry,
      effectiveRegistrationStatus,
    ],
  );
  const hasValidHash = hasValidInputHash || hasValidRawHash;
  const safeHash = isCloudRegistered
    ? cleanHash
    : props.rawSnapshotSha256 && hasValidInputHash
      ? cleanHash
      : stateBoundDigest;
  const verifyUrl = useMemo(
    () => resolveVerifyStampUrl(safeHash, isCloudRegistered, props.snapshot?.projectId),
    [safeHash, isCloudRegistered, props.snapshot?.projectId],
  );
  const qrRenderSize = props.compact ? 136 : 220;

  const qrPlan = useMemo(
    () =>
      buildHierarchicalModelQrPlan(verifyUrl, {
        sizePx: props.compact ? 136 : 220,
        quietZone: 4,
        compactThumbnail: false,
        hierarchyLevel: effectiveLevel,
        snapshot: props.snapshot ?? null,
      }),
    [verifyUrl, effectiveLevel, props.snapshot, props.compact],
  );
  const { qr, palette, centerBox, qrRects, emblemPrimitives } = qrPlan;

  const eisPct = clampPct((props.eisScore5 / 5) * 100);
  const covPct = clampPct(props.coveragePercent);
  const ecbtPct = clampPct(props.ecbtScore100);
  const isIssued = Boolean(isOfficiallyApproved && props.sealId && props.declarantName);
  const calmDraftPillLabel = `EM EDIÇÃO · ${palette.labelPtBr.toUpperCase()}`;

  function handleDownloadSvg(): void {
    const svgText = buildStandaloneQrSealSvg(props);
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `selo-ecbyts-qr-${cleanHash.slice(0, 10)}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    setCopyFeedback('Selo SVG com QR Code baixado.');
  }

  function handleDownloadPng(): void {
    const svgText = buildStandaloneQrSealSvg(props);
    const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1520;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            const pngUrl = URL.createObjectURL(pngBlob);
            const a = document.createElement('a');
            a.href = pngUrl;
            a.download = `selo-ecbyts-qr-${cleanHash.slice(0, 10)}.png`;
            a.click();
            URL.revokeObjectURL(pngUrl);
            setCopyFeedback('Selo PNG (1520x720) baixado.');
          }
        }, 'image/png');
      }
      URL.revokeObjectURL(svgUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(svgUrl);
      setCopyFeedback('Não foi possível converter PNG; use o botão SVG.');
    };
    img.src = svgUrl;
  }

  async function handleCopyUrl(): Promise<void> {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopyFeedback(`Link de verificação copiado: ${verifyUrl}`);
    } catch {
      setCopyFeedback(verifyUrl);
    }
  }

  async function handleCopyFullSha256(): Promise<void> {
    if (!hasValidHash) return;
    try {
      await navigator.clipboard.writeText(safeHash);
      setCopyFeedback(`SHA-256 completo (64 hex) copiado: ${safeHash}`);
    } catch {
      setCopyFeedback(safeHash);
    }
  }

  const rOuter = 44;
  const rMid = 34;
  const rInner = 24;
  const cOuter = 2 * Math.PI * rOuter;
  const cMid = 2 * Math.PI * rMid;
  const cInner = 2 * Math.PI * rInner;
  const cleanTitle = props.projectTitle.replace(/\s*[\u2014\u2013]\s*/g, ' · ');
  const registrationBadgeLabel = isCloudRegistered
    ? 'Selo Registrado Verificável'
    : effectiveRegistrationStatus === 'local_signed'
      ? 'Selo Local Assinado (validação offline .ecbt)'
      : 'Selo Local Demonstrativo (não registrado no servidor)';

  return (
    <div
      data-ecbyts-widget="qr-seal-badge"
      data-seal-issued={isIssued ? 'true' : 'false'}
      data-ecbyts-registration-status={effectiveRegistrationStatus}
      data-qr-hierarchy-level={palette.level}
      data-qr-approval-status={isOfficiallyApproved ? 'approved' : 'unapproved'}
      data-qr-schema={`iso-iec-18004/v${qr.version}-${qr.eccLevel}`}
      style={{
        background: 'linear-gradient(135deg, #0b1420 0%, #112238 100%)',
        color: '#f8fafc',
        borderRadius: '12px',
        border: isOfficiallyApproved
          ? `1.5px solid ${palette.accentRingHex}`
          : isRevisionAlert
            ? '1.5px solid #c85a5a'
            : '1.5px solid #475569',
        padding: props.compact ? '0.75rem' : '1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.65rem',
      }}
    >
      <div
        data-ecbyts-registration-badge={
          isCloudRegistered ? 'cloud_registered' : effectiveRegistrationStatus
        }
        style={{
          fontSize: '0.72rem',
          fontWeight: 700,
          padding: '0.28rem 0.6rem',
          borderRadius: '8px',
          backgroundColor: isCloudRegistered
            ? 'rgba(16, 185, 129, 0.18)'
            : effectiveRegistrationStatus === 'local_signed'
              ? 'rgba(56, 189, 248, 0.16)'
              : 'rgba(245, 158, 11, 0.16)',
          border: isCloudRegistered
            ? '1px solid #10b981'
            : effectiveRegistrationStatus === 'local_signed'
              ? '1px solid #38bdf8'
              : '1px solid #f59e0b',
          color: isCloudRegistered
            ? '#a7f3d0'
            : effectiveRegistrationStatus === 'local_signed'
              ? '#bae6fd'
              : '#fde68a',
        }}
      >
        {registrationBadgeLabel}
      </div>
      {!isOfficiallyApproved &&
        (isRevisionAlert ? (
          <div
            data-ecbyts-revision-alert="true"
            style={{
              padding: '0.4rem 0.65rem',
              borderRadius: '8px',
              border: '1.5px solid #c85a5a',
              backgroundColor: 'rgba(200, 90, 90, 0.24)',
              color: '#fecaca',
              fontSize: '0.74rem',
              fontWeight: 700,
              lineHeight: 1.32,
            }}
          >
            APROVAÇÃO BLOQUEADA · Ajuste técnico solicitado neste modelo (sem validade oficial)
          </div>
        ) : (
          <div
            data-ecbyts-draft-status="calm"
            style={{
              padding: '0.38rem 0.65rem',
              borderRadius: '8px',
              border: '1.5px solid #475569',
              backgroundColor: 'rgba(71, 85, 105, 0.22)',
              color: '#cbd5e1',
              fontSize: '0.73rem',
              fontWeight: 500,
              lineHeight: 1.35,
            }}
          >
            Em edição (Rascunho) · Aguardando assinatura do Responsável Técnico
          </div>
        ))}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
        <span
          data-ecbyts-draft-status={!isOfficiallyApproved && !isRevisionAlert ? 'calm' : undefined}
          data-ecbyts-revision-alert={isRevisionAlert ? 'true' : undefined}
          style={{
            fontSize: '0.72rem',
            fontWeight: 700,
            letterSpacing: '0.02em',
            padding: '0.2rem 0.58rem',
            borderRadius: '999px',
            backgroundColor: !isOfficiallyApproved
              ? isRevisionAlert
                ? '#8E2A2A'
                : 'rgba(71, 85, 105, 0.22)'
              : palette.moduleHex,
            border: isOfficiallyApproved
              ? `1px solid ${palette.accentRingHex}`
              : isRevisionAlert
                ? '1px solid #c85a5a'
                : '1.5px solid #475569',
            color: !isOfficiallyApproved && !isRevisionAlert ? '#cbd5e1' : '#f8fafc',
          }}
        >
          {!isOfficiallyApproved
            ? isRevisionAlert
              ? 'APROVAÇÃO BLOQUEADA · AJUSTE TÉCNICO'
              : calmDraftPillLabel
            : isIssued
              ? `Selo Ecbyts · ${palette.labelPtBr}`
              : `Aprovado · ${palette.labelPtBr}`}
        </span>
        <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
          QR ISO/IEC 18004 v{qr.version}-{qr.eccLevel}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flexWrap: 'wrap' }}>
        <div
          style={{
            background: '#ffffff',
            padding: '6px',
            borderRadius: '10px',
            border: isOfficiallyApproved
              ? `1.5px solid ${palette.accentRingHex}`
              : isRevisionAlert
                ? '1.5px solid #c85a5a'
                : '1.5px solid #64748b',
            boxShadow: palette.secondaryRingHex
              ? `0 0 0 2px ${palette.secondaryRingHex}, 0 4px 14px rgba(0,0,0,0.35)`
              : '0 4px 14px rgba(0,0,0,0.35)',
            flexShrink: 0,
          }}
        >
          <svg
            width={qrRenderSize}
            height={qrRenderSize}
            viewBox={`0 0 ${qrPlan.viewBoxSize} ${qrPlan.viewBoxSize}`}
            role="img"
            aria-label={`QR Code ISO/IEC 18004 (${palette.labelPtBr}) para ${cleanTitle}`}
            shape-rendering="crispEdges"
            data-ecbyts-qr-svg="iso-18004"
            data-qr-hierarchy-level={palette.level}
            data-qr-approval-status={isOfficiallyApproved ? 'approved' : 'unapproved'}
            style={{ display: 'block' }}
          >
            <rect x="0" y="0" width={qrPlan.viewBoxSize} height={qrPlan.viewBoxSize} fill="#ffffff" />
            <rect
              data-qr-hierarchy-ring="primary"
              x={0.55}
              y={0.55}
              width={qrPlan.viewBoxSize - 1.1}
              height={qrPlan.viewBoxSize - 1.1}
              rx={1.8}
              fill="none"
              stroke={palette.accentRingHex}
              stroke-width={0.9}
              stroke-dasharray={isOfficiallyApproved ? undefined : '2.2 1.4'}
              shape-rendering="geometricPrecision"
            />
            {palette.secondaryRingHex && (
              <rect
                data-qr-hierarchy-ring="secondary"
                x={1.55}
                y={1.55}
                width={qrPlan.viewBoxSize - 3.1}
                height={qrPlan.viewBoxSize - 3.1}
                rx={1.2}
                fill="none"
                stroke={palette.secondaryRingHex}
                stroke-width={0.48}
                shape-rendering="geometricPrecision"
              />
            )}
            {[
              { id: 'top-left', c: 0, r: 0 },
              { id: 'top-right', c: qr.size - 7, r: 0 },
              { id: 'bottom-left', c: 0, r: qr.size - 7 },
            ].map((f) => (
              <g key={f.id} data-qr-finder={f.id}>
                <rect x={f.c + qrPlan.quietZone} y={f.r + qrPlan.quietZone} width={7} height={7} fill={palette.moduleHex} />
                <rect x={f.c + qrPlan.quietZone + 1} y={f.r + qrPlan.quietZone + 1} width={5} height={5} fill="#ffffff" />
                <rect x={f.c + qrPlan.quietZone + 2} y={f.r + qrPlan.quietZone + 2} width={3} height={3} fill={palette.moduleHex} />
              </g>
            ))}
            <g data-qr-modules="iso18004" fill={palette.moduleHex}>
              {qrRects.map((rect, idx) => (
                <rect key={idx} x={rect.x} y={rect.y} width={rect.w} height={1} />
              ))}
            </g>
            <g
              data-ecbyts-qr-center="real-model-emblem"
              data-emblem-elements={String(qrPlan.emblemElementsCount)}
              data-emblem-sig={qrPlan.emblemSignature}
              transform={`translate(${centerBox.x} ${centerBox.y}) scale(${centerBox.scale24})`}
              shape-rendering="geometricPrecision"
            >
              <rect
                x={0.8}
                y={0.8}
                width={22.4}
                height={22.4}
                rx={centerBox.cardRx24}
                fill="#FFFFFF"
                stroke={palette.accentRingHex}
                stroke-width={centerBox.borderWidth24}
              />
              {emblemPrimitives.map((prim, idx) => {
                if (prim.kind === 'water_path') {
                  return (
                    <path
                      key={idx}
                      data-emblem-family="water_body"
                      d={prim.d}
                      fill="none"
                      stroke={prim.stroke}
                      stroke-width={prim.strokeWidth}
                      stroke-linecap="round"
                    />
                  );
                }
                if (prim.kind === 'plume_ellipse') {
                  return (
                    <ellipse
                      key={idx}
                      data-emblem-family="contaminant_plume"
                      cx={prim.cx}
                      cy={prim.cy}
                      rx={prim.rx}
                      ry={prim.ry}
                      fill={prim.fill}
                      fill-opacity={prim.fillOpacity}
                      stroke={prim.stroke}
                      stroke-width={prim.strokeWidth}
                      stroke-dasharray={prim.dashArray}
                    />
                  );
                }
                if (prim.kind === 'structure_block') {
                  return (
                    <g key={idx} data-emblem-family={prim.family}>
                      <rect
                        x={prim.x}
                        y={prim.y}
                        width={prim.width}
                        height={prim.height}
                        rx={prim.rx}
                        fill={prim.fill}
                      />
                      {prim.innerDotCx !== undefined &&
                        prim.innerDotCy !== undefined &&
                        prim.innerDotR !== undefined && (
                          <circle
                            cx={prim.innerDotCx}
                            cy={prim.innerDotCy}
                            r={prim.innerDotR}
                            fill="#FFFFFF"
                          />
                        )}
                    </g>
                  );
                }
                if (prim.kind === 'station_point') {
                  return (
                    <g key={idx} data-emblem-family={prim.family}>
                      <circle
                        cx={prim.cx}
                        cy={prim.cy}
                        r={prim.outerR}
                        fill={prim.outerFill}
                        stroke={prim.outerStroke}
                        stroke-width={prim.outerStrokeWidth}
                      />
                      {prim.innerR !== undefined && prim.innerFill !== undefined && (
                        <circle cx={prim.cx} cy={prim.cy} r={prim.innerR} fill={prim.innerFill} />
                      )}
                    </g>
                  );
                }
                return (
                  <circle
                    key={idx}
                    data-emblem-family="default_reticle"
                    cx={prim.cx}
                    cy={prim.cy}
                    r={prim.r}
                    fill="none"
                    stroke={prim.stroke}
                    stroke-width={prim.strokeWidth}
                  />
                );
              })}
            </g>
          </svg>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '180px' }}>
          <svg
            width={props.compact ? 92 : 112}
            height={props.compact ? 92 : 112}
            viewBox="-56 -56 112 112"
            role="img"
            aria-label={`Anéis do Selo Ecbyts: Integridade Técnica (EIS) ${props.eisScore5.toFixed(2)} de 5, cobertura ${covPct.toFixed(0)}%, Saldo Ambiental (ECBT) ${props.ecbtScore100.toFixed(1)}`}
            style={{ flexShrink: 0 }}
          >
            <circle cx="0" cy="0" r={rOuter} fill="none" stroke="#1e293b" stroke-width="7" />
            <circle
              cx="0"
              cy="0"
              r={rOuter}
              fill="none"
              stroke="#10b981"
              stroke-width="7"
              stroke-linecap="round"
              stroke-dasharray={`${(cOuter * eisPct) / 100} ${cOuter}`}
              transform="rotate(-90)"
            />
            <circle cx="0" cy="0" r={rMid} fill="none" stroke="#1e293b" stroke-width="7" />
            <circle
              cx="0"
              cy="0"
              r={rMid}
              fill="none"
              stroke="#38bdf8"
              stroke-width="7"
              stroke-linecap="round"
              stroke-dasharray={`${(cMid * covPct) / 100} ${cMid}`}
              transform="rotate(-90)"
            />
            <circle cx="0" cy="0" r={rInner} fill="none" stroke="#1e293b" stroke-width="7" />
            <circle
              cx="0"
              cy="0"
              r={rInner}
              fill="none"
              stroke="#f59e0b"
              stroke-width="7"
              stroke-linecap="round"
              stroke-dasharray={`${(cInner * ecbtPct) / 100} ${cInner}`}
              transform="rotate(-90)"
            />
            <text x="0" y="-2" text-anchor="middle" fill="#f8fafc" font-size="14" font-weight="700">
              {props.eisScore5.toFixed(2)}
            </text>
            <text x="0" y="11" text-anchor="middle" fill="#94a3b8" font-size="7.2">
              de 5,00
            </text>
          </svg>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.22rem', fontSize: '0.8rem' }}>
            <strong style={{ fontSize: '0.9rem', color: '#f8fafc' }}>{cleanTitle}</strong>
            <span style={{ color: '#e2e8f0', fontSize: '0.76rem' }}>
              Nível da hierarquia: <strong style={{ color: palette.accentRingHex }}>{palette.labelPtBr}</strong>
            </span>
            <span style={{ color: '#6ee7b7' }}>
              ● Integridade Técnica: <strong>{props.eisScore5.toFixed(2)}/5</strong> · Cobertura:{' '}
              <strong>{covPct.toFixed(0)}%</strong>
            </span>
            <span style={{ color: '#fcd34d' }}>
              ● Saldo Ambiental: <strong>{props.ecbtScore100.toFixed(1)}/100</strong> · Checagens:{' '}
              <strong>{props.l1ViolationCount === 0 ? 'OK' : `${props.l1ViolationCount} pend.`}</strong>
            </span>
            {props.odsTargetsSummaryPtBr && (
              <span
                data-ecbyts-seal-ods="true"
                style={{ color: '#93c5fd', fontSize: '0.75rem' }}
              >
                ● Metas ODS vinculadas neste modelo:{' '}
                <strong>{props.odsTargetsSummaryPtBr}</strong>
              </span>
            )}
            {isIssued && (
              <span style={{ color: '#e2e8f0', fontSize: '0.76rem' }}>
                RT: {props.declarantName}
                {props.technicalRegistry ? ` · ${props.technicalRegistry}` : ''}
              </span>
            )}
            <span style={{ color: '#94a3b8', fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>
              {hasValidHash ? `SHA-256: ${safeHash.slice(0, 20)}…` : 'Calculando código de integridade…'}
            </span>
            {hasValidRawHash && (
              <span
                data-ecbyts-raw-ecbt-hash={rawEcbtHash}
                style={{ color: '#94a3b8', fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}
              >
                Hash do arquivo .ecbt: {rawEcbtHash.slice(0, 20)}…
              </span>
            )}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
        <button
          type="button"
          class="btn btn-primary btn-sm"
          data-ecbyts-action="download-qr-seal-svg"
          disabled={!hasValidHash}
          onClick={handleDownloadSvg}
        >
          Baixar Selo SVG (QR)
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          data-ecbyts-action="download-qr-seal-png"
          disabled={!hasValidHash}
          onClick={handleDownloadPng}
        >
          Baixar PNG
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          data-ecbyts-action="copy-qr-seal-url"
          disabled={!hasValidHash}
          onClick={() => void handleCopyUrl()}
        >
          Copiar link
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          data-ecbyts-action="copy-full-sha256"
          disabled={!hasValidHash}
          onClick={() => void handleCopyFullSha256()}
        >
          Copiar SHA-256 completo
        </button>
        {hasValidHash ? (
          <a
            href={verifyUrl}
            target="_blank"
            rel="noopener noreferrer"
            class="btn btn-ghost btn-sm"
            data-ecbyts-action="open-qr-verify-stamp"
          >
            {isCloudRegistered ? 'Abrir /verify-stamp' : 'Verificador (/verify-stamp)'}
          </a>
        ) : (
          <a
            href="/verify-stamp"
            target="_blank"
            rel="noopener noreferrer"
            class="btn btn-ghost btn-sm"
            data-ecbyts-action="open-qr-verify-stamp"
          >
            Verificador local (.ecbt)
          </a>
        )}
        {props.compact && props.onOpenSealTab && (
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            data-ecbyts-action="open-full-seal-tab"
            onClick={props.onOpenSealTab}
          >
            Assinar com RT (opcional)
          </button>
        )}
      </div>

      {!isCloudRegistered && (
        <span
          data-ecbyts-local-qr-preview="true"
          style={{ fontSize: '0.73rem', color: '#cbd5e1', lineHeight: 1.35 }}
        >
          {effectiveRegistrationStatus === 'local_signed'
            ? 'Assinado localmente · valide com o arquivo .ecbt em /verify-stamp ou arquive no servidor com 2FA.'
            : 'Prévia local · publique/registre ou envie no Desafio Aberto para verificação pública.'}
        </span>
      )}

      {copyFeedback.length > 0 && (
        <span style={{ fontSize: '0.75rem', color: '#6ee7b7' }} role="status">
          {copyFeedback}
        </span>
      )}
      <p style={{ margin: 0, fontSize: '0.71rem', color: '#94a3b8', lineHeight: 1.35 }}>
        Autodeclaração ambiental de 1ª parte (ISO 14021 / ABNT NBR ISO 14021). O QR Code aponta para a
        verificação pública de integridade criptográfica do envelope <code>.ecbt v2</code> · não substitui
        licença ambiental nem responsabilidade técnica humana (ART/TRT/RRT/PE/CEng/RPGeo).
      </p>
    </div>
  );
}
