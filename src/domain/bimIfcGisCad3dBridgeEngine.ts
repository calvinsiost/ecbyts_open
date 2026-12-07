// AGPL-3.0-only — Clean-room BIM/IFC/GIS/CAD 3D Scene Bridge, Binary Shapefile, IFC Georeferencing & DXF Layer Tree (AT-145).

import type { SpatialPoint3D, TwinElement, TwinElementFamily } from '../contracts/types.ts';
import {
  computeBoundsFromVertices,
  decodeStepString,
  mergeBounds3D,
  parseDxf3DEntities,
  parseIfcStepEntities,
  parseObjToEntities,
  type AxisAlignedBounds3D,
  type InterchangeMeshEntity,
  type TriangleTuple,
  type Vec3Tuple,
} from './cadBim3dInterchange.ts';
import {
  latLonToUtm,
  parseGeoJsonFeatureCollection,
  parseKmlPlacemarks,
  parseLas20WellLog,
  transformSad69ToSirgas2000Helmert,
  type GeoJsonPosition,
  type Las20WellLog,
} from './gisGeodesyLasCodec.ts';

// ============================================================================
// 1. Supported Formats & Detection
// ============================================================================

export type CadBimGisFormat =
  | 'ifc'
  | 'dxf'
  | 'obj'
  | 'gltf'
  | 'glb'
  | 'geojson'
  | 'kml'
  | 'las'
  | 'shp'
  | 'unknown';

export const SUPPORTED_CAD_BIM_GIS_EXTENSIONS: readonly string[] = [
  '.ifc',
  '.dxf',
  '.obj',
  '.gltf',
  '.glb',
  '.geojson',
  '.json',
  '.kml',
  '.las',
  '.shp',
];

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const UTF8_DECODER = new TextDecoder('utf-8', { fatal: false });
const LATIN1_DECODER = new TextDecoder('latin1', { fatal: false });

function normalizeZero(n: number): number {
  return n === 0 ? 0 : n;
}

function getLowerExtension(fileName: string): string {
  const cleaned = fileName.trim().toLowerCase();
  const lastDot = cleaned.lastIndexOf('.');
  return lastDot >= 0 ? cleaned.slice(lastDot) : '';
}

function contentToText(content: string | Uint8Array): string {
  if (typeof content === 'string') {
    return content;
  }
  return UTF8_DECODER.decode(content);
}

function contentToBytes(content: string | Uint8Array): Uint8Array {
  if (content instanceof Uint8Array) {
    return content;
  }
  return new TextEncoder().encode(content);
}

export function detectCadBimGisFormat(
  fileName: string,
  content?: string | Uint8Array,
): CadBimGisFormat {
  const ext = getLowerExtension(fileName);

  // Binary magic checks first when raw bytes are provided
  if (content instanceof Uint8Array && content.byteLength >= 4) {
    const view = new DataView(content.buffer, content.byteOffset, content.byteLength);
    // glTF binary magic: 0x46546C67 ("glTF" in little-endian)
    if (view.getUint32(0, true) === 0x46546c67) {
      return 'glb';
    }
    // ESRI Shapefile big-endian file code 9994
    if (content.byteLength >= 100 && view.getInt32(0, false) === 9994) {
      return 'shp';
    }
  }

  if (ext === '.ifc') return 'ifc';
  if (ext === '.dxf') return 'dxf';
  if (ext === '.obj') return 'obj';
  if (ext === '.gltf') return 'gltf';
  if (ext === '.glb') return 'glb';
  if (ext === '.geojson') return 'geojson';
  if (ext === '.kml') return 'kml';
  if (ext === '.las') return 'las';
  if (ext === '.shp') return 'shp';

  if (ext === '.json' && content !== undefined) {
    const text = contentToText(content).trim();
    if (text.startsWith('{')) {
      try {
        const parsed = JSON.parse(text) as Record<string, unknown>;
        if (parsed['type'] === 'FeatureCollection' || parsed['type'] === 'Feature') {
          return 'geojson';
        }
        const asset = parsed['asset'];
        if (
          typeof asset === 'object' &&
          asset !== null &&
          typeof (asset as Record<string, unknown>)['version'] === 'string'
        ) {
          return 'gltf';
        }
      } catch {
        // fall through to content sniffing
      }
    }
  }

  if (content !== undefined) {
    const head = contentToText(content).slice(0, 2048);
    const upper = head.toUpperCase();
    if (upper.includes('ISO-10303-21')) return 'ifc';
    if (/<(?:[a-zA-Z_][\w.-]*:)?kml(?:\s|>)/u.test(head)) return 'kml';
    if (/^\s*~V(?:ERSION)?/mu.test(upper) && /^\s*~W(?:ELL)?/mu.test(upper)) return 'las';
    if (/\bSECTION\b[\s\S]*\bENTITIES\b/u.test(upper)) return 'dxf';
    if (/^\s*v\s+[+-]?\d/mu.test(head) && /^\s*f\s+\d/mu.test(head)) return 'obj';
    const trimmed = head.trim();
    if (trimmed.startsWith('{')) {
      if (trimmed.includes('"FeatureCollection"')) return 'geojson';
      if (trimmed.includes('"asset"') && trimmed.includes('"version"')) return 'gltf';
    }
  }

  return 'unknown';
}

// ============================================================================
// 2. IFC STEP Extended Metadata, PropertySets & SIRGAS 2000 Georeferencing
// ============================================================================

export interface IfcProjectInfo {
  readonly stepId: number;
  readonly globalId: string;
  readonly name: string;
  readonly description: string | null;
}

export interface IfcSiteInfo {
  readonly stepId: number;
  readonly globalId: string;
  readonly name: string;
  readonly refLatitudeDeg: number | null;
  readonly refLongitudeDeg: number | null;
  readonly refElevationM: number | null;
}

export interface IfcBuildingInfo {
  readonly stepId: number;
  readonly globalId: string;
  readonly name: string;
  readonly elevationOfRefHeightM: number | null;
}

export interface IfcBuildingStoreyInfo {
  readonly stepId: number;
  readonly globalId: string;
  readonly name: string;
  readonly elevationM: number;
  readonly description: string | null;
}

export interface IfcPropertyValueEntry {
  readonly name: string;
  readonly value: string | number | boolean | null;
  readonly nominalType: string | null;
  readonly unit: string | null;
}

export interface IfcPropertySetRecord {
  readonly stepId: number;
  readonly globalId: string;
  readonly name: string;
  readonly properties: readonly IfcPropertyValueEntry[];
  readonly attachedEntityStepIds: readonly number[];
  readonly attachedEntityGlobalIds: readonly string[];
  readonly attachedEntityTypes: readonly string[];
}

export interface IfcProjectedCrsInfo {
  readonly stepId: number;
  readonly name: string;
  readonly epsgCode: string | null;
  readonly epsgNumber: number | null;
  readonly description: string | null;
  readonly geodeticDatum: string | null;
  readonly verticalDatum: string | null;
  readonly mapProjection: string | null;
  readonly mapZone: string | null;
  readonly isSirgas2000: boolean;
}

export interface IfcMapConversionInfo {
  readonly stepId: number;
  readonly sourceCrsRef: number | null;
  readonly targetCrsRef: number | null;
  readonly eastingsM: number;
  readonly northingsM: number;
  readonly orthogonalHeightM: number;
  readonly xAxisAbscissa: number;
  readonly xAxisOrdinate: number;
  readonly scale: number;
  readonly rotationDeg: number;
}

export interface IfcPhysicalElementSummary {
  readonly stepId: number;
  readonly ifcType: string;
  readonly globalId: string;
  readonly name: string;
  readonly description: string | null;
  readonly tag: string | null;
  readonly positionLocalM: Vec3Tuple | null;
  readonly storeyName: string | null;
  readonly propertySetNames: readonly string[];
  readonly flatProperties: Readonly<Record<string, string | number | boolean | null>>;
}

export interface IfcExtendedMetadata {
  readonly schema: string | null;
  readonly project: IfcProjectInfo | null;
  readonly site: IfcSiteInfo | null;
  readonly building: IfcBuildingInfo | null;
  readonly storeys: readonly IfcBuildingStoreyInfo[];
  readonly propertySets: readonly IfcPropertySetRecord[];
  readonly projectedCrs: IfcProjectedCrsInfo | null;
  readonly mapConversion: IfcMapConversionInfo | null;
  readonly physicalElements: readonly IfcPhysicalElementSummary[];
  readonly totalRecordsScanned: number;
  readonly warnings: readonly string[];
}

interface RawStepRecord {
  readonly stepId: number;
  readonly ifcType: string;
  readonly args: readonly string[];
}

function stripStepCommentsInline(statement: string): string {
  if (!statement.includes('/*')) {
    return statement;
  }
  const out: string[] = [];
  let inString = false;
  let i = 0;
  while (i < statement.length) {
    const ch = statement.charAt(i);
    if (inString) {
      out.push(ch);
      if (ch === "'") {
        if (statement.charAt(i + 1) === "'") {
          out.push("'");
          i += 2;
          continue;
        }
        inString = false;
      }
      i += 1;
      continue;
    }
    if (ch === "'") {
      inString = true;
      out.push(ch);
      i += 1;
      continue;
    }
    if (ch === '/' && statement.charAt(i + 1) === '*') {
      const end = statement.indexOf('*/', i + 2);
      if (end < 0) break;
      out.push(' ');
      i = end + 2;
      continue;
    }
    out.push(ch);
    i += 1;
  }
  return out.join('');
}

function splitStepArgs(slice: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inString = false;
  let start = 0;
  for (let i = 0; i < slice.length; i += 1) {
    const ch = slice.charAt(i);
    if (inString) {
      if (ch === "'") {
        if (slice.charAt(i + 1) === "'") {
          i += 1;
        } else {
          inString = false;
        }
      }
      continue;
    }
    if (ch === "'") {
      inString = true;
      continue;
    }
    if (ch === '(') {
      depth += 1;
      continue;
    }
    if (ch === ')') {
      if (depth > 0) depth -= 1;
      continue;
    }
    if (ch === ',' && depth === 0) {
      args.push(slice.slice(start, i).trim());
      start = i + 1;
    }
  }
  if (start <= slice.length) {
    const tail = slice.slice(start).trim();
    if (tail.length > 0 || args.length > 0) {
      args.push(tail);
    }
  }
  return args;
}

function parseStepStringArg(arg: string | undefined): string | null {
  if (arg === undefined) return null;
  const t = arg.trim();
  if (t.length < 2 || !t.startsWith("'") || !t.endsWith("'")) {
    return null;
  }
  return decodeStepString(t.slice(1, -1));
}

