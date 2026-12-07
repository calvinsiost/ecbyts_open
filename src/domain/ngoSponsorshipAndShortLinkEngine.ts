// AGPL-3.0-only — Clean-room Verified Environmental Open-Source ONGs, Marketplace Reputation Weighting,
// Corporate Sponsorship Compliance & `/k/:code` Short Share Links + QR Spec Engine (AT-137).
// Pure browser + Node 22 TypeScript (runtime-agnostic, uses globalThis WebCrypto only).

import {
  isSha256Hex64,
  sha256HexFromCanonicalJson,
} from './cryptoCanonicalCore.ts';
import {
  encodeQrMatrix,
  QR_DEFAULT_QUIET_ZONE,
  renderQrCodeSvg,
} from './qrCodeIso18004Encoder.ts';
import {
  scanEu2024825VagueGreenClaims,
  scanForbiddenVocabulary,
} from './vocabularyGuardCore.ts';

export const NGO_SPONSORSHIP_SHORTLINK_SCHEMA_VERSION =
  'ecbyts.ngo-sponsorship-shortlink/1.0.0' as const;

export const SHORT_LINK_CODE_LENGTH = 8 as const;
export const SHORT_LINK_PATH_PREFIX = '/k/' as const;
export const DEFAULT_SHORT_LINK_ORIGIN = 'https://ecbyts.com' as const;
export const SHORT_LINK_MAX_TITLE_LENGTH = 160 as const;
export const SHORT_LINK_MAX_BRANCH_LENGTH = 64 as const;
export const SHORT_LINK_MAX_TAG_LENGTH = 64 as const;
export const DEFAULT_SHORT_LINK_STORE_MAX_ENTRIES = 10_000 as const;

export const NGO_OPEN_SOURCE_SOFTWARE_MULTIPLIER_BPS = 15000 as const; // 1.50x priority for ONGs building open-source environmental software
export const NGO_HIGH_REPUTATION_MARKETPLACE_MULTIPLIER_BPS = 14000 as const; // 1.40x for high-reputation Marketplace contributors (score >= 80)
export const NGO_STANDARD_MARKETPLACE_MULTIPLIER_BPS = 11500 as const; // 1.15x for verified Marketplace contributors (score 50..79)
export const NGO_HELPS_ECBYTS_MULTIPLIER_BPS = 12500 as const; // 1.25x for ONGs actively helping the Ecbyts open-source ecosystem
export const NGO_BPS_BASE = 10000 as const;

export const CANONICAL_SPONSORSHIP_SPLIT_BPS = Object.freeze({
  dataModelersBps: 8000,
  openSourceOriginatorsBps: 1500,
  verifiedNgosBps: 500,
  ecbytsPlatformFeeBps: 0,
});

export type OpenSourceDeliverableLicense =
  | 'AGPL-3.0-only'
  | 'CC-BY-4.0'
  | 'CC0-1.0'
  | 'MIT';

export type NgoPriorityTier =
  | 'platinum_oss_marketplace_partner'
  | 'gold_open_source_env_builder'
  | 'silver_verified_contributor'
  | 'ineligible';

export interface EnvironmentalNgoProfile {
  readonly ngoId: string;
  readonly legalName: string;
  readonly cnpjOrRegistryId: string;
  readonly countryCode: string;
  readonly verifiedNonProfitStatus: boolean;
  readonly transparencyAttestationSha256: string;
  readonly developsOpenSourceEnvSoftware: boolean;
  readonly activeOpenSourceReposCount: number;
  readonly openSourceMaintainedArtifactsCount: number;
  readonly openSourceEnvironmentalImpactScore: number; // 0..100
  readonly helpsEcbytsEcosystem: boolean;
  readonly marketplaceReputationScore: number; // 0..100
  readonly marketplaceVerifiedContributionsCount: number;
  readonly suspended?: boolean;
  readonly isDemoFixture?: boolean;
}

export interface NgoWeightingOptions {
  readonly rejectPlaceholderAttestations?: boolean;
  readonly rejectDemoFixtures?: boolean;
}

export interface NgoWeightBreakdown {
  readonly baseImpactPoints: number;
  readonly maintainedArtifactsBonusPoints: number;
  readonly openSourceSoftwareMultiplierBps: number;
  readonly marketplaceReputationMultiplierBps: number;
  readonly ecbytsEcosystemMultiplierBps: number;
}

export interface NgoWeightedEntry {
  readonly ngoId: string;
  readonly legalName: string;
  readonly tier: NgoPriorityTier;
  readonly weightUnits: number;
  readonly shareRatioPct: number;
  readonly developsOpenSourceEnvSoftware: boolean;
  readonly helpsEcbytsEcosystem: boolean;
  readonly marketplaceReputationScore: number;
  readonly breakdown: NgoWeightBreakdown;
}

export interface NgoIneligibleRecord {
  readonly ngoId: string;
  readonly legalName: string;
  readonly reasons: readonly string[];
}

export interface NgoWeightingReport {
  readonly schemaVersion: typeof NGO_SPONSORSHIP_SHORTLINK_SCHEMA_VERSION;
  readonly eligibleCount: number;
  readonly ineligibleCount: number;
  readonly totalWeightUnits: number;
  readonly eligibleNgos: readonly NgoWeightedEntry[];
  readonly ineligibleNgos: readonly NgoIneligibleRecord[];
}

