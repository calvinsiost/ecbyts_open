// AGPL-3.0-only — Clean-room Three.js 3D complex subsurface geology builder (AT-158).
// Renders displaced 3D stratigraphic solids with cutaway skirts, pinch-out lenses, dipping 3D faults
// with slip arrows, potentiometric water table, minimum-curvature directional boreholes with
// constructive casing profiles, arbitrary A–A' geological cross-section fences, and fault-aware
// multi-shell 3D plume iso-surfaces. Strict GPU disposal hygiene throughout.

import * as THREE from 'three';
import {
  computeFaultFrameVectors,
  computeMinimumCurvatureTrajectory,
  evaluateHorizonAt,
  evaluateLensAt,
  evaluatePotentiometricSurface,
  interpolateTrajectoryAtMd,
  resolveLithologySpec,
  sampleCrossSectionAA,
  samplePlumeIsoShells3D,
  type BoreholeTrajectoryPoint,
  type CrossSectionLine2D,
  type FaultHydraulicBehavior,
  type GeologicalFault3D,
  type SubsurfaceGeologyModel,
} from '../domain/subsurfaceGeology3dEngine.ts';

export interface SubsurfaceBuilderOptions {
  readonly clipPlaneX?: number | null;
  readonly clipPlaneY?: number | null;
  readonly clipPlaneZ?: number | null;
  readonly showFaults?: boolean;
  readonly showWaterTable?: boolean;
  readonly showBoreholes3d?: boolean;
  readonly showLenses?: boolean;
  readonly showPlumeIsoShells?: boolean;
  readonly customSectionLine?: CrossSectionLine2D | null;
  readonly includeDefaultSectionFence?: boolean;
  readonly gridResolution?: number;
  readonly verticalExaggeration?: number;
  readonly terrainElevationFn?: (x: number, y: number) => number;
  readonly plumeThresholds?: readonly number[];
}

export interface SubsurfaceGeology3dHandle {
  readonly group: THREE.Group;
  readonly dispose: () => void;
}

const FAULT_COLOR_HEX: Readonly<Record<FaultHydraulicBehavior, number>> = Object.freeze({
  conduit: 0xef4444,
  barrier: 0xf59e0b,
  neutral: 0x94a3b8,
});

const TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap',
  'bumpMap',
  'alphaMap',
  'envMap',
  'lightMap',
] as const;

function parseHexColor(hex: string, fallback: number): number {
  const clean = hex.replace(/^#/, '');
  const parsed = Number.parseInt(clean, 16);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function resolveEffectiveBounds(
  model: SubsurfaceGeologyModel,
  options?: SubsurfaceBuilderOptions,
): { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number } {
  const minX = model.bounds.minX;
  const minY = model.bounds.minY;
  const maxX =
    options?.clipPlaneX !== null &&
    options?.clipPlaneX !== undefined &&
    Number.isFinite(options.clipPlaneX)
      ? clamp(options.clipPlaneX, minX + 4, model.bounds.maxX)
      : model.bounds.maxX;
  const maxY =
    options?.clipPlaneY !== null &&
    options?.clipPlaneY !== undefined &&
    Number.isFinite(options.clipPlaneY)
      ? clamp(options.clipPlaneY, minY + 4, model.bounds.maxY)
      : model.bounds.maxY;
  return { minX, maxX, minY, maxY };
}

function mapElevationToRenderY(
  elevationM: number,
  datumShiftY: number,
  vExag: number,
  clipZ: number | null,
): number {
  const clipped = clipZ !== null ? Math.min(elevationM, clipZ) : elevationM;
  return datumShiftY + clipped * vExag;
}

function resolveDatumShiftY(
  model: SubsurfaceGeologyModel,
  options?: SubsurfaceBuilderOptions,
): number {
  if (!options?.terrainElevationFn) return 0;
  const cx = (model.bounds.minX + model.bounds.maxX) * 0.5;
  const cy = (model.bounds.minY + model.bounds.maxY) * 0.5;
  const sample = options.terrainElevationFn(cx, cy);
  return Number.isFinite(sample) ? sample : 0;
}

function createFaultStripeTexture(colorHex: number): THREE.DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const r = (colorHex >> 16) & 0xff;
  const g = (colorHex >> 8) & 0xff;
  const b = colorHex & 0xff;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;
      const diag = (x + y) % 16;
      const isBand = diag < 5;
      const isCore = diag === 2;
      data[idx] = isCore ? Math.min(255, r + 45) : r;
      data[idx + 1] = isCore ? Math.min(255, g + 45) : g;
      data[idx + 2] = isCore ? Math.min(255, b + 45) : b;
      data[idx + 3] = isBand ? 195 : 78;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function disposeSubsurfaceObjectTree(root: THREE.Object3D): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.Points
    ) {
      if (obj.geometry instanceof THREE.BufferGeometry && !geos.has(obj.geometry)) {
        geos.add(obj.geometry);
        obj.geometry.dispose();
      }
      const list = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      for (const m of list) {
        if (mats.has(m)) continue;
        mats.add(m);
        const rec = m as unknown as Record<string, unknown>;
        for (const slot of TEXTURE_SLOTS) {
          const t = rec[slot];
          if (t instanceof THREE.Texture && !texs.has(t)) {
            texs.add(t);
            t.dispose();
          }
        }
        m.dispose();
      }
    }
  });
}

// ---------------------------------------------------------------------------
// 1. 3D Displaced Stratigraphic Solid Layers + Cutaway Outer Skirts
// ---------------------------------------------------------------------------

