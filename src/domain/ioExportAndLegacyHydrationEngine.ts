// AGPL-3.0-only - Clean-room P0 real import/export, GeoTIFF binary summary, browser-safe legacy key hydration and upload Merkle custody engine.

import type {
  AnalyticalObservation,
  EntityDataOrigin,
  GhgActivityInput,
  LcaStageInput,
  LicenseConditionItem,
  LicensePhase,
  RegulatoryMatrix,
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
  VerticalDomainId,
} from '../contracts/types.ts';
import {
  buildGltf20Document,
  buildTileset3dJson,
  exportEntitiesToDxf3D,
  exportEntitiesToObj,
  exportEntitiesToUsda,
  twinElementToInterchangeEntity,
} from './cadBim3dInterchange.ts';
import {
  exportFeaturesToGeoJson,
  exportPlacemarksToKml,
  latLonToUtm,
  utmToLatLon,
  type GeoJsonFeature,
  type KmlPlacemark,
  type UtmHemisphere,
} from './gisGeodesyLasCodec.ts';
import {
  buildEtlLineageAndCriticalityRatio,
  parseGeotiffBinaryHeader,
  sha256HexSync,
  type BoundingBox2D,
  type EtlLineageAndCriticalityResult,
  type Q2qConfidenceLevel,
} from './enterpriseProSuiteEngines.ts';
import {
  buildCartographicFigurePlate,
  type CartographicPaperSize,
} from './figureFactoryAndCsmPdcaEngine.ts';
import {
  inspectPortableKey,
  type LegacyTrustTier,
} from './legacyKeyCodec.ts';
import {
  buildTripleIngestionCustodyLink,
  computeRawArtifactDigest,
  type IngestionSourceKind,
  type RawArtifactInput,
  type TripleIngestionCustodyLink,
} from './ingestionMerkleChain.ts';

// ============================================================================
// 1. Canonical Export Format Catalog (Honest Fidelity Transparency)
// ============================================================================

export type IoExportFormatId =
  | 'dxf_3d'
  | 'obj_mesh'
  | 'gltf_2'
  | 'ifc_step'
  | 'openusd_usda'
  | 'ogc_3dtiles'
  | 'geojson'
  | 'kml'
  | 'las_2'
  | 'w3c_provo_jsonld'
  | 'svg_plate_a4'
  | 'svg_plate_a3';

export type IoExportFidelityLevel = 'full' | 'geometric' | 'metadata_only';

export type IoExportPlateSize = 'A4' | 'A3';

export interface IoExportFormatDescriptor {
  readonly id: IoExportFormatId;
  readonly labelPtBr: string;
  readonly extension: string;
  readonly mimeType: string;
  readonly fidelity: IoExportFidelityLevel;
  readonly fidelityLabelPtBr: string;
  readonly normativeReference: string;
  readonly limitationsPtBr: string;
}

export const IO_EXPORT_FORMAT_CATALOG: readonly IoExportFormatDescriptor[] = Object.freeze([
  Object.freeze({
    id: 'dxf_3d',
    labelPtBr: 'AutoCAD DXF 3D',
    extension: '.dxf',
    mimeType: 'application/dxf;charset=utf-8',
    fidelity: 'geometric',
    fidelityLabelPtBr: 'Geometrica 3D (malha)',
    normativeReference: 'AutoCAD DXF ASCII (ENTITIES 3DFACE/LINE/POINT)',
    limitationsPtBr:
      'Exporta faces 3D trianguladas por camada de elemento sem atributos analiticos, materiais PBR ou series temporais.',
  }),
  Object.freeze({
    id: 'obj_mesh',
    labelPtBr: 'Wavefront OBJ',
    extension: '.obj',
    mimeType: 'model/obj;charset=utf-8',
    fidelity: 'geometric',
    fidelityLabelPtBr: 'Geometrica 3D (malha)',
    normativeReference: 'Wavefront OBJ ASCII v1',
    limitationsPtBr:
      'Exporta vertices, faces triangulares e metadados em comentarios; nao inclui arquivo de materiais MTL nem laudos.',
  }),
  Object.freeze({
    id: 'gltf_2',
    labelPtBr: 'glTF 2.0',
    extension: '.gltf',
    mimeType: 'model/gltf+json;charset=utf-8',
    fidelity: 'geometric',
    fidelityLabelPtBr: 'Geometrica 3D (malha + buffer)',
    normativeReference: 'Khronos glTF 2.0 (JSON + data URI base64)',
    limitationsPtBr:
      'Exporta malhas triangulares e extras basicos com buffer binario embutido; sem texturas PBR ou animacao 4D.',
  }),
  Object.freeze({
    id: 'ifc_step',
    labelPtBr: 'IFC 4 STEP',
    extension: '.ifc',
    mimeType: 'application/x-step;charset=utf-8',
    fidelity: 'metadata_only',
    fidelityLabelPtBr: 'Estrutura BIM + Metadados',
    normativeReference: 'ISO 10303-21 / buildingSMART IFC4',
    limitationsPtBr:
      'Exporta arvore espacial IFC4, georreferenciamento EPSG, coordenadas e PropertySets dos elementos; sem geometria solida B-Rep completa.',
  }),
  Object.freeze({
    id: 'openusd_usda',
    labelPtBr: 'OpenUSD (.usda)',
    extension: '.usda',
    mimeType: 'text/plain;charset=utf-8',
    fidelity: 'geometric',
    fidelityLabelPtBr: 'Geometrica 3D (cena ASCII)',
    normativeReference: 'OpenUSD USDA 1.0 (USDZ-ready)',
    limitationsPtBr:
      'Exporta hierarquia Xform e malhas Mesh em ASCII pronto para empacotamento USDZ; sem shaders MaterialX.',
  }),
  Object.freeze({
    id: 'ogc_3dtiles',
    labelPtBr: 'OGC 3D Tiles 1.1',
    extension: '.tileset.json',
    mimeType: 'application/json;charset=utf-8',
    fidelity: 'metadata_only',
    fidelityLabelPtBr: 'Manifesto Espacial (BBox)',
    normativeReference: 'OGC 3D Tiles 1.1 (tileset.json)',
    limitationsPtBr:
      'Exporta o manifesto tileset.json com volumes delimitadores (boundingVolume.box) e metadados; nao embute payloads binarios .glb separados.',
  }),
  Object.freeze({
    id: 'geojson',
    labelPtBr: 'GeoJSON (RFC 7946)',
    extension: '.geojson',
    mimeType: 'application/geo+json;charset=utf-8',
    fidelity: 'full',
    fidelityLabelPtBr: 'Espacial + Atributos (WGS 84)',
    normativeReference: 'IETF RFC 7946 (GeoJSON)',
    limitationsPtBr:
      'Projetos em metros locais sem ancora geodetica explicita sao projetados a partir de referencia SIRGAS 2000 padrao; conferir CRS antes de protocolar.',
  }),
  Object.freeze({
    id: 'kml',
    labelPtBr: 'KML 2.2',
    extension: '.kml',
    mimeType: 'application/vnd.google-earth.kml+xml;charset=utf-8',
    fidelity: 'geometric',
    fidelityLabelPtBr: 'Pontos Geograficos (KML)',
    normativeReference: 'OGC KML 2.2',
    limitationsPtBr:
      'Exporta marcadores pontuais (Placemark/Point) com descricao resumida; sem extrusao 3D completa nem series temporais.',
  }),
  Object.freeze({
    id: 'las_2',
    labelPtBr: 'CWLS LAS 2.0',
    extension: '.las',
    mimeType: 'text/plain;charset=utf-8',
    fidelity: 'metadata_only',
    fidelityLabelPtBr: 'Perfil de Poco Sintetizado',
    normativeReference: 'CWLS Log ASCII Standard 2.0',
    limitationsPtBr:
      'Exporta curva de profundidade derivada das cotas, filtros e leituras do poco selecionado no projeto; nao substitui perfilagem geofisica original.',
  }),
  Object.freeze({
    id: 'w3c_provo_jsonld',
    labelPtBr: 'W3C PROV-O (.jsonld)',
    extension: '.prov.jsonld',
    mimeType: 'application/ld+json;charset=utf-8',
    fidelity: 'full',
    fidelityLabelPtBr: 'Linhagem Completa (JSON-LD)',
    normativeReference: 'W3C PROV-O / JSON-LD 1.1',
    limitationsPtBr:
      'Exporta grafo de linhagem ETL em 5 etapas com digests SHA-256 encadeados e fontes de incerteza; validacao externa de assinatura requer chave publica.',
  }),
  Object.freeze({
    id: 'svg_plate_a4',
    labelPtBr: 'Prancha Cartografica SVG A4',
    extension: '-A4.svg',
    mimeType: 'image/svg+xml;charset=utf-8',
    fidelity: 'full',
    fidelityLabelPtBr: 'Prancha Vetorial A4 (297x210 mm)',
    normativeReference: 'SVG 1.1 / ABNT A4 Paisagem (297x210 mm)',
    limitationsPtBr:
      'Prancha vetorial 2D com grade, norte, escala grafica e carimbo tecnico; sujeita a revisao do Responsavel Tecnico.',
  }),
  Object.freeze({
    id: 'svg_plate_a3',
    labelPtBr: 'Prancha Cartografica SVG A3',
    extension: '-A3.svg',
    mimeType: 'image/svg+xml;charset=utf-8',
    fidelity: 'full',
    fidelityLabelPtBr: 'Prancha Vetorial A3 (420x297 mm)',
    normativeReference: 'SVG 1.1 / ABNT A3 Paisagem (420x297 mm)',
    limitationsPtBr:
      'Prancha vetorial ampliada A3 (420x297 mm) com grade, norte, escala grafica e carimbo tecnico; sujeita a revisao do Responsavel Tecnico.',
  }),
]);

const FORMAT_DESCRIPTOR_MAP = new Map<IoExportFormatId, IoExportFormatDescriptor>(
  IO_EXPORT_FORMAT_CATALOG.map((item) => [item.id, item]),
);

export function getIoExportFormatDescriptor(formatId: IoExportFormatId): IoExportFormatDescriptor {
  const found = FORMAT_DESCRIPTOR_MAP.get(formatId);
  if (found === undefined) {
    throw new Error(`Unsupported export formatId: ${String(formatId)}`);
  }
  return found;
}

// ============================================================================
// 2. Unified Real Export Artifact Builder
// ============================================================================

export interface BuildExportArtifactOptions {
  readonly plateSize?: IoExportPlateSize;
  readonly includeWireframeLines?: boolean;
  readonly etlLineage?: EtlLineageAndCriticalityResult;
  readonly q2qLevel?: Q2qConfidenceLevel;
  readonly referenceLatDeg?: number;
  readonly referenceLonDeg?: number;
  readonly authorLabel?: string;
  readonly technicalCredentialLabel?: string;
}

export interface BuiltExportArtifact {
  readonly formatId: IoExportFormatId;
  readonly filename: string;
  readonly mimeType: string;
  readonly content: string;
  readonly byteLength: number;
  readonly fidelity: IoExportFidelityLevel;
  readonly warnings: readonly string[];
  readonly sha256Hex: string;
  readonly plateSize?: IoExportPlateSize;
  readonly widthMm?: number;
  readonly heightMm?: number;
}

const DEFAULT_REF_LAT_DEG = -23.2237;
const DEFAULT_REF_LON_DEG = -45.9009;
const UTF8_ENCODER = new TextEncoder();

function sanitizeFileSlug(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeDownloadFilename(raw: string): string {
  const base = raw
    .trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/, '')
    .replace(/[. ]+$/g, '');
  return base.length > 0 ? base.slice(0, 128) : 'ecbyts-export.txt';
}

function inferUtmZoneFromEpsg(
  crsEpsg: number,
): { readonly zone: number; readonly hemisphere: UtmHemisphere } | null {
  if (crsEpsg >= 31965 && crsEpsg <= 31976) {
    return { zone: crsEpsg - 31954, hemisphere: 'N' };
  }
  if (crsEpsg >= 31977 && crsEpsg <= 31985) {
    return { zone: crsEpsg - 31960, hemisphere: 'S' };
  }
  if (crsEpsg >= 32601 && crsEpsg <= 32660) {
    return { zone: crsEpsg - 32600, hemisphere: 'N' };
  }
  if (crsEpsg >= 32701 && crsEpsg <= 32760) {
    return { zone: crsEpsg - 32700, hemisphere: 'S' };
  }
  return null;
}

