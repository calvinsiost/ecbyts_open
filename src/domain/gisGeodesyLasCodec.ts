// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-039).

// ============================================================================
// 1. Machine-Readable Error Contract
// ============================================================================

export type GisGeodesyLasErrorCode =
  | 'GEODESY_INVALID_COORDINATE'
  | 'UTM_LATITUDE_OUT_OF_RANGE'
  | 'UTM_LONGITUDE_OUT_OF_RANGE'
  | 'UTM_INVALID_ZONE'
  | 'UTM_INVALID_HEMISPHERE'
  | 'UTM_COORDINATE_OUT_OF_RANGE'
  | 'GEOJSON_INVALID_JSON'
  | 'GEOJSON_INVALID_COLLECTION'
  | 'GEOJSON_INVALID_FEATURE'
  | 'GEOJSON_UNSUPPORTED_GEOMETRY'
  | 'GEOJSON_INVALID_POSITION'
  | 'GEOJSON_INVALID_LINESTRING'
  | 'GEOJSON_INVALID_POLYGON'
  | 'GEOJSON_RING_TOO_SHORT'
  | 'GEOJSON_UNCLOSED_RING'
  | 'GEOJSON_INVALID_BBOX'
  | 'KML_INVALID_DOCUMENT'
  | 'KML_INVALID_COORDINATE'
  | 'KML_UNSUPPORTED_GEOMETRY'
  | 'KML_UNCLOSED_RING'
  | 'LAS_EMPTY_INPUT'
  | 'LAS_MISSING_SECTION'
  | 'LAS_UNSUPPORTED_VERSION'
  | 'LAS_INVALID_HEADER_LINE'
  | 'LAS_INVALID_HEADER_NUMBER'
  | 'LAS_NO_CURVES'
  | 'LAS_DUPLICATE_CURVE'
  | 'LAS_COLUMN_COUNT_MISMATCH'
  | 'LAS_INVALID_ASCII_VALUE';

export class GisGeodesyLasError extends Error {
  readonly code: GisGeodesyLasErrorCode;
  readonly details?: Readonly<Record<string, string | number | boolean>>;

