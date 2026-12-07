// AGPL-3.0-only — Clean-room RLS-scoped legacy Supabase 3D model importer for ecbyts-zero (PLN-55 / DEC-38 / AT-202).
// Pure TypeScript module (core_shared / server_wired): zero node:* imports, zero window.*, zero service-role usage.

import type {
  AnalyticalObservation,
  GhgActivityInput,
  KnownRegulatoryMatrix,
  KnownVerticalDomainId,
  LcaStageInput,
  LicenseConditionItem,
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
} from '../contracts/types.ts';

export interface LegacySupabaseModelRow {
  readonly id?: unknown;
  readonly name?: unknown;
  readonly description?: unknown;
  readonly model_data?: unknown;
  readonly element_count?: unknown;
  readonly campaign_count?: unknown;
  readonly updated_at?: unknown;
}

const KNOWN_VERTICALS: ReadonlySet<KnownVerticalDomainId> = new Set([
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
]);

const KNOWN_MATRICES: ReadonlySet<KnownRegulatoryMatrix> = new Set([
  'soil_residential',
  'soil_industrial',
  'soil_agricultural',
  'groundwater',
]);

const MAX_LEGACY_ELEMENTS = 250;
const MAX_LEGACY_OBSERVATIONS = 500;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Number(value.replace(',', '.').trim());
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return fallback;
}

function asPositiveNumber(value: unknown, fallback: number, min = 0.25, max = 50_000): number {
  const n = asFiniteNumber(value, fallback);
  if (!Number.isFinite(n) || n <= 0) {
    return fallback;
  }
  return Math.max(min, Math.min(max, n));
}

function asCleanText(value: unknown, fallback: string, maxLen = 140): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const clean = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (clean.length === 0) {
    return fallback;
  }
  return clean.slice(0, maxLen);
}

function normalizeIsoTimestamp(value: unknown, fallbackIso: string): string {
  if (typeof value === 'string' && value.trim().length > 0) {
    const ms = Date.parse(value.trim());
    if (Number.isFinite(ms)) {
      return new Date(ms).toISOString();
    }
  }
  return fallbackIso;
}

export function buildLegacyImportedProjectId(rawLegacyId: unknown): string | null {
  if (typeof rawLegacyId !== 'string' && typeof rawLegacyId !== 'number') {
    return null;
  }
  const cleanPrefix = String(rawLegacyId)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 24);
  if (cleanPrefix.length < 4) {
    return null;
  }
  return `legacy-${cleanPrefix}`;
}

function mapLegacyVertical(raw: unknown): KnownVerticalDomainId {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (KNOWN_VERTICALS.has(clean as KnownVerticalDomainId)) {
      return clean as KnownVerticalDomainId;
    }
    if (/dam|geotech|barragem|talude/.test(clean)) return 'geotech_dams';
    if (/agro|carbon|solo|fazenda/.test(clean)) return 'agro_carbon_mrv';
    if (/min|cava|pedreira|aggregate/.test(clean)) return 'mining_aggregates';
    if (/ohs|sst|ocupacional|higiene/.test(clean)) return 'occupational_ohs';
    if (/atmos|air|emiss|chamine/.test(clean)) return 'atmospheric_emissions';
  }
  return 'contaminated_sites';
}

function mapLegacyElementFamily(raw: unknown): TwinElementFamily {
  const token = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (
    token === 'monitoring_well' ||
    token === 'soil_stratum' ||
    token === 'contaminant_plume' ||
    token === 'engineered_structure' ||
    token === 'emission_source' ||
    token === 'iot_sensor' ||
    token === 'sensitive_receptor' ||
    token === 'water_body'
  ) {
    return token;
  }
  if (/well|poco|poço|pm|piez|monitoring|bore|sond/.test(token)) return 'monitoring_well';
  if (/plume|pluma|contamin|btex|voc|dnapl|lnapl/.test(token)) return 'contaminant_plume';
  if (/soil|solo|stratum|camada|litho|geolog|aquif/.test(token)) return 'soil_stratum';
  if (/sensor|iot|probe|telemetry|station/.test(token)) return 'iot_sensor';
  if (/water|agua|água|river|rio|lake|lago|canal|reserv/.test(token)) return 'water_body';
  if (/receptor|house|school|resid|hospital|sens/.test(token)) return 'sensitive_receptor';
  if (/emiss|stack|chamine|chaminé|source|fonte|tank|tanque/.test(token)) return 'emission_source';
  return 'engineered_structure';
}