function clampLonLat(lon: number, lat: number): readonly [number, number] {
  const safeLon = Math.max(-180, Math.min(180, Number.isFinite(lon) ? lon : DEFAULT_REF_LON_DEG));
  const safeLat = Math.max(-90, Math.min(90, Number.isFinite(lat) ? lat : DEFAULT_REF_LAT_DEG));
  return [Number(safeLon.toFixed(7)), Number(safeLat.toFixed(7))];
}

function isWithinUtmPlanarBounds(easting: number, northing: number): boolean {
  return (
    Number.isFinite(easting) &&
    Number.isFinite(northing) &&
    easting >= 0 &&
    easting <= 1_000_000 &&
    northing >= -1_000_000 &&
    northing <= 11_000_000
  );
}

function projectElementToWgs84(
  element: TwinElement,
  snapshot: TwinProjectSnapshot,
  options?: BuildExportArtifactOptions,
): {
  readonly lon: number;
  readonly lat: number;
  readonly alt: number;
  readonly usedFallbackOrigin: boolean;
  readonly utmOutOfRange: boolean;
} {
  const alt = Number.isFinite(element.position.z) ? Number(element.position.z.toFixed(3)) : 0;
  const px = Number.isFinite(element.position.x) ? element.position.x : 0;
  const py = Number.isFinite(element.position.y) ? element.position.y : 0;

  if (snapshot.crsEpsg === 4326 && Math.abs(px) <= 180 && Math.abs(py) <= 90) {
    const [lon, lat] = clampLonLat(px, py);
    return { lon, lat, alt, usedFallbackOrigin: false, utmOutOfRange: false };
  }

  const anchor = snapshot.geodeticOrigin;
  let hadOutOfRange = false;

  if (
    anchor !== undefined &&
    anchor.utmZone !== undefined &&
    anchor.hemisphere !== undefined &&
    Number.isFinite(anchor.originEastingM) &&
    Number.isFinite(anchor.originNorthingM)
  ) {
    const easting = anchor.originEastingM + px;
    const northing = anchor.originNorthingM + py;
    if (isWithinUtmPlanarBounds(easting, northing)) {
      const inv = utmToLatLon(easting, northing, anchor.utmZone, anchor.hemisphere, 'SIRGAS2000');
      const [lon, lat] = clampLonLat(inv.lonDeg, inv.latDeg);
      return { lon, lat, alt, usedFallbackOrigin: false, utmOutOfRange: false };
    }
    hadOutOfRange = true;
  }

  const epsgZone = inferUtmZoneFromEpsg(snapshot.crsEpsg);
  if (
    epsgZone !== null &&
    px >= 100_000 &&
    px <= 900_000 &&
    py >= 1_000_000 &&
    py <= 10_000_000 &&
    isWithinUtmPlanarBounds(px, py)
  ) {
    const inv = utmToLatLon(
      px,
      py,
      epsgZone.zone,
      epsgZone.hemisphere,
      'SIRGAS2000',
    );
    const [lon, lat] = clampLonLat(inv.lonDeg, inv.latDeg);
    return { lon, lat, alt, usedFallbackOrigin: false, utmOutOfRange: false };
  }

  if (
    anchor?.sourceSystem === 'wgs84_latlon' &&
    Number.isFinite(anchor.originEastingM) &&
    Number.isFinite(anchor.originNorthingM) &&
    Math.abs(anchor.originEastingM) <= 180 &&
    Math.abs(anchor.originNorthingM) <= 80
  ) {
    const baseUtm = latLonToUtm(anchor.originNorthingM, anchor.originEastingM, 'WGS84');
    const easting = baseUtm.eastingM + px;
    const northing = baseUtm.northingM + py;
    if (isWithinUtmPlanarBounds(easting, northing)) {
      const inv = utmToLatLon(
        easting,
        northing,
        baseUtm.zoneNumber,
        baseUtm.hemisphere,
        'WGS84',
      );
      const [lon, lat] = clampLonLat(inv.lonDeg, inv.latDeg);
      return { lon, lat, alt, usedFallbackOrigin: false, utmOutOfRange: false };
    }
    hadOutOfRange = true;
    const [lon, lat] = clampLonLat(anchor.originEastingM, anchor.originNorthingM);
    return { lon, lat, alt, usedFallbackOrigin: true, utmOutOfRange: true };
  }

  const rawRefLat = options?.referenceLatDeg ?? DEFAULT_REF_LAT_DEG;
  const rawRefLon = options?.referenceLonDeg ?? DEFAULT_REF_LON_DEG;
  const safeRefLat = Number.isFinite(rawRefLat) ? Math.max(-80, Math.min(84, rawRefLat)) : DEFAULT_REF_LAT_DEG;
  const safeRefLon = Number.isFinite(rawRefLon) ? Math.max(-180, Math.min(180, rawRefLon)) : DEFAULT_REF_LON_DEG;
  const refUtm = latLonToUtm(safeRefLat, safeRefLon, 'SIRGAS2000');
  const easting = refUtm.eastingM + px;
  const northing = refUtm.northingM + py;
  if (isWithinUtmPlanarBounds(easting, northing)) {
    const inv = utmToLatLon(
      easting,
      northing,
      refUtm.zoneNumber,
      refUtm.hemisphere,
      'SIRGAS2000',
    );
    const [lon, lat] = clampLonLat(inv.lonDeg, inv.latDeg);
    return { lon, lat, alt, usedFallbackOrigin: true, utmOutOfRange: hadOutOfRange };
  }

  const [lon, lat] = clampLonLat(safeRefLon, safeRefLat);
  return { lon, lat, alt, usedFallbackOrigin: true, utmOutOfRange: true };
}

function escapeStepString(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "''")
    .trim();
}

const IFC_GUID_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';

function buildDeterministicIfcGuid(seed: string): string {
  const hashHex = sha256HexSync(`ifc4-guid:${seed}`);
  let out = '';
  for (let i = 0; i < 22; i += 1) {
    const pair = hashHex.slice((i * 2) % 62, ((i * 2) % 62) + 2);
    const num = Number.parseInt(pair, 16);
    out += IFC_GUID_CHARS.charAt(num % 64);
  }
  return out;
}

function mapTwinFamilyToIfcType(family: TwinElementFamily): string {
  switch (family) {
    case 'monitoring_well':
      return 'IFCPIPESEGMENT';
    case 'engineered_structure':
      return 'IFCWALL';
    case 'soil_stratum':
      return 'IFCSLAB';
    case 'water_body':
    case 'contaminant_plume':
      return 'IFCTANK';
    case 'emission_source':
    case 'iot_sensor':
    case 'sensitive_receptor':
      return 'IFCBUILDING';
  }
}

function buildIfc4StepFromSnapshot(snapshot: TwinProjectSnapshot): string {
  const nowStamp = (snapshot.updatedAtIso || '2026-01-01T00:00:00Z').replace(/Z$/u, '');
  const originE = snapshot.geodeticOrigin?.originEastingM ?? 0;
  const originN = snapshot.geodeticOrigin?.originNorthingM ?? 0;

  const lines: string[] = [
    'ISO-10303-21;',
    'HEADER;',
    "FILE_DESCRIPTION(('ViewDefinition [CoordinationView_V2.0]','ecbyts-zero clean-room IFC4 metadata export'),'2;1');",
    `FILE_NAME('${escapeStepString(snapshot.projectId)}.ifc','${escapeStepString(nowStamp)}',('ecbyts-zero'),('ecbyts-zero'),'ecbyts-zero-io-p0','ecbyts-zero','');`,
    "FILE_SCHEMA(('IFC4'));",
    'ENDSEC;',
    'DATA;',
    `#1=IFCPROJECT('${buildDeterministicIfcGuid(`proj:${snapshot.projectId}`)}',$,'${escapeStepString(snapshot.title)}','${escapeStepString(snapshot.vertical)}',$,$,$,$,$);`,
    `#2=IFCSITE('${buildDeterministicIfcGuid(`site:${snapshot.projectId}`)}',$,'${escapeStepString(snapshot.projectId)}','EPSG:${snapshot.crsEpsg}',$,$,$,$,.ELEMENT.,$,$,$,$,$);`,
    `#3=IFCBUILDING('${buildDeterministicIfcGuid(`bldg:${snapshot.projectId}`)}',$,'${escapeStepString(snapshot.title)}','Contexto 3D EPSG:${snapshot.crsEpsg}',$,$,$,$,.ELEMENT.,$,$,$);`,
    `#4=IFCPROJECTEDCRS('EPSG:${snapshot.crsEpsg}','CRS EPSG:${snapshot.crsEpsg}',$,'SIRGAS 2000 / Project Datum',$,$,$);`,
    `#5=IFCMAPCONVERSION(#1,#4,${originE.toFixed(4)},${originN.toFixed(4)},0.0,1.0,0.0,1.0);`,
  ];

  let nextId = 10;
  for (const el of snapshot.elements) {
    const ifcType = mapTwinFamilyToIfcType(el.family);
    const guid = buildDeterministicIfcGuid(`el:${snapshot.projectId}:${el.id}`);
    const entityId = nextId;
    nextId += 1;

    const ptId = nextId;
    nextId += 1;
    const placeId = nextId;
    nextId += 1;
    const propWidthId = nextId;
    nextId += 1;
    const propDepthId = nextId;
    nextId += 1;
    const propHeightId = nextId;
    nextId += 1;
    const propFamilyId = nextId;
    nextId += 1;
    const psetId = nextId;
    nextId += 1;
    const relId = nextId;
    nextId += 1;

    lines.push(
      `#${ptId}=IFCCARTESIANPOINT((${el.position.x.toFixed(4)},${el.position.y.toFixed(4)},${el.position.z.toFixed(4)}));`,
    );
    lines.push(`#${placeId}=IFCLOCALPLACEMENT($,#${ptId});`);
    if (ifcType === 'IFCBUILDING') {
      lines.push(
        `#${entityId}=IFCBUILDING('${guid}',$,'${escapeStepString(el.label)}','${escapeStepString(el.family)}','${escapeStepString(el.partitionId)}',#${placeId},$,'${escapeStepString(el.id)}',.ELEMENT.,$,$,$);`,
      );
    } else {
      lines.push(
        `#${entityId}=${ifcType}('${guid}',$,'${escapeStepString(el.label)}','${escapeStepString(el.family)}','${escapeStepString(el.partitionId)}',#${placeId},$,'${escapeStepString(el.id)}',.NOTDEFINED.);`,
      );
    }
    lines.push(`#${propWidthId}=IFCPROPERTYSINGLEVALUE('WidthM',$,IFCLENGTHMEASURE(${el.dimensions.width.toFixed(4)}),$);`);
    lines.push(`#${propDepthId}=IFCPROPERTYSINGLEVALUE('DepthM',$,IFCLENGTHMEASURE(${el.dimensions.depth.toFixed(4)}),$);`);
    lines.push(`#${propHeightId}=IFCPROPERTYSINGLEVALUE('HeightM',$,IFCLENGTHMEASURE(${el.dimensions.height.toFixed(4)}),$);`);
    lines.push(`#${propFamilyId}=IFCPROPERTYSINGLEVALUE('EcbytsFamily',$,IFCLABEL('${escapeStepString(el.family)}'),$);`);
    lines.push(
      `#${psetId}=IFCPROPERTYSET('${buildDeterministicIfcGuid(`pset:${el.id}`)}',$,'Pset_EcbytsTwinElement',$,(#${propWidthId},#${propDepthId},#${propHeightId},#${propFamilyId}));`,
    );
    lines.push(
      `#${relId}=IFCRELDEFINESBYPROPERTIES('${buildDeterministicIfcGuid(`rel:${el.id}`)}',$,'EcbytsProperties',$,(#${entityId}),#${psetId});`,
    );
  }

  lines.push('ENDSEC;', 'END-ISO-10303-21;');
  return `${lines.join('\n')}\n`;
}