export function buildStratigraphyBlocks3D(
  model: SubsurfaceGeologyModel,
  options?: SubsurfaceBuilderOptions,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'subsurface-stratigraphy-blocks';

  const bounds = resolveEffectiveBounds(model, options);
  const segs = Math.max(8, Math.min(48, Math.round(options?.gridResolution ?? 24)));
  const cols = segs + 1;
  const vExag = clamp(options?.verticalExaggeration ?? 1, 1, 10);
  const datumShiftY = resolveDatumShiftY(model, options);
  const clipZ =
    options?.clipPlaneZ !== null &&
    options?.clipPlaneZ !== undefined &&
    Number.isFinite(options.clipPlaneZ)
      ? options.clipPlaneZ
      : null;

  const ordered = model.horizons.slice().sort((a, b) => a.orderFromTop - b.orderFromTop);

  for (const horizon of ordered) {
    const spec = resolveLithologySpec(horizon.lithologyCode, {
      taxonomy: model.taxonomy,
      customCatalog: model.customLithologies,
    });
    const topGrid = new Float32Array(cols * cols);
    const botGrid = new Float32Array(cols * cols);
    const xCoords = new Float32Array(cols);
    const yCoords = new Float32Array(cols);

    for (let i = 0; i < cols; i += 1) {
      xCoords[i] = bounds.minX + ((bounds.maxX - bounds.minX) * i) / segs;
      yCoords[i] = bounds.minY + ((bounds.maxY - bounds.minY) * i) / segs;
    }

    let maxThickness = 0;
    for (let iy = 0; iy < cols; iy += 1) {
      const sy = yCoords[iy]!;
      for (let ix = 0; ix < cols; ix += 1) {
        const sx = xCoords[ix]!;
        const ev = evaluateHorizonAt(model, horizon.id, sx, sy);
        let topE = ev.topElevationM;
        let botE = ev.bottomElevationM;
        if (clipZ !== null) {
          topE = Math.min(topE, clipZ);
          botE = Math.min(botE, topE);
        }
        const idx = iy * cols + ix;
        const rTop = datumShiftY + topE * vExag;
        const rBot = datumShiftY + botE * vExag;
        topGrid[idx] = rTop;
        botGrid[idx] = rBot;
        if (rTop - rBot > maxThickness) maxThickness = rTop - rBot;
      }
    }

    if (maxThickness <= 1e-4) continue;

    // Assemble watertight closed solid: top surface + bottom surface + 4 outer cutaway skirts
    const positions: number[] = [];
    const pushTri = (
      ax: number,
      ay: number,
      az: number,
      bx: number,
      by: number,
      bz: number,
      cx: number,
      cy: number,
      cz: number,
    ): void => {
      positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    };

    const gridIdx = (ix: number, iy: number): number => iy * cols + ix;

    for (let iy = 0; iy < segs; iy += 1) {
      const z0 = -yCoords[iy]!;
      const z1 = -yCoords[iy + 1]!;
      for (let ix = 0; ix < segs; ix += 1) {
        const x0 = xCoords[ix]!;
        const x1 = xCoords[ix + 1]!;

        const i00 = gridIdx(ix, iy);
        const i10 = gridIdx(ix + 1, iy);
        const i01 = gridIdx(ix, iy + 1);
        const i11 = gridIdx(ix + 1, iy + 1);

        const t00 = topGrid[i00]!;
        const t10 = topGrid[i10]!;
        const t01 = topGrid[i01]!;
        const t11 = topGrid[i11]!;

        const b00 = botGrid[i00]!;
        const b10 = botGrid[i10]!;
        const b01 = botGrid[i01]!;
        const b11 = botGrid[i11]!;

        // Top face
        pushTri(x0, t00, z0, x1, t10, z0, x1, t11, z1);
        pushTri(x0, t00, z0, x1, t11, z1, x0, t01, z1);

        // Bottom face (opposite winding)
        pushTri(x0, b00, z0, x1, b11, z1, x1, b10, z0);
        pushTri(x0, b00, z0, x0, b01, z1, x1, b11, z1);
      }
    }

    // 4 Cutaway side-wall skirts (South iy=0, North iy=segs, West ix=0, East ix=segs)
    const addSideQuad = (
      x0: number,
      z0: number,
      t0: number,
      b0: number,
      x1: number,
      z1: number,
      t1: number,
      b1: number,
    ): void => {
      pushTri(x0, t0, z0, x0, b0, z0, x1, b1, z1);
      pushTri(x0, t0, z0, x1, b1, z1, x1, t1, z1);
    };

    for (let ix = 0; ix < segs; ix += 1) {
      const x0 = xCoords[ix]!;
      const x1 = xCoords[ix + 1]!;
      // South edge (iy = 0)
      const zS = -yCoords[0]!;
      addSideQuad(
        x0,
        zS,
        topGrid[gridIdx(ix, 0)]!,
        botGrid[gridIdx(ix, 0)]!,
        x1,
        zS,
        topGrid[gridIdx(ix + 1, 0)]!,
        botGrid[gridIdx(ix + 1, 0)]!,
      );
      // North edge (iy = segs)
      const zN = -yCoords[segs]!;
      addSideQuad(
        x1,
        zN,
        topGrid[gridIdx(ix + 1, segs)]!,
        botGrid[gridIdx(ix + 1, segs)]!,
        x0,
        zN,
        topGrid[gridIdx(ix, segs)]!,
        botGrid[gridIdx(ix, segs)]!,
      );
    }

    for (let iy = 0; iy < segs; iy += 1) {
      const z0 = -yCoords[iy]!;
      const z1 = -yCoords[iy + 1]!;
      // West edge (ix = 0)
      const xW = xCoords[0]!;
      addSideQuad(
        xW,
        z1,
        topGrid[gridIdx(0, iy + 1)]!,
        botGrid[gridIdx(0, iy + 1)]!,
        xW,
        z0,
        topGrid[gridIdx(0, iy)]!,
        botGrid[gridIdx(0, iy)]!,
      );
      // East edge (ix = segs)
      const xE = xCoords[segs]!;
      addSideQuad(
        xE,
        z0,
        topGrid[gridIdx(segs, iy)]!,
        botGrid[gridIdx(segs, iy)]!,
        xE,
        z1,
        topGrid[gridIdx(segs, iy + 1)]!,
        botGrid[gridIdx(segs, iy + 1)]!,
      );
    }

    const solidGeo = new THREE.BufferGeometry();
    solidGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    solidGeo.computeVertexNormals();

    const colorHex = parseHexColor(spec.colorHex, 0x9c8266);
    const solidMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.84,
      metalness: 0.04,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(solidGeo, solidMat);
    mesh.name = `horizon_solid:${horizon.id}`;
    mesh.receiveShadow = true;
    mesh.userData = { horizonId: horizon.id, lithologyCode: spec.code };
    group.add(mesh);

    // Crisp outer contact contour polyline around perimeter top surface
    const rimPts: THREE.Vector3[] = [];
    for (let ix = 0; ix < cols; ix += 1) {
      rimPts.push(new THREE.Vector3(xCoords[ix]!, topGrid[gridIdx(ix, 0)]! + 0.03, -yCoords[0]!));
    }
    for (let iy = 1; iy < cols; iy += 1) {
      rimPts.push(
        new THREE.Vector3(xCoords[segs]!, topGrid[gridIdx(segs, iy)]! + 0.03, -yCoords[iy]!),
      );
    }
    for (let ix = segs - 1; ix >= 0; ix -= 1) {
      rimPts.push(
        new THREE.Vector3(xCoords[ix]!, topGrid[gridIdx(ix, segs)]! + 0.03, -yCoords[segs]!),
      );
    }
    for (let iy = segs - 1; iy >= 0; iy -= 1) {
      rimPts.push(new THREE.Vector3(xCoords[0]!, topGrid[gridIdx(0, iy)]! + 0.03, -yCoords[iy]!));
    }
    const rimGeo = new THREE.BufferGeometry().setFromPoints(rimPts);
    const rimMat = new THREE.LineBasicMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.55,
    });
    const rimLine = new THREE.Line(rimGeo, rimMat);
    rimLine.name = `horizon_contact_rim:${horizon.id}`;
    group.add(rimLine);
  }

  return group;
}

