// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-067).

/**
 * Unified Versioned Marketplace Engine (`ecbt.marketplace/2.0.0`, EX-05 resolution)
 * for Environmental & Occupational Digital Twin Templates, Normative Libraries,
 * Official Brazilian Hydrographic Region Datasets (CNRH / ANA / IBGE),
 * LCA Factor Packs, Solver Pipelines, and Educational Modules.
 *
 * Architectural guarantees:
 * 1. Built-in public catalog of all 12 official Brazilian Hydrographic Regions
 *    (CNRH Resolution 32/2003, ANA, IBGE) with SIRGAS 2000 (EPSG:4674) metadata,
 *    approximate area (km²), predominant IBGE biomes, UFs, and open licenses
 *    (`CC-BY-4.0` / `ODbL`) ready for geographic Marketplace filtering.
 * 2. Backward-compatible EX-05 adapters normalizing dispersed legacy contracts
 *    (`library_v1`, `dataset_v1`, `template_v1`) and route aliases into
 *    `ecbt.marketplace/2.0.0` without breaking existing clients.
 * 3. Pre-publication ownership attestation, anti-piracy hash-conflict blocking
 *    (`DUPLICATE_CONTENT_OTHER_OWNER_BLOCKED`), LGPD anti-PII scanning, and
 *    ISO 14021 / EU 2024/825 anti-greenwash auditing before releasing `'PUBLISHED'`.
 * 4. Exact integer-cent royalty split arithmetic using BigInt intermediates:
 *    `originatorCents + coAuthorCentsSum + platformFeeCents === grossPriceCents`
 *    is mathematically conserved for every input, with deterministic remainder
 *    allocation to the primary originator and idempotent purchase accrual
 *    sealed by Web Crypto SHA-256 (`globalThis.crypto.subtle`).
 *
 * Runtime-agnostic: zero Node-exclusive imports (`node:*`); works natively in
 * Vite browser builds and Node.js 22+ (`--experimental-strip-types`).
 */

import { jcsCanonicalize } from './custodyV2.ts';
import { auditClaimAntiGreenwash } from './iso14021DeclarationEngine.ts';
import type { AntiGreenwashViolation } from './iso14021DeclarationEngine.ts';

export const MARKETPLACE_SCHEMA_VERSION = 'ecbt.marketplace/2.0.0' as const;
export type MarketplaceSchemaVersion = typeof MARKETPLACE_SCHEMA_VERSION;

export const MARKETPLACE_CANONICALIZATION = 'rfc8785-jcs' as const;

export const DEFAULT_PLATFORM_FEE_BPS = 2000 as const; // 20.00% platform, 80.00% originator pool
export const MIN_PLATFORM_FEE_BPS = 0 as const;
export const MAX_PLATFORM_FEE_BPS = 5000 as const; // Hard upper cap: 50.00%
export const BASIS_POINTS_TOTAL = 10000 as const;

export const MARKETPLACE_ASSET_KINDS = [
  'twin_template',
  'normative_library',
  'watershed_dataset',
  'lca_factor_pack',
  'solver_pipeline_pack',
  'educational_module',
] as const;

export type MarketplaceAssetKind = (typeof MARKETPLACE_ASSET_KINDS)[number];

export const MARKETPLACE_LICENSE_CODES = [
  'agpl_open',
  'cc_by_4',
  'commercial_single_org',
  'commercial_enterprise',
] as const;

export type MarketplaceLicenseCode = (typeof MARKETPLACE_LICENSE_CODES)[number];

export type MarketplaceListingStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'ARCHIVED';

export type MarketplaceCurrency = 'BRL' | 'USD' | 'EUR';

export const BRAZILIAN_BIOMES = [
  'Amazônia',
  'Cerrado',
  'Caatinga',
  'Mata Atlântica',
  'Pantanal',
  'Pampa',
] as const;

export type BrazilianBiome = (typeof BRAZILIAN_BIOMES)[number];

export type HydrographicRegionCode =
  | 'RH-01'
  | 'RH-02'
  | 'RH-03'
  | 'RH-04'
  | 'RH-05'
  | 'RH-06'
  | 'RH-07'
  | 'RH-08'
  | 'RH-09'
  | 'RH-10'
  | 'RH-11'
  | 'RH-12';

export type HydrographicRegionMnemonic =
  | 'AMZ'
  | 'TOA'
  | 'ANO'
  | 'PNB'
  | 'ANE'
  | 'SFR'
  | 'ATL'
  | 'ATS'
  | 'PRN'
  | 'PRG'
  | 'URU'
  | 'ASU';

export type HydrographicOpenLicense = 'CC-BY-4.0' | 'ODbL';

export interface HydrographicRegionCatalogEntry {
  readonly officialNumber: number;
  readonly officialCode: HydrographicRegionCode;
  readonly mnemonic: HydrographicRegionMnemonic;
  readonly name: string;
  readonly approximateAreaKm2: number;
  readonly predominantBiomes: readonly BrazilianBiome[];
  readonly statesUf: readonly string[];
  readonly majorRivers: readonly string[];
  readonly crsEpsg: 4674;
  readonly boundingBoxWgs84: readonly [number, number, number, number];
  readonly openLicense: HydrographicOpenLicense;
  readonly compatibleOpenLicenses: readonly HydrographicOpenLicense[];
  readonly cnrhResolutionRef: 'CNRH Resolução nº 32/2003';
  readonly sourceInstitutions: readonly ['CNRH', 'ANA', 'IBGE'];
  readonly marketplaceTags: readonly string[];
}

/**
 * Official catalog of all 12 Brazilian Hydrographic Regions defined by
 * CNRH Resolution nº 32/2003 and distributed under open public-sector
 * hydrography metadata standards (ANA / IBGE, SIRGAS 2000 EPSG:4674).
 */
export const IBGE_HYDROGRAPHIC_REGIONS_CATALOG: readonly HydrographicRegionCatalogEntry[] = [
  {
    officialNumber: 1,
    officialCode: 'RH-01',
    mnemonic: 'AMZ',
    name: 'Amazônica',
    approximateAreaKm2: 3_869_953,
    predominantBiomes: ['Amazônia', 'Cerrado'],
    statesUf: ['AC', 'AM', 'AP', 'MT', 'PA', 'RO', 'RR'],
    majorRivers: ['Amazonas', 'Solimões', 'Negro', 'Madeira', 'Tapajós', 'Xingu'],
    crsEpsg: 4674,
    boundingBoxWgs84: [-73.99, -18.04, -48.5, 5.27],
    openLicense: 'CC-BY-4.0',
    compatibleOpenLicenses: ['CC-BY-4.0', 'ODbL'],
    cnrhResolutionRef: 'CNRH Resolução nº 32/2003',
    sourceInstitutions: ['CNRH', 'ANA', 'IBGE'],
    marketplaceTags: ['bacia-hidrografica', 'ibge', 'ana', 'cnrh', 'amazonica', 'amazonia', 'sirgas2000'],
  },
  {
    officialNumber: 2,
    officialCode: 'RH-02',
    mnemonic: 'TOA',
    name: 'Tocantins-Araguaia',
    approximateAreaKm2: 921_921,
    predominantBiomes: ['Cerrado', 'Amazônia'],
    statesUf: ['DF', 'GO', 'MA', 'MT', 'PA', 'TO'],
    majorRivers: ['Tocantins', 'Araguaia', 'Das Mortes', 'Itacaiúnas'],
    crsEpsg: 4674,
    boundingBoxWgs84: [-54.5, -18.1, -45.7, -1.2],
    openLicense: 'CC-BY-4.0',
    compatibleOpenLicenses: ['CC-BY-4.0', 'ODbL'],
    cnrhResolutionRef: 'CNRH Resolução nº 32/2003',
    sourceInstitutions: ['CNRH', 'ANA', 'IBGE'],
    marketplaceTags: ['bacia-hidrografica', 'ibge', 'ana', 'cnrh', 'tocantins-araguaia', 'cerrado', 'sirgas2000'],
  },
  {
    officialNumber: 3,
    officialCode: 'RH-03',
    mnemonic: 'ANO',
    name: 'Atlântico Nordeste Ocidental',
    approximateAreaKm2: 274_301,
    predominantBiomes: ['Amazônia', 'Cerrado', 'Caatinga'],
    statesUf: ['MA', 'PA'],
    majorRivers: ['Gurupi', 'Mearim', 'Itapecuru', 'Pindaré', 'Turiaçu'],
    crsEpsg: 4674,
    boundingBoxWgs84: [-48.9, -7.8, -42.7, -0.8],
    openLicense: 'CC-BY-4.0',
    compatibleOpenLicenses: ['CC-BY-4.0', 'ODbL'],
    cnrhResolutionRef: 'CNRH Resolução nº 32/2003',
    sourceInstitutions: ['CNRH', 'ANA', 'IBGE'],
    marketplaceTags: ['bacia-hidrografica', 'ibge', 'ana', 'cnrh', 'atlantico-nordeste-ocidental', 'sirgas2000'],
  },
  {
    officialNumber: 4,
    officialCode: 'RH-04',
    mnemonic: 'PNB',
    name: 'Parnaíba',
    approximateAreaKm2: 333_056,
    predominantBiomes: ['Caatinga', 'Cerrado'],
    statesUf: ['CE', 'MA', 'PI'],
    majorRivers: ['Parnaíba', 'Balsas', 'Gurgueia', 'Poti', 'Canindé'],
    crsEpsg: 4674,
    boundingBoxWgs84: [-47.1, -10.9, -39.8, -2.7],
    openLicense: 'CC-BY-4.0',
    compatibleOpenLicenses: ['CC-BY-4.0', 'ODbL'],
    cnrhResolutionRef: 'CNRH Resolução nº 32/2003',
    sourceInstitutions: ['CNRH', 'ANA', 'IBGE'],
    marketplaceTags: ['bacia-hidrografica', 'ibge', 'ana', 'cnrh', 'parnaiba', 'caatinga', 'sirgas2000'],
  },
  {
    officialNumber: 5,
    officialCode: 'RH-05',
    mnemonic: 'ANE',
    name: 'Atlântico Nordeste Oriental',
    approximateAreaKm2: 286_802,
    predominantBiomes: ['Caatinga', 'Mata Atlântica'],
    statesUf: ['AL', 'CE', 'PB', 'PE', 'PI', 'RN'],
    majorRivers: ['Jaguaribe', 'Piranhas-Açu', 'Capibaribe', 'Paraíba', 'Mundaú'],
    crsEpsg: 4674,
    boundingBoxWgs84: [-41.4, -10.5, -34.79, -2.8],
    openLicense: 'ODbL',
    compatibleOpenLicenses: ['CC-BY-4.0', 'ODbL'],
    cnrhResolutionRef: 'CNRH Resolução nº 32/2003',
    sourceInstitutions: ['CNRH', 'ANA', 'IBGE'],
    marketplaceTags: ['bacia-hidrografica', 'ibge', 'ana', 'cnrh', 'atlantico-nordeste-oriental', 'caatinga', 'sirgas2000'],
  },
  {
    officialNumber: 6,
    officialCode: 'RH-06',
    mnemonic: 'SFR',
    name: 'São Francisco',
    approximateAreaKm2: 638_466,
    predominantBiomes: ['Cerrado', 'Caatinga', 'Mata Atlântica'],
    statesUf: ['AL', 'BA', 'DF', 'GO', 'MG', 'PE', 'SE'],
    majorRivers: ['São Francisco', 'Paracatu', 'Das Velhas', 'Grande', 'Corrente'],
    crsEpsg: 4674,
    boundingBoxWgs84: [-47.7, -21.0, -36.4, -7.2],
    openLicense: 'CC-BY-4.0',
    compatibleOpenLicenses: ['CC-BY-4.0', 'ODbL'],
    cnrhResolutionRef: 'CNRH Resolução nº 32/2003',
    sourceInstitutions: ['CNRH', 'ANA', 'IBGE'],
    marketplaceTags: ['bacia-hidrografica', 'ibge', 'ana', 'cnrh', 'sao-francisco', 'cerrado', 'sirgas2000'],
  },
  {
    officialNumber: 7,
    officialCode: 'RH-07',
    mnemonic: 'ATL',
    name: 'Atlântico Leste',
    approximateAreaKm2: 388_160,
    predominantBiomes: ['Mata Atlântica', 'Caatinga', 'Cerrado'],
    statesUf: ['BA', 'ES', 'MG', 'SE'],
    majorRivers: ['Paraguaçu', 'Contas', 'Jequitinhonha', 'Mucuri', 'Pardo'],
    crsEpsg: 4674,
    boundingBoxWgs84: [-43.9, -20.5, -36.9, -10.3],
    openLicense: 'CC-BY-4.0',
    compatibleOpenLicenses: ['CC-BY-4.0', 'ODbL'],
    cnrhResolutionRef: 'CNRH Resolução nº 32/2003',
    sourceInstitutions: ['CNRH', 'ANA', 'IBGE'],
    marketplaceTags: ['bacia-hidrografica', 'ibge', 'ana', 'cnrh', 'atlantico-leste', 'mata-atlantica', 'sirgas2000'],
  },
  {
    officialNumber: 8,
    officialCode: 'RH-08',
    mnemonic: 'ATS',
    name: 'Atlântico Sudeste',
    approximateAreaKm2: 214_629,
    predominantBiomes: ['Mata Atlântica'],
    statesUf: ['ES', 'MG', 'PR', 'RJ', 'SP'],
    majorRivers: ['Doce', 'Paraíba do Sul', 'Ribeira de Iguape', 'Itapemirim'],
    crsEpsg: 4674,
    boundingBoxWgs84: [-49.8, -25.6, -39.6, -18.2],
    openLicense: 'CC-BY-4.0',
    compatibleOpenLicenses: ['CC-BY-4.0', 'ODbL'],
    cnrhResolutionRef: 'CNRH Resolução nº 32/2003',
    sourceInstitutions: ['CNRH', 'ANA', 'IBGE'],
    marketplaceTags: ['bacia-hidrografica', 'ibge', 'ana', 'cnrh', 'atlantico-sudeste', 'mata-atlantica', 'sirgas2000'],
  },
  {
    officialNumber: 9,
    officialCode: 'RH-09',
    mnemonic: 'PRN',
    name: 'Paraná',
    approximateAreaKm2: 879_873,
    predominantBiomes: ['Cerrado', 'Mata Atlântica'],
    statesUf: ['DF', 'GO', 'MG', 'MS', 'PR', 'SC', 'SP'],
    majorRivers: ['Paraná', 'Grande', 'Paranaíba', 'Tietê', 'Paranapanema', 'Iguaçu'],
    crsEpsg: 4674,
    boundingBoxWgs84: [-55.9, -26.9, -43.5, -15.4],
    openLicense: 'CC-BY-4.0',
    compatibleOpenLicenses: ['CC-BY-4.0', 'ODbL'],
    cnrhResolutionRef: 'CNRH Resolução nº 32/2003',
    sourceInstitutions: ['CNRH', 'ANA', 'IBGE'],
    marketplaceTags: ['bacia-hidrografica', 'ibge', 'ana', 'cnrh', 'parana', 'mata-atlantica', 'sirgas2000'],
  },
  {
    officialNumber: 10,
    officialCode: 'RH-10',
    mnemonic: 'PRG',
    name: 'Paraguai',
    approximateAreaKm2: 363_446,
    predominantBiomes: ['Pantanal', 'Cerrado', 'Amazônia'],
    statesUf: ['MS', 'MT'],
    majorRivers: ['Paraguai', 'Cuiabá', 'Taquari', 'Miranda', 'São Lourenço'],
    crsEpsg: 4674,
    boundingBoxWgs84: [-60.5, -22.5, -53.0, -14.2],
    openLicense: 'CC-BY-4.0',
    compatibleOpenLicenses: ['CC-BY-4.0', 'ODbL'],
    cnrhResolutionRef: 'CNRH Resolução nº 32/2003',
    sourceInstitutions: ['CNRH', 'ANA', 'IBGE'],
    marketplaceTags: ['bacia-hidrografica', 'ibge', 'ana', 'cnrh', 'paraguai', 'pantanal', 'sirgas2000'],
  },
  {
    officialNumber: 11,
    officialCode: 'RH-11',
    mnemonic: 'URU',
    name: 'Uruguai',
    approximateAreaKm2: 174_533,
    predominantBiomes: ['Mata Atlântica', 'Pampa'],
    statesUf: ['RS', 'SC'],
    majorRivers: ['Uruguai', 'Pelotas', 'Canoas', 'Ijuí', 'Ibicuí'],
    crsEpsg: 4674,
    boundingBoxWgs84: [-57.6, -31.1, -49.4, -26.4],
    openLicense: 'CC-BY-4.0',
    compatibleOpenLicenses: ['CC-BY-4.0', 'ODbL'],
    cnrhResolutionRef: 'CNRH Resolução nº 32/2003',
    sourceInstitutions: ['CNRH', 'ANA', 'IBGE'],
    marketplaceTags: ['bacia-hidrografica', 'ibge', 'ana', 'cnrh', 'uruguai', 'pampa', 'sirgas2000'],
  },
  {
    officialNumber: 12,
    officialCode: 'RH-12',
    mnemonic: 'ASU',
    name: 'Atlântico Sul',
    approximateAreaKm2: 187_522,
    predominantBiomes: ['Mata Atlântica', 'Pampa'],
    statesUf: ['PR', 'RS', 'SC', 'SP'],
    majorRivers: ['Itajaí-Açu', 'Jacuí', 'Taquari-Antas', 'Camaquã', 'Tubarão'],
    crsEpsg: 4674,
    boundingBoxWgs84: [-54.4, -33.75, -47.9, -24.8],
    openLicense: 'ODbL',
    compatibleOpenLicenses: ['CC-BY-4.0', 'ODbL'],
    cnrhResolutionRef: 'CNRH Resolução nº 32/2003',
    sourceInstitutions: ['CNRH', 'ANA', 'IBGE'],
    marketplaceTags: ['bacia-hidrografica', 'ibge', 'ana', 'cnrh', 'atlantico-sul', 'pampa', 'sirgas2000'],
  },
] as const;