function buildLas20FromSnapshot(
  snapshot: TwinProjectSnapshot,
): { readonly text: string; readonly warnings: readonly string[] } {
  const warnings: string[] = [];
  const wells = snapshot.elements.filter((el) => el.family === 'monitoring_well');
  const primaryWell = wells[0] ?? snapshot.elements[0] ?? null;

  const wellName = (primaryWell?.label ?? snapshot.projectId).replace(/[:\r\n]+/g, ' ').trim();
  const safeProjectId = snapshot.projectId.replace(/[:\r\n]+/g, ' ').trim();
  const totalDepth = Math.max(
    4,
    Math.min(200, Math.round(primaryWell ? Math.max(primaryWell.dimensions.height, Math.abs(primaryWell.position.z)) : 10)),
  );
  const stepM = totalDepth <= 10 ? 1.0 : 2.0;
  const screenTopDepth =
    primaryWell && typeof primaryWell.attributes['screenTopM'] === 'number'
      ? Math.abs(primaryWell.attributes['screenTopM'])
      : Math.max(1, totalDepth * 0.4);
  const screenBottomDepth =
    primaryWell && typeof primaryWell.attributes['screenBottomM'] === 'number'
      ? Math.abs(primaryWell.attributes['screenBottomM'])
      : Math.max(screenTopDepth + 1, totalDepth * 0.9);
  const waterLevelDepth =
    primaryWell && typeof primaryWell.attributes['waterLevelM'] === 'number'
      ? Math.abs(primaryWell.attributes['waterLevelM'])
      : Math.max(0.5, totalDepth * 0.3);

  const wellObs = primaryWell
    ? snapshot.observations.filter((o) => o.elementId === primaryWell.id)
    : snapshot.observations;
  const maxConc = wellObs.reduce(
    (acc, obs) => (Number.isFinite(obs.concentration) && obs.concentration > acc ? obs.concentration : acc),
    0,
  );

  if (wells.length === 0) {
    warnings.push(
      'Nenhum poco de monitoramento (monitoring_well) encontrado; perfil LAS 2.0 gerado com profundidade de referencia do projeto.',
    );
  } else if (wells.length > 1) {
    warnings.push(
      `LAS 2.0 e um formato por poco individual: exportado o poco principal "${wellName}" (${wells.length} pocos no projeto).`,
    );
  }
  warnings.push(
    'Curvas LAS 2.0 derivadas de parametros construtivos e leituras do gêmeo digital; nao substitui perfilagem geofisica original.',
  );

  const lines: string[] = [
    '~VERSION INFORMATION',
    ' VERS.                 2.0 : CWLS LOG ASCII STANDARD - VERSION 2.0',
    ' WRAP.                  NO : ONE LINE PER DEPTH STEP',
    '~WELL INFORMATION',
    ` STRT.M                0.0 : START DEPTH`,
    ` STOP.M       ${totalDepth.toFixed(1).padStart(12, ' ')} : STOP DEPTH`,
    ` STEP.M       ${stepM.toFixed(1).padStart(12, ' ')} : STEP`,
    ' NULL.             -999.25 : NULL VALUE',
    ` WELL.        ${wellName.slice(0, 32)} : WELL NAME`,
    ` PROJ.        ${safeProjectId.slice(0, 32)} : PROJECT ID`,
    ` CRS .        EPSG:${snapshot.crsEpsg} : COORDINATE REFERENCE SYSTEM`,
    '~CURVE INFORMATION',
    ' DEPT.M                    : MEASURED DEPTH BELOW SURFACE',
    ' SATZ.FLAG                 : SATURATED ZONE INDICATOR (0=VADOSE 1=SATURATED)',
    ' SCRN.FLAG                 : SCREEN INTERVAL INDICATOR (0=BLANK 1=SCREEN)',
    ' CONC.UG_L                 : MAX OBSERVED CONCENTRATION IN SCREEN INTERVAL',
    '~PARAMETER INFORMATION',
    ` WL_D.M       ${waterLevelDepth.toFixed(2).padStart(12, ' ')} : WATER LEVEL DEPTH`,
    ` SC_T.M       ${screenTopDepth.toFixed(2).padStart(12, ' ')} : SCREEN TOP DEPTH`,
    ` SC_B.M       ${screenBottomDepth.toFixed(2).padStart(12, ' ')} : SCREEN BOTTOM DEPTH`,
    '~A  DEPT     SATZ     SCRN     CONC',
  ];

  for (let depth = 0; depth <= totalDepth + 1e-6; depth += stepM) {
    const d = Number(depth.toFixed(2));
    const sat = d >= waterLevelDepth ? 1 : 0;
    const inScreen = d >= screenTopDepth && d <= screenBottomDepth ? 1 : 0;
    const concVal = inScreen === 1 && wellObs.length > 0 ? maxConc : -999.25;
    lines.push(
      ` ${d.toFixed(2).padStart(7, ' ')} ${sat.toFixed(1).padStart(8, ' ')} ${inScreen.toFixed(1).padStart(8, ' ')} ${concVal.toFixed(3).padStart(10, ' ')}`,
    );
  }

  return { text: `${lines.join('\n')}\n`, warnings };
}

function buildW3cProvOJsonLdFromSnapshot(
  snapshot: TwinProjectSnapshot,
  options?: BuildExportArtifactOptions,
): { readonly jsonText: string; readonly warnings: readonly string[] } {
  const warnings: string[] = [];
  const primaryObs = snapshot.observations[0];
  const etl: EtlLineageAndCriticalityResult =
    options?.etlLineage ??
    buildEtlLineageAndCriticalityRatio({
      sourceFileName: `${snapshot.projectId}_snapshot_intake.json`,
      sourceFileSha256: sha256HexSync(`${snapshot.projectId}:${snapshot.updatedAtIso}:${snapshot.observations.length}`),
      extractionCellRef: primaryObs ? `obs:${primaryObs.id}` : 'snapshot:summary',
      rawExtractedToken: primaryObs ? String(primaryObs.concentration) : '0',
      variableKindCanonical: primaryObs
        ? `${primaryObs.matrix}.${primaryObs.substanceKey}`
        : `${snapshot.vertical}.summary`,
      stagingTableName: 'fato_resultado',
      tuplaxRecordId: primaryObs ? `tplx-${primaryObs.id}` : `tplx-${snapshot.projectId}`,
      actorId: 'ecbyts-zero:etl-lineage',
      recordedAtIso: snapshot.updatedAtIso || '2026-01-01T00:00:00Z',
      value: primaryObs?.concentration ?? 0,
      limit: primaryObs ? Math.max(1, primaryObs.concentration * 1.25) : 5,
      unit: primaryObs?.unit ?? 'ug/L',
      ...(options?.q2qLevel !== undefined ? { q2qWizardLevel: options.q2qLevel } : {}),
    });

  if (snapshot.observations.length === 0 && options?.etlLineage === undefined) {
    warnings.push(
      'Projeto sem leituras analiticas vinculadas: linhagem W3C PROV-O exportada no nivel de metadados do snapshot.',
    );
  }

  const graph: Record<string, unknown>[] = [];
  const seenAgents = new Set<string>();

  for (let i = 0; i < etl.hops.length; i += 1) {
    const hop = etl.hops[i];
    if (hop === undefined) continue;
    const entityUri = `urn:ecbyts:prov:entity:${sanitizeFileSlug(snapshot.projectId, 'proj')}:${hop.stage}`;
    const activityUri = `urn:ecbyts:prov:activity:${sanitizeFileSlug(snapshot.projectId, 'proj')}:${hop.stage}`;
    const agentUri = `urn:ecbyts:prov:agent:${sanitizeFileSlug(hop.actorId, 'agent')}`;
    const prevHop = i > 0 ? etl.hops[i - 1] : undefined;
    const prevEntityUri =
      prevHop !== undefined
        ? `urn:ecbyts:prov:entity:${sanitizeFileSlug(snapshot.projectId, 'proj')}:${prevHop.stage}`
        : null;

    if (!seenAgents.has(agentUri)) {
      seenAgents.add(agentUri);
      graph.push({
        '@id': agentUri,
        '@type': 'prov:SoftwareAgent',
        'ecbt:actorId': hop.actorId,
      });
    }

    graph.push({
      '@id': activityUri,
      '@type': 'prov:Activity',
      'prov:endedAtTime': {
        '@value': hop.recordedAtIso,
        '@type': 'xsd:dateTime',
      },
      'prov:wasAssociatedWith': { '@id': agentUri },
      'ecbt:stage': hop.stage,
      'ecbt:activityName': hop.provActivity,
    });

    graph.push({
      '@id': entityUri,
      '@type': 'prov:Entity',
      'prov:wasGeneratedBy': { '@id': activityUri },
      ...(prevEntityUri !== null
        ? { 'prov:wasDerivedFrom': { '@id': prevEntityUri } }
        : {}),
      'ecbt:stage': hop.stage,
      'ecbt:provEntityRef': hop.provEntity,
      'ecbt:hopSha256': hop.hopSha256,
      'ecbt:prevHopSha256': hop.prevHopSha256,
    });
  }

  const jsonLdDoc = {
    '@context': {
      prov: 'http://www.w3.org/ns/prov#',
      xsd: 'http://www.w3.org/2001/XMLSchema#',
      ecbt: 'https://ecbyts.com/ns/prov#',
    },
    '@id': `urn:ecbyts:prov:bundle:${sanitizeFileSlug(snapshot.projectId, 'project')}`,
    '@type': ['prov:Bundle', 'ecbt:EtlProvenanceBundle'],
    'prov:generatedAtTime': {
      '@value': snapshot.updatedAtIso || '2026-01-01T00:00:00Z',
      '@type': 'xsd:dateTime',
    },
    'ecbt:provenanceStandard': etl.provenanceStandard,
    'ecbt:projectId': snapshot.projectId,
    'ecbt:projectTitle': snapshot.title,
    'ecbt:crsEpsg': snapshot.crsEpsg,
    'ecbt:lineageHeadSha256': etl.lineageHeadSha256,
    'ecbt:uncertainty': {
      value: etl.value,
      limit: etl.limit,
      unit: etl.unit,
      expandedUncertainty: etl.expandedUncertainty,
      relativeUncertaintyPct: etl.relativeUncertaintyPct,
      source: etl.uncertaintySource,
      criticalityRatio: etl.criticalityRatio,
      verdict: etl.verdict,
    },
    '@graph': graph,
  };

  return {
    jsonText: `${JSON.stringify(jsonLdDoc, null, 2)}\n`,
    warnings,
  };
}