function parseStepNumberArg(arg: string | undefined): number | null {
  if (arg === undefined) return null;
  const t = arg.trim();
  if (t === '$' || t === '*' || t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? normalizeZero(n) : null;
}

function parseStepRefArg(arg: string | undefined): number | null {
  if (arg === undefined) return null;
  const m = /^#(\d+)$/u.exec(arg.trim());
  if (!m || !m[1]) return null;
  return Number.parseInt(m[1], 10);
}

function parseStepRefListArg(arg: string | undefined): number[] {
  if (arg === undefined) return [];
  const t = arg.trim();
  if (!t.startsWith('(') || !t.endsWith(')')) return [];
  const inner = t.slice(1, -1).trim();
  if (inner === '') return [];
  const refs: number[] = [];
  for (const part of inner.split(',')) {
    const id = parseStepRefArg(part);
    if (id !== null) refs.push(id);
  }
  return refs;
}

function parseStepDmsTupleToDeg(arg: string | undefined): number | null {
  if (arg === undefined) return null;
  const t = arg.trim();
  if (!t.startsWith('(') || !t.endsWith(')')) return null;
  const parts = t
    .slice(1, -1)
    .split(',')
    .map((s) => Number(s.trim()));
  if (parts.length < 3 || parts.some((n) => !Number.isFinite(n))) {
    return null;
  }
  const deg = parts[0] ?? 0;
  const min = parts[1] ?? 0;
  const sec = parts[2] ?? 0;
  const millionth = parts[3] ?? 0;
  const sign = deg < 0 || min < 0 || sec < 0 ? -1 : 1;
  const absDeg =
    Math.abs(deg) + Math.abs(min) / 60 + (Math.abs(sec) + Math.abs(millionth) / 1_000_000) / 3600;
  return sign * absDeg;
}

function parseStepTypedValue(
  rawArg: string | undefined,
): { readonly nominalType: string | null; readonly value: string | number | boolean | null } {
  if (rawArg === undefined) return { nominalType: null, value: null };
  const t = rawArg.trim();
  if (t === '$' || t === '*' || t === '') {
    return { nominalType: null, value: null };
  }
  const wrapperMatch = /^([A-Z0-9_]+)\(([\s\S]*)\)$/u.exec(t);
  const nominalType = wrapperMatch?.[1] ?? null;
  const inner = (wrapperMatch?.[2] ?? t).trim();

  if (inner.startsWith("'") && inner.endsWith("'")) {
    return { nominalType, value: decodeStepString(inner.slice(1, -1)) };
  }
  if (inner === '.T.' || inner === '.TRUE.') {
    return { nominalType, value: true };
  }
  if (inner === '.F.' || inner === '.FALSE.') {
    return { nominalType, value: false };
  }
  const num = Number(inner);
  if (Number.isFinite(num)) {
    return { nominalType, value: normalizeZero(num) };
  }
  return { nominalType, value: inner };
}

function scanAllStepRecords(stepText: string): {
  readonly schema: string | null;
  readonly records: ReadonlyMap<number, RawStepRecord>;
} {
  const records = new Map<number, RawStepRecord>();
  let schema: string | null = null;
  let section: 'NONE' | 'HEADER' | 'DATA' = 'NONE';

  let inString = false;
  let inComment = false;
  let stmtStart = -1;

  const handleStatement = (rawStmt: string): void => {
    const trimmed = rawStmt.trim();
    if (trimmed.length === 0) return;

    if (!trimmed.startsWith('#')) {
      const cleaned = stripStepCommentsInline(trimmed).trim();
      const upper = cleaned.toUpperCase();
      if (upper === 'HEADER') {
        section = 'HEADER';
        return;
      }
      if (upper === 'DATA') {
        section = 'DATA';
        return;
      }
      if (upper === 'ENDSEC' || upper.startsWith('END-ISO-10303-21')) {
        section = 'NONE';
        return;
      }
      if (section === 'HEADER' && upper.startsWith('FILE_SCHEMA')) {
        const q1 = cleaned.indexOf("'");
        const q2 = q1 >= 0 ? cleaned.indexOf("'", q1 + 1) : -1;
        if (q1 >= 0 && q2 > q1) {
          schema = decodeStepString(cleaned.slice(q1 + 1, q2));
        }
      }
      return;
    }

    if (section !== 'DATA') return;
    const eqIdx = trimmed.indexOf('=');
    const openIdx = trimmed.indexOf('(', eqIdx + 1);
    if (eqIdx <= 1 || openIdx <= eqIdx) return;
    const idText = trimmed.slice(1, eqIdx).trim();
    if (!/^\d+$/u.test(idText)) return;
    const stepId = Number.parseInt(idText, 10);
    const ifcType = stripStepCommentsInline(trimmed.slice(eqIdx + 1, openIdx)).trim().toUpperCase();
    const cleanedBody = stripStepCommentsInline(trimmed.slice(openIdx));
    const closeIdx = cleanedBody.lastIndexOf(')');
    if (closeIdx <= 0) return;
    const args = splitStepArgs(cleanedBody.slice(1, closeIdx));
    records.set(stepId, { stepId, ifcType, args });
  };

  for (let i = 0; i < stepText.length; i += 1) {
    const ch = stepText.charAt(i);
    if (inComment) {
      if (ch === '*' && stepText.charAt(i + 1) === '/') {
        inComment = false;
        i += 1;
      }
      continue;
    }
    if (inString) {
      if (ch === "'") {
        if (stepText.charAt(i + 1) === "'") {
          i += 1;
        } else {
          inString = false;
        }
      }
      continue;
    }
    if (ch === '/' && stepText.charAt(i + 1) === '*') {
      inComment = true;
      i += 1;
      continue;
    }
    if (ch === "'") {
      if (stmtStart === -1) stmtStart = i;
      inString = true;
      continue;
    }
    if (ch === ';') {
      if (stmtStart !== -1) {
        handleStatement(stepText.slice(stmtStart, i));
        stmtStart = -1;
      }
      continue;
    }
    if (stmtStart === -1 && ch !== ' ' && ch !== '\t' && ch !== '\r' && ch !== '\n') {
      stmtStart = i;
    }
  }

  return { schema, records };
}

function resolveIfcPlacementPoint(
  placementStepId: number | null,
  records: ReadonlyMap<number, RawStepRecord>,
  depth = 0,
): Vec3Tuple | null {
  if (placementStepId === null || depth > 8) return null;
  const rec = records.get(placementStepId);
  if (!rec || rec.ifcType !== 'IFCLOCALPLACEMENT') return null;

  const parentRef = parseStepRefArg(rec.args[0]);
  const axisRef = parseStepRefArg(rec.args[1]);
  let local: Vec3Tuple = [0, 0, 0];

  if (axisRef !== null) {
    const axisRec = records.get(axisRef);
    if (axisRec && (axisRec.ifcType === 'IFCAXIS2PLACEMENT3D' || axisRec.ifcType === 'IFCAXIS2PLACEMENT2D')) {
      const ptRef = parseStepRefArg(axisRec.args[0]);
      if (ptRef !== null) {
        const ptRec = records.get(ptRef);
        if (ptRec && ptRec.ifcType === 'IFCCARTESIANPOINT') {
          const tupleText = (ptRec.args[0] ?? '').trim();
          if (tupleText.startsWith('(') && tupleText.endsWith(')')) {
            const coords = tupleText
              .slice(1, -1)
              .split(',')
              .map((s) => Number(s.trim()));
            const x = Number.isFinite(coords[0]) ? (coords[0] ?? 0) : 0;
            const y = Number.isFinite(coords[1]) ? (coords[1] ?? 0) : 0;
            const z = Number.isFinite(coords[2]) ? (coords[2] ?? 0) : 0;
            local = [normalizeZero(x), normalizeZero(y), normalizeZero(z)];
          }
        }
      }
    }
  }

  const parent = resolveIfcPlacementPoint(parentRef, records, depth + 1);
  if (parent === null) {
    return local;
  }
  return [
    normalizeZero(parent[0] + local[0]),
    normalizeZero(parent[1] + local[1]),
    normalizeZero(parent[2] + local[2]),
  ];
}

function isTargetPhysicalIfcType(ifcType: string): boolean {
  if (ifcType.endsWith('TYPE')) return false;
  return (
    ifcType.startsWith('IFCWALL') ||
    ifcType.startsWith('IFCSLAB') ||
    ifcType.startsWith('IFCPIPE') ||
    ifcType.startsWith('IFCFACILITY') ||
    ifcType === 'IFCTANK' ||
    ifcType === 'IFCCOLUMN' ||
    ifcType === 'IFCBEAM' ||
    ifcType === 'IFCBUILDINGELEMENTPROXY'
  );
}

export function parseIfcExtendedMetadata(stepText: string): IfcExtendedMetadata {
  const warnings: string[] = [];
  const baseScan = parseIfcStepEntities(stepText, {
    includeTypes: [
      'IFCPROJECT',
      'IFCSITE',
      'IFCBUILDING',
      'IFCBUILDINGSTOREY',
      'IFCWALL*',
      'IFCSLAB*',
      'IFCPIPE*',
      'IFCFACILITY*',
      'IFCTANK',
    ],
  });
  for (const diag of baseScan.diagnostics) {
    if (diag.severity === 'warning' || diag.severity === 'error') {
      warnings.push(`${diag.code}: ${diag.message}`);
    }
  }

  const { schema, records } = scanAllStepRecords(stepText);

  let project: IfcProjectInfo | null = null;
  let site: IfcSiteInfo | null = null;
  let building: IfcBuildingInfo | null = null;
  const storeys: IfcBuildingStoreyInfo[] = [];
  let projectedCrs: IfcProjectedCrsInfo | null = null;
  let mapConversion: IfcMapConversionInfo | null = null;

  // Map propertySetStepId -> attached target stepIds via IFCRELDEFINESBYPROPERTIES
  const psetToTargets = new Map<number, number[]>();
  // Map elementStepId -> storeyStepId via IFCRELCONTAINEDINSPATIALSTRUCTURE
  const elementToStorey = new Map<number, number>();

  for (const rec of records.values()) {
    if (rec.ifcType === 'IFCRELDEFINESBYPROPERTIES') {
      const relatedIds = parseStepRefListArg(rec.args[4]);
      const psetRef = parseStepRefArg(rec.args[5]);
      if (psetRef !== null) {
        const list = psetToTargets.get(psetRef) ?? [];
        for (const id of relatedIds) {
          list.push(id);
        }
        psetToTargets.set(psetRef, list);
      }
    } else if (rec.ifcType === 'IFCRELCONTAINEDINSPATIALSTRUCTURE') {
      const relatedIds = parseStepRefListArg(rec.args[4]);
      const spatialRef = parseStepRefArg(rec.args[5]);
      if (spatialRef !== null) {
        for (const id of relatedIds) {
          elementToStorey.set(id, spatialRef);
        }
      }
    }
  }

  const storeyByStepId = new Map<number, IfcBuildingStoreyInfo>();

  for (const rec of records.values()) {
    if (rec.ifcType === 'IFCPROJECT' && project === null) {
      project = {
        stepId: rec.stepId,
        globalId: parseStepStringArg(rec.args[0]) ?? '',
        name: parseStepStringArg(rec.args[2]) ?? `IFCPROJECT#${String(rec.stepId)}`,
        description: parseStepStringArg(rec.args[3]),
      };
    } else if (rec.ifcType === 'IFCSITE' && site === null) {
      site = {
        stepId: rec.stepId,
        globalId: parseStepStringArg(rec.args[0]) ?? '',
        name: parseStepStringArg(rec.args[2]) ?? `IFCSITE#${String(rec.stepId)}`,
        refLatitudeDeg: parseStepDmsTupleToDeg(rec.args[9]),
        refLongitudeDeg: parseStepDmsTupleToDeg(rec.args[10]),
        refElevationM: parseStepNumberArg(rec.args[11]),
      };
    } else if (rec.ifcType === 'IFCBUILDING' && building === null) {
      building = {
        stepId: rec.stepId,
        globalId: parseStepStringArg(rec.args[0]) ?? '',
        name: parseStepStringArg(rec.args[2]) ?? `IFCBUILDING#${String(rec.stepId)}`,
        elevationOfRefHeightM: parseStepNumberArg(rec.args[9]),
      };
    } else if (rec.ifcType === 'IFCBUILDINGSTOREY') {
      const storey: IfcBuildingStoreyInfo = {
        stepId: rec.stepId,
        globalId: parseStepStringArg(rec.args[0]) ?? '',
        name: parseStepStringArg(rec.args[2]) ?? `Pavimento #${String(rec.stepId)}`,
        elevationM: parseStepNumberArg(rec.args[9]) ?? 0,
        description: parseStepStringArg(rec.args[3]),
      };
      storeys.push(storey);
      storeyByStepId.set(rec.stepId, storey);
    } else if (rec.ifcType === 'IFCPROJECTEDCRS' && projectedCrs === null) {
      const name = parseStepStringArg(rec.args[0]) ?? '';
      const description = parseStepStringArg(rec.args[1]);
      const geodeticDatum = parseStepStringArg(rec.args[2]);
      const verticalDatum = parseStepStringArg(rec.args[3]);
      const mapProjection = parseStepStringArg(rec.args[4]);
      const mapZone = parseStepStringArg(rec.args[5]);
      const epsgMatch = /EPSG[:\s]*(\d{4,5})/iu.exec(`${name} ${description ?? ''}`);
      const epsgNumber = epsgMatch && epsgMatch[1] ? Number.parseInt(epsgMatch[1], 10) : null;
      const epsgCode = epsgNumber !== null ? `EPSG:${String(epsgNumber)}` : null;
      const combined = `${name} ${description ?? ''} ${geodeticDatum ?? ''}`.toUpperCase();
      const isSirgas2000 =
        combined.includes('SIRGAS') ||
        (epsgNumber !== null && epsgNumber >= 31965 && epsgNumber <= 31985) ||
        epsgNumber === 4674;

      projectedCrs = {
        stepId: rec.stepId,
        name: name.length > 0 ? name : (epsgCode ?? 'ProjectedCRS'),
        epsgCode,
        epsgNumber,
        description,
        geodeticDatum,
        verticalDatum,
        mapProjection,
        mapZone,
        isSirgas2000,
      };
    } else if (rec.ifcType === 'IFCMAPCONVERSION' && mapConversion === null) {
      const sourceCrsRef = parseStepRefArg(rec.args[0]);
      const targetCrsRef = parseStepRefArg(rec.args[1]);
      const eastingsM = parseStepNumberArg(rec.args[2]) ?? 0;
      const northingsM = parseStepNumberArg(rec.args[3]) ?? 0;
      const orthogonalHeightM = parseStepNumberArg(rec.args[4]) ?? 0;
      const xAxisAbscissa = parseStepNumberArg(rec.args[5]) ?? 1;
      const xAxisOrdinate = parseStepNumberArg(rec.args[6]) ?? 0;
      const scale = parseStepNumberArg(rec.args[7]) ?? 1;
      const rotationDeg = normalizeZero((Math.atan2(xAxisOrdinate, xAxisAbscissa) * 180) / Math.PI);

      mapConversion = {
        stepId: rec.stepId,
        sourceCrsRef,
        targetCrsRef,
        eastingsM,
        northingsM,
        orthogonalHeightM,
        xAxisAbscissa,
        xAxisOrdinate,
        scale,
        rotationDeg,
      };
    }
  }

  storeys.sort((a, b) => a.elevationM - b.elevationM);

  const propertySets: IfcPropertySetRecord[] = [];
  const psetsByTargetStepId = new Map<number, IfcPropertySetRecord[]>();

  for (const rec of records.values()) {
    if (rec.ifcType !== 'IFCPROPERTYSET') continue;
    const globalId = parseStepStringArg(rec.args[0]) ?? '';
    const name = parseStepStringArg(rec.args[2]) ?? `Pset#${String(rec.stepId)}`;
    const propRefs = parseStepRefListArg(rec.args[4]);
    const properties: IfcPropertyValueEntry[] = [];

    for (const propRef of propRefs) {
      const propRec = records.get(propRef);
      if (!propRec || propRec.ifcType !== 'IFCPROPERTYSINGLEVALUE') continue;
      const propName = parseStepStringArg(propRec.args[0]);
      if (propName === null || propName.length === 0 || FORBIDDEN_KEYS.has(propName)) continue;
      const parsedVal = parseStepTypedValue(propRec.args[2]);
      const unitRaw = parseStepStringArg(propRec.args[3]);
      properties.push({
        name: propName,
        value: parsedVal.value,
        nominalType: parsedVal.nominalType,
        unit: unitRaw,
      });
    }

    const attachedIds = psetToTargets.get(rec.stepId) ?? [];
    const attachedGlobalIds: string[] = [];
    const attachedTypes: string[] = [];
    for (const targetId of attachedIds) {
      const targetRec = records.get(targetId);
      if (!targetRec) continue;
      const targetGuid = parseStepStringArg(targetRec.args[0]) ?? `ifc-${String(targetId)}`;
      attachedGlobalIds.push(targetGuid);
      attachedTypes.push(targetRec.ifcType);
    }

    const psetRecord: IfcPropertySetRecord = {
      stepId: rec.stepId,
      globalId,
      name,
      properties,
      attachedEntityStepIds: attachedIds,
      attachedEntityGlobalIds: attachedGlobalIds,
      attachedEntityTypes: attachedTypes,
    };
    propertySets.push(psetRecord);

    for (const targetId of attachedIds) {
      const arr = psetsByTargetStepId.get(targetId) ?? [];
      arr.push(psetRecord);
      psetsByTargetStepId.set(targetId, arr);
    }
  }

  const physicalElements: IfcPhysicalElementSummary[] = [];
  for (const rec of records.values()) {
    if (!isTargetPhysicalIfcType(rec.ifcType)) continue;
    const globalId = parseStepStringArg(rec.args[0]) ?? `ifc-${String(rec.stepId)}`;
    const name = parseStepStringArg(rec.args[2]) ?? `${rec.ifcType}#${String(rec.stepId)}`;
    const description = parseStepStringArg(rec.args[3]);
    const placementRef = parseStepRefArg(rec.args[5]);
    const tag = parseStepStringArg(rec.args[7]);
    const positionLocalM = resolveIfcPlacementPoint(placementRef, records);

    const storeyRef = elementToStorey.get(rec.stepId);
    const storey = storeyRef !== undefined ? storeyByStepId.get(storeyRef) : undefined;
    const attachedPsets = psetsByTargetStepId.get(rec.stepId) ?? [];
    const flatProperties: Record<string, string | number | boolean | null> = {};
    for (const pset of attachedPsets) {
      for (const prop of pset.properties) {
        if (!FORBIDDEN_KEYS.has(prop.name)) {
          flatProperties[prop.name] = prop.value;
        }
      }
    }

    physicalElements.push({
      stepId: rec.stepId,
      ifcType: rec.ifcType,
      globalId,
      name,
      description,
      tag,
      positionLocalM,
      storeyName: storey?.name ?? null,
      propertySetNames: attachedPsets.map((p) => p.name),
      flatProperties,
    });
  }

  return {
    schema: schema ?? baseScan.schema,
    project,
    site,
    building,
    storeys,
    propertySets,
    projectedCrs,
    mapConversion,
    physicalElements,
    totalRecordsScanned: records.size,
    warnings,
  };
}

// ============================================================================
// 3. Binary ESRI Shapefile (.shp) + .prj WKT CRS + .dbf Attribute Reader
// ============================================================================

export type ShapefileShapeTypeCode = 0 | 1 | 3 | 5 | 8 | 11 | 13 | 15;

export type ShapefileShapeTypeName =
  | 'Null'
  | 'Point'
  | 'PolyLine'
  | 'Polygon'
  | 'MultiPoint'
  | 'PointZ'
  | 'PolyLineZ'
  | 'PolygonZ'
  | 'Unsupported';

export interface PrjCrsDetectionResult {
  readonly name: string;
  readonly epsgCode: string | null;
  readonly epsgNumber: number | null;
  readonly datum: 'SIRGAS2000' | 'WGS84' | 'SAD69' | 'UNKNOWN';
  readonly projected: boolean;
  readonly utmZone: number | null;
  readonly hemisphere: 'N' | 'S' | null;
  readonly rawWkt: string;
}

export interface DbfFieldDescriptor {
  readonly name: string;
  readonly fieldType: string;
  readonly length: number;
  readonly decimalCount: number;
}

export type DbfAttributeValue = string | number | boolean | null;
export type DbfRecord = Readonly<Record<string, DbfAttributeValue>>;

export interface DbfParseResult {
  readonly fields: readonly DbfFieldDescriptor[];
  readonly records: readonly DbfRecord[];
  readonly warnings: readonly string[];
}

export interface ShapefileHeader {
  readonly fileCode: number;
  readonly fileLengthBytes: number;
  readonly version: number;
  readonly shapeTypeCode: number;
  readonly shapeTypeName: ShapefileShapeTypeName;
  readonly bbox: {
    readonly xMin: number;
    readonly yMin: number;
    readonly xMax: number;
    readonly yMax: number;
    readonly zMin: number;
    readonly zMax: number;
    readonly mMin: number;
    readonly mMax: number;
  };
}

export interface ShapefileRecord {
  readonly recordNumber: number;
  readonly shapeTypeCode: number;
  readonly shapeTypeName: ShapefileShapeTypeName;
  readonly parts: readonly (readonly Vec3Tuple[])[];
  readonly attributes: DbfRecord;
}

export interface BinaryShapefileParseResult {
  readonly header: ShapefileHeader;
  readonly records: readonly ShapefileRecord[];
  readonly crs: PrjCrsDetectionResult | null;
  readonly dbfFields: readonly DbfFieldDescriptor[];
  readonly warnings: readonly string[];
}

function mapShpTypeName(code: number): ShapefileShapeTypeName {
  switch (code) {
    case 0:
      return 'Null';
    case 1:
      return 'Point';
    case 3:
      return 'PolyLine';
    case 5:
      return 'Polygon';
    case 8:
      return 'MultiPoint';
    case 11:
      return 'PointZ';
    case 13:
      return 'PolyLineZ';
    case 15:
      return 'PolygonZ';
    default:
      return 'Unsupported';
  }
}

export function detectCrsFromPrjWkt(prjWkt: string): PrjCrsDetectionResult {
  const rawWkt = prjWkt.trim();
  const upper = rawWkt.toUpperCase();
  const projected = upper.startsWith('PROJCS[') || upper.startsWith('PROJCRS[');

  const nameMatch = /^(?:PROJCS|GEOGCS|PROJCRS|GEOGCRS)\s*\[\s*"([^"]+)"/iu.exec(rawWkt);
  const name = nameMatch?.[1] ?? 'Unknown CRS';

  let datum: 'SIRGAS2000' | 'WGS84' | 'SAD69' | 'UNKNOWN' = 'UNKNOWN';
  if (upper.includes('SIRGAS') || upper.includes('GRS_1980') || upper.includes('GRS 1980')) {
    datum = 'SIRGAS2000';
  } else if (upper.includes('WGS_1984') || upper.includes('WGS 84') || upper.includes('WGS84')) {
    datum = 'WGS84';
  } else if (
    upper.includes('SAD_1969') ||
    upper.includes('SAD69') ||
    upper.includes('SOUTH_AMERICAN_DATUM_1969') ||
    upper.includes('SOUTH AMERICAN DATUM 1969')
  ) {
    datum = 'SAD69';
  }

  let utmZone: number | null = null;
  let hemisphere: 'N' | 'S' | null = null;

  const zoneMatch = /UTM[_\s-]*ZONE[_\s-]*(\d{1,2})([NS])?/iu.exec(rawWkt);
  if (zoneMatch && zoneMatch[1]) {
    const parsedZone = Number.parseInt(zoneMatch[1], 10);
    if (parsedZone >= 1 && parsedZone <= 60) {
      utmZone = parsedZone;
    }
    if (zoneMatch[2]) {
      hemisphere = zoneMatch[2].toUpperCase() === 'N' ? 'N' : 'S';
    }
  }

  if (projected && utmZone === null) {
    const cmMatch = /PARAMETER\s*\[\s*"central_meridian"\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\]/iu.exec(rawWkt);
    if (cmMatch && cmMatch[1]) {
      const cm = Number(cmMatch[1]);
      if (Number.isFinite(cm)) {
        const inferredZone = Math.round((cm + 183) / 6);
        if (inferredZone >= 1 && inferredZone <= 60) {
          utmZone = inferredZone;
        }
      }
    }
  }

  if (projected && hemisphere === null) {
    const fnMatch = /PARAMETER\s*\[\s*"false_northing"\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\]/iu.exec(rawWkt);
    if (fnMatch && fnMatch[1]) {
      const fn = Number(fnMatch[1]);
      hemisphere = fn >= 5_000_000 ? 'S' : 'N';
    }
  }

  // Last AUTHORITY["EPSG","NNNNN"] or ID["EPSG",NNNNN] at the top-level usually identifies the CRS
  let epsgNumber: number | null = null;
  const authRegex = /(?:AUTHORITY\s*\[\s*"EPSG"\s*,\s*"(\d{4,5})"\s*\]|ID\s*\[\s*"EPSG"\s*,\s*(\d{4,5})\s*\])/giu;
  let match = authRegex.exec(rawWkt);
  while (match !== null) {
    const codeStr = match[1] ?? match[2];
    if (codeStr) {
      const parsed = Number.parseInt(codeStr, 10);
      // Prefer full CRS codes over ellipsoid/unit codes (e.g. 31983, 4674, 4326, 32723, 29193)
      if (
        (parsed >= 31965 && parsed <= 31985) ||
        (parsed >= 32601 && parsed <= 32760) ||
        (parsed >= 29168 && parsed <= 29195) ||
        parsed === 4674 ||
        parsed === 4326 ||
        parsed === 4618
      ) {
        epsgNumber = parsed;
      }
    }
    match = authRegex.exec(rawWkt);
  }

  if (epsgNumber === null) {
    if (!projected) {
      if (datum === 'SIRGAS2000') epsgNumber = 4674;
      else if (datum === 'WGS84') epsgNumber = 4326;
      else if (datum === 'SAD69') epsgNumber = 4618;
    } else if (utmZone !== null && hemisphere !== null) {
      if (datum === 'SIRGAS2000') {
        if (hemisphere === 'S' && utmZone >= 17 && utmZone <= 25) epsgNumber = 31960 + utmZone;
        else if (hemisphere === 'N' && utmZone >= 11 && utmZone <= 22) epsgNumber = 31954 + utmZone;
      } else if (datum === 'WGS84') {
        epsgNumber = (hemisphere === 'N' ? 32600 : 32700) + utmZone;
      } else if (datum === 'SAD69' && hemisphere === 'S' && utmZone >= 18 && utmZone <= 25) {
        epsgNumber = 29170 + utmZone;
      }
    }
  }

  if (datum === 'UNKNOWN' && epsgNumber !== null) {
    if (epsgNumber === 4674 || (epsgNumber >= 31965 && epsgNumber <= 31985)) {
      datum = 'SIRGAS2000';
    } else if (epsgNumber === 4326 || (epsgNumber >= 32601 && epsgNumber <= 32760)) {
      datum = 'WGS84';
    } else if (epsgNumber === 4618 || (epsgNumber >= 29168 && epsgNumber <= 29195)) {
      datum = 'SAD69';
    }
  }

  return {
    name,
    epsgCode: epsgNumber !== null ? `EPSG:${String(epsgNumber)}` : null,
    epsgNumber,
    datum,
    projected,
    utmZone,
    hemisphere,
    rawWkt,
  };
}