export interface HydrographicRegionFilter {
  readonly biome?: BrazilianBiome | string;
  readonly stateUf?: string;
  readonly openLicense?: HydrographicOpenLicense;
  readonly minAreaKm2?: number;
  readonly maxAreaKm2?: number;
  readonly text?: string;
}

export interface MarketplaceGeographicScope {
  readonly hydrographicRegionCode?: HydrographicRegionCode;
  readonly hydrographicRegionName?: string;
  readonly biomes?: readonly BrazilianBiome[];
  readonly statesUf?: readonly string[];
  readonly crsEpsg?: number;
  readonly areaKm2?: number;
  readonly boundingBoxWgs84?: readonly [number, number, number, number];
}

export interface OwnershipAttestationRecord {
  readonly attestedByUserId: string;
  readonly attestedByName: string;
  readonly attestedAtIso: string;
  readonly isOriginalAuthorOrAuthorizedRightsHolder: boolean;
  readonly statement: string;
  readonly upstreamAttributionRef?: string;
  readonly technicalRegistryCode?: string;
}

export interface RoyaltyBeneficiaryShare {
  readonly beneficiaryId: string;
  readonly orgId?: string;
  readonly displayName: string;
  readonly shareBps: number;
  readonly isPrimaryOriginator?: boolean;
}

export type LegacyMarketplaceContractKind = 'library_v1' | 'dataset_v1' | 'template_v1';

export interface LegacyRouteMapping {
  readonly legacyContract: LegacyMarketplaceContractKind;
  readonly legacyRoutePrefix: string;
  readonly unifiedRoute: string;
  readonly defaultAssetKind: MarketplaceAssetKind;
  readonly deprecationNotice: string;
}

export const LEGACY_MARKETPLACE_ROUTE_MAP: Readonly<
  Record<LegacyMarketplaceContractKind, LegacyRouteMapping>
> = {
  library_v1: {
    legacyContract: 'library_v1',
    legacyRoutePrefix: '/api/v1/libraries',
    unifiedRoute: '/api/v2/marketplace/listings?assetKind=normative_library',
    defaultAssetKind: 'normative_library',
    deprecationNotice:
      'Rota legada EX-05 (/api/v1/libraries) adaptada para ecbt.marketplace/2.0.0; migre para /api/v2/marketplace/listings.',
  },
  dataset_v1: {
    legacyContract: 'dataset_v1',
    legacyRoutePrefix: '/api/v1/datasets',
    unifiedRoute: '/api/v2/marketplace/listings?assetKind=watershed_dataset',
    defaultAssetKind: 'watershed_dataset',
    deprecationNotice:
      'Rota legada EX-05 (/api/v1/datasets) adaptada para ecbt.marketplace/2.0.0; migre para /api/v2/marketplace/listings.',
  },
  template_v1: {
    legacyContract: 'template_v1',
    legacyRoutePrefix: '/api/v1/templates',
    unifiedRoute: '/api/v2/marketplace/listings?assetKind=twin_template',
    defaultAssetKind: 'twin_template',
    deprecationNotice:
      'Rota legada EX-05 (/api/v1/templates) adaptada para ecbt.marketplace/2.0.0; migre para /api/v2/marketplace/listings.',
  },
} as const;

export interface LegacyMigrationMetadata {
  readonly legacyContract: LegacyMarketplaceContractKind;
  readonly legacyId: string;
  readonly legacyRoute: string;
  readonly unifiedRoute: string;
  readonly migratedAtIso: string;
  readonly notes: readonly string[];
}

export interface UnifiedMarketplaceListing {
  readonly schemaVersion: MarketplaceSchemaVersion;
  readonly listingId: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly assetKind: MarketplaceAssetKind;
  readonly license: MarketplaceLicenseCode;
  readonly openDataLicenseLabel?: HydrographicOpenLicense;
  readonly version: string;
  readonly status: MarketplaceListingStatus;
  readonly publisherOrgId: string;
  readonly publisherDisplayName: string;
  readonly contentDigestSha256: string;
  readonly priceCents: number;
  readonly currency: MarketplaceCurrency;
  readonly platformFeeBps: number;
  readonly beneficiaries: readonly RoyaltyBeneficiaryShare[];
  readonly ownershipAttestation: OwnershipAttestationRecord;
  readonly geographicScope?: MarketplaceGeographicScope;
  readonly tags: readonly string[];
  readonly createdAtIso: string;
  readonly publishedAtIso?: string;
  readonly legacyMigration?: LegacyMigrationMetadata;
}

export interface LegacyLibraryV1Record {
  readonly legacyContract: 'library_v1';
  readonly libraryId: string;
  readonly name: string;
  readonly description: string;
  readonly category?: 'normative' | 'lca_factors' | 'solver_pack' | 'education';
  readonly orgId: string;
  readonly authorName?: string;
  readonly sha256: string;
  readonly licenseType?: string;
  readonly priceCents?: number;
  readonly priceBrl?: number;
  readonly currency?: MarketplaceCurrency;
  readonly version?: string;
  readonly tags?: readonly string[];
  readonly published?: boolean;
  readonly createdAt?: string;
  readonly ownershipDeclared?: boolean;
  readonly declarantUserId?: string;
  readonly declarantName?: string;
  readonly ownershipStatement?: string;
}

export interface LegacyDatasetV1Record {
  readonly legacyContract: 'dataset_v1';
  readonly datasetId: string;
  readonly title: string;
  readonly abstract: string;
  readonly publisherOrgId: string;
  readonly publisherName?: string;
  readonly digestSha256: string;
  readonly hydrographicRegionCode?: string;
  readonly biomes?: readonly BrazilianBiome[];
  readonly statesUf?: readonly string[];
  readonly crsEpsg?: number;
  readonly openLicense?: string;
  readonly priceCents?: number;
  readonly priceBrl?: number;
  readonly currency?: MarketplaceCurrency;
  readonly version?: string;
  readonly tags?: readonly string[];
  readonly status?: string;
  readonly createdAtIso?: string;
  readonly ownershipDeclared?: boolean;
  readonly declarantUserId?: string;
  readonly declarantName?: string;
  readonly ownershipStatement?: string;
  readonly upstreamAttributionRef?: string;
}

export interface LegacyTemplateV1Record {
  readonly legacyContract: 'template_v1';
  readonly templateId: string;
  readonly projectTitle: string;
  readonly summary: string;
  readonly ownerOrgId: string;
  readonly ownerDisplayName?: string;
  readonly bundleSha256: string;
  readonly licenseCode?: string;
  readonly priceCents?: number;
  readonly priceBrl?: number;
  readonly currency?: MarketplaceCurrency;
  readonly platformFeeBps?: number;
  readonly coAuthors?: readonly RoyaltyBeneficiaryShare[];
  readonly version?: string;
  readonly tags?: readonly string[];
  readonly hydrographicRegionCode?: string;
  readonly biomes?: readonly BrazilianBiome[];
  readonly statesUf?: readonly string[];
  readonly createdAtIso?: string;
  readonly publishedAtIso?: string;
  readonly ownershipAttested?: boolean;
  readonly declarantUserId?: string;
  readonly declarantName?: string;
  readonly ownershipStatement?: string;
}

export type LegacyMarketplaceRecord =
  | LegacyLibraryV1Record
  | LegacyDatasetV1Record
  | LegacyTemplateV1Record;

export type LegacyNormalizationErrorCode =
  | 'UNKNOWN_LEGACY_CONTRACT'
  | 'MISSING_REQUIRED_LEGACY_FIELD'
  | 'INVALID_LEGACY_SHA256'
  | 'UNSUPPORTED_LEGACY_LICENSE'
  | 'INVALID_LEGACY_PRICE'
  | 'INVALID_LEGACY_ROYALTY_SHARES';

export type LegacyNormalizationResult =
  | {
      readonly ok: true;
      readonly listing: UnifiedMarketplaceListing;
      readonly routeMapping: LegacyRouteMapping;
      readonly warnings: readonly string[];
    }
  | {
      readonly ok: false;
      readonly errorCode: LegacyNormalizationErrorCode;
      readonly message: string;
      readonly details: readonly string[];
    };

export type OwnershipVerificationErrorCode =
  | 'MISSING_PUBLISHER_ORG_ID'
  | 'INVALID_CONTENT_DIGEST_SHA256'
  | 'MISSING_OR_INVALID_OWNERSHIP_ATTESTATION'
  | 'DUPLICATE_CONTENT_OTHER_OWNER_BLOCKED'
  | 'PII_EXPOSURE_DETECTED'
  | 'ANTI_GREENWASH_VIOLATION';

export interface PiiFinding {
  readonly kind: 'cpf' | 'email' | 'phone' | 'secret_token';
  readonly field: string;
  readonly maskedPreview: string;
}

export interface ListingOwnershipClaimCandidate {
  readonly listingId?: string;
  readonly title: string;
  readonly summary: string;
  readonly publisherOrgId: string;
  readonly publisherDisplayName?: string;
  readonly contentDigestSha256: string;
  readonly tags?: readonly string[];
  readonly ownershipAttestation?: Partial<OwnershipAttestationRecord>;
}

export interface OwnershipVerificationResult {
  readonly ok: boolean;
  readonly eligibleStatus: 'PUBLISHED' | 'REJECTED';
  readonly normalizedDigestSha256: string | null;
  readonly errorCodes: readonly OwnershipVerificationErrorCode[];
  readonly reasons: readonly string[];
  readonly warnings: readonly string[];
  readonly conflictingListingId?: string;
  readonly conflictingOwnerOrgId?: string;
  readonly piiFindings: readonly PiiFinding[];
  readonly antiGreenwashViolations: readonly AntiGreenwashViolation[];
}

export interface PublishMarketplaceListingInput {
  readonly listingId: string;
  readonly slug?: string;
  readonly title: string;
  readonly summary: string;
  readonly assetKind: MarketplaceAssetKind;
  readonly license: MarketplaceLicenseCode;
  readonly openDataLicenseLabel?: HydrographicOpenLicense;
  readonly version: string;
  readonly publisherOrgId: string;
  readonly publisherDisplayName: string;
  readonly contentDigestSha256: string;
  readonly priceCents: number;
  readonly currency?: MarketplaceCurrency;
  readonly platformFeeBps?: number;
  readonly beneficiaries?: readonly RoyaltyBeneficiaryShare[];
  readonly ownershipAttestation: OwnershipAttestationRecord;
  readonly geographicScope?: MarketplaceGeographicScope;
  readonly tags?: readonly string[];
  readonly createdAtIso?: string;
  readonly publishedAtIso?: string;
  readonly legacyMigration?: LegacyMigrationMetadata;
}

