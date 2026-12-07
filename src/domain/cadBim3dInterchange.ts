// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-040).

import type { TwinElement } from '../contracts/types.ts';

export type Vec3Tuple = readonly [number, number, number];
export type TriangleTuple = readonly [number, number, number];
export type LineSegment3D = readonly [Vec3Tuple, Vec3Tuple];
export type Tileset3dBoundingBox12 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface AxisAlignedBounds3D {
  readonly min: Vec3Tuple;
  readonly max: Vec3Tuple;
}

export interface InterchangeMeshEntity {
  readonly elementId: string;
  readonly name: string;
  readonly layer: string;
  readonly family: string;
  readonly vertices: readonly Vec3Tuple[];
  readonly triangles: readonly TriangleTuple[];
  readonly bounds: AxisAlignedBounds3D;
  readonly lines?: readonly LineSegment3D[];
  readonly points?: readonly Vec3Tuple[];
}

export interface InterchangeMeshEntityInput {
  readonly elementId: string;
  readonly name?: string;
  readonly layer?: string;
  readonly family?: string;
  readonly vertices: readonly Vec3Tuple[];
  readonly triangles: readonly TriangleTuple[];
  readonly bounds?: AxisAlignedBounds3D;
  readonly lines?: readonly LineSegment3D[];
  readonly points?: readonly Vec3Tuple[];
}

export type InterchangeDiagnosticSeverity = 'info' | 'warning' | 'error';

export type InterchangeDiagnosticCode =
  | 'OBJ_IMPLICIT_DEFAULT_OBJECT'
  | 'OBJ_MALFORMED_VERTEX'
  | 'OBJ_MALFORMED_FACE'
  | 'OBJ_OUT_OF_RANGE_VERTEX_INDEX'
  | 'DXF_MISSING_ENTITIES_SECTION'
  | 'DXF_MISSING_EOF'
  | 'DXF_MALFORMED_GROUP_CODE'
  | 'DXF_MALFORMED_COORDINATE'
  | 'DXF_UNSUPPORTED_ENTITY'
  | 'IFC_MISSING_HEADER'
  | 'IFC_MISSING_DATA_SECTION'
  | 'IFC_MALFORMED_ENTITY'
  | 'IFC_ENTITY_LIMIT_REACHED';

export interface InterchangeDiagnostic {
  readonly code: InterchangeDiagnosticCode;
  readonly severity: InterchangeDiagnosticSeverity;
  readonly message: string;
  readonly line?: number;
}

export type InterchangeErrorCode =
  | 'INTERCHANGE_EMPTY_ELEMENT_ID'
  | 'INTERCHANGE_NON_FINITE_COORDINATE'
  | 'INTERCHANGE_INVALID_TRIANGLE_INDEX'
  | 'INTERCHANGE_INVALID_TRANSFORM';

export class InterchangeError extends Error {
  readonly code: InterchangeErrorCode;

  constructor(code: InterchangeErrorCode, message: string) {
    super(message);
    this.name = 'InterchangeError';
    this.code = code;
  }
}

export interface ObjExportOptions {
  readonly precision?: number;
  readonly includeMetadataComments?: boolean;
}

export interface ObjParseResult {
  readonly entities: readonly InterchangeMeshEntity[];
  readonly diagnostics: readonly InterchangeDiagnostic[];
  readonly totalVertices: number;
  readonly totalTriangles: number;
}

export interface Dxf3DExportOptions {
  readonly precision?: number;
  readonly includeWireframeLines?: boolean;
}

export interface Dxf3DFacePrimitive {
  readonly type: '3DFACE';
  readonly elementId: string;
  readonly layer: string;
  readonly vertices:
    | readonly [Vec3Tuple, Vec3Tuple, Vec3Tuple]
    | readonly [Vec3Tuple, Vec3Tuple, Vec3Tuple, Vec3Tuple];
}

export interface Dxf3DLinePrimitive {
  readonly type: 'LINE';
  readonly elementId: string;
  readonly layer: string;
  readonly start: Vec3Tuple;
  readonly end: Vec3Tuple;
}

export interface Dxf3DPointPrimitive {
  readonly type: 'POINT';
  readonly elementId: string;
  readonly layer: string;
  readonly position: Vec3Tuple;
}

export type Dxf3DPrimitive = Dxf3DFacePrimitive | Dxf3DLinePrimitive | Dxf3DPointPrimitive;

export interface Dxf3DParseResult {
  readonly entities: readonly InterchangeMeshEntity[];
  readonly primitives: readonly Dxf3DPrimitive[];
  readonly diagnostics: readonly InterchangeDiagnostic[];
  readonly counts: {
    readonly faces3d: number;
    readonly lines: number;
    readonly points: number;
  };
}

export interface IfcStepParseOptions {
  readonly maxEntities?: number;
  readonly includeTypes?: readonly string[];
}

export interface IfcStepEntity {
  readonly stepId: number;
  readonly ifcType: string;
  readonly globalId: string;
  readonly hasValidGuidFormat: boolean;
  readonly elementId: string;
  readonly name: string;
  readonly description: string | null;
  readonly objectType: string | null;
  readonly tag: string | null;
  readonly predefinedType: string | null;
  readonly family: string;
}

export interface IfcStepParseResult {
  readonly schema: string | null;
  readonly entities: readonly IfcStepEntity[];
  readonly byType: Readonly<Record<string, number>>;
  readonly totalDataEntitiesScanned: number;
  readonly truncated: boolean;
  readonly diagnostics: readonly InterchangeDiagnostic[];
}

export interface Gltf20BuildOptions {
  readonly sceneName?: string;
  readonly generator?: string;
  readonly copyright?: string;
}

export interface Gltf20Buffer {
  readonly byteLength: number;
  readonly uri: string;
}

export interface Gltf20BufferView {
  readonly buffer: number;
  readonly byteOffset: number;
  readonly byteLength: number;
  readonly target: 34962 | 34963;
}

export interface Gltf20Accessor {
  readonly bufferView: number;
  readonly byteOffset: number;
  readonly componentType: 5125 | 5126;
  readonly count: number;
  readonly type: 'VEC3' | 'SCALAR';
  readonly min: readonly number[];
  readonly max: readonly number[];
}

export interface Gltf20MeshPrimitive {
  readonly attributes: {
    readonly POSITION: number;
  };
  readonly indices?: number;
  readonly mode: 0 | 4;
}

export interface Gltf20Mesh {
  readonly name: string;
  readonly primitives: readonly Gltf20MeshPrimitive[];
  readonly extras: {
    readonly elementId: string;
  };
}

export interface Gltf20Node {
  readonly name: string;
  readonly mesh?: number;
  readonly extras: {
    readonly elementId: string;
    readonly layer: string;
    readonly family: string;
  };
}

export interface Gltf20Scene {
  readonly name: string;
  readonly nodes: readonly number[];
}

export interface Gltf20Asset {
  readonly version: '2.0';
  readonly generator: string;
  readonly copyright?: string;
}

export interface Gltf20Document {
  readonly asset: Gltf20Asset;
  readonly scene: number;
  readonly scenes: readonly Gltf20Scene[];
  readonly nodes: readonly Gltf20Node[];
  readonly meshes: readonly Gltf20Mesh[];
  readonly accessors: readonly Gltf20Accessor[];
  readonly bufferViews: readonly Gltf20BufferView[];
  readonly buffers: readonly Gltf20Buffer[];
}

export interface UsdaExportOptions {
  readonly rootPrimName?: string;
  readonly upAxis?: 'Y' | 'Z';
  readonly metersPerUnit?: number;
  readonly precision?: number;
}

export interface Tileset3dBuildOptions {
  readonly tilesetVersion?: string;
  readonly generator?: string;
  readonly refine?: 'ADD' | 'REPLACE';
  readonly rootGeometricError?: number;
  readonly rootContentUri?: string;
  readonly contentUriPrefix?: string;
  readonly rootTransform?: readonly number[];
}

export interface Tileset3dTile {
  readonly boundingVolume: {
    readonly box: Tileset3dBoundingBox12;
  };
  readonly geometricError: number;
  readonly refine?: 'ADD' | 'REPLACE';
  readonly transform?: readonly number[];
  readonly content?: {
    readonly uri: string;
  };
  readonly children?: readonly Tileset3dTile[];
  readonly extras?: {
    readonly elementId: string;
    readonly name: string;
    readonly layer: string;
    readonly family: string;
  };
}

export interface Tileset3dAsset {
  readonly version: '1.1';
  readonly generator: string;
  readonly tilesetVersion?: string;
}

export interface Tileset3dDocument {
  readonly asset: Tileset3dAsset;
  readonly geometricError: number;
  readonly root: Tileset3dTile;
}