  constructor(
    code: GisGeodesyLasErrorCode,
    message: string,
    details?: Readonly<Record<string, string | number | boolean>>,
  ) {
    super(message);
    this.name = 'GisGeodesyLasError';
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

// ============================================================================
// 2. Exact Geodesy Engine (WGS 84, GRS 80 / SIRGAS 2000, Int. 1967 / SAD 69)
// ============================================================================

export type UtmDatum = 'WGS84' | 'SIRGAS2000';
export type UtmHemisphere = 'N' | 'S';
export type EllipsoidKey = 'WGS84' | 'GRS80_SIRGAS2000' | 'SAD69_INT1967';

export interface ReferenceEllipsoid {
  readonly key: EllipsoidKey;
  readonly name: string;
  readonly epsgCode: string;
  readonly semiMajorAxisM: number; // a (meters)
  readonly inverseFlattening: number; // 1 / f
  readonly flattening: number; // f
  readonly semiMinorAxisM: number; // b = a * (1 - f)
  readonly eccentricitySq: number; // e^2 = 2f - f^2
  readonly secondEccentricitySq: number; // e'^2 = e^2 / (1 - e^2)
}

function buildEllipsoid(
  key: EllipsoidKey,
  name: string,
  epsgCode: string,
  semiMajorAxisM: number,
  inverseFlattening: number,
): ReferenceEllipsoid {
  const flattening = 1 / inverseFlattening;
  const semiMinorAxisM = semiMajorAxisM * (1 - flattening);
  const eccentricitySq = 2 * flattening - flattening * flattening;
  const secondEccentricitySq = eccentricitySq / (1 - eccentricitySq);
  return {
    key,
    name,
    epsgCode,
    semiMajorAxisM,
    inverseFlattening,
    flattening,
    semiMinorAxisM,
    eccentricitySq,
    secondEccentricitySq,
  };
}

export const ELLIPSOIDS: Readonly<Record<EllipsoidKey, ReferenceEllipsoid>> = {
  WGS84: buildEllipsoid('WGS84', 'WGS 84', 'EPSG:7030', 6378137.0, 298.257223563),
  GRS80_SIRGAS2000: buildEllipsoid(
    'GRS80_SIRGAS2000',
    'GRS 1980 (SIRGAS 2000)',
    'EPSG:7019',
    6378137.0,
    298.257222101,
  ),
  SAD69_INT1967: buildEllipsoid(
    'SAD69_INT1967',
    'International 1967 (SAD 69)',
    'EPSG:7050',
    6378160.0,
    298.25,
  ),
};

export interface Helmert7Parameters {
  readonly dxM: number; // Translation X (meters)
  readonly dyM: number; // Translation Y (meters)
  readonly dzM: number; // Translation Z (meters)
  readonly rxArcSec: number; // Rotation about X axis (arc-seconds, position vector)
  readonly ryArcSec: number; // Rotation about Y axis (arc-seconds, position vector)
  readonly rzArcSec: number; // Rotation about Z axis (arc-seconds, position vector)
  readonly scalePpm: number; // Scale difference (parts per million)
}

// IBGE Resolution PR 01/2005 (SAD 69 realization 1996 -> SIRGAS 2000, EPSG:15485)
export const IBGE_SAD69_TO_SIRGAS2000_HELMERT: Helmert7Parameters = {
  dxM: -67.35,
  dyM: 3.88,
  dzM: -38.22,
  rxArcSec: 0,
  ryArcSec: 0,
  rzArcSec: 0,
  scalePpm: 0,
};

export interface UtmCoordinate {
  readonly eastingM: number;
  readonly northingM: number;
  readonly zoneNumber: number;
  readonly hemisphere: UtmHemisphere;
  readonly epsgCode: string;
  readonly datum: UtmDatum;
}

export interface UtmInverseResult {
  readonly latDeg: number;
  readonly lonDeg: number;
  readonly datum: UtmDatum;
}

export interface EcefCoordinate {
  readonly xM: number;
  readonly yM: number;
  readonly zM: number;
}

export interface GeodeticCoordinate {
  readonly latDeg: number;
  readonly lonDeg: number;
  readonly heightM: number;
}

export interface GeodeticTransformResult {
  readonly latDeg: number;
  readonly lonDeg: number;
  readonly heightM: number;
  readonly sourceDatum: 'SAD69';
  readonly targetDatum: 'SIRGAS2000';
  readonly ecefSourceM: readonly [number, number, number];
  readonly ecefTargetM: readonly [number, number, number];
  readonly horizontalShiftM: number;
  readonly verticalShiftM: number;
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const ARCSEC_TO_RAD = Math.PI / (180 * 3600);
const UTM_SCALE_FACTOR = 0.9996;
const UTM_FALSE_EASTING_M = 500000.0;
const UTM_SOUTH_FALSE_NORTHING_M = 10000000.0;

function getEllipsoidForUtmDatum(datum: UtmDatum): ReferenceEllipsoid {
  return datum === 'WGS84' ? ELLIPSOIDS.WGS84 : ELLIPSOIDS.GRS80_SIRGAS2000;
}

function resolveUtmEpsgCode(
  zoneNumber: number,
  hemisphere: UtmHemisphere,
  datum: UtmDatum,
): string {
  if (datum === 'WGS84') {
    const base = hemisphere === 'N' ? 32600 : 32700;
    return `EPSG:${base + zoneNumber}`;
  }
  // Official EPSG SIRGAS 2000 UTM zones: 11N..22N (31965..31976), 17S..25S (31977..31985)
  if (hemisphere === 'N' && zoneNumber >= 11 && zoneNumber <= 22) {
    return `EPSG:${31954 + zoneNumber}`;
  }
  if (hemisphere === 'S' && zoneNumber >= 17 && zoneNumber <= 25) {
    return `EPSG:${31960 + zoneNumber}`;
  }
  return `SIRGAS2000:UTM-${zoneNumber}${hemisphere}`;
}

function computeUtmZoneNumber(latDeg: number, lonDeg: number): number {
  const normalizedLon = lonDeg === 180 ? 179.999999999 : lonDeg;
  let zone = Math.floor((normalizedLon + 180) / 6) + 1;
  if (zone < 1) {
    zone = 1;
  } else if (zone > 60) {
    zone = 60;
  }
  // Standard UTM special zone exceptions for southern Norway and Svalbard
  if (latDeg >= 56.0 && latDeg < 64.0 && lonDeg >= 3.0 && lonDeg < 12.0) {
    return 32;
  }
  if (latDeg >= 72.0 && latDeg <= 84.0) {
    if (lonDeg >= 0.0 && lonDeg < 9.0) return 31;
    if (lonDeg >= 9.0 && lonDeg < 21.0) return 33;
    if (lonDeg >= 21.0 && lonDeg < 33.0) return 35;
    if (lonDeg >= 33.0 && lonDeg < 42.0) return 37;
  }
  return zone;
}

function computeMeridionalArcCoefficients(e2: number): readonly [number, number, number, number] {
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const c0 = 1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256;
  const c2 = -((3 * e2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024);
  const c4 = (15 * e4) / 256 + (45 * e6) / 1024;
  const c6 = -(35 * e6) / 3072;
  return [c0, c2, c4, c6];
}

function computeMeridionalArcM(phiRad: number, ellipsoid: ReferenceEllipsoid): number {
  const [c0, c2, c4, c6] = computeMeridionalArcCoefficients(ellipsoid.eccentricitySq);
  return (
    ellipsoid.semiMajorAxisM *
    (c0 * phiRad + c2 * Math.sin(2 * phiRad) + c4 * Math.sin(4 * phiRad) + c6 * Math.sin(6 * phiRad))
  );
}

function solveFootpointLatitudeRad(meridionalArcM: number, ellipsoid: ReferenceEllipsoid): number {
  const [c0, c2, c4, c6] = computeMeridionalArcCoefficients(ellipsoid.eccentricitySq);
  const targetNormalized = meridionalArcM / ellipsoid.semiMajorAxisM;
  let phi = targetNormalized / c0;
  // Newton-Raphson converges to machine epsilon (< 1e-15 rad) in <= 4 iterations
  for (let iter = 0; iter < 6; iter += 1) {
    const fVal =
      c0 * phi + c2 * Math.sin(2 * phi) + c4 * Math.sin(4 * phi) + c6 * Math.sin(6 * phi) - targetNormalized;
    const fDeriv = c0 + 2 * c2 * Math.cos(2 * phi) + 4 * c4 * Math.cos(4 * phi) + 6 * c6 * Math.cos(6 * phi);
    const delta = fVal / fDeriv;
    phi -= delta;
    if (Math.abs(delta) < 1e-15) {
      break;
    }
  }
  return phi;
}

export function latLonToUtm(
  latDeg: number,
  lonDeg: number,
  datum: UtmDatum = 'SIRGAS2000',
): UtmCoordinate {
  if (!Number.isFinite(latDeg) || !Number.isFinite(lonDeg)) {
    throw new GisGeodesyLasError('GEODESY_INVALID_COORDINATE', 'Latitude and longitude must be finite numbers.');
  }
  if (latDeg < -80 || latDeg > 84) {
    throw new GisGeodesyLasError(
      'UTM_LATITUDE_OUT_OF_RANGE',
      'UTM projection is defined for latitudes between -80 and +84 degrees.',
      { latDeg },
    );
  }
  if (lonDeg < -180 || lonDeg > 180) {
    throw new GisGeodesyLasError(
      'UTM_LONGITUDE_OUT_OF_RANGE',
      'Longitude must be between -180 and +180 degrees.',
      { lonDeg },
    );
  }

  const ellipsoid = getEllipsoidForUtmDatum(datum);
  const zoneNumber = computeUtmZoneNumber(latDeg, lonDeg);
  const hemisphere: UtmHemisphere = latDeg < 0 ? 'S' : 'N';
  const centralMeridianDeg = 6 * zoneNumber - 183;

  const phi = latDeg * DEG_TO_RAD;
  const lambda = lonDeg * DEG_TO_RAD;
  const lambda0 = centralMeridianDeg * DEG_TO_RAD;

  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const tanPhi = Math.tan(phi);

  const a = ellipsoid.semiMajorAxisM;
  const e2 = ellipsoid.eccentricitySq;
  const ep2 = ellipsoid.secondEccentricitySq;

  const nu = a / Math.sqrt(1 - e2 * sinPhi * sinPhi);
  const tVal = tanPhi * tanPhi;
  const cVal = ep2 * cosPhi * cosPhi;
  const aTerm = (lambda - lambda0) * cosPhi;
  const a2 = aTerm * aTerm;
  const a3 = a2 * aTerm;
  const a4 = a2 * a2;
  const a5 = a4 * aTerm;
  const a6 = a4 * a2;

  const meridionalArc = computeMeridionalArcM(phi, ellipsoid);

  const eastingM =
    UTM_FALSE_EASTING_M +
    UTM_SCALE_FACTOR *
      nu *
      (aTerm +
        ((1 - tVal + cVal) * a3) / 6 +
        ((5 - 18 * tVal + tVal * tVal + 72 * cVal - 58 * ep2) * a5) / 120);

  const rawNorthing =
    UTM_SCALE_FACTOR *
    (meridionalArc +
      nu *
        tanPhi *
        (a2 / 2 +
          ((5 - tVal + 9 * cVal + 4 * cVal * cVal) * a4) / 24 +
          ((61 - 58 * tVal + tVal * tVal + 600 * cVal - 330 * ep2) * a6) / 720));

  const northingM = hemisphere === 'S' ? rawNorthing + UTM_SOUTH_FALSE_NORTHING_M : rawNorthing;
  const epsgCode = resolveUtmEpsgCode(zoneNumber, hemisphere, datum);

  return {
    eastingM,
    northingM,
    zoneNumber,
    hemisphere,
    epsgCode,
    datum,
  };
}

export function utmToLatLon(
  eastingM: number,
  northingM: number,
  zoneNumber: number,
  hemisphere: UtmHemisphere,
  datum: UtmDatum = 'SIRGAS2000',
): UtmInverseResult {
  if (!Number.isFinite(eastingM) || !Number.isFinite(northingM)) {
    throw new GisGeodesyLasError('GEODESY_INVALID_COORDINATE', 'UTM easting and northing must be finite numbers.');
  }
  if (!Number.isInteger(zoneNumber) || zoneNumber < 1 || zoneNumber > 60) {
    throw new GisGeodesyLasError('UTM_INVALID_ZONE', 'UTM zoneNumber must be an integer between 1 and 60.', {
      zoneNumber,
    });
  }
  if (hemisphere !== 'N' && hemisphere !== 'S') {
    throw new GisGeodesyLasError('UTM_INVALID_HEMISPHERE', "UTM hemisphere must be 'N' or 'S'.");
  }
  if (eastingM < 0 || eastingM > 1000000 || northingM < -1000000 || northingM > 11000000) {
    throw new GisGeodesyLasError(
      'UTM_COORDINATE_OUT_OF_RANGE',
      'UTM coordinates fall outside valid planar bounds.',
      { eastingM, northingM },
    );
  }

  const ellipsoid = getEllipsoidForUtmDatum(datum);
  const a = ellipsoid.semiMajorAxisM;
  const e2 = ellipsoid.eccentricitySq;
  const ep2 = ellipsoid.secondEccentricitySq;

  const x = eastingM - UTM_FALSE_EASTING_M;
  const y = hemisphere === 'S' ? northingM - UTM_SOUTH_FALSE_NORTHING_M : northingM;
  const meridionalArc = y / UTM_SCALE_FACTOR;
  const phi1 = solveFootpointLatitudeRad(meridionalArc, ellipsoid);

  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const tanPhi1 = Math.tan(phi1);

  const oneMinusE2Sin2 = 1 - e2 * sinPhi1 * sinPhi1;
  const nu1 = a / Math.sqrt(oneMinusE2Sin2);
  const rho1 = (a * (1 - e2)) / (oneMinusE2Sin2 * Math.sqrt(oneMinusE2Sin2));
  const c1 = ep2 * cosPhi1 * cosPhi1;
  const t1 = tanPhi1 * tanPhi1;
  const d = x / (nu1 * UTM_SCALE_FACTOR);
  const d2 = d * d;
  const d3 = d2 * d;
  const d4 = d2 * d2;
  const d5 = d4 * d;
  const d6 = d4 * d2;

  const latRad =
    phi1 -
    ((nu1 * tanPhi1) / rho1) *
      (d2 / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * ep2) * d4) / 24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * ep2 - 3 * c1 * c1) * d6) / 720);

  const centralMeridianRad = (6 * zoneNumber - 183) * DEG_TO_RAD;
  const lonRad =
    centralMeridianRad +
    (d -
      ((1 + 2 * t1 + c1) * d3) / 6 +
      ((5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * ep2 + 24 * t1 * t1) * d5) / 120) /
      cosPhi1;

  return {
    latDeg: latRad * RAD_TO_DEG,
    lonDeg: lonRad * RAD_TO_DEG,
    datum,
  };
}

export function geodeticToEcef(
  latDeg: number,
  lonDeg: number,
  heightM: number,
  ellipsoid: ReferenceEllipsoid,
): EcefCoordinate {
  if (!Number.isFinite(latDeg) || !Number.isFinite(lonDeg) || !Number.isFinite(heightM)) {
    throw new GisGeodesyLasError(
      'GEODESY_INVALID_COORDINATE',
      'Geodetic coordinates and ellipsoidal height must be finite numbers.',
    );
  }
  if (latDeg < -90 || latDeg > 90 || lonDeg < -180 || lonDeg > 180) {
    throw new GisGeodesyLasError(
      'GEODESY_INVALID_COORDINATE',
      'Latitude must be in [-90, 90] and longitude in [-180, 180].',
      { latDeg, lonDeg },
    );
  }

  const phi = latDeg * DEG_TO_RAD;
  const lambda = lonDeg * DEG_TO_RAD;
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const nu = ellipsoid.semiMajorAxisM / Math.sqrt(1 - ellipsoid.eccentricitySq * sinPhi * sinPhi);

  return {
    xM: (nu + heightM) * cosPhi * Math.cos(lambda),
    yM: (nu + heightM) * cosPhi * Math.sin(lambda),
    zM: (nu * (1 - ellipsoid.eccentricitySq) + heightM) * sinPhi,
  };
}