export function buildExportArtifactForSnapshot(
  formatId: IoExportFormatId,
  snapshot: TwinProjectSnapshot,
  options?: BuildExportArtifactOptions,
): BuiltExportArtifact {
  const descriptor = getIoExportFormatDescriptor(formatId);
  const baseSlug = sanitizeFileSlug(snapshot.projectId || snapshot.title, 'ecbyts-twin');
  const warnings: string[] = [descriptor.limitationsPtBr];

  if (snapshot.elements.length === 0 && formatId !== 'w3c_provo_jsonld') {
    warnings.push('Snapshot sem elementos 3D: arquivo exportado apenas com cabecalho/estrutura base.');
  }

  let content = '';
  let resolvedPlateSize: IoExportPlateSize | undefined;
  let widthMm: number | undefined;
  let heightMm: number | undefined;

  switch (formatId) {
    case 'dxf_3d': {
      const entities = snapshot.elements.map((el) => twinElementToInterchangeEntity(el));
      content = exportEntitiesToDxf3D(entities, {
        includeWireframeLines: options?.includeWireframeLines ?? false,
      });
      break;
    }
    case 'obj_mesh': {
      const entities = snapshot.elements.map((el) => twinElementToInterchangeEntity(el));
      content = exportEntitiesToObj(entities, { includeMetadataComments: true });
      break;
    }
    case 'gltf_2': {
      const entities = snapshot.elements.map((el) => twinElementToInterchangeEntity(el));
      const gltf = buildGltf20Document(entities, {
        sceneName: snapshot.projectId || 'EcbytsTwinScene',
        generator: 'ecbyts-zero-io-p0',
      });
      content = `${JSON.stringify(gltf, null, 2)}\n`;
      break;
    }
    case 'ifc_step': {
      content = buildIfc4StepFromSnapshot(snapshot);
      break;
    }
    case 'openusd_usda': {
      const entities = snapshot.elements.map((el) => twinElementToInterchangeEntity(el));
      content = exportEntitiesToUsda(entities, {
        rootPrimName: snapshot.projectId || 'EcbytsTwin',
        upAxis: 'Z',
        metersPerUnit: 1,
      });
      break;
    }
    case 'ogc_3dtiles': {
      const entities = snapshot.elements.map((el) => twinElementToInterchangeEntity(el));
      const tileset = buildTileset3dJson(entities, {
        generator: 'ecbyts-zero-io-p0',
        tilesetVersion: '1.1',
      });
      content = `${JSON.stringify(tileset, null, 2)}\n`;
      break;
    }
    case 'geojson': {
      let usedFallbackOrigin = false;
      let utmOutOfRangeCount = 0;
      const features: GeoJsonFeature[] = snapshot.elements.map((el) => {
        const projected = projectElementToWgs84(el, snapshot, options);
        if (projected.usedFallbackOrigin) usedFallbackOrigin = true;
        if (projected.utmOutOfRange) utmOutOfRangeCount += 1;
        return {
          type: 'Feature',
          id: el.id,
          geometry: {
            type: 'Point',
            coordinates: [projected.lon, projected.lat, projected.alt],
          },
          properties: {
            label: el.label,
            family: el.family,
            partitionId: el.partitionId,
            crsEpsg: snapshot.crsEpsg,
            widthM: el.dimensions.width,
            depthM: el.dimensions.depth,
            heightM: el.dimensions.height,
            dataOrigin: el.dataOrigin ?? 'unspecified',
          },
        };
      });
      if (usedFallbackOrigin) {
        warnings.push(
          'Coordenadas locais projetadas via ponto de referencia SIRGAS 2000 padrao por ausencia de geodeticOrigin explicito.',
        );
      }
      if (utmOutOfRangeCount > 0) {
        warnings.push(
          `${utmOutOfRangeCount} elemento(s) com deslocamento fora da faixa planar UTM valida (0..1.000.000 E / -1.000.000..11.000.000 N): aplicadas coordenadas de fallback seguras.`,
        );
      }
      content = `${exportFeaturesToGeoJson(features, { includeBbox: true, pretty: true })}\n`;
      break;
    }
    case 'kml': {
      let usedFallbackOrigin = false;
      let utmOutOfRangeCount = 0;
      const placemarks: KmlPlacemark[] = snapshot.elements.map((el) => {
        const projected = projectElementToWgs84(el, snapshot, options);
        if (projected.usedFallbackOrigin) usedFallbackOrigin = true;
        if (projected.utmOutOfRange) utmOutOfRangeCount += 1;
        return {
          id: el.id,
          name: el.label,
          description: `Familia: ${el.family} | Particao: ${el.partitionId} | EPSG:${snapshot.crsEpsg}`,
          geometry: {
            type: 'Point',
            coordinates: [projected.lon, projected.lat, projected.alt],
          },
        };
      });
      if (usedFallbackOrigin) {
        warnings.push(
          'Coordenadas locais projetadas via ponto de referencia SIRGAS 2000 padrao por ausencia de geodeticOrigin explicito.',
        );
      }
      if (utmOutOfRangeCount > 0) {
        warnings.push(
          `${utmOutOfRangeCount} elemento(s) com deslocamento fora da faixa planar UTM valida (0..1.000.000 E / -1.000.000..11.000.000 N): aplicadas coordenadas de fallback seguras.`,
        );
      }
      content = `${exportPlacemarksToKml(placemarks, { documentName: snapshot.title })}\n`;
      break;
    }
    case 'las_2': {
      const lasBuilt = buildLas20FromSnapshot(snapshot);
      content = lasBuilt.text;
      warnings.push(...lasBuilt.warnings);
      break;
    }
    case 'w3c_provo_jsonld': {
      const provBuilt = buildW3cProvOJsonLdFromSnapshot(snapshot, options);
      content = provBuilt.jsonText;
      warnings.push(...provBuilt.warnings);
      break;
    }
    case 'svg_plate_a4':
    case 'svg_plate_a3': {
      const effectivePlateSize: IoExportPlateSize =
        options?.plateSize ?? (formatId === 'svg_plate_a3' ? 'A3' : 'A4');
      const paperSize: CartographicPaperSize =
        effectivePlateSize === 'A3' ? 'A3_LANDSCAPE' : 'A4_LANDSCAPE';
      const plate = buildCartographicFigurePlate({
        kind: 'map_plate',
        title: snapshot.title,
        subtitle: `Prancha Cartografica Tecnica ${effectivePlateSize} (${effectivePlateSize === 'A3' ? '420x297' : '297x210'} mm)`,
        paperSize,
        crsEpsg: snapshot.crsEpsg,
        northType: 'grid_north',
        authorLabel: options?.authorLabel ?? 'Equipe Tecnica Ecbyts',
        technicalCredentialLabel: options?.technicalCredentialLabel ?? 'RT Habilitado (Universal)',
        referenceDateIso: snapshot.updatedAtIso || '2026-01-01T00:00:00Z',
        normativePackLabel: 'Criterios Ativos do Projeto',
        snapshot,
      });
      content = plate.svg;
      resolvedPlateSize = effectivePlateSize;
      widthMm = plate.widthMm;
      heightMm = plate.heightMm;
      break;
    }
  }

  const effectiveExtension =
    resolvedPlateSize !== undefined
      ? `-${resolvedPlateSize}.svg`
      : descriptor.extension;
  const filename = sanitizeDownloadFilename(`${baseSlug}${effectiveExtension}`);
  const byteLength = UTF8_ENCODER.encode(content).byteLength;
  const sha256Hex = sha256HexSync(content);

  return Object.freeze({
    formatId,
    filename,
    mimeType: descriptor.mimeType,
    content,
    byteLength,
    fidelity: descriptor.fidelity,
    warnings: Object.freeze(warnings),
    sha256Hex,
    ...(resolvedPlateSize !== undefined ? { plateSize: resolvedPlateSize } : {}),
    ...(widthMm !== undefined ? { widthMm } : {}),
    ...(heightMm !== undefined ? { heightMm } : {}),
  });
}

// ============================================================================
// 3. Defensive Browser Download Helper (DOM-Safe & Leak-Free)
// ============================================================================

export function triggerSafeBrowserDownload(
  filename: string,
  content: string | Uint8Array,
  mimeType: string,
): boolean {
  if (typeof document === 'undefined' || !document.body) return false;
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return false;

  const safeName = sanitizeDownloadFilename(filename);
  let blobPart: BlobPart;
  if (typeof content === 'string') {
    blobPart = content;
  } else {
    const copy = new Uint8Array(content.byteLength);
    copy.set(content);
    blobPart = copy.buffer;
  }

  const blob = new Blob([blobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  let link: HTMLAnchorElement | null = null;
  try {
    link = document.createElement('a');
    link.href = url;
    link.download = safeName;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    return true;
  } finally {
    link?.remove();
    URL.revokeObjectURL(url);
  }
}

// ============================================================================
// 4. Browser-Safe Legacy Key / Container Hydrator (ECO1..4 / ECBT.A..C / v2)
// ============================================================================

export const MAX_LEGACY_INPUT_CHARS = 2 * 1024 * 1024;
export const MAX_LEGACY_DECODED_BYTES = 4 * 1024 * 1024;
const MAX_LEGACY_JSON_DEPTH = 40;

export type LegacyHydrationErrorCode =
  | 'LEGACY_EMPTY_INPUT'
  | 'LEGACY_INPUT_TOO_LARGE'
  | 'LEGACY_PROTOTYPE_POLLUTION_BLOCKED'
  | 'LEGACY_INVALID_JSON'
  | 'LEGACY_KEY_STRUCTURE_INVALID'
  | 'LEGACY_CHECKSUM_MISMATCH'
  | 'LEGACY_INVALID_PAYLOAD_ENCODING'
  | 'LEGACY_PAYLOAD_SCHEMA_INVALID'
  | 'LEGACY_ENCRYPTED_TYPE_D_UNSUPPORTED'
  | 'LEGACY_UNSUPPORTED_FORMAT';

export interface LegacyHydrationAuditSummary {
  readonly sourceFormat: string;
  readonly trustTier: LegacyTrustTier;
  readonly cryptographicSignatureVerifiable: boolean;
  readonly elementsCount: number;
  readonly layersCount: number;
  readonly observationsCount: number;
  readonly conditionsCount: number;
  readonly ghgInputsCount: number;
  readonly lcaInputsCount: number;
  readonly preservedParameterKeys: readonly string[];
  readonly inputSha256Hex: string;
  readonly requiresTechnicalReviewBeforeIso14021: true;
}

export type LegacyHydrationResult =
  | {
      readonly ok: true;
      readonly sourceFormat: string;
      readonly snapshot: TwinProjectSnapshot;
      readonly auditSummary: LegacyHydrationAuditSummary;
      readonly warnings: readonly string[];
    }
  | {
      readonly ok: false;
      readonly errorCode: LegacyHydrationErrorCode;
      readonly errorMessage: string;
    };

const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const INVISIBLE_KEY_CHARS_RE = /[\uFEFF\u200B\u200C\u200D\u2060]/g;
const COMPACT_WS_RE = /[\r\n\t \u00A0]+/g;
const COLON_ECO_RE = /^(ECO[1-4]):([A-Za-z0-9+/_~=-]+)$/;
const COLON_ECBT_DIRECT_RE = /^(ECBT\.[ABC]):([A-Za-z0-9+/_~=-]{16,})$/;
const CANONICAL_ECBT_PREFIX_RE = /^ECBT\.[ABCD]:[0-9A-Fa-f]{7}-/;
const ECO2_EPSG_SEG_RE = /^EPSG(\d{4,5})$/;

const ALLOWED_FAMILIES: ReadonlySet<TwinElementFamily> = new Set<TwinElementFamily>([
  'monitoring_well',
  'soil_stratum',
  'contaminant_plume',
  'engineered_structure',
  'emission_source',
  'iot_sensor',
  'sensitive_receptor',
  'water_body',
]);

const ALLOWED_PHASES: ReadonlySet<LicensePhase> = new Set<LicensePhase>(['LP', 'LI', 'LO']);

const FLEX_B64_TABLE: Readonly<Int16Array> = (() => {
  const table = new Int16Array(128).fill(-1);
  for (let i = 0; i < 26; i += 1) {
    table[65 + i] = i;
    table[97 + i] = 26 + i;
  }
  for (let i = 0; i < 10; i += 1) {
    table[48 + i] = 52 + i;
  }
  table[43] = 62; // +
  table[45] = 62; // -
  table[126] = 62; // ~
  table[47] = 63; // /
  table[95] = 63; // _
  return table;
})();

const CRC32_LOOKUP: Readonly<Uint32Array> = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let crc = i;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
    table[i] = crc >>> 0;
  }
  return table;
})();

function computeCrc32Hex8(utf8Text: string): string {
  const bytes = UTF8_ENCODER.encode(utf8Text);
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i] ?? 0;
    const entry = CRC32_LOOKUP[(crc ^ byte) & 0xff] ?? 0;
    crc = (crc >>> 8) ^ entry;
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

function computeFnv1aHex8(utf8Text: string): string {
  const bytes = UTF8_ENCODER.encode(utf8Text);
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i] ?? 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

type FlexibleBase64DecodeResult =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly tooLarge: boolean };