interface MutableInterchangeMeshEntity {
  elementId: string;
  name: string;
  layer: string;
  family: string;
  vertices: readonly Vec3Tuple[];
  triangles: readonly TriangleTuple[];
  bounds: AxisAlignedBounds3D;
  lines?: readonly LineSegment3D[];
  points?: readonly Vec3Tuple[];
}

interface MutableGltf20Node {
  name: string;
  mesh?: number;
  extras: {
    readonly elementId: string;
    readonly layer: string;
    readonly family: string;
  };
}

interface MutableTileset3dTile {
  boundingVolume: {
    readonly box: Tileset3dBoundingBox12;
  };
  geometricError: number;
  refine?: 'ADD' | 'REPLACE';
  transform?: readonly number[];
  content?: {
    readonly uri: string;
  };
  children?: readonly Tileset3dTile[];
  extras?: {
    readonly elementId: string;
    readonly name: string;
    readonly layer: string;
    readonly family: string;
  };
}

const DEFAULT_GENERATOR = 'ecbyts-zero-at040';
const DEFAULT_PRECISION = 6;
const DXF_POINT_EPSILON = 1e-12;
const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function assertFiniteVec3(point: Vec3Tuple, context: string): Vec3Tuple {
  const [x, y, z] = point;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    throw new InterchangeError(
      'INTERCHANGE_NON_FINITE_COORDINATE',
      `Non-finite 3D coordinate in ${context}: [${String(x)}, ${String(y)}, ${String(z)}]`,
    );
  }
  return [normalizeZero(x), normalizeZero(y), normalizeZero(z)];
}

function validateEntityGeometry(
  entity: Pick<InterchangeMeshEntity, 'elementId' | 'vertices' | 'triangles' | 'lines' | 'points'>,
): void {
  if (entity.elementId.trim().length === 0) {
    throw new InterchangeError('INTERCHANGE_EMPTY_ELEMENT_ID', 'Entity elementId must be a non-empty string.');
  }
  for (let i = 0; i < entity.vertices.length; i += 1) {
    const vertex = entity.vertices[i];
    if (vertex !== undefined) {
      assertFiniteVec3(vertex, `${entity.elementId}.vertices[${String(i)}]`);
    }
  }
  const vertexCount = entity.vertices.length;
  for (let i = 0; i < entity.triangles.length; i += 1) {
    const tri = entity.triangles[i];
    if (tri === undefined) {
      continue;
    }
    const [a, b, c] = tri;
    if (
      !Number.isInteger(a) ||
      !Number.isInteger(b) ||
      !Number.isInteger(c) ||
      a < 0 ||
      b < 0 ||
      c < 0 ||
      a >= vertexCount ||
      b >= vertexCount ||
      c >= vertexCount
    ) {
      throw new InterchangeError(
        'INTERCHANGE_INVALID_TRIANGLE_INDEX',
        `Triangle ${String(i)} in entity "${entity.elementId}" has out-of-range index [${String(a)}, ${String(b)}, ${String(c)}] for ${String(vertexCount)} vertices.`,
      );
    }
  }
  if (entity.lines !== undefined) {
    for (let i = 0; i < entity.lines.length; i += 1) {
      const seg = entity.lines[i];
      if (seg !== undefined) {
        assertFiniteVec3(seg[0], `${entity.elementId}.lines[${String(i)}][0]`);
        assertFiniteVec3(seg[1], `${entity.elementId}.lines[${String(i)}][1]`);
      }
    }
  }
  if (entity.points !== undefined) {
    for (let i = 0; i < entity.points.length; i += 1) {
      const pt = entity.points[i];
      if (pt !== undefined) {
        assertFiniteVec3(pt, `${entity.elementId}.points[${String(i)}]`);
      }
    }
  }
}

function formatNumber(value: number, precision: number): string {
  if (!Number.isFinite(value)) {
    throw new InterchangeError('INTERCHANGE_NON_FINITE_COORDINATE', `Cannot format non-finite number: ${String(value)}`);
  }
  const clampedPrecision = Math.max(0, Math.min(12, Math.trunc(precision)));
  const fixed = value.toFixed(clampedPrecision);
  const trimmed = fixed.replace(/(\.\d*?[1-9])0+$/u, '$1').replace(/\.0+$/u, '');
  return trimmed === '-0' ? '0' : trimmed;
}

function sanitizeInlineCommentValue(value: string): string {
  return value.replace(/[\r\n]+/gu, ' ').trim();
}

function pointsNearlyEqual(a: Vec3Tuple, b: Vec3Tuple): boolean {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return dx * dx + dy * dy + dz * dz <= DXF_POINT_EPSILON * DXF_POINT_EPSILON;
}

function encodeUint8ArrayToBase64(bytes: Uint8Array): string {
  const chunks: string[] = [];
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i] ?? 0;
    const hasB1 = i + 1 < len;
    const hasB2 = i + 2 < len;
    const b1 = hasB1 ? (bytes[i + 1] ?? 0) : 0;
    const b2 = hasB2 ? (bytes[i + 2] ?? 0) : 0;

    const c0 = BASE64_ALPHABET.charAt(b0 >> 2);
    const c1 = BASE64_ALPHABET.charAt(((b0 & 0x03) << 4) | (b1 >> 4));
    const c2 = hasB1 ? BASE64_ALPHABET.charAt(((b1 & 0x0f) << 2) | (b2 >> 6)) : '=';
    const c3 = hasB2 ? BASE64_ALPHABET.charAt(b2 & 0x3f) : '=';
    chunks.push(c0 + c1 + c2 + c3);
  }
  return chunks.join('');
}

function escapeUsdaString(raw: string): string {
  return raw
    .replace(/\\/gu, '\\\\')
    .replace(/"/gu, '\\"')
    .replace(/\r/gu, '\\r')
    .replace(/\n/gu, '\\n')
    .replace(/\t/gu, '\\t');
}

export function computeBoundsFromVertices(vertices: readonly Vec3Tuple[]): AxisAlignedBounds3D {
  if (vertices.length === 0) {
    return { min: [0, 0, 0], max: [0, 0, 0] };
  }
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < vertices.length; i += 1) {
    const vertex = vertices[i];
    if (vertex === undefined) {
      continue;
    }
    const [x, y, z] = assertFiniteVec3(vertex, `vertices[${String(i)}]`);
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }

  return {
    min: [normalizeZero(minX), normalizeZero(minY), normalizeZero(minZ)],
    max: [normalizeZero(maxX), normalizeZero(maxY), normalizeZero(maxZ)],
  };
}

export function mergeBounds3D(boundsList: readonly AxisAlignedBounds3D[]): AxisAlignedBounds3D {
  if (boundsList.length === 0) {
    return { min: [0, 0, 0], max: [0, 0, 0] };
  }
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < boundsList.length; i += 1) {
    const item = boundsList[i];
    if (item === undefined) {
      continue;
    }
    const [ix0, iy0, iz0] = assertFiniteVec3(item.min, `boundsList[${String(i)}].min`);
    const [ix1, iy1, iz1] = assertFiniteVec3(item.max, `boundsList[${String(i)}].max`);
    if (ix0 < minX) minX = ix0;
    if (iy0 < minY) minY = iy0;
    if (iz0 < minZ) minZ = iz0;
    if (ix1 > maxX) maxX = ix1;
    if (iy1 > maxY) maxY = iy1;
    if (iz1 > maxZ) maxZ = iz1;
  }

  return {
    min: [normalizeZero(minX), normalizeZero(minY), normalizeZero(minZ)],
    max: [normalizeZero(maxX), normalizeZero(maxY), normalizeZero(maxZ)],
  };
}

function collectEntityBounds(entity: InterchangeMeshEntity): AxisAlignedBounds3D {
  const allPoints: Vec3Tuple[] = [];
  for (const v of entity.vertices) {
    allPoints.push(v);
  }
  if (entity.lines !== undefined) {
    for (const [start, end] of entity.lines) {
      allPoints.push(start, end);
    }
  }
  if (entity.points !== undefined) {
    for (const pt of entity.points) {
      allPoints.push(pt);
    }
  }
  if (allPoints.length > 0) {
    return computeBoundsFromVertices(allPoints);
  }
  return {
    min: assertFiniteVec3(entity.bounds.min, `${entity.elementId}.bounds.min`),
    max: assertFiniteVec3(entity.bounds.max, `${entity.elementId}.bounds.max`),
  };
}