export interface SponsorshipPledge {
  readonly pledgeId: string;
  readonly sponsorOrgName: string;
  readonly sponsorCnpjOrTaxId: string;
  readonly sponsorCountryCode: string;
  readonly bountyRequestId: string;
  readonly pledgedAmountCents: number;
  readonly currency: 'BRL';
  readonly deliverablesOpenLicense: OpenSourceDeliverableLicense;
  readonly blindTechnicalRtEvaluation: boolean;
  readonly meritBasedOnlyNoChanceOrLottery: boolean;
  readonly ecbytsPlatformFeeBps: number;
  readonly splitBps: {
    readonly dataModelersBps: number;
    readonly openSourceOriginatorsBps: number;
    readonly verifiedNgosBps: number;
  };
  readonly publicChallengeNoticeUrl?: string;
  readonly contractSignedAtIso: string;
  readonly sponsorDisclaimerAccepted: boolean;
  readonly marketingClaimText?: string;
}

export type SponsorshipComplianceErrorCode =
  | 'SPONSOR_INVALID_AMOUNT'
  | 'SPONSOR_INVALID_TAX_ID'
  | 'SPONSOR_ALEATORY_OR_LOTTERY_FORBIDDEN'
  | 'SPONSOR_BLIND_RT_EVALUATION_REQUIRED'
  | 'SPONSOR_NON_ZERO_ECBYTS_FEE_FORBIDDEN'
  | 'SPONSOR_INVALID_CANONICAL_SPLIT'
  | 'SPONSOR_OPEN_LICENSE_REQUIRED'
  | 'SPONSOR_DISCLAIMER_REQUIRED'
  | 'SPONSOR_FORBIDDEN_VOCABULARY'
  | 'SPONSOR_VAGUE_GREENWASHING_CLAIM';

export interface SponsorshipComplianceViolation {
  readonly code: SponsorshipComplianceErrorCode;
  readonly message: string;
}

export interface SponsorshipComplianceReport {
  readonly schemaVersion: typeof NGO_SPONSORSHIP_SHORTLINK_SCHEMA_VERSION;
  readonly ok: boolean;
  readonly pledgeId: string;
  readonly legalClassificationPtBr: string;
  readonly violations: readonly SponsorshipComplianceViolation[];
  readonly complianceReceiptSha256: string | null;
}

export type EcbtShortLinkScope =
  | 'readonly_3d_viewer'
  | 'readonly_audit_bundle'
  | 'readonly_verify_seal';

export interface EcbtShortLinkRecord {
  readonly code: string;
  readonly shortPath: string;
  readonly snapshotSha256: string;
  readonly branch?: string;
  readonly tag?: string;
  readonly scope: EcbtShortLinkScope;
  readonly createdAtIso: string;
  readonly expiresAtIso?: string;
  readonly revoked: boolean;
  readonly title?: string;
  readonly recordDigestSha256: string;
}

export interface EcbtShortLinkRegistry {
  readonly schemaVersion: typeof NGO_SPONSORSHIP_SHORTLINK_SCHEMA_VERSION;
  readonly byCode: Readonly<Record<string, EcbtShortLinkRecord>>;
}

export interface EcbtShortLinkStore {
  readonly schemaVersion: typeof NGO_SPONSORSHIP_SHORTLINK_SCHEMA_VERSION;
  readonly byCode: Map<string, EcbtShortLinkRecord>;
  readonly maxEntries: number;
  readonly serverSalt?: string;
}

export interface RegisterShortLinkParams {
  readonly snapshotSha256: string;
  readonly branch?: string;
  readonly tag?: string;
  readonly scope?: EcbtShortLinkScope;
  readonly createdAtIso: string;
  readonly expiresAtIso?: string;
  readonly title?: string;
  readonly salt?: string;
  readonly serverSalt?: string;
}

export type EcbtShortLinkResolution =
  | Readonly<{
      readonly ok: true;
      readonly status: 'active';
      readonly record: EcbtShortLinkRecord;
    }>
  | Readonly<{
      readonly ok: false;
      readonly status: 'invalid_code' | 'not_found' | 'expired' | 'revoked';
      readonly reason: string;
    }>;

export interface EcbtShareQrSpec {
  readonly code: string;
  readonly shortPath: string;
  readonly shareUrl: string;
  readonly snapshotSha256: string;
  readonly scope: EcbtShortLinkScope;
  readonly gridSize: number;
  readonly quietZone: number;
  readonly viewBoxSize: number;
  readonly sizePx: number;
  readonly ariaLabel: string;
  readonly modules: readonly (readonly boolean[])[];
  readonly svgMarkup: string;
}

const BASE62_ALPHABET =
  '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const SHORT_CODE_RE = /^[0-9A-Za-z]{8}$/;
const ALLOWED_LICENSES_SET: ReadonlySet<string> = new Set<OpenSourceDeliverableLicense>([
  'AGPL-3.0-only',
  'CC-BY-4.0',
  'CC0-1.0',
  'MIT',
]);

const QR_DEFAULT_SIZE_PX = 180;
const QR_MIN_SIZE_PX = 64;
const QR_MAX_SIZE_PX = 1024;