function decodeBase64FlexibleToUtf8(raw: string): FlexibleBase64DecodeResult {
  if (typeof raw !== 'string' || raw.length === 0) return { ok: false, tooLarge: false };
  let end = raw.length;
  let padCount = 0;
  while (end > 0 && raw.charCodeAt(end - 1) === 61 && padCount < 2) {
    end -= 1;
    padCount += 1;
  }
  if (padCount > 0 && raw.length % 4 !== 0) return { ok: false, tooLarge: false };
  const cleanLen = end;
  const rem = cleanLen % 4;
  if (cleanLen === 0 || rem === 1) return { ok: false, tooLarge: false };

  const fullGroups = Math.floor(cleanLen / 4);
  const outLen = fullGroups * 3 + (rem === 2 ? 1 : rem === 3 ? 2 : 0);
  if (outLen > MAX_LEGACY_DECODED_BYTES) {
    return { ok: false, tooLarge: true };
  }
  const out = new Uint8Array(outLen);

  let outIdx = 0;
  for (let i = 0; i < fullGroups * 4; i += 4) {
    const ch0 = raw.charCodeAt(i);
    const ch1 = raw.charCodeAt(i + 1);
    const ch2 = raw.charCodeAt(i + 2);
    const ch3 = raw.charCodeAt(i + 3);
    if (ch0 >= 128 || ch1 >= 128 || ch2 >= 128 || ch3 >= 128) return { ok: false, tooLarge: false };
    const c0 = FLEX_B64_TABLE[ch0] ?? -1;
    const c1 = FLEX_B64_TABLE[ch1] ?? -1;
    const c2 = FLEX_B64_TABLE[ch2] ?? -1;
    const c3 = FLEX_B64_TABLE[ch3] ?? -1;
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) return { ok: false, tooLarge: false };
    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    out[outIdx] = (triple >>> 16) & 0xff;
    out[outIdx + 1] = (triple >>> 8) & 0xff;
    out[outIdx + 2] = triple & 0xff;
    outIdx += 3;
  }

  const tailOffset = fullGroups * 4;
  if (rem === 2) {
    const ch0 = raw.charCodeAt(tailOffset);
    const ch1 = raw.charCodeAt(tailOffset + 1);
    if (ch0 >= 128 || ch1 >= 128) return { ok: false, tooLarge: false };
    const c0 = FLEX_B64_TABLE[ch0] ?? -1;
    const c1 = FLEX_B64_TABLE[ch1] ?? -1;
    if (c0 < 0 || c1 < 0 || (c1 & 0x0f) !== 0) return { ok: false, tooLarge: false };
    out[outIdx] = (c0 << 2) | (c1 >>> 4);
  } else if (rem === 3) {
    const ch0 = raw.charCodeAt(tailOffset);
    const ch1 = raw.charCodeAt(tailOffset + 1);
    const ch2 = raw.charCodeAt(tailOffset + 2);
    if (ch0 >= 128 || ch1 >= 128 || ch2 >= 128) return { ok: false, tooLarge: false };
    const c0 = FLEX_B64_TABLE[ch0] ?? -1;
    const c1 = FLEX_B64_TABLE[ch1] ?? -1;
    const c2 = FLEX_B64_TABLE[ch2] ?? -1;
    if (c0 < 0 || c1 < 0 || c2 < 0 || (c2 & 0x03) !== 0) return { ok: false, tooLarge: false };
    const combined = (c0 << 12) | (c1 << 6) | c2;
    out[outIdx] = (combined >>> 10) & 0xff;
    out[outIdx + 1] = (combined >>> 2) & 0xff;
  }

  try {
    return { ok: true, text: new TextDecoder('utf-8', { fatal: true }).decode(out) };
  } catch {
    return { ok: false, tooLarge: false };
  }
}

function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

class LegacyPrototypePollutionError extends Error {
  readonly blockedKey: string;
  constructor(blockedKey: string) {
    super(`Blocked forbidden JSON key: ${blockedKey}`);
    this.blockedKey = blockedKey;
  }
}

function auditParsedJsonTreeFailClosed(
  value: unknown,
  depth = 0,
):
  | { readonly ok: true }
  | { readonly ok: false; readonly errorCode: LegacyHydrationErrorCode; readonly errorMessage: string } {
  if (depth > MAX_LEGACY_JSON_DEPTH) {
    return {
      ok: false,
      errorCode: 'LEGACY_PAYLOAD_SCHEMA_INVALID',
      errorMessage: `Payload JSON rejeitado (fail-closed): profundidade de aninhamento excede o limite seguro de ${MAX_LEGACY_JSON_DEPTH} niveis.`,
    };
  }
  if (value === null || typeof value !== 'object') return { ok: true };
  if (Array.isArray(value)) {
    for (const item of value) {
      const sub = auditParsedJsonTreeFailClosed(item, depth + 1);
      if (!sub.ok) return sub;
    }
    return { ok: true };
  }
  const ownKeys = Object.getOwnPropertyNames(value);
  for (const key of ownKeys) {
    if (FORBIDDEN_JSON_KEYS.has(key)) {
      return {
        ok: false,
        errorCode: 'LEGACY_PROTOTYPE_POLLUTION_BLOCKED',
        errorMessage: `Payload JSON rejeitado por seguranca: detectada chave proibida (${key}).`,
      };
    }
    const rec = value as Readonly<Record<string, unknown>>;
    const sub = auditParsedJsonTreeFailClosed(rec[key], depth + 1);
    if (!sub.ok) return sub;
  }
  return { ok: true };
}

function parseJsonSafeFailClosed(
  jsonText: string,
):
  | { readonly ok: true; readonly value: Record<string, unknown> }
  | { readonly ok: false; readonly errorCode: LegacyHydrationErrorCode; readonly errorMessage: string } {
  if (jsonText.length > MAX_LEGACY_DECODED_BYTES) {
    return {
      ok: false,
      errorCode: 'LEGACY_INPUT_TOO_LARGE',
      errorMessage: `Payload JSON decodificado excede o limite seguro de ${MAX_LEGACY_DECODED_BYTES.toLocaleString('en-US')} bytes.`,
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText, (key, val: unknown) => {
      if (FORBIDDEN_JSON_KEYS.has(key)) {
        throw new LegacyPrototypePollutionError(key);
      }
      return val;
    });
  } catch (err: unknown) {
    if (err instanceof LegacyPrototypePollutionError) {
      return {
        ok: false,
        errorCode: 'LEGACY_PROTOTYPE_POLLUTION_BLOCKED',
        errorMessage: `Payload JSON rejeitado por seguranca: detectada chave proibida (${err.blockedKey}).`,
      };
    }
    const detail = err instanceof Error ? err.message : 'erro de sintaxe JSON';
    return {
      ok: false,
      errorCode: 'LEGACY_INVALID_JSON',
      errorMessage: `Payload JSON malformado ou truncado (${detail}).`,
    };
  }
  if (!isPlainRecord(parsed)) {
    return {
      ok: false,
      errorCode: 'LEGACY_PAYLOAD_SCHEMA_INVALID',
      errorMessage: 'A raiz do payload legado deve ser um objeto JSON estruturado.',
    };
  }
  const treeAudit = auditParsedJsonTreeFailClosed(parsed, 0);
  if (!treeAudit.ok) {
    return treeAudit;
  }
  return { ok: true, value: parsed };
}

function copySafeScalarAttributes(
  raw: unknown,
  sourceFormat: string,
): Readonly<Record<string, string | number | boolean>> {
  const safeMap = Object.create(null) as Record<string, string | number | boolean>;
  if (isPlainRecord(raw)) {
    for (const key of Object.keys(raw)) {
      if (!Object.hasOwn(raw, key) || FORBIDDEN_JSON_KEYS.has(key)) continue;
      const val = raw[key];
      if (typeof val === 'string' || typeof val === 'boolean') {
        safeMap[key] = val;
      } else if (typeof val === 'number' && Number.isFinite(val)) {
        safeMap[key] = val;
      }
    }
  }
  safeMap['legacySourceFormat'] = sourceFormat;
  return Object.freeze({ ...safeMap });
}

function hydrateLegacyElements(
  rawList: unknown,
  sourceFormat: string,
  warnings: string[],
): readonly TwinElement[] | null {
  if (rawList === undefined) return [];
  if (!Array.isArray(rawList)) return null;
  const out: TwinElement[] = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const item = rawList[i];
    if (!isPlainRecord(item)) return null;
    const id = typeof item['id'] === 'string' && item['id'].trim().length > 0 ? item['id'].trim() : '';
    const label =
      typeof item['label'] === 'string' && item['label'].trim().length > 0
        ? item['label'].trim()
        : id;
    if (id.length === 0) return null;

    const rawFamily = typeof item['family'] === 'string' ? item['family'].trim() : '';
    const family: TwinElementFamily = ALLOWED_FAMILIES.has(rawFamily as TwinElementFamily)
      ? (rawFamily as TwinElementFamily)
      : 'engineered_structure';
    if (!ALLOWED_FAMILIES.has(rawFamily as TwinElementFamily)) {
      warnings.push(
        `Elemento "${id}": familia legada "${rawFamily || 'indefinida'}" mapeada para "engineered_structure" para revisao tecnica.`,
      );
    }

    const partitionId =
      typeof item['partitionId'] === 'string' && item['partitionId'].trim().length > 0
        ? item['partitionId'].trim()
        : 'legacy-partition-01';

    const rawPos = item['position'];
    if (!isPlainRecord(rawPos)) return null;
    const px = rawPos['x'];
    const py = rawPos['y'];
    const pz = rawPos['z'];
    if (
      typeof px !== 'number' ||
      !Number.isFinite(px) ||
      typeof py !== 'number' ||
      !Number.isFinite(py) ||
      typeof pz !== 'number' ||
      !Number.isFinite(pz)
    ) {
      return null;
    }

    const rawDim = item['dimensions'];
    const dw = isPlainRecord(rawDim) && typeof rawDim['width'] === 'number' && rawDim['width'] > 0 ? rawDim['width'] : 1;
    const dd = isPlainRecord(rawDim) && typeof rawDim['depth'] === 'number' && rawDim['depth'] > 0 ? rawDim['depth'] : 1;
    const dh = isPlainRecord(rawDim) && typeof rawDim['height'] === 'number' && rawDim['height'] > 0 ? rawDim['height'] : 1;

    out.push(
      Object.freeze({
        id,
        partitionId,
        family,
        label,
        position: Object.freeze({ x: px, y: py, z: pz }),
        dimensions: Object.freeze({ width: dw, depth: dd, height: dh }),
        attributes: copySafeScalarAttributes(item['attributes'], sourceFormat),
        dataOrigin: 'unverified_legacy' as EntityDataOrigin,
      }),
    );
  }
  return Object.freeze(out);
}

function hydrateLegacyObservations(
  rawList: unknown,
  fallbackIso: string,
): readonly AnalyticalObservation[] | null {
  if (rawList === undefined) return [];
  if (!Array.isArray(rawList)) return null;
  const out: AnalyticalObservation[] = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const item = rawList[i];
    if (!isPlainRecord(item)) return null;
    const id =
      typeof item['id'] === 'string' && item['id'].trim().length > 0
        ? item['id'].trim()
        : `legacy-obs-${i + 1}`;
    const elementId =
      typeof item['elementId'] === 'string' && item['elementId'].trim().length > 0
        ? item['elementId'].trim()
        : '';
    const substanceKey =
      typeof item['substanceKey'] === 'string' && item['substanceKey'].trim().length > 0
        ? item['substanceKey'].trim()
        : '';
    const matrix =
      typeof item['matrix'] === 'string' && item['matrix'].trim().length > 0
        ? (item['matrix'].trim() as RegulatoryMatrix)
        : 'groundwater';
    const unit =
      typeof item['unit'] === 'string' && item['unit'].trim().length > 0
        ? item['unit'].trim()
        : 'ug/L';
    const conc = item['concentration'];
    if (
      elementId.length === 0 ||
      substanceKey.length === 0 ||
      typeof conc !== 'number' ||
      !Number.isFinite(conc) ||
      conc < 0
    ) {
      return null;
    }

    const campaignCode =
      typeof item['campaignCode'] === 'string' && item['campaignCode'].trim().length > 0
        ? item['campaignCode'].trim()
        : 'LEGACY-IMPORT';
    const sampledAtIso =
      typeof item['sampledAtIso'] === 'string' && item['sampledAtIso'].trim().length > 0
        ? item['sampledAtIso'].trim()
        : fallbackIso;

    out.push(
      Object.freeze({
        id,
        elementId,
        campaignCode,
        sampledAtIso,
        substanceKey,
        matrix,
        concentration: conc,
        unit,
        ...(item['belowDetectionLimit'] === true ? { belowDetectionLimit: true } : {}),
        ...(typeof item['lod'] === 'number' && Number.isFinite(item['lod']) && item['lod'] > 0
          ? { lod: item['lod'] }
          : {}),
        ...(typeof item['loq'] === 'number' && Number.isFinite(item['loq']) && item['loq'] > 0
          ? { loq: item['loq'] }
          : {}),
        dataOrigin: 'unverified_legacy' as EntityDataOrigin,
      }),
    );
  }
  return Object.freeze(out);
}