export function ecefToGeodetic(
  xM: number,
  yM: number,
  zM: number,
  ellipsoid: ReferenceEllipsoid,
): GeodeticCoordinate {
  if (!Number.isFinite(xM) || !Number.isFinite(yM) || !Number.isFinite(zM)) {
    throw new GisGeodesyLasError('GEODESY_INVALID_COORDINATE', 'ECEF coordinates must be finite numbers.');
  }

  const a = ellipsoid.semiMajorAxisM;
  const b = ellipsoid.semiMinorAxisM;
  const e2 = ellipsoid.eccentricitySq;
  const ep2 = ellipsoid.secondEccentricitySq;

  const p = Math.hypot(xM, yM);
  const lonRad = Math.atan2(yM, xM);

  if (p < 1e-12) {
    const latDeg = zM >= 0 ? 90 : -90;
    const heightM = Math.abs(zM) - b;
    return { latDeg, lonDeg: lonRad * RAD_TO_DEG, heightM };
  }

  // Bowring initial estimate followed by iterative geodetic latitude convergence
  const theta = Math.atan2(zM * a, p * b);
  const sinTheta = Math.sin(theta);
  const cosTheta = Math.cos(theta);
  let phi = Math.atan2(
    zM + ep2 * b * sinTheta * sinTheta * sinTheta,
    p - e2 * a * cosTheta * cosTheta * cosTheta,
  );

  let nu = a;
  for (let iter = 0; iter < 8; iter += 1) {
    const sinPhi = Math.sin(phi);
    nu = a / Math.sqrt(1 - e2 * sinPhi * sinPhi);
    const nextPhi = Math.atan2(zM + e2 * nu * sinPhi, p);
    const delta = Math.abs(nextPhi - phi);
    phi = nextPhi;
    if (delta < 1e-15) {
      break;
    }
  }

  const sinFinal = Math.sin(phi);
  const cosFinal = Math.cos(phi);
  nu = a / Math.sqrt(1 - e2 * sinFinal * sinFinal);
  const heightM =
    Math.abs(cosFinal) > 1e-6 ? p / cosFinal - nu : zM / sinFinal - nu * (1 - e2);

  return {
    latDeg: phi * RAD_TO_DEG,
    lonDeg: lonRad * RAD_TO_DEG,
    heightM,
  };
}

export function applyHelmert7Parameters(
  source: EcefCoordinate,
  params: Helmert7Parameters,
): EcefCoordinate {
  const scaleFactor = 1 + params.scalePpm * 1e-6;
  const rx = params.rxArcSec * ARCSEC_TO_RAD;
  const ry = params.ryArcSec * ARCSEC_TO_RAD;
  const rz = params.rzArcSec * ARCSEC_TO_RAD;

  // Position Vector 7-parameter transformation (EPSG Method 9606)
  const xM = params.dxM + scaleFactor * (source.xM - rz * source.yM + ry * source.zM);
  const yM = params.dyM + scaleFactor * (rz * source.xM + source.yM - rx * source.zM);
  const zM = params.dzM + scaleFactor * (-ry * source.xM + rx * source.yM + source.zM);

  return { xM, yM, zM };
}

export function computeEllipsoidalDistanceM(
  lat1Deg: number,
  lon1Deg: number,
  lat2Deg: number,
  lon2Deg: number,
  ellipsoid: ReferenceEllipsoid = ELLIPSOIDS.GRS80_SIRGAS2000,
): number {
  if (
    !Number.isFinite(lat1Deg) ||
    !Number.isFinite(lon1Deg) ||
    !Number.isFinite(lat2Deg) ||
    !Number.isFinite(lon2Deg)
  ) {
    throw new GisGeodesyLasError('GEODESY_INVALID_COORDINATE', 'Distance coordinates must be finite numbers.');
  }

  const phi1 = lat1Deg * DEG_TO_RAD;
  const phi2 = lat2Deg * DEG_TO_RAD;
  const dPhi = phi2 - phi1;
  let dLambda = (lon2Deg - lon1Deg) * DEG_TO_RAD;
  if (dLambda > Math.PI) dLambda -= 2 * Math.PI;
  if (dLambda < -Math.PI) dLambda += 2 * Math.PI;

  // High-precision local ellipsoidal tangent metric for separations under ~10 km
  if (Math.abs(dPhi) < 0.0015 && Math.abs(dLambda) < 0.0015) {
    const midPhi = 0.5 * (phi1 + phi2);
    const sinMid = Math.sin(midPhi);
    const denom = 1 - ellipsoid.eccentricitySq * sinMid * sinMid;
    const meridionalRadius =
      (ellipsoid.semiMajorAxisM * (1 - ellipsoid.eccentricitySq)) / (denom * Math.sqrt(denom));
    const primeVerticalRadius = ellipsoid.semiMajorAxisM / Math.sqrt(denom);
    const dNorth = dPhi * meridionalRadius;
    const dEast = dLambda * primeVerticalRadius * Math.cos(midPhi);
    return Math.hypot(dEast, dNorth);
  }

  // Mean-radius Haversine for longer separations
  const meanRadiusM = (2 * ellipsoid.semiMajorAxisM + ellipsoid.semiMinorAxisM) / 3;
  const sinHalfPhi = Math.sin(dPhi / 2);
  const sinHalfLambda = Math.sin(dLambda / 2);
  const h =
    sinHalfPhi * sinHalfPhi + Math.cos(phi1) * Math.cos(phi2) * sinHalfLambda * sinHalfLambda;
  return 2 * meanRadiusM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function transformSad69ToSirgas2000Helmert(
  latDeg: number,
  lonDeg: number,
  heightM = 0,
): GeodeticTransformResult {
  const ecefSource = geodeticToEcef(latDeg, lonDeg, heightM, ELLIPSOIDS.SAD69_INT1967);
  const ecefTarget = applyHelmert7Parameters(ecefSource, IBGE_SAD69_TO_SIRGAS2000_HELMERT);
  const target = ecefToGeodetic(
    ecefTarget.xM,
    ecefTarget.yM,
    ecefTarget.zM,
    ELLIPSOIDS.GRS80_SIRGAS2000,
  );

  const horizontalShiftM = computeEllipsoidalDistanceM(
    latDeg,
    lonDeg,
    target.latDeg,
    target.lonDeg,
    ELLIPSOIDS.GRS80_SIRGAS2000,
  );

  return {
    latDeg: target.latDeg,
    lonDeg: target.lonDeg,
    heightM: target.heightM,
    sourceDatum: 'SAD69',
    targetDatum: 'SIRGAS2000',
    ecefSourceM: [ecefSource.xM, ecefSource.yM, ecefSource.zM],
    ecefTargetM: [ecefTarget.xM, ecefTarget.yM, ecefTarget.zM],
    horizontalShiftM,
    verticalShiftM: target.heightM - heightM,
  };
}

// ============================================================================
// 3. GeoJSON Codec (RFC 7946: Point, LineString, Polygon 2D/3D + BBox)
// ============================================================================

export type GeoJsonPosition2D = readonly [number, number];
export type GeoJsonPosition3D = readonly [number, number, number];
export type GeoJsonPosition = GeoJsonPosition2D | GeoJsonPosition3D;

export type GeoJsonBoundingBox2D = readonly [number, number, number, number];
export type GeoJsonBoundingBox3D = readonly [number, number, number, number, number, number];
export type GeoJsonBoundingBox = GeoJsonBoundingBox2D | GeoJsonBoundingBox3D;

export interface GeoJsonPointGeometry {
  readonly type: 'Point';
  readonly coordinates: GeoJsonPosition;
}

export interface GeoJsonLineStringGeometry {
  readonly type: 'LineString';
  readonly coordinates: readonly GeoJsonPosition[];
}

export interface GeoJsonPolygonGeometry {
  readonly type: 'Polygon';
  readonly coordinates: readonly (readonly GeoJsonPosition[])[];
}

export type GeoJsonGeometry =
  | GeoJsonPointGeometry
  | GeoJsonLineStringGeometry
  | GeoJsonPolygonGeometry;

export type GeoJsonPropertyValue =
  | string
  | number
  | boolean
  | null
  | readonly GeoJsonPropertyValue[]
  | { readonly [key: string]: GeoJsonPropertyValue };

export interface GeoJsonFeature {
  readonly type: 'Feature';
  readonly id?: string | number;
  readonly geometry: GeoJsonGeometry;
  readonly properties: Readonly<Record<string, GeoJsonPropertyValue>>;
  readonly bbox?: GeoJsonBoundingBox;
}

export interface GeoJsonFeatureCollection {
  readonly type: 'FeatureCollection';
  readonly features: readonly GeoJsonFeature[];
  readonly bbox?: GeoJsonBoundingBox;
}

export interface GeoJsonExportOptions {
  readonly includeBbox?: boolean;
  readonly pretty?: boolean;
}

const FORBIDDEN_RECORD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateGeoJsonPosition(raw: unknown, context: string): GeoJsonPosition {
  if (!Array.isArray(raw) || (raw.length !== 2 && raw.length !== 3)) {
    throw new GisGeodesyLasError(
      'GEOJSON_INVALID_POSITION',
      `GeoJSON position in ${context} must be a 2D [lon, lat] or 3D [lon, lat, alt] numeric array.`,
    );
  }
  const lon = raw[0];
  const lat = raw[1];
  if (typeof lon !== 'number' || !Number.isFinite(lon) || typeof lat !== 'number' || !Number.isFinite(lat)) {
    throw new GisGeodesyLasError(
      'GEOJSON_INVALID_POSITION',
      `GeoJSON longitude and latitude in ${context} must be finite numbers.`,
    );
  }
  if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
    throw new GisGeodesyLasError(
      'GEOJSON_INVALID_POSITION',
      `GeoJSON coordinates out of WGS 84 geographic bounds in ${context}.`,
      { lon, lat },
    );
  }
  if (raw.length === 3) {
    const alt = raw[2];
    if (typeof alt !== 'number' || !Number.isFinite(alt)) {
      throw new GisGeodesyLasError(
        'GEOJSON_INVALID_POSITION',
        `GeoJSON altitude in ${context} must be a finite number.`,
      );
    }
    return [lon, lat, alt];
  }
  return [lon, lat];
}