export type PublishMarketplaceListingErrorCode =
  | OwnershipVerificationErrorCode
  | RoyaltySplitErrorCode
  | 'INVALID_LISTING_METADATA';

export type PublishMarketplaceListingResult =
  | {
      readonly ok: true;
      readonly listing: UnifiedMarketplaceListing;
      readonly verification: OwnershipVerificationResult;
      readonly catalog: readonly UnifiedMarketplaceListing[];
    }
  | {
      readonly ok: false;
      readonly listingStatus: 'REJECTED';
      readonly errorCodes: readonly PublishMarketplaceListingErrorCode[];
      readonly reasons: readonly string[];
      readonly verification: OwnershipVerificationResult;
      readonly catalog: readonly UnifiedMarketplaceListing[];
    };

export interface MarketplaceSearchQuery {
  readonly text?: string;
  readonly assetKind?: MarketplaceAssetKind;
  readonly assetKinds?: readonly MarketplaceAssetKind[];
  readonly license?: MarketplaceLicenseCode;
  readonly licenses?: readonly MarketplaceLicenseCode[];
  readonly biome?: BrazilianBiome | string;
  readonly biomes?: readonly (BrazilianBiome | string)[];
  readonly hydrographicRegionCode?: HydrographicRegionCode | HydrographicRegionMnemonic | string;
  readonly stateUf?: string;
  readonly minPriceCents?: number;
  readonly maxPriceCents?: number;
  readonly freeOnly?: boolean;
  readonly publisherOrgId?: string;
  readonly includeUnpublished?: boolean;
  readonly sortBy?: 'relevance' | 'price_asc' | 'price_desc' | 'title_asc' | 'newest';
}

export interface MarketplaceSearchFacets {
  readonly byAssetKind: Readonly<Record<MarketplaceAssetKind, number>>;
  readonly byLicense: Readonly<Record<MarketplaceLicenseCode, number>>;
  readonly byBiome: Readonly<Record<string, number>>;
  readonly byHydrographicRegion: Readonly<Record<string, number>>;
}

export interface MarketplaceSearchResult {
  readonly schemaVersion: MarketplaceSchemaVersion;
  readonly totalMatched: number;
  readonly items: readonly UnifiedMarketplaceListing[];
  readonly facets: MarketplaceSearchFacets;
  readonly appliedFilters: Readonly<Record<string, unknown>>;
}

export interface RoyaltySplitInput {
  readonly grossPriceCents: number;
  readonly currency?: MarketplaceCurrency;
  readonly platformFeeBps?: number;
  readonly beneficiaries: readonly RoyaltyBeneficiaryShare[];
}

export interface RoyaltyBeneficiaryPayout {
  readonly beneficiaryId: string;
  readonly orgId?: string;
  readonly displayName: string;
  readonly isPrimaryOriginator: boolean;
  readonly shareBps: number;
  readonly baseCents: number;
  readonly remainderCents: number;
  readonly amountCents: number;
}

export interface MarketplaceRoyaltySplitBreakdown {
  readonly schemaVersion: MarketplaceSchemaVersion;
  readonly currency: MarketplaceCurrency;
  readonly grossPriceCents: number;
  readonly platformFeeBps: number;
  readonly originatorPoolBps: number;
  readonly platformFeeCents: number;
  readonly originatorPoolCents: number;
  readonly originatorCents: number;
  readonly coAuthorCentsSum: number;
  readonly roundingRemainderCents: number;
  readonly isFreeAsset: boolean;
  readonly payouts: readonly RoyaltyBeneficiaryPayout[];
  readonly conservationVerified: true;
}

export type RoyaltySplitErrorCode =
  | 'INVALID_GROSS_PRICE_CENTS'
  | 'PLATFORM_FEE_BPS_OUT_OF_RANGE'
  | 'EMPTY_BENEFICIARIES'
  | 'INVALID_BENEFICIARY_ENTRY'
  | 'DUPLICATE_BENEFICIARY_ID'
  | 'INVALID_BENEFICIARY_SHARE_SUM'
  | 'MULTIPLE_PRIMARY_ORIGINATORS';

export type MarketplaceRoyaltySplitResult =
  | {
      readonly ok: true;
      readonly split: MarketplaceRoyaltySplitBreakdown;
    }
  | {
      readonly ok: false;
      readonly errorCode: RoyaltySplitErrorCode;
      readonly message: string;
      readonly details: readonly string[];
    };

export interface MarketplaceLicenseGrant {
  readonly grantId: string;
  readonly listingId: string;
  readonly listingVersion: string;
  readonly buyerOrgId: string;
  readonly license: MarketplaceLicenseCode;
  readonly openDataLicenseLabel?: HydrographicOpenLicense;
  readonly contentDigestSha256: string;
  readonly issuedAtIso: string;
  readonly releaseMode: 'IMMEDIATE_FREE_RELEASE' | 'PAID_ROYALTY_SETTLED';
}

export interface MarketplaceSettlementStatement {
  readonly schemaVersion: MarketplaceSchemaVersion;
  readonly canonicalization: typeof MARKETPLACE_CANONICALIZATION;
  readonly purchaseId: string;
  readonly listingId: string;
  readonly listingVersion: string;
  readonly listingContentDigestSha256: string;
  readonly buyerOrgId: string;
  readonly publisherOrgId: string;
  readonly purchasedAtIso: string;
  readonly licenseGrant: MarketplaceLicenseGrant;
  readonly royaltySplit: MarketplaceRoyaltySplitBreakdown;
  readonly settlementDigestSha256: string;
}

export interface BeneficiaryRoyaltyBalance {
  readonly beneficiaryId: string;
  readonly orgId?: string;
  readonly displayName: string;
  readonly totalAccruedCentsByCurrency: Readonly<Record<MarketplaceCurrency, number>>;
  readonly settlementCount: number;
  readonly purchaseIds: readonly string[];
  readonly lastUpdatedAtIso: string;
}

export interface MarketplaceRoyaltyLedger {
  readonly schemaVersion: MarketplaceSchemaVersion;
  readonly settlementsByPurchaseId: Readonly<Record<string, MarketplaceSettlementStatement>>;
  readonly accruedBalancesByBeneficiary: Readonly<Record<string, BeneficiaryRoyaltyBalance>>;
  readonly platformAccruedByCurrency: Readonly<Record<MarketplaceCurrency, number>>;
  readonly purchaseOrder: readonly string[];
}

export interface MarketplacePurchaseRequest {
  readonly purchaseId: string;
  readonly buyerOrgId: string;
  readonly listing: UnifiedMarketplaceListing;
  readonly purchasedAtIso: string;
}

export type MarketplacePurchaseErrorCode =
  | 'INVALID_PURCHASE_REQUEST'
  | 'LISTING_NOT_PUBLISHED'
  | 'PURCHASE_ID_CONFLICT_DIFFERENT_PAYLOAD'
  | RoyaltySplitErrorCode;

export type MarketplacePurchaseSettlementResult =
  | {
      readonly ok: true;
      readonly idempotentReplay: boolean;
      readonly settlement: MarketplaceSettlementStatement;
      readonly ledger: MarketplaceRoyaltyLedger;
    }
  | {
      readonly ok: false;
      readonly errorCode: MarketplacePurchaseErrorCode;
      readonly message: string;
      readonly details: readonly string[];
      readonly ledger: MarketplaceRoyaltyLedger;
    };

export interface BeneficiaryRoyaltyStatement {
  readonly schemaVersion: MarketplaceSchemaVersion;
  readonly beneficiaryId: string;
  readonly orgId?: string;
  readonly displayName: string;
  readonly totalAccruedCentsByCurrency: Readonly<Record<MarketplaceCurrency, number>>;
  readonly settlementCount: number;
  readonly entries: readonly {
    readonly purchaseId: string;
    readonly listingId: string;
    readonly purchasedAtIso: string;
    readonly currency: MarketplaceCurrency;
    readonly shareBps: number;
    readonly amountCents: number;
    readonly remainderCents: number;
    readonly settlementDigestSha256: string;
  }[];
}

// ============================================================================
// Internal Helpers (Pure, Zero-Node-Imports, Strict-TS Safe)
// ============================================================================

const SHA256_HEX_REGEX = /^[0-9a-f]{64}$/i;

const PII_RULES: readonly {
  readonly kind: PiiFinding['kind'];
  readonly source: string;
  readonly flags: string;
  readonly maskLabel: string;
}[] = [
  {
    kind: 'cpf',
    source: '(?<!\\d)\\d{3}\\.\\d{3}\\.\\d{3}-\\d{2}(?!\\d)',
    flags: 'g',
    maskLabel: '[REDACTED_CPF]',
  },
  {
    kind: 'cpf',
    source: '(?<![\\p{L}\\p{N}])cpf[\\s:.-]*\\d{3}\\.?\\d{3}\\.?\\d{3}-?\\d{2}(?!\\d)',
    flags: 'giu',
    maskLabel: '[REDACTED_CPF]',
  },
  {
    kind: 'email',
    source: '(?<![\\w.+-])[a-zA-Z0-9._%+-]{1,64}@[a-zA-Z0-9.-]{1,128}\\.[a-zA-Z]{2,24}(?![\\w.-])',
    flags: 'g',
    maskLabel: '[REDACTED_EMAIL]',
  },
  {
    kind: 'phone',
    source: '(?<!\\d)(?:\\+?55[\\s-]?)?(?:\\(\\d{2}\\)|\\b\\d{2})[\\s-]?(?:9\\d{4}|\\d{4})[-\\s]\\d{4}(?!\\d)',
    flags: 'g',
    maskLabel: '[REDACTED_PHONE]',
  },
  {
    kind: 'secret_token',
    source:
      '(?:-----BEGIN [A-Z ]+ PRIVATE KEY-----|sk_(?:live|test)_[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{12,}\\.[A-Za-z0-9_-]{12,}\\.[A-Za-z0-9_-]{12,})',
    flags: 'g',
    maskLabel: '[REDACTED_SECRET]',
  },
];

function normalizeSearchToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function slugifyText(value: string): string {
  const normalized = normalizeSearchToken(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized.length > 0 ? normalized : 'marketplace-asset';
}

function isNonEmptyString(value: unknown, minLength = 1): value is string {
  return typeof value === 'string' && value.trim().length >= minLength;
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || value.trim().length < 10) {
    return false;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

function normalizeSha256Hex(digest: unknown): string | null {
  if (typeof digest !== 'string') {
    return null;
  }
  const trimmed = digest.trim();
  if (!SHA256_HEX_REGEX.test(trimmed)) {
    return null;
  }
  return trimmed.toLowerCase();
}

function dedupeStrings(items: readonly string[]): readonly string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const trimmed = item.trim();
    if (trimmed.length === 0) {
      continue;
    }
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

function scanFieldsForPii(
  fields: readonly { readonly field: string; readonly value: string }[],
): readonly PiiFinding[] {
  const findings: PiiFinding[] = [];
  for (const entry of fields) {
    if (entry.value.trim().length === 0) {
      continue;
    }
    for (const rule of PII_RULES) {
      const regex = new RegExp(rule.source, rule.flags);
      let matched = false;
      for (const hit of entry.value.matchAll(regex)) {
        if (hit[0] && !matched) {
          matched = true;
          findings.push({
            kind: rule.kind,
            field: entry.field,
            maskedPreview: rule.maskLabel,
          });
        }
      }
    }
  }
  return findings;
}

function normalizeLegacyLicense(raw?: string): {
  readonly ok: true;
  readonly license: MarketplaceLicenseCode;
  readonly openDataLicenseLabel?: HydrographicOpenLicense;
} | {
  readonly ok: false;
  readonly rawValue: string;
} {
  if (raw === undefined || raw.trim().length === 0) {
    return { ok: true, license: 'agpl_open' };
  }
  const token = raw.trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (token === 'agpl-open' || token === 'agpl' || token === 'agpl-3.0' || token === 'agpl-3.0-only') {
    return { ok: true, license: 'agpl_open' };
  }
  if (token === 'cc-by-4' || token === 'cc-by-4.0' || token === 'cc-by' || token === 'open-data') {
    return { ok: true, license: 'cc_by_4', openDataLicenseLabel: 'CC-BY-4.0' };
  }
  if (token === 'odbl' || token === 'odbl-1.0') {
    return { ok: true, license: 'cc_by_4', openDataLicenseLabel: 'ODbL' };
  }
  if (
    token === 'commercial-single-org' ||
    token === 'commercial' ||
    token === 'single-org' ||
    token === 'standard-commercial'
  ) {
    return { ok: true, license: 'commercial_single_org' };
  }
  if (token === 'commercial-enterprise' || token === 'enterprise' || token === 'multi-org') {
    return { ok: true, license: 'commercial_enterprise' };
  }
  return { ok: false, rawValue: raw };
}

function normalizeLegacyPriceCents(
  priceCents: number | undefined,
  priceBrl: number | undefined,
  warnings: string[],
): { readonly ok: true; readonly cents: number } | { readonly ok: false; readonly reason: string } {
  if (priceCents !== undefined) {
    if (!Number.isSafeInteger(priceCents) || priceCents < 0) {
      return {
        ok: false,
        reason: `priceCents legado inválido (${String(priceCents)}); esperado inteiro >= 0.`,
      };
    }
    return { ok: true, cents: priceCents };
  }
  if (priceBrl !== undefined) {
    if (typeof priceBrl !== 'number' || !Number.isFinite(priceBrl) || priceBrl < 0) {
      return {
        ok: false,
        reason: `priceBrl legado inválido (${String(priceBrl)}); esperado número finito >= 0.`,
      };
    }
    const converted = Math.round(priceBrl * 100);
    if (!Number.isSafeInteger(converted)) {
      return {
        ok: false,
        reason: `priceBrl legado excede limite de inteiro seguro em centavos.`,
      };
    }
    warnings.push(
      `Campo legado decimal priceBrl (${priceBrl}) convertido para priceCents inteiro (${converted}).`,
    );
    return { ok: true, cents: converted };
  }
  return { ok: true, cents: 0 };
}

function createZeroCurrencyMap(): Record<MarketplaceCurrency, number> {
  return {
    BRL: 0,
    USD: 0,
    EUR: 0,
  };
}

// ============================================================================
// Web Crypto Canonical SHA-256 Utility
// ============================================================================

/**
 * Computes a deterministic lowercase 64-hex SHA-256 digest of any JSON-serializable
 * payload canonicalized via RFC 8785 JCS, using standard Web Crypto
 * (`globalThis.crypto.subtle`).
 */
export async function computeCanonicalSha256Hex(payload: unknown): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('WEB_CRYPTO_SUBTLE_UNAVAILABLE');
  }
  const canonicalJson = jcsCanonicalize(payload);
  const utf8Bytes = new TextEncoder().encode(canonicalJson);
  const digestBuffer = await subtle.digest('SHA-256', utf8Bytes);
  const bytes = new Uint8Array(digestBuffer);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i] ?? 0;
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