function hydrateLegacyConditions(
  rawList: unknown,
  fallbackIso: string,
): readonly LicenseConditionItem[] {
  if (!Array.isArray(rawList)) return [];
  const out: LicenseConditionItem[] = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const item = rawList[i];
    if (!isPlainRecord(item)) continue;
    const id = typeof item['id'] === 'string' && item['id'].trim().length > 0 ? item['id'].trim() : `legacy-cond-${i + 1}`;
    const code = typeof item['code'] === 'string' && item['code'].trim().length > 0 ? item['code'].trim() : `COND-${i + 1}`;
    const rawPhase = typeof item['phase'] === 'string' ? item['phase'].trim().toUpperCase() : 'LO';
    const phase: LicensePhase = ALLOWED_PHASES.has(rawPhase as LicensePhase) ? (rawPhase as LicensePhase) : 'LO';
    const description =
      typeof item['description'] === 'string' && item['description'].trim().length > 0
        ? item['description'].trim()
        : 'Condicionante importada de chave legada';
    const dueAtIso =
      typeof item['dueAtIso'] === 'string' && item['dueAtIso'].trim().length > 0
        ? item['dueAtIso'].trim()
        : fallbackIso;
    const rawRatio = typeof item['completedRatio'] === 'number' && Number.isFinite(item['completedRatio'])
      ? Math.max(0, Math.min(1, item['completedRatio']))
      : 0;
    const clampGut = (v: unknown): 1 | 2 | 3 | 4 | 5 => {
      const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 3;
      if (n <= 1) return 1;
      if (n === 2) return 2;
      if (n === 3) return 3;
      if (n === 4) return 4;
      return 5;
    };
    out.push(
      Object.freeze({
        id,
        code,
        phase,
        description,
        dueAtIso,
        completedRatio: rawRatio,
        ...(typeof item['evidenceHash'] === 'string' && item['evidenceHash'].trim().length > 0
          ? { evidenceHash: item['evidenceHash'].trim() }
          : {}),
        gravity: clampGut(item['gravity']),
        urgency: clampGut(item['urgency']),
        tendency: clampGut(item['tendency']),
        dataOrigin: 'unverified_legacy' as EntityDataOrigin,
      }),
    );
  }
  return Object.freeze(out);
}

function hydrateLegacyGhgInputs(rawList: unknown): readonly GhgActivityInput[] {
  if (!Array.isArray(rawList)) return [];
  const out: GhgActivityInput[] = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const item = rawList[i];
    if (!isPlainRecord(item)) continue;
    const quantity = item['quantity'];
    const ef = item['emissionFactorKgCo2ePerUnit'];
    if (
      typeof quantity !== 'number' ||
      !Number.isFinite(quantity) ||
      quantity < 0 ||
      typeof ef !== 'number' ||
      !Number.isFinite(ef) ||
      ef < 0
    ) {
      continue;
    }
    const rawScope = item['scope'];
    const scope: 1 | 2 | 3 = rawScope === 1 || rawScope === 2 || rawScope === 3 ? rawScope : 1;
    out.push(
      Object.freeze({
        id: typeof item['id'] === 'string' && item['id'].trim().length > 0 ? item['id'].trim() : `legacy-ghg-${i + 1}`,
        scope,
        category:
          typeof item['category'] === 'string' && item['category'].trim().length > 0
            ? item['category'].trim()
            : 'Atividade legada',
        quantity,
        unit: typeof item['unit'] === 'string' && item['unit'].trim().length > 0 ? item['unit'].trim() : 'unit',
        emissionFactorKgCo2ePerUnit: ef,
        dataOrigin: 'unverified_legacy' as EntityDataOrigin,
      }),
    );
  }
  return Object.freeze(out);
}

function hydrateLegacyLcaInputs(rawList: unknown): readonly LcaStageInput[] {
  if (!Array.isArray(rawList)) return [];
  const out: LcaStageInput[] = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const item = rawList[i];
    if (!isPlainRecord(item)) continue;
    const massKg = item['massKg'];
    const gwp = item['gwpKgCo2ePerKg'];
    const water = item['waterLitersPerKg'];
    const energy = item['energyMjPerKg'];
    if (
      typeof massKg !== 'number' ||
      !Number.isFinite(massKg) ||
      massKg < 0 ||
      typeof gwp !== 'number' ||
      !Number.isFinite(gwp) ||
      typeof water !== 'number' ||
      !Number.isFinite(water) ||
      typeof energy !== 'number' ||
      !Number.isFinite(energy)
    ) {
      continue;
    }
    out.push(
      Object.freeze({
        stageName:
          typeof item['stageName'] === 'string' && item['stageName'].trim().length > 0
            ? item['stageName'].trim()
            : `Etapa legada ${i + 1}`,
        massKg,
        gwpKgCo2ePerKg: gwp,
        waterLitersPerKg: water,
        energyMjPerKg: energy,
        dataOrigin: 'unverified_legacy' as EntityDataOrigin,
      }),
    );
  }
  return Object.freeze(out);
}

function finalizeHydratedSnapshot(params: {
  readonly rawObj: Readonly<Record<string, unknown>>;
  readonly sourceFormat: string;
  readonly trustTier: LegacyTrustTier;
  readonly cryptographicSignatureVerifiable: boolean;
  readonly inputSha256Hex: string;
  readonly extraWarnings: readonly string[];
}): LegacyHydrationResult {
  const { rawObj, sourceFormat, trustTier, cryptographicSignatureVerifiable, inputSha256Hex } = params;
  const warnings: string[] = [...params.extraWarnings];

  const candidate =
    isPlainRecord(rawObj['snapshot'])
      ? rawObj['snapshot']
      : isPlainRecord(rawObj['payload']) && isPlainRecord(rawObj['payload']['snapshot'])
        ? rawObj['payload']['snapshot']
        : rawObj;

  const projectId =
    typeof candidate['projectId'] === 'string' && candidate['projectId'].trim().length > 0
      ? candidate['projectId'].trim()
      : '';
  const title =
    typeof candidate['title'] === 'string' && candidate['title'].trim().length > 0
      ? candidate['title'].trim()
      : '';
  if (projectId.length === 0 || title.length === 0) {
    return {
      ok: false,
      errorCode: 'LEGACY_PAYLOAD_SCHEMA_INVALID',
      errorMessage: 'Payload legado sem campos obrigatorios "projectId" e "title".',
    };
  }

  const crsEpsg =
    typeof candidate['crsEpsg'] === 'number' &&
    Number.isInteger(candidate['crsEpsg']) &&
    candidate['crsEpsg'] >= 1000 &&
    candidate['crsEpsg'] <= 99999
      ? candidate['crsEpsg']
      : 31983;
  if (candidate['crsEpsg'] !== crsEpsg) {
    warnings.push(
      `CRS EPSG ausente ou fora da faixa valida no payload legado; aplicado padrao EPSG:${crsEpsg} para revisao tecnica.`,
    );
  }

  const vertical: VerticalDomainId =
    typeof candidate['vertical'] === 'string' && candidate['vertical'].trim().length > 0
      ? (candidate['vertical'].trim() as VerticalDomainId)
      : 'contaminated_sites';

  const updatedAtIso =
    typeof candidate['updatedAtIso'] === 'string' && candidate['updatedAtIso'].trim().length > 0
      ? candidate['updatedAtIso'].trim()
      : typeof candidate['emittedAtIso'] === 'string' && candidate['emittedAtIso'].trim().length > 0
        ? candidate['emittedAtIso'].trim()
        : '2026-01-01T00:00:00Z';

  const elements = hydrateLegacyElements(candidate['elements'], sourceFormat, warnings);
  if (elements === null) {
    return {
      ok: false,
      errorCode: 'LEGACY_PAYLOAD_SCHEMA_INVALID',
      errorMessage: 'Lista "elements" do payload legado contem geometria ou identificadores invalidos.',
    };
  }

  const observations = hydrateLegacyObservations(candidate['observations'], updatedAtIso);
  if (observations === null) {
    return {
      ok: false,
      errorCode: 'LEGACY_PAYLOAD_SCHEMA_INVALID',
      errorMessage: 'Lista "observations" do payload legado contem concentracoes ou campos invalidos.',
    };
  }

  const conditions = hydrateLegacyConditions(candidate['conditions'], updatedAtIso);
  const ghgInputs = hydrateLegacyGhgInputs(candidate['ghgInputs']);
  const lcaInputs = hydrateLegacyLcaInputs(candidate['lcaInputs']);

  const layers = new Set<string>();
  for (const el of elements) {
    layers.add(el.partitionId);
  }
  const paramKeys = new Set<string>();
  for (const obs of observations) {
    paramKeys.add(obs.substanceKey);
  }

  const snapshot: TwinProjectSnapshot = Object.freeze({
    projectId,
    title,
    vertical,
    crsEpsg,
    updatedAtIso,
    epistemicClass: 'REAL_PROJECT_DRAFT',
    elements,
    observations,
    conditions,
    ghgInputs,
    lcaInputs,
  });

  warnings.push(
    `Migrado de ${sourceFormat}: ${elements.length} elemento(s), ${layers.size} camada(s), ${observations.length} observacao(oes), ${conditions.length} condicionante(s), ${ghgInputs.length} entrada(s) GEE e ${lcaInputs.length} etapa(s) ACV.`,
  );
  warnings.push(
    'Regra epistemica INV-ORIG-008: todos os itens hidratados foram marcados como dataOrigin="unverified_legacy" e exigem revisao tecnica (coordenadas, unidades, <LQ e ART/RT) antes de emitir selo ISO 14021.',
  );

  const auditSummary: LegacyHydrationAuditSummary = Object.freeze({
    sourceFormat,
    trustTier,
    cryptographicSignatureVerifiable,
    elementsCount: elements.length,
    layersCount: layers.size,
    observationsCount: observations.length,
    conditionsCount: conditions.length,
    ghgInputsCount: ghgInputs.length,
    lcaInputsCount: lcaInputs.length,
    preservedParameterKeys: Object.freeze([...paramKeys].sort()),
    inputSha256Hex,
    requiresTechnicalReviewBeforeIso14021: true,
  });

  return {
    ok: true,
    sourceFormat,
    snapshot,
    auditSummary,
    warnings: Object.freeze(warnings),
  };
}