function positionsAreEqual(a: GeoJsonPosition, b: GeoJsonPosition): boolean {
  if (a.length !== b.length) {
    return false;
  }
  if (a[0] !== b[0] || a[1] !== b[1]) {
    return false;
  }
  if (a.length === 3 && b.length === 3) {
    return a[2] === b[2];
  }
  return true;
}

function validateClosedRing(
  rawRing: unknown,
  context: string,
  errorCodeShort: 'GEOJSON_RING_TOO_SHORT' | 'KML_UNCLOSED_RING',
  errorCodeUnclosed: 'GEOJSON_UNCLOSED_RING' | 'KML_UNCLOSED_RING',
): readonly GeoJsonPosition[] {
  if (!Array.isArray(rawRing)) {
    throw new GisGeodesyLasError('GEOJSON_INVALID_POLYGON', `Polygon ring in ${context} must be an array.`);
  }
  if (rawRing.length < 4) {
    throw new GisGeodesyLasError(
      errorCodeShort,
      `Linear ring in ${context} must contain at least 4 positions to form a closed polygon.`,
      { positionCount: rawRing.length },
    );
  }
  const positions: GeoJsonPosition[] = [];
  for (let i = 0; i < rawRing.length; i += 1) {
    positions.push(validateGeoJsonPosition(rawRing[i], `${context}[${i}]`));
  }
  const first = positions[0];
  const last = positions[positions.length - 1];
  if (first === undefined || last === undefined || !positionsAreEqual(first, last)) {
    throw new GisGeodesyLasError(
      errorCodeUnclosed,
      `Linear ring in ${context} is not strictly closed (first and last positions must match exactly).`,
    );
  }
  return positions;
}

function validateGeoJsonGeometry(raw: unknown, featureIndex: number): GeoJsonGeometry {
  if (!isPlainRecord(raw)) {
    throw new GisGeodesyLasError(
      'GEOJSON_INVALID_FEATURE',
      `Feature #${featureIndex} must have a valid geometry object.`,
    );
  }
  const geomType = raw['type'];
  const coords = raw['coordinates'];

  if (geomType === 'Point') {
    return {
      type: 'Point',
      coordinates: validateGeoJsonPosition(coords, `Feature[${featureIndex}].Point`),
    };
  }

  if (geomType === 'LineString') {
    if (!Array.isArray(coords) || coords.length < 2) {
      throw new GisGeodesyLasError(
        'GEOJSON_INVALID_LINESTRING',
        `LineString in Feature #${featureIndex} must contain at least 2 positions.`,
      );
    }
    const lineCoords: GeoJsonPosition[] = [];
    for (let i = 0; i < coords.length; i += 1) {
      lineCoords.push(validateGeoJsonPosition(coords[i], `Feature[${featureIndex}].LineString[${i}]`));
    }
    return {
      type: 'LineString',
      coordinates: lineCoords,
    };
  }

  if (geomType === 'Polygon') {
    if (!Array.isArray(coords) || coords.length < 1) {
      throw new GisGeodesyLasError(
        'GEOJSON_INVALID_POLYGON',
        `Polygon in Feature #${featureIndex} must contain at least 1 linear ring.`,
      );
    }
    const rings: (readonly GeoJsonPosition[])[] = [];
    for (let r = 0; r < coords.length; r += 1) {
      rings.push(
        validateClosedRing(
          coords[r],
          `Feature[${featureIndex}].Polygon.ring[${r}]`,
          'GEOJSON_RING_TOO_SHORT',
          'GEOJSON_UNCLOSED_RING',
        ),
      );
    }
    return {
      type: 'Polygon',
      coordinates: rings,
    };
  }

  throw new GisGeodesyLasError(
    'GEOJSON_UNSUPPORTED_GEOMETRY',
    `Unsupported GeoJSON geometry type '${String(geomType)}' in Feature #${featureIndex}. Supported: Point, LineString, Polygon.`,
  );
}

function sanitizeGeoJsonPropertyValue(raw: unknown, depth = 0): GeoJsonPropertyValue {
  if (depth > 16) {
    throw new GisGeodesyLasError('GEOJSON_INVALID_FEATURE', 'GeoJSON properties exceed maximum nesting depth.');
  }
  if (raw === null || typeof raw === 'string' || typeof raw === 'boolean') {
    return raw;
  }
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) {
      throw new GisGeodesyLasError('GEOJSON_INVALID_FEATURE', 'GeoJSON numeric property must be finite.');
    }
    return raw;
  }
  if (Array.isArray(raw)) {
    return raw.map((item: unknown) => sanitizeGeoJsonPropertyValue(item, depth + 1));
  }
  if (isPlainRecord(raw)) {
    const clean: Record<string, GeoJsonPropertyValue> = {};
    for (const key of Object.keys(raw)) {
      if (FORBIDDEN_RECORD_KEYS.has(key)) continue;
      clean[key] = sanitizeGeoJsonPropertyValue(raw[key], depth + 1);
    }
    return clean;
  }
  throw new GisGeodesyLasError('GEOJSON_INVALID_FEATURE', 'GeoJSON property contains an unsupported value type.');
}

function collectGeometryPositions(geometry: GeoJsonGeometry): readonly GeoJsonPosition[] {
  if (geometry.type === 'Point') {
    return [geometry.coordinates];
  }
  if (geometry.type === 'LineString') {
    return geometry.coordinates;
  }
  const all: GeoJsonPosition[] = [];
  for (const ring of geometry.coordinates) {
    for (const pos of ring) {
      all.push(pos);
    }
  }
  return all;
}

function computePositionsBbox(positions: readonly GeoJsonPosition[]): GeoJsonBoundingBox | undefined {
  if (positions.length === 0) {
    return undefined;
  }
  let minLon = Number.POSITIVE_INFINITY;
  let minLat = Number.POSITIVE_INFINITY;
  let maxLon = Number.NEGATIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;
  let minAlt = Number.POSITIVE_INFINITY;
  let maxAlt = Number.NEGATIVE_INFINITY;
  let allHaveAltitude = true;

  for (const pos of positions) {
    if (pos[0] < minLon) minLon = pos[0];
    if (pos[0] > maxLon) maxLon = pos[0];
    if (pos[1] < minLat) minLat = pos[1];
    if (pos[1] > maxLat) maxLat = pos[1];
    if (pos.length === 3) {
      if (pos[2] < minAlt) minAlt = pos[2];
      if (pos[2] > maxAlt) maxAlt = pos[2];
    } else {
      allHaveAltitude = false;
    }
  }

  if (allHaveAltitude) {
    return [minLon, minLat, minAlt, maxLon, maxLat, maxAlt];
  }
  return [minLon, minLat, maxLon, maxLat];
}

export function computeGeoJsonBbox(features: readonly GeoJsonFeature[]): GeoJsonBoundingBox | undefined {
  const positions: GeoJsonPosition[] = [];
  for (const feature of features) {
    const geomPositions = collectGeometryPositions(feature.geometry);
    for (const pos of geomPositions) {
      positions.push(pos);
    }
  }
  return computePositionsBbox(positions);
}

