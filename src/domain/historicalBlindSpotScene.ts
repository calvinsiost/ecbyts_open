// AGPL-3.0-only - Clean-room implementation for ecbyts-zero.
// Read-only adapter for the original FO2003 v13 scene. Decoded source bytes enter this module.
export const FO2003_SOURCE = Object.freeze({
  projectId: 'caso-ponto-cego',
  version: '2.0.0',
  transportBytes: 6312153,
  transportSha256: 'ab149b28ff03589c06c767dd4f4fedf8716d2f1843459d1e617e159e706aa153',
  decodedBytes: 13175546,
  decodedSha256: 'dfb503de0cb1cdc464445616092bbb48c7b68293dc6013a58bb9a320d4080f75',
} as const);

type Obj = Record<string, unknown>;
export interface HistoricalPoint { readonly x: number; readonly y: number; readonly z: number }
export interface HistoricalBounds { readonly min: HistoricalPoint; readonly max: HistoricalPoint }
export interface HistoricalSemanticPlacement {
  readonly assetElementId: string; readonly id: string; readonly file: string;
  readonly position: HistoricalPoint; readonly rotationY: number; readonly bbox: HistoricalBounds; readonly evidence: Readonly<Obj>;
}
export interface HistoricalView { readonly camera: HistoricalPoint & { readonly zoom: number }; readonly target: HistoricalPoint }
export interface HistoricalElement {
  readonly id: string; readonly family: string; readonly name: string; readonly label?: string;
  readonly visible: boolean; readonly data: Readonly<Obj>;
}
export interface HistoricalAsset {
  readonly elementId: string; readonly name: string; readonly type: 'model/gltf-binary';
  readonly size: number; readonly previewUrl: string; readonly position: HistoricalPoint;
  readonly boundsMetres: HistoricalBounds; readonly vertices: readonly HistoricalPoint[];
}
export interface HistoricalCampaign {
  readonly id: string; readonly name: string; readonly startDate: string; readonly endDate: string;
  readonly visible: boolean; readonly color: string; readonly kind: string;
  readonly isReference: boolean; readonly plannedReadings: readonly unknown[]; readonly reference: Readonly<Obj>;
}
export interface HistoricalScene {
  readonly id: string; readonly name: string; readonly viewStart: HistoricalView; readonly viewEnd: HistoricalView;
  readonly campaignsStart: readonly string[]; readonly campaignsEnd: readonly string[];
  readonly elementVisibility: Readonly<Record<string, boolean>>;
}
export interface HistoricalMotionTrack {
  readonly elementId: string; readonly version: 1; readonly space: 'model-offset'; readonly interpolation: 'linear';
  readonly keyframes: readonly { readonly campaignId: string; readonly offset: HistoricalPoint; readonly yawRadians: number }[];
  readonly evidence: Readonly<Obj>;
}
export interface HistoricalControl {
  readonly label: string; readonly group: string; readonly bindingId: string;
  readonly control: { readonly controlId: string; readonly ownerEntityId: string; readonly mode: 'output';
    readonly unitId: string; readonly min: number; readonly max: number; readonly step: number; readonly baselineValue: number };
}
export interface HistoricalBinding {
  readonly bindingId: string; readonly modelId: string; readonly ownerEntityId: string;
  readonly source: { readonly kind: string; readonly adapterId: string; readonly adapterVersion: string; readonly portId: string };
  readonly targetPort: { readonly portId: string; readonly valueType: string; readonly unitId: string; readonly quantityNature: string };
}
export interface HistoricalInOut {
  readonly elementId: string; readonly referenceCampaignId: string; readonly title: string;
  readonly preset: string; readonly displayMode: string; readonly controls: readonly HistoricalControl[];
  readonly bindings: readonly HistoricalBinding[]; readonly outputLabels: Readonly<Record<string,string>>;
  readonly outputValueLabels: Readonly<Record<string,Readonly<Record<string,string>>>>; readonly provenance: string;
}
export interface HistoricalTour {
  readonly id: string; readonly name: string; readonly desc: string;
  readonly steps: readonly { readonly id: string; readonly title: string; readonly body: string; readonly target: string; readonly position: string }[];
}
export interface HistoricalRoute {
  readonly elementId: string; readonly path: readonly HistoricalPoint[]; readonly width: number;
  readonly route_properties: Readonly<Obj>; readonly flow_properties: Readonly<Obj>; readonly metadata: Readonly<Obj>;
}
export interface HistoricalBlindSpotScene {
  readonly modelId: string; readonly title: string; readonly elements: readonly HistoricalElement[];
  readonly assets: readonly HistoricalAsset[]; readonly scenes: readonly HistoricalScene[]; readonly view: HistoricalView;
  readonly campaigns: readonly HistoricalCampaign[]; readonly tours: readonly HistoricalTour[]; readonly routes: readonly HistoricalRoute[];
  readonly inOut: readonly HistoricalInOut[]; readonly motionTracks: readonly HistoricalMotionTrack[];
  readonly semanticPlacements: readonly HistoricalSemanticPlacement[];
  readonly layout: Readonly<Obj>; readonly labels: Readonly<Obj>; readonly source: Readonly<Obj>;
}