export function createInterchangeMeshEntity(input: InterchangeMeshEntityInput): InterchangeMeshEntity {
  validateEntityGeometry(input);
  const allPoints: Vec3Tuple[] = [...input.vertices];
  if (input.lines !== undefined) {
    for (const [start, end] of input.lines) {
      allPoints.push(start, end);
    }
  }
  if (input.points !== undefined) {
    for (const pt of input.points) {
      allPoints.push(pt);
    }
  }
  const computedBounds =
    input.bounds !== undefined
      ? {
          min: assertFiniteVec3(input.bounds.min, `${input.elementId}.bounds.min`),
          max: assertFiniteVec3(input.bounds.max, `${input.elementId}.bounds.max`),
        }
      : computeBoundsFromVertices(allPoints);

  const entity: MutableInterchangeMeshEntity = {
    elementId: input.elementId,
    name: input.name ?? input.elementId,
    layer: input.layer ?? 'default',
    family: input.family ?? 'generic_mesh',
    vertices: input.vertices.map((v) => assertFiniteVec3(v, `${input.elementId}.vertex`)),
    triangles: input.triangles.map((t) => [t[0], t[1], t[2]] as const),
    bounds: computedBounds,
  };
  if (input.lines !== undefined) {
    entity.lines = input.lines;
  }
  if (input.points !== undefined) {
    entity.points = input.points;
  }
  return entity;
}

export function twinElementToInterchangeEntity(element: TwinElement): InterchangeMeshEntity {
  const halfW = Math.abs(element.dimensions.width) / 2;
  const halfD = Math.abs(element.dimensions.depth) / 2;
  const height = Math.abs(element.dimensions.height);

  const x0 = normalizeZero(element.position.x - halfW);
  const x1 = normalizeZero(element.position.x + halfW);
  const y0 = normalizeZero(element.position.y - halfD);
  const y1 = normalizeZero(element.position.y + halfD);
  const z0 = normalizeZero(element.position.z);
  const z1 = normalizeZero(element.position.z + height);

  const vertices: readonly Vec3Tuple[] = [
    [x0, y0, z0],
    [x1, y0, z0],
    [x1, y1, z0],
    [x0, y1, z0],
    [x0, y0, z1],
    [x1, y0, z1],
    [x1, y1, z1],
    [x0, y1, z1],
  ];

  // 12 outward-facing CCW triangles for the axis-aligned hexahedron
  const triangles: readonly TriangleTuple[] = [
    [0, 2, 1],
    [0, 3, 2],
    [4, 5, 6],
    [4, 6, 7],
    [0, 1, 5],
    [0, 5, 4],
    [2, 3, 7],
    [2, 7, 6],
    [1, 2, 6],
    [1, 6, 5],
    [3, 0, 4],
    [3, 4, 7],
  ];

  return createInterchangeMeshEntity({
    elementId: element.id,
    name: element.label,
    layer: element.partitionId,
    family: element.family,
    vertices,
    triangles,
  });
}

// ============================================================================
// 1. Wavefront OBJ Codec (exportEntitiesToObj + parseObjToEntities)
// ============================================================================

export function exportEntitiesToObj(
  entities: readonly InterchangeMeshEntity[],
  options?: ObjExportOptions,
): string {
  const precision = options?.precision ?? DEFAULT_PRECISION;
  const includeMetadataComments = options?.includeMetadataComments ?? true;

  const lines: string[] = ['# ecbyts-zero Wavefront OBJ v1'];
  let globalVertexOffset = 1;

  for (const entity of entities) {
    validateEntityGeometry(entity);
    lines.push(`o ${sanitizeInlineCommentValue(entity.elementId)}`);
    if (includeMetadataComments) {
      lines.push(`# ecbyts:elementId=${sanitizeInlineCommentValue(entity.elementId)}`);
      lines.push(`# ecbyts:name=${sanitizeInlineCommentValue(entity.name)}`);
      lines.push(`# ecbyts:layer=${sanitizeInlineCommentValue(entity.layer)}`);
      lines.push(`# ecbyts:family=${sanitizeInlineCommentValue(entity.family)}`);
    }
    for (const [x, y, z] of entity.vertices) {
      lines.push(`v ${formatNumber(x, precision)} ${formatNumber(y, precision)} ${formatNumber(z, precision)}`);
    }
    for (const [a, b, c] of entity.triangles) {
      lines.push(
        `f ${String(globalVertexOffset + a)} ${String(globalVertexOffset + b)} ${String(globalVertexOffset + c)}`,
      );
    }
    globalVertexOffset += entity.vertices.length;
  }

  return `${lines.join('\n')}\n`;
}

interface ObjEntityBuilder {
  elementId: string;
  name: string;
  layer: string;
  family: string;
  explicit: boolean;
  declaredGlobalIndices: number[];
  globalTriangles: TriangleTuple[];
}

function createObjBuilder(elementId: string, explicit: boolean, initialLayer?: string): ObjEntityBuilder {
  return {
    elementId,
    name: elementId,
    layer: initialLayer ?? 'default',
    family: 'cad_mesh',
    explicit,
    declaredGlobalIndices: [],
    globalTriangles: [],
  };
}

export function parseObjToEntities(objText: string): ObjParseResult {
  const rawLines = objText.split(/\r?\n/u);
  const globalVertices: Vec3Tuple[] = [];
  const diagnostics: InterchangeDiagnostic[] = [];
  const builders: ObjEntityBuilder[] = [];
  let activeBuilder: ObjEntityBuilder | null = null;
  let hasSeenExplicitObject = false;

  let pendingLine = '';
  let pendingStartLineNumber = 1;

  for (let lineIdx = 0; lineIdx < rawLines.length; lineIdx += 1) {
    const rawLine = rawLines[lineIdx] ?? '';
    const lineNumber = pendingLine.length > 0 ? pendingStartLineNumber : lineIdx + 1;

    if (rawLine.endsWith('\\') && !rawLine.trimStart().startsWith('#')) {
      if (pendingLine.length === 0) {
        pendingStartLineNumber = lineIdx + 1;
      }
      pendingLine += `${rawLine.slice(0, -1)} `;
      continue;
    }

    const fullLine = pendingLine.length > 0 ? pendingLine + rawLine : rawLine;
    pendingLine = '';

    const trimmed = fullLine.trim();
    if (trimmed.length === 0) {
      continue;
    }

    if (trimmed.startsWith('#')) {
      if (activeBuilder !== null && trimmed.startsWith('# ecbyts:')) {
        const meta = trimmed.slice('# ecbyts:'.length);
        const eqIdx = meta.indexOf('=');
        if (eqIdx > 0) {
          const key = meta.slice(0, eqIdx).trim();
          const val = meta.slice(eqIdx + 1).trim();
          if (val.length > 0) {
            if (key === 'elementId') activeBuilder.elementId = val;
            else if (key === 'name') activeBuilder.name = val;
            else if (key === 'layer') activeBuilder.layer = val;
            else if (key === 'family') activeBuilder.family = val;
          }
        }
      }
      continue;
    }

    const hashIdx = trimmed.indexOf('#');
    const cleanLine = (hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed).trim();
    if (cleanLine.length === 0) {
      continue;
    }

    const tokens = cleanLine.split(/\s+/u);
    const keyword = tokens[0];
    if (keyword === undefined) {
      continue;
    }

    if (keyword === 'o') {
      const rest = cleanLine.slice(1).trim();
      const elementId = rest.length > 0 ? rest : `object_${String(builders.length + 1)}`;
      hasSeenExplicitObject = true;
      const created = createObjBuilder(elementId, true);
      builders.push(created);
      activeBuilder = created;
      continue;
    }

    if (keyword === 'g') {
      const rest = cleanLine.slice(1).trim();
      if (rest.length > 0) {
        if (!hasSeenExplicitObject) {
          const created = createObjBuilder(rest, true, rest);
          builders.push(created);
          activeBuilder = created;
        } else if (activeBuilder !== null) {
          activeBuilder.layer = rest;
        }
      }
      continue;
    }

    if (keyword === 'v') {
      const x = Number(tokens[1]);
      const y = Number(tokens[2]);
      const z = Number(tokens[3]);
      if (tokens.length < 4 || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        diagnostics.push({
          code: 'OBJ_MALFORMED_VERTEX',
          severity: 'warning',
          message: `Malformed OBJ vertex directive on line ${String(lineNumber)}: "${cleanLine}"`,
          line: lineNumber,
        });
        continue;
      }
      globalVertices.push([normalizeZero(x), normalizeZero(y), normalizeZero(z)]);
      const globalVertexIndex = globalVertices.length - 1;
      if (activeBuilder !== null) {
        activeBuilder.declaredGlobalIndices.push(globalVertexIndex);
      }
      continue;
    }

    if (keyword === 'f') {
      if (tokens.length < 4) {
        diagnostics.push({
          code: 'OBJ_MALFORMED_FACE',
          severity: 'warning',
          message: `OBJ face on line ${String(lineNumber)} requires at least 3 vertices.`,
          line: lineNumber,
        });
        continue;
      }

      if (activeBuilder === null) {
        diagnostics.push({
          code: 'OBJ_IMPLICIT_DEFAULT_OBJECT',
          severity: 'info',
          message: `OBJ face encountered before any "o" or "g" declaration on line ${String(lineNumber)}; assigned to "default".`,
          line: lineNumber,
        });
        const created = createObjBuilder('default', false);
        builders.push(created);
        activeBuilder = created;
      }

      const polygonIndices: number[] = [];
      let faceValid = true;

      for (let t = 1; t < tokens.length; t += 1) {
        const token = tokens[t];
        if (token === undefined) {
          continue;
        }
        const slashIdx = token.indexOf('/');
        const vertexPart = slashIdx >= 0 ? token.slice(0, slashIdx) : token;
        if (!/^[+-]?\d+$/u.test(vertexPart)) {
          diagnostics.push({
            code: 'OBJ_MALFORMED_FACE',
            severity: 'warning',
            message: `Invalid OBJ face vertex token "${token}" on line ${String(lineNumber)}.`,
            line: lineNumber,
          });
          faceValid = false;
          break;
        }
        const rawIndex = Number.parseInt(vertexPart, 10);
        if (rawIndex === 0) {
          diagnostics.push({
            code: 'OBJ_OUT_OF_RANGE_VERTEX_INDEX',
            severity: 'error',
            message: `OBJ vertex index 0 is invalid (1-indexed format) on line ${String(lineNumber)}.`,
            line: lineNumber,
          });
          faceValid = false;
          break;
        }
        const resolved = rawIndex > 0 ? rawIndex - 1 : globalVertices.length + rawIndex;
        if (resolved < 0 || resolved >= globalVertices.length) {
          diagnostics.push({
            code: 'OBJ_OUT_OF_RANGE_VERTEX_INDEX',
            severity: 'error',
            message: `OBJ vertex index ${String(rawIndex)} out of range [1..${String(globalVertices.length)}] on line ${String(lineNumber)}.`,
            line: lineNumber,
          });
          faceValid = false;
          break;
        }
        polygonIndices.push(resolved);
      }

      if (faceValid && polygonIndices.length >= 3) {
        const anchor = polygonIndices[0];
        if (anchor !== undefined) {
          for (let k = 1; k < polygonIndices.length - 1; k += 1) {
            const p1 = polygonIndices[k];
            const p2 = polygonIndices[k + 1];
            if (p1 !== undefined && p2 !== undefined) {
              activeBuilder.globalTriangles.push([anchor, p1, p2]);
            }
          }
        }
      }
    }
  }

  const entities: InterchangeMeshEntity[] = [];
  let totalVertices = 0;
  let totalTriangles = 0;

  for (const builder of builders) {
    if (!builder.explicit && builder.globalTriangles.length === 0) {
      continue;
    }

    const localVertices: Vec3Tuple[] = [];
    const globalToLocal = new Map<number, number>();

    const ensureLocalIndex = (globalIdx: number): number => {
      const existing = globalToLocal.get(globalIdx);
      if (existing !== undefined) {
        return existing;
      }
      const vertex = globalVertices[globalIdx];
      if (vertex === undefined) {
        throw new InterchangeError(
          'INTERCHANGE_INVALID_TRIANGLE_INDEX',
          `Unresolved global vertex index ${String(globalIdx)} in OBJ entity "${builder.elementId}".`,
        );
      }
      const localIdx = localVertices.length;
      localVertices.push(vertex);
      globalToLocal.set(globalIdx, localIdx);
      return localIdx;
    };

    for (const declaredIdx of builder.declaredGlobalIndices) {
      ensureLocalIndex(declaredIdx);
    }

    const localTriangles: TriangleTuple[] = [];
    for (const [g0, g1, g2] of builder.globalTriangles) {
      localTriangles.push([ensureLocalIndex(g0), ensureLocalIndex(g1), ensureLocalIndex(g2)]);
    }

    const bounds = computeBoundsFromVertices(localVertices);
    entities.push({
      elementId: builder.elementId,
      name: builder.name,
      layer: builder.layer,
      family: builder.family,
      vertices: localVertices,
      triangles: localTriangles,
      bounds,
    });
    totalVertices += localVertices.length;
    totalTriangles += localTriangles.length;
  }

  return {
    entities,
    diagnostics,
    totalVertices,
    totalTriangles,
  };
}