export function parseDbfAttributes(dbfBytes: Uint8Array): DbfParseResult {
  const warnings: string[] = [];
  if (dbfBytes.byteLength < 33) {
    return {
      fields: [],
      records: [],
      warnings: ['DBF_TOO_SHORT: Arquivo .dbf menor que o cabeçalho mínimo de 33 bytes.'],
    };
  }

  const view = new DataView(dbfBytes.buffer, dbfBytes.byteOffset, dbfBytes.byteLength);
  const recordCount = view.getUint32(4, true);
  const headerLength = view.getUint16(8, true);
  const recordLength = view.getUint16(10, true);

  if (headerLength < 33 || headerLength > dbfBytes.byteLength || recordLength < 1) {
    return {
      fields: [],
      records: [],
      warnings: ['DBF_INVALID_HEADER: Dimensões de cabeçalho ou registro .dbf inválidas.'],
    };
  }

  const fields: DbfFieldDescriptor[] = [];
  let cursor = 32;
  while (cursor + 32 <= headerLength) {
    const firstByte = dbfBytes[cursor];
    if (firstByte === undefined || firstByte === 0x0d) {
      break;
    }
    const rawNameSlice = dbfBytes.subarray(cursor, cursor + 11);
    let nameEnd = rawNameSlice.indexOf(0);
    if (nameEnd < 0) nameEnd = rawNameSlice.length;
    const rawName = LATIN1_DECODER.decode(rawNameSlice.subarray(0, nameEnd)).trim();
    const fieldType = String.fromCharCode(dbfBytes[cursor + 11] ?? 0x43).toUpperCase();
    const fieldLength = dbfBytes[cursor + 16] ?? 0;
    const decimalCount = dbfBytes[cursor + 17] ?? 0;

    if (rawName.length > 0 && !FORBIDDEN_KEYS.has(rawName) && fieldLength > 0) {
      fields.push({
        name: rawName,
        fieldType,
        length: fieldLength,
        decimalCount,
      });
    }
    cursor += 32;
  }

  const records: DbfRecord[] = [];
  let rowOffset = headerLength;
  for (let r = 0; r < recordCount; r += 1) {
    if (rowOffset + recordLength > dbfBytes.byteLength) {
      warnings.push(`DBF_TRUNCATED: Registro ${String(r + 1)} excede o tamanho do arquivo .dbf.`);
      break;
    }
    const deletedFlag = dbfBytes[rowOffset] ?? 0x20;
    if (deletedFlag === 0x2a) {
      rowOffset += recordLength;
      continue;
    }
    let fieldCursor = rowOffset + 1;
    const rec: Record<string, DbfAttributeValue> = {};
    for (const field of fields) {
      const end = Math.min(rowOffset + recordLength, fieldCursor + field.length);
      const rawText = LATIN1_DECODER.decode(dbfBytes.subarray(fieldCursor, end))
        .replace(/\0/gu, '')
        .trim();
      fieldCursor += field.length;

      if (rawText === '') {
        rec[field.name] = null;
      } else if (field.fieldType === 'N' || field.fieldType === 'F') {
        const num = Number(rawText.replace(',', '.'));
        rec[field.name] = Number.isFinite(num) ? normalizeZero(num) : rawText;
      } else if (field.fieldType === 'L') {
        const up = rawText.toUpperCase();
        rec[field.name] = up === 'T' || up === 'Y' || up === '1';
      } else {
        rec[field.name] = rawText;
      }
    }
    records.push(rec);
    rowOffset += recordLength;
  }

  return { fields, records, warnings };
}