function requireValue(ok: unknown, field: string): asserts ok {
  if (!ok) throw new Error('Formato FO2003 incompatível em ' + field + '.');
}
function object(value: unknown, field: string): Obj {
  requireValue(typeof value === 'object' && value !== null && !Array.isArray(value), field);
  return value as Obj;
}
function array(value: unknown, field: string): unknown[] {
  requireValue(Array.isArray(value), field);
  return value;
}
function strings(value: Obj, keys: string[], field: string): void {
  for (const key of keys) requireValue(typeof value[key] === 'string', field + '.' + key);
}
function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
function point(value: unknown, field: string): HistoricalPoint {
  const p = object(value, field);
  requireValue(finite(p.x) && finite(p.y) && finite(p.z), field);
  return p as unknown as HistoricalPoint;
}
function bounds(value: unknown, field: string): HistoricalBounds {
  const b = object(value, field);
  const lo = point(b.min, field + '.min');
  const hi = point(b.max, field + '.max');
  requireValue(lo.x <= hi.x && lo.y <= hi.y && lo.z <= hi.z, field);
  return b as unknown as HistoricalBounds;
}
function cameraView(value: unknown, field: string): HistoricalView {
  const v = object(value, field);
  point(v.camera, field + '.camera');
  const cam = object(v.camera, field + '.camera');
  requireValue(finite(cam.zoom) && cam.zoom > 0, field + '.camera.zoom');
  point(v.target, field + '.target');
  return v as unknown as HistoricalView;
}
function identified(value: unknown, field: string): Obj[] {
  const seen = new Set<string>();
  return array(value,field).map((item) => {
    const o = object(item,field);
    requireValue(typeof o.id === 'string' && o.id.length > 0 && !seen.has(o.id), field + '.id');
    seen.add(o.id);
    return o;
  });
}
function labelMap(value: unknown, field: string): void {
  requireValue(Object.values(object(value,field)).every((v) => typeof v === 'string'),field);
}
const glbPrefix = 'data:model/gltf-binary;base64,';

function assetFrom(elementId: string, data: Obj): HistoricalAsset {
  const a = object(data.custom3DAsset,elementId + '.custom3DAsset');
  requireValue(a.type === 'model/gltf-binary' && a.format === 'gltf' && typeof a.name === 'string',elementId + '.asset.type');
  requireValue(typeof a.previewUrl === 'string' && a.previewUrl.startsWith(glbPrefix),elementId + '.asset.previewUrl');
  requireValue(finite(a.size) && Number.isSafeInteger(a.size) && a.size >= 20 &&
    a.previewUrl.length - glbPrefix.length === Math.ceil(a.size / 3) * 4,elementId + '.asset.size');
  const header = atob(a.previewUrl.slice(glbPrefix.length,glbPrefix.length + 16));
  const headerView = new DataView(Uint8Array.from(header,(c) => c.charCodeAt(0)).buffer);
  requireValue(header.slice(0,4) === 'glTF' && headerView.getUint32(4,true) === 2 &&
    headerView.getUint32(8,true) === a.size,elementId + '.asset.glbHeader');
  return {elementId,name:a.name,type:'model/gltf-binary',size:a.size,previewUrl:a.previewUrl,
    position:point(data.position,elementId + '.position'),boundsMetres:bounds(data.physicalBoundsMetres,elementId + '.physicalBoundsMetres'),
    vertices:array(data.vertices,elementId + '.vertices').map((v) => point(v,'vertices'))};
}