// ============================================================================
// 2. DXF 3D Codec (exportEntitiesToDxf3D + parseDxf3DEntities)
// ============================================================================

export function exportEntitiesToDxf3D(
  entities: readonly InterchangeMeshEntity[],
  options?: Dxf3DExportOptions,
): string {
  const precision = options?.precision ?? DEFAULT_PRECISION;
  const includeWireframeLines = options?.includeWireframeLines ?? false;

  const out: string[] = ['0', 'SECTION', '2', 'ENTITIES'];

  const emitLine = (layer: string, start: Vec3Tuple, end: Vec3Tuple): void => {
    out.push(
      '0',
      'LINE',
      '8',
      layer,
      '10',
      formatNumber(start[0], precision),
      '20',
      formatNumber(start[1], precision),
      '30',
      formatNumber(start[2], precision),
      '11',
      formatNumber(end[0], precision),
      '21',
      formatNumber(end[1], precision),
      '31',
      formatNumber(end[2], precision),
    );
  };

  const emitPoint = (layer: string, pt: Vec3Tuple): void => {
    out.push(
      '0',
      'POINT',
      '8',
      layer,
      '10',
      formatNumber(pt[0], precision),
      '20',
      formatNumber(pt[1], precision),
      '30',
      formatNumber(pt[2], precision),
    );
  };

  for (const entity of entities) {
    validateEntityGeometry(entity);
    const layer = sanitizeInlineCommentValue(entity.elementId);
    let emittedAny = false;

    for (const [a, b, c] of entity.triangles) {
      const v0 = entity.vertices[a];
      const v1 = entity.vertices[b];
      const v2 = entity.vertices[c];
      if (v0 === undefined || v1 === undefined || v2 === undefined) {
        continue;
      }
      out.push(
        '0',
        '3DFACE',
        '8',
        layer,
        '10',
        formatNumber(v0[0], precision),
        '20',
        formatNumber(v0[1], precision),
        '30',
        formatNumber(v0[2], precision),
        '11',
        formatNumber(v1[0], precision),
        '21',
        formatNumber(v1[1], precision),
        '31',
        formatNumber(v1[2], precision),
        '12',
        formatNumber(v2[0], precision),
        '22',
        formatNumber(v2[1], precision),
        '32',
        formatNumber(v2[2], precision),
        '13',
        formatNumber(v2[0], precision),
        '23',
        formatNumber(v2[1], precision),
        '33',
        formatNumber(v2[2], precision),
      );
      emittedAny = true;
    }

    if (includeWireframeLines && entity.triangles.length > 0) {
      const seenEdges = new Set<string>();
      for (const [a, b, c] of entity.triangles) {
        const edgePairs: readonly (readonly [number, number])[] = [
          [a, b],
          [b, c],
          [c, a],
        ];
        for (const [u, v] of edgePairs) {
          const lo = u < v ? u : v;
          const hi = u < v ? v : u;
          const key = `${String(lo)}:${String(hi)}`;
          if (seenEdges.has(key)) {
            continue;
          }
          seenEdges.add(key);
          const p0 = entity.vertices[lo];
          const p1 = entity.vertices[hi];
          if (p0 !== undefined && p1 !== undefined) {
            emitLine(layer, p0, p1);
          }
        }
      }
    }

    if (entity.lines !== undefined) {
      for (const [start, end] of entity.lines) {
        emitLine(layer, start, end);
        emittedAny = true;
      }
    }

    if (entity.points !== undefined) {
      for (const pt of entity.points) {
        emitPoint(layer, pt);
        emittedAny = true;
      }
    }

    if (!emittedAny && entity.vertices.length > 0) {
      if (entity.vertices.length === 2) {
        const p0 = entity.vertices[0];
        const p1 = entity.vertices[1];
        if (p0 !== undefined && p1 !== undefined) {
          emitLine(layer, p0, p1);
        }
      } else {
        for (const pt of entity.vertices) {
          emitPoint(layer, pt);
        }
      }
    }
  }

  out.push('0', 'ENDSEC', '0', 'EOF');
  return `${out.join('\n')}\n`;
}

interface PendingDxfRecord {
  readonly type: '3DFACE' | 'LINE' | 'POINT';
  layer: string;
  readonly coords: Map<number, number>;
}

interface DxfEntityAccumulator {
  readonly layer: string;
  readonly vertices: Vec3Tuple[];
  readonly vertexLookup: Map<string, number>;
  readonly triangles: TriangleTuple[];
  readonly lines: LineSegment3D[];
  readonly points: Vec3Tuple[];
}