export function hydrateLegacyEcbtPayloadToSnapshot(rawInput: string): LegacyHydrationResult {
  if (typeof rawInput !== 'string') {
    return {
      ok: false,
      errorCode: 'LEGACY_EMPTY_INPUT',
      errorMessage: 'Entrada invalida: informe texto de chave legada ou JSON .ecbt.',
    };
  }
  if (rawInput.length > MAX_LEGACY_INPUT_CHARS) {
    return {
      ok: false,
      errorCode: 'LEGACY_INPUT_TOO_LARGE',
      errorMessage: `Entrada legada excede o limite seguro de ${MAX_LEGACY_INPUT_CHARS.toLocaleString('en-US')} caracteres (${rawInput.length} recebidos).`,
    };
  }

  const withoutInvisible = rawInput.replace(INVISIBLE_KEY_CHARS_RE, '');
  const trimmed = withoutInvisible.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      errorCode: 'LEGACY_EMPTY_INPUT',
      errorMessage: 'Entrada vazia: cole uma chave ECO1..4, ECBT.A..C ou JSON .ecbt v2.',
    };
  }

  const inputSha256Hex = sha256HexSync(trimmed);

  // Path A: JSON (ecbt.container/2.0.0 or legacy JSON snapshot)
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsedRes = parseJsonSafeFailClosed(trimmed);
    if (!parsedRes.ok) {
      return parsedRes;
    }
    const obj = parsedRes.value;
    if (obj['containerSchema'] === 'ecbt.container/2.0.0') {
      const inspection = inspectPortableKey(trimmed);
      if (!inspection.ok) {
        return {
          ok: false,
          errorCode: 'LEGACY_KEY_STRUCTURE_INVALID',
          errorMessage: inspection.humanExplanation,
        };
      }
      const extraWarnings: string[] = [];
      if (!inspection.cryptographicSignatureVerifiable) {
        extraWarnings.push(
          'Conteiner ecbt.container/2.0.0 sem assinatura assimetrica verificada nesta importacao local.',
        );
      }
      return finalizeHydratedSnapshot({
        rawObj: obj,
        sourceFormat: 'ecbt.container/2.0.0',
        trustTier: inspection.trustTier,
        cryptographicSignatureVerifiable: inspection.cryptographicSignatureVerifiable,
        inputSha256Hex,
        extraWarnings,
      });
    }

    return finalizeHydratedSnapshot({
      rawObj: obj,
      sourceFormat: 'legacy_json_snapshot',
      trustTier: 'legacy_eco_unverified',
      cryptographicSignatureVerifiable: false,
      inputSha256Hex,
      extraWarnings: [
        'Snapshot JSON legado importado sem envelope criptografico ecbt.container/2.0.0.',
      ],
    });
  }

  // Compact transport whitespace (e.g. line-wrapped email/WhatsApp pastes) for token keys
  const compact = trimmed.replace(COMPACT_WS_RE, '');

  // Path B: Direct colon-prefixed legacy envelopes (ECO1:<b64>, ECO2:<b64>, ECO3:<b64>, ECO4:<b64>, ECBT.A:<b64>, ECBT.B:<b64>, ECBT.C:<b64>)
  const colonEcoMatch = COLON_ECO_RE.exec(compact);
  if (colonEcoMatch !== null) {
    const prefix = colonEcoMatch[1] ?? 'ECO1';
    const b64 = colonEcoMatch[2] ?? '';
    const structural = inspectPortableKey(`${prefix}-LEG-${b64.replace(/-/g, '~')}`);
    if (!structural.ok) {
      return {
        ok: false,
        errorCode: 'LEGACY_KEY_STRUCTURE_INVALID',
        errorMessage: structural.humanExplanation,
      };
    }
    const decodedRes = decodeBase64FlexibleToUtf8(b64);
    if (!decodedRes.ok) {
      return {
        ok: false,
        errorCode: decodedRes.tooLarge ? 'LEGACY_INPUT_TOO_LARGE' : 'LEGACY_INVALID_PAYLOAD_ENCODING',
        errorMessage: decodedRes.tooLarge
          ? `Payload decodificado da chave ${prefix} excede o limite seguro de ${MAX_LEGACY_DECODED_BYTES.toLocaleString('en-US')} bytes.`
          : `Payload base64 da chave ${prefix} esta truncado ou corrompido.`,
      };
    }
    const parsedRes = parseJsonSafeFailClosed(decodedRes.text);
    if (!parsedRes.ok) return parsedRes;
    return finalizeHydratedSnapshot({
      rawObj: parsedRes.value,
      sourceFormat: prefix,
      trustTier: structural.trustTier,
      cryptographicSignatureVerifiable: false,
      inputSha256Hex,
      extraWarnings: [
        `Chave portatil legada ${prefix} decodificada em modo retrocompativel (sem assinatura criptografica verificavel).`,
      ],
    });
  }

  const colonEcbtMatch = COLON_ECBT_DIRECT_RE.exec(compact);
  if (
    colonEcbtMatch !== null &&
    !CANONICAL_ECBT_PREFIX_RE.test(compact) &&
    !compact.endsWith('.TBCE')
  ) {
    const prefix = colonEcbtMatch[1] ?? 'ECBT.A';
    const b64 = colonEcbtMatch[2] ?? '';
    const decodedRes = decodeBase64FlexibleToUtf8(b64);
    if (!decodedRes.ok) {
      return {
        ok: false,
        errorCode: decodedRes.tooLarge ? 'LEGACY_INPUT_TOO_LARGE' : 'LEGACY_INVALID_PAYLOAD_ENCODING',
        errorMessage: decodedRes.tooLarge
          ? `Payload decodificado da chave ${prefix} excede o limite seguro de ${MAX_LEGACY_DECODED_BYTES.toLocaleString('en-US')} bytes.`
          : `Payload base64 da chave ${prefix} esta truncado ou corrompido.`,
      };
    }
    const parsedRes = parseJsonSafeFailClosed(decodedRes.text);
    if (!parsedRes.ok) return parsedRes;
    return finalizeHydratedSnapshot({
      rawObj: parsedRes.value,
      sourceFormat: prefix,
      trustTier: 'legacy_checksum_only',
      cryptographicSignatureVerifiable: false,
      inputSha256Hex,
      extraWarnings: [
        `Envelope legado ${prefix} hidratado sem bookend de assinatura criptografica.`,
      ],
    });
  }

  // Path C: Canonical hyphenated legacy keys validated through legacyKeyCodec.ts
  const inspection = inspectPortableKey(compact);
  if (!inspection.ok) {
    return {
      ok: false,
      errorCode: 'LEGACY_KEY_STRUCTURE_INVALID',
      errorMessage: inspection.humanExplanation,
    };
  }

  if (inspection.formatType === 'D') {
    return {
      ok: false,
      errorCode: 'LEGACY_ENCRYPTED_TYPE_D_UNSUPPORTED',
      errorMessage:
        'Chave cifrada ECBT.D requer material de chave simetrica e senha para decifragem AEAD; nao pode ser hidratada sem a senha.',
    };
  }

  const segments = compact.split('-');
  const formatType = inspection.formatType;
  const extraWarnings: string[] = [];
  let payloadSegment = '';
  let sourceFormat = String(formatType ?? inspection.formatFamily);

  if (formatType === 'ECO1') {
    if (segments.length !== 3) {
      return {
        ok: false,
        errorCode: 'LEGACY_KEY_STRUCTURE_INVALID',
        errorMessage: `Chave ECO1 requer 3 segmentos; encontrados ${segments.length}.`,
      };
    }
    payloadSegment = segments[2] ?? '';
    extraWarnings.push('Formato historico ECO1 sem checksum ou assinatura criptografica.');
  } else if (formatType === 'ECO2') {
    if (segments.length !== 4) {
      return {
        ok: false,
        errorCode: 'LEGACY_KEY_STRUCTURE_INVALID',
        errorMessage: `Chave ECO2 requer 4 segmentos; encontrados ${segments.length}.`,
      };
    }
    const epsgSeg = segments[2] ?? '';
    if (!ECO2_EPSG_SEG_RE.test(epsgSeg)) {
      return {
        ok: false,
        errorCode: 'LEGACY_KEY_STRUCTURE_INVALID',
        errorMessage: `Segmento CRS "${epsgSeg}" invalido para chave ECO2.`,
      };
    }
    payloadSegment = segments[3] ?? '';
    extraWarnings.push('Formato historico ECO2 sem assinatura criptografica verificavel.');
  } else if (formatType === 'ECO3') {
    if (segments.length !== 5) {
      return {
        ok: false,
        errorCode: 'LEGACY_KEY_STRUCTURE_INVALID',
        errorMessage: `Chave ECO3 requer 5 segmentos; encontrados ${segments.length}.`,
      };
    }
    const family = segments[1] ?? '';
    payloadSegment = segments[3] ?? '';
    const declaredCrc = (segments[4] ?? '').toLowerCase();
    const expectedCrc = computeCrc32Hex8(`ECO3:${family}:${payloadSegment}`);
    if (declaredCrc !== expectedCrc) {
      return {
        ok: false,
        errorCode: 'LEGACY_CHECKSUM_MISMATCH',
        errorMessage: `Checksum CRC-32 da chave ECO3 divergente (esperado ${expectedCrc}, recebido ${declaredCrc}).`,
      };
    }
    extraWarnings.push('Chave ECO3 validada apenas por CRC-32 (sem assinatura criptografica).');
  } else if (formatType === 'ECO4') {
    if (segments.length !== 6) {
      return {
        ok: false,
        errorCode: 'LEGACY_KEY_STRUCTURE_INVALID',
        errorMessage: `Chave ECO4 requer 6 segmentos; encontrados ${segments.length}.`,
      };
    }
    const family = segments[1] ?? '';
    payloadSegment = segments[4] ?? '';
    const declaredDigest16 = (segments[5] ?? '').toLowerCase();
    const expectedDigest16 = sha256HexSync(`ECO4:${family}:${payloadSegment}`).slice(0, 16);
    if (declaredDigest16 !== expectedDigest16) {
      return {
        ok: false,
        errorCode: 'LEGACY_CHECKSUM_MISMATCH',
        errorMessage: `Digest SHA-256 parcial da chave ECO4 divergente (esperado ${expectedDigest16}, recebido ${declaredDigest16}).`,
      };
    }
    extraWarnings.push('Chave ECO4 validada por digest SHA-256 parcial (sem assinatura assimetrica).');
  } else if (formatType === 'A') {
    sourceFormat = 'ECBT.A';
    const salt = segments[2] ?? '';
    const declaredCheck = (segments[3] ?? '').toLowerCase();
    payloadSegment = segments[4] ?? '';
    const expectedCheck = computeFnv1aHex8(`${salt}:${payloadSegment}`);
    if (declaredCheck !== expectedCheck) {
      return {
        ok: false,
        errorCode: 'LEGACY_CHECKSUM_MISMATCH',
        errorMessage: `Checksum da chave ECBT.A divergente (esperado ${expectedCheck}, recebido ${declaredCheck}).`,
      };
    }
    extraWarnings.push('Chave ECBT.A validada apenas por checksum FNV-1a (sem assinatura criptografica).');
  } else if (formatType === 'B') {
    sourceFormat = 'ECBT.B';
    const salt = segments[6] ?? '';
    const declaredCheck = (segments[7] ?? '').toLowerCase();
    payloadSegment = segments[8] ?? '';
    const expectedCheck = computeFnv1aHex8(`${salt}:${payloadSegment}`);
    if (declaredCheck !== expectedCheck) {
      return {
        ok: false,
        errorCode: 'LEGACY_CHECKSUM_MISMATCH',
        errorMessage: `Checksum da chave ECBT.B divergente (esperado ${expectedCheck}, recebido ${declaredCheck}).`,
      };
    }
    extraWarnings.push(
      inspection.cryptographicSignatureVerifiable
        ? 'Chave ECBT.B com assinatura estruturalmente integra, mas ainda nao verificada contra chave publica confiavel.'
        : 'Chave ECBT.B com assinatura truncada e nao verificavel criptograficamente.',
    );
  } else if (formatType === 'C') {
    sourceFormat = 'ECBT.C';
    const salt = segments[2] ?? '';
    const declaredCrc = (segments[3] ?? '').toLowerCase();
    payloadSegment = segments[4] ?? '';
    const expectedCrc = computeCrc32Hex8(`${salt}:${payloadSegment}`);
    if (declaredCrc !== expectedCrc) {
      return {
        ok: false,
        errorCode: 'LEGACY_CHECKSUM_MISMATCH',
        errorMessage: `Checksum CRC-32 da chave ECBT.C divergente (esperado ${expectedCrc}, recebido ${declaredCrc}).`,
      };
    }
    extraWarnings.push('Chave ECBT.C validada apenas por soma CRC-32 (sem assinatura criptografica).');
  } else {
    return {
      ok: false,
      errorCode: 'LEGACY_UNSUPPORTED_FORMAT',
      errorMessage: `Formato "${String(formatType)}" nao suportado para hidratacao legada.`,
    };
  }

  const decodedRes = decodeBase64FlexibleToUtf8(payloadSegment);
  if (!decodedRes.ok) {
    return {
      ok: false,
      errorCode: decodedRes.tooLarge ? 'LEGACY_INPUT_TOO_LARGE' : 'LEGACY_INVALID_PAYLOAD_ENCODING',
      errorMessage: decodedRes.tooLarge
        ? `Payload decodificado da chave ${sourceFormat} excede o limite seguro de ${MAX_LEGACY_DECODED_BYTES.toLocaleString('en-US')} bytes.`
        : `Segmento de dados da chave ${sourceFormat} nao e base64/UTF-8 valido.`,
    };
  }

  const parsedRes = parseJsonSafeFailClosed(decodedRes.text);
  if (!parsedRes.ok) {
    return parsedRes;
  }

  return finalizeHydratedSnapshot({
    rawObj: parsedRes.value,
    sourceFormat,
    trustTier: inspection.trustTier,
    cryptographicSignatureVerifiable: inspection.cryptographicSignatureVerifiable,
    inputSha256Hex,
    extraWarnings,
  });
}

// ============================================================================
// 5. Upload Merkle Custody Chain Builder (Triple Custody via ingestionMerkleChain)
// ============================================================================

export interface UploadCustodyFileInput {
  readonly fileName: string;
  readonly bytes: Uint8Array;
  readonly mimeType?: string;
  readonly sourceKind?: IngestionSourceKind;
  readonly capturedAtIso?: string;
  readonly status?: 'imported' | 'blocked' | 'error';
}