/** Keeps the GLB's original node transforms and local coordinates. External glTF dependencies are unsupported. */
export function readHistoricalGlbBytes(asset: HistoricalAsset): Uint8Array<ArrayBuffer> {
  const binary = atob(asset.previewUrl.slice(glbPrefix.length));
  requireValue(binary.length === asset.size,asset.elementId + '.GLB.length');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  const n = view.getUint32(12,true);
  requireValue(view.getUint32(16,true) === 0x4e4f534a && n <= bytes.length - 20,asset.elementId + '.GLB.json');
  const gltf = object(JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+n))),'GLB');
  requireValue(object(gltf.asset,'GLB.asset').version === '2.0','GLB.asset.version');
  for (const field of ['buffers','images']) {
    for (const entry of array(gltf[field] ?? [],'GLB.' + field)) {
      const uri = object(entry,'GLB.' + field).uri;
      requireValue(uri === undefined || (typeof uri === 'string' && uri.startsWith('data:')),'GLB.' + field + '.uri');
    }
  }
  return bytes;
}

function readInOut(id: string, data: Obj, modelId: string, campaignIds: Set<unknown>): HistoricalInOut {
  requireValue(campaignIds.has(data.referenceCampaignId),id + '.referenceCampaignId');
  const io = object(data.inOutUi,id + '.inOutUi');
  strings(io,['title','preset','displayMode','provenance'],id + '.inOutUi');
  const declared = new Set<string>();
  for (const entry of array(io.bindings,id + '.bindings')) {
    const bind = object(entry,'binding');
    requireValue(typeof bind.bindingId === 'string' && !declared.has(bind.bindingId) && bind.ownerEntityId === id && bind.modelId === modelId,'binding.identity');
    declared.add(bind.bindingId);
    strings(object(bind.source,'binding.source'),['kind','adapterId','adapterVersion','portId'],'binding.source');
    strings(object(bind.targetPort,'binding.targetPort'),['portId','valueType','unitId','quantityNature'],'binding.targetPort');
  }
  for (const entry of array(io.controls,id + '.controls')) {
    const row = object(entry,'inOut.control');
    strings(row,['label','group','bindingId'],'inOut.control');
    requireValue(declared.has(String(row.bindingId)),id + '.bindingId');
    const c = object(row.control,'control');
    strings(c,['controlId','unitId'],'control');
    requireValue(c.ownerEntityId === id && c.mode === 'output','control.mode');
    requireValue(finite(c.min) && finite(c.max) && finite(c.baselineValue) && finite(c.step) && c.step > 0 &&
      c.min <= c.baselineValue && c.baselineValue <= c.max,'control.baseline');
  }
  labelMap(io.outputLabels,'outputLabels');
  for (const map of Object.values(object(io.outputValueLabels,'outputValueLabels'))) labelMap(map,'outputValueLabel');
  return { ...io,elementId:id,referenceCampaignId:data.referenceCampaignId } as unknown as HistoricalInOut;
}