function compareAscii(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Clean-room Modulo-11 verification for Brazilian 14-digit CNPJ numbers.
 */
export function isValidBrazilianCnpj(rawCnpj: string): boolean {
  const digits = rawCnpj.replace(/\D/g, '');
  if (digits.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(digits)) return false;

  const calcDigit = (sliceLen: number, weights: readonly number[]): number => {
    let sum = 0;
    for (let i = 0; i < sliceLen; i += 1) {
      const d = digits.charCodeAt(i) - 48;
      const w = weights[i] ?? 0;
      sum += d * w;
    }
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };

  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  const d1 = calcDigit(12, w1);
  const d2 = calcDigit(13, w2);
  return (
    d1 === digits.charCodeAt(12) - 48 &&
    d2 === digits.charCodeAt(13) - 48
  );
}

function validateRegistryIdentifier(countryCode: string, registryId: string): boolean {
  const trimmedCountry = countryCode.trim().toUpperCase();
  const trimmedId = registryId.trim();
  if (trimmedCountry.length !== 2 || trimmedId.length < 4) return false;
  if (trimmedCountry === 'BR') {
    return isValidBrazilianCnpj(trimmedId);
  }
  return /^[A-Za-z0-9._/-]{4,64}$/.test(trimmedId);
}

export function isPlaceholderTransparencyAttestationSha256(rawHash: string): boolean {
  const normalized = rawHash.trim().toLowerCase();
  if (!isSha256Hex64(normalized)) {
    return true;
  }
  if (/^([0-9a-f])\1{63}$/.test(normalized)) {
    return true;
  }
  if (
    normalized === '0123456789abcdef'.repeat(4) ||
    normalized === 'fedcba9876543210'.repeat(4)
  ) {
    return true;
  }
  return false;
}

/**
 * Explicitly segregated dev/test NGO fixtures using documentation-only non-BR
 * registry codes (`DEMO-NGO-*`) and zero valid Brazilian CNPJs or repeated
 * synthetic `a*64`/`b*64` digests. Never seeded automatically in production.
 */
export function createExplicitDevDemoNgoFixtures(options: {
  readonly allowDevDemoSeed: boolean;
}): readonly EnvironmentalNgoProfile[] {
  if (options.allowDevDemoSeed !== true) {
    return Object.freeze([]);
  }
  return Object.freeze([
    Object.freeze({
      ngoId: 'demo-ngo-open-watersheds',
      legalName: 'Demo Open Watersheds Collective [DEV/TEST FIXTURE]',
      cnpjOrRegistryId: 'DEMO-NGO-0001',
      countryCode: 'XX',
      verifiedNonProfitStatus: true,
      transparencyAttestationSha256:
        '7c9e2b4a8f10d3e56a41b8c20f9e73d14a6c58b2e0f391a4d7c6b8e2051f49a3',
      developsOpenSourceEnvSoftware: true,
      activeOpenSourceReposCount: 9,
      openSourceMaintainedArtifactsCount: 14,
      openSourceEnvironmentalImpactScore: 95,
      helpsEcbytsEcosystem: true,
      marketplaceReputationScore: 94,
      marketplaceVerifiedContributionsCount: 12,
      isDemoFixture: true,
    }),
    Object.freeze({
      ngoId: 'demo-ngo-open-soils',
      legalName: 'Demo Open Soil Remediation Network [DEV/TEST FIXTURE]',
      cnpjOrRegistryId: 'DEMO-NGO-0002',
      countryCode: 'XX',
      verifiedNonProfitStatus: true,
      transparencyAttestationSha256:
        '3e81f4d9a20c7b65d18e4f90a3b72c5e6d10a8f4c92b7e53a1d6f804c2e9b715',
      developsOpenSourceEnvSoftware: true,
      activeOpenSourceReposCount: 6,
      openSourceMaintainedArtifactsCount: 10,
      openSourceEnvironmentalImpactScore: 88,
      helpsEcbytsEcosystem: true,
      marketplaceReputationScore: 86,
      marketplaceVerifiedContributionsCount: 8,
      isDemoFixture: true,
    }),
  ]);
}

export function computeNgoProportionalWeights(
  profiles: readonly EnvironmentalNgoProfile[],
  options?: NgoWeightingOptions,
): NgoWeightingReport {
  const eligibleDraft: {
    readonly profile: EnvironmentalNgoProfile;
    readonly tier: NgoPriorityTier;
    readonly weightUnits: number;
    readonly breakdown: NgoWeightBreakdown;
  }[] = [];
  const ineligibleNgos: NgoIneligibleRecord[] = [];
  const seenIds = new Set<string>();

  for (const profile of profiles) {
    const ngoId = profile.ngoId.trim();
    const legalName = profile.legalName.trim();
    const reasons: string[] = [];

    if (ngoId.length === 0 || legalName.length === 0) {
      reasons.push('Identificador e razão social da ONG são obrigatórios.');
    }
    if (seenIds.has(ngoId)) {
      reasons.push(`ONG duplicada na rodada de apuração (${ngoId}).`);
    }
    if (profile.suspended === true) {
      reasons.push('ONG temporariamente suspensa na auditoria de governança.');
    }
    if (options?.rejectDemoFixtures === true && profile.isDemoFixture === true) {
      reasons.push('Perfil demo de desenvolvimento vedado no registro de produção.');
    }
    if (!profile.verifiedNonProfitStatus) {
      reasons.push('Status sem fins lucrativos não verificado.');
    }
    if (!validateRegistryIdentifier(profile.countryCode, profile.cnpjOrRegistryId)) {
      reasons.push('CNPJ brasileiro ou registro sem fins lucrativos inválido.');
    }
    if (!isSha256Hex64(profile.transparencyAttestationSha256)) {
      reasons.push('Hash SHA-256 do atestado público de transparência inválido ou ausente.');
    } else if (
      options?.rejectPlaceholderAttestations === true &&
      isPlaceholderTransparencyAttestationSha256(profile.transparencyAttestationSha256)
    ) {
      reasons.push('Hash SHA-256 sintético/placeholder do atestado de transparência rejeitado em produção.');
    }

    const impactScore = Number.isFinite(profile.openSourceEnvironmentalImpactScore)
      ? Math.max(0, Math.min(100, Math.round(profile.openSourceEnvironmentalImpactScore)))
      : 0;
    const marketRepScore = Number.isFinite(profile.marketplaceReputationScore)
      ? Math.max(0, Math.min(100, Math.round(profile.marketplaceReputationScore)))
      : 0;
    const reposCount = Math.max(0, Math.min(20, Math.floor(profile.activeOpenSourceReposCount || 0)));
    const artifactsCount = Math.max(
      0,
      Math.min(50, Math.floor(profile.openSourceMaintainedArtifactsCount || 0)),
    );
    const marketContribsCount = Math.max(
      0,
      Math.min(50, Math.floor(profile.marketplaceVerifiedContributionsCount || 0)),
    );

    if (impactScore <= 0 && marketContribsCount <= 0) {
      reasons.push('Necessário impacto ambiental open-source mensurável ou contribuições verificadas no Marketplace.');
    }

    if (reasons.length > 0) {
      ineligibleNgos.push(
        Object.freeze({
          ngoId: ngoId || '(sem-id)',
          legalName: legalName || '(sem-nome)',
          reasons: Object.freeze(reasons),
        }),
      );
      continue;
    }

    seenIds.add(ngoId);

    const baseImpactPoints = Math.max(50, impactScore * 10);
    const maintainedArtifactsBonusPoints =
      (profile.developsOpenSourceEnvSoftware ? reposCount * 15 + artifactsCount * 10 : artifactsCount * 4) +
      (profile.helpsEcbytsEcosystem ? marketContribsCount * 12 : marketContribsCount * 5);

    const openSourceSoftwareMultiplierBps = profile.developsOpenSourceEnvSoftware
      ? NGO_OPEN_SOURCE_SOFTWARE_MULTIPLIER_BPS
      : NGO_BPS_BASE;

    const marketplaceReputationMultiplierBps =
      marketRepScore >= 80 && marketContribsCount > 0
        ? NGO_HIGH_REPUTATION_MARKETPLACE_MULTIPLIER_BPS
        : marketRepScore >= 50 && marketContribsCount > 0
          ? NGO_STANDARD_MARKETPLACE_MULTIPLIER_BPS
          : NGO_BPS_BASE;

    const ecbytsEcosystemMultiplierBps = profile.helpsEcbytsEcosystem
      ? NGO_HELPS_ECBYTS_MULTIPLIER_BPS
      : NGO_BPS_BASE;

    // Exact BigInt scaled rounding: (rawPoints * mult1 * mult2 * mult3 + halfDenom) / denom
    const rawPointsBig = BigInt(baseImpactPoints + maintainedArtifactsBonusPoints);
    const numerator =
      rawPointsBig *
      BigInt(openSourceSoftwareMultiplierBps) *
      BigInt(marketplaceReputationMultiplierBps) *
      BigInt(ecbytsEcosystemMultiplierBps);
    const denom = BigInt(NGO_BPS_BASE) * BigInt(NGO_BPS_BASE) * BigInt(NGO_BPS_BASE);
    const weightUnitsBig = (numerator + denom / 2n) / denom;
    const weightUnits = Math.max(1, Number(weightUnitsBig));

    const tier: NgoPriorityTier =
      profile.developsOpenSourceEnvSoftware &&
      profile.helpsEcbytsEcosystem &&
      marketRepScore >= 80 &&
      marketContribsCount > 0
        ? 'platinum_oss_marketplace_partner'
        : profile.developsOpenSourceEnvSoftware
          ? 'gold_open_source_env_builder'
          : 'silver_verified_contributor';

    eligibleDraft.push({
      profile,
      tier,
      weightUnits,
      breakdown: Object.freeze({
        baseImpactPoints,
        maintainedArtifactsBonusPoints,
        openSourceSoftwareMultiplierBps,
        marketplaceReputationMultiplierBps,
        ecbytsEcosystemMultiplierBps,
      }),
    });
  }

  eligibleDraft.sort((a, b) => {
    if (b.weightUnits !== a.weightUnits) return b.weightUnits - a.weightUnits;
    return compareAscii(a.profile.ngoId, b.profile.ngoId);
  });

  const totalWeightUnits = eligibleDraft.reduce((acc, item) => acc + item.weightUnits, 0);

  const eligibleNgos: readonly NgoWeightedEntry[] = Object.freeze(
    eligibleDraft.map((item) =>
      Object.freeze({
        ngoId: item.profile.ngoId.trim(),
        legalName: item.profile.legalName.trim(),
        tier: item.tier,
        weightUnits: item.weightUnits,
        shareRatioPct:
          totalWeightUnits > 0
            ? Math.round((item.weightUnits / totalWeightUnits) * 10000) / 100
            : 0,
        developsOpenSourceEnvSoftware: item.profile.developsOpenSourceEnvSoftware,
        helpsEcbytsEcosystem: item.profile.helpsEcbytsEcosystem,
        marketplaceReputationScore: Math.max(
          0,
          Math.min(100, Math.round(item.profile.marketplaceReputationScore)),
        ),
        breakdown: item.breakdown,
      }),
    ),
  );

  return Object.freeze({
    schemaVersion: NGO_SPONSORSHIP_SHORTLINK_SCHEMA_VERSION,
    eligibleCount: eligibleNgos.length,
    ineligibleCount: ineligibleNgos.length,
    totalWeightUnits,
    eligibleNgos,
    ineligibleNgos: Object.freeze(ineligibleNgos),
  });
}

export async function validateSponsorshipCompliance(
  pledge: SponsorshipPledge,
): Promise<SponsorshipComplianceReport> {
  const violations: SponsorshipComplianceViolation[] = [];

  if (!Number.isSafeInteger(pledge.pledgedAmountCents) || pledge.pledgedAmountCents <= 0) {
    violations.push(
      Object.freeze({
        code: 'SPONSOR_INVALID_AMOUNT',
        message: 'Valor patrocinado (pledgedAmountCents) deve ser inteiro positivo em centavos de BRL.',
      }),
    );
  }

  if (
    pledge.sponsorOrgName.trim().length < 2 ||
    !validateRegistryIdentifier(pledge.sponsorCountryCode, pledge.sponsorCnpjOrTaxId)
  ) {
    violations.push(
      Object.freeze({
        code: 'SPONSOR_INVALID_TAX_ID',
        message: 'Razão social e CNPJ / identificação fiscal válidos do patrocinador são obrigatórios.',
      }),
    );
  }

  if (!pledge.meritBasedOnlyNoChanceOrLottery) {
    violations.push(
      Object.freeze({
        code: 'SPONSOR_ALEATORY_OR_LOTTERY_FORBIDDEN',
        message:
          'Modalidade proibida: desafios patrocinados devem ser 100% baseados em mérito técnico objetivo (vedado sorteio, rifa ou componente aleatório).',
      }),
    );
  }

  if (!pledge.blindTechnicalRtEvaluation) {
    violations.push(
      Object.freeze({
        code: 'SPONSOR_BLIND_RT_EVALUATION_REQUIRED',
        message: 'Avaliação técnica cega por Responsável Técnico habilitado (RT) é obrigatória.',
      }),
    );
  }

  if (pledge.ecbytsPlatformFeeBps !== 0) {
    violations.push(
      Object.freeze({
        code: 'SPONSOR_NON_ZERO_ECBYTS_FEE_FORBIDDEN',
        message:
          'A taxa da plataforma Ecbyts sobre o prêmio patrocinado deve ser estritamente 0% (0 bps).',
      }),
    );
  }

  const splitSum =
    pledge.splitBps.dataModelersBps +
    pledge.splitBps.openSourceOriginatorsBps +
    pledge.splitBps.verifiedNgosBps;
  if (
    splitSum !== 10000 ||
    pledge.splitBps.dataModelersBps !== CANONICAL_SPONSORSHIP_SPLIT_BPS.dataModelersBps ||
    pledge.splitBps.openSourceOriginatorsBps !==
      CANONICAL_SPONSORSHIP_SPLIT_BPS.openSourceOriginatorsBps ||
    pledge.splitBps.verifiedNgosBps !== CANONICAL_SPONSORSHIP_SPLIT_BPS.verifiedNgosBps
  ) {
    violations.push(
      Object.freeze({
        code: 'SPONSOR_INVALID_CANONICAL_SPLIT',
        message:
          'O rateio do prêmio patrocinado deve respeitar exatamente 80% Data Modelers / 15% Originadores Open-Source / 5% ONGs Ambientais Open-Source (0% taxa Ecbyts).',
      }),
    );
  }

  if (!ALLOWED_LICENSES_SET.has(pledge.deliverablesOpenLicense)) {
    violations.push(
      Object.freeze({
        code: 'SPONSOR_OPEN_LICENSE_REQUIRED',
        message: 'O desafio patrocinado deve adotar licença aberta aprovada (AGPL-3.0-only, CC-BY-4.0, CC0-1.0 ou MIT).',
      }),
    );
  }

  if (!pledge.sponsorDisclaimerAccepted) {
    violations.push(
      Object.freeze({
        code: 'SPONSOR_DISCLAIMER_REQUIRED',
        message:
          'O patrocinador deve aceitar a cláusula de escopo ISO 14021 (primeira parte) e responsabilidade técnica legal ART/TRT/RRT.',
      }),
    );
  }

  if (pledge.marketingClaimText !== undefined && pledge.marketingClaimText.trim().length > 0) {
    const vocabHits = scanForbiddenVocabulary(pledge.marketingClaimText);
    if (vocabHits.length > 0) {
      violations.push(
        Object.freeze({
          code: 'SPONSOR_FORBIDDEN_VOCABULARY',
          message: `Texto de divulgação contém vocabulário normativo bloqueado (${vocabHits.map((h) => h.code).join(', ')}).`,
        }),
      );
    }
    const vagueHits = scanEu2024825VagueGreenClaims(pledge.marketingClaimText);
    if (vagueHits.length > 0) {
      violations.push(
        Object.freeze({
          code: 'SPONSOR_VAGUE_GREENWASHING_CLAIM',
          message: `Texto de divulgação contém alegação ambiental vaga vedada (UE 2024/825): "${vagueHits[0]?.matchedText ?? ''}".`,
        }),
      );
    }
  }

  const ok = violations.length === 0;
  const complianceReceiptSha256 = ok
    ? await sha256HexFromCanonicalJson({
        domain: 'ecbyts.sponsorship-compliance/v1',
        pledgeId: pledge.pledgeId,
        sponsorOrgName: pledge.sponsorOrgName.trim(),
        bountyRequestId: pledge.bountyRequestId.trim(),
        pledgedAmountCents: pledge.pledgedAmountCents,
        deliverablesOpenLicense: pledge.deliverablesOpenLicense,
        splitBps: pledge.splitBps,
        ecbytsPlatformFeeBps: pledge.ecbytsPlatformFeeBps,
        contractSignedAtIso: pledge.contractSignedAtIso,
      })
    : null;

  return Object.freeze({
    schemaVersion: NGO_SPONSORSHIP_SHORTLINK_SCHEMA_VERSION,
    ok,
    pledgeId: pledge.pledgeId,
    legalClassificationPtBr:
      'Contrato comercial de patrocínio a desafio técnico público por mérito verificável (avaliação cega por RT, entrega open-source e 0% de taxa de intermediação Ecbyts; não caracteriza sorteio, loteria nem jogo aleatório).',
    violations: Object.freeze(violations),
    complianceReceiptSha256,
  });
}

function encodeUint64ToBase62Fixed8(value: bigint): string {
  const base = 62n;
  const chars: string[] = new Array<string>(SHORT_LINK_CODE_LENGTH);
  let cursor = value;
  for (let i = SHORT_LINK_CODE_LENGTH - 1; i >= 0; i -= 1) {
    const rem = Number(cursor % base);
    chars[i] = BASE62_ALPHABET[rem] ?? '0';
    cursor /= base;
  }
  return chars.join('');
}

function sanitizeShortLinkField(raw: string | undefined, maxLength: number): string | undefined {
  if (typeof raw !== 'string') {
    return undefined;
  }
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (cleaned.length === 0) {
    return undefined;
  }
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}

function resolveEffectiveShortCodeSalt(salt?: string, serverSalt?: string): string {
  const trimmedServerSalt = typeof serverSalt === 'string' ? serverSalt.trim() : '';
  const rawSalt = typeof salt === 'string' ? salt : '';
  if (trimmedServerSalt.length > 0) {
    return rawSalt.length > 0 ? `${trimmedServerSalt}::${rawSalt}` : trimmedServerSalt;
  }
  return rawSalt;
}

export async function generateShortCode(params: {
  readonly snapshotSha256: string;
  readonly branch?: string;
  readonly tag?: string;
  readonly scope?: EcbtShortLinkScope;
  readonly salt?: string;
  readonly serverSalt?: string;
  readonly collisionNonce?: number;
}): Promise<string> {
  if (!isSha256Hex64(params.snapshotSha256)) {
    throw new Error('INVALID_SNAPSHOT_SHA256: snapshotSha256 must be a valid 64-char lowercase hex SHA-256.');
  }
  const normalizedBranch = sanitizeShortLinkField(params.branch, SHORT_LINK_MAX_BRANCH_LENGTH);
  const normalizedTag = sanitizeShortLinkField(params.tag, SHORT_LINK_MAX_TAG_LENGTH);
  const digest = await sha256HexFromCanonicalJson({
    domain: 'ecbyts.short-link-code/v1',
    snapshotSha256: params.snapshotSha256,
    branch: normalizedBranch ?? null,
    tag: normalizedTag ?? null,
    scope: params.scope ?? 'readonly_3d_viewer',
    salt: resolveEffectiveShortCodeSalt(params.salt, params.serverSalt),
    collisionNonce: params.collisionNonce ?? 0,
  });
  const top64Bits = BigInt(`0x${digest.slice(0, 16)}`);
  return encodeUint64ToBase62Fixed8(top64Bits);
}

export function createShortLinkRegistry(): EcbtShortLinkRegistry {
  return Object.freeze({
    schemaVersion: NGO_SPONSORSHIP_SHORTLINK_SCHEMA_VERSION,
    byCode: Object.freeze({}),
  });
}

export function createShortLinkStore(options?: {
  readonly maxEntries?: number;
  readonly serverSalt?: string;
}): EcbtShortLinkStore {
  const rawMax = options?.maxEntries ?? DEFAULT_SHORT_LINK_STORE_MAX_ENTRIES;
  const maxEntries =
    Number.isSafeInteger(rawMax) && rawMax >= 1 ? rawMax : DEFAULT_SHORT_LINK_STORE_MAX_ENTRIES;
  const trimmedServerSalt = options?.serverSalt?.trim();
  return Object.freeze({
    schemaVersion: NGO_SPONSORSHIP_SHORTLINK_SCHEMA_VERSION,
    byCode: new Map<string, EcbtShortLinkRecord>(),
    maxEntries,
    ...(trimmedServerSalt !== undefined && trimmedServerSalt.length > 0
      ? { serverSalt: trimmedServerSalt }
      : {}),
  });
}

async function allocateShortLinkRecord(
  lookupExisting: (code: string) => EcbtShortLinkRecord | undefined,
  params: RegisterShortLinkParams,
  defaultServerSalt?: string,
): Promise<{ readonly existed: boolean; readonly record: EcbtShortLinkRecord }> {
  if (!isSha256Hex64(params.snapshotSha256)) {
    throw new Error('INVALID_SNAPSHOT_SHA256: snapshotSha256 must be a valid 64-char lowercase hex SHA-256.');
  }
  const createdAtMs = Date.parse(params.createdAtIso);
  if (!Number.isFinite(createdAtMs)) {
    throw new Error('INVALID_CREATED_AT_ISO: createdAtIso must be a valid ISO-8601 timestamp.');
  }
  if (params.expiresAtIso !== undefined) {
    const expiresAtMs = Date.parse(params.expiresAtIso);
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= createdAtMs) {
      throw new Error('INVALID_EXPIRES_AT_ISO: expiresAtIso must be strictly after createdAtIso.');
    }
  }

  const scope: EcbtShortLinkScope = params.scope ?? 'readonly_3d_viewer';
  const branch = sanitizeShortLinkField(params.branch, SHORT_LINK_MAX_BRANCH_LENGTH);
  const tag = sanitizeShortLinkField(params.tag, SHORT_LINK_MAX_TAG_LENGTH);
  const title = sanitizeShortLinkField(params.title, SHORT_LINK_MAX_TITLE_LENGTH);
  const effectiveServerSalt = params.serverSalt?.trim() || defaultServerSalt;

  let chosenCode = '';
  for (let nonce = 0; nonce < 64; nonce += 1) {
    const candidate = await generateShortCode({
      snapshotSha256: params.snapshotSha256,
      ...(branch !== undefined ? { branch } : {}),
      ...(tag !== undefined ? { tag } : {}),
      scope,
      ...(params.salt !== undefined ? { salt: params.salt } : {}),
      ...(effectiveServerSalt !== undefined ? { serverSalt: effectiveServerSalt } : {}),
      collisionNonce: nonce,
    });
    const existing = lookupExisting(candidate);
    if (existing === undefined) {
      chosenCode = candidate;
      break;
    }
    const sameTarget =
      existing.snapshotSha256 === params.snapshotSha256 &&
      existing.branch === branch &&
      existing.tag === tag &&
      existing.scope === scope &&
      !existing.revoked;
    if (sameTarget) {
      return { existed: true, record: existing };
    }
  }

  if (chosenCode.length !== SHORT_LINK_CODE_LENGTH) {
    throw new Error('SHORT_LINK_COLLISION_EXHAUSTED: unable to allocate collision-free short code.');
  }

  const shortPath = `${SHORT_LINK_PATH_PREFIX}${chosenCode}`;
  const recordDigestSha256 = await sha256HexFromCanonicalJson({
    domain: 'ecbyts.short-link-record/v1',
    code: chosenCode,
    shortPath,
    snapshotSha256: params.snapshotSha256,
    ...(branch !== undefined ? { branch } : {}),
    ...(tag !== undefined ? { tag } : {}),
    scope,
    createdAtIso: params.createdAtIso,
    ...(params.expiresAtIso !== undefined ? { expiresAtIso: params.expiresAtIso } : {}),
    ...(title !== undefined ? { title } : {}),
  });

  const record: EcbtShortLinkRecord = Object.freeze({
    code: chosenCode,
    shortPath,
    snapshotSha256: params.snapshotSha256,
    ...(branch !== undefined ? { branch } : {}),
    ...(tag !== undefined ? { tag } : {}),
    scope,
    createdAtIso: params.createdAtIso,
    ...(params.expiresAtIso !== undefined ? { expiresAtIso: params.expiresAtIso } : {}),
    revoked: false,
    ...(title !== undefined ? { title } : {}),
    recordDigestSha256,
  });

  return { existed: false, record };
}