function validateDeclaredBbox(
  rawBbox: unknown,
  positions: readonly GeoJsonPosition[],
  context: string,
): GeoJsonBoundingBox {
  if (!Array.isArray(rawBbox) || (rawBbox.length !== 4 && rawBbox.length !== 6)) {
    throw new GisGeodesyLasError(
      'GEOJSON_INVALID_BBOX',
      `GeoJSON bbox in ${context} must be an array of 4 (2D) or 6 (3D) finite numbers.`,
    );
  }
  const nums: number[] = [];
  for (let i = 0; i < rawBbox.length; i += 1) {
    const val = rawBbox[i];
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      throw new GisGeodesyLasError(
        'GEOJSON_INVALID_BBOX',
        `GeoJSON bbox value at index ${i} in ${context} must be a finite number.`,
      );
    }
    nums.push(val);
  }

  const tol = 1e-9;
  if (nums.length === 4) {
    const minLon = nums[0];
    const minLat = nums[1];
    const maxLon = nums[2];
    const maxLat = nums[3];
    if (
      minLon === undefined ||
      minLat === undefined ||
      maxLon === undefined ||
      maxLat === undefined ||
      minLon > maxLon ||
      minLat > maxLat
    ) {
      throw new GisGeodesyLasError(
        'GEOJSON_INVALID_BBOX',
        `GeoJSON 2D bbox in ${context} must satisfy minLon <= maxLon and minLat <= maxLat.`,
      );
    }
    for (const pos of positions) {
      if (
        pos[0] < minLon - tol ||
        pos[0] > maxLon + tol ||
        pos[1] < minLat - tol ||
        pos[1] > maxLat + tol
      ) {
        throw new GisGeodesyLasError(
          'GEOJSON_INVALID_BBOX',
          `Geometry coordinates fall outside declared 2D bbox in ${context}.`,
        );
      }
    }
    return [minLon, minLat, maxLon, maxLat];
  }

  const minLon = nums[0];
  const minLat = nums[1];
  const minAlt = nums[2];
  const maxLon = nums[3];
  const maxLat = nums[4];
  const maxAlt = nums[5];
  if (
    minLon === undefined ||
    minLat === undefined ||
    minAlt === undefined ||
    maxLon === undefined ||
    maxLat === undefined ||
    maxAlt === undefined ||
    minLon > maxLon ||
    minLat > maxLat ||
    minAlt > maxAlt
  ) {
    throw new GisGeodesyLasError(
      'GEOJSON_INVALID_BBOX',
      `GeoJSON 3D bbox in ${context} must satisfy min <= max for all three axes.`,
    );
  }
  for (const pos of positions) {
    if (
      pos[0] < minLon - tol ||
      pos[0] > maxLon + tol ||
      pos[1] < minLat - tol ||
      pos[1] > maxLat + tol ||
      (pos.length === 3 && (pos[2] < minAlt - tol || pos[2] > maxAlt + tol))
    ) {
      throw new GisGeodesyLasError(
        'GEOJSON_INVALID_BBOX',
        `Geometry coordinates fall outside declared 3D bbox in ${context}.`,
      );
    }
  }
  return [minLon, minLat, minAlt, maxLon, maxLat, maxAlt];
}

export function parseGeoJsonFeatureCollection(
  input: string | Record<string, unknown>,
): GeoJsonFeatureCollection {
  let parsed: unknown;
  if (typeof input === 'string') {
    try {
      parsed = JSON.parse(input) as unknown;
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : 'Unknown JSON parse failure';
      throw new GisGeodesyLasError('GEOJSON_INVALID_JSON', `Failed to parse GeoJSON text: ${reason}`);
    }
  } else {
    parsed = input;
  }

  if (!isPlainRecord(parsed) || parsed['type'] !== 'FeatureCollection' || !Array.isArray(parsed['features'])) {
    throw new GisGeodesyLasError(
      'GEOJSON_INVALID_COLLECTION',
      "GeoJSON root object must have type 'FeatureCollection' and a 'features' array.",
    );
  }

  const rawFeatures = parsed['features'];
  const features: GeoJsonFeature[] = [];
  const allPositions: GeoJsonPosition[] = [];

  for (let i = 0; i < rawFeatures.length; i += 1) {
    const rawFeature = rawFeatures[i];
    if (!isPlainRecord(rawFeature) || rawFeature['type'] !== 'Feature') {
      throw new GisGeodesyLasError(
        'GEOJSON_INVALID_FEATURE',
        `Entry #${i} in FeatureCollection must have type 'Feature'.`,
      );
    }

    const rawId = rawFeature['id'];
    let id: string | number | undefined;
    if (rawId !== undefined) {
      if (typeof rawId !== 'string' && (typeof rawId !== 'number' || !Number.isFinite(rawId))) {
        throw new GisGeodesyLasError(
          'GEOJSON_INVALID_FEATURE',
          `Feature #${i} id must be a string or finite number.`,
        );
      }
      id = rawId;
    }

    const geometry = validateGeoJsonGeometry(rawFeature['geometry'], i);
    const geomPositions = collectGeometryPositions(geometry);
    for (const pos of geomPositions) {
      allPositions.push(pos);
    }

    const rawProps = rawFeature['properties'];
    const properties: Record<string, GeoJsonPropertyValue> = {};
    if (rawProps !== null && rawProps !== undefined) {
      if (!isPlainRecord(rawProps)) {
        throw new GisGeodesyLasError(
          'GEOJSON_INVALID_FEATURE',
          `Feature #${i} properties must be a plain object or null.`,
        );
      }
      for (const key of Object.keys(rawProps)) {
        if (FORBIDDEN_RECORD_KEYS.has(key)) continue;
        properties[key] = sanitizeGeoJsonPropertyValue(rawProps[key]);
      }
    }

    let featureBbox: GeoJsonBoundingBox | undefined;
    if (rawFeature['bbox'] !== undefined) {
      featureBbox = validateDeclaredBbox(rawFeature['bbox'], geomPositions, `Feature[${i}]`);
    }

    const featureRecord: {
      type: 'Feature';
      id?: string | number;
      geometry: GeoJsonGeometry;
      properties: Readonly<Record<string, GeoJsonPropertyValue>>;
      bbox?: GeoJsonBoundingBox;
    } = {
      type: 'Feature',
      geometry,
      properties,
    };
    if (id !== undefined) {
      featureRecord.id = id;
    }
    if (featureBbox !== undefined) {
      featureRecord.bbox = featureBbox;
    }
    features.push(featureRecord);
  }

  let collectionBbox: GeoJsonBoundingBox | undefined;
  if (parsed['bbox'] !== undefined) {
    collectionBbox = validateDeclaredBbox(parsed['bbox'], allPositions, 'FeatureCollection');
  } else {
    collectionBbox = computePositionsBbox(allPositions);
  }

  const result: {
    type: 'FeatureCollection';
    features: readonly GeoJsonFeature[];
    bbox?: GeoJsonBoundingBox;
  } = {
    type: 'FeatureCollection',
    features,
  };
  if (collectionBbox !== undefined) {
    result.bbox = collectionBbox;
  }
  return result;
}

export function exportFeaturesToGeoJson(
  features: readonly GeoJsonFeature[],
  options: GeoJsonExportOptions = {},
): string {
  const includeBbox = options.includeBbox ?? true;
  const pretty = options.pretty ?? false;

  const validatedFeatures: GeoJsonFeature[] = [];
  for (let i = 0; i < features.length; i += 1) {
    const feat = features[i];
    if (feat === undefined) continue;
    const geometry = validateGeoJsonGeometry(feat.geometry, i);
    const geomPositions = collectGeometryPositions(geometry);

    const properties: Record<string, GeoJsonPropertyValue> = {};
    for (const key of Object.keys(feat.properties)) {
      if (FORBIDDEN_RECORD_KEYS.has(key)) continue;
      const propVal = feat.properties[key];
      if (propVal !== undefined) {
        properties[key] = sanitizeGeoJsonPropertyValue(propVal);
      }
    }

    const built: {
      type: 'Feature';
      id?: string | number;
      geometry: GeoJsonGeometry;
      properties: Readonly<Record<string, GeoJsonPropertyValue>>;
      bbox?: GeoJsonBoundingBox;
    } = {
      type: 'Feature',
      geometry,
      properties,
    };
    if (feat.id !== undefined) {
      built.id = feat.id;
    }
    if (feat.bbox !== undefined) {
      built.bbox = validateDeclaredBbox(feat.bbox, geomPositions, `ExportFeature[${i}]`);
    }
    validatedFeatures.push(built);
  }

  const collection: {
    type: 'FeatureCollection';
    bbox?: GeoJsonBoundingBox;
    features: readonly GeoJsonFeature[];
  } = {
    type: 'FeatureCollection',
    features: validatedFeatures,
  };

  if (includeBbox) {
    const computedBbox = computeGeoJsonBbox(validatedFeatures);
    if (computedBbox !== undefined) {
      collection.bbox = computedBbox;
    }
  }

  return pretty ? JSON.stringify(collection, null, 2) : JSON.stringify(collection);
}