/** Validates structure only. The publication entry point below additionally authenticates the exact decoded bytes. */
export function readFo2003ModelSource(document: unknown): HistoricalBlindSpotScene {
  const root = object(document,'document');
  requireValue(root.ecbyts === '2.0.0' && typeof root.modelId === 'string' && root.modelId.length > 0,'version/modelId');
  const project = object(root.project,'project');
  requireValue(typeof project.name === 'string','project.name');
  const campaignRows = identified(root.campaigns,'campaigns');
  const campaignIds = new Set(campaignRows.map((c) => c.id));
  for (const c of campaignRows) {
    strings(c,['name','startDate','endDate','color','kind'],'campaign');
    requireValue(typeof c.visible === 'boolean' && typeof c.isReference === 'boolean','campaign.flags');
    array(c.plannedReadings,'campaign.plannedReadings');object(c.reference,'campaign.reference');
  }
  const rows = identified(root.elements,'elements');
  const elementIds = new Set(rows.map((e) => e.id));
  const assets: HistoricalAsset[] = [], inOut: HistoricalInOut[] = [], motionTracks: HistoricalMotionTrack[] = [], routes: HistoricalRoute[] = [];
  const semanticPlacements: HistoricalSemanticPlacement[] = [];
  for (const e of rows) {
    const id = String(e.id);
    strings(e,['name','family'],id);
    requireValue(e.label === undefined || typeof e.label === 'string',id + '.label');
    requireValue(typeof e.visible === 'boolean',id + '.visible');
    const data = object(e.data,id + '.data');
    if (data.position !== undefined) point(data.position,id + '.position');
    if (data.custom3DAsset !== undefined) assets.push(assetFrom(id,data));
    if (data.semanticObjects !== undefined) {
      for (const entry of identified(data.semanticObjects,id + '.semanticObjects')) {
        strings(entry,['file'],'semanticObject');
        requireValue(finite(entry.rotationY),'semanticObject.rotationY');
        point(entry.position,'semanticObject.position');bounds(entry.bbox,'semanticObject.bbox');
        object(entry.evidence,'semanticObject.evidence');
        semanticPlacements.push({ ...entry,assetElementId:id } as unknown as HistoricalSemanticPlacement);
      }
    }
    if (data.inOutUi !== undefined) inOut.push(readInOut(id,data,root.modelId,campaignIds));
    if (data.motionTrack !== undefined) {
      const t = object(data.motionTrack,id + '.motionTrack');
      requireValue(t.version === 1 && t.space === 'model-offset' && t.interpolation === 'linear',id + '.motionTrack.space');
      for (const entry of array(t.keyframes,id + '.motionTrack.keyframes')) {
        const frame = object(entry,'frame');
        requireValue(campaignIds.has(frame.campaignId) && finite(frame.yawRadians),'frame.campaignId/yawRadians');
        point(frame.offset,'frame.offset');
      }
      object(t.evidence,'motionTrack.evidence');
      motionTracks.push({ ...t,elementId:id } as unknown as HistoricalMotionTrack);
    }
    if (e.family === 'route_flow') {
      requireValue(finite(data.width) && data.width > 0,id + '.width');
      for (const v of array(data.path,id + '.path')) point(v,id + '.path');
      for (const f of ['flow_properties','route_properties','metadata']) object(data[f],id + '.' + f);
      routes.push({ ...data,elementId:id } as unknown as HistoricalRoute);
    }
  }
  const sceneRows = identified(root.scenes,'scenes');
  for (const scene of sceneRows) {
    strings(scene,['name'],'scene');cameraView(scene.viewStart,'scene.viewStart');cameraView(scene.viewEnd,'scene.viewEnd');
    for (const f of ['campaignsStart','campaignsEnd']) {
      requireValue(array(scene[f],f).every((id) => campaignIds.has(id)),f);
    }
    const visibility = object(scene.elementVisibility,'scene.elementVisibility');
    for (const [id,visible] of Object.entries(visibility)) requireValue(elementIds.has(id) && typeof visible === 'boolean','scene.elementVisibility.' + id);
  }
  const guide = object(root.customGuidedTours,'customGuidedTours');
  requireValue(guide.version === 1,'customGuidedTours.version');
  const tourRows = identified(guide.tours,'tours');
  for (const t of tourRows) {
    strings(t,['name','desc'],'tour');
    for (const step of identified(t.steps,'tour.steps')) strings(step,['title','body','position','target'],'tour.step');
  }
  return { modelId:root.modelId,title:project.name,elements:rows as unknown as HistoricalElement[],
    campaigns:campaignRows as unknown as HistoricalCampaign[],scenes:sceneRows as unknown as HistoricalScene[],
    tours:tourRows as unknown as HistoricalTour[],view:cameraView(root.view,'view'),layout:object(root.modelLayout,'modelLayout'),
    labels:object(root.labels,'labels'),assets,inOut,motionTracks,routes,semanticPlacements,source:root };
}

export async function decodeHistoricalBlindSpotScene(bytes: Uint8Array): Promise<HistoricalBlindSpotScene> {
  if (bytes.byteLength !== FO2003_SOURCE.decodedBytes) throw new Error('Tamanho incompatível com o JSON original decodificado FO2003 v13.');
  const buffer = Uint8Array.from(bytes).buffer;
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',buffer));
  const hex = Array.from(digest,(b) => b.toString(16).padStart(2,'0')).join('');
  if (hex !== FO2003_SOURCE.decodedSha256) throw new Error('O SHA-256 do JSON original decodificado FO2003 v13 diverge.');
  const scene = readFo2003ModelSource(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer)));
  requireValue(scene.modelId === FO2003_SOURCE.projectId,'modelId');
  return scene;
}
export const readVerifiedFo2003Model = decodeHistoricalBlindSpotScene;