// ---------------------------------------------------------------------------
// 2. 3D Discontinuous Clay / Aquitard Lenses (Smooth Parabolic Pinch-Outs)
// ---------------------------------------------------------------------------

export function buildGeologicalLenses3D(
  model: SubsurfaceGeologyModel,
  options?: SubsurfaceBuilderOptions,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'subsurface-geological-lenses';

  const bounds = resolveEffectiveBounds(model, options);
  const vExag = clamp(options?.verticalExaggeration ?? 1, 1, 10);
  const datumShiftY = resolveDatumShiftY(model, options);
  const clipZ =
    options?.clipPlaneZ !== null &&
    options?.clipPlaneZ !== undefined &&
    Number.isFinite(options.clipPlaneZ)
      ? options.clipPlaneZ
      : null;

  const rSteps = 8;
  const tSteps = 28;

  for (const lens of model.lenses) {
    const spec = resolveLithologySpec(lens.lithologyCode, {
      taxonomy: model.taxonomy,
      customCatalog: model.customLithologies,
    });
    const azRad = (lens.azimuthDeg * Math.PI) / 180;
    const cosA = Math.cos(azRad);
    const sinA = Math.sin(azRad);

    const samplePoint = (rFrac: number, theta: number): {
      readonly x: number;
      readonly z: number;
      readonly topY: number;
      readonly botY: number;
    } => {
      const lx = rFrac * lens.semiAxisXM * Math.cos(theta);
      const ly = rFrac * lens.semiAxisYM * Math.sin(theta);
      const wx = clamp(lens.centerX + lx * cosA - ly * sinA, bounds.minX, bounds.maxX);
      const wy = clamp(lens.centerY + lx * sinA + ly * cosA, bounds.minY, bounds.maxY);
      const ev = evaluateLensAt(lens, wx, wy, model.faults);
      return {
        x: wx,
        z: -wy,
        topY: mapElevationToRenderY(ev.topElevationM, datumShiftY, vExag, clipZ),
        botY: mapElevationToRenderY(ev.bottomElevationM, datumShiftY, vExag, clipZ),
      };
    };

    const positions: number[] = [];
    for (let ir = 0; ir < rSteps; ir += 1) {
      const r0 = ir / rSteps;
      const r1 = (ir + 1) / rSteps;
      for (let it = 0; it < tSteps; it += 1) {
        const a0 = (it / tSteps) * Math.PI * 2;
        const a1 = ((it + 1) / tSteps) * Math.PI * 2;

        const p00 = samplePoint(r0, a0);
        const p10 = samplePoint(r1, a0);
        const p11 = samplePoint(r1, a1);
        const p01 = samplePoint(r0, a1);

        // Upper lenticular dome
        positions.push(
          p00.x, p00.topY, p00.z,
          p10.x, p10.topY, p10.z,
          p11.x, p11.topY, p11.z,
          p00.x, p00.topY, p00.z,
          p11.x, p11.topY, p11.z,
          p01.x, p01.topY, p01.z,
        );
        // Lower lenticular bowl
        positions.push(
          p00.x, p00.botY, p00.z,
          p11.x, p11.botY, p11.z,
          p10.x, p10.botY, p10.z,
          p00.x, p00.botY, p00.z,
          p01.x, p01.botY, p01.z,
          p11.x, p11.botY, p11.z,
        );
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();

    const color = parseHexColor(spec.colorHex, 0x475569);
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: 0x334155,
      emissiveIntensity: 0.14,
      roughness: 0.72,
      metalness: 0.08,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `geological_lens:${lens.id}`;
    mesh.userData = { lensId: lens.id, lithologyCode: spec.code };
    group.add(mesh);
  }

  return group;
}

// ---------------------------------------------------------------------------
// 3. 3D Geological Fault Planes + Hanging-Wall / Footwall Slip Arrows
// ---------------------------------------------------------------------------

function buildSlipArrow3D(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  lengthM: number,
  colorHex: number,
): THREE.Group {
  const arrowGroup = new THREE.Group();
  const dir = direction.clone().normalize();
  const shaftLen = Math.max(0.6, lengthM * 0.7);
  const headLen = Math.max(0.35, lengthM * 0.3);

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.15,
  });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, shaftLen, 10), mat);
  shaft.position.set(0, shaftLen * 0.5, 0);
  arrowGroup.add(shaft);

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.36, headLen, 12), mat);
  head.position.set(0, shaftLen + headLen * 0.5, 0);
  arrowGroup.add(head);

  arrowGroup.position.copy(origin);
  arrowGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  return arrowGroup;
}

