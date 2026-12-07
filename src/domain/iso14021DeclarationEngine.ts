// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-006).

import type {
  SnapshotEpistemicClass,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import {
  canonicalizeJsonDeterministic,
  constantTimeEqualStrings,
  sha256HexFromText,
} from './cryptoCanonicalCore.ts';
import { sha3_256Hex } from './custodyV2.ts';
import { hasSyntheticDemoContamination } from './universalCartridgeRuntime.ts';
import { resolveActiveCartridgeStack } from './universalDimensionalAndCartridgeCore.ts';
import {
  scanEu2024825VagueGreenClaims,
  scanForbiddenVocabulary,
} from './vocabularyGuardCore.ts';
import type { ForbiddenVocabularyCode } from './vocabularyGuardCore.ts';

export type AntiGreenwashViolationCode =
  | 'FORBIDDEN_SELF_ATTESTATION_LABEL'
  | 'EU_2024_825_VAGUE_GREEN_CLAIM'
  | 'FORBIDDEN_STANDARD_TERM_GRI'
  | 'FORBIDDEN_ENTITY_TERM_AESAS'
  | 'FORBIDDEN_FRAMEWORK_TERM_GHG_PROTOCOL';

export interface AntiGreenwashViolation {
  readonly code: AntiGreenwashViolationCode;
  readonly matchedFragment: string;
  readonly replacementHint: string;
}

export interface AntiGreenwashAuditResult {
  readonly ok: boolean;
  readonly violations: readonly AntiGreenwashViolation[];
}

export type UnSdgNumber =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17;

export interface SdgEvidenceLink {
  readonly sdgNumber: number;
  readonly targetCode?: string;
  readonly evidenceRef: string;
  readonly evidenceSha256?: string;
  readonly verified?: boolean;
}

export interface DeclarationRingsInput {
  readonly eisScore5: number;
  readonly vetoTriggered: boolean;
  readonly totalGridCells: number;
  readonly logicalShadowCells: number;
  readonly sdgEvidences: readonly SdgEvidenceLink[];
}

export interface DeclarationVisualRings {
  readonly eisRingPct: number;
  readonly eisVetoLocked: boolean;
  readonly spatialCoveragePct: number;
  readonly coveredGridCells: number;
  readonly totalGridCells: number;
  readonly logicalShadowCells: number;
  readonly sdgAlignmentCount: number;
  readonly sdgRingPct: number;
  readonly alignedSdgs: readonly UnSdgNumber[];
  readonly traceableSdgEvidence: readonly SdgEvidenceLink[];
}

export interface DeclarationDeclarant {
  readonly name: string;
  readonly council: string;
  readonly registrationCode: string;
  readonly documentRef?: string;
}

export interface Iso14021DeclarationBuildInput {
  readonly partitionId: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly claimText: string;
  readonly physicalSealingAllowed: boolean;
  readonly physicalSealingBlockReason?: string;
  readonly declarant: DeclarationDeclarant;
  readonly ringsInput: DeclarationRingsInput;
  readonly evidenceDigests?: readonly string[];
  readonly customWhatItProves?: readonly string[];
  readonly issuedAtIso?: string;
  readonly scopeBoundaryNote?: string;
  readonly snapshot?: TwinProjectSnapshot;
  readonly epistemicClass?: SnapshotEpistemicClass;
}

export interface DeclarationMachineSummary {
  readonly schemaVersion: 'ecbt.iso14021.declaration/1.0.0';
  readonly status: 'issued';
  readonly standard: 'ISO-14021-Self-Declared';
  readonly attestationParty: 'first_party_self_declaration';
  readonly isThirdPartyAccreditation: false;
  readonly declarationId: string;
  readonly partitionId: string;
  readonly projectId: string;
  readonly issuedAtIso: string;
  readonly physicalSealingAllowed: true;
  readonly antiGreenwashPassed: true;
  readonly eisRingPct: number;
  readonly eisVetoLocked: boolean;
  readonly spatialCoveragePct: number;
  readonly sdgAlignmentCount: number;
  readonly alignedSdgs: readonly UnSdgNumber[];
  readonly declarantRegistry: string;
  readonly sha256: string;
  readonly sha3_256: string;
  readonly verificationUrl: string;
  readonly summaryText: string;
}

export interface Iso14021PartitionDeclaration {
  readonly declarationId: string;
  readonly partitionId: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly standard: 'ISO-14021-Self-Declared';
  readonly canonicalization: 'rfc8785-jcs';
  readonly issuedAtIso: string;
  readonly claimText: string;
  readonly scopeBoundaryNote?: string;
  readonly evidenceDigests: readonly string[];
  readonly whatItProves: readonly string[];
  readonly whatItDoesNotProve: readonly string[];
  readonly rings: DeclarationVisualRings;
  readonly declarant: DeclarationDeclarant;
  readonly digests: {
    readonly 'sha-256': string;
    readonly 'sha3-256': string;
  };
  readonly qrVerificationPayload: string;
  readonly machineSummary: DeclarationMachineSummary;
}

export type DeclarationRefusalCode =
  | 'PHYSICAL_SEALING_BLOCKED'
  | 'SYNTHETIC_DEMO_CONTAMINATION'
  | 'CARTRIDGE_CONFLICT_ABSTAIN'
  | 'ANTI_GREENWASH_VIOLATION'
  | 'INVALID_DECLARANT'
  | 'INVALID_PARTITION_ID'
  | 'EMPTY_CLAIM_TEXT';

export interface Iso14021DeclarationRefusal {
  readonly ok: false;
  readonly refusalCodes: readonly DeclarationRefusalCode[];
  readonly reasons: readonly string[];
  readonly antiGreenwash: AntiGreenwashAuditResult;
  readonly physicalSealingAllowed: boolean;
  readonly machineSummary: {
    readonly schemaVersion: 'ecbt.iso14021.declaration/1.0.0';
    readonly status: 'refused';
    readonly standard: 'ISO-14021-Self-Declared';
    readonly partitionId: string;
    readonly refusalCodes: readonly DeclarationRefusalCode[];
    readonly violationCount: number;
    readonly physicalSealingAllowed: boolean;
    readonly nextAction: string;
  };
}

export interface Iso14021DeclarationIssued {
  readonly ok: true;
  readonly declaration: Iso14021PartitionDeclaration;
  readonly antiGreenwash: AntiGreenwashAuditResult;
}

export type Iso14021DeclarationBuildResult =
  | Iso14021DeclarationIssued
  | Iso14021DeclarationRefusal;

export interface DeclarationIntegrityAudit {
  readonly ok: boolean;
  readonly sha256Match: boolean;
  readonly sha3Match: boolean;
  readonly qrPayloadMatch: boolean;
  readonly antiGreenwashOk: boolean;
  readonly violations: readonly AntiGreenwashViolation[];
}

const VOCABULARY_CODE_TO_ANTI_GREENWASH: Readonly<
  Record<ForbiddenVocabularyCode, AntiGreenwashViolationCode>
> = Object.freeze({
  FORBIDDEN_TERM_ISO14021_CERTIFICATION: 'FORBIDDEN_SELF_ATTESTATION_LABEL',
  FORBIDDEN_TERM_GRI: 'FORBIDDEN_STANDARD_TERM_GRI',
  FORBIDDEN_TERM_AESAS: 'FORBIDDEN_ENTITY_TERM_AESAS',
  FORBIDDEN_TERM_GHG_PROTOCOL: 'FORBIDDEN_FRAMEWORK_TERM_GHG_PROTOCOL',
});

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

function isValidUnSdgNumber(value: number): value is UnSdgNumber {
  return Number.isInteger(value) && value >= 1 && value <= 17;
}

export function auditClaimAntiGreenwash(text: string): AntiGreenwashAuditResult {
  if (text.trim().length === 0) {
    return { ok: true, violations: [] };
  }

  const hits: { readonly index: number; readonly violation: AntiGreenwashViolation }[] = [];

  for (const vocabHit of scanForbiddenVocabulary(text)) {
    hits.push({
      index: vocabHit.index,
      violation: {
        code: VOCABULARY_CODE_TO_ANTI_GREENWASH[vocabHit.code],
        matchedFragment: vocabHit.matchedText,
        replacementHint: vocabHit.suggestedReplacement,
      },
    });
  }

  for (const vagueHit of scanEu2024825VagueGreenClaims(text)) {
    hits.push({
      index: vagueHit.index,
      violation: {
        code: vagueHit.code,
        matchedFragment: vagueHit.matchedText,
        replacementHint: vagueHit.suggestedReplacement,
      },
    });
  }

  hits.sort((a, b) => {
    if (a.index !== b.index) {
      return a.index - b.index;
    }
    return a.violation.code.localeCompare(b.violation.code);
  });

  const seenKeys = new Set<string>();
  const violations: AntiGreenwashViolation[] = [];
  for (const hit of hits) {
    const dedupeKey = `${hit.violation.code}::${hit.violation.matchedFragment.trim().toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) {
      continue;
    }
    seenKeys.add(dedupeKey);
    violations.push(hit.violation);
  }

  return {
    ok: violations.length === 0,
    violations,
  };
}

export function computeDeclarationRings(input: DeclarationRingsInput): DeclarationVisualRings {
  const eisVetoLocked = input.vetoTriggered === true;
  const clampedEis5 = clamp(input.eisScore5, 0, 5);
  const eisRingPct = eisVetoLocked ? 0 : round2((clampedEis5 / 5) * 100);

  const safeTotalCells =
    Number.isFinite(input.totalGridCells) && input.totalGridCells > 0
      ? Math.floor(input.totalGridCells)
      : 0;
  const safeShadowCells =
    safeTotalCells === 0
      ? 0
      : Math.floor(clamp(input.logicalShadowCells, 0, safeTotalCells));
  const coveredGridCells = Math.max(0, safeTotalCells - safeShadowCells);
  const spatialCoveragePct =
    safeTotalCells === 0 ? 0 : round2((coveredGridCells / safeTotalCells) * 100);

  const alignedSet = new Set<UnSdgNumber>();
  const traceableSdgEvidence: SdgEvidenceLink[] = [];

  for (const item of input.sdgEvidences) {
    if (!isValidUnSdgNumber(item.sdgNumber)) {
      continue;
    }
    const trimmedRef = item.evidenceRef.trim();
    if (trimmedRef.length === 0 || item.verified === false) {
      continue;
    }
    alignedSet.add(item.sdgNumber);

    const trimmedTarget = item.targetCode?.trim();
    const trimmedHash = item.evidenceSha256?.trim();
    const normalizedItem: {
      sdgNumber: number;
      evidenceRef: string;
      verified: boolean;
      targetCode?: string;
      evidenceSha256?: string;
    } = {
      sdgNumber: item.sdgNumber,
      evidenceRef: trimmedRef,
      verified: true,
    };
    if (trimmedTarget && trimmedTarget.length > 0) {
      normalizedItem.targetCode = trimmedTarget;
    }
    if (trimmedHash && trimmedHash.length > 0) {
      normalizedItem.evidenceSha256 = trimmedHash;
    }
    traceableSdgEvidence.push(normalizedItem);
  }

  const alignedSdgs = Array.from(alignedSet).sort((a, b) => a - b);
  const sdgAlignmentCount = alignedSdgs.length;
  const sdgRingPct = round2((sdgAlignmentCount / 17) * 100);

  return {
    eisRingPct,
    eisVetoLocked,
    spatialCoveragePct,
    coveredGridCells,
    totalGridCells: safeTotalCells,
    logicalShadowCells: safeShadowCells,
    sdgAlignmentCount,
    sdgRingPct,
    alignedSdgs,
    traceableSdgEvidence,
  };
}

interface CanonicalDeclarationCore {
  readonly claimText: string;
  readonly declarant: DeclarationDeclarant;
  readonly evidenceDigests: readonly string[];
  readonly issuedAtIso: string;
  readonly partitionId: string;
  readonly physicalSealingAllowed: true;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly rings: DeclarationVisualRings;
  readonly scopeBoundaryNote: string | null;
  readonly standard: 'ISO-14021-Self-Declared';
  readonly whatItDoesNotProve: readonly string[];
  readonly whatItProves: readonly string[];
}

function buildCanonicalCore(params: {
  readonly claimText: string;
  readonly declarant: DeclarationDeclarant;
  readonly evidenceDigests: readonly string[];
  readonly issuedAtIso: string;
  readonly partitionId: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly rings: DeclarationVisualRings;
  readonly scopeBoundaryNote: string | null;
  readonly whatItDoesNotProve: readonly string[];
  readonly whatItProves: readonly string[];
}): CanonicalDeclarationCore {
  return {
    claimText: params.claimText,
    declarant: params.declarant,
    evidenceDigests: params.evidenceDigests,
    issuedAtIso: params.issuedAtIso,
    partitionId: params.partitionId,
    physicalSealingAllowed: true,
    projectId: params.projectId,
    projectTitle: params.projectTitle,
    rings: params.rings,
    scopeBoundaryNote: params.scopeBoundaryNote,
    standard: 'ISO-14021-Self-Declared',
    whatItDoesNotProve: params.whatItDoesNotProve,
    whatItProves: params.whatItProves,
  };
}

function formatQrVerificationPayload(declarationId: string, sha256: string): string {
  return `/verify-stamp?id=${encodeURIComponent(declarationId)}&sha256=${encodeURIComponent(sha256)}`;
}

function normalizePartitionSlug(partitionId: string): string {
  const slug = partitionId
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  return slug.length > 0 ? slug : 'part';
}

export async function buildIso14021PartitionDeclaration(
  input: Iso14021DeclarationBuildInput,
): Promise<Iso14021DeclarationBuildResult> {
  const partitionId = input.partitionId.trim();
  const projectId = input.projectId.trim();
  const projectTitle = input.projectTitle.trim();
  const claimText = input.claimText.trim();
  const scopeBoundaryNote = input.scopeBoundaryNote?.trim();

  const declarantName = input.declarant.name.trim();
  const declarantCouncil = input.declarant.council.trim();
  const declarantRegistrationCode = input.declarant.registrationCode.trim();
  const declarantDocumentRef = input.declarant.documentRef?.trim();

  const customProves = (input.customWhatItProves ?? [])
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

  const auditTextSegments: string[] = [claimText, projectTitle];
  if (scopeBoundaryNote && scopeBoundaryNote.length > 0) {
    auditTextSegments.push(scopeBoundaryNote);
  }
  for (const item of customProves) {
    auditTextSegments.push(item);
  }
  const antiGreenwash = auditClaimAntiGreenwash(auditTextSegments.join('\n'));

  const refusalCodes: DeclarationRefusalCode[] = [];
  const reasons: string[] = [];

  if (partitionId.length === 0) {
    refusalCodes.push('INVALID_PARTITION_ID');
    reasons.push('Identificador de partição (partitionId) obrigatório para emissão da autodeclaração.');
  }

  if (claimText.length === 0) {
    refusalCodes.push('EMPTY_CLAIM_TEXT');
    reasons.push('Texto da alegação ambiental ISO 14021 (claimText) não pode ser vazio.');
  }

  if (
    declarantName.length === 0 ||
    declarantCouncil.length === 0 ||
    declarantRegistrationCode.length === 0
  ) {
    refusalCodes.push('INVALID_DECLARANT');
    reasons.push(
      'Declarante técnico incompleto: informe nome, conselho profissional (council) e número de registro (registrationCode).',
    );
  }

  let effectivePhysicalSealingAllowed = input.physicalSealingAllowed === true;

  if (input.snapshot !== undefined) {
    const contamination = hasSyntheticDemoContamination(input.snapshot);
    if (contamination.contaminated) {
      effectivePhysicalSealingAllowed = false;
      refusalCodes.push('SYNTHETIC_DEMO_CONTAMINATION');
      reasons.push(
        `INV-ORIG-008 bloqueou a emissão oficial ISO 14021 (SYNTHETIC_DEMO_CONTAMINATION): ${contamination.reasons.join(' | ')}`,
      );
    }
    if (
      Array.isArray(input.snapshot.activeCartridges) &&
      input.snapshot.activeCartridges.length > 0
    ) {
      const stack = resolveActiveCartridgeStack(
        input.snapshot.activeCartridges,
        input.snapshot.updatedAtIso,
      );
      if (stack.failClosedAbstain || stack.conflictDetected) {
        effectivePhysicalSealingAllowed = false;
        refusalCodes.push('CARTRIDGE_CONFLICT_ABSTAIN');
        reasons.push(
          `INV-CART-009 bloqueou a emissão oficial ISO 14021 (CARTRIDGE_CONFLICT_ABSTAIN): ${stack.conflicts.length} conflito(s) de cartucho ativo não resolvido(s).`,
        );
      }
    }
  } else if (input.epistemicClass === 'SANDBOX_DEMO') {
    effectivePhysicalSealingAllowed = false;
    refusalCodes.push('SYNTHETIC_DEMO_CONTAMINATION');
    reasons.push(
      'INV-ORIG-008 bloqueou a emissão oficial ISO 14021 (SYNTHETIC_DEMO_CONTAMINATION): projeto classificado como SANDBOX_DEMO.',
    );
  }

  if (!effectivePhysicalSealingAllowed) {
    refusalCodes.push('PHYSICAL_SEALING_BLOCKED');
    const blockDetail = input.physicalSealingBlockReason?.trim();
    reasons.push(
      blockDetail && blockDetail.length > 0
        ? `Selagem física bloqueada: ${blockDetail}`
        : 'Selagem física bloqueada (physicalSealingAllowed=false): regularize as invariantes físicas L1 antes de emitir a autodeclaração.',
    );
  }

  if (!antiGreenwash.ok) {
    refusalCodes.push('ANTI_GREENWASH_VIOLATION');
    const fragments = antiGreenwash.violations
      .map((v) => `${v.code}("${v.matchedFragment}")`)
      .join(', ');
    reasons.push(`Guarda anti-greenwash reprovou o texto da declaração: ${fragments}.`);
  }

  if (refusalCodes.length > 0) {
    const nextAction = refusalCodes.includes('SYNTHETIC_DEMO_CONTAMINATION')
      ? 'Remova todos os dados demonstrativos (stripDemoToCleanBlueprint) e substitua por medições reais de campo/laboratório antes de emitir a autodeclaração ISO 14021.'
      : refusalCodes.includes('CARTRIDGE_CONFLICT_ABSTAIN')
        ? 'Resolva o conflito de precedência nos cartuchos ativos (INV-CART-009) e tente novamente.'
        : refusalCodes.includes('PHYSICAL_SEALING_BLOCKED')
          ? 'Corrija as violações de integridade física para liberar physicalSealingAllowed=true e reenvie texto conforme ISO 14021.'
          : 'Remova os termos bloqueados pela guarda anti-greenwash seguindo replacementHint e reenvie a declaração.';
    return {
      ok: false,
      refusalCodes,
      reasons,
      antiGreenwash,
      physicalSealingAllowed: effectivePhysicalSealingAllowed,
      machineSummary: {
        schemaVersion: 'ecbt.iso14021.declaration/1.0.0',
        status: 'refused',
        standard: 'ISO-14021-Self-Declared',
        partitionId,
        refusalCodes,
        violationCount: antiGreenwash.violations.length,
        physicalSealingAllowed: effectivePhysicalSealingAllowed,
        nextAction,
      },
    };
  }

  const rings = computeDeclarationRings(input.ringsInput);
  const issuedAtIso = input.issuedAtIso?.trim() || new Date().toISOString();
  const evidenceDigests = (input.evidenceDigests ?? [])
    .map((digest) => digest.trim())
    .filter((digest) => digest.length > 0);

  const declarant: DeclarationDeclarant =
    declarantDocumentRef && declarantDocumentRef.length > 0
      ? {
          name: declarantName,
          council: declarantCouncil,
          registrationCode: declarantRegistrationCode,
          documentRef: declarantDocumentRef,
        }
      : {
          name: declarantName,
          council: declarantCouncil,
          registrationCode: declarantRegistrationCode,
        };

  const docSuffix = declarant.documentRef ? `, ref. ${declarant.documentRef}` : '';
  const clampedEis5 = round2(clamp(input.ringsInput.eisScore5, 0, 5));
  const eisNote = rings.eisVetoLocked
    ? 'travado em 0% por veto não compensatório 3CTA+T'
    : `derivado de EIS ${clampedEis5}/5`;
  const sdgListSuffix =
    rings.alignedSdgs.length > 0
      ? ` (${rings.alignedSdgs.map((n) => `ODS ${n}`).join(', ')})`
      : '';

  const whatItProves: string[] = [
    `Autodeclaração Ambiental de primeira parte (ABNT NBR ISO 14021) para a partição "${partitionId}" do projeto "${projectTitle}" (${projectId}): ${claimText}`,
    `Responsabilidade técnica declarada por ${declarant.name} (${declarant.council} ${declarant.registrationCode}${docSuffix}).`,
    'Envelope canônico RFC 8785 (JCS) selado após aprovação da guarda anti-greenwash (Diretiva UE 2024/825) e liberação física da partição (physicalSealingAllowed=true), protegido por duplo digest criptográfico SHA-256 e SHA3-256.',
    `Anéis verificáveis na emissão: EIS ${rings.eisRingPct}% (${eisNote}), cobertura espacial ${rings.spatialCoveragePct}% (${rings.coveredGridCells}/${rings.totalGridCells} células fora da Zona de Sombra Lógica) e ${rings.sdgAlignmentCount}/17 ODS da ONU com evidência rastreável${sdgListSuffix}.`,
  ];

  if (scopeBoundaryNote && scopeBoundaryNote.length > 0) {
    whatItProves.push(`Fronteira de escopo declarada: ${scopeBoundaryNote}`);
  }
  if (evidenceDigests.length > 0) {
    whatItProves.push(
      `Vínculo rastreável a ${evidenceDigests.length} resumo(s) criptográfico(s) de evidência primária.`,
    );
  }
  for (const item of customProves) {
    whatItProves.push(item);
  }

  const whatItDoesNotProve: readonly string[] = [
    'NÃO constitui acreditação de terceira parte, auditoria externa independente ou selo emitido por organismo acreditado (ISO/IEC 17065 / ISO 14024); trata-se exclusivamente de Autodeclaração Ambiental de primeira parte conforme ABNT NBR ISO 14021.',
    'NÃO substitui licenças ambientais, pareceres técnicos ou atos administrativos de órgãos reguladores competentes, nem dispensa ensaios em laboratórios acreditados (ISO/IEC 17025).',
    `NÃO extrapola conclusões para células em Zona de Sombra Lógica (${rings.logicalShadowCells}/${rings.totalGridCells} células sem suporte amostral) nem para partições distintas de "${partitionId}".`,
    `NÃO representa promessa perpétua nem alegação ambiental absoluta sem evidência; reflete estritamente o conjunto documental registrado em ${issuedAtIso}.`,
  ];

  const normalizedScopeBoundary =
    scopeBoundaryNote && scopeBoundaryNote.length > 0 ? scopeBoundaryNote : null;

  const canonicalCore = buildCanonicalCore({
    claimText,
    declarant,
    evidenceDigests,
    issuedAtIso,
    partitionId,
    projectId,
    projectTitle,
    rings,
    scopeBoundaryNote: normalizedScopeBoundary,
    whatItDoesNotProve,
    whatItProves,
  });

  const canonicalJson = canonicalizeJsonDeterministic(canonicalCore);
  const sha256 = await sha256HexFromText(canonicalJson);
  const sha3_256 = sha3_256Hex(canonicalJson);

  const declarationId = `iso14021-${normalizePartitionSlug(partitionId)}-${sha256.slice(0, 16)}`;
  const qrVerificationPayload = formatQrVerificationPayload(declarationId, sha256);
  const declarantRegistry = `${declarant.council}:${declarant.registrationCode}`;

  const machineSummary: DeclarationMachineSummary = {
    schemaVersion: 'ecbt.iso14021.declaration/1.0.0',
    status: 'issued',
    standard: 'ISO-14021-Self-Declared',
    attestationParty: 'first_party_self_declaration',
    isThirdPartyAccreditation: false,
    declarationId,
    partitionId,
    projectId,
    issuedAtIso,
    physicalSealingAllowed: true,
    antiGreenwashPassed: true,
    eisRingPct: rings.eisRingPct,
    eisVetoLocked: rings.eisVetoLocked,
    spatialCoveragePct: rings.spatialCoveragePct,
    sdgAlignmentCount: rings.sdgAlignmentCount,
    alignedSdgs: rings.alignedSdgs,
    declarantRegistry,
    sha256,
    sha3_256,
    verificationUrl: qrVerificationPayload,
    summaryText: `ISO-14021 first-party self-declaration ${declarationId} for partition ${partitionId}: EIS ${rings.eisRingPct}%${rings.eisVetoLocked ? ' (veto-locked)' : ''}, spatial coverage ${rings.spatialCoveragePct}%, ${rings.sdgAlignmentCount}/17 traceable UN SDGs; NOT third-party accreditation.`,
  };

  const declarationBase: Omit<Iso14021PartitionDeclaration, 'scopeBoundaryNote'> = {
    declarationId,
    partitionId,
    projectId,
    projectTitle,
    standard: 'ISO-14021-Self-Declared',
    canonicalization: 'rfc8785-jcs',
    issuedAtIso,
    claimText,
    evidenceDigests,
    whatItProves,
    whatItDoesNotProve,
    rings,
    declarant,
    digests: {
      'sha-256': sha256,
      'sha3-256': sha3_256,
    },
    qrVerificationPayload,
    machineSummary,
  };

  const declaration: Iso14021PartitionDeclaration =
    normalizedScopeBoundary !== null
      ? { ...declarationBase, scopeBoundaryNote: normalizedScopeBoundary }
      : declarationBase;

  return {
    ok: true,
    declaration,
    antiGreenwash,
  };
}

export async function verifyIso14021DeclarationIntegrity(
  declaration: Iso14021PartitionDeclaration,
): Promise<DeclarationIntegrityAudit> {
  const scopeBoundary =
    declaration.scopeBoundaryNote && declaration.scopeBoundaryNote.trim().length > 0
      ? declaration.scopeBoundaryNote
      : null;

  const canonicalCore = buildCanonicalCore({
    claimText: declaration.claimText,
    declarant: declaration.declarant,
    evidenceDigests: declaration.evidenceDigests,
    issuedAtIso: declaration.issuedAtIso,
    partitionId: declaration.partitionId,
    projectId: declaration.projectId,
    projectTitle: declaration.projectTitle,
    rings: declaration.rings,
    scopeBoundaryNote: scopeBoundary,
    whatItDoesNotProve: declaration.whatItDoesNotProve,
    whatItProves: declaration.whatItProves,
  });

  const canonicalJson = canonicalizeJsonDeterministic(canonicalCore);
  const expectedSha256 = await sha256HexFromText(canonicalJson);
  const expectedSha3 = sha3_256Hex(canonicalJson);
  const expectedQr = formatQrVerificationPayload(declaration.declarationId, expectedSha256);

  const sha256Match = constantTimeEqualStrings(expectedSha256, declaration.digests['sha-256']);
  const sha3Match = constantTimeEqualStrings(expectedSha3, declaration.digests['sha3-256']);
  const qrPayloadMatch = expectedQr === declaration.qrVerificationPayload;

  const auditCorpus = [
    declaration.claimText,
    declaration.projectTitle,
    declaration.scopeBoundaryNote ?? '',
    ...declaration.whatItProves,
    ...declaration.whatItDoesNotProve,
  ].join('\n');
  const antiGreenwash = auditClaimAntiGreenwash(auditCorpus);

  return {
    ok:
      declaration.standard === 'ISO-14021-Self-Declared' &&
      sha256Match &&
      sha3Match &&
      qrPayloadMatch &&
      antiGreenwash.ok,
    sha256Match,
    sha3Match,
    qrPayloadMatch,
    antiGreenwashOk: antiGreenwash.ok,
    violations: antiGreenwash.violations,
  };
}