function mapLegacyMatrix(raw: unknown): KnownRegulatoryMatrix {
  const token = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (KNOWN_MATRICES.has(token as KnownRegulatoryMatrix)) {
    return token as KnownRegulatoryMatrix;
  }
  if (/agri|rural/.test(token)) return 'soil_agricultural';
  if (/resid/.test(token)) return 'soil_residential';
  if (/soil|solo|sediment/.test(token)) return 'soil_industrial';
  return 'groundwater';
}

function extractScalarAttributes(
  raw: unknown,
  extras?: Readonly<Record<string, string | number | boolean>>,
): Readonly<Record<string, string | number | boolean>> {
  const out: Record<string, string | number | boolean> = {};
  if (isRecord(raw)) {
    let count = 0;
    for (const [k, v] of Object.entries(raw)) {
      if (count >= 24) break;
      const cleanKey = k.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 48);
      if (cleanKey.length === 0) continue;
      if (typeof v === 'boolean') {
        out[cleanKey] = v;
        count += 1;
      } else if (typeof v === 'number' && Number.isFinite(v)) {
        out[cleanKey] = v;
        count += 1;
      } else if (typeof v === 'string') {
        out[cleanKey] = asCleanText(v, '', 160);
        count += 1;
      }
    }
  }
  if (extras !== undefined) {
    for (const [k, v] of Object.entries(extras)) {
      out[k] = v;
    }
  }
  return Object.freeze(out);
}

function extractLegacyElements(
  modelData: Record<string, unknown>,
  legacyRowId: string,
  description: string,
): readonly TwinElement[] {
  const rawList = Array.isArray(modelData['elements'])
    ? modelData['elements']
    : Array.isArray(modelData['objects'])
      ? modelData['objects']
      : [];

  const elements: TwinElement[] = [];
  const usedIds = new Set<string>();

  for (let i = 0; i < rawList.length && elements.length < MAX_LEGACY_ELEMENTS; i += 1) {
    const item = rawList[i];
    if (!isRecord(item)) continue;

    const rawId = asCleanText(item['id'] ?? item['elementId'] ?? `el-${i + 1}`, `el-${i + 1}`, 64)
      .replace(/[^A-Za-z0-9_.:-]/g, '-');
    let id = rawId.length > 0 ? rawId : `el-${i + 1}`;
    if (usedIds.has(id)) {
      id = `${id}-${i + 1}`;
    }
    usedIds.add(id);

    const posObj = isRecord(item['position']) ? item['position'] : isRecord(item['pos']) ? item['pos'] : null;
    const dimObj = isRecord(item['dimensions'])
      ? item['dimensions']
      : isRecord(item['size'])
        ? item['size']
        : isRecord(item['scale'])
          ? item['scale']
          : null;

    const x = asFiniteNumber(posObj?.['x'] ?? item['x'], i * 4);
    const y = asFiniteNumber(posObj?.['y'] ?? item['y'], 0);
    const z = asFiniteNumber(posObj?.['z'] ?? item['z'], 0);

    const width = asPositiveNumber(dimObj?.['width'] ?? dimObj?.['x'] ?? item['width'], 2.5);
    const depth = asPositiveNumber(dimObj?.['depth'] ?? dimObj?.['y'] ?? item['depth'], 2.5);
    const height = asPositiveNumber(dimObj?.['height'] ?? dimObj?.['z'] ?? item['height'], 4.0);

    const family = mapLegacyElementFamily(item['family'] ?? item['type'] ?? item['kind'] ?? item['category']);
    const label = asCleanText(item['label'] ?? item['name'] ?? item['title'] ?? id, id, 120);
    const partitionId = asCleanText(item['partitionId'] ?? item['partition_id'], 'part-legacy-import', 64);
    const rawAttrs = item['attributes'] ?? item['properties'] ?? item['metadata'];

    elements.push(
      Object.freeze({
        id,
        partitionId,
        family,
        label,
        position: Object.freeze({ x, y, z }),
        dimensions: Object.freeze({ width, depth, height }),
        attributes: extractScalarAttributes(rawAttrs, {
          importedFromLegacy: true,
          ...(i === 0 ? { legacyModelId: legacyRowId.slice(0, 64) } : {}),
        }),
      }),
    );
  }

  if (elements.length === 0) {
    elements.push(
      Object.freeze({
        id: 'legacy-origin-01',
        partitionId: 'part-legacy-import',
        family: 'monitoring_well',
        label: 'Ponto de Referência (Importado)',
        position: Object.freeze({ x: 0, y: 0, z: -2 }),
        dimensions: Object.freeze({ width: 2, depth: 2, height: 6 }),
        attributes: Object.freeze({
          importedFromLegacy: true,
          legacyModelId: legacyRowId.slice(0, 64),
          ...(description.length > 0 ? { legacyDescription: description.slice(0, 160) } : {}),
        }),
      }),
    );
  }

  return Object.freeze(elements);
}