function faultCornerToRender(
  fault: GeologicalFault3D,
  alongStrikeM: number,
  alongDownDipM: number,
  datumShiftY: number,
  vExag: number,
  clipZ: number | null,
): THREE.Vector3 {
  const frame = computeFaultFrameVectors(fault);
  const wx =
    fault.centerX + alongStrikeM * frame.strikeVec.x + alongDownDipM * frame.downDipVec.x;
  const wy =
    fault.centerY + alongStrikeM * frame.strikeVec.y + alongDownDipM * frame.downDipVec.y;
  const wz = frame.zMid + alongDownDipM * frame.downDipVec.z;
  return new THREE.Vector3(wx, mapElevationToRenderY(wz, datumShiftY, vExag, clipZ), -wy);
}

export function buildGeologicalFaults3D(
  model: SubsurfaceGeologyModel,
  options?: SubsurfaceBuilderOptions,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'subsurface-geological-faults';

  const vExag = clamp(options?.verticalExaggeration ?? 1, 1, 10);
  const datumShiftY = resolveDatumShiftY(model, options);
  const clipZ =
    options?.clipPlaneZ !== null &&
    options?.clipPlaneZ !== undefined &&
    Number.isFinite(options.clipPlaneZ)
      ? options.clipPlaneZ
      : null;

  for (const fault of model.faults) {
    const frame = computeFaultFrameVectors(fault);
    const dipRad = (clamp(fault.dipDeg, 15, 90) * Math.PI) / 180;
    const vertSpan = Math.max(1.0, Math.abs(fault.topElevationM - fault.bottomElevationM));
    const halfDownDip = (vertSpan * 0.5) / Math.max(0.25, Math.sin(dipRad));
    const halfLen = Math.max(1.0, fault.lengthM * 0.5);

    const tl = faultCornerToRender(fault, -halfLen, -halfDownDip, datumShiftY, vExag, clipZ);
    const tr = faultCornerToRender(fault, halfLen, -halfDownDip, datumShiftY, vExag, clipZ);
    const bl = faultCornerToRender(fault, -halfLen, halfDownDip, datumShiftY, vExag, clipZ);
    const br = faultCornerToRender(fault, halfLen, halfDownDip, datumShiftY, vExag, clipZ);

    const planeGeo = new THREE.BufferGeometry();
    const pos = new Float32Array([
      tl.x, tl.y, tl.z,
      bl.x, bl.y, bl.z,
      br.x, br.y, br.z,
      tl.x, tl.y, tl.z,
      br.x, br.y, br.z,
      tr.x, tr.y, tr.z,
    ]);
    const uvs = new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1]);
    planeGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    planeGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    planeGeo.computeVertexNormals();

    const colorHex = FAULT_COLOR_HEX[fault.hydraulicBehavior];
    const stripeTex = createFaultStripeTexture(colorHex);
    const planeMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.28,
      map: stripeTex,
      transparent: true,
      opacity: 0.58,
      roughness: 0.35,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const planeMesh = new THREE.Mesh(planeGeo, planeMat);
    planeMesh.name = `fault_plane:${fault.id}`;
    planeMesh.userData = { faultId: fault.id, hydraulicBehavior: fault.hydraulicBehavior };
    group.add(planeMesh);

    // Glowing fault plane outline frame
    const borderGeo = new THREE.BufferGeometry().setFromPoints([tl, tr, br, bl, tl]);
    const borderMat = new THREE.LineBasicMaterial({ color: colorHex });
    const borderLine = new THREE.Line(borderGeo, borderMat);
    borderLine.name = `fault_border:${fault.id}`;
    group.add(borderLine);

    // 3D Hanging-wall & Footwall kinematic slip arrows
    const centerRender = new THREE.Vector3(
      fault.centerX,
      mapElevationToRenderY(frame.zMid, datumShiftY, vExag, clipZ),
      -fault.centerY,
    );
    const normalRender = new THREE.Vector3(
      frame.normal.x,
      frame.normal.z * vExag,
      -frame.normal.y,
    ).normalize();
    const downDipRender = new THREE.Vector3(
      frame.downDipVec.x,
      frame.downDipVec.z * vExag,
      -frame.downDipVec.y,
    ).normalize();
    const strikeRender = new THREE.Vector3(
      frame.strikeVec.x,
      0,
      -frame.strikeVec.y,
    ).normalize();

    const offsetDist = Math.max(1.2, fault.damageZoneWidthM * 0.55);
    const hwOrigin = centerRender.clone().addScaledVector(normalRender, offsetDist);
    const fwOrigin = centerRender.clone().addScaledVector(normalRender, -offsetDist);

    const hwDir =
      fault.faultType === 'normal'
        ? downDipRender
        : fault.faultType === 'reverse'
          ? downDipRender.clone().negate()
          : fault.faultType === 'strike_slip'
            ? strikeRender
            : downDipRender.clone().addScaledVector(strikeRender, 0.5).normalize();
    const fwDir = hwDir.clone().negate();

    const arrowLen = Math.min(5.5, Math.max(2.4, vertSpan * 0.22));
    const hwArrow = buildSlipArrow3D(
      hwOrigin.clone().addScaledVector(hwDir, -arrowLen * 0.5),
      hwDir,
      arrowLen,
      colorHex,
    );
    hwArrow.name = `fault_hw_arrow:${fault.id}`;
    group.add(hwArrow);

    const fwArrow = buildSlipArrow3D(
      fwOrigin.clone().addScaledVector(fwDir, -arrowLen * 0.5),
      fwDir,
      arrowLen,
      0xe2e8f0,
    );
    fwArrow.name = `fault_fw_arrow:${fault.id}`;
    group.add(fwArrow);
  }

  return group;
}