export async function registerShortLink(
  registry: EcbtShortLinkRegistry,
  params: RegisterShortLinkParams,
): Promise<{ readonly registry: EcbtShortLinkRegistry; readonly record: EcbtShortLinkRecord }> {
  const allocated = await allocateShortLinkRecord((code) => registry.byCode[code], params);
  if (allocated.existed) {
    return Object.freeze({ registry, record: allocated.record });
  }
  const nextRegistry: EcbtShortLinkRegistry = Object.freeze({
    schemaVersion: registry.schemaVersion,
    byCode: Object.freeze({
      ...registry.byCode,
      [allocated.record.code]: allocated.record,
    }),
  });
  return Object.freeze({ registry: nextRegistry, record: allocated.record });
}

/**
 * O(1) amortized Map-backed server short-link registration (avoids O(N^2) object cloning
 * on every insert and bounds memory to `store.maxEntries`).
 */
export async function registerShortLinkInStore(
  store: EcbtShortLinkStore,
  params: RegisterShortLinkParams,
): Promise<EcbtShortLinkRecord> {
  const allocated = await allocateShortLinkRecord(
    (code) => store.byCode.get(code),
    params,
    store.serverSalt,
  );
  if (allocated.existed) {
    return allocated.record;
  }
  if (store.byCode.size >= store.maxEntries) {
    const oldestCode = store.byCode.keys().next().value;
    if (oldestCode !== undefined) {
      store.byCode.delete(oldestCode);
    }
  }
  store.byCode.set(allocated.record.code, allocated.record);
  return allocated.record;
}