function extractLegacyObservations(
  modelData: Record<string, unknown>,
  elements: readonly TwinElement[],
  fallbackIso: string,
): readonly AnalyticalObservation[] {
  const observations: AnalyticalObservation[] = [];
  const defaultElementId = elements[0]?.id ?? 'legacy-origin-01';
  const validElementIds = new Set(elements.map((e) => e.id));

  const pushObservation = (
    raw: Record<string, unknown>,
    defaultCampaign: string,
    defaultDateIso: string,
  ): void => {
    if (observations.length >= MAX_LEGACY_OBSERVATIONS) return;
    const rawConc = raw['concentration'] ?? raw['value'] ?? raw['result'];
    const conc = asFiniteNumber(rawConc, NaN);
    if (!Number.isFinite(conc) || conc < 0) return;

    const candidateEl = asCleanText(
      raw['elementId'] ?? raw['element_id'] ?? raw['wellId'] ?? raw['well_id'] ?? raw['pointId'],
      defaultElementId,
      64,
    );
    const elementId = validElementIds.has(candidateEl) ? candidateEl : defaultElementId;
    const substanceKey = asCleanText(
      raw['substanceKey'] ?? raw['substance_key'] ?? raw['substance'] ?? raw['parameter'] ?? raw['analyte'],
      'benzene',
      64,
    ).toLowerCase();
    const unit = asCleanText(raw['unit'] ?? raw['units'], 'ug/L', 24);
    const matrix = mapLegacyMatrix(raw['matrix'] ?? raw['medium']);
    const campaignCode = asCleanText(
      raw['campaignCode'] ?? raw['campaign_code'] ?? raw['campaign'],
      defaultCampaign,
      48,
    );
    const sampledAtIso = normalizeIsoTimestamp(
      raw['sampledAtIso'] ?? raw['sampled_at'] ?? raw['date'],
      defaultDateIso,
    );
    const obsId = asCleanText(
      raw['id'] ?? `legacy-obs-${observations.length + 1}`,
      `legacy-obs-${observations.length + 1}`,
      64,
    );
    const belowDetectionLimit =
      raw['belowDetectionLimit'] === true || raw['below_detection_limit'] === true;

    observations.push(
      Object.freeze({
        id: obsId,
        elementId,
        campaignCode,
        sampledAtIso,
        substanceKey,
        matrix,
        concentration: conc,
        unit,
        ...(belowDetectionLimit ? { belowDetectionLimit: true } : {}),
      }),
    );
  };

  if (Array.isArray(modelData['observations'])) {
    for (const rawObs of modelData['observations']) {
      if (isRecord(rawObs)) {
        pushObservation(rawObs, 'LEGADO', fallbackIso);
      }
    }
  }

  if (Array.isArray(modelData['campaigns'])) {
    for (let cIdx = 0; cIdx < modelData['campaigns'].length; cIdx += 1) {
      const camp = modelData['campaigns'][cIdx];
      if (!isRecord(camp)) continue;
      const campCode = asCleanText(
        camp['code'] ?? camp['name'] ?? camp['id'] ?? `CAMP-${cIdx + 1}`,
        `CAMP-${cIdx + 1}`,
        48,
      );
      const campDateIso = normalizeIsoTimestamp(
        camp['sampledAtIso'] ?? camp['sampled_at'] ?? camp['date'] ?? camp['created_at'],
        fallbackIso,
      );
      const nestedReadings =
        (Array.isArray(camp['observations']) ? camp['observations'] : null) ??
        (Array.isArray(camp['samples']) ? camp['samples'] : null) ??
        (Array.isArray(camp['measurements']) ? camp['measurements'] : null) ??
        (Array.isArray(camp['readings']) ? camp['readings'] : null) ??
        (Array.isArray(camp['results']) ? camp['results'] : null) ??
        [];
      for (const reading of nestedReadings) {
        if (isRecord(reading)) {
          pushObservation(reading, campCode, campDateIso);
        }
      }
    }
  }

  return Object.freeze(observations);
}