// ---------------------------------------------------------------------------
// 4. 3D Potentiometric Water Table Surface
// ---------------------------------------------------------------------------

export function buildPotentiometricWaterTable3D(
  model: SubsurfaceGeologyModel,
  options?: SubsurfaceBuilderOptions,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'subsurface-potentiometric-water-table';

  const bounds = resolveEffectiveBounds(model, options);
  const segs = Math.max(8, Math.min(36, Math.round(options?.gridResolution ?? 22)));
  const cols = segs + 1;
  const vExag = clamp(options?.verticalExaggeration ?? 1, 1, 10);
  const datumShiftY = resolveDatumShiftY(model, options);
  const clipZ =
    options?.clipPlaneZ !== null &&
    options?.clipPlaneZ !== undefined &&
    Number.isFinite(options.clipPlaneZ)
      ? options.clipPlaneZ
      : null;

  const verts = new Float32Array(cols * cols * 3);
  const indices: number[] = [];

  for (let iy = 0; iy < cols; iy += 1) {
    const sy = bounds.minY + ((bounds.maxY - bounds.minY) * iy) / segs;
    for (let ix = 0; ix < cols; ix += 1) {
      const sx = bounds.minX + ((bounds.maxX - bounds.minX) * ix) / segs;
      const head = evaluatePotentiometricSurface(model, sx, sy);
      const ry = mapElevationToRenderY(head.headElevationM, datumShiftY, vExag, clipZ);
      const vIdx = (iy * cols + ix) * 3;
      verts[vIdx] = sx;
      verts[vIdx + 1] = ry;
      verts[vIdx + 2] = -sy;
    }
  }

  for (let iy = 0; iy < segs; iy += 1) {
    for (let ix = 0; ix < segs; ix += 1) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const surfaceMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.22,
    roughness: 0.16,
    metalness: 0.28,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const waterMesh = new THREE.Mesh(geo, surfaceMat);
  waterMesh.name = 'potentiometric_surface_mesh';
  group.add(waterMesh);

  // Subtle contour wire overlay so hydraulic gradient & barrier step drop read cleanly
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    wireframe: true,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const wireMesh = new THREE.Mesh(geo.clone(), wireMat);
  wireMesh.name = 'potentiometric_surface_wire';
  wireMesh.position.y = 0.03;
  group.add(wireMesh);

  return group;
}

// ---------------------------------------------------------------------------
// 5. 3D Directional & Vertical Boreholes + Constructive Casing Profile
// ---------------------------------------------------------------------------

function buildTrajectoryCurveSegment(
  trajectory: readonly BoreholeTrajectoryPoint[],
  topMdM: number,
  bottomMdM: number,
  datumShiftY: number,
  vExag: number,
  clipZ: number | null,
): THREE.Curve<THREE.Vector3> | null {
  const startMd = Math.max(0, topMdM);
  const endMd = Math.max(startMd, bottomMdM);
  if (endMd - startMd < 0.05) return null;

  const steps = Math.max(2, Math.min(20, Math.ceil((endMd - startMd) / 1.5) + 1));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < steps; i += 1) {
    const md = startMd + ((endMd - startMd) * i) / (steps - 1);
    const p = interpolateTrajectoryAtMd(trajectory, md);
    pts.push(
      new THREE.Vector3(
        p.eastM,
        mapElevationToRenderY(p.elevationM, datumShiftY, vExag, clipZ),
        -p.northM,
      ),
    );
  }
  if (pts.length < 2) return null;
  if (pts.length === 2) {
    return new THREE.LineCurve3(pts[0]!, pts[1]!);
  }
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

export function buildDirectionalBoreholes3D(
  model: SubsurfaceGeologyModel,
  options?: SubsurfaceBuilderOptions,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'subsurface-directional-boreholes';

  const vExag = clamp(options?.verticalExaggeration ?? 1, 1, 10);
  const datumShiftY = resolveDatumShiftY(model, options);
  const clipZ =
    options?.clipPlaneZ !== null &&
    options?.clipPlaneZ !== undefined &&
    Number.isFinite(options.clipPlaneZ)
      ? options.clipPlaneZ
      : null;

  for (const bh of model.boreholes) {
    const bhGroup = new THREE.Group();
    bhGroup.name = `borehole_3d:${bh.id}`;
    const traj = computeMinimumCurvatureTrajectory(
      { x: bh.collarX, y: bh.collarY, elevationM: bh.collarElevationM },
      bh.surveyStations,
    );

    const casingRadius = clamp((bh.construction.casingDiameterMm / 1000) * 1.8, 0.16, 0.42);

    // 1. Inner casing tube along full depth
    const fullCurve = buildTrajectoryCurveSegment(
      traj,
      0,
      bh.totalDepthMdM,
      datumShiftY,
      vExag,
      clipZ,
    );
    if (fullCurve) {
      const casingGeo = new THREE.TubeGeometry(fullCurve, 24, casingRadius * 0.72, 10, false);
      const casingMat = new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        roughness: 0.35,
        metalness: 0.42,
      });
      const casingMesh = new THREE.Mesh(casingGeo, casingMat);
      casingMesh.name = `borehole_casing:${bh.id}`;
      bhGroup.add(casingMesh);
    }

    // 2. Outer lithology-colored depth sleeves
    for (const iv of bh.lithologyIntervals) {
      const segCurve = buildTrajectoryCurveSegment(
        traj,
        iv.topMdM,
        iv.bottomMdM,
        datumShiftY,
        vExag,
        clipZ,
      );
      if (!segCurve) continue;
      const spec = resolveLithologySpec(iv.lithologyCode, {
        taxonomy: model.taxonomy,
        customCatalog: model.customLithologies,
      });
      const lithGeo = new THREE.TubeGeometry(segCurve, 12, casingRadius * 1.12, 12, false);
      const lithMat = new THREE.MeshStandardMaterial({
        color: parseHexColor(spec.colorHex, 0xb48a60),
        roughness: 0.76,
        metalness: 0.05,
        transparent: true,
        opacity: 0.88,
      });
      const lithMesh = new THREE.Mesh(lithGeo, lithMat);
      lithMesh.name = `borehole_lithology:${bh.id}:${iv.topMdM}`;
      bhGroup.add(lithMesh);
    }

    // 3. Semi-transparent Bentonite Seal collar
    const sealCurve = buildTrajectoryCurveSegment(
      traj,
      bh.construction.bentoniteSealTopM,
      bh.construction.bentoniteSealBottomM,
      datumShiftY,
      vExag,
      clipZ,
    );
    if (sealCurve) {
      const sealGeo = new THREE.TubeGeometry(sealCurve, 8, casingRadius * 1.48, 12, false);
      const sealMat = new THREE.MeshStandardMaterial({
        color: 0x78716c,
        roughness: 0.9,
        metalness: 0.04,
        transparent: true,
        opacity: 0.68,
      });
      const sealMesh = new THREE.Mesh(sealGeo, sealMat);
      sealMesh.name = `borehole_bentonite_seal:${bh.id}`;
      bhGroup.add(sealMesh);
    }

    // 4. Translucent Sandpack annulus
    const packCurve = buildTrajectoryCurveSegment(
      traj,
      bh.construction.sandpackTopM,
      bh.construction.sandpackBottomM,
      datumShiftY,
      vExag,
      clipZ,
    );
    if (packCurve) {
      const packGeo = new THREE.TubeGeometry(packCurve, 10, casingRadius * 1.44, 12, false);
      const packMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.82,
        metalness: 0.05,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      const packMesh = new THREE.Mesh(packGeo, packMat);
      packMesh.name = `borehole_sandpack:${bh.id}`;
      bhGroup.add(packMesh);
    }

    // 5. Slotted Filter Screen collar + glowing annular slot rings
    const screenCurve = buildTrajectoryCurveSegment(
      traj,
      bh.construction.screenTopM,
      bh.construction.screenBottomM,
      datumShiftY,
      vExag,
      clipZ,
    );
    if (screenCurve) {
      const screenGeo = new THREE.TubeGeometry(screenCurve, 12, casingRadius * 1.28, 12, false);
      const screenMat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x0891b2,
        emissiveIntensity: 0.4,
        roughness: 0.35,
        metalness: 0.35,
        wireframe: true,
      });
      const screenMesh = new THREE.Mesh(screenGeo, screenMat);
      screenMesh.name = `borehole_filter_screen:${bh.id}`;
      bhGroup.add(screenMesh);
    }

    // 6. Static Water Level glowing cyan indicator ring oriented along trajectory tangent
    const wlPt = interpolateTrajectoryAtMd(traj, bh.construction.staticWaterLevelDepthM);
    const wlNext = interpolateTrajectoryAtMd(traj, bh.construction.staticWaterLevelDepthM + 0.5);
    const wlPos = new THREE.Vector3(
      wlPt.eastM,
      mapElevationToRenderY(wlPt.elevationM, datumShiftY, vExag, clipZ),
      -wlPt.northM,
    );
    const wlTangent = new THREE.Vector3(
      wlNext.eastM - wlPt.eastM,
      (wlNext.elevationM - wlPt.elevationM) * vExag,
      -(wlNext.northM - wlPt.northM),
    );
    if (wlTangent.lengthSq() < 1e-6) wlTangent.set(0, -1, 0);
    wlTangent.normalize();

    const wlRingGeo = new THREE.TorusGeometry(casingRadius * 2.1, casingRadius * 0.24, 10, 22);
    const wlRingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.2,
    });
    const wlRing = new THREE.Mesh(wlRingGeo, wlRingMat);
    wlRing.name = `borehole_static_water_ring:${bh.id}`;
    wlRing.position.copy(wlPos);
    wlRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), wlTangent);
    bhGroup.add(wlRing);

    // 7. Wellhead collar marker
    const collarGeo = new THREE.CylinderGeometry(
      casingRadius * 1.65,
      casingRadius * 1.9,
      0.38,
      14,
    );
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.5,
      metalness: 0.45,
    });
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.name = `borehole_collar:${bh.id}`;
    collar.position.set(
      bh.collarX,
      mapElevationToRenderY(bh.collarElevationM, datumShiftY, vExag, clipZ) + 0.18,
      -bh.collarY,
    );
    bhGroup.add(collar);

    group.add(bhGroup);
  }

  return group;
}