export function parseDxf3DEntities(dxfText: string): Dxf3DParseResult {
  const rawLines = dxfText.split(/\r?\n/u);
  while (rawLines.length > 0 && (rawLines[rawLines.length - 1] ?? '').trim().length === 0) {
    rawLines.pop();
  }

  const diagnostics: InterchangeDiagnostic[] = [];
  const primitives: Dxf3DPrimitive[] = [];
  const entityMap = new Map<string, DxfEntityAccumulator>();
  const counts = { faces3d: 0, lines: 0, points: 0 };

  const getAccumulator = (layer: string): DxfEntityAccumulator => {
    const existing = entityMap.get(layer);
    if (existing !== undefined) {
      return existing;
    }
    const created: DxfEntityAccumulator = {
      layer,
      vertices: [],
      vertexLookup: new Map<string, number>(),
      triangles: [],
      lines: [],
      points: [],
    };
    entityMap.set(layer, created);
    return created;
  };

  const internVertex = (acc: DxfEntityAccumulator, pt: Vec3Tuple): number => {
    const key = `${String(pt[0])}|${String(pt[1])}|${String(pt[2])}`;
    const existing = acc.vertexLookup.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const idx = acc.vertices.length;
    acc.vertices.push(pt);
    acc.vertexLookup.set(key, idx);
    return idx;
  };

  const flushRecord = (rec: PendingDxfRecord): void => {
    const coord = (code: number): number => rec.coords.get(code) ?? 0;
    const acc = getAccumulator(rec.layer);

    if (rec.type === '3DFACE') {
      const p1: Vec3Tuple = [coord(10), coord(20), coord(30)];
      const p2: Vec3Tuple = [coord(11), coord(21), coord(31)];
      const p3: Vec3Tuple = [coord(12), coord(22), coord(32)];
      const hasFourth = rec.coords.has(13) || rec.coords.has(23) || rec.coords.has(33);
      const p4: Vec3Tuple = [coord(13), coord(23), coord(33)];

      const i1 = internVertex(acc, p1);
      const i2 = internVertex(acc, p2);
      const i3 = internVertex(acc, p3);
      acc.triangles.push([i1, i2, i3]);

      if (hasFourth && !pointsNearlyEqual(p3, p4)) {
        const i4 = internVertex(acc, p4);
        acc.triangles.push([i1, i3, i4]);
        primitives.push({
          type: '3DFACE',
          elementId: rec.layer,
          layer: rec.layer,
          vertices: [p1, p2, p3, p4],
        });
      } else {
        primitives.push({
          type: '3DFACE',
          elementId: rec.layer,
          layer: rec.layer,
          vertices: [p1, p2, p3],
        });
      }
      counts.faces3d += 1;
      return;
    }

    if (rec.type === 'LINE') {
      const start: Vec3Tuple = [coord(10), coord(20), coord(30)];
      const end: Vec3Tuple = [coord(11), coord(21), coord(31)];
      internVertex(acc, start);
      internVertex(acc, end);
      acc.lines.push([start, end]);
      primitives.push({
        type: 'LINE',
        elementId: rec.layer,
        layer: rec.layer,
        start,
        end,
      });
      counts.lines += 1;
      return;
    }

    const position: Vec3Tuple = [coord(10), coord(20), coord(30)];
    internVertex(acc, position);
    acc.points.push(position);
    primitives.push({
      type: 'POINT',
      elementId: rec.layer,
      layer: rec.layer,
      position,
    });
    counts.points += 1;
  };

  let current: PendingDxfRecord | null = null;
  let expectSectionName = false;
  let inEntitiesSection = false;
  let foundEntitiesSection = false;
  let foundEof = false;

  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    const codeText = (rawLines[i] ?? '').trim();
    const valueText = (rawLines[i + 1] ?? '').trim();

    if (!/^[+-]?\d+$/u.test(codeText)) {
      diagnostics.push({
        code: 'DXF_MALFORMED_GROUP_CODE',
        severity: 'warning',
        message: `Invalid DXF group code "${codeText}" on line ${String(i + 1)}.`,
        line: i + 1,
      });
      continue;
    }

    const code = Number.parseInt(codeText, 10);

    if (code === 0) {
      if (current !== null) {
        flushRecord(current);
        current = null;
      }
      const upper = valueText.toUpperCase();
      if (upper === 'EOF') {
        foundEof = true;
        break;
      }
      if (upper === 'SECTION') {
        expectSectionName = true;
        continue;
      }
      if (upper === 'ENDSEC') {
        inEntitiesSection = false;
        expectSectionName = false;
        continue;
      }
      if (inEntitiesSection) {
        if (upper === '3DFACE' || upper === 'LINE' || upper === 'POINT') {
          current = {
            type: upper,
            layer: '0',
            coords: new Map<number, number>(),
          };
        } else {
          diagnostics.push({
            code: 'DXF_UNSUPPORTED_ENTITY',
            severity: 'info',
            message: `Skipped unsupported DXF entity "${upper}" on line ${String(i + 2)}.`,
            line: i + 2,
          });
        }
      }
      continue;
    }

    if (expectSectionName && code === 2) {
      expectSectionName = false;
      if (valueText.toUpperCase() === 'ENTITIES') {
        inEntitiesSection = true;
        foundEntitiesSection = true;
      }
      continue;
    }

    if (inEntitiesSection && current !== null) {
      if (code === 8) {
        if (valueText.length > 0) {
          current.layer = valueText;
        }
        continue;
      }
      if (
        code === 10 ||
        code === 20 ||
        code === 30 ||
        code === 11 ||
        code === 21 ||
        code === 31 ||
        code === 12 ||
        code === 22 ||
        code === 32 ||
        code === 13 ||
        code === 23 ||
        code === 33
      ) {
        const numeric = Number(valueText);
        if (!Number.isFinite(numeric)) {
          diagnostics.push({
            code: 'DXF_MALFORMED_COORDINATE',
            severity: 'warning',
            message: `Invalid DXF numeric coordinate "${valueText}" for group ${String(code)} on line ${String(i + 2)}.`,
            line: i + 2,
          });
          continue;
        }
        current.coords.set(code, normalizeZero(numeric));
      }
    }
  }

  if (current !== null) {
    flushRecord(current);
    current = null;
  }

  if (!foundEntitiesSection) {
    diagnostics.push({
      code: 'DXF_MISSING_ENTITIES_SECTION',
      severity: 'warning',
      message: 'DXF payload did not contain a SECTION/ENTITIES block.',
    });
  }
  if (!foundEof) {
    diagnostics.push({
      code: 'DXF_MISSING_EOF',
      severity: 'warning',
      message: 'DXF payload terminated without an EOF marker.',
    });
  }

  const entities: InterchangeMeshEntity[] = [];
  for (const acc of entityMap.values()) {
    const family =
      acc.triangles.length > 0 ? 'dxf_mesh' : acc.lines.length > 0 ? 'dxf_line' : 'dxf_point';
    const entity: MutableInterchangeMeshEntity = {
      elementId: acc.layer,
      name: acc.layer,
      layer: acc.layer,
      family,
      vertices: acc.vertices,
      triangles: acc.triangles,
      bounds: computeBoundsFromVertices(acc.vertices),
    };
    if (acc.lines.length > 0) {
      entity.lines = acc.lines;
    }
    if (acc.points.length > 0) {
      entity.points = acc.points;
    }
    entities.push(entity);
  }

  return {
    entities,
    primitives,
    diagnostics,
    counts: {
      faces3d: counts.faces3d,
      lines: counts.lines,
      points: counts.points,
    },
  };
}

// ============================================================================
// 3. IFC STEP ISO-10303-21 Structural Parser (parseIfcStepEntities)
// ============================================================================

const DEFAULT_IFC_MAX_ENTITIES = 100_000;
const IFC_GUID_PATTERN = /^[0-9A-Za-z_$]{22}$/u;