export function convertLegacySupabaseModelToTwinSnapshot(
  row: LegacySupabaseModelRow,
  nowIso: string = new Date().toISOString(),
): TwinProjectSnapshot | null {
  const projectId = buildLegacyImportedProjectId(row.id);
  if (projectId === null) {
    return null;
  }

  const rawRowId = String(row.id ?? '').trim();
  const modelData = isRecord(row.model_data) ? row.model_data : {};
  const projectMeta = isRecord(modelData['project']) ? modelData['project'] : {};

  const title = asCleanText(
    row.name ?? projectMeta['title'] ?? projectMeta['name'] ?? modelData['title'] ?? modelData['name'],
    'Modelo Legado Ecbyts',
    140,
  );
  const description = asCleanText(row.description ?? projectMeta['description'], '', 200);
  const vertical = mapLegacyVertical(
    modelData['vertical'] ?? projectMeta['vertical'] ?? projectMeta['domain'],
  );
  const rawEpsg = Math.round(
    asFiniteNumber(modelData['crsEpsg'] ?? projectMeta['crsEpsg'] ?? projectMeta['epsg'], 31983),
  );
  const crsEpsg = rawEpsg > 0 && rawEpsg <= 999_999 ? rawEpsg : 31983;
  const updatedAtIso = normalizeIsoTimestamp(
    row.updated_at ?? modelData['updatedAtIso'] ?? projectMeta['updatedAtIso'],
    nowIso,
  );

  const elements = extractLegacyElements(modelData, rawRowId, description);
  const observations = extractLegacyObservations(modelData, elements, updatedAtIso);

  const conditions: readonly LicenseConditionItem[] = [];
  const ghgInputs: readonly GhgActivityInput[] = [];
  const lcaInputs: readonly LcaStageInput[] = [];

  return Object.freeze({
    projectId,
    title,
    vertical,
    crsEpsg,
    updatedAtIso,
    elements,
    observations,
    conditions,
    ghgInputs,
    lcaInputs,
  });
}

export function shouldImportLegacySnapshot(
  existingSnapshot: TwinProjectSnapshot | null,
  incomingSnapshot: TwinProjectSnapshot,
): boolean {
  if (existingSnapshot === null) {
    return true;
  }
  const existingMs = Date.parse(existingSnapshot.updatedAtIso);
  const incomingMs = Date.parse(incomingSnapshot.updatedAtIso);
  if (!Number.isFinite(incomingMs)) {
    return false;
  }
  if (!Number.isFinite(existingMs)) {
    return true;
  }
  return incomingMs > existingMs;
}