export function parseBinaryShapefile(
  shpBytes: Uint8Array,
  options?: {
    readonly prjWkt?: string;
    readonly dbfBytes?: Uint8Array;
  },
): BinaryShapefileParseResult {
  if (shpBytes.byteLength < 100) {
    throw new Error('SHP_INVALID_HEADER: Arquivo .shp menor que o cabeçalho obrigatório de 100 bytes.');
  }

  const view = new DataView(shpBytes.buffer, shpBytes.byteOffset, shpBytes.byteLength);
  const fileCode = view.getInt32(0, false);
  if (fileCode !== 9994) {
    throw new Error(
      `SHP_INVALID_FILE_CODE: Código mágico esperado 9994 (big-endian), recebido ${String(fileCode)}.`,
    );
  }
  const fileLengthWords = view.getInt32(24, false);
  const fileLengthBytes = fileLengthWords * 2;
  const version = view.getInt32(28, true);
  if (version !== 1000) {
    throw new Error(`SHP_UNSUPPORTED_VERSION: Versão Shapefile esperada 1000, recebida ${String(version)}.`);
  }

  const shapeTypeCode = view.getInt32(32, true);
  const header: ShapefileHeader = {
    fileCode,
    fileLengthBytes,
    version,
    shapeTypeCode,
    shapeTypeName: mapShpTypeName(shapeTypeCode),
    bbox: {
      xMin: normalizeZero(view.getFloat64(36, true)),
      yMin: normalizeZero(view.getFloat64(44, true)),
      xMax: normalizeZero(view.getFloat64(52, true)),
      yMax: normalizeZero(view.getFloat64(60, true)),
      zMin: normalizeZero(view.getFloat64(68, true)),
      zMax: normalizeZero(view.getFloat64(76, true)),
      mMin: normalizeZero(view.getFloat64(84, true)),
      mMax: normalizeZero(view.getFloat64(92, true)),
    },
  };

  const warnings: string[] = [];
  const crs = options?.prjWkt !== undefined && options.prjWkt.trim().length > 0
    ? detectCrsFromPrjWkt(options.prjWkt)
    : null;
  const dbfParsed = options?.dbfBytes !== undefined ? parseDbfAttributes(options.dbfBytes) : null;
  if (dbfParsed) {
    for (const w of dbfParsed.warnings) warnings.push(w);
  }

  const records: ShapefileRecord[] = [];
  const limitBytes = Math.min(shpBytes.byteLength, fileLengthBytes >= 100 ? fileLengthBytes : shpBytes.byteLength);
  let offset = 100;
  let dbfIndex = 0;

  while (offset + 8 <= limitBytes) {
    const recordNumber = view.getInt32(offset, false);
    const contentWords = view.getInt32(offset + 4, false);
    const contentBytes = contentWords * 2;
    offset += 8;

    if (contentBytes < 4 || offset + contentBytes > shpBytes.byteLength) {
      warnings.push(`SHP_RECORD_TRUNCATED: Registro #${String(recordNumber)} truncado no buffer binário.`);
      break;
    }

    const recEnd = offset + contentBytes;
    const recShapeType = view.getInt32(offset, true);
    const recShapeName = mapShpTypeName(recShapeType);
    const attributes: DbfRecord = dbfParsed?.records[dbfIndex] ?? {};
    dbfIndex += 1;

    const parts: Vec3Tuple[][] = [];

    if (recShapeType === 0) {
      // Null shape
    } else if (recShapeType === 1 || recShapeType === 11) {
      if (contentBytes >= 20) {
        const x = normalizeZero(view.getFloat64(offset + 4, true));
        const y = normalizeZero(view.getFloat64(offset + 12, true));
        const z = recShapeType === 11 && contentBytes >= 28 ? normalizeZero(view.getFloat64(offset + 20, true)) : 0;
        parts.push([[x, y, z]]);
      } else {
        warnings.push(`SHP_SHORT_POINT: Registro #${String(recordNumber)} sem coordenadas suficientes.`);
      }
    } else if (recShapeType === 8) {
      if (contentBytes >= 40) {
        const numPoints = view.getInt32(offset + 36, true);
        let pCursor = offset + 40;
        const pts: Vec3Tuple[] = [];
        for (let i = 0; i < numPoints && pCursor + 16 <= recEnd; i += 1) {
          const x = normalizeZero(view.getFloat64(pCursor, true));
          const y = normalizeZero(view.getFloat64(pCursor + 8, true));
          pts.push([x, y, 0]);
          pCursor += 16;
        }
        if (pts.length > 0) parts.push(pts);
      }
    } else if (
      recShapeType === 3 ||
      recShapeType === 5 ||
      recShapeType === 13 ||
      recShapeType === 15
    ) {
      if (contentBytes < 44) {
        warnings.push(`SHP_SHORT_POLY: Registro #${String(recordNumber)} menor que 44 bytes.`);
      } else {
        const numParts = view.getInt32(offset + 36, true);
        const numPoints = view.getInt32(offset + 40, true);
        const partsStart = offset + 44;
        const pointsStart = partsStart + numParts * 4;
        const pointsEnd = pointsStart + numPoints * 16;

        if (numParts < 0 || numPoints < 0 || pointsEnd > recEnd) {
          warnings.push(`SHP_BOUNDS_OVERFLOW: Registro #${String(recordNumber)} declara mais vértices do que o buffer.`);
        } else {
          const partIndices: number[] = [];
          for (let p = 0; p < numParts; p += 1) {
            partIndices.push(view.getInt32(partsStart + p * 4, true));
          }
          const isZ = recShapeType === 13 || recShapeType === 15;
          const zArrayStart = pointsEnd + 16; // skip Zmin, Zmax (2 x f64)
          const hasZArray = isZ && zArrayStart + numPoints * 8 <= recEnd;

          const allPts: Vec3Tuple[] = [];
          for (let i = 0; i < numPoints; i += 1) {
            const px = normalizeZero(view.getFloat64(pointsStart + i * 16, true));
            const py = normalizeZero(view.getFloat64(pointsStart + i * 16 + 8, true));
            const pz = hasZArray ? normalizeZero(view.getFloat64(zArrayStart + i * 8, true)) : 0;
            allPts.push([px, py, pz]);
          }

          for (let p = 0; p < numParts; p += 1) {
            const startIdx = partIndices[p] ?? 0;
            const endIdx = p + 1 < numParts ? (partIndices[p + 1] ?? numPoints) : numPoints;
            if (startIdx >= 0 && endIdx > startIdx && endIdx <= allPts.length) {
              parts.push(allPts.slice(startIdx, endIdx));
            }
          }
        }
      }
    } else {
      warnings.push(
        `SHP_UNSUPPORTED_SHAPE: Tipo de geometria ${String(recShapeType)} no registro #${String(recordNumber)} ignorado.`,
      );
    }

    records.push({
      recordNumber,
      shapeTypeCode: recShapeType,
      shapeTypeName: recShapeName,
      parts,
      attributes,
    });

    offset = recEnd;
  }

  return {
    header,
    records,
    crs,
    dbfFields: dbfParsed?.fields ?? [],
    warnings,
  };
}

// ============================================================================
// 4. DXF Layer Tree Extractor & Visibility Controller
// ============================================================================

export interface DxfLayerTreeNode {
  readonly layerName: string;
  readonly entityCount: number;
  readonly faces3dCount: number;
  readonly linesCount: number;
  readonly pointsCount: number;
  readonly polylinesCount: number;
  readonly aciColorIndex: number;
  readonly colorHex: string;
  readonly bounds: AxisAlignedBounds3D;
  readonly visible: boolean;
}

const ACI_STANDARD_PALETTE: Readonly<Record<number, string>> = {
  1: '#ef4444', // red
  2: '#eab308', // yellow
  3: '#22c55e', // green
  4: '#06b6d4', // cyan
  5: '#3b82f6', // blue
  6: '#d946ef', // magenta
  7: '#e2e8f0', // white/light
  8: '#94a3b8', // gray
  9: '#cbd5e1', // light gray
};

const FALLBACK_LAYER_PALETTE: readonly string[] = [
  '#38bdf8',
  '#34d399',
  '#fbbf24',
  '#f472b6',
  '#a78bfa',
  '#fb923c',
  '#2dd4bf',
  '#60a5fa',
];

function resolveAciColorHex(aci: number, fallbackIndex: number): string {
  const absAci = Math.abs(aci);
  const direct = ACI_STANDARD_PALETTE[absAci];
  if (direct !== undefined) return direct;
  return FALLBACK_LAYER_PALETTE[fallbackIndex % FALLBACK_LAYER_PALETTE.length] ?? '#38bdf8';
}

interface DxfLwPolylineExtracted {
  readonly layer: string;
  readonly closed: boolean;
  readonly points: readonly Vec3Tuple[];
}

function scanDxfTablesAndPolylines(dxfText: string): {
  readonly layerAciColors: ReadonlyMap<string, number>;
  readonly layerTableNames: readonly string[];
  readonly lwPolylines: readonly DxfLwPolylineExtracted[];
} {
  const lines = dxfText.split(/\r?\n/u);
  const layerAciColors = new Map<string, number>();
  const layerTableNames: string[] = [];
  const lwPolylines: DxfLwPolylineExtracted[] = [];

  let inTables = false;
  let inLayerEntry = false;
  let currentLayerName = '';
  let currentLayerColor = 7;

  let inEntities = false;
  let inLwPoly = false;
  let polyLayer = '0';
  let polyElevation = 0;
  let polyClosed = false;
  let polyPoints: Vec3Tuple[] = [];
  let pendingX: number | null = null;
  let expectSectionName = false;

  const flushLayerEntry = (): void => {
    if (inLayerEntry && currentLayerName.length > 0) {
      layerAciColors.set(currentLayerName, currentLayerColor);
      layerTableNames.push(currentLayerName);
    }
    inLayerEntry = false;
    currentLayerName = '';
    currentLayerColor = 7;
  };

  const flushLwPoly = (): void => {
    if (inLwPoly && polyPoints.length >= 2) {
      const closedPoints =
        polyClosed && polyPoints.length >= 3
          ? [...polyPoints, polyPoints[0] as Vec3Tuple]
          : [...polyPoints];
      lwPolylines.push({
        layer: polyLayer,
        closed: polyClosed,
        points: closedPoints,
      });
    }
    inLwPoly = false;
    polyLayer = '0';
    polyElevation = 0;
    polyClosed = false;
    polyPoints = [];
    pendingX = null;
  };

  for (let i = 0; i + 1 < lines.length; i += 2) {
    const codeStr = (lines[i] ?? '').trim();
    const val = (lines[i + 1] ?? '').trim();
    if (!/^[+-]?\d+$/u.test(codeStr)) continue;
    const code = Number.parseInt(codeStr, 10);

    if (code === 0) {
      flushLayerEntry();
      flushLwPoly();
      const upper = val.toUpperCase();
      if (upper === 'SECTION') {
        expectSectionName = true;
      } else if (upper === 'ENDSEC') {
        inTables = false;
        inEntities = false;
        expectSectionName = false;
      } else if (inTables && upper === 'LAYER') {
        inLayerEntry = true;
      } else if (inEntities && upper === 'LWPOLYLINE') {
        inLwPoly = true;
      }
      continue;
    }

    if (expectSectionName && code === 2) {
      expectSectionName = false;
      const upper = val.toUpperCase();
      inTables = upper === 'TABLES';
      inEntities = upper === 'ENTITIES';
      continue;
    }

    if (inLayerEntry) {
      if (code === 2 && val.length > 0) currentLayerName = val;
      else if (code === 62) {
        const parsed = Number.parseInt(val, 10);
        if (Number.isFinite(parsed)) currentLayerColor = parsed;
      }
    }

    if (inLwPoly) {
      if (code === 8 && val.length > 0) polyLayer = val;
      else if (code === 38) {
        const elev = Number(val);
        if (Number.isFinite(elev)) polyElevation = normalizeZero(elev);
      } else if (code === 70) {
        const flags = Number.parseInt(val, 10);
        if (Number.isFinite(flags)) polyClosed = (flags & 1) === 1;
      } else if (code === 10) {
        const x = Number(val);
        if (Number.isFinite(x)) pendingX = normalizeZero(x);
      } else if (code === 20 && pendingX !== null) {
        const y = Number(val);
        if (Number.isFinite(y)) {
          polyPoints.push([pendingX, normalizeZero(y), polyElevation]);
        }
        pendingX = null;
      }
    }
  }

  flushLayerEntry();
  flushLwPoly();

  return { layerAciColors, layerTableNames, lwPolylines };
}

export function extractDxfLayerTree(dxfText: string): readonly DxfLayerTreeNode[] {
  const parsed = parseDxf3DEntities(dxfText);
  const extra = scanDxfTablesAndPolylines(dxfText);

  interface LayerAcc {
    faces3dCount: number;
    linesCount: number;
    pointsCount: number;
    polylinesCount: number;
    points: Vec3Tuple[];
  }

  const map = new Map<string, LayerAcc>();
  const ensure = (name: string): LayerAcc => {
    const existing = map.get(name);
    if (existing) return existing;
    const created: LayerAcc = {
      faces3dCount: 0,
      linesCount: 0,
      pointsCount: 0,
      polylinesCount: 0,
      points: [],
    };
    map.set(name, created);
    return created;
  };

  for (const name of extra.layerTableNames) {
    ensure(name);
  }

  for (const prim of parsed.primitives) {
    const acc = ensure(prim.layer);
    if (prim.type === '3DFACE') {
      acc.faces3dCount += 1;
      for (const v of prim.vertices) acc.points.push(v);
    } else if (prim.type === 'LINE') {
      acc.linesCount += 1;
      acc.points.push(prim.start, prim.end);
    } else {
      acc.pointsCount += 1;
      acc.points.push(prim.position);
    }
  }

  for (const poly of extra.lwPolylines) {
    const acc = ensure(poly.layer);
    acc.polylinesCount += 1;
    for (const pt of poly.points) acc.points.push(pt);
  }

  const nodes: DxfLayerTreeNode[] = [];
  let idx = 0;
  for (const [layerName, acc] of map.entries()) {
    const aci = extra.layerAciColors.get(layerName) ?? 7;
    const entityCount = acc.faces3dCount + acc.linesCount + acc.pointsCount + acc.polylinesCount;
    const visible = aci >= 0; // Negative ACI in DXF means layer is initially turned off
    nodes.push({
      layerName,
      entityCount,
      faces3dCount: acc.faces3dCount,
      linesCount: acc.linesCount,
      pointsCount: acc.pointsCount,
      polylinesCount: acc.polylinesCount,
      aciColorIndex: Math.abs(aci),
      colorHex: resolveAciColorHex(aci, idx),
      bounds: computeBoundsFromVertices(acc.points),
      visible,
    });
    idx += 1;
  }

  return nodes.sort((a, b) => a.layerName.localeCompare(b.layerName));
}