// ---------------------------------------------------------------------------
// 6. Arbitrary 3D A–A' Geological Cross-Section Fence
// ---------------------------------------------------------------------------

export function buildCrossSectionFence3D(
  model: SubsurfaceGeologyModel,
  line: CrossSectionLine2D,
  options?: SubsurfaceBuilderOptions,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'subsurface-cross-section-fence-aa';

  const section = sampleCrossSectionAA(model, line, 56, 14);
  if (section.stations.length < 2) return group;

  const vExag = clamp(options?.verticalExaggeration ?? 1, 1, 10);
  const datumShiftY = resolveDatumShiftY(model, options);
  const clipZ =
    options?.clipPlaneZ !== null &&
    options?.clipPlaneZ !== undefined &&
    Number.isFinite(options.clipPlaneZ)
      ? options.clipPlaneZ
      : null;

  const horizonCount = section.stations[0]!.horizons.length;

  // Render vertical stratigraphic curtain ribbons for each horizon
  for (let hi = 0; hi < horizonCount; hi += 1) {
    const firstH = section.stations[0]!.horizons[hi]!;
    const positions: number[] = [];

    for (let si = 0; si < section.stations.length - 1; si += 1) {
      const s0 = section.stations[si]!;
      const s1 = section.stations[si + 1]!;
      const h0 = s0.horizons[hi]!;
      const h1 = s1.horizons[hi]!;

      const t0 = mapElevationToRenderY(h0.topElevationM, datumShiftY, vExag, clipZ);
      const b0 = mapElevationToRenderY(h0.bottomElevationM, datumShiftY, vExag, clipZ);
      const t1 = mapElevationToRenderY(h1.topElevationM, datumShiftY, vExag, clipZ);
      const b1 = mapElevationToRenderY(h1.bottomElevationM, datumShiftY, vExag, clipZ);

      positions.push(
        s0.x, t0, -s0.y,
        s0.x, b0, -s0.y,
        s1.x, b1, -s1.y,
        s0.x, t0, -s0.y,
        s1.x, b1, -s1.y,
        s1.x, t1, -s1.y,
      );
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: parseHexColor(firstH.colorHex, 0x94a3b8),
      roughness: 0.78,
      metalness: 0.05,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });
    const ribbon = new THREE.Mesh(geo, mat);
    ribbon.name = `fence_horizon:${firstH.horizonId}`;
    group.add(ribbon);
  }

  // Render lens pinch-out ribbons along the fence
  const lensCount = section.stations[0]!.lenses.length;
  for (let li = 0; li < lensCount; li += 1) {
    const firstL = section.stations[0]!.lenses[li]!;
    const positions: number[] = [];
    for (let si = 0; si < section.stations.length - 1; si += 1) {
      const s0 = section.stations[si]!;
      const s1 = section.stations[si + 1]!;
      const l0 = s0.lenses[li]!;
      const l1 = s1.lenses[li]!;
      if (!l0.inside && !l1.inside) continue;

      const t0 = mapElevationToRenderY(l0.topElevationM, datumShiftY, vExag, clipZ);
      const b0 = mapElevationToRenderY(l0.bottomElevationM, datumShiftY, vExag, clipZ);
      const t1 = mapElevationToRenderY(l1.topElevationM, datumShiftY, vExag, clipZ);
      const b1 = mapElevationToRenderY(l1.bottomElevationM, datumShiftY, vExag, clipZ);

      positions.push(
        s0.x, t0, -s0.y,
        s0.x, b0, -s0.y,
        s1.x, b1, -s1.y,
        s0.x, t0, -s0.y,
        s1.x, b1, -s1.y,
        s1.x, t1, -s1.y,
      );
    }
    if (positions.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({
        color: parseHexColor(firstL.colorHex, 0x475569),
        roughness: 0.72,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `fence_lens:${firstL.lensId}`;
      group.add(mesh);
    }
  }

  // Water table 3D curve along A-A'
  const wtPts = section.stations.map(
    (s) =>
      new THREE.Vector3(
        s.x,
        mapElevationToRenderY(s.waterTableElevationM, datumShiftY, vExag, clipZ) + 0.08,
        -s.y,
      ),
  );
  const wtGeo = new THREE.BufferGeometry().setFromPoints(wtPts);
  const wtMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
  const wtLine = new THREE.Line(wtGeo, wtMat);
  wtLine.name = 'fence_water_table_line';
  group.add(wtLine);

  // Fault intersection traces right on the A-A' fence
  const ux = (line.bx - line.ax) / Math.max(0.1, section.totalLengthM);
  const uy = (line.by - line.ay) / Math.max(0.1, section.totalLengthM);
  for (const ft of section.faultTraces) {
    const sx = line.ax + ux * ft.startDistanceM;
    const sy = line.ay + uy * ft.startDistanceM;
    const ex = line.ax + ux * ft.endDistanceM;
    const ey = line.ay + uy * ft.endDistanceM;
    const pStart = new THREE.Vector3(
      sx,
      mapElevationToRenderY(ft.startElevationM, datumShiftY, vExag, clipZ),
      -sy,
    );
    const pEnd = new THREE.Vector3(
      ex,
      mapElevationToRenderY(ft.endElevationM, datumShiftY, vExag, clipZ),
      -ey,
    );
    const traceGeo = new THREE.BufferGeometry().setFromPoints([pStart, pEnd]);
    const traceMat = new THREE.LineBasicMaterial({
      color: FAULT_COLOR_HEX[ft.hydraulicBehavior],
    });
    const traceLine = new THREE.Line(traceGeo, traceMat);
    traceLine.name = `fence_fault_trace:${ft.faultId}`;
    group.add(traceLine);
  }

  // Crisp A and A' vertical boundary posts
  const postTopY = mapElevationToRenderY(section.maxElevationM + 1.2, datumShiftY, vExag, clipZ);
  const postBotY = mapElevationToRenderY(section.minElevationM - 0.5, datumShiftY, vExag, clipZ);
  const postHeight = Math.max(2, postTopY - postBotY);
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  for (const [label, px, py] of [
    ['A', line.ax, line.ay],
    ['A_prime', line.bx, line.by],
  ] as const) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, postHeight, 10), postMat);
    post.name = `fence_post_${label}`;
    post.position.set(px, (postTopY + postBotY) * 0.5, -py);
    group.add(post);
  }

  return group;
}