// ============================================================================
// 4. KML 2.2 Codec (Placemark, Point, Polygon + Safe XML Escaping)
// ============================================================================

export type KmlCoordinate = GeoJsonPosition;

export interface KmlPointGeometry {
  readonly type: 'Point';
  readonly coordinates: KmlCoordinate;
}

export interface KmlPolygonGeometry {
  readonly type: 'Polygon';
  readonly outerRing: readonly KmlCoordinate[];
  readonly innerRings?: readonly (readonly KmlCoordinate[])[];
}

export type KmlGeometry = KmlPointGeometry | KmlPolygonGeometry;

export interface KmlPlacemark {
  readonly id?: string;
  readonly name: string;
  readonly description?: string;
  readonly geometry: KmlGeometry;
}

export interface KmlExportOptions {
  readonly documentName?: string;
}

export function escapeXml(raw: string): string {
  return raw.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&apos;';
      default:
        return ch;
    }
  });
}

export function unescapeXml(escaped: string): string {
  return escaped.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (entity) => {
    switch (entity) {
      case '&amp;':
        return '&';
      case '&lt;':
        return '<';
      case '&gt;':
        return '>';
      case '&quot;':
        return '"';
      case '&apos;':
        return "'";
      default: {
        if (entity.startsWith('&#x') || entity.startsWith('&#X')) {
          const codePoint = Number.parseInt(entity.slice(3, -1), 16);
          if (Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff) {
            return String.fromCodePoint(codePoint);
          }
          return entity;
        }
        if (entity.startsWith('&#')) {
          const codePoint = Number.parseInt(entity.slice(2, -1), 10);
          if (Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff) {
            return String.fromCodePoint(codePoint);
          }
          return entity;
        }
        return entity;
      }
    }
  });
}

function decodeXmlContent(raw: string): string {
  const parts = raw.split(/(<!\[CDATA\[[\s\S]*?\]\]>)/g);
  const decoded: string[] = [];
  for (const part of parts) {
    if (part.startsWith('<![CDATA[') && part.endsWith(']]>')) {
      decoded.push(part.slice(9, -3));
    } else {
      decoded.push(unescapeXml(part));
    }
  }
  return decoded.join('').trim();
}

function stripXmlCommentsPreservingCdata(xml: string): string {
  const parts = xml.split(/(<!\[CDATA\[[\s\S]*?\]\]>)/g);
  return parts
    .map((part) => (part.startsWith('<![CDATA[') && part.endsWith(']]>') ? part : part.replace(/<!--[\s\S]*?-->/g, '')))
    .join('');
}

function extractSingleTag(xml: string, localTagName: string): string | undefined {
  const pattern = new RegExp(
    `<(?:[a-zA-Z_][\\w.-]*:)?${localTagName}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z_][\\w.-]*:)?${localTagName}>`,
  );
  const match = pattern.exec(xml);
  return match?.[1];
}

function extractAllTags(xml: string, localTagName: string): readonly string[] {
  const pattern = new RegExp(
    `<(?:[a-zA-Z_][\\w.-]*:)?${localTagName}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z_][\\w.-]*:)?${localTagName}>`,
    'g',
  );
  const results: string[] = [];
  let match = pattern.exec(xml);
  while (match !== null) {
    const content = match[1];
    if (content !== undefined) {
      results.push(content);
    }
    match = pattern.exec(xml);
  }
  return results;
}

function parseKmlCoordinateTuple(token: string, context: string): KmlCoordinate {
  const fields = token.split(',');
  if (fields.length !== 2 && fields.length !== 3) {
    throw new GisGeodesyLasError(
      'KML_INVALID_COORDINATE',
      `Invalid KML coordinate tuple '${token}' in ${context}. Expected lon,lat[,alt].`,
    );
  }
  const rawLon = fields[0]?.trim();
  const rawLat = fields[1]?.trim();
  if (rawLon === undefined || rawLon === '' || rawLat === undefined || rawLat === '') {
    throw new GisGeodesyLasError(
      'KML_INVALID_COORDINATE',
      `Empty longitude or latitude in KML coordinate '${token}' (${context}).`,
    );
  }
  const lon = Number(rawLon);
  const lat = Number(rawLat);
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || lon < -180 || lon > 180 || lat < -90 || lat > 90) {
    throw new GisGeodesyLasError(
      'KML_INVALID_COORDINATE',
      `Out-of-range or non-numeric KML coordinate '${token}' in ${context}.`,
    );
  }
  if (fields.length === 3) {
    const rawAlt = fields[2]?.trim();
    if (rawAlt === undefined || rawAlt === '') {
      throw new GisGeodesyLasError(
        'KML_INVALID_COORDINATE',
        `Empty altitude component in KML coordinate '${token}' (${context}).`,
      );
    }
    const alt = Number(rawAlt);
    if (!Number.isFinite(alt)) {
      throw new GisGeodesyLasError(
        'KML_INVALID_COORDINATE',
        `Non-numeric altitude in KML coordinate '${token}' (${context}).`,
      );
    }
    return [lon, lat, alt];
  }
  return [lon, lat];
}

function parseKmlCoordinateList(rawCoords: string, context: string): readonly KmlCoordinate[] {
  const trimmed = rawCoords.trim();
  if (trimmed === '') {
    throw new GisGeodesyLasError('KML_INVALID_COORDINATE', `Empty <coordinates> block in ${context}.`);
  }
  const tokens = trimmed.split(/\s+/);
  const coords: KmlCoordinate[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (tok === undefined || tok === '') continue;
    coords.push(parseKmlCoordinateTuple(tok, `${context}[${i}]`));
  }
  return coords;
}

function validateKmlClosedRing(
  coords: readonly KmlCoordinate[],
  context: string,
): readonly KmlCoordinate[] {
  if (coords.length < 4) {
    throw new GisGeodesyLasError(
      'KML_UNCLOSED_RING',
      `KML LinearRing in ${context} must contain at least 4 coordinates.`,
      { coordinateCount: coords.length },
    );
  }
  const first = coords[0];
  const last = coords[coords.length - 1];
  if (first === undefined || last === undefined || !positionsAreEqual(first, last)) {
    throw new GisGeodesyLasError(
      'KML_UNCLOSED_RING',
      `KML LinearRing in ${context} is not strictly closed.`,
    );
  }
  return coords;
}

function validateKmlCoordinate(coord: KmlCoordinate, context: string): KmlCoordinate {
  const lon = coord[0];
  const lat = coord[1];
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || lon < -180 || lon > 180 || lat < -90 || lat > 90) {
    throw new GisGeodesyLasError(
      'KML_INVALID_COORDINATE',
      `Invalid KML coordinate in ${context}: longitude must be in [-180, 180] and latitude in [-90, 90].`,
    );
  }
  if (coord.length === 3) {
    const alt = coord[2];
    if (!Number.isFinite(alt)) {
      throw new GisGeodesyLasError(
        'KML_INVALID_COORDINATE',
        `Invalid KML altitude in ${context}: altitude must be a finite number.`,
      );
    }
    return [lon, lat, alt];
  }
  return [lon, lat];
}

function formatKmlCoordinateTuple(coord: KmlCoordinate): string {
  if (coord.length === 3) {
    return `${coord[0]},${coord[1]},${coord[2]}`;
  }
  return `${coord[0]},${coord[1]}`;
}