export interface UploadMerkleFileEntry {
  readonly artifactId: string;
  readonly sanitizedFileName: string;
  readonly byteLength: number;
  readonly mediaType: string;
  readonly capturedAtIso: string;
  readonly sha256Hex: string;
  readonly sha3_256Hex: string;
  readonly status: 'imported' | 'blocked' | 'error';
}

export interface UploadMerkleCustodyReceipt {
  readonly schemaVersion: 'ecbt.upload.merkle-receipt/1.0.0';
  readonly linkId: string;
  readonly sequenceNumber: number;
  readonly sealedAtIso: string;
  readonly previousRootSha256: string | null;
  readonly fileCount: number;
  readonly totalBytes: number;
  readonly rootSha256: string;
  readonly secondaryRootSha3_256: string;
  readonly chainSealSha256: string;
  readonly chainSealSha3_256: string;
  readonly entries: readonly UploadMerkleFileEntry[];
  readonly tripleCustodyLink: TripleIngestionCustodyLink;
}

export interface BuildUploadMerkleCustodyOptions {
  readonly projectId?: string;
  readonly crsEpsg?: number;
  readonly sealedAtIso?: string;
}

function normalizeIsoUtc(raw?: string): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(raw.trim())) {
    return raw.trim();
  }
  return new Date().toISOString();
}

function inferSourceKindForFile(fileName: string): IngestionSourceKind {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.xlsx')) {
    return 'lims_edd_direct';
  }
  return 'manual_spreadsheet_import';
}

export async function buildUploadMerkleCustodyReceipt(
  files: readonly UploadCustodyFileInput[],
  existingChain?: UploadMerkleCustodyReceipt | null,
  options?: BuildUploadMerkleCustodyOptions,
): Promise<UploadMerkleCustodyReceipt> {
  if (files.length === 0) {
    throw new Error('[IO_UPLOAD_MERKLE_EMPTY] Informe ao menos 1 arquivo para selar a cadeia Merkle.');
  }

  const sequenceNumber = (existingChain?.sequenceNumber ?? 0) + 1;
  const previousRootSha256 = existingChain?.rootSha256 ?? null;
  const sealedAtIso = normalizeIsoUtc(
    options?.sealedAtIso ?? files[0]?.capturedAtIso,
  );
  const projectSlug = sanitizeFileSlug(options?.projectId ?? 'workspace', 'workspace');
  const crsEpsg =
    options?.crsEpsg !== undefined &&
    Number.isInteger(options.crsEpsg) &&
    options.crsEpsg >= 1000 &&
    options.crsEpsg <= 99999
      ? options.crsEpsg
      : 31983;

  const rawArtifacts: RawArtifactInput[] = [];
  const columnMappings: {
    readonly sourceArtifactId: string;
    readonly sourceColumn: string;
    readonly targetField: string;
    readonly valueTransform: 'identity';
  }[] = [];

  for (let idx = 0; idx < files.length; idx += 1) {
    const file = files[idx];
    if (file === undefined) continue;
    const sanitizedName = sanitizeDownloadFilename(file.fileName);
    const artifactId = `upload-s${sequenceNumber}-f${idx + 1}-${sanitizeFileSlug(sanitizedName, 'file')}`;
    const capturedAtIso = normalizeIsoUtc(file.capturedAtIso ?? sealedAtIso);
    const mediaType = file.mimeType && file.mimeType.trim().length > 0
      ? file.mimeType.trim()
      : 'application/octet-stream';

    rawArtifacts.push({
      artifactId,
      sourceKind: file.sourceKind ?? inferSourceKindForFile(sanitizedName),
      capturedAtIso,
      content: file.bytes,
      mediaType,
      filename: sanitizedName,
    });
    columnMappings.push({
      sourceArtifactId: artifactId,
      sourceColumn: 'raw_payload',
      targetField: 'upload_custody_leaf',
      valueTransform: 'identity',
    });
  }

  // Compute raw artifact digests once via ingestionMerkleChain, then bind every file + predecessor into Merkle leaves
  const rawDigests = await Promise.all(rawArtifacts.map((art) => computeRawArtifactDigest(art)));

  const fileLeafRecords: Record<string, unknown>[] = [];
  const entries: UploadMerkleFileEntry[] = [];
  let totalBytes = 0;

  for (let idx = 0; idx < rawDigests.length; idx += 1) {
    const digest = rawDigests[idx];
    const src = files[idx];
    if (digest === undefined || src === undefined) continue;
    const sanitizedFileName = digest.filename ?? sanitizeDownloadFilename(src.fileName);
    const mediaType = digest.mediaType ?? 'application/octet-stream';
    const status = src.status ?? 'imported';
    totalBytes += digest.byteLength;

    entries.push(
      Object.freeze({
        artifactId: digest.artifactId,
        sanitizedFileName,
        byteLength: digest.byteLength,
        mediaType,
        capturedAtIso: digest.capturedAtIso,
        sha256Hex: digest.digests['sha-256'],
        sha3_256Hex: digest.digests['sha3-256'],
        status,
      }),
    );

    fileLeafRecords.push({
      sequenceNumber,
      previousRootSha256,
      artifactId: digest.artifactId,
      sanitizedFileName,
      byteLength: digest.byteLength,
      mediaType,
      capturedAtIso: digest.capturedAtIso,
      sha256Hex: digest.digests['sha-256'],
      sha3_256Hex: digest.digests['sha3-256'],
      status,
    });
  }

  const tripleCustodyLink = await buildTripleIngestionCustodyLink({
    linkId: `upload-${projectSlug}-seq-${sequenceNumber}`,
    sealedAtIso,
    rawArtifacts,
    mappingPlan: {
      planId: `intake-plan-${projectSlug}-s${sequenceNumber}`,
      planVersion: '1.0.0',
      createdAtIso: sealedAtIso,
      columnMappings,
      crsAndUnits: {
        sourceCrsEpsg: crsEpsg,
        targetCrsEpsg: crsEpsg,
        matrixUnitMap: {
          groundwater: 'ug/L',
          soil_industrial: 'mg/kg',
        },
      },
      datePolicy: {
        declaredFormat: 'ISO_8601_STRICT',
        timezone: 'UTC',
        allowAmbiguousDateGuessing: false,
        rejectMissingTimezoneForTimestamps: true,
      },
    },
    observations: fileLeafRecords,
  });

  return Object.freeze({
    schemaVersion: 'ecbt.upload.merkle-receipt/1.0.0',
    linkId: tripleCustodyLink.linkId,
    sequenceNumber,
    sealedAtIso,
    previousRootSha256,
    fileCount: entries.length,
    totalBytes,
    rootSha256: tripleCustodyLink.observationTree.rootSha256,
    secondaryRootSha3_256: tripleCustodyLink.observationTree.secondaryRootSha3_256,
    chainSealSha256: tripleCustodyLink.chainDigests['sha-256'],
    chainSealSha3_256: tripleCustodyLink.chainDigests['sha3-256'],
    entries: Object.freeze(entries),
    tripleCustodyLink,
  });
}

// ============================================================================
// 6. Real Binary GeoTIFF Header Inspector (Delegates to parseGeotiffBinaryHeader)
// ============================================================================

export const MAX_GEOTIFF_INSPECT_BYTES = 32 * 1024 * 1024;

export type GeotiffHeaderSummaryResult =
  | {
      readonly ok: true;
      readonly filename: string;
      readonly byteLength: number;
      readonly byteOrder: 'II' | 'MM';
      readonly endiannessLabel: 'Little-Endian (II)' | 'Big-Endian (MM)';
      readonly tiffVersion: 42 | 43;
      readonly format: 'TIFF_CLASSIC' | 'BIGTIFF';
      readonly isBigTiff: boolean;
      readonly ifdEntryCount: number;
      readonly imageWidth: number | null;
      readonly imageLength: number | null;
      readonly modelPixelScale: readonly [number, number, number] | null;
      readonly modelTiepoint: readonly number[] | null;
      readonly detectedEpsgCode: number | null;
      readonly derivedBoundingBox: BoundingBox2D | null;
      readonly hasGeoKeys: boolean;
      readonly isCompleteGeoTiff: boolean;
      readonly warnings: readonly string[];
      readonly summaryPtBr: string;
    }
  | {
      readonly ok: false;
      readonly filename: string;
      readonly byteLength: number;
      readonly errorCode:
        | 'BUFFER_TOO_SHORT'
        | 'BUFFER_TOO_LARGE'
        | 'INVALID_TIFF_BYTE_ORDER'
        | 'INVALID_TIFF_MAGIC'
        | 'INVALID_IFD_OFFSET';
      readonly errorMessage: string;
      readonly warnings: readonly string[];
    };

export function buildGeotiffHeaderSummaryFromBytes(
  filename: string,
  bytes: ArrayBuffer | Uint8Array,
): GeotiffHeaderSummaryResult {
  const safeName = sanitizeDownloadFilename(filename || 'arquivo.tif');
  const byteLength = bytes.byteLength;
  if (byteLength > MAX_GEOTIFF_INSPECT_BYTES) {
    return Object.freeze({
      ok: false,
      filename: safeName,
      byteLength,
      errorCode: 'BUFFER_TOO_LARGE',
      errorMessage: `Arquivo TIFF/GeoTIFF excede o limite seguro de 32 MB (${byteLength.toLocaleString('en-US')} bytes) para inspecao de cabecalho no navegador.`,
      warnings: Object.freeze([]),
    });
  }
  const uint8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const parsed = parseGeotiffBinaryHeader(uint8);

  if (!parsed.ok) {
    return Object.freeze({
      ok: false,
      filename: safeName,
      byteLength: uint8.byteLength,
      errorCode: parsed.errorCode,
      errorMessage: parsed.message,
      warnings: Object.freeze([]),
    });
  }

  const hasGeoKeys = parsed.geoKeyDirectory !== null && parsed.geoKeyDirectory.length >= 4;
  const warnings: string[] = [];

  if (!hasGeoKeys) {
    warnings.push(
      'Arquivo TIFF valido, mas sem GeoKeyDirectory (tag 34735 / EPSG embutido). Forneca um World File (.tfw) correspondente para georreferenciar.',
    );
  } else if (parsed.detectedEpsgCode === null) {
    warnings.push(
      'Tag GeoKeyDirectory (34735) presente, mas sem codigo EPSG projetado/geografico reconhecido (keys 3072/2048).',
    );
  }

  if (parsed.modelPixelScale === null || parsed.modelTiepoint === null) {
    warnings.push(
      'Tags espaciais ModelPixelScale (33550) e/ou ModelTiepoint (33922) ausentes: bounding box nao derivado diretamente do binario.',
    );
  }

  if (parsed.imageWidth === null || parsed.imageLength === null) {
    warnings.push(
      'Dimensoes de imagem (ImageWidth 256 / ImageLength 257) nao encontradas no primeiro IFD.',
    );
  }

  const endiannessLabel: 'Little-Endian (II)' | 'Big-Endian (MM)' =
    parsed.byteOrder === 'II' ? 'Little-Endian (II)' : 'Big-Endian (MM)';
  const dimText =
    parsed.imageWidth !== null && parsed.imageLength !== null
      ? `${parsed.imageWidth}x${parsed.imageLength} px`
      : 'dimensoes nao declaradas';
  const epsgText =
    parsed.detectedEpsgCode !== null ? `EPSG:${parsed.detectedEpsgCode}` : 'sem EPSG embutido';

  const summaryPtBr = `${safeName}: ${parsed.format} (${endiannessLabel}, versao ${parsed.magic}), ${dimText}, ${parsed.ifdEntryCount} entradas IFD, ${epsgText}.`;

  return Object.freeze({
    ok: true,
    filename: safeName,
    byteLength: uint8.byteLength,
    byteOrder: parsed.byteOrder,
    endiannessLabel,
    tiffVersion: parsed.magic,
    format: parsed.format,
    isBigTiff: parsed.isBigTiff,
    ifdEntryCount: parsed.ifdEntryCount,
    imageWidth: parsed.imageWidth,
    imageLength: parsed.imageLength,
    modelPixelScale: parsed.modelPixelScale,
    modelTiepoint: parsed.modelTiepoint,
    detectedEpsgCode: parsed.detectedEpsgCode,
    derivedBoundingBox: parsed.derivedBoundingBox,
    hasGeoKeys,
    isCompleteGeoTiff: hasGeoKeys && parsed.derivedBoundingBox !== null,
    warnings: Object.freeze(warnings),
    summaryPtBr,
  });
}