export function decodeStepString(raw: string): string {
  const out: string[] = [];
  let i = 0;

  while (i < raw.length) {
    const ch = raw.charAt(i);
    if (ch === "'" && raw.charAt(i + 1) === "'") {
      out.push("'");
      i += 2;
      continue;
    }

    if (ch === '\\') {
      const next = raw.charAt(i + 1);
      if (next === '\\') {
        out.push('\\');
        i += 2;
        continue;
      }
      if (next === 'N' && raw.charAt(i + 2) === '\\') {
        out.push(' ');
        i += 3;
        continue;
      }
      if (next === 'X' && raw.charAt(i + 2) === '2' && raw.charAt(i + 3) === '\\') {
        const endMarker = raw.indexOf('\\X0\\', i + 4);
        if (endMarker > i + 4) {
          const hexSeq = raw.slice(i + 4, endMarker);
          for (let h = 0; h + 4 <= hexSeq.length; h += 4) {
            const codeUnit = Number.parseInt(hexSeq.slice(h, h + 4), 16);
            if (!Number.isNaN(codeUnit)) {
              out.push(String.fromCharCode(codeUnit));
            }
          }
          i = endMarker + 4;
          continue;
        }
      }
      if (next === 'X' && raw.charAt(i + 2) === '4' && raw.charAt(i + 3) === '\\') {
        const endMarker = raw.indexOf('\\X0\\', i + 4);
        if (endMarker > i + 4) {
          const hexSeq = raw.slice(i + 4, endMarker);
          for (let h = 0; h + 8 <= hexSeq.length; h += 8) {
            const codePoint = Number.parseInt(hexSeq.slice(h, h + 8), 16);
            if (!Number.isNaN(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff) {
              out.push(String.fromCodePoint(codePoint));
            }
          }
          i = endMarker + 4;
          continue;
        }
      }
      if (next === 'X' && raw.charAt(i + 2) === '\\' && i + 4 < raw.length) {
        const hexByte = raw.slice(i + 3, i + 5);
        if (/^[0-9A-Fa-f]{2}$/u.test(hexByte)) {
          out.push(String.fromCharCode(Number.parseInt(hexByte, 16)));
          i += 5;
          continue;
        }
      }
      if (next === 'S' && raw.charAt(i + 2) === '\\' && i + 3 < raw.length) {
        const shifted = (raw.charCodeAt(i + 3) + 0x80) & 0xff;
        out.push(String.fromCharCode(shifted));
        i += 4;
        continue;
      }
    }

    out.push(ch);
    i += 1;
  }

  return out.join('').replace(/\s+/gu, ' ').trim();
}

function stripStepComments(statement: string): string {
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
      const closeIdx = statement.indexOf('*/', i + 2);
      if (closeIdx < 0) {
        break;
      }
      out.push(' ');
      i = closeIdx + 2;
      continue;
    }
    out.push(ch);
    i += 1;
  }
  return out.join('');
}