export function toggleDxfLayerVisibility(
  layers: readonly DxfLayerTreeNode[],
  layerName: string,
  nextVisible?: boolean,
): readonly DxfLayerTreeNode[] {
  return layers.map((layer) => {
    if (layer.layerName !== layerName) return layer;
    return {
      ...layer,
      visible: nextVisible !== undefined ? nextVisible : !layer.visible,
    };
  });
}

// ============================================================================
// 5. glTF 2.0 / Binary GLB Mesh Extractor
// ============================================================================

function decodeBase64ToBytes(b64: string): Uint8Array {
  const cleaned = b64.replace(/\s+/gu, '');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Int16Array(128).fill(-1);
  for (let i = 0; i < alphabet.length; i += 1) {
    lookup[alphabet.charCodeAt(i)] = i;
  }
  const pad = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  const outLen = Math.max(0, Math.floor((cleaned.length * 3) / 4) - pad);
  const out = new Uint8Array(outLen);
  let outCursor = 0;

  for (let i = 0; i < cleaned.length; i += 4) {
    const c0 = lookup[cleaned.charCodeAt(i)] ?? 0;
    const c1 = lookup[cleaned.charCodeAt(i + 1)] ?? 0;
    const c2 = lookup[cleaned.charCodeAt(i + 2)] ?? 0;
    const c3 = lookup[cleaned.charCodeAt(i + 3)] ?? 0;
    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    if (outCursor < outLen) out[outCursor++] = (triple >> 16) & 0xff;
    if (outCursor < outLen) out[outCursor++] = (triple >> 8) & 0xff;
    if (outCursor < outLen) out[outCursor++] = triple & 0xff;
  }
  return out;
}

interface ParsedGltfMeshPrimitive {
  readonly id: string;
  readonly name: string;
  readonly layer: string;
  readonly vertices: readonly Vec3Tuple[];
  readonly triangles: readonly TriangleTuple[];
}

function extractGltfMeshesFromDocument(
  doc: Record<string, unknown>,
  binChunk: Uint8Array | null,
  warnings: string[],
): readonly ParsedGltfMeshPrimitive[] {
  const rawBuffers = Array.isArray(doc['buffers']) ? doc['buffers'] : [];
  const rawBufferViews = Array.isArray(doc['bufferViews']) ? doc['bufferViews'] : [];
  const rawAccessors = Array.isArray(doc['accessors']) ? doc['accessors'] : [];
  const rawMeshes = Array.isArray(doc['meshes']) ? doc['meshes'] : [];

  const resolvedBuffers: (Uint8Array | null)[] = rawBuffers.map((buf, idx) => {
    if (typeof buf !== 'object' || buf === null) return null;
    const uri = (buf as Record<string, unknown>)['uri'];
    if (typeof uri === 'string') {
      const marker = ';base64,';
      const markerIdx = uri.indexOf(marker);
      if (markerIdx >= 0) {
        return decodeBase64ToBytes(uri.slice(markerIdx + marker.length));
      }
      warnings.push(`GLTF_EXTERNAL_BUFFER: Buffer #${String(idx)} com URI externa não embutida.`);
      return null;
    }
    return idx === 0 ? binChunk : null;
  });

  const readVec3Accessor = (accessorIdx: number): Vec3Tuple[] => {
    const acc = rawAccessors[accessorIdx];
    if (typeof acc !== 'object' || acc === null) return [];
    const accRec = acc as Record<string, unknown>;
    const bvIdx = typeof accRec['bufferView'] === 'number' ? accRec['bufferView'] : -1;
    const count = typeof accRec['count'] === 'number' ? accRec['count'] : 0;
    const accOffset = typeof accRec['byteOffset'] === 'number' ? accRec['byteOffset'] : 0;
    const compType = typeof accRec['componentType'] === 'number' ? accRec['componentType'] : 0;
    const bv = rawBufferViews[bvIdx];
    if (typeof bv !== 'object' || bv === null || compType !== 5126) return [];
    const bvRec = bv as Record<string, unknown>;
    const bufIdx = typeof bvRec['buffer'] === 'number' ? bvRec['buffer'] : 0;
    const bvOffset = typeof bvRec['byteOffset'] === 'number' ? bvRec['byteOffset'] : 0;
    const stride = typeof bvRec['byteStride'] === 'number' ? bvRec['byteStride'] : 12;
    const bytes = resolvedBuffers[bufIdx];
    if (!bytes) return [];
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const base = bvOffset + accOffset;
    const pts: Vec3Tuple[] = [];
    for (let i = 0; i < count; i += 1) {
      const pos = base + i * stride;
      if (pos + 12 > bytes.byteLength) break;
      pts.push([
        normalizeZero(view.getFloat32(pos, true)),
        normalizeZero(view.getFloat32(pos + 4, true)),
        normalizeZero(view.getFloat32(pos + 8, true)),
      ]);
    }
    return pts;
  };

  const readIndexAccessor = (accessorIdx: number): number[] => {
    const acc = rawAccessors[accessorIdx];
    if (typeof acc !== 'object' || acc === null) return [];
    const accRec = acc as Record<string, unknown>;
    const bvIdx = typeof accRec['bufferView'] === 'number' ? accRec['bufferView'] : -1;
    const count = typeof accRec['count'] === 'number' ? accRec['count'] : 0;
    const accOffset = typeof accRec['byteOffset'] === 'number' ? accRec['byteOffset'] : 0;
    const compType = typeof accRec['componentType'] === 'number' ? accRec['componentType'] : 0;
    const bv = rawBufferViews[bvIdx];
    if (typeof bv !== 'object' || bv === null) return [];
    const bvRec = bv as Record<string, unknown>;
    const bufIdx = typeof bvRec['buffer'] === 'number' ? bvRec['buffer'] : 0;
    const bvOffset = typeof bvRec['byteOffset'] === 'number' ? bvRec['byteOffset'] : 0;
    const bytes = resolvedBuffers[bufIdx];
    if (!bytes) return [];
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const base = bvOffset + accOffset;
    const indices: number[] = [];
    const elemSize = compType === 5121 ? 1 : compType === 5123 ? 2 : compType === 5125 ? 4 : 0;
    if (elemSize === 0) return [];
    for (let i = 0; i < count; i += 1) {
      const pos = base + i * elemSize;
      if (pos + elemSize > bytes.byteLength) break;
      if (compType === 5121) indices.push(view.getUint8(pos));
      else if (compType === 5123) indices.push(view.getUint16(pos, true));
      else indices.push(view.getUint32(pos, true));
    }
    return indices;
  };

  const results: ParsedGltfMeshPrimitive[] = [];
  for (let m = 0; m < rawMeshes.length; m += 1) {
    const mesh = rawMeshes[m];
    if (typeof mesh !== 'object' || mesh === null) continue;
    const meshRec = mesh as Record<string, unknown>;
    const meshName = typeof meshRec['name'] === 'string' && meshRec['name'].length > 0
      ? meshRec['name']
      : `gltf_mesh_${String(m + 1)}`;
    const prims = Array.isArray(meshRec['primitives']) ? meshRec['primitives'] : [];
    for (let p = 0; p < prims.length; p += 1) {
      const prim = prims[p];
      if (typeof prim !== 'object' || prim === null) continue;
      const primRec = prim as Record<string, unknown>;
      const attrs = primRec['attributes'];
      if (typeof attrs !== 'object' || attrs === null) continue;
      const posIdx = (attrs as Record<string, unknown>)['POSITION'];
      if (typeof posIdx !== 'number') continue;
      const vertices = readVec3Accessor(posIdx);
      const triangles: TriangleTuple[] = [];
      const indicesIdx = primRec['indices'];
      if (typeof indicesIdx === 'number') {
        const idxList = readIndexAccessor(indicesIdx);
        for (let k = 0; k + 2 < idxList.length; k += 3) {
          const a = idxList[k];
          const b = idxList[k + 1];
          const c = idxList[k + 2];
          if (a !== undefined && b !== undefined && c !== undefined) {
            triangles.push([a, b, c]);
          }
        }
      } else {
        for (let k = 0; k + 2 < vertices.length; k += 3) {
          triangles.push([k, k + 1, k + 2]);
        }
      }
      results.push({
        id: `gltf-${String(m)}-${String(p)}`,
        name: prims.length > 1 ? `${meshName}[${String(p)}]` : meshName,
        layer: 'gltf_meshes',
        vertices,
        triangles,
      });
    }
  }
  return results;
}

