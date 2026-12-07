// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-009).

export type LodDetailTier = 'low' | 'medium' | 'high';

export type MaterialRole =
  | 'concrete_base'
  | 'steel_cladding'
  | 'glazing_band'
  | 'roof_membrane'
  | 'hvac_metal'
  | 'well_casing'
  | 'well_pad'
  | 'protective_cover'
  | 'hazard_accent';

export type BlueprintCategory = 'industrial_building' | 'monitoring_wellhead';

export interface Vec3Meters {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface AxisAlignedBounds {
  readonly min: Vec3Meters;
  readonly max: Vec3Meters;
  readonly size: Vec3Meters;
}

export interface ProceduralBoxPart {
  readonly kind: 'box';
  readonly id: string;
  readonly label: string;
  readonly materialRole: MaterialRole;
  /** Center of the box in blueprint local space (meters, Y-up, ground plane at y = 0). */
  readonly positionM: Vec3Meters;
  readonly widthM: number;
  readonly heightM: number;
  readonly depthM: number;
  /** Optional intrinsic Euler XYZ rotation in radians. */
  readonly rotationRad?: Vec3Meters;
}

export interface ProceduralCylinderPart {
  readonly kind: 'cylinder';
  readonly id: string;
  readonly label: string;
  readonly materialRole: MaterialRole;
  /** Center of the cylinder in blueprint local space (meters, Y-up, ground plane at y = 0). */
  readonly positionM: Vec3Meters;
  readonly radiusTopM: number;
  readonly radiusBottomM: number;
  readonly heightM: number;
  readonly radialSegments: number;
  /** Optional intrinsic Euler XYZ rotation in radians. */
  readonly rotationRad?: Vec3Meters;
}

export type ProceduralPart = ProceduralBoxPart | ProceduralCylinderPart;

export interface NormalOrientationAudit {
  readonly boxCount: number;
  readonly totalTriangles: number;
  readonly outwardTriangles: number;
  readonly invertedTriangles: number;
  readonly degenerateTriangles: number;
  readonly minDotProduct: number;
  readonly passed: boolean;
  readonly failedPartIds: readonly string[];
}

export interface CompositeMeshBlueprint {
  readonly category: BlueprintCategory;
  readonly requestedTier: LodDetailTier;
  readonly effectiveTier: LodDetailTier;
  readonly parts: readonly ProceduralPart[];
  readonly materialRolesUsed: readonly MaterialRole[];
  readonly boundsM: AxisAlignedBounds;
  readonly triangleEstimate: number;
  readonly boxNormalAudit: NormalOrientationAudit;
}

export interface IndustrialBuildingSpec {
  readonly widthM: number;
  readonly depthM: number;
  readonly heightM: number;
  readonly detailTier: LodDetailTier;
}

export interface IndustrialWellheadSpec {
  readonly casingRadiusM?: number;
  readonly detailTier: LodDetailTier;
}

export interface MaterialRolePreset {
  readonly role: MaterialRole;
  readonly colorHex: number;
  readonly roughness: number;
  readonly metalness: number;
  readonly opacity: number;
}

export const LOD_HIGH_MAX_DISTANCE_M = 45;
export const LOD_MEDIUM_MAX_DISTANCE_M = 120;
export const DEFAULT_WELL_CASING_RADIUS_M = 0.08;

export const LARGE_BUILDING_MIN_DIMS_M = {
  widthM: 6,
  depthM: 4,
  heightM: 2.5,
} as const;

export const MATERIAL_ROLE_PRESETS: Readonly<Record<MaterialRole, MaterialRolePreset>> = {
  concrete_base: {
    role: 'concrete_base',
    colorHex: 0x64748b,
    roughness: 0.88,
    metalness: 0.05,
    opacity: 1,
  },
  steel_cladding: {
    role: 'steel_cladding',
    colorHex: 0x94a3b8,
    roughness: 0.48,
    metalness: 0.45,
    opacity: 1,
  },
  glazing_band: {
    role: 'glazing_band',
    colorHex: 0x38bdf8,
    roughness: 0.14,
    metalness: 0.18,
    opacity: 0.72,
  },
  roof_membrane: {
    role: 'roof_membrane',
    colorHex: 0x475569,
    roughness: 0.82,
    metalness: 0.08,
    opacity: 1,
  },
  hvac_metal: {
    role: 'hvac_metal',
    colorHex: 0xcbd5e1,
    roughness: 0.4,
    metalness: 0.62,
    opacity: 1,
  },
  well_casing: {
    role: 'well_casing',
    colorHex: 0x0ea5e9,
    roughness: 0.35,
    metalness: 0.25,
    opacity: 1,
  },
  well_pad: {
    role: 'well_pad',
    colorHex: 0x78716c,
    roughness: 0.9,
    metalness: 0.04,
    opacity: 1,
  },
  protective_cover: {
    role: 'protective_cover',
    colorHex: 0x334155,
    roughness: 0.46,
    metalness: 0.58,
    opacity: 1,
  },
  hazard_accent: {
    role: 'hazard_accent',
    colorHex: 0xf59e0b,
    roughness: 0.38,
    metalness: 0.15,
    opacity: 1,
  },
};

interface OrientedTriangle {
  readonly a: Vec3Meters;
  readonly b: Vec3Meters;
  readonly c: Vec3Meters;
  readonly expectedNormal: Vec3Meters;
}

const EPSILON_AREA = 1e-12;

function assertPositiveFinite(value: number, fieldName: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(
      `[ERR_INVALID_DIMENSION] ${fieldName} must be a positive finite number, received ${String(value)}`,
    );
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function addVec3(a: Vec3Meters, b: Vec3Meters): Vec3Meters {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function subVec3(a: Vec3Meters, b: Vec3Meters): Vec3Meters {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function dotVec3(a: Vec3Meters, b: Vec3Meters): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function crossVec3(a: Vec3Meters, b: Vec3Meters): Vec3Meters {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function lengthVec3(v: Vec3Meters): number {
  return Math.hypot(v.x, v.y, v.z);
}

/**
 * Applies right-handed intrinsic Euler XYZ rotation (Rx * Ry * Rz * v),
 * preserving determinant = +1 and CCW triangle orientation.
 */
function rotateVec3EulerXYZ(v: Vec3Meters, rot: Vec3Meters): Vec3Meters {
  const cz = Math.cos(rot.z);
  const sz = Math.sin(rot.z);
  const x1 = v.x * cz - v.y * sz;
  const y1 = v.x * sz + v.y * cz;
  const z1 = v.z;

  const cy = Math.cos(rot.y);
  const sy = Math.sin(rot.y);
  const x2 = x1 * cy + z1 * sy;
  const y2 = y1;
  const z2 = -x1 * sy + z1 * cy;

  const cx = Math.cos(rot.x);
  const sx = Math.sin(rot.x);
  return {
    x: x2,
    y: y2 * cx - z2 * sx,
    z: y2 * sx + z2 * cx,
  };
}

function transformPoint(
  local: Vec3Meters,
  positionM: Vec3Meters,
  rotationRad: Vec3Meters | undefined,
): Vec3Meters {
  const rotated = rotationRad !== undefined ? rotateVec3EulerXYZ(local, rotationRad) : local;
  return addVec3(rotated, positionM);
}

function transformNormal(
  localNormal: Vec3Meters,
  rotationRad: Vec3Meters | undefined,
): Vec3Meters {
  return rotationRad !== undefined ? rotateVec3EulerXYZ(localNormal, rotationRad) : localNormal;
}

function buildBoxTriangles(part: ProceduralBoxPart): readonly OrientedTriangle[] {
  const hx = part.widthM * 0.5;
  const hy = part.heightM * 0.5;
  const hz = part.depthM * 0.5;

  const p000 = transformPoint({ x: -hx, y: -hy, z: -hz }, part.positionM, part.rotationRad);
  const p100 = transformPoint({ x: hx, y: -hy, z: -hz }, part.positionM, part.rotationRad);
  const p010 = transformPoint({ x: -hx, y: hy, z: -hz }, part.positionM, part.rotationRad);
  const p110 = transformPoint({ x: hx, y: hy, z: -hz }, part.positionM, part.rotationRad);
  const p001 = transformPoint({ x: -hx, y: -hy, z: hz }, part.positionM, part.rotationRad);
  const p101 = transformPoint({ x: hx, y: -hy, z: hz }, part.positionM, part.rotationRad);
  const p011 = transformPoint({ x: -hx, y: hy, z: hz }, part.positionM, part.rotationRad);
  const p111 = transformPoint({ x: hx, y: hy, z: hz }, part.positionM, part.rotationRad);

  const nPosX = transformNormal({ x: 1, y: 0, z: 0 }, part.rotationRad);
  const nNegX = transformNormal({ x: -1, y: 0, z: 0 }, part.rotationRad);
  const nPosY = transformNormal({ x: 0, y: 1, z: 0 }, part.rotationRad);
  const nNegY = transformNormal({ x: 0, y: -1, z: 0 }, part.rotationRad);
  const nPosZ = transformNormal({ x: 0, y: 0, z: 1 }, part.rotationRad);
  const nNegZ = transformNormal({ x: 0, y: 0, z: -1 }, part.rotationRad);

  return [
    // +X face (CCW when viewed from +X)
    { a: p101, b: p100, c: p110, expectedNormal: nPosX },
    { a: p101, b: p110, c: p111, expectedNormal: nPosX },
    // -X face (CCW when viewed from -X)
    { a: p000, b: p001, c: p011, expectedNormal: nNegX },
    { a: p000, b: p011, c: p010, expectedNormal: nNegX },
    // +Y face (CCW when viewed from +Y)
    { a: p011, b: p111, c: p110, expectedNormal: nPosY },
    { a: p011, b: p110, c: p010, expectedNormal: nPosY },
    // -Y face (CCW when viewed from -Y)
    { a: p000, b: p100, c: p101, expectedNormal: nNegY },
    { a: p000, b: p101, c: p001, expectedNormal: nNegY },
    // +Z face (CCW when viewed from +Z)
    { a: p001, b: p101, c: p111, expectedNormal: nPosZ },
    { a: p001, b: p111, c: p011, expectedNormal: nPosZ },
    // -Z face (CCW when viewed from -Z)
    { a: p100, b: p000, c: p010, expectedNormal: nNegZ },
    { a: p100, b: p010, c: p110, expectedNormal: nNegZ },
  ];
}

/**
 * Generates the 12 CCW triangles for each box primitive and mathematically verifies
 * outward normal orientation: (geometricNormal · vertexNormal) > 0 and outward from box center.
 */
export function auditBoxTriangleNormals(parts: readonly ProceduralBoxPart[]): NormalOrientationAudit {
  let totalTriangles = 0;
  let outwardTriangles = 0;
  let invertedTriangles = 0;
  let degenerateTriangles = 0;
  let minDotProduct = Number.POSITIVE_INFINITY;
  const failedIds = new Set<string>();

  for (const part of parts) {
    const triangles = buildBoxTriangles(part);
    for (const tri of triangles) {
      totalTriangles += 1;
      const edge1 = subVec3(tri.b, tri.a);
      const edge2 = subVec3(tri.c, tri.a);
      const rawNormal = crossVec3(edge1, edge2);
      const magnitude = lengthVec3(rawNormal);

      if (!Number.isFinite(magnitude) || magnitude <= EPSILON_AREA) {
        degenerateTriangles += 1;
        failedIds.add(part.id);
        minDotProduct = Math.min(minDotProduct, 0);
        continue;
      }

      const geomNormal: Vec3Meters = {
        x: rawNormal.x / magnitude,
        y: rawNormal.y / magnitude,
        z: rawNormal.z / magnitude,
      };
      const vertexDot = dotVec3(geomNormal, tri.expectedNormal);
      const centroid: Vec3Meters = {
        x: (tri.a.x + tri.b.x + tri.c.x) / 3,
        y: (tri.a.y + tri.b.y + tri.c.y) / 3,
        z: (tri.a.z + tri.b.z + tri.c.z) / 3,
      };
      const outwardDot = dotVec3(geomNormal, subVec3(centroid, part.positionM));

      if (vertexDot > 0 && outwardDot > 0) {
        outwardTriangles += 1;
        minDotProduct = Math.min(minDotProduct, vertexDot);
      } else {
        invertedTriangles += 1;
        failedIds.add(part.id);
        minDotProduct = Math.min(minDotProduct, outwardDot <= 0 ? -Math.abs(vertexDot) : vertexDot);
      }
    }
  }

  const normalizedMinDot = totalTriangles === 0 ? 1 : minDotProduct;
  return {
    boxCount: parts.length,
    totalTriangles,
    outwardTriangles,
    invertedTriangles,
    degenerateTriangles,
    minDotProduct: normalizedMinDot,
    passed: invertedTriangles === 0 && degenerateTriangles === 0,
    failedPartIds: Array.from(failedIds),
  };
}

/**
 * Selects the procedural LOD detail tier from camera distance in meters:
 * - < 45m -> 'high'
 * - 45..120m (inclusive) -> 'medium'
 * - > 120m (or non-finite) -> 'low'
 */
export function selectLodTierByDistance(cameraDistanceM: number): LodDetailTier {
  if (typeof cameraDistanceM !== 'number' || !Number.isFinite(cameraDistanceM)) {
    return 'low';
  }
  if (cameraDistanceM < LOD_HIGH_MAX_DISTANCE_M) {
    return 'high';
  }
  if (cameraDistanceM <= LOD_MEDIUM_MAX_DISTANCE_M) {
    return 'medium';
  }
  return 'low';
}

function computeCompositeBounds(parts: readonly ProceduralPart[]): AxisAlignedBounds {
  if (parts.length === 0) {
    const zero: Vec3Meters = { x: 0, y: 0, z: 0 };
    return { min: zero, max: zero, size: zero };
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  const include = (p: Vec3Meters): void => {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.z < minZ) minZ = p.z;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (p.z > maxZ) maxZ = p.z;
  };

  for (const part of parts) {
    if (part.kind === 'box') {
      const hx = part.widthM * 0.5;
      const hy = part.heightM * 0.5;
      const hz = part.depthM * 0.5;
      const signs: readonly number[] = [-1, 1];
      for (const sx of signs) {
        for (const sy of signs) {
          for (const sz of signs) {
            include(
              transformPoint(
                { x: sx * hx, y: sy * hy, z: sz * hz },
                part.positionM,
                part.rotationRad,
              ),
            );
          }
        }
      }
    } else {
      const hy = part.heightM * 0.5;
      if (part.rotationRad === undefined) {
        const r = Math.max(part.radiusTopM, part.radiusBottomM);
        include({ x: part.positionM.x - r, y: part.positionM.y - hy, z: part.positionM.z - r });
        include({ x: part.positionM.x + r, y: part.positionM.y + hy, z: part.positionM.z + r });
      } else {
        const steps = Math.max(8, part.radialSegments);
        for (let i = 0; i < steps; i += 1) {
          const theta = (2 * Math.PI * i) / steps;
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          include(
            transformPoint(
              { x: part.radiusTopM * cosT, y: hy, z: part.radiusTopM * sinT },
              part.positionM,
              part.rotationRad,
            ),
          );
          include(
            transformPoint(
              { x: part.radiusBottomM * cosT, y: -hy, z: part.radiusBottomM * sinT },
              part.positionM,
              part.rotationRad,
            ),
          );
        }
      }
    }
  }

  return {
    min: { x: minX, y: minY, z: minZ },
    max: { x: maxX, y: maxY, z: maxZ },
    size: { x: maxX - minX, y: maxY - minY, z: maxZ - minZ },
  };
}

function collectDistinctMaterialRoles(parts: readonly ProceduralPart[]): readonly MaterialRole[] {
  const seen = new Set<MaterialRole>();
  for (const part of parts) {
    seen.add(part.materialRole);
  }
  return Array.from(seen);
}

function estimateTriangleCount(parts: readonly ProceduralPart[]): number {
  let count = 0;
  for (const part of parts) {
    if (part.kind === 'box') {
      count += 12;
    } else {
      count += part.radialSegments * 4;
    }
  }
  return count;
}

function finalizeBlueprint(
  category: BlueprintCategory,
  requestedTier: LodDetailTier,
  effectiveTier: LodDetailTier,
  parts: readonly ProceduralPart[],
): CompositeMeshBlueprint {
  const boxParts: ProceduralBoxPart[] = [];
  for (const part of parts) {
    if (part.kind === 'box') {
      boxParts.push(part);
    }
  }

  return {
    category,
    requestedTier,
    effectiveTier,
    parts,
    materialRolesUsed: collectDistinctMaterialRoles(parts),
    boundsM: computeCompositeBounds(parts),
    triangleEstimate: estimateTriangleCount(parts),
    boxNormalAudit: auditBoxTriangleNormals(boxParts),
  };
}

function boxPart(
  id: string,
  label: string,
  materialRole: MaterialRole,
  positionM: Vec3Meters,
  widthM: number,
  heightM: number,
  depthM: number,
): ProceduralBoxPart {
  return {
    kind: 'box',
    id,
    label,
    materialRole,
    positionM,
    widthM,
    heightM,
    depthM,
  };
}

function cylinderPart(
  id: string,
  label: string,
  materialRole: MaterialRole,
  positionM: Vec3Meters,
  radiusTopM: number,
  radiusBottomM: number,
  heightM: number,
  radialSegments: number,
): ProceduralCylinderPart {
  return {
    kind: 'cylinder',
    id,
    label,
    materialRole,
    positionM,
    radiusTopM,
    radiusBottomM,
    heightM,
    radialSegments,
  };
}

/**
 * Generates a pure, deterministic procedural blueprint for an industrial building/warehouse.
 * - Large buildings (widthM >= 6 && depthM >= 4 && heightM >= 2.5) at 'high' tier compose
 *   >= 18 distinct parts across >= 4 material roles (concrete base, structural cladding,
 *   parapet roof with skylights, perimeter pilasters, glazing bands, industrial door with
 *   canopy & clearance header, and rooftop HVAC assemblies).
 * - Small buildings or 'low' tier fall back cleanly to a compact 3-part volume (<= 4 parts).
 */
export function buildIndustrialBuildingBlueprint(spec: IndustrialBuildingSpec): CompositeMeshBlueprint {
  assertPositiveFinite(spec.widthM, 'widthM');
  assertPositiveFinite(spec.depthM, 'depthM');
  assertPositiveFinite(spec.heightM, 'heightM');

  const { widthM, depthM, heightM, detailTier } = spec;
  const isLargeBuilding =
    widthM >= LARGE_BUILDING_MIN_DIMS_M.widthM &&
    depthM >= LARGE_BUILDING_MIN_DIMS_M.depthM &&
    heightM >= LARGE_BUILDING_MIN_DIMS_M.heightM;

  // Compact fallback for small buildings or low LOD tier (3 parts <= 4)
  if (!isLargeBuilding || detailTier === 'low') {
    const plinthH = heightM * 0.1;
    const roofCapH = heightM * 0.08;
    const shellH = heightM - plinthH - roofCapH;

    const compactParts: readonly ProceduralPart[] = [
      boxPart(
        'bldg-foundation-compact',
        'Concrete foundation plinth',
        'concrete_base',
        { x: 0, y: plinthH * 0.5, z: 0 },
        widthM,
        plinthH,
        depthM,
      ),
      boxPart(
        'bldg-shell-compact',
        'Industrial structural enclosure',
        'steel_cladding',
        { x: 0, y: plinthH + shellH * 0.5, z: 0 },
        widthM,
        shellH,
        depthM,
      ),
      boxPart(
        'bldg-roof-compact',
        'Roof membrane cap',
        'roof_membrane',
        { x: 0, y: plinthH + shellH + roofCapH * 0.5, z: 0 },
        widthM,
        roofCapH,
        depthM,
      ),
    ];

    return finalizeBlueprint('industrial_building', detailTier, 'low', compactParts);
  }

  // Shared dimensional metrics for large buildings ('medium' and 'high')
  const plinthH = clamp(heightM * 0.08, 0.22, 0.5);
  const roofDeckH = clamp(heightM * 0.05, 0.12, 0.25);
  const coreH = heightM - plinthH - roofDeckH;
  const coreW = widthM - 0.16;
  const coreD = depthM - 0.16;
  const roofTopY = plinthH + coreH + roofDeckH;
  const parapetH = clamp(heightM * 0.12, 0.28, 0.68);
  const parapetT = Math.min(0.22, coreW * 0.05, coreD * 0.05);
  const parapetCenterY = roofTopY + parapetH * 0.5;

  // Medium tier: simplified architectural silhouette (11 parts, 5 materials)
  if (detailTier === 'medium') {
    const glazingH = clamp(coreH * 0.2, 0.35, 1.0);
    const glazingY = plinthH + coreH * 0.72;
    const doorW = Math.min(3.2, coreW * 0.24);
    const doorH = Math.min(3.6, coreH * 0.75);
    const hvacW = clamp((coreW - 2 * parapetT) * 0.2, 0.8, 2.2);
    const hvacD = clamp((coreD - 2 * parapetT) * 0.24, 0.7, 1.5);
    const hvacH = clamp(heightM * 0.16, 0.48, 1.1);

    const mediumParts: readonly ProceduralPart[] = [
      boxPart(
        'bldg-foundation-plinth',
        'Concrete foundation plinth',
        'concrete_base',
        { x: 0, y: plinthH * 0.5, z: 0 },
        widthM,
        plinthH,
        depthM,
      ),
      boxPart(
        'bldg-structural-core',
        'Insulated steel cladding shell',
        'steel_cladding',
        { x: 0, y: plinthH + coreH * 0.5, z: 0 },
        coreW,
        coreH,
        coreD,
      ),
      boxPart(
        'bldg-roof-deck',
        'Flat roof waterproof membrane',
        'roof_membrane',
        { x: 0, y: plinthH + coreH + roofDeckH * 0.5, z: 0 },
        coreW,
        roofDeckH,
        coreD,
      ),
      boxPart(
        'bldg-parapet-front',
        'Front roof parapet wall',
        'steel_cladding',
        { x: 0, y: parapetCenterY, z: coreD * 0.5 - parapetT * 0.5 },
        coreW,
        parapetH,
        parapetT,
      ),
      boxPart(
        'bldg-parapet-rear',
        'Rear roof parapet wall',
        'steel_cladding',
        { x: 0, y: parapetCenterY, z: -(coreD * 0.5 - parapetT * 0.5) },
        coreW,
        parapetH,
        parapetT,
      ),
      boxPart(
        'bldg-parapet-left',
        'Left roof parapet wall',
        'steel_cladding',
        { x: -(coreW * 0.5 - parapetT * 0.5), y: parapetCenterY, z: 0 },
        parapetT,
        parapetH,
        coreD - 2 * parapetT,
      ),
      boxPart(
        'bldg-parapet-right',
        'Right roof parapet wall',
        'steel_cladding',
        { x: coreW * 0.5 - parapetT * 0.5, y: parapetCenterY, z: 0 },
        parapetT,
        parapetH,
        coreD - 2 * parapetT,
      ),
      boxPart(
        'bldg-glazing-front',
        'Front clerestory glazing band',
        'glazing_band',
        { x: 0, y: glazingY, z: coreD * 0.5 + 0.025 },
        coreW * 0.78,
        glazingH,
        0.05,
      ),
      boxPart(
        'bldg-glazing-rear',
        'Rear clerestory glazing band',
        'glazing_band',
        { x: 0, y: glazingY, z: -(coreD * 0.5 + 0.025) },
        coreW * 0.78,
        glazingH,
        0.05,
      ),
      boxPart(
        'bldg-door-leaf',
        'Industrial sectional roll-up door',
        'protective_cover',
        { x: 0, y: plinthH + doorH * 0.5, z: coreD * 0.5 + 0.04 },
        doorW,
        doorH,
        0.08,
      ),
      boxPart(
        'bldg-hvac-primary',
        'Rooftop HVAC condenser unit',
        'hvac_metal',
        { x: 0, y: roofTopY + hvacH * 0.5, z: 0 },
        hvacW,
        hvacH,
        hvacD,
      ),
    ];

    return finalizeBlueprint('industrial_building', detailTier, 'medium', mediumParts);
  }

  // High LOD tier for large buildings (>= 18 distinct parts across 7 materials)
  const parts: ProceduralPart[] = [];

  // 1. Concrete foundation plinth
  parts.push(
    boxPart(
      'bldg-foundation-plinth',
      'Reinforced concrete foundation plinth',
      'concrete_base',
      { x: 0, y: plinthH * 0.5, z: 0 },
      widthM,
      plinthH,
      depthM,
    ),
  );

  // 2. Main structural cladding body
  parts.push(
    boxPart(
      'bldg-structural-core',
      'Insulated steel cladding structural body',
      'steel_cladding',
      { x: 0, y: plinthH + coreH * 0.5, z: 0 },
      coreW,
      coreH,
      coreD,
    ),
  );

  // 3. Roof deck membrane + 4 perimeter parapet walls + 2 rooftop skylight monitors
  parts.push(
    boxPart(
      'bldg-roof-deck',
      'Roof slab waterproof membrane',
      'roof_membrane',
      { x: 0, y: plinthH + coreH + roofDeckH * 0.5, z: 0 },
      coreW,
      roofDeckH,
      coreD,
    ),
    boxPart(
      'bldg-parapet-front',
      'Front roof parapet wall',
      'steel_cladding',
      { x: 0, y: parapetCenterY, z: coreD * 0.5 - parapetT * 0.5 },
      coreW,
      parapetH,
      parapetT,
    ),
    boxPart(
      'bldg-parapet-rear',
      'Rear roof parapet wall',
      'steel_cladding',
      { x: 0, y: parapetCenterY, z: -(coreD * 0.5 - parapetT * 0.5) },
      coreW,
      parapetH,
      parapetT,
    ),
    boxPart(
      'bldg-parapet-left',
      'Left roof parapet wall',
      'steel_cladding',
      { x: -(coreW * 0.5 - parapetT * 0.5), y: parapetCenterY, z: 0 },
      parapetT,
      parapetH,
      coreD - 2 * parapetT,
    ),
    boxPart(
      'bldg-parapet-right',
      'Right roof parapet wall',
      'steel_cladding',
      { x: coreW * 0.5 - parapetT * 0.5, y: parapetCenterY, z: 0 },
      parapetT,
      parapetH,
      coreD - 2 * parapetT,
    ),
  );

  const innerRoofW = coreW - 2 * parapetT;
  const innerRoofD = coreD - 2 * parapetT;
  const skylightW = innerRoofW * 0.34;
  const skylightD = Math.min(1.1, innerRoofD * 0.24);
  const skylightH = clamp(parapetH * 0.65, 0.16, 0.38);
  const skylightZ = innerRoofD * 0.22;

  for (let i = 0; i < 2; i += 1) {
    const signX = i === 0 ? -1 : 1;
    parts.push(
      boxPart(
        `bldg-roof-skylight-${i + 1}`,
        `Rooftop skylight monitor ${i + 1}`,
        'glazing_band',
        { x: signX * innerRoofW * 0.24, y: roofTopY + skylightH * 0.5, z: skylightZ },
        skylightW,
        skylightH,
        skylightD,
      ),
    );
  }

  // 4. Perimeter structural pilasters (odd bay count preserves a centered industrial portal bay)
  const bayCountX = widthM >= 26 ? 7 : widthM >= 14 ? 5 : 3;
  const nominalBayX = coreW / bayCountX;
  const pilasterW = clamp(nominalBayX * 0.12, 0.18, 0.36);
  const pilasterProtrusion = 0.08;
  const usableSpanX = coreW - pilasterW;
  const bayPitchX = usableSpanX / bayCountX;
  const clearBayX = bayPitchX - pilasterW;
  const pilasterCenterY = plinthH + coreH * 0.5;

  for (let col = 0; col <= bayCountX; col += 1) {
    const cx = -usableSpanX * 0.5 + col * bayPitchX;
    parts.push(
      boxPart(
        `bldg-pilaster-front-${col + 1}`,
        `Front perimeter pilaster ${col + 1}`,
        'concrete_base',
        { x: cx, y: pilasterCenterY, z: coreD * 0.5 + pilasterProtrusion * 0.5 },
        pilasterW,
        coreH,
        pilasterProtrusion,
      ),
      boxPart(
        `bldg-pilaster-rear-${col + 1}`,
        `Rear perimeter pilaster ${col + 1}`,
        'concrete_base',
        { x: cx, y: pilasterCenterY, z: -(coreD * 0.5 + pilasterProtrusion * 0.5) },
        pilasterW,
        coreH,
        pilasterProtrusion,
      ),
    );
  }

  const sidePilasterOffsetsZ: readonly number[] = depthM >= 12 ? [-coreD * 0.22, coreD * 0.22] : [0];
  sidePilasterOffsetsZ.forEach((cz, idx) => {
    parts.push(
      boxPart(
        `bldg-pilaster-left-${idx + 1}`,
        `Left facade pilaster ${idx + 1}`,
        'concrete_base',
        { x: -(coreW * 0.5 + pilasterProtrusion * 0.5), y: pilasterCenterY, z: cz },
        pilasterProtrusion,
        coreH,
        pilasterW,
      ),
      boxPart(
        `bldg-pilaster-right-${idx + 1}`,
        `Right facade pilaster ${idx + 1}`,
        'concrete_base',
        { x: coreW * 0.5 + pilasterProtrusion * 0.5, y: pilasterCenterY, z: cz },
        pilasterProtrusion,
        coreH,
        pilasterW,
      ),
    );
  });

  // 5. Facade glazing bands (left/right outer bays on front and rear, plus left/right side ribbons)
  const glazingH = clamp(coreH * 0.22, 0.35, 1.15);
  const glazingY = plinthH + coreH * 0.72;
  const glazingThickness = 0.05;
  const outerBayCenterOffsetX = usableSpanX * 0.5 - bayPitchX * 0.5;
  const bayGlazingW = clearBayX * 0.84;

  parts.push(
    boxPart(
      'bldg-glazing-front-left',
      'Front left clerestory window band',
      'glazing_band',
      { x: -outerBayCenterOffsetX, y: glazingY, z: coreD * 0.5 + glazingThickness * 0.5 },
      bayGlazingW,
      glazingH,
      glazingThickness,
    ),
    boxPart(
      'bldg-glazing-front-right',
      'Front right clerestory window band',
      'glazing_band',
      { x: outerBayCenterOffsetX, y: glazingY, z: coreD * 0.5 + glazingThickness * 0.5 },
      bayGlazingW,
      glazingH,
      glazingThickness,
    ),
    boxPart(
      'bldg-glazing-rear-left',
      'Rear left clerestory window band',
      'glazing_band',
      { x: -outerBayCenterOffsetX, y: glazingY, z: -(coreD * 0.5 + glazingThickness * 0.5) },
      bayGlazingW,
      glazingH,
      glazingThickness,
    ),
    boxPart(
      'bldg-glazing-rear-right',
      'Rear right clerestory window band',
      'glazing_band',
      { x: outerBayCenterOffsetX, y: glazingY, z: -(coreD * 0.5 + glazingThickness * 0.5) },
      bayGlazingW,
      glazingH,
      glazingThickness,
    ),
  );

  const sideGlazingD = Math.max(0.6, (coreD * 0.5 - pilasterW) * 0.72);
  const sideGlazingZ = depthM >= 12 ? 0 : coreD * 0.25;
  parts.push(
    boxPart(
      'bldg-glazing-side-left',
      'Left elevation clerestory window band',
      'glazing_band',
      { x: -(coreW * 0.5 + glazingThickness * 0.5), y: glazingY, z: sideGlazingZ },
      glazingThickness,
      glazingH,
      sideGlazingD,
    ),
    boxPart(
      'bldg-glazing-side-right',
      'Right elevation clerestory window band',
      'glazing_band',
      { x: coreW * 0.5 + glazingThickness * 0.5, y: glazingY, z: sideGlazingZ },
      glazingThickness,
      glazingH,
      sideGlazingD,
    ),
  );

  // 6. Industrial loading door with concrete threshold apron, cantilevered canopy, and hazard clearance header
  const doorW = Math.min(3.4, clearBayX * 0.78);
  const doorH = Math.min(3.8, coreH * 0.76);
  const doorD = 0.08;
  const canopyW = Math.min(clearBayX * 0.94, doorW + 0.45);
  const canopyH = clamp(coreH * 0.06, 0.1, 0.18);
  const canopyD = clamp(depthM * 0.14, 0.55, 1.35);
  const apronD = canopyD * 0.9;
  const apronH = plinthH * 0.55;

  parts.push(
    boxPart(
      'bldg-loading-apron',
      'Concrete loading bay threshold apron',
      'concrete_base',
      { x: 0, y: apronH * 0.5, z: depthM * 0.5 + apronD * 0.5 },
      canopyW,
      apronH,
      apronD,
    ),
    boxPart(
      'bldg-industrial-door',
      'Industrial sectional overhead door',
      'protective_cover',
      { x: 0, y: plinthH + doorH * 0.5, z: coreD * 0.5 + doorD * 0.5 },
      doorW,
      doorH,
      doorD,
    ),
    boxPart(
      'bldg-door-canopy',
      'Cantilevered industrial door weather canopy',
      'steel_cladding',
      { x: 0, y: plinthH + doorH + canopyH * 0.5, z: coreD * 0.5 + canopyD * 0.5 },
      canopyW,
      canopyH,
      canopyD,
    ),
    boxPart(
      'bldg-door-hazard-header',
      'High-visibility door clearance stripe',
      'hazard_accent',
      { x: 0, y: plinthH + doorH + canopyH * 0.5, z: coreD * 0.5 + canopyD + 0.02 },
      canopyW,
      canopyH * 0.75,
      0.04,
    ),
  );

  // 7. Rooftop HVAC air-handling units (cabinet boxes + cylindrical exhaust fan shrouds)
  const hvacW = clamp(innerRoofW * 0.18, 0.72, 2.2);
  const hvacD = clamp(innerRoofD * 0.22, 0.6, 1.5);
  const hvacH = clamp(heightM * 0.18, 0.48, 1.25);
  const fanRadius = Math.min(hvacW, hvacD) * 0.3;
  const fanH = clamp(hvacH * 0.22, 0.12, 0.26);
  const hvacZ = -innerRoofD * 0.23;

  for (let i = 0; i < 2; i += 1) {
    const signX = i === 0 ? -1 : 1;
    const hx = signX * innerRoofW * 0.25;
    parts.push(
      boxPart(
        `bldg-hvac-unit-${i + 1}`,
        `Rooftop HVAC condenser cabinet ${i + 1}`,
        'hvac_metal',
        { x: hx, y: roofTopY + hvacH * 0.5, z: hvacZ },
        hvacW,
        hvacH,
        hvacD,
      ),
      cylinderPart(
        `bldg-hvac-fan-${i + 1}`,
        `Rooftop HVAC exhaust fan shroud ${i + 1}`,
        'hvac_metal',
        { x: hx, y: roofTopY + hvacH + fanH * 0.5, z: hvacZ },
        fanRadius,
        fanRadius,
        fanH,
        16,
      ),
    );
  }

  return finalizeBlueprint('industrial_building', detailTier, 'high', parts);
}

/**
 * Generates a pure, deterministic procedural blueprint for an environmental monitoring wellhead.
 * - In 'high' tier: composes >= 8 distinct parts across >= 4 material roles (2-step concrete pad,
 *   geomechanical casing pipe, tapered sanitary sealing collar, hinged protective metallic cover
 *   with top lid, locking hasp and padlock, and well identification nameplate).
 */
export function buildIndustrialWellheadBlueprint(spec: IndustrialWellheadSpec): CompositeMeshBlueprint {
  const casingRadiusM = spec.casingRadiusM ?? DEFAULT_WELL_CASING_RADIUS_M;
  assertPositiveFinite(casingRadiusM, 'casingRadiusM');

  const r = casingRadiusM;
  const { detailTier } = spec;

  if (detailTier === 'low') {
    const padH = r * 1.6;
    const casingH = r * 7.5;
    const capH = r * 0.55;

    const lowParts: readonly ProceduralPart[] = [
      boxPart(
        'well-pad-compact',
        'Concrete wellhead protection pad',
        'well_pad',
        { x: 0, y: padH * 0.5, z: 0 },
        r * 8,
        padH,
        r * 8,
      ),
      cylinderPart(
        'well-casing-compact',
        'Geomechanical monitoring casing standpipe',
        'well_casing',
        { x: 0, y: padH + casingH * 0.5, z: 0 },
        r * 1.35,
        r * 1.35,
        casingH,
        10,
      ),
      cylinderPart(
        'well-cap-compact',
        'Protective wellhead cap',
        'protective_cover',
        { x: 0, y: padH + casingH + capH * 0.5, z: 0 },
        r * 1.55,
        r * 1.55,
        capH,
        10,
      ),
    ];

    return finalizeBlueprint('monitoring_wellhead', detailTier, 'low', lowParts);
  }

  const lowerStepH = r * 1.4;
  const upperStepH = r * 1.1;
  const padTopY = lowerStepH + upperStepH;
  const casingH = r * 8.1;
  const housingRadius = r * 1.45;
  const housingH = r * 8.6;
  const lidH = r * 0.45;

  if (detailTier === 'medium') {
    const mediumParts: readonly ProceduralPart[] = [
      boxPart(
        'well-pad-lower-step',
        'Concrete base slab (lower step)',
        'concrete_base',
        { x: 0, y: lowerStepH * 0.5, z: 0 },
        r * 10,
        lowerStepH,
        r * 10,
      ),
      boxPart(
        'well-pad-upper-step',
        'Stepped concrete wellhead pad (upper step)',
        'well_pad',
        { x: 0, y: lowerStepH + upperStepH * 0.5, z: 0 },
        r * 6.8,
        upperStepH,
        r * 6.8,
      ),
      cylinderPart(
        'well-geomechanical-casing',
        'Internal geomechanical casing pipe',
        'well_casing',
        { x: 0, y: padTopY + casingH * 0.5, z: 0 },
        r,
        r,
        casingH,
        14,
      ),
      cylinderPart(
        'well-protective-housing',
        'Protective steel standpipe sleeve',
        'protective_cover',
        { x: 0, y: padTopY + housingH * 0.5, z: 0 },
        housingRadius,
        housingRadius,
        housingH,
        14,
      ),
      cylinderPart(
        'well-protective-lid',
        'Protective top lid',
        'protective_cover',
        { x: 0, y: padTopY + housingH + lidH * 0.5, z: 0 },
        housingRadius * 1.12,
        housingRadius * 1.15,
        lidH,
        14,
      ),
    ];

    return finalizeBlueprint('monitoring_wellhead', detailTier, 'medium', mediumParts);
  }

  // High LOD wellhead: 11 distinct parts across 6 material roles
  const collarH = r * 1.25;
  const hingeW = r * 0.85;
  const hingeH = r * 0.9;
  const hingeD = r * 0.55;
  const haspW = r * 0.55;
  const haspH = r * 0.95;
  const haspD = r * 0.65;
  const padlockW = r * 0.5;
  const padlockH = r * 0.62;
  const padlockD = r * 0.34;
  const plateMountW = r * 1.75;
  const plateMountH = r * 1.15;
  const plateMountD = r * 0.16;
  const plateFaceW = r * 1.55;
  const plateFaceH = r * 0.95;
  const plateFaceD = r * 0.08;
  const housingTopY = padTopY + housingH;

  const highParts: readonly ProceduralPart[] = [
    // 1-2. 2-step concrete pad
    boxPart(
      'well-pad-lower-step',
      'Concrete footing pad (lower step)',
      'concrete_base',
      { x: 0, y: lowerStepH * 0.5, z: 0 },
      r * 10,
      lowerStepH,
      r * 10,
    ),
    boxPart(
      'well-pad-upper-step',
      'Concrete sanitary apron pad (upper step)',
      'well_pad',
      { x: 0, y: lowerStepH + upperStepH * 0.5, z: 0 },
      r * 6.8,
      upperStepH,
      r * 6.8,
    ),
    // 3. Internal geomechanical casing pipe
    cylinderPart(
      'well-geomechanical-casing',
      'Geomechanical monitoring casing pipe',
      'well_casing',
      { x: 0, y: padTopY + casingH * 0.5, z: 0 },
      r,
      r,
      casingH,
      20,
    ),
    // 4. Tapered sanitary sealing collar
    cylinderPart(
      'well-sealing-collar',
      'Tapered annular sanitary sealing collar',
      'steel_cladding',
      { x: 0, y: padTopY + collarH * 0.5, z: 0 },
      r * 1.65,
      r * 2.1,
      collarH,
      20,
    ),
    // 5-9. Articulated metallic protective cover, rear hinge, hinged lid, front lock hasp & padlock
    cylinderPart(
      'well-protective-housing',
      'Heavy-duty metallic protective cover sleeve',
      'protective_cover',
      { x: 0, y: padTopY + housingH * 0.5, z: 0 },
      housingRadius,
      housingRadius,
      housingH,
      20,
    ),
    boxPart(
      'well-protective-hinge',
      'Articulated protective cover hinge knuckle',
      'protective_cover',
      { x: 0, y: housingTopY - hingeH * 0.25, z: -(housingRadius + hingeD * 0.45) },
      hingeW,
      hingeH,
      hingeD,
    ),
    cylinderPart(
      'well-protective-lid',
      'Articulated protective top lid',
      'protective_cover',
      { x: 0, y: housingTopY + lidH * 0.5, z: 0 },
      housingRadius * 1.12,
      housingRadius * 1.16,
      lidH,
      20,
    ),
    boxPart(
      'well-lock-hasp',
      'Protective cover locking latch hasp',
      'hazard_accent',
      { x: 0, y: housingTopY - haspH * 0.2, z: housingRadius + haspD * 0.45 },
      haspW,
      haspH,
      haspD,
    ),
    boxPart(
      'well-security-padlock',
      'Wellhead security padlock body',
      'hazard_accent',
      { x: 0, y: housingTopY - haspH * 0.72 - padlockH * 0.35, z: housingRadius + haspD * 0.72 },
      padlockW,
      padlockH,
      padlockD,
    ),
    // 10-11. Well identification nameplate assembly
    boxPart(
      'well-id-plate-mount',
      'Well identification nameplate backing bracket',
      'steel_cladding',
      { x: 0, y: padTopY + housingH * 0.52, z: housingRadius + plateMountD * 0.5 },
      plateMountW,
      plateMountH,
      plateMountD,
    ),
    boxPart(
      'well-id-plate-face',
      'Engraved well identification nameplate',
      'hazard_accent',
      { x: 0, y: padTopY + housingH * 0.52, z: housingRadius + plateMountD + plateFaceD * 0.5 },
      plateFaceW,
      plateFaceH,
      plateFaceD,
    ),
  ];

  return finalizeBlueprint('monitoring_wellhead', detailTier, 'high', highParts);
}