export function revokeShortLink(
  registry: EcbtShortLinkRegistry,
  rawCodeOrPath: string,
): EcbtShortLinkRegistry {
  const normalized = rawCodeOrPath.trim().startsWith(SHORT_LINK_PATH_PREFIX)
    ? rawCodeOrPath.trim().slice(SHORT_LINK_PATH_PREFIX.length)
    : rawCodeOrPath.trim();
  const existing = registry.byCode[normalized];
  if (existing === undefined) {
    throw new Error(`SHORT_LINK_NOT_FOUND: "${normalized}" does not exist.`);
  }
  const updated: EcbtShortLinkRecord = Object.freeze({
    ...existing,
    revoked: true,
  });
  return Object.freeze({
    schemaVersion: registry.schemaVersion,
    byCode: Object.freeze({
      ...registry.byCode,
      [normalized]: updated,
    }),
  });
}

export function revokeShortLinkInStore(
  store: EcbtShortLinkStore,
  rawCodeOrPath: string,
): EcbtShortLinkRecord {
  const normalized = rawCodeOrPath.trim().startsWith(SHORT_LINK_PATH_PREFIX)
    ? rawCodeOrPath.trim().slice(SHORT_LINK_PATH_PREFIX.length)
    : rawCodeOrPath.trim();
  const existing = store.byCode.get(normalized);
  if (existing === undefined) {
    throw new Error(`SHORT_LINK_NOT_FOUND: "${normalized}" does not exist.`);
  }
  const updated: EcbtShortLinkRecord = Object.freeze({
    ...existing,
    revoked: true,
  });
  store.byCode.set(normalized, updated);
  return updated;
}