function parseGlbBinary(bytes: Uint8Array, warnings: string[]): readonly ParsedGltfMeshPrimitive[] {
  if (bytes.byteLength < 20) {
    warnings.push('GLB_TOO_SHORT: Arquivo .glb menor que 20 bytes.');
    return [];
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  if (magic !== 0x46546c67 || version !== 2) {
    warnings.push(`GLB_INVALID_HEADER: Cabeçalho .glb inválido (magic=${String(magic)}, version=${String(version)}).`);
    return [];
  }

  let offset = 12;
  let jsonDoc: Record<string, unknown> | null = null;
  let binChunk: Uint8Array | null = null;

  while (offset + 8 <= bytes.byteLength) {
    const chunkLen = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    offset += 8;
    if (offset + chunkLen > bytes.byteLength) {
      warnings.push('GLB_CHUNK_TRUNCATED: Chunk .glb excede tamanho do arquivo.');
      break;
    }
    const slice = bytes.subarray(offset, offset + chunkLen);
    if (chunkType === 0x4e4f534a) {
      // JSON
      const text = UTF8_DECODER.decode(slice).replace(/\0+$/u, '').trim();
      try {
        const parsed = JSON.parse(text) as unknown;
        if (typeof parsed === 'object' && parsed !== null) {
          jsonDoc = parsed as Record<string, unknown>;
        }
      } catch {
        warnings.push('GLB_INVALID_JSON_CHUNK: Falha ao decodificar chunk JSON do .glb.');
      }
    } else if (chunkType === 0x004e4942) {
      // BIN
      binChunk = slice;
    }
    offset += chunkLen;
  }

  if (jsonDoc === null) {
    warnings.push('GLB_MISSING_JSON: Arquivo .glb sem chunk JSON.');
    return [];
  }
  return extractGltfMeshesFromDocument(jsonDoc, binChunk, warnings);
}

// ============================================================================
// 6. Unified Three.js-Ready 3D Scene Assembly Types & Builder
// ============================================================================

export interface Scene3dBoxPrimitive {
  readonly id: string;
  readonly label: string;
  readonly layer: string;
  readonly colorHex: string;
  readonly center: Vec3Tuple;
  readonly dimensions: { readonly width: number; readonly depth: number; readonly height: number };
  readonly attributes: Readonly<Record<string, string | number | boolean | null>>;
}

export interface Scene3dPolylinePrimitive {
  readonly id: string;
  readonly label: string;
  readonly layer: string;
  readonly colorHex: string;
  readonly points: readonly Vec3Tuple[];
  readonly closed: boolean;
  readonly attributes: Readonly<Record<string, string | number | boolean | null>>;
}

export interface Scene3dPolygonPrimitive {
  readonly id: string;
  readonly label: string;
  readonly layer: string;
  readonly colorHex: string;
  readonly outerRing: readonly Vec3Tuple[];
  readonly extrusionHeightM: number;
  readonly attributes: Readonly<Record<string, string | number | boolean | null>>;
}

export interface Scene3dMeshPrimitive {
  readonly id: string;
  readonly label: string;
  readonly layer: string;
  readonly colorHex: string;
  readonly vertices: readonly Vec3Tuple[];
  readonly triangles: readonly TriangleTuple[];
  readonly bounds: AxisAlignedBounds3D;
  readonly attributes: Readonly<Record<string, string | number | boolean | null>>;
}

export interface WellStratigraphicInterval3D {
  readonly topDepthM: number;
  readonly bottomDepthM: number;
  readonly thicknessM: number;
  readonly lithologyLabel: string;
  readonly colorHex: string;
  readonly dominantCurveMnemonic: string;
  readonly meanCurveValue: number | null;
}

export interface Scene3dWellBoreholePrimitive {
  readonly id: string;
  readonly wellName: string;
  readonly layer: string;
  readonly collarPosition: Vec3Tuple;
  readonly radiusM: number;
  readonly totalDepthM: number;
  readonly depthUnit: string;
  readonly intervals: readonly WellStratigraphicInterval3D[];
}

export interface Scene3dMarkerPrimitive {
  readonly id: string;
  readonly label: string;
  readonly layer: string;
  readonly colorHex: string;
  readonly position: Vec3Tuple;
  readonly attributes: Readonly<Record<string, string | number | boolean | null>>;
}

export interface Scene3dLayerNode {
  readonly layerName: string;
  readonly entityCount: number;
  readonly colorHex: string;
  readonly visible: boolean;
  readonly bounds: AxisAlignedBounds3D;
}

export interface SceneCrsMetadata {
  readonly epsgCode: string;
  readonly epsgNumber: number | null;
  readonly datumName: string;
  readonly isSirgas2000: boolean;
  readonly transformedFromSad69: boolean;
  readonly mapConversion: IfcMapConversionInfo | null;
}

export interface Imported3dSceneAssembly {
  readonly schemaVersion: 'ecbt.scene3d/1.0.0';
  readonly sourceFileName: string;
  readonly format: CadBimGisFormat;
  readonly localOriginUtm: {
    readonly eastingM: number;
    readonly northingM: number;
    readonly elevationM: number;
    readonly epsgCode: string;
  };
  readonly bounds: AxisAlignedBounds3D;
  readonly boxes: readonly Scene3dBoxPrimitive[];
  readonly polylines: readonly Scene3dPolylinePrimitive[];
  readonly polygons: readonly Scene3dPolygonPrimitive[];
  readonly meshes: readonly Scene3dMeshPrimitive[];
  readonly wellBoreholes: readonly Scene3dWellBoreholePrimitive[];
  readonly markers: readonly Scene3dMarkerPrimitive[];
  readonly layers: readonly Scene3dLayerNode[];
  readonly crsInfo: SceneCrsMetadata;
  readonly ifcStoreys: readonly IfcBuildingStoreyInfo[];
  readonly ifcPropertySets: readonly IfcPropertySetRecord[];
  readonly twinElements: readonly TwinElement[];
  readonly warnings: readonly string[];
}

export interface BuildImported3dSceneInput {
  readonly fileName: string;
  readonly content: string | Uint8Array;
  readonly sidecarPrjText?: string;
  readonly sidecarDbfBytes?: Uint8Array;
  readonly originOverride?: {
    readonly eastingM: number;
    readonly northingM: number;
    readonly elevationM?: number;
  };
  readonly defaultEpsg?: number;
  readonly partitionId?: string;
}

function classifyLithologyFromGammaRay(grApi: number | null): {
  readonly label: string;
  readonly colorHex: string;
} {
  if (grApi === null) return { label: 'Intervalo sem perfilagem', colorHex: '#94a3b8' };
  if (grApi < 35) return { label: 'Arenito / Areia limpa', colorHex: '#eab308' };
  if (grApi < 75) return { label: 'Silte / Areia argilosa', colorHex: '#d97706' };
  return { label: 'Argila / Folhelho', colorHex: '#78716c' };
}

export function buildLasWellBorehole3D(
  las: Las20WellLog,
  collarPosition: Vec3Tuple = [0, 0, 0],
): Scene3dWellBoreholePrimitive {
  const depthCurve =
    las.curves.find((c) => {
      const m = c.mnemonic.toUpperCase();
      return m === 'DEPT' || m === 'DEPTH' || m === 'MD' || m === 'TVD';
    }) ?? las.curves[0];
  const depthMnemonic = depthCurve?.mnemonic ?? 'DEPT';
  const depthUnit = las.well.depthUnit || depthCurve?.unit || 'M';
  const unitFactorM = depthUnit.toUpperCase().startsWith('F') ? 0.3048 : 1;

  const grCurve = las.curves.find((c) => {
    const m = c.mnemonic.toUpperCase();
    return m === 'GR' || m === 'GAMMA' || m === 'SGR';
  });
  const secondaryCurve = grCurve ?? las.curves[1] ?? depthCurve;
  const signalMnemonic = secondaryCurve?.mnemonic ?? depthMnemonic;

  const depthsM: number[] = [];
  const values: (number | null)[] = [];
  for (const row of las.rows) {
    const rawD = row[depthMnemonic];
    if (typeof rawD !== 'number' || !Number.isFinite(rawD)) continue;
    depthsM.push(normalizeZero(rawD * unitFactorM));
    const rawV = row[signalMnemonic];
    values.push(typeof rawV === 'number' && Number.isFinite(rawV) ? rawV : null);
  }

  const intervals: WellStratigraphicInterval3D[] = [];
  if (depthsM.length >= 2) {
    let segStartIdx = 0;
    let currentClass = classifyLithologyFromGammaRay(values[0] ?? null);
    let sumVal = values[0] ?? 0;
    let countVal = values[0] !== null ? 1 : 0;

    for (let i = 1; i < depthsM.length; i += 1) {
      const v = values[i] ?? null;
      const nextClass = classifyLithologyFromGammaRay(v);
      const isLast = i === depthsM.length - 1;
      if (nextClass.label !== currentClass.label || isLast) {
        const topDepthM = depthsM[segStartIdx] ?? 0;
        const bottomDepthM = depthsM[i] ?? topDepthM;
        if (isLast && nextClass.label === currentClass.label && v !== null) {
          sumVal += v;
          countVal += 1;
        }
        const thicknessM = Math.max(0.05, Math.abs(bottomDepthM - topDepthM));
        intervals.push({
          topDepthM,
          bottomDepthM,
          thicknessM: Number(thicknessM.toFixed(4)),
          lithologyLabel: currentClass.label,
          colorHex: currentClass.colorHex,
          dominantCurveMnemonic: signalMnemonic,
          meanCurveValue: countVal > 0 ? Number((sumVal / countVal).toFixed(3)) : null,
        });
        if (nextClass.label !== currentClass.label) {
          segStartIdx = i;
          currentClass = nextClass;
          sumVal = v ?? 0;
          countVal = v !== null ? 1 : 0;
        }
      } else if (v !== null) {
        sumVal += v;
        countVal += 1;
      }
    }
  } else if (depthsM.length === 1) {
    const d0 = depthsM[0] ?? 0;
    const cls = classifyLithologyFromGammaRay(values[0] ?? null);
    intervals.push({
      topDepthM: d0,
      bottomDepthM: d0 + 1,
      thicknessM: 1,
      lithologyLabel: cls.label,
      colorHex: cls.colorHex,
      dominantCurveMnemonic: signalMnemonic,
      meanCurveValue: values[0] ?? null,
    });
  }

  const totalDepthM =
    depthsM.length > 0
      ? Math.max(...depthsM)
      : Math.max(1, (las.well.stopDepth ?? 10) * unitFactorM);

  const wellName = las.well.wellName.trim().length > 0 ? las.well.wellName.trim() : 'Poço LAS 2.0';
  return {
    id: `las-well-${wellName.toLowerCase().replace(/[^a-z0-9]+/gu, '-')}`,
    wellName,
    layer: 'well_boreholes',
    collarPosition,
    radiusM: 0.45,
    totalDepthM: Number(totalDepthM.toFixed(3)),
    depthUnit,
    intervals,
  };
}

function projectGeographicToLocal(
  positions: readonly GeoJsonPosition[],
  sourceDatum: 'SIRGAS2000' | 'WGS84' | 'SAD69',
  originOverride?: { readonly eastingM: number; readonly northingM: number; readonly elevationM?: number },
): {
  readonly utmOrigin: { readonly eastingM: number; readonly northingM: number; readonly elevationM: number; readonly epsgCode: string };
  readonly projectPoint: (pos: GeoJsonPosition) => Vec3Tuple;
  readonly transformedFromSad69: boolean;
} {
  let sumE = 0;
  let sumN = 0;
  let count = 0;
  let detectedEpsg = 'EPSG:31983';
  const transformedFromSad69 = sourceDatum === 'SAD69';

  const toUtm = (pos: GeoJsonPosition): { readonly e: number; readonly n: number; readonly z: number; readonly epsg: string } => {
    let lon = pos[0];
    let lat = pos[1];
    let z = pos.length === 3 ? pos[2] : 0;
    if (sourceDatum === 'SAD69') {
      const tr = transformSad69ToSirgas2000Helmert(lat, lon, z);
      lat = tr.latDeg;
      lon = tr.lonDeg;
      z = tr.heightM;
    }
    const utm = latLonToUtm(lat, lon, sourceDatum === 'WGS84' ? 'WGS84' : 'SIRGAS2000');
    return { e: utm.eastingM, n: utm.northingM, z, epsg: utm.epsgCode };
  };

  for (const pos of positions) {
    const p = toUtm(pos);
    sumE += p.e;
    sumN += p.n;
    count += 1;
    detectedEpsg = p.epsg;
  }

  const originE = originOverride?.eastingM ?? (count > 0 ? sumE / count : 0);
  const originN = originOverride?.northingM ?? (count > 0 ? sumN / count : 0);
  const originZ = originOverride?.elevationM ?? 0;

  return {
    utmOrigin: {
      eastingM: Number(originE.toFixed(3)),
      northingM: Number(originN.toFixed(3)),
      elevationM: Number(originZ.toFixed(3)),
      epsgCode: detectedEpsg,
    },
    projectPoint: (pos: GeoJsonPosition): Vec3Tuple => {
      const p = toUtm(pos);
      return [
        normalizeZero(Number((p.e - originE).toFixed(4))),
        normalizeZero(Number((p.n - originN).toFixed(4))),
        normalizeZero(Number((p.z - originZ).toFixed(4))),
      ];
    },
    transformedFromSad69,
  };
}

function sanitizeAttributesForTwin(
  raw: Readonly<Record<string, string | number | boolean | null>>,
): Readonly<Record<string, string | number | boolean>> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (FORBIDDEN_KEYS.has(k) || v === null) continue;
    out[k] = v;
  }
  return out;
}

function inferTwinFamilyFromLabel(label: string, fallback: TwinElementFamily): TwinElementFamily {
  const lower = label.toLowerCase();
  if (lower.includes('pm-') || lower.includes('poco') || lower.includes('poço') || lower.includes('well')) {
    return 'monitoring_well';
  }
  if (lower.includes('pluma') || lower.includes('plume')) return 'contaminant_plume';
  if (lower.includes('rio') || lower.includes('lago') || lower.includes('water') || lower.includes('córrego')) {
    return 'water_body';
  }
  if (lower.includes('sensor') || lower.includes('estação')) return 'iot_sensor';
  if (lower.includes('chaminé') || lower.includes('stack') || lower.includes('emiss')) return 'emission_source';
  if (lower.includes('solo') || lower.includes('camada') || lower.includes('stratum')) return 'soil_stratum';
  return fallback;
}

export function assemblyToTwinElements(
  assembly: Pick<
    Imported3dSceneAssembly,
    'boxes' | 'polygons' | 'meshes' | 'wellBoreholes' | 'markers' | 'polylines' | 'format'
  >,
  partitionId = 'part-imported-3d',
): readonly TwinElement[] {
  const elements: TwinElement[] = [];

  for (const box of assembly.boxes) {
    elements.push({
      id: box.id,
      partitionId,
      family: inferTwinFamilyFromLabel(box.label, 'engineered_structure'),
      label: box.label,
      position: { x: box.center[0], y: box.center[1], z: box.center[2] },
      dimensions: {
        width: Math.max(0.2, box.dimensions.width),
        depth: Math.max(0.2, box.dimensions.depth),
        height: Math.max(0.2, box.dimensions.height),
      },
      attributes: {
        ...sanitizeAttributesForTwin(box.attributes),
        importedFormat: assembly.format,
        layer: box.layer,
      },
    });
  }

  for (const mesh of assembly.meshes) {
    const cx = (mesh.bounds.min[0] + mesh.bounds.max[0]) / 2;
    const cy = (mesh.bounds.min[1] + mesh.bounds.max[1]) / 2;
    const cz = mesh.bounds.min[2];
    const w = Math.max(0.5, mesh.bounds.max[0] - mesh.bounds.min[0]);
    const d = Math.max(0.5, mesh.bounds.max[1] - mesh.bounds.min[1]);
    const h = Math.max(0.5, mesh.bounds.max[2] - mesh.bounds.min[2]);
    elements.push({
      id: mesh.id,
      partitionId,
      family: inferTwinFamilyFromLabel(mesh.label, 'engineered_structure'),
      label: mesh.label,
      position: { x: normalizeZero(cx), y: normalizeZero(cy), z: normalizeZero(cz) },
      dimensions: { width: w, depth: d, height: h },
      attributes: {
        ...sanitizeAttributesForTwin(mesh.attributes),
        importedFormat: assembly.format,
        layer: mesh.layer,
        vertexCount: mesh.vertices.length,
        triangleCount: mesh.triangles.length,
      },
    });
  }

  for (const poly of assembly.polygons) {
    const bounds = computeBoundsFromVertices(poly.outerRing);
    const cx = (bounds.min[0] + bounds.max[0]) / 2;
    const cy = (bounds.min[1] + bounds.max[1]) / 2;
    const cz = bounds.min[2];
    elements.push({
      id: poly.id,
      partitionId,
      family: inferTwinFamilyFromLabel(poly.label, 'soil_stratum'),
      label: poly.label,
      position: { x: normalizeZero(cx), y: normalizeZero(cy), z: normalizeZero(cz) },
      dimensions: {
        width: Math.max(1, bounds.max[0] - bounds.min[0]),
        depth: Math.max(1, bounds.max[1] - bounds.min[1]),
        height: Math.max(0.5, poly.extrusionHeightM),
      },
      attributes: {
        ...sanitizeAttributesForTwin(poly.attributes),
        importedFormat: assembly.format,
        layer: poly.layer,
        vertexCount: poly.outerRing.length,
      },
    });
  }

  for (const well of assembly.wellBoreholes) {
    elements.push({
      id: well.id,
      partitionId,
      family: 'monitoring_well',
      label: well.wellName,
      position: {
        x: well.collarPosition[0],
        y: well.collarPosition[1],
        z: well.collarPosition[2] - well.totalDepthM,
      },
      dimensions: {
        width: Math.max(0.6, well.radiusM * 2),
        depth: Math.max(0.6, well.radiusM * 2),
        height: Math.max(1, well.totalDepthM),
      },
      attributes: {
        importedFormat: assembly.format,
        layer: well.layer,
        totalDepthM: well.totalDepthM,
        intervalCount: well.intervals.length,
      },
    });
  }

  for (const marker of assembly.markers) {
    const pos: SpatialPoint3D = {
      x: marker.position[0],
      y: marker.position[1],
      z: marker.position[2],
    };
    elements.push({
      id: marker.id,
      partitionId,
      family: inferTwinFamilyFromLabel(marker.label, 'iot_sensor'),
      label: marker.label,
      position: pos,
      dimensions: { width: 1.4, depth: 1.4, height: 2.5 },
      attributes: {
        ...sanitizeAttributesForTwin(marker.attributes),
        importedFormat: assembly.format,
        layer: marker.layer,
      },
    });
  }

  return elements;
}