export function parseKmlPlacemarks(kmlXml: string): readonly KmlPlacemark[] {
  if (typeof kmlXml !== 'string' || !/<(?:[a-zA-Z_][\w.-]*:)?kml(?:\s|>)/.test(kmlXml)) {
    throw new GisGeodesyLasError(
      'KML_INVALID_DOCUMENT',
      'Input does not contain a valid <kml> root element.',
    );
  }

  const cleaned = stripXmlCommentsPreservingCdata(kmlXml);
  const placemarkRegex =
    /<(?:[a-zA-Z_][\w.-]*:)?Placemark(?:\s+([^>]*))?>([\s\S]*?)<\/(?:[a-zA-Z_][\w.-]*:)?Placemark>/g;

  const placemarks: KmlPlacemark[] = [];
  let match = placemarkRegex.exec(cleaned);
  let idx = 0;

  while (match !== null) {
    const attrText = match[1] ?? '';
    const body = match[2] ?? '';

    const idMatch = /\bid\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(attrText);
    const rawId = idMatch?.[1] ?? idMatch?.[2];
    const id = rawId !== undefined ? unescapeXml(rawId) : undefined;

    const rawName = extractSingleTag(body, 'name');
    const name = rawName !== undefined ? decodeXmlContent(rawName) : '';

    const rawDescription = extractSingleTag(body, 'description');
    const description = rawDescription !== undefined ? decodeXmlContent(rawDescription) : undefined;

    const pointBody = extractSingleTag(body, 'Point');
    const polygonBody = extractSingleTag(body, 'Polygon');

    let geometry: KmlGeometry;
    if (pointBody !== undefined) {
      const coordsRaw = extractSingleTag(pointBody, 'coordinates');
      if (coordsRaw === undefined) {
        throw new GisGeodesyLasError(
          'KML_INVALID_COORDINATE',
          `Placemark #${idx} <Point> is missing a <coordinates> element.`,
        );
      }
      const parsedCoords = parseKmlCoordinateList(coordsRaw, `Placemark[${idx}].Point`);
      const single = parsedCoords[0];
      if (parsedCoords.length !== 1 || single === undefined) {
        throw new GisGeodesyLasError(
          'KML_INVALID_COORDINATE',
          `Placemark #${idx} <Point> must contain exactly one coordinate tuple.`,
          { coordinateCount: parsedCoords.length },
        );
      }
      geometry = { type: 'Point', coordinates: single };
    } else if (polygonBody !== undefined) {
      const outerBody = extractSingleTag(polygonBody, 'outerBoundaryIs');
      const outerRingBody = outerBody !== undefined ? extractSingleTag(outerBody, 'LinearRing') : undefined;
      const outerCoordsRaw =
        outerRingBody !== undefined ? extractSingleTag(outerRingBody, 'coordinates') : undefined;
      if (outerCoordsRaw === undefined) {
        throw new GisGeodesyLasError(
          'KML_INVALID_COORDINATE',
          `Placemark #${idx} <Polygon> is missing <outerBoundaryIs><LinearRing><coordinates>.`,
        );
      }
      const outerRing = validateKmlClosedRing(
        parseKmlCoordinateList(outerCoordsRaw, `Placemark[${idx}].Polygon.outer`),
        `Placemark[${idx}].Polygon.outer`,
      );

      const innerBodies = extractAllTags(polygonBody, 'innerBoundaryIs');
      const innerRings: (readonly KmlCoordinate[])[] = [];
      for (let h = 0; h < innerBodies.length; h += 1) {
        const innerBody = innerBodies[h];
        if (innerBody === undefined) continue;
        const innerRingBody = extractSingleTag(innerBody, 'LinearRing');
        const innerCoordsRaw =
          innerRingBody !== undefined ? extractSingleTag(innerRingBody, 'coordinates') : undefined;
        if (innerCoordsRaw === undefined) {
          throw new GisGeodesyLasError(
            'KML_INVALID_COORDINATE',
            `Placemark #${idx} <innerBoundaryIs>[${h}] is missing <LinearRing><coordinates>.`,
          );
        }
        innerRings.push(
          validateKmlClosedRing(
            parseKmlCoordinateList(innerCoordsRaw, `Placemark[${idx}].Polygon.inner[${h}]`),
            `Placemark[${idx}].Polygon.inner[${h}]`,
          ),
        );
      }

      const polygonGeom: {
        type: 'Polygon';
        outerRing: readonly KmlCoordinate[];
        innerRings?: readonly (readonly KmlCoordinate[])[];
      } = {
        type: 'Polygon',
        outerRing,
      };
      if (innerRings.length > 0) {
        polygonGeom.innerRings = innerRings;
      }
      geometry = polygonGeom;
    } else {
      throw new GisGeodesyLasError(
        'KML_UNSUPPORTED_GEOMETRY',
        `Placemark #${idx} must contain a <Point> or <Polygon> geometry.`,
      );
    }

    const placemarkRecord: {
      id?: string;
      name: string;
      description?: string;
      geometry: KmlGeometry;
    } = {
      name,
      geometry,
    };
    if (id !== undefined) {
      placemarkRecord.id = id;
    }
    if (description !== undefined) {
      placemarkRecord.description = description;
    }
    placemarks.push(placemarkRecord);

    idx += 1;
    match = placemarkRegex.exec(cleaned);
  }

  return placemarks;
}

export function exportPlacemarksToKml(
  placemarks: readonly KmlPlacemark[],
  options: KmlExportOptions = {},
): string {
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2">',
    '  <Document>',
  ];

  if (options.documentName !== undefined) {
    lines.push(`    <name>${escapeXml(options.documentName)}</name>`);
  }

  for (let i = 0; i < placemarks.length; i += 1) {
    const pm = placemarks[i];
    if (pm === undefined) continue;

    const idAttr = pm.id !== undefined ? ` id="${escapeXml(pm.id)}"` : '';
    lines.push(`    <Placemark${idAttr}>`);
    lines.push(`      <name>${escapeXml(pm.name)}</name>`);
    if (pm.description !== undefined) {
      lines.push(`      <description>${escapeXml(pm.description)}</description>`);
    }

    if (pm.geometry.type === 'Point') {
      const validated = validateKmlCoordinate(pm.geometry.coordinates, `KmlExport[${i}].Point`);
      lines.push('      <Point>');
      lines.push(`        <coordinates>${formatKmlCoordinateTuple(validated)}</coordinates>`);
      lines.push('      </Point>');
    } else {
      const validatedOuter = validateKmlClosedRing(
        pm.geometry.outerRing.map((c, ci) =>
          validateKmlCoordinate(c, `KmlExport[${i}].Polygon.outer[${ci}]`),
        ),
        `KmlExport[${i}].Polygon.outer`,
      );
      lines.push('      <Polygon>');
      lines.push('        <outerBoundaryIs>');
      lines.push('          <LinearRing>');
      lines.push(
        `            <coordinates>${validatedOuter.map(formatKmlCoordinateTuple).join(' ')}</coordinates>`,
      );
      lines.push('          </LinearRing>');
      lines.push('        </outerBoundaryIs>');

      if (pm.geometry.innerRings !== undefined) {
        for (let h = 0; h < pm.geometry.innerRings.length; h += 1) {
          const ring = pm.geometry.innerRings[h];
          if (ring === undefined) continue;
          const validatedInner = validateKmlClosedRing(
            ring.map((c, ci) =>
              validateKmlCoordinate(c, `KmlExport[${i}].Polygon.inner[${h}][${ci}]`),
            ),
            `KmlExport[${i}].Polygon.inner[${h}]`,
          );
          lines.push('        <innerBoundaryIs>');
          lines.push('          <LinearRing>');
          lines.push(
            `            <coordinates>${validatedInner.map(formatKmlCoordinateTuple).join(' ')}</coordinates>`,
          );
          lines.push('          </LinearRing>');
          lines.push('        </innerBoundaryIs>');
        }
      }
      lines.push('      </Polygon>');
    }

    lines.push('    </Placemark>');
  }

  lines.push('  </Document>');
  lines.push('</kml>');
  return lines.join('\n');
}

// ============================================================================
// 5. CWLS LAS 2.0 Geophysical Well Log Parser
// ============================================================================

export interface LasHeaderEntry {
  readonly mnemonic: string;
  readonly unit: string;
  readonly value: string;
  readonly description: string;
}

export interface LasCurveDefinition {
  readonly mnemonic: string;
  readonly unit: string;
  readonly apiCode: string;
  readonly description: string;
}

export type LasRowRecord = Readonly<Record<string, number | null>>;

export interface Las20WellLog {
  readonly version: {
    readonly vers: string;
    readonly wrap: boolean;
    readonly entries: Readonly<Record<string, LasHeaderEntry>>;
  };
  readonly well: {
    readonly wellName: string;
    readonly startDepth: number | null;
    readonly stopDepth: number | null;
    readonly step: number | null;
    readonly nullValue: number;
    readonly depthUnit: string;
    readonly entries: Readonly<Record<string, LasHeaderEntry>>;
  };
  readonly curves: readonly LasCurveDefinition[];
  readonly parameters: Readonly<Record<string, LasHeaderEntry>>;
  readonly otherLines: readonly string[];
  readonly rows: readonly LasRowRecord[];
  readonly columns: Readonly<Record<string, readonly (number | null)[]>>;
  readonly nullReplacementCount: number;
}

type LasSectionKind = 'V' | 'W' | 'C' | 'P' | 'O' | 'A';

function parseLasHeaderLine(line: string, lineNumber: number): LasHeaderEntry {
  const firstDotIdx = line.indexOf('.');
  const lastColonIdx = line.lastIndexOf(':');
  if (firstDotIdx <= 0 || lastColonIdx < firstDotIdx) {
    throw new GisGeodesyLasError(
      'LAS_INVALID_HEADER_LINE',
      `Malformed LAS 2.0 header entry at line ${lineNumber}: expected 'MNEM.UNIT DATA : DESCRIPTION'.`,
      { lineNumber },
    );
  }

  const mnemonic = line.slice(0, firstDotIdx).trim();
  if (mnemonic === '' || FORBIDDEN_RECORD_KEYS.has(mnemonic)) {
    throw new GisGeodesyLasError(
      'LAS_INVALID_HEADER_LINE',
      `Invalid LAS 2.0 mnemonic at line ${lineNumber}.`,
      { lineNumber },
    );
  }

  const afterDot = line.slice(firstDotIdx + 1, lastColonIdx);
  const description = line.slice(lastColonIdx + 1).trim();

  let unit = '';
  let value = '';
  if (afterDot.length > 0 && /^\s/.test(afterDot)) {
    value = afterDot.trim();
  } else {
    const unitMatch = /^([^\s]+)(?:\s+([\s\S]*))?$/.exec(afterDot);
    if (unitMatch !== null) {
      unit = unitMatch[1] ?? '';
      value = (unitMatch[2] ?? '').trim();
    }
  }

  return {
    mnemonic,
    unit,
    value,
    description,
  };
}