// ---------------------------------------------------------------------------
// 7. 3D Multi-Shell Plume Iso-Surfaces (Fault-Barrier & Conduit Modulated)
// ---------------------------------------------------------------------------

export function buildPlumeIsoShells3D(
  model: SubsurfaceGeologyModel,
  options?: SubsurfaceBuilderOptions,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'subsurface-plume-isoshells';
  if (model.plumeZones.length === 0) return group;

  const shells = samplePlumeIsoShells3D(model, model.plumeZones, options?.plumeThresholds);
  const vExag = clamp(options?.verticalExaggeration ?? 1, 1, 10);
  const datumShiftY = resolveDatumShiftY(model, options);
  const clipZ =
    options?.clipPlaneZ !== null &&
    options?.clipPlaneZ !== undefined &&
    Number.isFinite(options.clipPlaneZ)
      ? options.clipPlaneZ
      : null;

  for (const shell of shells) {
    // Unit sphere deformed asymmetrically for up-gradient vs barrier-damped down-gradient spread
    const geo = new THREE.SphereGeometry(1, 22, 16);
    const posAttr = geo.getAttribute('position');
    const flowRad = (shell.flowAzimuthDeg * Math.PI) / 180;
    const fx = Math.sin(flowRad);
    const fy = Math.cos(flowRad);
    const tx = fy;
    const ty = -fx;

    for (let i = 0; i < posAttr.count; i += 1) {
      const ux = posAttr.getX(i); // along flow axis
      const uy = posAttr.getY(i); // vertical axis
      const uz = posAttr.getZ(i); // transverse axis

      const alongR = ux >= 0 ? shell.radiusDownGradientM : shell.radiusUpGradientM;
      const along = ux * alongR;
      const trans = uz * shell.radiusTransverseM;
      const vert = uy * shell.radiusVerticalM;

      const wx = shell.centerX + along * fx + trans * tx;
      const wy = shell.centerY + along * fy + trans * ty;
      const wz = shell.centerElevationM + vert;

      posAttr.setXYZ(i, wx, mapElevationToRenderY(wz, datumShiftY, vExag, clipZ), -wy);
    }
    geo.computeVertexNormals();

    const isCore = shell.normalizedLevel >= 0.55;
    const isMid = shell.normalizedLevel >= 0.25 && !isCore;
    const colorHex = isCore ? 0xef4444 : isMid ? 0xf59e0b : 0xfde047;
    const opacity = isCore ? 0.42 : isMid ? 0.25 : 0.14;

    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: isCore ? 0.35 : 0.18,
      roughness: 0.35,
      metalness: 0.05,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `plume_isoshell:${shell.plumeId}:${shell.thresholdConcentration}`;
    mesh.userData = {
      plumeId: shell.plumeId,
      thresholdConcentration: shell.thresholdConcentration,
      barrierAttenuationFactor: shell.barrierAttenuationFactor,
      conduitElongationFactor: shell.conduitElongationFactor,
    };
    group.add(mesh);
  }

  return group;
}