function evaluateShortLinkLookup(
  lookupRecord: (code: string) => EcbtShortLinkRecord | undefined,
  rawCodeOrPath: string,
  nowIso?: string,
): EcbtShortLinkResolution {
  const trimmed = rawCodeOrPath.trim();
  const code = trimmed.startsWith(SHORT_LINK_PATH_PREFIX)
    ? trimmed.slice(SHORT_LINK_PATH_PREFIX.length)
    : trimmed;

  if (!SHORT_CODE_RE.test(code)) {
    return Object.freeze({
      ok: false,
      status: 'invalid_code',
      reason: 'Código curto /k/:code deve conter exatamente 8 caracteres Base62 (0-9, A-Z, a-z).',
    });
  }

  const record = lookupRecord(code);
  if (record === undefined) {
    return Object.freeze({
      ok: false,
      status: 'not_found',
      reason: `Link curto /k/${code} não encontrado no registro.`,
    });
  }

  if (record.revoked) {
    return Object.freeze({
      ok: false,
      status: 'revoked',
      reason: `Link curto /k/${code} foi revogado pelo titular.`,
    });
  }

  if (record.expiresAtIso !== undefined && nowIso !== undefined) {
    const nowMs = Date.parse(nowIso);
    const expMs = Date.parse(record.expiresAtIso);
    if (Number.isFinite(nowMs) && Number.isFinite(expMs) && nowMs >= expMs) {
      return Object.freeze({
        ok: false,
        status: 'expired',
        reason: `Link curto /k/${code} expirou em ${record.expiresAtIso}.`,
      });
    }
  }

  return Object.freeze({
    ok: true,
    status: 'active',
    record,
  });
}