// ============================================================================
// 1. Official IBGE / ANA / CNRH Hydrographic Regions Catalog Helpers
// ============================================================================

/**
 * Looks up one of the 12 official Brazilian Hydrographic Regions by code
 * (`'RH-01'..'RH-12'`), mnemonic (`'AMZ'..'ASU'`), or accent-insensitive name.
 */
export function findHydrographicRegionByCode(
  codeOrName: string,
): HydrographicRegionCatalogEntry | undefined {
  const needle = normalizeSearchToken(codeOrName);
  if (needle.length === 0) {
    return undefined;
  }
  for (const region of IBGE_HYDROGRAPHIC_REGIONS_CATALOG) {
    if (
      normalizeSearchToken(region.officialCode) === needle ||
      normalizeSearchToken(region.mnemonic) === needle ||
      normalizeSearchToken(region.name) === needle
    ) {
      return region;
    }
  }
  return undefined;
}

/**
 * Filters the 12 official Brazilian Hydrographic Regions by biome, state UF,
 * open license, area bounds, or text query.
 */
export function filterHydrographicRegions(
  filter: HydrographicRegionFilter = {},
): readonly HydrographicRegionCatalogEntry[] {
  const biomeNeedle = filter.biome !== undefined ? normalizeSearchToken(filter.biome) : null;
  const ufNeedle = filter.stateUf !== undefined ? filter.stateUf.trim().toUpperCase() : null;
  const textNeedle = filter.text !== undefined ? normalizeSearchToken(filter.text) : null;

  return IBGE_HYDROGRAPHIC_REGIONS_CATALOG.filter((region) => {
    if (biomeNeedle !== null && biomeNeedle.length > 0) {
      const hasBiome = region.predominantBiomes.some(
        (b) => normalizeSearchToken(b) === biomeNeedle,
      );
      if (!hasBiome) {
        return false;
      }
    }
    if (ufNeedle !== null && ufNeedle.length > 0) {
      if (!region.statesUf.includes(ufNeedle)) {
        return false;
      }
    }
    if (filter.openLicense !== undefined) {
      const supportsLicense =
        region.openLicense === filter.openLicense ||
        region.compatibleOpenLicenses.includes(filter.openLicense);
      if (!supportsLicense) {
        return false;
      }
    }
    if (filter.minAreaKm2 !== undefined && region.approximateAreaKm2 < filter.minAreaKm2) {
      return false;
    }
    if (filter.maxAreaKm2 !== undefined && region.approximateAreaKm2 > filter.maxAreaKm2) {
      return false;
    }
    if (textNeedle !== null && textNeedle.length > 0) {
      const haystack = normalizeSearchToken(
        [
          region.officialCode,
          region.mnemonic,
          region.name,
          ...region.predominantBiomes,
          ...region.statesUf,
          ...region.majorRivers,
          ...region.marketplaceTags,
        ].join(' '),
      );
      if (!haystack.includes(textNeedle)) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Builds the 12 public, free (`priceCents: 0`), published Marketplace listings
 * representing Brazil's official Hydrographic Regions (CNRH / ANA / IBGE), each
 * sealed with a deterministic Web Crypto SHA-256 digest of its canonical metadata.
 */
export async function buildBuiltinWatershedMarketplaceListings(
  publishedAtIso = '2026-01-01T00:00:00.000Z',
): Promise<readonly UnifiedMarketplaceListing[]> {
  const listings: UnifiedMarketplaceListing[] = [];

  for (const region of IBGE_HYDROGRAPHIC_REGIONS_CATALOG) {
    const contentDigestSha256 = await computeCanonicalSha256Hex({
      schemaVersion: MARKETPLACE_SCHEMA_VERSION,
      source: 'CNRH_ANA_IBGE_PUBLIC_HYDROGRAPHY',
      region,
    });

    const slug = `bacia-hidrografica-${region.officialCode.toLowerCase()}-${slugifyText(region.name)}`;
    listings.push({
      schemaVersion: MARKETPLACE_SCHEMA_VERSION,
      listingId: `watershed_${region.officialCode.toLowerCase()}_${region.mnemonic.toLowerCase()}`,
      slug,
      title: `Região Hidrográfica ${region.name} (${region.officialCode} — IBGE/ANA)`,
      summary:
        `Base hidrográfica oficial da Região Hidrográfica ${region.name} (${region.cnrhResolutionRef}), ` +
        `área aproximada de ${region.approximateAreaKm2} km², biomas predominantes: ${region.predominantBiomes.join(', ')}, ` +
        `referência geodésica SIRGAS 2000 (EPSG:${region.crsEpsg}) para modelagem hidrológica e GAC.`,
      assetKind: 'watershed_dataset',
      license: 'cc_by_4',
      openDataLicenseLabel: region.openLicense,
      version: '2026.1.0',
      status: 'PUBLISHED',
      publisherOrgId: 'org_public_ibge_ana_catalog',
      publisherDisplayName: 'Catálogo Público Hidrográfico CNRH / ANA / IBGE',
      contentDigestSha256,
      priceCents: 0,
      currency: 'BRL',
      platformFeeBps: 0,
      beneficiaries: [
        {
          beneficiaryId: 'beneficiary_public_ibge_ana',
          orgId: 'org_public_ibge_ana_catalog',
          displayName: 'Catálogo Público Hidrográfico CNRH / ANA / IBGE',
          shareBps: BASIS_POINTS_TOTAL,
          isPrimaryOriginator: true,
        },
      ],
      ownershipAttestation: {
        attestedByUserId: 'system_public_data_curator',
        attestedByName: 'Curadoria de Dados Abertos Hidrográficos',
        attestedAtIso: publishedAtIso,
        isOriginalAuthorOrAuthorizedRightsHolder: true,
        statement:
          `Dados públicos abertos da Divisão Hidrográfica Nacional (${region.cnrhResolutionRef}) ` +
          `redistribuídos sob licença aberta ${region.openLicense} com atribuição oficial a CNRH, ANA e IBGE.`,
        upstreamAttributionRef: `${region.cnrhResolutionRef} | IBGE / ANA (${region.openLicense})`,
      },
      geographicScope: {
        hydrographicRegionCode: region.officialCode,
        hydrographicRegionName: region.name,
        biomes: region.predominantBiomes,
        statesUf: region.statesUf,
        crsEpsg: region.crsEpsg,
        areaKm2: region.approximateAreaKm2,
        boundingBoxWgs84: region.boundingBoxWgs84,
      },
      tags: region.marketplaceTags,
      createdAtIso: publishedAtIso,
      publishedAtIso,
    });
  }

  return listings;
}

// ============================================================================
// 2. EX-05 Legacy Route & Contract Normalization Adapter
// ============================================================================

/**
 * Resolves historical EX-05 duplicate endpoints (`/api/v1/libraries`,
 * `/api/v1/datasets`, `/api/v1/templates`, with optional `/:id`) to the
 * unified `/api/v2/marketplace/listings` contract path.
 */
export function resolveLegacyMarketplaceRoute(legacyPath: string): {
  readonly matched: boolean;
  readonly legacyContract?: LegacyMarketplaceContractKind;
  readonly unifiedPath: string;
  readonly assetKind?: MarketplaceAssetKind;
  readonly resourceId?: string;
} {
  const cleaned = legacyPath.trim().replace(/\/+$/, '');
  const entries = Object.values(LEGACY_MARKETPLACE_ROUTE_MAP);
  for (const mapping of entries) {
    if (cleaned === mapping.legacyRoutePrefix) {
      return {
        matched: true,
        legacyContract: mapping.legacyContract,
        unifiedPath: mapping.unifiedRoute,
        assetKind: mapping.defaultAssetKind,
      };
    }
    const prefixWithSlash = `${mapping.legacyRoutePrefix}/`;
    if (cleaned.startsWith(prefixWithSlash)) {
      const resourceId = cleaned.slice(prefixWithSlash.length).trim();
      if (resourceId.length > 0 && !resourceId.includes('/')) {
        return {
          matched: true,
          legacyContract: mapping.legacyContract,
          unifiedPath: `/api/v2/marketplace/listings/${encodeURIComponent(resourceId)}?assetKind=${mapping.defaultAssetKind}`,
          assetKind: mapping.defaultAssetKind,
          resourceId,
        };
      }
    }
  }
  return {
    matched: false,
    unifiedPath: cleaned.length > 0 ? cleaned : '/api/v2/marketplace/listings',
  };
}

/**
 * Translates dispersed EX-05 legacy marketplace payloads (`library_v1`,
 * `dataset_v1`, `template_v1`) into the unified `ecbt.marketplace/2.0.0`
 * contract without breaking existing clients.
 */
export function normalizeLegacyMarketplaceListing(
  legacyRecord: LegacyMarketplaceRecord,
  migratedAtIso = '2026-01-01T00:00:00.000Z',
): LegacyNormalizationResult {
  if (!legacyRecord || typeof legacyRecord !== 'object') {
    return {
      ok: false,
      errorCode: 'UNKNOWN_LEGACY_CONTRACT',
      message: 'Payload legado ausente ou inválido.',
      details: ['Esperado objeto discriminado por legacyContract (library_v1 | dataset_v1 | template_v1).'],
    };
  }

  const warnings: string[] = [];
  const contract = legacyRecord.legacyContract;

  if (contract === 'library_v1') {
    const routeMapping = LEGACY_MARKETPLACE_ROUTE_MAP.library_v1;
    if (!isNonEmptyString(legacyRecord.libraryId) || !isNonEmptyString(legacyRecord.name) || !isNonEmptyString(legacyRecord.orgId)) {
      return {
        ok: false,
        errorCode: 'MISSING_REQUIRED_LEGACY_FIELD',
        message: 'Payload library_v1 sem libraryId, name ou orgId.',
        details: ['Campos obrigatórios em library_v1: libraryId, name, orgId, sha256.'],
      };
    }
    const digest = normalizeSha256Hex(legacyRecord.sha256);
    if (digest === null) {
      return {
        ok: false,
        errorCode: 'INVALID_LEGACY_SHA256',
        message: 'Hash sha256 inválido em library_v1.',
        details: ['contentDigestSha256 deve conter exatamente 64 dígitos hexadecimais.'],
      };
    }
    const licenseNormalized = normalizeLegacyLicense(legacyRecord.licenseType);
    if (!licenseNormalized.ok) {
      return {
        ok: false,
        errorCode: 'UNSUPPORTED_LEGACY_LICENSE',
        message: `Licença legada não suportada em library_v1: ${licenseNormalized.rawValue}.`,
        details: [`Licenças suportadas: ${MARKETPLACE_LICENSE_CODES.join(', ')}.`],
      };
    }
    const price = normalizeLegacyPriceCents(legacyRecord.priceCents, legacyRecord.priceBrl, warnings);
    if (!price.ok) {
      return {
        ok: false,
        errorCode: 'INVALID_LEGACY_PRICE',
        message: price.reason,
        details: [price.reason],
      };
    }

    const assetKindMap: Readonly<Record<string, MarketplaceAssetKind>> = {
      normative: 'normative_library',
      lca_factors: 'lca_factor_pack',
      solver_pack: 'solver_pipeline_pack',
      education: 'educational_module',
    };
    const assetKind: MarketplaceAssetKind =
      legacyRecord.category !== undefined
        ? (assetKindMap[legacyRecord.category] ?? 'normative_library')
        : 'normative_library';

    const createdAtIso = isValidIsoTimestamp(legacyRecord.createdAt)
      ? legacyRecord.createdAt
      : migratedAtIso;
    const publisherDisplayName = isNonEmptyString(legacyRecord.authorName)
      ? legacyRecord.authorName.trim()
      : legacyRecord.orgId.trim();
    const ownershipDeclared = legacyRecord.ownershipDeclared === true;
    const status: MarketplaceListingStatus =
      legacyRecord.published === true && ownershipDeclared ? 'PUBLISHED' : 'DRAFT';
    if (!ownershipDeclared) {
      warnings.push(
        'Registro library_v1 migrado sem declaração explícita de titularidade; status mantido em DRAFT até verificação.',
      );
    }

    const listing: UnifiedMarketplaceListing = {
      schemaVersion: MARKETPLACE_SCHEMA_VERSION,
      listingId: `lib_${legacyRecord.libraryId.trim()}`,
      slug: slugifyText(legacyRecord.name),
      title: legacyRecord.name.trim(),
      summary: legacyRecord.description.trim(),
      assetKind,
      license: licenseNormalized.license,
      ...(licenseNormalized.openDataLicenseLabel !== undefined
        ? { openDataLicenseLabel: licenseNormalized.openDataLicenseLabel }
        : {}),
      version: isNonEmptyString(legacyRecord.version) ? legacyRecord.version.trim() : '1.0.0',
      status,
      publisherOrgId: legacyRecord.orgId.trim(),
      publisherDisplayName,
      contentDigestSha256: digest,
      priceCents: price.cents,
      currency: legacyRecord.currency ?? 'BRL',
      platformFeeBps: price.cents === 0 ? 0 : DEFAULT_PLATFORM_FEE_BPS,
      beneficiaries: [
        {
          beneficiaryId: legacyRecord.orgId.trim(),
          orgId: legacyRecord.orgId.trim(),
          displayName: publisherDisplayName,
          shareBps: BASIS_POINTS_TOTAL,
          isPrimaryOriginator: true,
        },
      ],
      ownershipAttestation: {
        attestedByUserId: isNonEmptyString(legacyRecord.declarantUserId)
          ? legacyRecord.declarantUserId.trim()
          : `legacy_${legacyRecord.orgId.trim()}`,
        attestedByName: isNonEmptyString(legacyRecord.declarantName)
          ? legacyRecord.declarantName.trim()
          : publisherDisplayName,
        attestedAtIso: createdAtIso,
        isOriginalAuthorOrAuthorizedRightsHolder: ownershipDeclared,
        statement: isNonEmptyString(legacyRecord.ownershipStatement)
          ? legacyRecord.ownershipStatement.trim()
          : ownershipDeclared
            ? `Titularidade declarada no contrato legado library_v1 para o ativo ${legacyRecord.libraryId.trim()}.`
            : 'Pendente de declaração formal de titularidade.',
      },
      tags: dedupeStrings([...(legacyRecord.tags ?? []), 'migrated-library-v1']),
      createdAtIso,
      ...(status === 'PUBLISHED' ? { publishedAtIso: createdAtIso } : {}),
      legacyMigration: {
        legacyContract: 'library_v1',
        legacyId: legacyRecord.libraryId.trim(),
        legacyRoute: `${routeMapping.legacyRoutePrefix}/${encodeURIComponent(legacyRecord.libraryId.trim())}`,
        unifiedRoute: `/api/v2/marketplace/listings/${encodeURIComponent(`lib_${legacyRecord.libraryId.trim()}`)}`,
        migratedAtIso,
        notes: [...warnings],
      },
    };

    return { ok: true, listing, routeMapping, warnings };
  }

  if (contract === 'dataset_v1') {
    const routeMapping = LEGACY_MARKETPLACE_ROUTE_MAP.dataset_v1;
    if (
      !isNonEmptyString(legacyRecord.datasetId) ||
      !isNonEmptyString(legacyRecord.title) ||
      !isNonEmptyString(legacyRecord.publisherOrgId)
    ) {
      return {
        ok: false,
        errorCode: 'MISSING_REQUIRED_LEGACY_FIELD',
        message: 'Payload dataset_v1 sem datasetId, title ou publisherOrgId.',
        details: ['Campos obrigatórios em dataset_v1: datasetId, title, publisherOrgId, digestSha256.'],
      };
    }
    const digest = normalizeSha256Hex(legacyRecord.digestSha256);
    if (digest === null) {
      return {
        ok: false,
        errorCode: 'INVALID_LEGACY_SHA256',
        message: 'Hash digestSha256 inválido em dataset_v1.',
        details: ['contentDigestSha256 deve conter exatamente 64 dígitos hexadecimais.'],
      };
    }
    const licenseNormalized = normalizeLegacyLicense(legacyRecord.openLicense ?? 'CC-BY-4.0');
    if (!licenseNormalized.ok) {
      return {
        ok: false,
        errorCode: 'UNSUPPORTED_LEGACY_LICENSE',
        message: `Licença legada não suportada em dataset_v1: ${licenseNormalized.rawValue}.`,
        details: [`Licenças suportadas: ${MARKETPLACE_LICENSE_CODES.join(', ')}, CC-BY-4.0, ODbL.`],
      };
    }
    const price = normalizeLegacyPriceCents(legacyRecord.priceCents, legacyRecord.priceBrl, warnings);
    if (!price.ok) {
      return {
        ok: false,
        errorCode: 'INVALID_LEGACY_PRICE',
        message: price.reason,
        details: [price.reason],
      };
    }

    const matchedRegion =
      legacyRecord.hydrographicRegionCode !== undefined
        ? findHydrographicRegionByCode(legacyRecord.hydrographicRegionCode)
        : undefined;
    if (legacyRecord.hydrographicRegionCode !== undefined && matchedRegion === undefined) {
      warnings.push(
        `Código de região hidrográfica '${legacyRecord.hydrographicRegionCode}' não encontrado no catálogo oficial CNRH/IBGE.`,
      );
    }

    const biomes = legacyRecord.biomes ?? matchedRegion?.predominantBiomes;
    const statesUf = legacyRecord.statesUf ?? matchedRegion?.statesUf;
    const crsEpsg = legacyRecord.crsEpsg ?? matchedRegion?.crsEpsg;
    const geographicScope: MarketplaceGeographicScope | undefined =
      matchedRegion !== undefined || biomes !== undefined || statesUf !== undefined || crsEpsg !== undefined
        ? {
            ...(matchedRegion !== undefined
              ? {
                  hydrographicRegionCode: matchedRegion.officialCode,
                  hydrographicRegionName: matchedRegion.name,
                  areaKm2: matchedRegion.approximateAreaKm2,
                  boundingBoxWgs84: matchedRegion.boundingBoxWgs84,
                }
              : {}),
            ...(biomes !== undefined ? { biomes } : {}),
            ...(statesUf !== undefined ? { statesUf } : {}),
            ...(crsEpsg !== undefined ? { crsEpsg } : {}),
          }
        : undefined;

    const createdAtIso = isValidIsoTimestamp(legacyRecord.createdAtIso)
      ? legacyRecord.createdAtIso
      : migratedAtIso;
    const publisherDisplayName = isNonEmptyString(legacyRecord.publisherName)
      ? legacyRecord.publisherName.trim()
      : legacyRecord.publisherOrgId.trim();
    const ownershipDeclared = legacyRecord.ownershipDeclared === true;
    const requestedPublished = legacyRecord.status?.trim().toUpperCase() === 'PUBLISHED';
    const status: MarketplaceListingStatus = requestedPublished && ownershipDeclared ? 'PUBLISHED' : 'DRAFT';
    if (!ownershipDeclared) {
      warnings.push(
        'Registro dataset_v1 migrado sem declaração explícita de titularidade; status mantido em DRAFT até verificação.',
      );
    }

    const listing: UnifiedMarketplaceListing = {
      schemaVersion: MARKETPLACE_SCHEMA_VERSION,
      listingId: `ds_${legacyRecord.datasetId.trim()}`,
      slug: slugifyText(legacyRecord.title),
      title: legacyRecord.title.trim(),
      summary: legacyRecord.abstract.trim(),
      assetKind: 'watershed_dataset',
      license: licenseNormalized.license,
      ...(licenseNormalized.openDataLicenseLabel !== undefined
        ? { openDataLicenseLabel: licenseNormalized.openDataLicenseLabel }
        : {}),
      version: isNonEmptyString(legacyRecord.version) ? legacyRecord.version.trim() : '1.0.0',
      status,
      publisherOrgId: legacyRecord.publisherOrgId.trim(),
      publisherDisplayName,
      contentDigestSha256: digest,
      priceCents: price.cents,
      currency: legacyRecord.currency ?? 'BRL',
      platformFeeBps: price.cents === 0 ? 0 : DEFAULT_PLATFORM_FEE_BPS,
      beneficiaries: [
        {
          beneficiaryId: legacyRecord.publisherOrgId.trim(),
          orgId: legacyRecord.publisherOrgId.trim(),
          displayName: publisherDisplayName,
          shareBps: BASIS_POINTS_TOTAL,
          isPrimaryOriginator: true,
        },
      ],
      ownershipAttestation: {
        attestedByUserId: isNonEmptyString(legacyRecord.declarantUserId)
          ? legacyRecord.declarantUserId.trim()
          : `legacy_${legacyRecord.publisherOrgId.trim()}`,
        attestedByName: isNonEmptyString(legacyRecord.declarantName)
          ? legacyRecord.declarantName.trim()
          : publisherDisplayName,
        attestedAtIso: createdAtIso,
        isOriginalAuthorOrAuthorizedRightsHolder: ownershipDeclared,
        statement: isNonEmptyString(legacyRecord.ownershipStatement)
          ? legacyRecord.ownershipStatement.trim()
          : ownershipDeclared
            ? `Titularidade ou licença aberta declarada no contrato legado dataset_v1 para ${legacyRecord.datasetId.trim()}.`
            : 'Pendente de declaração formal de titularidade.',
        ...(isNonEmptyString(legacyRecord.upstreamAttributionRef)
          ? { upstreamAttributionRef: legacyRecord.upstreamAttributionRef.trim() }
          : {}),
      },
      ...(geographicScope !== undefined ? { geographicScope } : {}),
      tags: dedupeStrings([
        ...(legacyRecord.tags ?? []),
        ...(matchedRegion !== undefined ? matchedRegion.marketplaceTags : []),
        'migrated-dataset-v1',
      ]),
      createdAtIso,
      ...(status === 'PUBLISHED' ? { publishedAtIso: createdAtIso } : {}),
      legacyMigration: {
        legacyContract: 'dataset_v1',
        legacyId: legacyRecord.datasetId.trim(),
        legacyRoute: `${routeMapping.legacyRoutePrefix}/${encodeURIComponent(legacyRecord.datasetId.trim())}`,
        unifiedRoute: `/api/v2/marketplace/listings/${encodeURIComponent(`ds_${legacyRecord.datasetId.trim()}`)}`,
        migratedAtIso,
        notes: [...warnings],
      },
    };

    return { ok: true, listing, routeMapping, warnings };
  }

  if (contract === 'template_v1') {
    const routeMapping = LEGACY_MARKETPLACE_ROUTE_MAP.template_v1;
    if (
      !isNonEmptyString(legacyRecord.templateId) ||
      !isNonEmptyString(legacyRecord.projectTitle) ||
      !isNonEmptyString(legacyRecord.ownerOrgId)
    ) {
      return {
        ok: false,
        errorCode: 'MISSING_REQUIRED_LEGACY_FIELD',
        message: 'Payload template_v1 sem templateId, projectTitle ou ownerOrgId.',
        details: ['Campos obrigatórios em template_v1: templateId, projectTitle, ownerOrgId, bundleSha256.'],
      };
    }
    const digest = normalizeSha256Hex(legacyRecord.bundleSha256);
    if (digest === null) {
      return {
        ok: false,
        errorCode: 'INVALID_LEGACY_SHA256',
        message: 'Hash bundleSha256 inválido em template_v1.',
        details: ['contentDigestSha256 deve conter exatamente 64 dígitos hexadecimais.'],
      };
    }
    const licenseNormalized = normalizeLegacyLicense(legacyRecord.licenseCode ?? 'commercial_single_org');
    if (!licenseNormalized.ok) {
      return {
        ok: false,
        errorCode: 'UNSUPPORTED_LEGACY_LICENSE',
        message: `Licença legada não suportada em template_v1: ${licenseNormalized.rawValue}.`,
        details: [`Licenças suportadas: ${MARKETPLACE_LICENSE_CODES.join(', ')}.`],
      };
    }
    const price = normalizeLegacyPriceCents(legacyRecord.priceCents, legacyRecord.priceBrl, warnings);
    if (!price.ok) {
      return {
        ok: false,
        errorCode: 'INVALID_LEGACY_PRICE',
        message: price.reason,
        details: [price.reason],
      };
    }

    const ownerOrgId = legacyRecord.ownerOrgId.trim();
    const ownerDisplayName = isNonEmptyString(legacyRecord.ownerDisplayName)
      ? legacyRecord.ownerDisplayName.trim()
      : ownerOrgId;

    let beneficiaries: readonly RoyaltyBeneficiaryShare[];
    if (legacyRecord.coAuthors === undefined || legacyRecord.coAuthors.length === 0) {
      beneficiaries = [
        {
          beneficiaryId: ownerOrgId,
          orgId: ownerOrgId,
          displayName: ownerDisplayName,
          shareBps: BASIS_POINTS_TOTAL,
          isPrimaryOriginator: true,
        },
      ];
    } else {
      let coSum = 0;
      for (const co of legacyRecord.coAuthors) {
        if (!Number.isSafeInteger(co.shareBps) || co.shareBps <= 0) {
          return {
            ok: false,
            errorCode: 'INVALID_LEGACY_ROYALTY_SHARES',
            message: 'shareBps inválido em coAuthors de template_v1.',
            details: ['Cada co-autor deve possuir shareBps inteiro > 0.'],
          };
        }
        coSum += co.shareBps;
      }
      if (coSum > BASIS_POINTS_TOTAL) {
        return {
          ok: false,
          errorCode: 'INVALID_LEGACY_ROYALTY_SHARES',
          message: `Soma de shareBps em coAuthors (${coSum}) excede 10000.`,
          details: ['A soma de shareBps dos beneficiários deve totalizar exatamente 10000 bps.'],
        };
      }
      if (coSum < BASIS_POINTS_TOTAL) {
        const ownerShare = BASIS_POINTS_TOTAL - coSum;
        beneficiaries = [
          {
            beneficiaryId: ownerOrgId,
            orgId: ownerOrgId,
            displayName: ownerDisplayName,
            shareBps: ownerShare,
            isPrimaryOriginator: true,
          },
          ...legacyRecord.coAuthors.map((co) => ({
            beneficiaryId: co.beneficiaryId,
            ...(co.orgId !== undefined ? { orgId: co.orgId } : {}),
            displayName: co.displayName,
            shareBps: co.shareBps,
            isPrimaryOriginator: false,
          })),
        ];
        warnings.push(
          `Participação remanescente de ${ownerShare} bps alocada automaticamente ao originador principal (${ownerOrgId}).`,
        );
      } else {
        const hasPrimary = legacyRecord.coAuthors.some((co) => co.isPrimaryOriginator === true);
        beneficiaries = legacyRecord.coAuthors.map((co, idx) => ({
          beneficiaryId: co.beneficiaryId,
          ...(co.orgId !== undefined ? { orgId: co.orgId } : {}),
          displayName: co.displayName,
          shareBps: co.shareBps,
          isPrimaryOriginator: hasPrimary ? co.isPrimaryOriginator === true : idx === 0,
        }));
      }
    }

    const platformFeeBps =
      legacyRecord.platformFeeBps !== undefined
        ? legacyRecord.platformFeeBps
        : price.cents === 0
          ? 0
          : DEFAULT_PLATFORM_FEE_BPS;

    const splitValidation = computeMarketplaceRoyaltySplit({
      grossPriceCents: price.cents,
      currency: legacyRecord.currency ?? 'BRL',
      platformFeeBps,
      beneficiaries,
    });
    if (!splitValidation.ok) {
      return {
        ok: false,
        errorCode: 'INVALID_LEGACY_ROYALTY_SHARES',
        message: splitValidation.message,
        details: splitValidation.details,
      };
    }

    const matchedRegion =
      legacyRecord.hydrographicRegionCode !== undefined
        ? findHydrographicRegionByCode(legacyRecord.hydrographicRegionCode)
        : undefined;
    const biomes = legacyRecord.biomes ?? matchedRegion?.predominantBiomes;
    const statesUf = legacyRecord.statesUf ?? matchedRegion?.statesUf;
    const geographicScope: MarketplaceGeographicScope | undefined =
      matchedRegion !== undefined || biomes !== undefined || statesUf !== undefined
        ? {
            ...(matchedRegion !== undefined
              ? {
                  hydrographicRegionCode: matchedRegion.officialCode,
                  hydrographicRegionName: matchedRegion.name,
                  crsEpsg: matchedRegion.crsEpsg,
                  areaKm2: matchedRegion.approximateAreaKm2,
                  boundingBoxWgs84: matchedRegion.boundingBoxWgs84,
                }
              : {}),
            ...(biomes !== undefined ? { biomes } : {}),
            ...(statesUf !== undefined ? { statesUf } : {}),
          }
        : undefined;

    const createdAtIso = isValidIsoTimestamp(legacyRecord.createdAtIso)
      ? legacyRecord.createdAtIso
      : migratedAtIso;
    const ownershipAttested = legacyRecord.ownershipAttested === true;
    const hasPublishedAt = isValidIsoTimestamp(legacyRecord.publishedAtIso);
    const status: MarketplaceListingStatus = hasPublishedAt && ownershipAttested ? 'PUBLISHED' : 'DRAFT';
    if (!ownershipAttested) {
      warnings.push(
        'Registro template_v1 migrado sem atesto explícito de titularidade; status mantido em DRAFT até verificação.',
      );
    }

    const listing: UnifiedMarketplaceListing = {
      schemaVersion: MARKETPLACE_SCHEMA_VERSION,
      listingId: `tpl_${legacyRecord.templateId.trim()}`,
      slug: slugifyText(legacyRecord.projectTitle),
      title: legacyRecord.projectTitle.trim(),
      summary: legacyRecord.summary.trim(),
      assetKind: 'twin_template',
      license: licenseNormalized.license,
      ...(licenseNormalized.openDataLicenseLabel !== undefined
        ? { openDataLicenseLabel: licenseNormalized.openDataLicenseLabel }
        : {}),
      version: isNonEmptyString(legacyRecord.version) ? legacyRecord.version.trim() : '1.0.0',
      status,
      publisherOrgId: ownerOrgId,
      publisherDisplayName: ownerDisplayName,
      contentDigestSha256: digest,
      priceCents: price.cents,
      currency: legacyRecord.currency ?? 'BRL',
      platformFeeBps,
      beneficiaries,
      ownershipAttestation: {
        attestedByUserId: isNonEmptyString(legacyRecord.declarantUserId)
          ? legacyRecord.declarantUserId.trim()
          : `legacy_${ownerOrgId}`,
        attestedByName: isNonEmptyString(legacyRecord.declarantName)
          ? legacyRecord.declarantName.trim()
          : ownerDisplayName,
        attestedAtIso: createdAtIso,
        isOriginalAuthorOrAuthorizedRightsHolder: ownershipAttested,
        statement: isNonEmptyString(legacyRecord.ownershipStatement)
          ? legacyRecord.ownershipStatement.trim()
          : ownershipAttested
            ? `Titularidade original atestada no contrato legado template_v1 para o gêmeo ${legacyRecord.templateId.trim()}.`
            : 'Pendente de declaração formal de titularidade.',
      },
      ...(geographicScope !== undefined ? { geographicScope } : {}),
      tags: dedupeStrings([...(legacyRecord.tags ?? []), 'migrated-template-v1']),
      createdAtIso,
      ...(status === 'PUBLISHED' && legacyRecord.publishedAtIso !== undefined
        ? { publishedAtIso: legacyRecord.publishedAtIso }
        : {}),
      legacyMigration: {
        legacyContract: 'template_v1',
        legacyId: legacyRecord.templateId.trim(),
        legacyRoute: `${routeMapping.legacyRoutePrefix}/${encodeURIComponent(legacyRecord.templateId.trim())}`,
        unifiedRoute: `/api/v2/marketplace/listings/${encodeURIComponent(`tpl_${legacyRecord.templateId.trim()}`)}`,
        migratedAtIso,
        notes: [...warnings],
      },
    };

    return { ok: true, listing, routeMapping, warnings };
  }

  return {
    ok: false,
    errorCode: 'UNKNOWN_LEGACY_CONTRACT',
    message: `Contrato legado não reconhecido: ${String(contract)}.`,
    details: ['Contratos legados suportados (EX-05): library_v1, dataset_v1, template_v1.'],
  };
}

// ============================================================================
// 3. Ownership Verification, Anti-Piracy, Anti-PII & Anti-Greenwash Gate
// ============================================================================

/**
 * Verifies publisher ownership claim before releasing a Marketplace asset to
 * status `'PUBLISHED'`:
 * - Requires non-empty `publisherOrgId`;
 * - Requires valid 64-hex `contentDigestSha256`;
 * - Requires complete, affirmative `ownershipAttestation`;
 * - Blocks piracy/unauthorized resale (`DUPLICATE_CONTENT_OTHER_OWNER_BLOCKED`)
 *   whenever another organization already holds a `'PUBLISHED'` listing with
 *   the identical `contentDigestSha256`;
 * - Audits public copy for LGPD PII / secret leakage (`PII_EXPOSURE_DETECTED`)
 *   and ISO 14021 / EU 2024/825 greenwashing (`ANTI_GREENWASH_VIOLATION`).
 */
export function verifyListingOwnershipClaim(
  candidate: ListingOwnershipClaimCandidate,
  existingCatalog: readonly UnifiedMarketplaceListing[],
): OwnershipVerificationResult {
  const errorCodes: OwnershipVerificationErrorCode[] = [];
  const reasons: string[] = [];
  const warnings: string[] = [];

  const normalizedOrgId = isNonEmptyString(candidate.publisherOrgId, 2)
    ? candidate.publisherOrgId.trim()
    : null;
  if (normalizedOrgId === null) {
    errorCodes.push('MISSING_PUBLISHER_ORG_ID');
    reasons.push('publisherOrgId é obrigatório e deve identificar formalmente a organização publicadora.');
  }

  const normalizedDigest = normalizeSha256Hex(candidate.contentDigestSha256);
  if (normalizedDigest === null) {
    errorCodes.push('INVALID_CONTENT_DIGEST_SHA256');
    reasons.push('contentDigestSha256 deve ser um hash SHA-256 válido de exatamente 64 dígitos hexadecimais.');
  }

  const att = candidate.ownershipAttestation;
  const attestationValid =
    att !== undefined &&
    isNonEmptyString(att.attestedByUserId) &&
    isNonEmptyString(att.attestedByName) &&
    isValidIsoTimestamp(att.attestedAtIso) &&
    att.isOriginalAuthorOrAuthorizedRightsHolder === true &&
    isNonEmptyString(att.statement, 12);

  if (!attestationValid) {
    errorCodes.push('MISSING_OR_INVALID_OWNERSHIP_ATTESTATION');
    reasons.push(
      'ownershipAttestation completa e afirmativa (declarante, data ISO-8601, confirmação de titularidade e declaração >= 12 caracteres) é obrigatória.',
    );
  }

  let conflictingListingId: string | undefined;
  let conflictingOwnerOrgId: string | undefined;

  if (normalizedDigest !== null && normalizedOrgId !== null) {
    for (const existing of existingCatalog) {
      if (existing.status !== 'PUBLISHED') {
        continue;
      }
      if (existing.contentDigestSha256.toLowerCase() !== normalizedDigest) {
        continue;
      }
      if (existing.publisherOrgId.trim() !== normalizedOrgId) {
        errorCodes.push('DUPLICATE_CONTENT_OTHER_OWNER_BLOCKED');
        conflictingListingId = existing.listingId;
        conflictingOwnerOrgId = existing.publisherOrgId;
        reasons.push(
          `Bloqueio antipirataria: conteúdo SHA-256 ${normalizedDigest} já publicado pela organização titular '${existing.publisherOrgId}' (ativo '${existing.listingId}').`,
        );
        break;
      }
      if (candidate.listingId === undefined || existing.listingId !== candidate.listingId) {
        warnings.push(
          `Mesma organização já possui ativo publicado ('${existing.listingId}') com este contentDigestSha256; verifique se deseja versionar o item existente.`,
        );
      }
    }
  }

  const piiFindings = scanFieldsForPii([
    { field: 'title', value: candidate.title ?? '' },
    { field: 'summary', value: candidate.summary ?? '' },
    { field: 'publisherDisplayName', value: candidate.publisherDisplayName ?? '' },
    { field: 'tags', value: (candidate.tags ?? []).join(' ') },
    { field: 'ownershipAttestation.statement', value: att?.statement ?? '' },
  ]);

  if (piiFindings.length > 0) {
    errorCodes.push('PII_EXPOSURE_DETECTED');
    const summaryKinds = dedupeStrings(piiFindings.map((f) => `${f.kind}@${f.field}`)).join(', ');
    reasons.push(
      `Conformidade LGPD anti-PII bloqueou publicação: dados sensíveis ou credenciais detectados em campos públicos (${summaryKinds}).`,
    );
  }

  const publicCopyForGreenwashAudit = [
    candidate.title ?? '',
    candidate.summary ?? '',
    (candidate.tags ?? []).join(' '),
    att?.statement ?? '',
  ].join('\n');

  const antiGreenwash = auditClaimAntiGreenwash(publicCopyForGreenwashAudit);
  if (!antiGreenwash.ok) {
    errorCodes.push('ANTI_GREENWASH_VIOLATION');
    const codes = dedupeStrings(antiGreenwash.violations.map((v) => v.code)).join(', ');
    reasons.push(
      `Conformidade anti-greenwash ISO 14021 / Diretiva UE 2024/825 bloqueou publicação (${codes}).`,
    );
  }

  const ok = errorCodes.length === 0;
  return {
    ok,
    eligibleStatus: ok ? 'PUBLISHED' : 'REJECTED',
    normalizedDigestSha256: normalizedDigest,
    errorCodes,
    reasons,
    warnings,
    ...(conflictingListingId !== undefined ? { conflictingListingId } : {}),
    ...(conflictingOwnerOrgId !== undefined ? { conflictingOwnerOrgId } : {}),
    piiFindings,
    antiGreenwashViolations: antiGreenwash.violations,
  };
}

/**
 * Publishes an asset into the unified `ecbt.marketplace/2.0.0` catalog ONLY
 * after passing ownership verification, anti-piracy checks, anti-PII &
 * anti-greenwash compliance, and exact royalty split validation.
 * Returns a new immutable catalog array on success; never mutates input.
 */
export function publishMarketplaceListing(
  input: PublishMarketplaceListingInput,
  existingCatalog: readonly UnifiedMarketplaceListing[],
  publishedAtFallbackIso = '2026-01-01T00:00:00.000Z',
): PublishMarketplaceListingResult {
  const errorCodes: PublishMarketplaceListingErrorCode[] = [];
  const reasons: string[] = [];

  if (
    !isNonEmptyString(input.listingId) ||
    !isNonEmptyString(input.title, 3) ||
    !isNonEmptyString(input.summary, 10) ||
    !isNonEmptyString(input.version) ||
    !isNonEmptyString(input.publisherDisplayName)
  ) {
    errorCodes.push('INVALID_LISTING_METADATA');
    reasons.push(
      'Metadados obrigatórios inválidos: listingId, title (>=3), summary (>=10), version e publisherDisplayName são obrigatórios.',
    );
  }

  const verification = verifyListingOwnershipClaim(
    {
      listingId: input.listingId,
      title: input.title,
      summary: input.summary,
      publisherOrgId: input.publisherOrgId,
      publisherDisplayName: input.publisherDisplayName,
      contentDigestSha256: input.contentDigestSha256,
      ...(input.tags !== undefined ? { tags: input.tags } : {}),
      ownershipAttestation: input.ownershipAttestation,
    },
    existingCatalog,
  );

  if (!verification.ok) {
    for (const code of verification.errorCodes) {
      errorCodes.push(code);
    }
    for (const reason of verification.reasons) {
      reasons.push(reason);
    }
  }

  const beneficiaries: readonly RoyaltyBeneficiaryShare[] =
    input.beneficiaries !== undefined && input.beneficiaries.length > 0
      ? input.beneficiaries
      : [
          {
            beneficiaryId: input.publisherOrgId.trim(),
            orgId: input.publisherOrgId.trim(),
            displayName: input.publisherDisplayName.trim(),
            shareBps: BASIS_POINTS_TOTAL,
            isPrimaryOriginator: true,
          },
        ];

  const currency: MarketplaceCurrency = input.currency ?? 'BRL';
  const platformFeeBps =
    input.platformFeeBps !== undefined
      ? input.platformFeeBps
      : input.priceCents === 0
        ? 0
        : DEFAULT_PLATFORM_FEE_BPS;

  const splitValidation = computeMarketplaceRoyaltySplit({
    grossPriceCents: input.priceCents,
    currency,
    platformFeeBps,
    beneficiaries,
  });

  if (!splitValidation.ok) {
    errorCodes.push(splitValidation.errorCode);
    reasons.push(splitValidation.message);
  }

  if (errorCodes.length > 0 || verification.normalizedDigestSha256 === null) {
    return {
      ok: false,
      listingStatus: 'REJECTED',
      errorCodes,
      reasons,
      verification,
      catalog: existingCatalog,
    };
  }

  const publishedAtIso = isValidIsoTimestamp(input.publishedAtIso)
    ? input.publishedAtIso
    : publishedAtFallbackIso;
  const createdAtIso = isValidIsoTimestamp(input.createdAtIso)
    ? input.createdAtIso
    : publishedAtIso;

  const listing: UnifiedMarketplaceListing = {
    schemaVersion: MARKETPLACE_SCHEMA_VERSION,
    listingId: input.listingId.trim(),
    slug: isNonEmptyString(input.slug) ? slugifyText(input.slug) : slugifyText(input.title),
    title: input.title.trim(),
    summary: input.summary.trim(),
    assetKind: input.assetKind,
    license: input.license,
    ...(input.openDataLicenseLabel !== undefined
      ? { openDataLicenseLabel: input.openDataLicenseLabel }
      : {}),
    version: input.version.trim(),
    status: 'PUBLISHED',
    publisherOrgId: input.publisherOrgId.trim(),
    publisherDisplayName: input.publisherDisplayName.trim(),
    contentDigestSha256: verification.normalizedDigestSha256,
    priceCents: input.priceCents,
    currency,
    platformFeeBps,
    beneficiaries,
    ownershipAttestation: input.ownershipAttestation,
    ...(input.geographicScope !== undefined ? { geographicScope: input.geographicScope } : {}),
    tags: dedupeStrings(input.tags ?? []),
    createdAtIso,
    publishedAtIso,
    ...(input.legacyMigration !== undefined ? { legacyMigration: input.legacyMigration } : {}),
  };

  const withoutExistingSameId = existingCatalog.filter((item) => item.listingId !== listing.listingId);
  const nextCatalog: readonly UnifiedMarketplaceListing[] = [...withoutExistingSameId, listing];

  return {
    ok: true,
    listing,
    verification,
    catalog: nextCatalog,
  };
}

// ============================================================================
// 4. Unified Public Catalog Search & Faceted Geographic Filtering
// ============================================================================

/**
 * Searches and filters the unified Marketplace catalog by text, asset kind,
 * license, biome, Brazilian Hydrographic Region (`RH-01..RH-12` / mnemonic /
 * name), state UF, price ceiling/floor, and publisher.
 * By default returns only `'PUBLISHED'` assets.
 */
export function searchMarketplaceCatalog(
  catalog: readonly UnifiedMarketplaceListing[],
  query: MarketplaceSearchQuery = {},
): MarketplaceSearchResult {
  const textNeedle = query.text !== undefined ? normalizeSearchToken(query.text) : '';
  const allowedKinds = new Set<MarketplaceAssetKind>([
    ...(query.assetKinds ?? []),
    ...(query.assetKind !== undefined ? [query.assetKind] : []),
  ]);
  const allowedLicenses = new Set<MarketplaceLicenseCode>([
    ...(query.licenses ?? []),
    ...(query.license !== undefined ? [query.license] : []),
  ]);
  const biomeNeedles = [
    ...(query.biomes ?? []),
    ...(query.biome !== undefined ? [query.biome] : []),
  ]
    .map((b) => normalizeSearchToken(b))
    .filter((b) => b.length > 0);

  const resolvedRegion =
    query.hydrographicRegionCode !== undefined
      ? findHydrographicRegionByCode(query.hydrographicRegionCode)
      : undefined;
  const rawRegionNeedle =
    query.hydrographicRegionCode !== undefined
      ? normalizeSearchToken(query.hydrographicRegionCode)
      : '';
  const stateUfNeedle =
    query.stateUf !== undefined ? query.stateUf.trim().toUpperCase() : '';
  const publisherNeedle =
    query.publisherOrgId !== undefined ? query.publisherOrgId.trim() : '';

  const scored: { readonly listing: UnifiedMarketplaceListing; readonly score: number }[] = [];

  for (const listing of catalog) {
    if (query.includeUnpublished !== true && listing.status !== 'PUBLISHED') {
      continue;
    }
    if (allowedKinds.size > 0 && !allowedKinds.has(listing.assetKind)) {
      continue;
    }
    if (allowedLicenses.size > 0 && !allowedLicenses.has(listing.license)) {
      continue;
    }
    if (query.freeOnly === true && listing.priceCents !== 0) {
      continue;
    }
    if (query.minPriceCents !== undefined && listing.priceCents < query.minPriceCents) {
      continue;
    }
    if (query.maxPriceCents !== undefined && listing.priceCents > query.maxPriceCents) {
      continue;
    }
    if (publisherNeedle.length > 0 && listing.publisherOrgId.trim() !== publisherNeedle) {
      continue;
    }

    if (biomeNeedles.length > 0) {
      const listingBiomes = (listing.geographicScope?.biomes ?? []).map((b) =>
        normalizeSearchToken(b),
      );
      const matchesBiome = biomeNeedles.some((needle) => listingBiomes.includes(needle));
      if (!matchesBiome) {
        continue;
      }
    }

    if (rawRegionNeedle.length > 0) {
      const scopeCode = listing.geographicScope?.hydrographicRegionCode;
      const scopeName = listing.geographicScope?.hydrographicRegionName;
      const matched =
        (resolvedRegion !== undefined && scopeCode === resolvedRegion.officialCode) ||
        (scopeCode !== undefined && normalizeSearchToken(scopeCode) === rawRegionNeedle) ||
        (scopeName !== undefined && normalizeSearchToken(scopeName).includes(rawRegionNeedle));
      if (!matched) {
        continue;
      }
    }

    if (stateUfNeedle.length > 0) {
      const states = listing.geographicScope?.statesUf ?? [];
      if (!states.some((uf) => uf.trim().toUpperCase() === stateUfNeedle)) {
        continue;
      }
    }

    let score = 0;
    if (textNeedle.length > 0) {
      const titleNorm = normalizeSearchToken(listing.title);
      const summaryNorm = normalizeSearchToken(listing.summary);
      const tagsNorm = listing.tags.map((t) => normalizeSearchToken(t));
      const regionNorm = normalizeSearchToken(
        `${listing.geographicScope?.hydrographicRegionCode ?? ''} ${listing.geographicScope?.hydrographicRegionName ?? ''}`,
      );
      const biomesNorm = normalizeSearchToken((listing.geographicScope?.biomes ?? []).join(' '));
      const publisherNorm = normalizeSearchToken(listing.publisherDisplayName);

      if (titleNorm.includes(textNeedle)) {
        score += 10;
      }
      if (tagsNorm.some((tag) => tag.includes(textNeedle))) {
        score += 6;
      }
      if (regionNorm.includes(textNeedle) || biomesNorm.includes(textNeedle)) {
        score += 5;
      }
      if (summaryNorm.includes(textNeedle) || publisherNorm.includes(textNeedle)) {
        score += 3;
      }
      if (score === 0) {
        continue;
      }
    }

    scored.push({ listing, score });
  }

  const sortBy = query.sortBy ?? 'relevance';
  scored.sort((a, b) => {
    if (sortBy === 'price_asc') {
      if (a.listing.priceCents !== b.listing.priceCents) {
        return a.listing.priceCents - b.listing.priceCents;
      }
    } else if (sortBy === 'price_desc') {
      if (a.listing.priceCents !== b.listing.priceCents) {
        return b.listing.priceCents - a.listing.priceCents;
      }
    } else if (sortBy === 'title_asc') {
      const cmp = a.listing.title.localeCompare(b.listing.title, 'pt-BR');
      if (cmp !== 0) {
        return cmp;
      }
    } else if (sortBy === 'newest') {
      const tsA = Date.parse(a.listing.publishedAtIso ?? a.listing.createdAtIso);
      const tsB = Date.parse(b.listing.publishedAtIso ?? b.listing.createdAtIso);
      if (tsA !== tsB) {
        return tsB - tsA;
      }
    } else {
      if (a.score !== b.score) {
        return b.score - a.score;
      }
    }
    return a.listing.listingId.localeCompare(b.listing.listingId);
  });

  const byAssetKind: Record<MarketplaceAssetKind, number> = {
    twin_template: 0,
    normative_library: 0,
    watershed_dataset: 0,
    lca_factor_pack: 0,
    solver_pipeline_pack: 0,
    educational_module: 0,
  };
  const byLicense: Record<MarketplaceLicenseCode, number> = {
    agpl_open: 0,
    cc_by_4: 0,
    commercial_single_org: 0,
    commercial_enterprise: 0,
  };
  const byBiome: Record<string, number> = {};
  const byHydrographicRegion: Record<string, number> = {};

  const items = scored.map((entry) => entry.listing);
  for (const item of items) {
    byAssetKind[item.assetKind] = (byAssetKind[item.assetKind] ?? 0) + 1;
    byLicense[item.license] = (byLicense[item.license] ?? 0) + 1;
    for (const biome of item.geographicScope?.biomes ?? []) {
      byBiome[biome] = (byBiome[biome] ?? 0) + 1;
    }
    const regionCode = item.geographicScope?.hydrographicRegionCode;
    if (regionCode !== undefined) {
      byHydrographicRegion[regionCode] = (byHydrographicRegion[regionCode] ?? 0) + 1;
    }
  }

  return {
    schemaVersion: MARKETPLACE_SCHEMA_VERSION,
    totalMatched: items.length,
    items,
    facets: {
      byAssetKind,
      byLicense,
      byBiome,
      byHydrographicRegion,
    },
    appliedFilters: {
      ...(textNeedle.length > 0 ? { text: query.text } : {}),
      ...(allowedKinds.size > 0 ? { assetKinds: Array.from(allowedKinds) } : {}),
      ...(allowedLicenses.size > 0 ? { licenses: Array.from(allowedLicenses) } : {}),
      ...(biomeNeedles.length > 0 ? { biomes: biomeNeedles } : {}),
      ...(rawRegionNeedle.length > 0
        ? { hydrographicRegionCode: resolvedRegion?.officialCode ?? query.hydrographicRegionCode }
        : {}),
      ...(stateUfNeedle.length > 0 ? { stateUf: stateUfNeedle } : {}),
      ...(query.minPriceCents !== undefined ? { minPriceCents: query.minPriceCents } : {}),
      ...(query.maxPriceCents !== undefined ? { maxPriceCents: query.maxPriceCents } : {}),
      ...(query.freeOnly !== undefined ? { freeOnly: query.freeOnly } : {}),
      ...(publisherNeedle.length > 0 ? { publisherOrgId: publisherNeedle } : {}),
      sortBy,
    },
  };
}

// ============================================================================
// 5. Exact Integer-Cent Royalty Split & Idempotent Accrual Ledger
// ============================================================================

/**
 * Computes an exact integer-cent royalty split using BigInt intermediates.
 *
 * Conservation invariant (mathematically guaranteed for every valid input):
 *   `originatorCents + coAuthorCentsSum + platformFeeCents === grossPriceCents`
 *
 * Rounding rules:
 * - Free asset (`grossPriceCents === 0`): all fees and payouts are `0`.
 * - Platform fee uses floor integer division: `floor(gross * platformFeeBps / 10000)`
 *   so the platform never charges above the configured basis-point ceiling.
 * - Originator pool is `grossPriceCents - platformFeeCents`.
 * - Each beneficiary receives `baseCents = floor(originatorPool * shareBps / 10000)`.
 * - Any non-negative integer remainder `originatorPool - sum(baseCents)` is
 *   deterministically credited to the primary originator.
 */
export function computeMarketplaceRoyaltySplit(
  input: RoyaltySplitInput,
): MarketplaceRoyaltySplitResult {
  const currency: MarketplaceCurrency = input.currency ?? 'BRL';
  const platformFeeBps = input.platformFeeBps ?? DEFAULT_PLATFORM_FEE_BPS;

  if (!Number.isSafeInteger(input.grossPriceCents) || input.grossPriceCents < 0) {
    return {
      ok: false,
      errorCode: 'INVALID_GROSS_PRICE_CENTS',
      message: `grossPriceCents inválido (${String(input.grossPriceCents)}); deve ser inteiro seguro >= 0.`,
      details: ['Use aritmética inteira em centavos (ex.: R$ 99,99 -> 9999).'],
    };
  }

  if (
    !Number.isSafeInteger(platformFeeBps) ||
    platformFeeBps < MIN_PLATFORM_FEE_BPS ||
    platformFeeBps > MAX_PLATFORM_FEE_BPS
  ) {
    return {
      ok: false,
      errorCode: 'PLATFORM_FEE_BPS_OUT_OF_RANGE',
      message: `platformFeeBps fora da faixa permitida (${String(platformFeeBps)}); permitido: ${MIN_PLATFORM_FEE_BPS}..${MAX_PLATFORM_FEE_BPS} bps.`,
      details: [`Faixa válida: ${MIN_PLATFORM_FEE_BPS} (0%) até ${MAX_PLATFORM_FEE_BPS} (50%).`],
    };
  }

  if (!Array.isArray(input.beneficiaries) || input.beneficiaries.length === 0) {
    return {
      ok: false,
      errorCode: 'EMPTY_BENEFICIARIES',
      message: 'Pelo menos um beneficiário originador deve ser informado para o split de royalties.',
      details: ['Forneça beneficiaries com soma de shareBps === 10000.'],
    };
  }

  const seenIds = new Set<string>();
  let shareSum = 0;
  let explicitPrimaryIndex = -1;
  let explicitPrimaryCount = 0;

  for (let i = 0; i < input.beneficiaries.length; i += 1) {
    const b = input.beneficiaries[i];
    if (
      b === undefined ||
      !isNonEmptyString(b.beneficiaryId) ||
      !isNonEmptyString(b.displayName) ||
      !Number.isSafeInteger(b.shareBps) ||
      b.shareBps <= 0 ||
      b.shareBps > BASIS_POINTS_TOTAL
    ) {
      return {
        ok: false,
        errorCode: 'INVALID_BENEFICIARY_ENTRY',
        message: `Beneficiário na posição ${i} possui beneficiaryId, displayName ou shareBps inválido.`,
        details: ['Cada beneficiário requer beneficiaryId, displayName e shareBps inteiro em 1..10000.'],
      };
    }

    const normalizedId = b.beneficiaryId.trim();
    if (seenIds.has(normalizedId)) {
      return {
        ok: false,
        errorCode: 'DUPLICATE_BENEFICIARY_ID',
        message: `beneficiaryId duplicado no split de royalties: '${normalizedId}'.`,
        details: ['Cada beneficiário deve aparecer uma única vez na lista de split.'],
      };
    }
    seenIds.add(normalizedId);
    shareSum += b.shareBps;

    if (b.isPrimaryOriginator === true) {
      explicitPrimaryCount += 1;
      explicitPrimaryIndex = i;
    }
  }

  if (explicitPrimaryCount > 1) {
    return {
      ok: false,
      errorCode: 'MULTIPLE_PRIMARY_ORIGINATORS',
      message: 'Apenas um beneficiário pode ser marcado como originador principal (isPrimaryOriginator: true).',
      details: [`Foram encontrados ${explicitPrimaryCount} originadores principais.`],
    };
  }

  if (shareSum !== BASIS_POINTS_TOTAL) {
    return {
      ok: false,
      errorCode: 'INVALID_BENEFICIARY_SHARE_SUM',
      message: `Soma de shareBps (${shareSum}) difere de ${BASIS_POINTS_TOTAL} (100%).`,
      details: [`Ajuste as frações para que a soma exata seja ${BASIS_POINTS_TOTAL} bps.`],
    };
  }

  const primaryIndex = explicitPrimaryIndex >= 0 ? explicitPrimaryIndex : 0;
  const isFreeAsset = input.grossPriceCents === 0;
  const bpsTotalBig = BigInt(BASIS_POINTS_TOTAL);
  const grossBig = BigInt(input.grossPriceCents);
  const effectivePlatformFeeBps = isFreeAsset ? 0 : platformFeeBps;
  const platformFeeBig = isFreeAsset
    ? 0n
    : (grossBig * BigInt(effectivePlatformFeeBps)) / bpsTotalBig;
  const originatorPoolBig = grossBig - platformFeeBig;

  const basePayoutsBig: bigint[] = [];
  let sumBaseBig = 0n;

  for (let i = 0; i < input.beneficiaries.length; i += 1) {
    const b = input.beneficiaries[i];
    const shareBig = BigInt(b?.shareBps ?? 0);
    const baseBig = isFreeAsset ? 0n : (originatorPoolBig * shareBig) / bpsTotalBig;
    basePayoutsBig.push(baseBig);
    sumBaseBig += baseBig;
  }

  const remainderBig = originatorPoolBig - sumBaseBig;
  const payouts: RoyaltyBeneficiaryPayout[] = [];
  let originatorCents = 0;
  let coAuthorCentsSum = 0;

  for (let i = 0; i < input.beneficiaries.length; i += 1) {
    const b = input.beneficiaries[i];
    if (b === undefined) {
      continue;
    }
    const isPrimary = i === primaryIndex;
    const baseBig = basePayoutsBig[i] ?? 0n;
    const extraBig = isPrimary ? remainderBig : 0n;
    const totalBig = baseBig + extraBig;
    const baseCents = Number(baseBig);
    const remainderCents = Number(extraBig);
    const amountCents = Number(totalBig);

    if (isPrimary) {
      originatorCents = amountCents;
    } else {
      coAuthorCentsSum += amountCents;
    }

    payouts.push({
      beneficiaryId: b.beneficiaryId.trim(),
      ...(b.orgId !== undefined ? { orgId: b.orgId.trim() } : {}),
      displayName: b.displayName.trim(),
      isPrimaryOriginator: isPrimary,
      shareBps: b.shareBps,
      baseCents,
      remainderCents,
      amountCents,
    });
  }

  const platformFeeCents = Number(platformFeeBig);
  const originatorPoolCents = Number(originatorPoolBig);
  const roundingRemainderCents = Number(remainderBig);

  // Runtime mathematical conservation assertion (fail-closed)
  if (originatorCents + coAuthorCentsSum + platformFeeCents !== input.grossPriceCents) {
    throw new Error('ROYALTY_CENT_CONSERVATION_INVARIANT_VIOLATED');
  }

  return {
    ok: true,
    split: {
      schemaVersion: MARKETPLACE_SCHEMA_VERSION,
      currency,
      grossPriceCents: input.grossPriceCents,
      platformFeeBps: effectivePlatformFeeBps,
      originatorPoolBps: BASIS_POINTS_TOTAL - effectivePlatformFeeBps,
      platformFeeCents,
      originatorPoolCents,
      originatorCents,
      coAuthorCentsSum,
      roundingRemainderCents,
      isFreeAsset,
      payouts,
      conservationVerified: true,
    },
  };
}

/**
 * Creates a fresh immutable Marketplace royalty ledger.
 */
export function createEmptyRoyaltyLedger(): MarketplaceRoyaltyLedger {
  return {
    schemaVersion: MARKETPLACE_SCHEMA_VERSION,
    settlementsByPurchaseId: {},
    accruedBalancesByBeneficiary: {},
    platformAccruedByCurrency: createZeroCurrencyMap(),
    purchaseOrder: [],
  };
}

/**
 * Records a Marketplace purchase idempotently by `purchaseId`, releases the
 * corresponding license grant (immediately with zero fees when `priceCents === 0`),
 * accrues exact integer-cent royalties per beneficiary and platform, and seals
 * the auditable settlement statement with a deterministic Web Crypto SHA-256
 * digest (`settlementDigestSha256`).
 */
export async function recordMarketplacePurchaseAndAccrueRoyalties(
  ledger: MarketplaceRoyaltyLedger,
  request: MarketplacePurchaseRequest,
): Promise<MarketplacePurchaseSettlementResult> {
  if (
    !isNonEmptyString(request.purchaseId) ||
    !isNonEmptyString(request.buyerOrgId) ||
    !isValidIsoTimestamp(request.purchasedAtIso)
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_PURCHASE_REQUEST',
      message: 'Requisição de compra inválida: purchaseId, buyerOrgId e purchasedAtIso válido são obrigatórios.',
      details: ['Verifique purchaseId, buyerOrgId e timestamp ISO-8601.'],
      ledger,
    };
  }

  const purchaseId = request.purchaseId.trim();
  const buyerOrgId = request.buyerOrgId.trim();
  const listing = request.listing;

  const existingSettlement = ledger.settlementsByPurchaseId[purchaseId];
  if (existingSettlement !== undefined) {
    const matchesOriginal =
      existingSettlement.listingId === listing.listingId &&
      existingSettlement.buyerOrgId === buyerOrgId &&
      existingSettlement.royaltySplit.grossPriceCents === listing.priceCents &&
      existingSettlement.royaltySplit.currency === listing.currency;

    if (!matchesOriginal) {
      return {
        ok: false,
        errorCode: 'PURCHASE_ID_CONFLICT_DIFFERENT_PAYLOAD',
        message: `Conflito de idempotência: purchaseId '${purchaseId}' já foi liquidado com outro ativo, comprador ou valor.`,
        details: [
          `Original: listingId=${existingSettlement.listingId}, buyerOrgId=${existingSettlement.buyerOrgId}, grossPriceCents=${existingSettlement.royaltySplit.grossPriceCents}.`,
        ],
        ledger,
      };
    }

    return {
      ok: true,
      idempotentReplay: true,
      settlement: existingSettlement,
      ledger,
    };
  }

  if (listing.status !== 'PUBLISHED') {
    return {
      ok: false,
      errorCode: 'LISTING_NOT_PUBLISHED',
      message: `Ativo '${listing.listingId}' possui status '${listing.status}' e não pode ser adquirido/licenciado.`,
      details: ['Somente ativos com status PUBLISHED podem gerar repasse de royalties ou licença.'],
      ledger,
    };
  }

  const splitResult = computeMarketplaceRoyaltySplit({
    grossPriceCents: listing.priceCents,
    currency: listing.currency,
    platformFeeBps: listing.platformFeeBps,
    beneficiaries: listing.beneficiaries,
  });

  if (!splitResult.ok) {
    return {
      ok: false,
      errorCode: splitResult.errorCode,
      message: splitResult.message,
      details: splitResult.details,
      ledger,
    };
  }

  const split = splitResult.split;
  const licenseGrant: MarketplaceLicenseGrant = {
    grantId: `lic_${purchaseId}`,
    listingId: listing.listingId,
    listingVersion: listing.version,
    buyerOrgId,
    license: listing.license,
    ...(listing.openDataLicenseLabel !== undefined
      ? { openDataLicenseLabel: listing.openDataLicenseLabel }
      : {}),
    contentDigestSha256: listing.contentDigestSha256,
    issuedAtIso: request.purchasedAtIso,
    releaseMode: split.isFreeAsset ? 'IMMEDIATE_FREE_RELEASE' : 'PAID_ROYALTY_SETTLED',
  };

  const unsignedStatement = {
    schemaVersion: MARKETPLACE_SCHEMA_VERSION,
    canonicalization: MARKETPLACE_CANONICALIZATION,
    purchaseId,
    listingId: listing.listingId,
    listingVersion: listing.version,
    listingContentDigestSha256: listing.contentDigestSha256,
    buyerOrgId,
    publisherOrgId: listing.publisherOrgId,
    purchasedAtIso: request.purchasedAtIso,
    licenseGrant,
    royaltySplit: split,
  } as const;

  const settlementDigestSha256 = await computeCanonicalSha256Hex(unsignedStatement);

  const settlement: MarketplaceSettlementStatement = {
    ...unsignedStatement,
    settlementDigestSha256,
  };

  const nextBeneficiaryBalances: Record<string, BeneficiaryRoyaltyBalance> = {
    ...ledger.accruedBalancesByBeneficiary,
  };

  for (const payout of split.payouts) {
    const prev = nextBeneficiaryBalances[payout.beneficiaryId];
    const prevCurrencyTotals = prev?.totalAccruedCentsByCurrency ?? createZeroCurrencyMap();
    const updatedCurrencyTotals: Record<MarketplaceCurrency, number> = {
      BRL: prevCurrencyTotals.BRL,
      USD: prevCurrencyTotals.USD,
      EUR: prevCurrencyTotals.EUR,
    };
    updatedCurrencyTotals[split.currency] =
      (updatedCurrencyTotals[split.currency] ?? 0) + payout.amountCents;

    const resolvedOrgId = payout.orgId ?? prev?.orgId;
    nextBeneficiaryBalances[payout.beneficiaryId] = {
      beneficiaryId: payout.beneficiaryId,
      ...(resolvedOrgId !== undefined ? { orgId: resolvedOrgId } : {}),
      displayName: payout.displayName,
      totalAccruedCentsByCurrency: updatedCurrencyTotals,
      settlementCount: (prev?.settlementCount ?? 0) + 1,
      purchaseIds: [...(prev?.purchaseIds ?? []), purchaseId],
      lastUpdatedAtIso: request.purchasedAtIso,
    };
  }

  const nextPlatformAccrued: Record<MarketplaceCurrency, number> = {
    BRL: ledger.platformAccruedByCurrency.BRL,
    USD: ledger.platformAccruedByCurrency.USD,
    EUR: ledger.platformAccruedByCurrency.EUR,
  };
  nextPlatformAccrued[split.currency] =
    (nextPlatformAccrued[split.currency] ?? 0) + split.platformFeeCents;

  const nextLedger: MarketplaceRoyaltyLedger = {
    schemaVersion: MARKETPLACE_SCHEMA_VERSION,
    settlementsByPurchaseId: {
      ...ledger.settlementsByPurchaseId,
      [purchaseId]: settlement,
    },
    accruedBalancesByBeneficiary: nextBeneficiaryBalances,
    platformAccruedByCurrency: nextPlatformAccrued,
    purchaseOrder: [...ledger.purchaseOrder, purchaseId],
  };

  return {
    ok: true,
    idempotentReplay: false,
    settlement,
    ledger: nextLedger,
  };
}

/**
 * Recomputes `settlementDigestSha256` from the canonical JCS body of a
 * `MarketplaceSettlementStatement` using Web Crypto SHA-256 to prove integrity.
 */
export async function verifySettlementStatementDigest(
  statement: MarketplaceSettlementStatement,
): Promise<boolean> {
  const normalizedDeclared = normalizeSha256Hex(statement.settlementDigestSha256);
  if (normalizedDeclared === null) {
    return false;
  }
  const unsignedBody = {
    schemaVersion: statement.schemaVersion,
    canonicalization: statement.canonicalization,
    purchaseId: statement.purchaseId,
    listingId: statement.listingId,
    listingVersion: statement.listingVersion,
    listingContentDigestSha256: statement.listingContentDigestSha256,
    buyerOrgId: statement.buyerOrgId,
    publisherOrgId: statement.publisherOrgId,
    purchasedAtIso: statement.purchasedAtIso,
    licenseGrant: statement.licenseGrant,
    royaltySplit: statement.royaltySplit,
  };
  const recomputed = await computeCanonicalSha256Hex(unsignedBody);
  return recomputed === normalizedDeclared;
}

/**
 * Produces an auditable royalty payout statement for a single beneficiary
 * across all recorded purchases in the ledger.
 */
export function getBeneficiaryRoyaltyStatement(
  ledger: MarketplaceRoyaltyLedger,
  beneficiaryId: string,
): BeneficiaryRoyaltyStatement | undefined {
  const balance = ledger.accruedBalancesByBeneficiary[beneficiaryId];
  if (balance === undefined) {
    return undefined;
  }

  const entries: {
    readonly purchaseId: string;
    readonly listingId: string;
    readonly purchasedAtIso: string;
    readonly currency: MarketplaceCurrency;
    readonly shareBps: number;
    readonly amountCents: number;
    readonly remainderCents: number;
    readonly settlementDigestSha256: string;
  }[] = [];

  for (const purchaseId of balance.purchaseIds) {
    const settlement = ledger.settlementsByPurchaseId[purchaseId];
    if (settlement === undefined) {
      continue;
    }
    const payout = settlement.royaltySplit.payouts.find((p) => p.beneficiaryId === beneficiaryId);
    if (payout === undefined) {
      continue;
    }
    entries.push({
      purchaseId: settlement.purchaseId,
      listingId: settlement.listingId,
      purchasedAtIso: settlement.purchasedAtIso,
      currency: settlement.royaltySplit.currency,
      shareBps: payout.shareBps,
      amountCents: payout.amountCents,
      remainderCents: payout.remainderCents,
      settlementDigestSha256: settlement.settlementDigestSha256,
    });
  }

  return {
    schemaVersion: MARKETPLACE_SCHEMA_VERSION,
    beneficiaryId: balance.beneficiaryId,
    ...(balance.orgId !== undefined ? { orgId: balance.orgId } : {}),
    displayName: balance.displayName,
    totalAccruedCentsByCurrency: balance.totalAccruedCentsByCurrency,
    settlementCount: balance.settlementCount,
    entries,
  };
}