function parseStepArgumentList(argSlice: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inString = false;
  let start = 0;

  for (let i = 0; i < argSlice.length; i += 1) {
    const ch = argSlice.charAt(i);
    if (inString) {
      if (ch === "'") {
        if (argSlice.charAt(i + 1) === "'") {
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
      if (depth > 0) {
        depth -= 1;
      }
      continue;
    }
    if (ch === ',' && depth === 0) {
      args.push(argSlice.slice(start, i).trim());
      start = i + 1;
    }
  }

  if (start <= argSlice.length) {
    const tail = argSlice.slice(start).trim();
    if (tail.length > 0 || args.length > 0) {
      args.push(tail);
    }
  }
  return args;
}

function extractStepQuotedString(arg: string | undefined): string | null {
  if (arg === undefined) {
    return null;
  }
  const trimmed = arg.trim();
  if (trimmed.length < 2 || !trimmed.startsWith("'") || !trimmed.endsWith("'")) {
    return null;
  }
  return decodeStepString(trimmed.slice(1, -1));
}

function matchesDefaultIfcType(ifcType: string): boolean {
  if (
    ifcType === 'IFCPROJECT' ||
    ifcType === 'IFCSITE' ||
    ifcType === 'IFCBUILDING' ||
    ifcType === 'IFCWALL' ||
    ifcType === 'IFCWALLSTANDARDCASE' ||
    ifcType === 'IFCWALLELEMENTEDCASE' ||
    ifcType === 'IFCSLAB' ||
    ifcType === 'IFCSLABSTANDARDCASE' ||
    ifcType === 'IFCSLABELEMENTEDCASE' ||
    ifcType === 'IFCTANK'
  ) {
    return true;
  }
  return ifcType.startsWith('IFCPIPE');
}

function matchesIfcFilter(ifcType: string, customFilter: readonly string[] | undefined): boolean {
  if (customFilter === undefined) {
    return matchesDefaultIfcType(ifcType);
  }
  for (const pattern of customFilter) {
    const upper = pattern.trim().toUpperCase();
    if (upper.endsWith('*')) {
      if (ifcType.startsWith(upper.slice(0, -1))) {
        return true;
      }
    } else if (ifcType === upper) {
      return true;
    }
  }
  return false;
}

function resolveIfcFamily(ifcType: string): string {
  if (ifcType === 'IFCPROJECT') return 'ifc_project';
  if (ifcType === 'IFCSITE') return 'ifc_site';
  if (ifcType === 'IFCBUILDING') return 'ifc_building';
  if (ifcType.startsWith('IFCWALL')) return 'ifc_wall';
  if (ifcType.startsWith('IFCSLAB')) return 'ifc_slab';
  if (ifcType.startsWith('IFCPIPE')) return 'ifc_pipe';
  if (ifcType === 'IFCTANK') return 'ifc_tank';
  return 'ifc_element';
}

function isIfcPhysicalElementWithTag(ifcType: string): boolean {
  if (ifcType.endsWith('TYPE')) {
    return false;
  }
  return (
    ifcType.startsWith('IFCWALL') ||
    ifcType.startsWith('IFCSLAB') ||
    ifcType.startsWith('IFCPIPE') ||
    ifcType === 'IFCTANK'
  );
}

interface IfcScannerState {
  schema: string | null;
  section: 'NONE' | 'HEADER' | 'DATA';
  hasHeader: boolean;
  hasData: boolean;
  totalDataEntitiesScanned: number;
  truncated: boolean;
}

export function parseIfcStepEntities(
  stepText: string,
  options?: IfcStepParseOptions,
): IfcStepParseResult {
  const maxEntities = Math.max(1, options?.maxEntities ?? DEFAULT_IFC_MAX_ENTITIES);
  const customFilter = options?.includeTypes;

  const entities: IfcStepEntity[] = [];
  const byType: Record<string, number> = {};
  const diagnostics: InterchangeDiagnostic[] = [];
  const state: IfcScannerState = {
    schema: null,
    section: 'NONE',
    hasHeader: false,
    hasData: false,
    totalDataEntitiesScanned: 0,
    truncated: false,
  };

  const processStatement = (rawStatement: string, startLine: number): boolean => {
    const trimmed = rawStatement.trim();
    if (trimmed.length === 0) {
      return true;
    }

    if (!trimmed.startsWith('#')) {
      const cleanedNonEntity = stripStepComments(trimmed).trim();
      const upperKeyword = cleanedNonEntity.toUpperCase();
      if (upperKeyword === 'HEADER') {
        state.section = 'HEADER';
        state.hasHeader = true;
        return true;
      }
      if (upperKeyword === 'DATA') {
        state.section = 'DATA';
        state.hasData = true;
        return true;
      }
      if (upperKeyword === 'ENDSEC' || upperKeyword.startsWith('END-ISO-10303-21')) {
        state.section = 'NONE';
        return true;
      }
      if (state.section === 'HEADER' && upperKeyword.startsWith('FILE_SCHEMA')) {
        const firstQuote = cleanedNonEntity.indexOf("'");
        if (firstQuote >= 0) {
          const secondQuote = cleanedNonEntity.indexOf("'", firstQuote + 1);
          if (secondQuote > firstQuote) {
            state.schema = decodeStepString(cleanedNonEntity.slice(firstQuote + 1, secondQuote));
          }
        }
      }
      return true;
    }

    if (state.section !== 'DATA') {
      return true;
    }

    const eqIdx = trimmed.indexOf('=');
    const openParenIdx = trimmed.indexOf('(', eqIdx + 1);
    if (eqIdx <= 1 || openParenIdx <= eqIdx) {
      diagnostics.push({
        code: 'IFC_MALFORMED_ENTITY',
        severity: 'warning',
        message: `Malformed STEP entity record on line ${String(startLine)}.`,
        line: startLine,
      });
      return true;
    }

    state.totalDataEntitiesScanned += 1;

    const idText = trimmed.slice(1, eqIdx).trim();
    const rawTypeSlice = trimmed.slice(eqIdx + 1, openParenIdx);
    const ifcType = stripStepComments(rawTypeSlice).trim().toUpperCase();

    if (!matchesIfcFilter(ifcType, customFilter)) {
      return true;
    }

    if (entities.length >= maxEntities) {
      state.truncated = true;
      diagnostics.push({
        code: 'IFC_ENTITY_LIMIT_REACHED',
        severity: 'warning',
        message: `Stopped IFC extraction after reaching maxEntities=${String(maxEntities)}.`,
        line: startLine,
      });
      return false;
    }

    if (!/^\d+$/u.test(idText)) {
      diagnostics.push({
        code: 'IFC_MALFORMED_ENTITY',
        severity: 'warning',
        message: `Invalid STEP entity id "#${idText}" on line ${String(startLine)}.`,
        line: startLine,
      });
      return true;
    }

    const stepId = Number.parseInt(idText, 10);
    const cleanedBody = stripStepComments(trimmed.slice(openParenIdx));
    const closeParenIdx = cleanedBody.lastIndexOf(')');
    if (closeParenIdx <= 0) {
      diagnostics.push({
        code: 'IFC_MALFORMED_ENTITY',
        severity: 'warning',
        message: `Unclosed parameter list for #${String(stepId)} (${ifcType}) on line ${String(startLine)}.`,
        line: startLine,
      });
      return true;
    }

    const args = parseStepArgumentList(cleanedBody.slice(1, closeParenIdx));
    const globalId = extractStepQuotedString(args[0]) ?? '';
    const hasValidGuidFormat = IFC_GUID_PATTERN.test(globalId);
    const parsedName = extractStepQuotedString(args[2]);
    const name = parsedName !== null && parsedName.length > 0 ? parsedName : `${ifcType}#${String(stepId)}`;
    const description = extractStepQuotedString(args[3]);
    const objectType = extractStepQuotedString(args[4]);
    const tag = isIfcPhysicalElementWithTag(ifcType) ? extractStepQuotedString(args[7]) : null;

    let predefinedType: string | null = null;
    for (let idx = args.length - 1; idx >= 5; idx -= 1) {
      const candidate = args[idx];
      if (candidate !== undefined && /^\.[A-Za-z0-9_]+\.$/u.test(candidate)) {
        predefinedType = candidate.slice(1, -1).toUpperCase();
        break;
      }
    }

    const elementId = globalId.length > 0 ? globalId : `ifc-${String(stepId)}`;
    entities.push({
      stepId,
      ifcType,
      globalId,
      hasValidGuidFormat,
      elementId,
      name,
      description,
      objectType,
      tag,
      predefinedType,
      family: resolveIfcFamily(ifcType),
    });

    byType[ifcType] = (byType[ifcType] ?? 0) + 1;
    return true;
  };

  // Single-pass O(N) statement scanner (comment- and quote-aware, immune to ReDoS)
  let inString = false;
  let inComment = false;
  let stmtStart = -1;
  let stmtLine = 1;
  let currentLine = 1;

  for (let i = 0; i < stepText.length; i += 1) {
    const ch = stepText.charAt(i);
    if (inComment) {
      if (ch === '*' && stepText.charAt(i + 1) === '/') {
        inComment = false;
        i += 1;
      } else if (ch === '\n') {
        currentLine += 1;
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
      } else if (ch === '\n') {
        currentLine += 1;
      }
      continue;
    }

    if (ch === '/' && stepText.charAt(i + 1) === '*') {
      inComment = true;
      i += 1;
      continue;
    }

    if (ch === "'") {
      if (stmtStart === -1) {
        stmtStart = i;
        stmtLine = currentLine;
      }
      inString = true;
      continue;
    }

    if (ch === '\n') {
      currentLine += 1;
      continue;
    }

    if (ch === ';') {
      if (stmtStart !== -1) {
        const keepGoing = processStatement(stepText.slice(stmtStart, i), stmtLine);
        stmtStart = -1;
        if (!keepGoing) {
          break;
        }
      }
      continue;
    }

    if (stmtStart === -1 && ch !== ' ' && ch !== '\t' && ch !== '\r') {
      stmtStart = i;
      stmtLine = currentLine;
    }
  }

  if (!state.hasHeader) {
    diagnostics.push({
      code: 'IFC_MISSING_HEADER',
      severity: 'info',
      message: 'IFC STEP file did not declare a HEADER section.',
    });
  }
  if (!state.hasData) {
    diagnostics.push({
      code: 'IFC_MISSING_DATA_SECTION',
      severity: 'warning',
      message: 'IFC STEP file did not contain a DATA section.',
    });
  }

  return {
    schema: state.schema,
    entities,
    byType,
    totalDataEntitiesScanned: state.totalDataEntitiesScanned,
    truncated: state.truncated,
    diagnostics,
  };
}

// ============================================================================
// 4. glTF 2.0 JSON Builder (buildGltf20Document)
// ============================================================================

export function buildGltf20Document(
  entities: readonly InterchangeMeshEntity[],
  options?: Gltf20BuildOptions,
): Gltf20Document {
  const sceneName = options?.sceneName ?? 'EcbytsTwinScene';
  const generator = options?.generator ?? DEFAULT_GENERATOR;

  let totalByteLength = 0;
  for (const entity of entities) {
    validateEntityGeometry(entity);
    if (entity.vertices.length > 0) {
      totalByteLength += entity.vertices.length * 3 * 4;
    }
    if (entity.triangles.length > 0) {
      totalByteLength += entity.triangles.length * 3 * 4;
    }
  }

  const binary = new Uint8Array(totalByteLength);
  const view = new DataView(binary.buffer);
  let byteCursor = 0;

  const bufferViews: Gltf20BufferView[] = [];
  const accessors: Gltf20Accessor[] = [];
  const meshes: Gltf20Mesh[] = [];
  const nodes: Gltf20Node[] = [];
  const rootNodeIndices: number[] = [];

  for (const entity of entities) {
    let meshIndex: number | undefined;

    if (entity.vertices.length > 0) {
      const posByteOffset = byteCursor;
      const posByteLength = entity.vertices.length * 3 * 4;

      let minX = Number.POSITIVE_INFINITY;
      let minY = Number.POSITIVE_INFINITY;
      let minZ = Number.POSITIVE_INFINITY;
      let maxX = Number.NEGATIVE_INFINITY;
      let maxY = Number.NEGATIVE_INFINITY;
      let maxZ = Number.NEGATIVE_INFINITY;

      for (const [x, y, z] of entity.vertices) {
        const fx = normalizeZero(Math.fround(x));
        const fy = normalizeZero(Math.fround(y));
        const fz = normalizeZero(Math.fround(z));
        view.setFloat32(byteCursor, fx, true);
        view.setFloat32(byteCursor + 4, fy, true);
        view.setFloat32(byteCursor + 8, fz, true);
        byteCursor += 12;

        if (fx < minX) minX = fx;
        if (fy < minY) minY = fy;
        if (fz < minZ) minZ = fz;
        if (fx > maxX) maxX = fx;
        if (fy > maxY) maxY = fy;
        if (fz > maxZ) maxZ = fz;
      }

      const posBufferViewIndex = bufferViews.length;
      bufferViews.push({
        buffer: 0,
        byteOffset: posByteOffset,
        byteLength: posByteLength,
        target: 34962,
      });

      const posAccessorIndex = accessors.length;
      accessors.push({
        bufferView: posBufferViewIndex,
        byteOffset: 0,
        componentType: 5126,
        count: entity.vertices.length,
        type: 'VEC3',
        min: [minX, minY, minZ],
        max: [maxX, maxY, maxZ],
      });

      let primitive: Gltf20MeshPrimitive;

      if (entity.triangles.length > 0) {
        const idxByteOffset = byteCursor;
        const idxCount = entity.triangles.length * 3;
        const idxByteLength = idxCount * 4;
        let minIdx = Number.POSITIVE_INFINITY;
        let maxIdx = Number.NEGATIVE_INFINITY;

        for (const [a, b, c] of entity.triangles) {
          view.setUint32(byteCursor, a, true);
          view.setUint32(byteCursor + 4, b, true);
          view.setUint32(byteCursor + 8, c, true);
          byteCursor += 12;

          if (a < minIdx) minIdx = a;
          if (b < minIdx) minIdx = b;
          if (c < minIdx) minIdx = c;
          if (a > maxIdx) maxIdx = a;
          if (b > maxIdx) maxIdx = b;
          if (c > maxIdx) maxIdx = c;
        }

        const idxBufferViewIndex = bufferViews.length;
        bufferViews.push({
          buffer: 0,
          byteOffset: idxByteOffset,
          byteLength: idxByteLength,
          target: 34963,
        });

        const idxAccessorIndex = accessors.length;
        accessors.push({
          bufferView: idxBufferViewIndex,
          byteOffset: 0,
          componentType: 5125,
          count: idxCount,
          type: 'SCALAR',
          min: [minIdx],
          max: [maxIdx],
        });

        primitive = {
          attributes: { POSITION: posAccessorIndex },
          indices: idxAccessorIndex,
          mode: 4,
        };
      } else {
        primitive = {
          attributes: { POSITION: posAccessorIndex },
          mode: 0,
        };
      }

      meshIndex = meshes.length;
      meshes.push({
        name: entity.name,
        primitives: [primitive],
        extras: {
          elementId: entity.elementId,
        },
      });
    }

    const nodeIndex = nodes.length;
    const node: MutableGltf20Node = {
      name: entity.name,
      extras: {
        elementId: entity.elementId,
        layer: entity.layer,
        family: entity.family,
      },
    };
    if (meshIndex !== undefined) {
      node.mesh = meshIndex;
    }
    nodes.push(node);
    rootNodeIndices.push(nodeIndex);
  }

  const buffers: Gltf20Buffer[] =
    totalByteLength > 0
      ? [
          {
            byteLength: totalByteLength,
            uri: `data:application/octet-stream;base64,${encodeUint8ArrayToBase64(binary)}`,
          },
        ]
      : [];

  const asset: Gltf20Asset =
    options?.copyright !== undefined
      ? { version: '2.0', generator, copyright: options.copyright }
      : { version: '2.0', generator };

  return {
    asset,
    scene: 0,
    scenes: [{ name: sceneName, nodes: rootNodeIndices }],
    nodes,
    meshes,
    accessors,
    bufferViews,
    buffers,
  };
}

// ============================================================================
// 5. USDA 1.0 / USDZ-Ready Scene Exporter (exportEntitiesToUsda)
// ============================================================================

export function sanitizeUsdIdentifier(rawId: string): string {
  const replaced = rawId.trim().replace(/[^A-Za-z0-9_]/gu, '_');
  if (replaced.length === 0) {
    return 'E_unnamed';
  }
  if (/^[0-9]/u.test(replaced)) {
    return `E_${replaced}`;
  }
  return replaced;
}

export function exportEntitiesToUsda(
  entities: readonly InterchangeMeshEntity[],
  options?: UsdaExportOptions,
): string {
  const rootPrimName = sanitizeUsdIdentifier(options?.rootPrimName ?? 'EcbytsTwin');
  const upAxis = options?.upAxis ?? 'Z';
  const metersPerUnit = options?.metersPerUnit ?? 1;
  const precision = options?.precision ?? DEFAULT_PRECISION;

  const lines: string[] = [
    '#usda 1.0',
    '(',
    `    defaultPrim = "${rootPrimName}"`,
    '    doc = "Clean-room USDZ-ready ASCII scene exported by ecbyts-zero (AT-040)"',
    `    metersPerUnit = ${formatNumber(metersPerUnit, precision)}`,
    `    upAxis = "${upAxis}"`,
    ')',
    '',
    `def Xform "${rootPrimName}" (`,
    '    kind = "assembly"',
    ')',
    '{',
  ];

  const usedSafeIds = new Set<string>();

  for (const entity of entities) {
    validateEntityGeometry(entity);
    let safeId = sanitizeUsdIdentifier(entity.elementId);
    if (usedSafeIds.has(safeId)) {
      let suffix = 2;
      while (usedSafeIds.has(`${safeId}_${String(suffix)}`)) {
        suffix += 1;
      }
      safeId = `${safeId}_${String(suffix)}`;
    }
    usedSafeIds.add(safeId);

    const bounds = collectEntityBounds(entity);
    const minStr = `(${formatNumber(bounds.min[0], precision)}, ${formatNumber(bounds.min[1], precision)}, ${formatNumber(bounds.min[2], precision)})`;
    const maxStr = `(${formatNumber(bounds.max[0], precision)}, ${formatNumber(bounds.max[1], precision)}, ${formatNumber(bounds.max[2], precision)})`;

    lines.push(`    def Xform "${safeId}" (`);
    lines.push('        kind = "component"');
    lines.push('    )');
    lines.push('    {');
    lines.push(`        custom string ecbyts:elementId = "${escapeUsdaString(entity.elementId)}"`);
    lines.push(`        custom string ecbyts:name = "${escapeUsdaString(entity.name)}"`);
    lines.push(`        custom string ecbyts:layer = "${escapeUsdaString(entity.layer)}"`);
    lines.push(`        custom string ecbyts:family = "${escapeUsdaString(entity.family)}"`);

    if (entity.vertices.length > 0 && entity.triangles.length > 0) {
      const counts = entity.triangles.map(() => '3').join(', ');
      const indices: string[] = [];
      for (const [a, b, c] of entity.triangles) {
        indices.push(String(a), String(b), String(c));
      }
      const points = entity.vertices
        .map(
          ([x, y, z]) =>
            `(${formatNumber(x, precision)}, ${formatNumber(y, precision)}, ${formatNumber(z, precision)})`,
        )
        .join(', ');

      lines.push('');
      lines.push('        def Mesh "Geometry"');
      lines.push('        {');
      lines.push(`            float3[] extent = [${minStr}, ${maxStr}]`);
      lines.push(`            int[] faceVertexCounts = [${counts}]`);
      lines.push(`            int[] faceVertexIndices = [${indices.join(', ')}]`);
      lines.push(`            point3f[] points = [${points}]`);
      lines.push('            uniform token subdivisionScheme = "none"');
      lines.push('        }');
    } else if (entity.vertices.length > 0) {
      const points = entity.vertices
        .map(
          ([x, y, z]) =>
            `(${formatNumber(x, precision)}, ${formatNumber(y, precision)}, ${formatNumber(z, precision)})`,
        )
        .join(', ');

      lines.push('');
      lines.push('        def Points "Points"');
      lines.push('        {');
      lines.push(`            float3[] extent = [${minStr}, ${maxStr}]`);
      lines.push(`            point3f[] points = [${points}]`);
      lines.push('        }');
    }

    lines.push('    }');
  }

  lines.push('}');
  return `${lines.join('\n')}\n`;
}

// ============================================================================
// 6. OGC 3D Tiles 1.1 Manifest Builder (buildTileset3dJson)
// ============================================================================

export function computeTilesetBoundingBox(bounds: AxisAlignedBounds3D): Tileset3dBoundingBox12 {
  const [minX, minY, minZ] = assertFiniteVec3(bounds.min, 'bounds.min');
  const [maxX, maxY, maxZ] = assertFiniteVec3(bounds.max, 'bounds.max');

  const cx = normalizeZero((minX + maxX) / 2);
  const cy = normalizeZero((minY + maxY) / 2);
  const cz = normalizeZero((minZ + maxZ) / 2);
  const hx = normalizeZero((maxX - minX) / 2);
  const hy = normalizeZero((maxY - minY) / 2);
  const hz = normalizeZero((maxZ - minZ) / 2);

  return [cx, cy, cz, hx, 0, 0, 0, hy, 0, 0, 0, hz];
}

export function buildTileset3dJson(
  entities: readonly InterchangeMeshEntity[],
  options?: Tileset3dBuildOptions,
): Tileset3dDocument {
  const generator = options?.generator ?? DEFAULT_GENERATOR;
  const refine = options?.refine ?? 'ADD';
  const contentUriPrefix = options?.contentUriPrefix ?? 'tiles/';

  if (options?.rootTransform !== undefined) {
    if (options.rootTransform.length !== 16 || !options.rootTransform.every((n) => Number.isFinite(n))) {
      throw new InterchangeError(
        'INTERCHANGE_INVALID_TRANSFORM',
        '3D Tiles rootTransform must contain exactly 16 finite numbers.',
      );
    }
  }

  const entityBoundsList: AxisAlignedBounds3D[] = [];
  const children: Tileset3dTile[] = [];
  const usedSlugs = new Set<string>();

  for (const entity of entities) {
    validateEntityGeometry(entity);
    const bounds = collectEntityBounds(entity);
    entityBoundsList.push(bounds);

    let slug = sanitizeUsdIdentifier(entity.elementId);
    if (usedSlugs.has(slug)) {
      let suffix = 2;
      while (usedSlugs.has(`${slug}_${String(suffix)}`)) {
        suffix += 1;
      }
      slug = `${slug}_${String(suffix)}`;
    }
    usedSlugs.add(slug);

    children.push({
      boundingVolume: {
        box: computeTilesetBoundingBox(bounds),
      },
      geometricError: 0,
      content: {
        uri: `${contentUriPrefix}${slug}.gltf`,
      },
      extras: {
        elementId: entity.elementId,
        name: entity.name,
        layer: entity.layer,
        family: entity.family,
      },
    });
  }

  const rootBounds = mergeBounds3D(entityBoundsList);
  const rootBox = computeTilesetBoundingBox(rootBounds);
  const rootSpanX = rootBounds.max[0] - rootBounds.min[0];
  const rootSpanY = rootBounds.max[1] - rootBounds.min[1];
  const rootSpanZ = rootBounds.max[2] - rootBounds.min[2];
  const rootDiagonal = Math.hypot(rootSpanX, rootSpanY, rootSpanZ);

  const computedRootError =
    entities.length === 0 ? 0 : normalizeZero(Math.max(1, Number((rootDiagonal * 0.5).toFixed(4))));
  const rootGeometricError = options?.rootGeometricError ?? computedRootError;

  const root: MutableTileset3dTile = {
    boundingVolume: {
      box: rootBox,
    },
    geometricError: rootGeometricError,
    refine,
  };
  if (options?.rootTransform !== undefined) {
    root.transform = [...options.rootTransform];
  }
  if (options?.rootContentUri !== undefined) {
    root.content = { uri: options.rootContentUri };
  }
  if (children.length > 0) {
    root.children = children;
  }

  const asset: Tileset3dAsset =
    options?.tilesetVersion !== undefined
      ? { version: '1.1', generator, tilesetVersion: options.tilesetVersion }
      : { version: '1.1', generator };

  return {
    asset,
    geometricError: rootGeometricError,
    root,
  };
}