// ---------------------------------------------------------------------------
// 8. Complete Orchestrated Subsurface Builder with Disposable Lifecycle Handle
// ---------------------------------------------------------------------------

export function buildCompleteSubsurfaceGeology3D(
  model: SubsurfaceGeologyModel,
  options?: SubsurfaceBuilderOptions,
): SubsurfaceGeology3dHandle {
  const root = new THREE.Group();
  root.name = 'subsurface-geology-3d-root';

  root.add(buildStratigraphyBlocks3D(model, options));

  if (options?.showLenses !== false && model.lenses.length > 0) {
    root.add(buildGeologicalLenses3D(model, options));
  }

  if (options?.showFaults !== false && model.faults.length > 0) {
    root.add(buildGeologicalFaults3D(model, options));
  }

  if (options?.showWaterTable !== false) {
    root.add(buildPotentiometricWaterTable3D(model, options));
  }

  if (options?.showBoreholes3d !== false && model.boreholes.length > 0) {
    root.add(buildDirectionalBoreholes3D(model, options));
  }

  if (options?.showPlumeIsoShells !== false && model.plumeZones.length > 0) {
    root.add(buildPlumeIsoShells3D(model, options));
  }

  if (options?.customSectionLine) {
    root.add(buildCrossSectionFence3D(model, options.customSectionLine, options));
  } else if (options?.includeDefaultSectionFence === true) {
    const defaultLine: CrossSectionLine2D = {
      ax: model.bounds.minX + (model.bounds.maxX - model.bounds.minX) * 0.1,
      ay: model.bounds.minY + (model.bounds.maxY - model.bounds.minY) * 0.15,
      bx: model.bounds.maxX - (model.bounds.maxX - model.bounds.minX) * 0.1,
      by: model.bounds.maxY - (model.bounds.maxY - model.bounds.minY) * 0.15,
    };
    root.add(buildCrossSectionFence3D(model, defaultLine, options));
  }

  return Object.freeze({
    group: root,
    dispose() {
      disposeSubsurfaceObjectTree(root);
      root.clear();
    },
  });
}