export function resolveShortLink(
  registry: EcbtShortLinkRegistry,
  rawCodeOrPath: string,
  nowIso?: string,
): EcbtShortLinkResolution {
  return evaluateShortLinkLookup((code) => registry.byCode[code], rawCodeOrPath, nowIso);
}

export function resolveShortLinkFromStore(
  store: EcbtShortLinkStore,
  rawCodeOrPath: string,
  nowIso?: string,
): EcbtShortLinkResolution {
  return evaluateShortLinkLookup((code) => store.byCode.get(code), rawCodeOrPath, nowIso);
}

export function buildShareQrSpec(
  record: EcbtShortLinkRecord,
  options?: { readonly origin?: string; readonly sizePx?: number },
): EcbtShareQrSpec {
  const rawOrigin = (options?.origin ?? DEFAULT_SHORT_LINK_ORIGIN).trim().replace(/\/+$/, '');
  const safeOrigin = /^https?:\/\/[A-Za-z0-9._:-]+$/.test(rawOrigin)
    ? rawOrigin
    : DEFAULT_SHORT_LINK_ORIGIN;
  const shareUrl = `${safeOrigin}${record.shortPath}`;

  const rawSize = options?.sizePx ?? QR_DEFAULT_SIZE_PX;
  const sizePx = Number.isFinite(rawSize)
    ? Math.max(QR_MIN_SIZE_PX, Math.min(QR_MAX_SIZE_PX, Math.round(rawSize)))
    : QR_DEFAULT_SIZE_PX;

  const qr = encodeQrMatrix(shareUrl);
  const ariaLabel = `QR Code somente leitura para ${shareUrl} (snapshot ${record.snapshotSha256.slice(0, 12)})`;
  const svgMarkup = renderQrCodeSvg(shareUrl, {
    sizePx,
    quietZone: QR_DEFAULT_QUIET_ZONE,
    ariaLabel,
    digestHex: record.recordDigestSha256,
  });
  const modules = Object.freeze(qr.modules.map((row) => Object.freeze([...row])));

  return Object.freeze({
    code: record.code,
    shortPath: record.shortPath,
    shareUrl,
    snapshotSha256: record.snapshotSha256,
    scope: record.scope,
    gridSize: qr.size,
    quietZone: qr.quietZone,
    viewBoxSize: qr.viewBoxSize,
    sizePx,
    ariaLabel,
    modules,
    svgMarkup,
  });
}