function summarizeAssemblyLayers(
  boxes: readonly Scene3dBoxPrimitive[],
  polylines: readonly Scene3dPolylinePrimitive[],
  polygons: readonly Scene3dPolygonPrimitive[],
  meshes: readonly Scene3dMeshPrimitive[],
  wellBoreholes: readonly Scene3dWellBoreholePrimitive[],
  markers: readonly Scene3dMarkerPrimitive[],
  explicitLayers?: readonly Scene3dLayerNode[],
): readonly Scene3dLayerNode[] {
  if (explicitLayers !== undefined && explicitLayers.length > 0) {
    return explicitLayers;
  }
  interface Acc {
    count: number;
    colorHex: string;
    points: Vec3Tuple[];
  }
  const map = new Map<string, Acc>();
  const add = (layer: string, colorHex: string, pts: readonly Vec3Tuple[]): void => {
    const acc = map.get(layer) ?? { count: 0, colorHex, points: [] };
    acc.count += 1;
    for (const p of pts) acc.points.push(p);
    map.set(layer, acc);
  };

  for (const b of boxes) add(b.layer, b.colorHex, [b.center]);
  for (const l of polylines) add(l.layer, l.colorHex, l.points);
  for (const p of polygons) add(p.layer, p.colorHex, p.outerRing);
  for (const m of meshes) add(m.layer, m.colorHex, [m.bounds.min, m.bounds.max]);
  for (const w of wellBoreholes) {
    add(w.layer, '#f59e0b', [
      w.collarPosition,
      [w.collarPosition[0], w.collarPosition[1], w.collarPosition[2] - w.totalDepthM],
    ]);
  }
  for (const mk of markers) add(mk.layer, mk.colorHex, [mk.position]);

  const layers: Scene3dLayerNode[] = [];
  for (const [layerName, acc] of map.entries()) {
    layers.push({
      layerName,
      entityCount: acc.count,
      colorHex: acc.colorHex,
      visible: true,
      bounds: computeBoundsFromVertices(acc.points),
    });
  }
  return layers.sort((a, b) => a.layerName.localeCompare(b.layerName));
}

function computeAssemblyBounds(
  boxes: readonly Scene3dBoxPrimitive[],
  polylines: readonly Scene3dPolylinePrimitive[],
  polygons: readonly Scene3dPolygonPrimitive[],
  meshes: readonly Scene3dMeshPrimitive[],
  wellBoreholes: readonly Scene3dWellBoreholePrimitive[],
  markers: readonly Scene3dMarkerPrimitive[],
): AxisAlignedBounds3D {
  const boundsList: AxisAlignedBounds3D[] = [];
  for (const b of boxes) {
    const hw = b.dimensions.width / 2;
    const hd = b.dimensions.depth / 2;
    boundsList.push({
      min: [b.center[0] - hw, b.center[1] - hd, b.center[2]],
      max: [b.center[0] + hw, b.center[1] + hd, b.center[2] + b.dimensions.height],
    });
  }
  for (const l of polylines) {
    if (l.points.length > 0) boundsList.push(computeBoundsFromVertices(l.points));
  }
  for (const p of polygons) {
    if (p.outerRing.length > 0) {
      const base = computeBoundsFromVertices(p.outerRing);
      boundsList.push({
        min: base.min,
        max: [base.max[0], base.max[1], base.max[2] + p.extrusionHeightM],
      });
    }
  }
  for (const m of meshes) {
    boundsList.push(m.bounds);
  }
  for (const w of wellBoreholes) {
    boundsList.push({
      min: [w.collarPosition[0] - w.radiusM, w.collarPosition[1] - w.radiusM, w.collarPosition[2] - w.totalDepthM],
      max: [w.collarPosition[0] + w.radiusM, w.collarPosition[1] + w.radiusM, w.collarPosition[2]],
    });
  }
  for (const mk of markers) {
    boundsList.push({ min: mk.position, max: mk.position });
  }
  return mergeBounds3D(boundsList);
}

export function filterAssemblyByVisibleLayers(
  assembly: Imported3dSceneAssembly,
  visibleLayerNames: ReadonlySet<string>,
): Imported3dSceneAssembly {
  const boxes = assembly.boxes.filter((b) => visibleLayerNames.has(b.layer));
  const polylines = assembly.polylines.filter((l) => visibleLayerNames.has(l.layer));
  const polygons = assembly.polygons.filter((p) => visibleLayerNames.has(p.layer));
  const meshes = assembly.meshes.filter((m) => visibleLayerNames.has(m.layer));
  const wellBoreholes = assembly.wellBoreholes.filter((w) => visibleLayerNames.has(w.layer));
  const markers = assembly.markers.filter((m) => visibleLayerNames.has(m.layer));
  const layers = assembly.layers.map((layer) => ({
    ...layer,
    visible: visibleLayerNames.has(layer.layerName),
  }));

  const partial = { boxes, polylines, polygons, meshes, wellBoreholes, markers, format: assembly.format };
  return {
    ...assembly,
    boxes,
    polylines,
    polygons,
    meshes,
    wellBoreholes,
    markers,
    layers,
    bounds: computeAssemblyBounds(boxes, polylines, polygons, meshes, wellBoreholes, markers),
    twinElements: assemblyToTwinElements(partial),
  };
}

function buildBoxForIfcElement(
  el: IfcPhysicalElementSummary,
  index: number,
  storeyElevationByName: ReadonlyMap<string, number>,
): Scene3dBoxPrimitive {
  const elev = el.storeyName !== null ? (storeyElevationByName.get(el.storeyName) ?? 0) : 0;
  const fallbackX = ((index % 5) - 2) * 8;
  const fallbackY = (Math.floor(index / 5) - 1) * 8;
  const center: Vec3Tuple = el.positionLocalM ?? [fallbackX, fallbackY, elev];

  let dims = { width: 4, depth: 4, height: 3 };
  let colorHex = '#64748b';
  if (el.ifcType.startsWith('IFCWALL')) {
    dims = { width: 6, depth: 0.35, height: 3.2 };
    colorHex = '#94a3b8';
  } else if (el.ifcType.startsWith('IFCSLAB')) {
    dims = { width: 10, depth: 10, height: 0.3 };
    colorHex = '#475569';
  } else if (el.ifcType.startsWith('IFCPIPE')) {
    dims = { width: 0.5, depth: 8, height: 0.5 };
    colorHex = '#0ea5e9';
  } else if (el.ifcType.startsWith('IFCFACILITY')) {
    dims = { width: 16, depth: 12, height: 6 };
    colorHex = '#10b981';
  } else if (el.ifcType === 'IFCTANK') {
    dims = { width: 4.5, depth: 4.5, height: 5.5 };
    colorHex = '#f59e0b';
  }

  return {
    id: el.globalId || `ifc-${String(el.stepId)}`,
    label: el.name,
    layer: el.storeyName ?? el.ifcType,
    colorHex,
    center,
    dimensions: dims,
    attributes: {
      ifcType: el.ifcType,
      stepId: el.stepId,
      tag: el.tag,
      storey: el.storeyName,
      ...el.flatProperties,
    },
  };
}

function meshEntitiesToScenePrimitives(
  entities: readonly InterchangeMeshEntity[],
  defaultColorHex: string,
): {
  readonly meshes: Scene3dMeshPrimitive[];
  readonly polylines: Scene3dPolylinePrimitive[];
  readonly markers: Scene3dMarkerPrimitive[];
} {
  const meshes: Scene3dMeshPrimitive[] = [];
  const polylines: Scene3dPolylinePrimitive[] = [];
  const markers: Scene3dMarkerPrimitive[] = [];

  for (let i = 0; i < entities.length; i += 1) {
    const entity = entities[i];
    if (!entity) continue;
    if (entity.triangles.length > 0 && entity.vertices.length > 0) {
      meshes.push({
        id: entity.elementId,
        label: entity.name,
        layer: entity.layer,
        colorHex: defaultColorHex,
        vertices: entity.vertices,
        triangles: entity.triangles,
        bounds: entity.bounds,
        attributes: { family: entity.family },
      });
    }
    if (entity.lines !== undefined) {
      for (let l = 0; l < entity.lines.length; l += 1) {
        const seg = entity.lines[l];
        if (!seg) continue;
        polylines.push({
          id: `${entity.elementId}-line-${String(l + 1)}`,
          label: `${entity.name} linha ${String(l + 1)}`,
          layer: entity.layer,
          colorHex: defaultColorHex,
          points: [seg[0], seg[1]],
          closed: false,
          attributes: { family: entity.family },
        });
      }
    }
    if (entity.points !== undefined) {
      for (let p = 0; p < entity.points.length; p += 1) {
        const pt = entity.points[p];
        if (!pt) continue;
        markers.push({
          id: `${entity.elementId}-pt-${String(p + 1)}`,
          label: `${entity.name} ponto ${String(p + 1)}`,
          layer: entity.layer,
          colorHex: defaultColorHex,
          position: pt,
          attributes: { family: entity.family },
        });
      }
    }
  }

  return { meshes, polylines, markers };
}