function parseOptionalLasNumber(entry: LasHeaderEntry | undefined, fieldName: string): number | null {
  if (entry === undefined || entry.value === '') {
    return null;
  }
  const num = Number(entry.value);
  if (!Number.isFinite(num)) {
    throw new GisGeodesyLasError(
      'LAS_INVALID_HEADER_NUMBER',
      `LAS 2.0 ~Well field '${fieldName}' must be a finite number, got '${entry.value}'.`,
    );
  }
  return num;
}

export function parseLas20WellLog(lasText: string): Las20WellLog {
  if (typeof lasText !== 'string' || lasText.trim() === '') {
    throw new GisGeodesyLasError('LAS_EMPTY_INPUT', 'LAS 2.0 input text cannot be empty.');
  }

  const rawLines = lasText.split(/\r?\n/);
  let currentSection: LasSectionKind | null = null;
  const seenSections = new Set<LasSectionKind>();

  const versionEntries: Record<string, LasHeaderEntry> = {};
  const wellEntries: Record<string, LasHeaderEntry> = {};
  const parameterEntries: Record<string, LasHeaderEntry> = {};
  const curves: LasCurveDefinition[] = [];
  const curveMnemonicSet = new Set<string>();
  const otherLines: string[] = [];
  const asciiDataLines: { readonly lineNumber: number; readonly text: string }[] = [];

  for (let i = 0; i < rawLines.length; i += 1) {
    const rawLine = rawLines[i];
    if (rawLine === undefined) continue;
    const trimmed = rawLine.trim();
    const lineNumber = i + 1;

    if (trimmed === '' || trimmed.startsWith('#')) {
      continue;
    }

    if (trimmed.startsWith('~')) {
      const tagChar = trimmed.charAt(1).toUpperCase();
      if (
        tagChar === 'V' ||
        tagChar === 'W' ||
        tagChar === 'C' ||
        tagChar === 'P' ||
        tagChar === 'O' ||
        tagChar === 'A'
      ) {
        currentSection = tagChar;
        seenSections.add(tagChar);
      } else {
        currentSection = null;
      }
      continue;
    }

    if (currentSection === null) {
      continue;
    }

    if (currentSection === 'O') {
      otherLines.push(trimmed);
      continue;
    }

    if (currentSection === 'A') {
      asciiDataLines.push({ lineNumber, text: trimmed });
      continue;
    }

    const entry = parseLasHeaderLine(rawLine, lineNumber);
    const upperMnemonic = entry.mnemonic.toUpperCase();

    if (currentSection === 'V') {
      versionEntries[upperMnemonic] = entry;
    } else if (currentSection === 'W') {
      wellEntries[upperMnemonic] = entry;
    } else if (currentSection === 'P') {
      parameterEntries[upperMnemonic] = entry;
    } else if (currentSection === 'C') {
      if (curveMnemonicSet.has(entry.mnemonic)) {
        throw new GisGeodesyLasError(
          'LAS_DUPLICATE_CURVE',
          `Duplicate curve mnemonic '${entry.mnemonic}' in ~Curve section at line ${lineNumber}.`,
          { lineNumber },
        );
      }
      curveMnemonicSet.add(entry.mnemonic);
      curves.push({
        mnemonic: entry.mnemonic,
        unit: entry.unit,
        apiCode: entry.value,
        description: entry.description,
      });
    }
  }

  for (const required of ['V', 'W', 'C', 'A'] as const) {
    if (!seenSections.has(required)) {
      throw new GisGeodesyLasError(
        'LAS_MISSING_SECTION',
        `LAS 2.0 file is missing required section '~${required}'.`,
      );
    }
  }

  const versEntry = versionEntries['VERS'];
  const vers = versEntry?.value ?? '';
  if (!/^2(?:\.\d+)?$/.test(vers)) {
    throw new GisGeodesyLasError(
      'LAS_UNSUPPORTED_VERSION',
      `Unsupported LAS version '${vers}'. Expected LAS 2.0.`,
    );
  }

  const wrapEntry = versionEntries['WRAP'];
  const wrap = (wrapEntry?.value ?? 'NO').toUpperCase() === 'YES';

  if (curves.length === 0) {
    throw new GisGeodesyLasError('LAS_NO_CURVES', 'LAS 2.0 ~Curve section must define at least one curve.');
  }

  const startEntry = wellEntries['STRT'];
  const stopEntry = wellEntries['STOP'];
  const stepEntry = wellEntries['STEP'];
  const nullEntry = wellEntries['NULL'];
  const wellNameEntry = wellEntries['WELL'];

  const startDepth = parseOptionalLasNumber(startEntry, 'STRT');
  const stopDepth = parseOptionalLasNumber(stopEntry, 'STOP');
  const step = parseOptionalLasNumber(stepEntry, 'STEP');
  const parsedNullValue = parseOptionalLasNumber(nullEntry, 'NULL');
  const nullValue = parsedNullValue ?? -999.25;
  const wellName = wellNameEntry?.value ?? '';
  const depthUnit = startEntry?.unit || stopEntry?.unit || stepEntry?.unit || curves[0]?.unit || '';

  const rows: LasRowRecord[] = [];
  const columnBuckets: Record<string, (number | null)[]> = {};
  for (const curve of curves) {
    columnBuckets[curve.mnemonic] = [];
  }

  let nullReplacementCount = 0;

  const parseValueToken = (token: string, lineNumber: number): number | null => {
    const parsedNum = Number(token);
    if (!Number.isFinite(parsedNum)) {
      throw new GisGeodesyLasError(
        'LAS_INVALID_ASCII_VALUE',
        `Non-numeric value '${token}' in ~Ascii section at line ${lineNumber}.`,
        { lineNumber },
      );
    }
    if (Math.abs(parsedNum - nullValue) <= 1e-9) {
      nullReplacementCount += 1;
      return null;
    }
    return parsedNum;
  };

  const pushRowFromTokens = (tokens: readonly string[], lineNumber: number): void => {
    const rowObj: Record<string, number | null> = {};
    for (let c = 0; c < curves.length; c += 1) {
      const curve = curves[c];
      const tok = tokens[c];
      if (curve === undefined || tok === undefined) {
        throw new GisGeodesyLasError(
          'LAS_COLUMN_COUNT_MISMATCH',
          `~Ascii data row at line ${lineNumber} does not match curve count (${curves.length}).`,
          { lineNumber, expectedColumns: curves.length, actualColumns: tokens.length },
        );
      }
      const valueOrNull = parseValueToken(tok, lineNumber);
      rowObj[curve.mnemonic] = valueOrNull;
      const bucket = columnBuckets[curve.mnemonic];
      if (bucket !== undefined) {
        bucket.push(valueOrNull);
      }
    }
    rows.push(rowObj);
  };

  if (!wrap) {
    for (const dataLine of asciiDataLines) {
      const tokens = dataLine.text.split(/\s+/);
      if (tokens.length !== curves.length) {
        throw new GisGeodesyLasError(
          'LAS_COLUMN_COUNT_MISMATCH',
          `~Ascii line ${dataLine.lineNumber} has ${tokens.length} values, expected ${curves.length}.`,
          { lineNumber: dataLine.lineNumber, expectedColumns: curves.length, actualColumns: tokens.length },
        );
      }
      pushRowFromTokens(tokens, dataLine.lineNumber);
    }
  } else {
    const buffer: string[] = [];
    let rowStartLine = asciiDataLines[0]?.lineNumber ?? 1;
    for (const dataLine of asciiDataLines) {
      const tokens = dataLine.text.split(/\s+/);
      for (const tok of tokens) {
        if (buffer.length === 0) {
          rowStartLine = dataLine.lineNumber;
        }
        buffer.push(tok);
        if (buffer.length === curves.length) {
          pushRowFromTokens(buffer, rowStartLine);
          buffer.length = 0;
        }
      }
    }
    if (buffer.length !== 0) {
      throw new GisGeodesyLasError(
        'LAS_COLUMN_COUNT_MISMATCH',
        `Wrapped ~Ascii section ended with ${buffer.length} trailing values (expected multiple of ${curves.length}).`,
        { trailingValues: buffer.length, expectedColumns: curves.length },
      );
    }
  }

  return {
    version: {
      vers,
      wrap,
      entries: versionEntries,
    },
    well: {
      wellName,
      startDepth,
      stopDepth,
      step,
      nullValue,
      depthUnit,
      entries: wellEntries,
    },
    curves,
    parameters: parameterEntries,
    otherLines,
    rows,
    columns: columnBuckets,
    nullReplacementCount,
  };
}