export function buildImported3dSceneAssembly(
  input: BuildImported3dSceneInput,
): Imported3dSceneAssembly {
  const format = detectCadBimGisFormat(input.fileName, input.content);
  const warnings: string[] = [];
  const boxes: Scene3dBoxPrimitive[] = [];
  const polylines: Scene3dPolylinePrimitive[] = [];
  const polygons: Scene3dPolygonPrimitive[] = [];
  const meshes: Scene3dMeshPrimitive[] = [];
  const wellBoreholes: Scene3dWellBoreholePrimitive[] = [];
  const markers: Scene3dMarkerPrimitive[] = [];
  let explicitLayers: readonly Scene3dLayerNode[] | undefined;
  let ifcStoreys: readonly IfcBuildingStoreyInfo[] = [];
  let ifcPropertySets: readonly IfcPropertySetRecord[] = [];

  const defaultEpsgNum = input.defaultEpsg ?? 31983;
  let crsInfo: SceneCrsMetadata = {
    epsgCode: `EPSG:${String(defaultEpsgNum)}`,
    epsgNumber: defaultEpsgNum,
    datumName: defaultEpsgNum >= 31965 && defaultEpsgNum <= 31985 ? 'SIRGAS 2000' : 'Local Metric',
    isSirgas2000: defaultEpsgNum >= 31965 && defaultEpsgNum <= 31985 || defaultEpsgNum === 4674,
    transformedFromSad69: false,
    mapConversion: null,
  };
  let localOriginUtm = {
    eastingM: input.originOverride?.eastingM ?? 0,
    northingM: input.originOverride?.northingM ?? 0,
    elevationM: input.originOverride?.elevationM ?? 0,
    epsgCode: crsInfo.epsgCode,
  };

  if (format === 'ifc') {
    const stepText = contentToText(input.content);
    const meta = parseIfcExtendedMetadata(stepText);
    for (const w of meta.warnings) warnings.push(w);
    ifcStoreys = meta.storeys;
    ifcPropertySets = meta.propertySets;

    if (meta.projectedCrs !== null || meta.mapConversion !== null) {
      const epsgCode = meta.projectedCrs?.epsgCode ?? `EPSG:${String(defaultEpsgNum)}`;
      crsInfo = {
        epsgCode,
        epsgNumber: meta.projectedCrs?.epsgNumber ?? defaultEpsgNum,
        datumName: meta.projectedCrs?.geodeticDatum ?? meta.projectedCrs?.name ?? 'SIRGAS 2000',
        isSirgas2000: meta.projectedCrs?.isSirgas2000 ?? false,
        transformedFromSad69: false,
        mapConversion: meta.mapConversion,
      };
      if (meta.mapConversion !== null) {
        localOriginUtm = {
          eastingM: meta.mapConversion.eastingsM,
          northingM: meta.mapConversion.northingsM,
          elevationM: meta.mapConversion.orthogonalHeightM,
          epsgCode,
        };
      }
    }

    const storeyElevMap = new Map<string, number>();
    for (const s of meta.storeys) {
      storeyElevMap.set(s.name, s.elevationM);
    }

    for (let i = 0; i < meta.physicalElements.length; i += 1) {
      const el = meta.physicalElements[i];
      if (!el) continue;
      boxes.push(buildBoxForIfcElement(el, i, storeyElevMap));
    }
  } else if (format === 'dxf') {
    const dxfText = contentToText(input.content);
    const parsedDxf = parseDxf3DEntities(dxfText);
    const dxfLayers = extractDxfLayerTree(dxfText);
    const extra = scanDxfTablesAndPolylines(dxfText);
    const colorByLayer = new Map(dxfLayers.map((l) => [l.layerName, l.colorHex]));

    for (const diag of parsedDxf.diagnostics) {
      if (diag.severity === 'warning' || diag.severity === 'error') {
        warnings.push(`${diag.code}: ${diag.message}`);
      }
    }

    const converted = meshEntitiesToScenePrimitives(parsedDxf.entities, '#38bdf8');
    for (const m of converted.meshes) {
      meshes.push({ ...m, colorHex: colorByLayer.get(m.layer) ?? m.colorHex });
    }
    for (const l of converted.polylines) {
      polylines.push({ ...l, colorHex: colorByLayer.get(l.layer) ?? l.colorHex });
    }
    for (const mk of converted.markers) {
      markers.push({ ...mk, colorHex: colorByLayer.get(mk.layer) ?? mk.colorHex });
    }
    for (let i = 0; i < extra.lwPolylines.length; i += 1) {
      const lw = extra.lwPolylines[i];
      if (!lw) continue;
      polylines.push({
        id: `dxf-lwpoly-${String(i + 1)}`,
        label: `${lw.layer} polilinha ${String(i + 1)}`,
        layer: lw.layer,
        colorHex: colorByLayer.get(lw.layer) ?? '#38bdf8',
        points: lw.points,
        closed: lw.closed,
        attributes: { entityType: 'LWPOLYLINE' },
      });
    }

    explicitLayers = dxfLayers.map((l) => ({
      layerName: l.layerName,
      entityCount: l.entityCount,
      colorHex: l.colorHex,
      visible: l.visible,
      bounds: l.bounds,
    }));
  } else if (format === 'obj') {
    const objText = contentToText(input.content);
    const parsedObj = parseObjToEntities(objText);
    for (const diag of parsedObj.diagnostics) {
      if (diag.severity === 'warning' || diag.severity === 'error') {
        warnings.push(`${diag.code}: ${diag.message}`);
      }
    }
    const converted = meshEntitiesToScenePrimitives(parsedObj.entities, '#60a5fa');
    meshes.push(...converted.meshes);
    polylines.push(...converted.polylines);
    markers.push(...converted.markers);
  } else if (format === 'gltf' || format === 'glb') {
    let parsedMeshes: readonly ParsedGltfMeshPrimitive[] = [];
    if (format === 'glb') {
      parsedMeshes = parseGlbBinary(contentToBytes(input.content), warnings);
    } else {
      try {
        const doc = JSON.parse(contentToText(input.content)) as unknown;
        if (typeof doc === 'object' && doc !== null) {
          parsedMeshes = extractGltfMeshesFromDocument(doc as Record<string, unknown>, null, warnings);
        }
      } catch {
        warnings.push('GLTF_INVALID_JSON: Falha ao interpretar arquivo .gltf JSON.');
      }
    }
    for (const pm of parsedMeshes) {
      meshes.push({
        id: pm.id,
        label: pm.name,
        layer: pm.layer,
        colorHex: '#34d399',
        vertices: pm.vertices,
        triangles: pm.triangles,
        bounds: computeBoundsFromVertices(pm.vertices),
        attributes: { sourceFormat: format },
      });
    }
  } else if (format === 'geojson') {
    const fc = parseGeoJsonFeatureCollection(contentToText(input.content));
    const allPositions: GeoJsonPosition[] = [];
    for (const feat of fc.features) {
      if (feat.geometry.type === 'Point') allPositions.push(feat.geometry.coordinates);
      else if (feat.geometry.type === 'LineString') allPositions.push(...feat.geometry.coordinates);
      else {
        for (const ring of feat.geometry.coordinates) allPositions.push(...ring);
      }
    }
    const proj = projectGeographicToLocal(allPositions, 'SIRGAS2000', input.originOverride);
    localOriginUtm = proj.utmOrigin;
    crsInfo = {
      epsgCode: proj.utmOrigin.epsgCode,
      epsgNumber: Number.parseInt(proj.utmOrigin.epsgCode.replace('EPSG:', ''), 10) || null,
      datumName: 'SIRGAS 2000 (projetado de WGS84/RFC 7946)',
      isSirgas2000: proj.utmOrigin.epsgCode.startsWith('EPSG:319'),
      transformedFromSad69: false,
      mapConversion: null,
    };

    for (let i = 0; i < fc.features.length; i += 1) {
      const feat = fc.features[i];
      if (!feat) continue;
      const flatAttrs: Record<string, string | number | boolean | null> = {};
      for (const [k, v] of Object.entries(feat.properties)) {
        if (FORBIDDEN_KEYS.has(k)) continue;
        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v === null) {
          flatAttrs[k] = v;
        }
      }
      const label =
        typeof flatAttrs['name'] === 'string'
          ? flatAttrs['name']
          : typeof flatAttrs['nome'] === 'string'
            ? flatAttrs['nome']
            : `Feature ${String(feat.id ?? i + 1)}`;
      const layer = typeof flatAttrs['layer'] === 'string' ? flatAttrs['layer'] : `geojson_${feat.geometry.type.toLowerCase()}`;

      if (feat.geometry.type === 'Point') {
        markers.push({
          id: `geojson-pt-${String(feat.id ?? i + 1)}`,
          label,
          layer,
          colorHex: '#10b981',
          position: proj.projectPoint(feat.geometry.coordinates),
          attributes: flatAttrs,
        });
      } else if (feat.geometry.type === 'LineString') {
        polylines.push({
          id: `geojson-ln-${String(feat.id ?? i + 1)}`,
          label,
          layer,
          colorHex: '#38bdf8',
          points: feat.geometry.coordinates.map((c) => proj.projectPoint(c)),
          closed: false,
          attributes: flatAttrs,
        });
      } else {
        const outer = feat.geometry.coordinates[0];
        if (outer) {
          const rawHeight = typeof flatAttrs['height'] === 'number' ? flatAttrs['height'] : 2.5;
          polygons.push({
            id: `geojson-pg-${String(feat.id ?? i + 1)}`,
            label,
            layer,
            colorHex: '#f59e0b',
            outerRing: outer.map((c) => proj.projectPoint(c)),
            extrusionHeightM: Math.max(0.2, rawHeight),
            attributes: flatAttrs,
          });
        }
      }
    }
  } else if (format === 'kml') {
    const placemarks = parseKmlPlacemarks(contentToText(input.content));
    const allPositions: GeoJsonPosition[] = [];
    for (const pm of placemarks) {
      if (pm.geometry.type === 'Point') allPositions.push(pm.geometry.coordinates);
      else allPositions.push(...pm.geometry.outerRing);
    }
    const proj = projectGeographicToLocal(allPositions, 'SIRGAS2000', input.originOverride);
    localOriginUtm = proj.utmOrigin;
    crsInfo = {
      epsgCode: proj.utmOrigin.epsgCode,
      epsgNumber: Number.parseInt(proj.utmOrigin.epsgCode.replace('EPSG:', ''), 10) || null,
      datumName: 'SIRGAS 2000 (projetado de KML WGS84)',
      isSirgas2000: proj.utmOrigin.epsgCode.startsWith('EPSG:319'),
      transformedFromSad69: false,
      mapConversion: null,
    };

    for (let i = 0; i < placemarks.length; i += 1) {
      const pm = placemarks[i];
      if (!pm) continue;
      const attrs: Record<string, string | number | boolean | null> = {
        description: pm.description ?? null,
      };
      if (pm.geometry.type === 'Point') {
        markers.push({
          id: pm.id ?? `kml-pt-${String(i + 1)}`,
          label: pm.name || `Marcador KML ${String(i + 1)}`,
          layer: 'kml_points',
          colorHex: '#22c55e',
          position: proj.projectPoint(pm.geometry.coordinates),
          attributes: attrs,
        });
      } else {
        polygons.push({
          id: pm.id ?? `kml-pg-${String(i + 1)}`,
          label: pm.name || `Polígono KML ${String(i + 1)}`,
          layer: 'kml_polygons',
          colorHex: '#fb923c',
          outerRing: pm.geometry.outerRing.map((c) => proj.projectPoint(c)),
          extrusionHeightM: 2.0,
          attributes: attrs,
        });
      }
    }
  } else if (format === 'las') {
    const las = parseLas20WellLog(contentToText(input.content));
    wellBoreholes.push(buildLasWellBorehole3D(las, [0, 0, 0]));
  } else if (format === 'shp') {
    const parseOpts: { prjWkt?: string; dbfBytes?: Uint8Array } = {};
    if (input.sidecarPrjText !== undefined) parseOpts.prjWkt = input.sidecarPrjText;
    if (input.sidecarDbfBytes !== undefined) parseOpts.dbfBytes = input.sidecarDbfBytes;
    const shp = parseBinaryShapefile(contentToBytes(input.content), parseOpts);
    for (const w of shp.warnings) warnings.push(w);

    const isGeographic =
      shp.crs !== null
        ? !shp.crs.projected
        : Math.abs(shp.header.bbox.xMax) <= 180 &&
          Math.abs(shp.header.bbox.xMin) <= 180 &&
          Math.abs(shp.header.bbox.yMax) <= 90 &&
          Math.abs(shp.header.bbox.yMin) <= 90;

    let toLocal: (pt: Vec3Tuple) => Vec3Tuple;
    if (isGeographic) {
      const geoPositions: GeoJsonPosition[] = [];
      for (const rec of shp.records) {
        for (const part of rec.parts) {
          for (const pt of part) {
            geoPositions.push([pt[0], pt[1], pt[2]]);
          }
        }
      }
      const srcDatum =
        shp.crs?.datum === 'SAD69' ? 'SAD69' : shp.crs?.datum === 'WGS84' ? 'WGS84' : 'SIRGAS2000';
      const proj = projectGeographicToLocal(geoPositions, srcDatum, input.originOverride);
      localOriginUtm = proj.utmOrigin;
      crsInfo = {
        epsgCode: proj.utmOrigin.epsgCode,
        epsgNumber: Number.parseInt(proj.utmOrigin.epsgCode.replace('EPSG:', ''), 10) || null,
        datumName: srcDatum === 'SAD69' ? 'SIRGAS 2000 (convertido de SAD69 via Helmert IBGE)' : 'SIRGAS 2000',
        isSirgas2000: true,
        transformedFromSad69: proj.transformedFromSad69,
        mapConversion: null,
      };
      toLocal = (pt) => proj.projectPoint([pt[0], pt[1], pt[2]]);
    } else {
      const originE = input.originOverride?.eastingM ?? (shp.header.bbox.xMin + shp.header.bbox.xMax) / 2;
      const originN = input.originOverride?.northingM ?? (shp.header.bbox.yMin + shp.header.bbox.yMax) / 2;
      const originZ = input.originOverride?.elevationM ?? 0;
      const epsgCode = shp.crs?.epsgCode ?? `EPSG:${String(defaultEpsgNum)}`;
      localOriginUtm = {
        eastingM: Number(originE.toFixed(3)),
        northingM: Number(originN.toFixed(3)),
        elevationM: Number(originZ.toFixed(3)),
        epsgCode,
      };
      crsInfo = {
        epsgCode,
        epsgNumber: shp.crs?.epsgNumber ?? defaultEpsgNum,
        datumName: shp.crs?.name ?? 'SIRGAS 2000 / UTM',
        isSirgas2000: shp.crs?.datum === 'SIRGAS2000' || epsgCode.startsWith('EPSG:319'),
        transformedFromSad69: false,
        mapConversion: null,
      };
      toLocal = (pt) => [
        normalizeZero(Number((pt[0] - originE).toFixed(4))),
        normalizeZero(Number((pt[1] - originN).toFixed(4))),
        normalizeZero(Number((pt[2] - originZ).toFixed(4))),
      ];
    }

    for (const rec of shp.records) {
      const labelCandidate =
        rec.attributes['NAME'] ??
        rec.attributes['NOME'] ??
        rec.attributes['ID'] ??
        `SHP #${String(rec.recordNumber)}`;
      const label = String(labelCandidate);

      if (rec.shapeTypeCode === 1 || rec.shapeTypeCode === 11 || rec.shapeTypeCode === 8) {
        for (let p = 0; p < rec.parts.length; p += 1) {
          const part = rec.parts[p];
          if (!part) continue;
          for (let k = 0; k < part.length; k += 1) {
            const pt = part[k];
            if (!pt) continue;
            markers.push({
              id: `shp-pt-${String(rec.recordNumber)}-${String(k + 1)}`,
              label,
              layer: 'shp_points',
              colorHex: '#10b981',
              position: toLocal(pt),
              attributes: rec.attributes,
            });
          }
        }
      } else if (rec.shapeTypeCode === 3 || rec.shapeTypeCode === 13) {
        for (let p = 0; p < rec.parts.length; p += 1) {
          const part = rec.parts[p];
          if (!part || part.length < 2) continue;
          polylines.push({
            id: `shp-ln-${String(rec.recordNumber)}-${String(p + 1)}`,
            label,
            layer: 'shp_polylines',
            colorHex: '#38bdf8',
            points: part.map(toLocal),
            closed: false,
            attributes: rec.attributes,
          });
        }
      } else if (rec.shapeTypeCode === 5 || rec.shapeTypeCode === 15) {
        for (let p = 0; p < rec.parts.length; p += 1) {
          const part = rec.parts[p];
          if (!part || part.length < 3) continue;
          polygons.push({
            id: `shp-pg-${String(rec.recordNumber)}-${String(p + 1)}`,
            label,
            layer: 'shp_polygons',
            colorHex: '#f59e0b',
            outerRing: part.map(toLocal),
            extrusionHeightM: 2.0,
            attributes: rec.attributes,
          });
        }
      }
    }
  } else {
    warnings.push(`FORMAT_UNSUPPORTED: Formato de arquivo não reconhecido para "${input.fileName}".`);
  }

  const layers = summarizeAssemblyLayers(
    boxes,
    polylines,
    polygons,
    meshes,
    wellBoreholes,
    markers,
    explicitLayers,
  );
  const bounds = computeAssemblyBounds(boxes, polylines, polygons, meshes, wellBoreholes, markers);
  const twinElements = assemblyToTwinElements(
    { boxes, polygons, meshes, wellBoreholes, markers, polylines, format },
    input.partitionId ?? 'part-imported-3d',
  );

  return {
    schemaVersion: 'ecbt.scene3d/1.0.0',
    sourceFileName: input.fileName,
    format,
    localOriginUtm,
    bounds,
    boxes,
    polylines,
    polygons,
    meshes,
    wellBoreholes,
    markers,
    layers,
    crsInfo,
    ifcStoreys,
    ifcPropertySets,
    twinElements,
    warnings,
  };
}
