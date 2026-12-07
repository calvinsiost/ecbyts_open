// AGPL-3.0-only - Clean-room lazy-loaded Enterprise P1+P2 Universal Pro Suite Workbench Panel (AT-169).

import { useMemo, useState } from 'preact/hooks';
import type { NormativeCriterion, TwinProjectSnapshot } from '../contracts/types.ts';
import { NORMATIVE_CRITERIA, canonicalizeSubstanceKey } from '../domain/normativeCatalog.ts';
import { CollapsibleSection } from './CollapsibleRegions.tsx';
import {
  VOXEL_PROVENANCE_CODE,
  annotateVoxelProvenanceAndClipAirBlocks,
  buildAccountingProvisionRollforward,
  buildAuditableSingleTabExcelXmlAndPowerBiM,
  buildEtlLineageAndCriticalityRatio,
  buildMacAbatementCurve,
  compileAiHumanProvenanceMaskAndDossier,
  compileDeclarativeProcessRecipe,
  computeSplitConformalInterval,
  decodePortableElementTransfer,
  encodePortableElementTransfer,
  evaluateAssetLifecycleIntegrity,
  evaluateInvertedOpennessAndLineageRoyalties,
  formatBigIntCents,
  parseWorldFileAndGeotiffHeader,
  recommendMonitoringFrequencyCesRoc,
  sha256HexSync,
  type AccountingProvisionClassification,
  type AssetLifecycleStage,
  type AuditableResultRowInput,
  type BarrierConditionStatus,
  type ProcessRecipe,
  type ProductionBasis,
  type Q2qConfidenceLevel,
} from '../domain/enterpriseProSuiteEngines.ts';
import {
  MAX_GEOTIFF_INSPECT_BYTES,
  buildExportArtifactForSnapshot,
  buildGeotiffHeaderSummaryFromBytes,
  triggerSafeBrowserDownload,
  type GeotiffHeaderSummaryResult,
} from '../domain/ioExportAndLegacyHydrationEngine.ts';

export interface ProEngineeringP0P1PanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly onApplySnapshot?: (nextSnapshot: TwinProjectSnapshot) => void;
  readonly onNavigateTab?: (tabId: string) => void;
}

type ProSubTabId =
  | 'excel_bi'
  | 'accounting'
  | 'voxels_assets'
  | 'geotiff_recipes'
  | 'ai_conformal';

const PRO_SUBTABS: readonly {
  readonly id: ProSubTabId;
  readonly label: string;
  readonly badge: string;
}[] = [
  { id: 'excel_bi', label: 'Excel & Power BI', badge: 'FAST + M + ETL' },
  { id: 'accounting', label: 'Contábil IAS 37 / ARO', badge: 'BigInt' },
  { id: 'voxels_assets', label: 'Voxels & Poços', badge: 'LOO-CV + D-010' },
  { id: 'geotiff_recipes', label: 'GeoTIFF & Receitas', badge: '0-Click + 3D' },
  { id: 'ai_conformal', label: 'Proveniência IA (EU AI Act) & Conformal', badge: 'Art. 50 + MAC' },
];

const DEFAULT_WORLD_FILE = ['0.50', '0.00', '0.00', '-0.50', '345000.25', '7395000.75'].join('\n');

function buildSyntheticGeotiffSample(mode: 'classic_geotiff' | 'bigtiff'): Uint8Array {
  if (mode === 'bigtiff') {
    const buf = new ArrayBuffer(128);
    const view = new DataView(buf);
    view.setUint8(0, 0x49); // 'I'
    view.setUint8(1, 0x49); // 'I'
    view.setUint16(2, 43, true); // BigTIFF magic
    view.setUint16(4, 8, true); // offset byte size
    view.setUint16(6, 0, true); // reserved
    view.setBigUint64(8, 16n, true); // IFD0 offset
    view.setBigUint64(16, 2n, true); // 2 entries
    // Entry 0: ImageWidth (256) = 8192
    view.setUint16(24, 256, true);
    view.setUint16(26, 4, true);
    view.setBigUint64(28, 1n, true);
    view.setUint32(36, 8192, true);
    // Entry 1: ImageLength (257) = 4096
    view.setUint16(44, 257, true);
    view.setUint16(46, 4, true);
    view.setBigUint64(48, 1n, true);
    view.setUint32(56, 4096, true);
    return new Uint8Array(buf);
  }

  // Classic Little-Endian GeoTIFF with ImageWidth, ImageLength, ModelPixelScale, ModelTiepoint, GeoKeyDirectory
  const buf = new ArrayBuffer(256);
  const view = new DataView(buf);
  view.setUint8(0, 0x49);
  view.setUint8(1, 0x49);
  view.setUint16(2, 42, true);
  view.setUint32(4, 8, true); // IFD0 at byte 8
  view.setUint16(8, 5, true); // 5 entries -> 60 bytes (bytes 10..70)

  const writeEntry = (idx: number, tag: number, type: number, count: number, valOrOffset: number) => {
    const pos = 10 + idx * 12;
    view.setUint16(pos, tag, true);
    view.setUint16(pos + 2, type, true);
    view.setUint32(pos + 4, count, true);
    view.setUint32(pos + 8, valOrOffset, true);
  };

  writeEntry(0, 256, 4, 1, 2000); // ImageWidth = 2000 px
  writeEntry(1, 257, 4, 1, 1500); // ImageLength = 1500 px
  writeEntry(2, 33550, 12, 3, 80); // ModelPixelScale (3 doubles at 80..104)
  writeEntry(3, 33922, 12, 6, 112); // ModelTiepoint (6 doubles at 112..160)
  writeEntry(4, 34735, 3, 8, 168); // GeoKeyDirectory (8 shorts at 168..184)

  // Scale: 0.5m x 0.5m
  view.setFloat64(80, 0.5, true);
  view.setFloat64(88, 0.5, true);
  view.setFloat64(96, 0, true);
  // Tiepoint: (0, 0, 0) -> (345000, 7395000, 0)
  view.setFloat64(112, 0, true);
  view.setFloat64(120, 0, true);
  view.setFloat64(128, 0, true);
  view.setFloat64(136, 345000, true);
  view.setFloat64(144, 7395000, true);
  view.setFloat64(152, 0, true);
  // GeoKeyDirectory: v1.1.0, 1 key -> ProjectedCSTypeGeoKey (3072) = 31983 (SIRGAS 2000 / UTM 23S)
  const geoKeys = [1, 1, 0, 1, 3072, 0, 1, 31983];
  for (let i = 0; i < geoKeys.length; i += 1) {
    view.setUint16(168 + i * 2, geoKeys[i] ?? 0, true);
  }
  return new Uint8Array(buf);
}

function parseMajorToBigIntCents(raw: string, fallbackCents: bigint): bigint {
  const num = Number(raw.replace(',', '.'));
  if (!Number.isFinite(num) || num < 0) return fallbackCents;
  return BigInt(Math.round(num * 100));
}

function triggerClientTextExport(targetFileName: string, payloadUtf8: string, mediaType: string): void {
  triggerSafeBrowserDownload(targetFileName, payloadUtf8, mediaType);
}

export function ProEngineeringP0P1Panel(props: ProEngineeringP0P1PanelProps) {
  const { snapshot, onApplySnapshot, onNavigateTab } = props;

  const [activeSubTab, setActiveSubTab] = useState<ProSubTabId>('excel_bi');
  const [feedbackMsg, setFeedbackMsg] = useState<string>('');
  const [proSecondaryOpen, setProSecondaryOpen] = useState<'lineage' | 'royalties' | null>(null);

  // =========================================================================
  // Tab 1: Excel XML + Power BI M + ETL Lineage/Criticality + Openness/Royalty
  // =========================================================================
  const [includeInjectionProbe, setIncludeInjectionProbe] = useState<boolean>(false);
  const [q2qMode, setQ2qMode] = useState<'lab' | 'wizard' | 'legacy'>('wizard');
  const [q2qLevel, setQ2qLevel] = useState<Q2qConfidenceLevel>('medium');
  const [etlMeasuredValue, setEtlMeasuredValue] = useState<string>('4.4');
  const [etlLimitValue, setEtlLimitValue] = useState<string>('5.0');
  const [restrictedSlices, setRestrictedSlices] = useState<string>('0');
  const [simulateRoyaltyCycle, setSimulateRoyaltyCycle] = useState<boolean>(false);

  const normativeCriteriaIndex = useMemo(() => {
    const map = new Map<string, NormativeCriterion>();
    for (const c of NORMATIVE_CRITERIA) {
      map.set(`${c.substanceKey}::${c.matrix}`, c);
      const canon = canonicalizeSubstanceKey(c.substanceKey);
      if (!map.has(`${canon}::${c.matrix}`)) {
        map.set(`${canon}::${c.matrix}`, c);
      }
    }
    return map;
  }, []);

  const excelAndPowerBiResult = useMemo(() => {
    const rows: AuditableResultRowInput[] = snapshot.observations.map((obs) => {
      const el = snapshot.elements.find((e) => e.id === obs.elementId);
      const canonKey = canonicalizeSubstanceKey(obs.substanceKey);
      const crit =
        normativeCriteriaIndex.get(`${obs.substanceKey}::${obs.matrix}`) ??
        normativeCriteriaIndex.get(`${canonKey}::${obs.matrix}`);
      const regulatoryLimit = crit ? (crit.vi ?? crit.vp ?? 0) : 0;
      const limitSource = crit ? crit.normativeSource : 'Sem limite normativo aplicável';
      const detectionLimit =
        obs.belowDetectionLimit === true
          ? obs.concentration
          : typeof obs.loq === 'number' && Number.isFinite(obs.loq)
            ? obs.loq
            : 0;
      return {
        resultId: obs.id,
        pointId: obs.elementId,
        pointLabel: el?.label ?? obs.elementId,
        matrix: obs.matrix,
        analyteKey: obs.substanceKey,
        analyteLabel: crit?.substanceName ?? obs.substanceKey,
        methodCode: 'Não informado',
        sampledAtIso: obs.sampledAtIso,
        rawValue: obs.concentration,
        unit: obs.unit,
        belowDetectionLimit: obs.belowDetectionLimit === true,
        detectionLimit,
        regulatoryLimit,
        limitSource,
      };
    });

    if (includeInjectionProbe) {
      rows.push({
        resultId: 'probe-sec-01',
        pointId: 'pm-sec',
        pointLabel: '=CMD|\' /C calc\'!A0',
        matrix: 'groundwater',
        analyteKey: 'benzene',
        analyteLabel: '+SUM(1,2) Benzeno',
        methodCode: 'EPA-8260D',
        sampledAtIso: snapshot.updatedAtIso,
        rawValue: 2.1,
        unit: 'ug/L',
        belowDetectionLimit: false,
        detectionLimit: 0.5,
        regulatoryLimit: 5.0,
        limitSource: 'Teste Segurança Fórmula',
      });
    }

    return buildAuditableSingleTabExcelXmlAndPowerBiM({
      projectTitle: snapshot.title,
      projectCode: snapshot.projectId,
      worksheetName: 'Auditoria_FAST',
      generatedAtIso: snapshot.updatedAtIso,
      rows,
    });
  }, [snapshot, includeInjectionProbe, normativeCriteriaIndex]);

  const etlLineageResult = useMemo(() => {
    const val = Math.max(0, Number(etlMeasuredValue.replace(',', '.')) || 0);
    const lim = Math.max(0.01, Number(etlLimitValue.replace(',', '.')) || 5);
    return buildEtlLineageAndCriticalityRatio({
      sourceFileName: `${snapshot.projectId}_laudo_lab.csv`,
      sourceFileSha256: sha256HexSync(`${snapshot.projectId}:${snapshot.updatedAtIso}`),
      extractionCellRef: 'Sheet1!H14',
      rawExtractedToken: String(val),
      variableKindCanonical: 'groundwater.benzene',
      stagingTableName: 'fato_resultado',
      tuplaxRecordId: `tplx-${snapshot.projectId}-01`,
      actorId: 'pipeline:etl-universal',
      recordedAtIso: snapshot.updatedAtIso,
      value: val,
      limit: lim,
      unit: 'ug/L',
      ...(q2qMode === 'lab' ? { declaredRelativeUncertaintyPct: 8 } : {}),
      ...(q2qMode === 'wizard' ? { q2qWizardLevel: q2qLevel } : {}),
    });
  }, [snapshot.projectId, snapshot.updatedAtIso, etlMeasuredValue, etlLimitValue, q2qMode, q2qLevel]);

  const opennessRoyaltiesResult = useMemo(() => {
    const slicesCount = Math.max(0, Math.floor(Number(restrictedSlices) || 0));
    const nodes = simulateRoyaltyCycle
      ? [
          { nodeId: 'fork-leaf', ownerId: 'creator:ana', forkedFromNodeId: 'fork-parent', upstreamShareBps: 2500 },
          { nodeId: 'fork-parent', ownerId: 'creator:bruno', forkedFromNodeId: 'fork-leaf', upstreamShareBps: 2500 },
        ]
      : [
          { nodeId: 'fork-leaf', ownerId: 'creator:ana', forkedFromNodeId: 'fork-parent', upstreamShareBps: 2500 },
          { nodeId: 'fork-parent', ownerId: 'creator:bruno', forkedFromNodeId: 'fork-root', upstreamShareBps: 2500 },
          { nodeId: 'fork-root', ownerId: 'creator:clara', forkedFromNodeId: null },
        ];

    return evaluateInvertedOpennessAndLineageRoyalties({
      openness: {
        restrictedSlicesCount: slicesCount,
        restrictedDateWindowsCount: 0,
        restrictedSectionsCount: 0,
        currencyCode: 'USD',
      },
      royalties: {
        grossAmountCents: 100_000n,
        currencyCode: 'USD',
        platformFeeBps: 1500,
        leafNodeId: 'fork-leaf',
        nodes,
      },
    });
  }, [restrictedSlices, simulateRoyaltyCycle]);

  // =========================================================================
  // Tab 2: Accounting Provision Rollforward (IAS 37 / CPC 25 + IAS 16 ARO)
  // =========================================================================
  const [accCurrency, setAccCurrency] = useState<'BRL' | 'USD' | 'EUR' | 'GBP'>('BRL');
  const [accClass, setAccClass] = useState<AccountingProvisionClassification>('ias37_provision');
  const [accOpening, setAccOpening] = useState<string>('1200000');
  const [accAdditions, setAccAdditions] = useState<string>('250000');
  const [accUtilized, setAccUtilized] = useState<string>('180000');
  const [accReversed, setAccReversed] = useState<string>('40000');
  const [accDiscountBps, setAccDiscountBps] = useState<string>('950');

  const accountingResult = useMemo(
    () =>
      buildAccountingProvisionRollforward({
        entityName: snapshot.title,
        currencyCode: accCurrency,
        classification: accClass,
        baseDateIso: snapshot.updatedAtIso.slice(0, 10),
        openingCents: parseMajorToBigIntCents(accOpening, 120_000_000n),
        additionsCents: parseMajorToBigIntCents(accAdditions, 25_000_000n),
        utilizedCents: parseMajorToBigIntCents(accUtilized, 18_000_000n),
        reversedCents: parseMajorToBigIntCents(accReversed, 4_000_000n),
        discountRateBps: Math.max(0, Math.min(50_000, Math.floor(Number(accDiscountBps) || 0))),
      }),
    [
      snapshot.title,
      snapshot.updatedAtIso,
      accCurrency,
      accClass,
      accOpening,
      accAdditions,
      accUtilized,
      accReversed,
      accDiscountBps,
    ],
  );

  // =========================================================================
  // Tab 3: Voxels & Air-Block Clipping + Asset Integrity + Portable Element
  // =========================================================================
  const [surfaceZ, setSurfaceZ] = useState<string>('0');
  const [baseZ, setBaseZ] = useState<string>('-12');
  const [plumeCutoff, setPlumeCutoff] = useState<string>('5');
  const [assetStage, setAssetStage] = useState<AssetLifecycleStage>('operation');
  const [cementStatus, setCementStatus] = useState<BarrierConditionStatus>('intact');
  const [bentoniteStatus, setBentoniteStatus] = useState<BarrierConditionStatus>('intact');
  const [casingStatus, setCasingStatus] = useState<BarrierConditionStatus>('intact');
  const [screenStatus, setScreenStatus] = useState<BarrierConditionStatus>('degraded');
  const [portableInput, setPortableInput] = useState<string>('');

  const voxelResult = useMemo(() => {
    const samples = snapshot.observations.map((obs) => {
      const el = snapshot.elements.find((e) => e.id === obs.elementId);
      return {
        x: el?.position.x ?? 0,
        y: el?.position.y ?? 0,
        z: el?.position.z ?? -5,
        value: obs.concentration,
      };
    });
    const safeSamples =
      samples.length >= 2
        ? samples
        : [
            { x: -10, y: -10, z: -4, value: 4.5 },
            { x: 0, y: 0, z: -6, value: 38.0 },
            { x: 12, y: 8, z: -5, value: 12.0 },
          ];

    return annotateVoxelProvenanceAndClipAirBlocks({
      origin: { x: -24, y: -24, z: -15 },
      counts: { nx: 8, ny: 8, nz: 6 },
      cellSize: { dx: 6, dy: 6, dz: 3 },
      samples: safeSamples,
      surfaceElevationM: Number(surfaceZ) || 0,
      baseElevationM: Number(baseZ) || -12,
      exceedanceThreshold: Math.max(0, Number(plumeCutoff) || 5),
    });
  }, [snapshot.elements, snapshot.observations, surfaceZ, baseZ, plumeCutoff]);

  const assetIntegrityResult = useMemo(() => {
    const primaryWell =
      snapshot.elements.find((e) => e.family === 'monitoring_well') ?? snapshot.elements[0];
    return evaluateAssetLifecycleIntegrity({
      assetId: primaryWell?.id ?? 'mw-default',
      assetLabel: primaryWell?.label ?? 'PM-01 Referência',
      stage: assetStage,
      spansMultipleAquifers: true,
      barriers: [
        { barrierId: 'bar-cement', kind: 'cement_seal', label: 'Selo de Cimento / Grout', status: cementStatus },
        { barrierId: 'bar-bentonite', kind: 'bentonite_annulus', label: 'Selo Bentonítico / Anular', status: bentoniteStatus },
        { barrierId: 'bar-casing', kind: 'casing', label: 'Revestimento Estrutural', status: casingStatus },
        { barrierId: 'bar-screen', kind: 'screen_valve', label: 'Seção Filtrante / Válvula', status: screenStatus },
      ],
      readings: snapshot.observations.slice(0, 3).map((o) => ({
        readingId: o.id,
        analyteKey: o.substanceKey,
        value: o.concentration,
        unit: o.unit,
        sampledAtIso: o.sampledAtIso,
      })),
    });
  }, [snapshot.elements, snapshot.observations, assetStage, cementStatus, bentoniteStatus, casingStatus, screenStatus]);

  const encodedFirstElement = useMemo(() => {
    const el = snapshot.elements[0];
    if (!el) return '';
    return encodePortableElementTransfer(el, {
      sourceProjectId: snapshot.projectId,
      crsEpsg: snapshot.crsEpsg,
      exportedAtIso: snapshot.updatedAtIso,
    });
  }, [snapshot.elements, snapshot.projectId, snapshot.crsEpsg, snapshot.updatedAtIso]);

  const decodedPortableResult = useMemo(() => {
    const candidate = portableInput.trim().length > 0 ? portableInput : encodedFirstElement;
    if (!candidate) return null;
    return decodePortableElementTransfer(candidate);
  }, [portableInput, encodedFirstElement]);

  // =========================================================================
  // Tab 4: GeoTIFF / World File & Declarative ProcessRecipe -> 3D Snapshot
  // =========================================================================
  const [worldFileText, setWorldFileText] = useState<string>(DEFAULT_WORLD_FILE);
  const [worldFileEditedForUpload, setWorldFileEditedForUpload] = useState<boolean>(false);
  const [tiffDemoMode, setTiffDemoMode] = useState<'classic_geotiff' | 'bigtiff'>('classic_geotiff');
  const [realGeotiffUpload, setRealGeotiffUpload] = useState<{
    readonly filename: string;
    readonly byteLength: number;
    readonly summary: GeotiffHeaderSummaryResult;
  } | null>(null);
  const [recipeBasis, setRecipeBasis] = useState<ProductionBasis>('per_t_rom');
  const [injectBasisMismatch, setInjectBasisMismatch] = useState<boolean>(false);

  const geoDisplay = useMemo(() => {
    if (realGeotiffUpload !== null) {
      const s = realGeotiffUpload.summary;
      if (!s.ok) {
        return {
          headerInfo: null,
          resolvedEpsgCode: null as number | null,
          resolvedBoundingBox: null,
          bboxSourceLabel: null as string | null,
        };
      }
      if (s.derivedBoundingBox !== null && !worldFileEditedForUpload) {
        return {
          headerInfo: {
            format: s.format,
            byteOrder: s.byteOrder,
            magic: s.tiffVersion,
            imageWidth: s.imageWidth,
            imageLength: s.imageLength,
            ifdEntryCount: s.ifdEntryCount,
          },
          resolvedEpsgCode: s.detectedEpsgCode,
          resolvedBoundingBox: s.derivedBoundingBox,
          bboxSourceLabel: 'Tags binarias do GeoTIFF real (ModelPixelScale + ModelTiepoint)',
        };
      }
      const wfCombined = parseWorldFileAndGeotiffHeader({
        worldFileText,
        widthPx: s.imageWidth ?? 0,
        heightPx: s.imageLength ?? 0,
      });
      return {
        headerInfo: {
          format: s.format,
          byteOrder: s.byteOrder,
          magic: s.tiffVersion,
          imageWidth: s.imageWidth,
          imageLength: s.imageLength,
          ifdEntryCount: s.ifdEntryCount,
        },
        resolvedEpsgCode: s.detectedEpsgCode,
        resolvedBoundingBox: wfCombined.resolvedBoundingBox,
        bboxSourceLabel: wfCombined.resolvedBoundingBox
          ? worldFileEditedForUpload
            ? 'World File (.tfw/.jgw) editado manualmente para este GeoTIFF'
            : 'World File (.tfw/.jgw) complementar (GeoTIFF sem tags espaciais)'
          : null,
      };
    }
    const bytes = buildSyntheticGeotiffSample(tiffDemoMode);
    const demoRes = parseWorldFileAndGeotiffHeader({
      worldFileText,
      widthPx: 2000,
      heightPx: 1500,
      tiffBytes: bytes,
    });
    return {
      headerInfo:
        demoRes.geotiff && demoRes.geotiff.ok
          ? {
              format: demoRes.geotiff.format,
              byteOrder: demoRes.geotiff.byteOrder,
              magic: demoRes.geotiff.magic,
              imageWidth: demoRes.geotiff.imageWidth,
              imageLength: demoRes.geotiff.imageLength,
              ifdEntryCount: demoRes.geotiff.ifdEntryCount,
            }
          : null,
      resolvedEpsgCode: demoRes.resolvedEpsgCode,
      resolvedBoundingBox: demoRes.resolvedBoundingBox,
      bboxSourceLabel: demoRes.resolvedBoundingBox ? 'Exemplo sintetico + World File padrao' : null,
    };
  }, [worldFileText, worldFileEditedForUpload, tiffDemoMode, realGeotiffUpload]);

  async function handleRealGeotiffFileUpload(ev: Event): Promise<void> {
    const input = ev.currentTarget as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_GEOTIFF_INSPECT_BYTES) {
        const oversizedSummary: GeotiffHeaderSummaryResult = Object.freeze({
          ok: false,
          filename: file.name,
          byteLength: file.size,
          errorCode: 'BUFFER_TOO_LARGE',
          errorMessage: `Arquivo "${file.name}" (${file.size.toLocaleString('pt-BR')} B) excede o limite seguro de 32 MB para inspecao de cabecalho GeoTIFF no navegador.`,
          warnings: Object.freeze([]),
        });
        setWorldFileEditedForUpload(false);
        setRealGeotiffUpload({ filename: file.name, byteLength: file.size, summary: oversizedSummary });
        setFeedbackMsg(oversizedSummary.errorMessage);
        return;
      }
      const buffer = await file.arrayBuffer();
      const summary = buildGeotiffHeaderSummaryFromBytes(file.name, buffer);
      setWorldFileEditedForUpload(false);
      setRealGeotiffUpload({ filename: file.name, byteLength: buffer.byteLength, summary });
      setFeedbackMsg(
        summary.ok
          ? `Cabecalho GeoTIFF lido de "${summary.filename}": ${summary.summaryPtBr}`
          : `Arquivo "${summary.filename}" rejeitado (${summary.errorCode}): ${summary.errorMessage}`,
      );
    } catch (err: unknown) {
      setFeedbackMsg(
        `Falha ao ler arquivo TIFF "${file.name}": ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      if (input) {
        input.value = '';
      }
    }
  }

  function handleDownloadW3cProvOJsonLd(): void {
    const artifact = buildExportArtifactForSnapshot('w3c_provo_jsonld', snapshot, {
      etlLineage: etlLineageResult,
    });
    triggerSafeBrowserDownload(artifact.filename, artifact.content, artifact.mimeType);
    setFeedbackMsg(
      `Linhagem W3C PROV-O exportada (${artifact.filename} · ${artifact.byteLength} B · SHA-256 ${artifact.sha256Hex.slice(0, 12)}).`,
    );
  }

  const recipeResult = useMemo(() => {
    const recipe: ProcessRecipe = {
      recipeId: 'planta-beneficiamento-seco',
      title: `Receita Industrial Declarativa (${recipeBasis})`,
      vertical: 'mining_aggregates',
      crsEpsg: snapshot.crsEpsg,
      updatedAtIso: snapshot.updatedAtIso,
      productionBasis: recipeBasis,
      reportingCurrency: 'USD',
      fxRates: [
        { fromCurrency: 'BRL', toCurrency: 'USD', rate: 0.2, datedIso: '2026-11-25' },
      ],
      units: [
        {
          unitId: 'op-britagem-01',
          name: 'Britagem Primária com Aspersão',
          family: 'emission_source',
          position: { x: -12, y: -6, z: 4 },
          dimensions: { width: 8, depth: 8, height: 8 },
          productionBasis: recipeBasis,
          throughput: 450,
          inputs: [
            { name: 'Minério Bruto', quantity: 1000, unit: 't', costCents: 150_000n, currencyCode: 'BRL' },
          ],
          outputs: [{ name: 'Agregado Britado', quantity: 960, unit: 't' }],
          emissions: [
            {
              id: 'em-brit-1',
              scope: 2,
              category: 'Energia elétrica britagem',
              quantity: 12000,
              unit: 'kWh',
              emissionFactorKgCo2ePerUnit: 0.042,
            },
          ],
          lcaStage: {
            stageName: 'Cominuição a seco',
            massKg: 10000,
            gwpKgCo2ePerKg: 0.11,
            waterLitersPerKg: 0.7,
            energyMjPerKg: 2.1,
          },
        },
        {
          unitId: 'op-classificacao-02',
          name: 'Classificação & Recirculação Fechada',
          family: 'engineered_structure',
          position: { x: 10, y: 6, z: 5 },
          dimensions: { width: 14, depth: 10, height: 10 },
          productionBasis: injectBasisMismatch
            ? recipeBasis === 'per_t_rom'
              ? 'per_t_product'
              : 'per_t_rom'
            : recipeBasis,
          throughput: 420,
          inputs: [{ name: 'Agregado Britado', quantity: 960, unit: 't', costCents: 12_000n, currencyCode: 'USD' }],
          outputs: [{ name: 'Produto Final Graduado', quantity: 920, unit: 't' }],
          emissions: [],
        },
      ],
    };
    return compileDeclarativeProcessRecipe(recipe);
  }, [recipeBasis, injectBasisMismatch, snapshot.crsEpsg, snapshot.updatedAtIso]);

  // =========================================================================
  // Tab 5: EU AI Act Art. 50 Mask + Evidence Dossier + Conformal + CES/ROC + MAC
  // =========================================================================
  const [showAiHumanMask, setShowAiHumanMask] = useState<boolean>(true);
  const [conformalAlpha, setConformalAlpha] = useState<string>('0.10');
  const [conformalPoint, setConformalPoint] = useState<string>('14.5');
  const [cesRatio, setCesRatio] = useState<string>('0.42');
  const [cesSlope, setCesSlope] = useState<string>('-3.5');
  const [cesStreak, setCesStreak] = useState<string>('5');
  const [macBudgetCapUsd, setMacBudgetCapUsd] = useState<string>('50000');

  const provenanceAndDossier = useMemo(
    () =>
      compileAiHumanProvenanceMaskAndDossier({
        documentId: `doc-${snapshot.projectId}`,
        compiledAtIso: snapshot.updatedAtIso,
        authorshipLog: [
          {
            entryId: 'log-1',
            sectionId: 'sec-csm',
            sectionTitle: '1. Modelo Conceitual (CSM) e Hidrogeologia',
            authorship: 'human',
            characterCount: 2400,
            recordedAtIso: snapshot.updatedAtIso,
            authorOrReviewerId: 'rt:crea-sp-506123',
          },
          {
            entryId: 'log-2',
            sectionId: 'sec-exec-summary',
            sectionTitle: '2. Sumário Executivo Assistido por IA (Revisado)',
            authorship: 'mixed_human_reviewed',
            characterCount: 1600,
            recordedAtIso: snapshot.updatedAtIso,
            authorOrReviewerId: 'rt:crea-sp-506123',
            modelIdentifier: 'ecbt-small-206m-local',
            rawPrompt: 'CONFIDENTIAL PROMPT THAT MUST BE STRIPPED BEFORE EXPORT',
          },
          {
            entryId: 'log-3',
            sectionId: 'sec-draft-notes',
            sectionTitle: '3. Rascunho Preliminar de Glossário Leigo',
            authorship: 'ai',
            characterCount: 1000,
            recordedAtIso: snapshot.updatedAtIso,
            authorOrReviewerId: 'assistant:local',
            modelIdentifier: 'ecbt-small-206m-local',
            rawPrompt: 'ANOTHER PRIVATE PROMPT STRIPPED',
          },
        ],
        claims: [
          {
            claimId: 'CLM-01',
            claimStatement: 'Pluma de benzeno contida dentro dos limites da propriedade.',
            requirementRef: 'CONAMA 420 / CETESB DD 125',
            calculationRef: 'IDW-3D + LOO-CV',
            evidenceHash: sha256HexSync('evidence-clm-01'),
            rtSignatureRef: 'RT-SIGNED-2026-11-25',
          },
          {
            claimId: 'CLM-02',
            claimStatement:
              'Autodeclaração ambiental de 1ª parte (ISO 14021) de redução de 18% de intensidade hídrica (sem alegação de acreditação de terceira parte).',
            requirementRef:
              'ISO 14021 (autodeclaração verificável de 1ª parte; nota de vigência: acompanhar revisão ISO 14021:2026; sem acreditação de terceira parte)',
            calculationRef: 'Balanço Hídrico 2026-Q4',
            evidenceHash: sha256HexSync('evidence-clm-02'),
          },
        ],
      }),
    [snapshot.projectId, snapshot.updatedAtIso],
  );

  const conformalResult = useMemo(
    () =>
      computeSplitConformalInterval({
        pointPrediction: Number(conformalPoint.replace(',', '.')) || 14.5,
        calibrationResiduals: [0.4, -1.1, 0.8, 1.5, -0.6, 2.2, 0.9, -1.3, 1.8, 0.5, -2.6, 1.0],
        alpha: Number(conformalAlpha) || 0.1,
        lowerFloor: 0,
      }),
    [conformalPoint, conformalAlpha],
  );

  const cesRocResult = useMemo(
    () =>
      recommendMonitoringFrequencyCesRoc({
        concentrationRatioToLimit: Number(cesRatio.replace(',', '.')) || 0,
        trendSlopePctPerYear: Number(cesSlope.replace(',', '.')) || 0,
        consecutiveCompliantCampaigns: Number(cesStreak) || 0,
      }),
    [cesRatio, cesSlope, cesStreak],
  );

  const macCurveResult = useMemo(
    () =>
      buildMacAbatementCurve({
        currencyCode: 'USD',
        abatementUnitLabel: 'tCO2e/ano',
        budgetCapCents: parseMajorToBigIntCents(macBudgetCapUsd, 5_000_000n),
        measures: [
          { measureId: 'mac-vfd', name: 'Inversores de frequência em bombas', annualAbatementUnits: 180, annualNetCostCents: -900_000n },
          { measureId: 'mac-solar', name: 'Geração fotovoltaica local', annualAbatementUnits: 420, annualNetCostCents: 1_260_000n },
          { measureId: 'mac-biogas', name: 'Queima controlada / reaproveitamento biogás', annualAbatementUnits: 310, annualNetCostCents: 2_790_000n },
          { measureId: 'mac-ccs', name: 'Captura avançada de processo', annualAbatementUnits: 250, annualNetCostCents: 4_500_000n },
        ],
      }),
    [macBudgetCapUsd],
  );

  async function handleCopyText(text: string, label: string): Promise<void> {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setFeedbackMsg(`${label} copiado para a área de transferência.`);
        return;
      }
      setFeedbackMsg(`${label} pronto para seleção manual.`);
    } catch {
      setFeedbackMsg(`Não foi possível copiar automaticamente (${label}).`);
    }
  }

  return (
    <div class="view-container" data-ecbyts-panel="pro-engineering-p0-p1">
      <div class="alert-banner alert-banner-warn" data-ecbyts-rule="mandatory-human-judgment">
        <span>
          <strong>Suíte Universal Pro P1+P2 (10 Motores Auditáveis):</strong> estimativas de engenharia,
          provisões contábeis IAS 37 / ARO e autodeclarações de 1ª parte ISO 14021 (nota de vigência:
          acompanhar revisão ISO 14021:2026; sem acreditação de terceira parte) exigem validação de
          Responsável Técnico ou contador habilitado antes de protocolo formal.
        </span>
      </div>

      {feedbackMsg.length > 0 && (
        <div class="alert-banner alert-banner-ok" role="status">
          <span>{feedbackMsg}</span>
          <button type="button" class="btn btn-sm" onClick={() => setFeedbackMsg('')}>
            Fechar
          </button>
        </div>
      )}

      <section class="panel-card">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Bancada Pro P1+P2 - Auditoria, Contábil, GeoTIFF &amp; IA Transparente</h2>
            <p class="panel-subtitle">
              Conectada ao gêmeo <strong>{snapshot.title}</strong> (EPSG:{snapshot.crsEpsg} ·{' '}
              {snapshot.elements.length} elementos · {snapshot.observations.length} leituras).
            </p>
          </div>
          <div class="studio-submodule-links">
            <span class="status-badge" data-status="compliant">
              10 motores · 100% Web
            </span>
            {onNavigateTab && (
              <button type="button" class="btn btn-sm" onClick={() => onNavigateTab('studio')}>
                Voltar ao Estúdio 3D
              </button>
            )}
          </div>
        </div>

        <div
          class="studio-subtabs"
          role="tablist"
          aria-label="Submódulos da Suíte Pro P1+P2"
          data-ecbyts-subtabs="pro-p0-p1"
        >
          {PRO_SUBTABS.map((tab) => {
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                class={`studio-subtab-btn${isActive ? ' active' : ''}`}
                aria-selected={isActive}
                data-subtab={tab.id}
                onClick={() => setActiveSubTab(tab.id)}
              >
                <span>{tab.label}</span>
                <span class="studio-subtab-badge">{tab.badge}</span>
              </button>
            );
          })}
        </div>

        {/* ================================================================ */}
        {/* SUBTAB 1: EXCEL & POWER BI + ETL LINEAGE + OPENNESS/ROYALTIES    */}
        {/* ================================================================ */}
        {activeSubTab === 'excel_bi' && (
          <div class="view-container" data-ecbyts-section="excel-powerbi-etl">
            <div class="kpi-grid">
              <article class="kpi-card" data-tone="compliant">
                <span class="kpi-label">Planilha FAST Single-Tab</span>
                <strong class="kpi-value">{excelAndPowerBiResult.formulaCellCount} fórmulas</strong>
                <span class="kpi-meta">Zero macros · {excelAndPowerBiResult.rowCount} linhas</span>
              </article>
              <article
                class="kpi-card"
                data-tone={excelAndPowerBiResult.neutralizedFormulaCellCount > 0 ? 'alert_vp' : 'compliant'}
              >
                <span class="kpi-label">Injeções Neutralizadas</span>
                <strong class="kpi-value">{excelAndPowerBiResult.neutralizedFormulaCellCount}</strong>
                <span class="kpi-meta">Células iniciando com = + - @ blindadas</span>
              </article>
              <article class="kpi-card" data-tone="compliant">
                <span class="kpi-label">Censuradas &lt;LQ no Power BI</span>
                <strong class="kpi-value">{excelAndPowerBiResult.censoredRowsPreservedAsNull}</strong>
                <span class="kpi-meta">value = null (nunca 0 em médias DAX)</span>
              </article>
              <article
                class="kpi-card"
                data-tone={
                  etlLineageResult.verdict === 'exceeded'
                    ? 'exceeded_vi'
                    : etlLineageResult.uncertaintyCrossesLimit
                      ? 'alert_vp'
                      : 'compliant'
                }
              >
                <span class="kpi-label">Criticality Ratio (EPA)</span>
                <strong class="kpi-value">{etlLineageResult.criticalityRatio.toFixed(2)}×</strong>
                <span class="kpi-meta">
                  {etlLineageResult.uncertaintyCrossesLimit
                    ? 'Banda de incerteza cruza limite!'
                    : etlLineageResult.uncertaintySourceLabelPtBr}
                </span>
              </article>
              <article class="kpi-card" data-tone={opennessRoyaltiesResult.openness.isFullyOpen ? 'compliant' : 'alert_vp'}>
                <span class="kpi-label">Abertura Invertida</span>
                <strong class="kpi-value">{opennessRoyaltiesResult.openness.formattedFee}</strong>
                <span class="kpi-meta">
                  Bônus EIS: +{opennessRoyaltiesResult.openness.eisTransparencyBoost.toFixed(2)}
                </span>
              </article>
            </div>

            <div class="panel-card">
              <div class="panel-header">
                <div>
                  <h3 class="panel-title">Exportador Auditável Excel XML (.xml) &amp; Power Query M (Star Schema)</h3>
                  <p class="panel-subtitle">
                    Cabeçalhos Azul Ecbyts (#2E6FB7), entradas em azul, fórmulas vivas (=SUM, =IF) em preto e saídas em verde.
                  </p>
                </div>
                <div class="studio-submodule-links">
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: 'var(--text-xs)' }}>
                    <input
                      type="checkbox"
                      checked={includeInjectionProbe}
                      onChange={(e) => setIncludeInjectionProbe(e.currentTarget.checked)}
                    />
                    Testar injeção (=CMD / +SUM)
                  </label>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    onClick={() => {
                      triggerClientTextExport(
                        excelAndPowerBiResult.suggestedFilename,
                        excelAndPowerBiResult.excelXml,
                        'application/xml;charset=utf-8',
                      );
                      setFeedbackMsg(`Planilha ${excelAndPowerBiResult.suggestedFilename} baixada.`);
                    }}
                  >
                    Baixar Excel Auditável (.xml)
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={() => void handleCopyText(excelAndPowerBiResult.powerBiMCode, 'Script Power Query M')}
                  >
                    Copiar Power Query M
                  </button>
                </div>
              </div>
              <pre
                style={{
                  margin: 0,
                  padding: 'var(--space-3)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-surface-muted)',
                  border: '1px solid var(--border-subtle)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'var(--text-xs)',
                  maxHeight: '180px',
                  overflow: 'auto',
                }}
              >
                {excelAndPowerBiResult.powerBiMCode}
              </pre>
            </div>

            <CollapsibleSection
              sectionId="pro-acc-lineage"
              titlePtBr="Linhagem W3C PROV-O (5 Etapas) + Assistente Q2Q Leigo"
              summaryPtBr={`Incerteza ${q2qMode} · Intervalo [${etlLineageResult.lowerBoundValue}, ${etlLineageResult.upperBoundValue}] ${etlLineageResult.unit}`}
              expanded={proSecondaryOpen === 'lineage'}
              onToggle={() =>
                setProSecondaryOpen((prev) => (prev === 'lineage' ? null : 'lineage'))
              }
            >
            <div class="panel-card">
              <div class="panel-header">
                <h3 class="panel-title">Linhagem W3C PROV-O (5 Etapas) + Assistente Q2Q Leigo</h3>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-ecbyts-action="download-w3c-provo-jsonld"
                  onClick={handleDownloadW3cProvOJsonLd}
                >
                  Baixar W3C PROV-O (.jsonld)
                </button>
              </div>
              <div class="form-grid" style={{ marginTop: 'var(--space-3)' }}>
                <label class="control-field">
                  <span class="control-label">Origem da Incerteza (U)</span>
                  <select
                    class="select-input"
                    value={q2qMode}
                    onChange={(e) => setQ2qMode(e.currentTarget.value as 'lab' | 'wizard' | 'legacy')}
                  >
                    <option value="lab">Declarada pelo Lab (±8%)</option>
                    <option value="wizard">Assistente Q2Q Leigo (5 níveis)</option>
                    <option value="legacy">Dado Legado sem U (U herdada ±25%)</option>
                  </select>
                </label>
                {q2qMode === 'wizard' && (
                  <label class="control-field">
                    <span class="control-label">Confiança Q2Q</span>
                    <select
                      class="select-input"
                      value={q2qLevel}
                      onChange={(e) => setQ2qLevel(e.currentTarget.value as Q2qConfidenceLevel)}
                    >
                      <option value="very_high">Muito Alta (±5%)</option>
                      <option value="high">Alta (±10%)</option>
                      <option value="medium">Média (±20%)</option>
                      <option value="low">Baixa (±35%)</option>
                      <option value="very_low">Muito Baixa (±50%)</option>
                    </select>
                  </label>
                )}
                <label class="control-field">
                  <span class="control-label">Valor Medido (ug/L)</span>
                  <input
                    class="text-input"
                    type="number"
                    step="0.1"
                    value={etlMeasuredValue}
                    onInput={(e) => setEtlMeasuredValue(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Limite Normativo (ug/L)</span>
                  <input
                    class="text-input"
                    type="number"
                    step="0.1"
                    value={etlLimitValue}
                    onInput={(e) => setEtlLimitValue(e.currentTarget.value)}
                  />
                </label>
              </div>
              <p class="panel-subtitle" style={{ marginTop: 'var(--space-2)' }}>
                Cadeia imutável: {etlLineageResult.hops.map((h) => h.stage).join(' → ')} · Digest:{' '}
                <code>{etlLineageResult.lineageHeadSha256.slice(0, 16)}…</code> · Intervalo: [
                {etlLineageResult.lowerBoundValue}, {etlLineageResult.upperBoundValue}] {etlLineageResult.unit}.
              </p>
            </div>
            </CollapsibleSection>

            <CollapsibleSection
              sectionId="pro-acc-royalties"
              titlePtBr="Abertura Invertida e Cascata de Royalties (forkedFrom · BigInt)"
              summaryPtBr={opennessRoyaltiesResult.openness.isFullyOpen ? 'Aberto gratuito ($0)' : `${restrictedSlices} camada(s) restrita(s)`}
              expanded={proSecondaryOpen === 'royalties'}
              onToggle={() =>
                setProSecondaryOpen((prev) => (prev === 'royalties' ? null : 'royalties'))
              }
            >
            <div class="panel-card">
              <h3 class="panel-title">Abertura Invertida &amp; Cascata de Royalties (forkedFrom · BigInt)</h3>
              <div class="form-grid" style={{ marginTop: 'var(--space-3)' }}>
                <label class="control-field">
                  <span class="control-label">Camadas / Seções Restritas (0 = $0 grátis)</span>
                  <input
                    class="text-input"
                    type="number"
                    min="0"
                    value={restrictedSlices}
                    onInput={(e) => setRestrictedSlices(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Teste Anti-Ciclo Fail-Closed</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', paddingTop: '0.4rem' }}>
                    <input
                      type="checkbox"
                      checked={simulateRoyaltyCycle}
                      onChange={(e) => setSimulateRoyaltyCycle(e.currentTarget.checked)}
                    />
                    Simular ciclo em forkedFrom
                  </span>
                </label>
              </div>
              {!opennessRoyaltiesResult.royalties.ok ? (
                <div class="alert-banner alert-banner-danger" style={{ marginTop: 'var(--space-3)' }}>
                  <span>
                    <strong>Bloqueio Fail-Closed ({opennessRoyaltiesResult.royalties.errorCode}):</strong>{' '}
                    {opennessRoyaltiesResult.royalties.message}
                  </span>
                </div>
              ) : (
                <p class="panel-subtitle" style={{ marginTop: 'var(--space-2)' }}>
                  {opennessRoyaltiesResult.openness.rationalePtBr} Distribuição exata de USD 1,000.00:{' '}
                  {opennessRoyaltiesResult.royalties.payouts
                    .map((p) => `${p.recipientId} (${p.formattedAmount})`)
                    .join(' · ')}
                </p>
              )}
            </div>
            </CollapsibleSection>
          </div>
        )}

        {/* ================================================================ */}
        {/* SUBTAB 2: CONTÁBIL IAS 37 / CPC 25 & IAS 16 / IFRIC 1 ARO        */}
        {/* ================================================================ */}
        {activeSubTab === 'accounting' && (
          <div class="view-container" data-ecbyts-section="accounting-ias37-aro">
            <div class="form-grid">
              <label class="control-field">
                <span class="control-label">Moeda (ISO 4217)</span>
                <select
                  class="select-input"
                  value={accCurrency}
                  onChange={(e) => setAccCurrency(e.currentTarget.value as 'BRL' | 'USD' | 'EUR' | 'GBP')}
                >
                  <option value="BRL">BRL - Real Brasileiro</option>
                  <option value="USD">USD - US Dollar</option>
                  <option value="EUR">EUR - Euro</option>
                  <option value="GBP">GBP - British Pound</option>
                </select>
              </label>

              <label class="control-field">
                <span class="control-label">Classificação Normativa</span>
                <select
                  class="select-input"
                  value={accClass}
                  onChange={(e) => setAccClass(e.currentTarget.value as AccountingProvisionClassification)}
                >
                  <option value="ias37_provision">Provisão IAS 37 / CPC 25 (Despesa DRE)</option>
                  <option value="ias16_ifric1_aro">ARO - IAS 16 / IFRIC 1 (Capitalizada no Ativo)</option>
                </select>
              </label>

              <label class="control-field">
                <span class="control-label">Saldo Inicial ({accCurrency})</span>
                <input class="text-input" type="number" value={accOpening} onInput={(e) => setAccOpening(e.currentTarget.value)} />
              </label>
              <label class="control-field">
                <span class="control-label">Adições ({accCurrency})</span>
                <input class="text-input" type="number" value={accAdditions} onInput={(e) => setAccAdditions(e.currentTarget.value)} />
              </label>
              <label class="control-field">
                <span class="control-label">Utilizações ({accCurrency})</span>
                <input class="text-input" type="number" value={accUtilized} onInput={(e) => setAccUtilized(e.currentTarget.value)} />
              </label>
              <label class="control-field">
                <span class="control-label">Reversões ({accCurrency})</span>
                <input class="text-input" type="number" value={accReversed} onInput={(e) => setAccReversed(e.currentTarget.value)} />
              </label>
              <label class="control-field">
                <span class="control-label">Taxa de Desconto (bps · ex. 950 = 9,5%)</span>
                <input class="text-input" type="number" value={accDiscountBps} onInput={(e) => setAccDiscountBps(e.currentTarget.value)} />
              </label>
            </div>

            {!accountingResult.ok ? (
              <div class="alert-banner alert-banner-danger">
                <span>
                  <strong>Bloqueio Contábil ({accountingResult.errorCode}):</strong> {accountingResult.message}
                </span>
              </div>
            ) : (
              <>
                <div class="kpi-grid">
                  <article class="kpi-card" data-tone="compliant">
                    <span class="kpi-label">Saldo Final (Rollforward)</span>
                    <strong class="kpi-value">{accountingResult.formattedClosing}</strong>
                    <span class="kpi-meta">Aritmética exata em BigInt centavos</span>
                  </article>
                  <article class="kpi-card" data-tone="alert_vp">
                    <span class="kpi-label">Desdobramento Financeiro (AVP)</span>
                    <strong class="kpi-value">
                      {formatBigIntCents(accountingResult.discountUnwindingCents, accountingResult.currencyCode)}
                    </strong>
                    <span class="kpi-meta">Despesa financeira na DRE</span>
                  </article>
                  <article class="kpi-card" data-tone="compliant">
                    <span class="kpi-label">Impacto Operacional DRE</span>
                    <strong class="kpi-value">
                      {formatBigIntCents(accountingResult.pnlOperatingExpenseCents, accountingResult.currencyCode)}
                    </strong>
                    <span class="kpi-meta">{accClass === 'ias37_provision' ? 'Provisão IAS 37' : 'Zero (ARO ativo)'}</span>
                  </article>
                  <article class="kpi-card" data-tone="compliant">
                    <span class="kpi-label">Capitalizado no Ativo (ARO)</span>
                    <strong class="kpi-value">
                      {formatBigIntCents(accountingResult.capitalizedAssetDeltaCents, accountingResult.currencyCode)}
                    </strong>
                    <span class="kpi-meta">IAS 16 / IFRIC 1</span>
                  </article>
                  <article class="kpi-card" data-tone="compliant">
                    <span class="kpi-label">VP Desembolsos Futuros</span>
                    <strong class="kpi-value">
                      {formatBigIntCents(accountingResult.totalScheduledPvCents, accountingResult.currencyCode)}
                    </strong>
                    <span class="kpi-meta">Descontado a {accountingResult.disclosureFooter.discountRateBps} bps</span>
                  </article>
                </div>

                <div class="table-scroll">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Ano</th>
                        <th>Etapa de Desembolso</th>
                        <th>Valor Nominal</th>
                        <th>Valor Presente (VP)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accountingResult.disbursementSchedule.map((row) => (
                        <tr key={row.year}>
                          <td>{row.year}</td>
                          <td>{row.description}</td>
                          <td>{row.formattedNominal}</td>
                          <td>{row.formattedPresentValue}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div class="alert-banner alert-banner-warn">
                  <span>
                    <strong>Nota Explicativa ({accountingResult.disclosureFooter.accountingStandard}):</strong>{' '}
                    Data-base {accountingResult.disclosureFooter.baseDateIso} · Taxa{' '}
                    {accountingResult.disclosureFooter.discountRateBps} bps · SHA-256 Premissas:{' '}
                    <code>{accountingResult.disclosureFooter.assumptionsSha256.slice(0, 16)}…</code> -{' '}
                    {accountingResult.disclosureFooter.mandatoryNotice}
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* SUBTAB 3: VOXELS, AIR-BLOCK CLIPPING, POÇOS D-010 & CLIPBOARD    */}
        {/* ================================================================ */}
        {activeSubTab === 'voxels_assets' && (
          <div class="view-container" data-ecbyts-section="voxels-assets">
            <div class="panel-card">
              <h3 class="panel-title">Proveniência de Voxels, Recorte de Air-Blocks &amp; Validação LOO-CV</h3>
              <div class="form-grid" style={{ marginTop: 'var(--space-3)' }}>
                <label class="control-field">
                  <span class="control-label">Cota de Superfície Z (m)</span>
                  <input class="text-input" type="number" step="1" value={surfaceZ} onInput={(e) => setSurfaceZ(e.currentTarget.value)} />
                </label>
                <label class="control-field">
                  <span class="control-label">Cota de Base Z (m)</span>
                  <input class="text-input" type="number" step="1" value={baseZ} onInput={(e) => setBaseZ(e.currentTarget.value)} />
                </label>
                <label class="control-field">
                  <span class="control-label">Corte de Pluma (Threshold)</span>
                  <input class="text-input" type="number" step="0.5" value={plumeCutoff} onInput={(e) => setPlumeCutoff(e.currentTarget.value)} />
                </label>
              </div>
              <div class="kpi-grid" style={{ marginTop: 'var(--space-3)' }}>
                <article class="kpi-card" data-tone="compliant">
                  <span class="kpi-label">Volume Líquido Subsolo</span>
                  <strong class="kpi-value">{voxelResult.netValidVolumeM3.toLocaleString('pt-BR')} m³</strong>
                  <span class="kpi-meta">Bruto: {voxelResult.grossGridVolumeM3.toLocaleString('pt-BR')} m³</span>
                </article>
                <article class="kpi-card" data-tone="alert_vp">
                  <span class="kpi-label">Air-Blocks Recortados</span>
                  <strong class="kpi-value">{voxelResult.airBlocksClippedCount}</strong>
                  <span class="kpi-meta">Abaixo da base: {voxelResult.belowBaseClippedCount}</span>
                </article>
                <article class="kpi-card" data-tone="compliant">
                  <span class="kpi-label">Volume Pluma (&gt;= corte)</span>
                  <strong class="kpi-value">{voxelResult.exceedancePlumeVolumeM3.toLocaleString('pt-BR')} m³</strong>
                  <span class="kpi-meta">
                    Medidos: {voxelResult.countsByCode[VOXEL_PROVENANCE_CODE.MEASURED]} · Extrapolados:{' '}
                    {voxelResult.countsByCode[VOXEL_PROVENANCE_CODE.EXTRAPOLATED]}
                  </span>
                </article>
                <article class="kpi-card" data-tone="compliant">
                  <span class="kpi-label">LOO-CV RMSE / MAE</span>
                  <strong class="kpi-value">
                    {voxelResult.looCv.rmse.toFixed(2)} / {voxelResult.looCv.mae.toFixed(2)}
                  </strong>
                  <span class="kpi-meta">R² = {voxelResult.looCv.r2.toFixed(3)} ({voxelResult.looCv.sampleCount} amostras)</span>
                </article>
              </div>
            </div>

            <div class="panel-card">
              <h3 class="panel-title">Integridade de Barreiras Físicas de Poços/Ativos (ISO 16530-1 / NORSOK D-010)</h3>
              <div class="form-grid" style={{ marginTop: 'var(--space-3)' }}>
                <label class="control-field">
                  <span class="control-label">Estágio de Ciclo de Vida</span>
                  <select class="select-input" value={assetStage} onChange={(e) => setAssetStage(e.currentTarget.value as AssetLifecycleStage)}>
                    <option value="design">Projeto (design)</option>
                    <option value="construction">Construção</option>
                    <option value="operation">Operação</option>
                    <option value="maintenance">Manutenção</option>
                    <option value="decommissioned">Descomissionado</option>
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">Selo de Cimento</span>
                  <select class="select-input" value={cementStatus} onChange={(e) => setCementStatus(e.currentTarget.value as BarrierConditionStatus)}>
                    <option value="intact">Íntegro</option>
                    <option value="degraded">Degradado</option>
                    <option value="breached">Rompido</option>
                    <option value="not_verified">Não Verificado</option>
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">Selo Bentonítico</span>
                  <select class="select-input" value={bentoniteStatus} onChange={(e) => setBentoniteStatus(e.currentTarget.value as BarrierConditionStatus)}>
                    <option value="intact">Íntegro</option>
                    <option value="degraded">Degradado</option>
                    <option value="breached">Rompido</option>
                    <option value="not_verified">Não Verificado</option>
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">Revestimento (Casing)</span>
                  <select class="select-input" value={casingStatus} onChange={(e) => setCasingStatus(e.currentTarget.value as BarrierConditionStatus)}>
                    <option value="intact">Íntegro</option>
                    <option value="degraded">Degradado</option>
                    <option value="breached">Rompido</option>
                    <option value="not_verified">Não Verificado</option>
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">Filtro / Válvula</span>
                  <select class="select-input" value={screenStatus} onChange={(e) => setScreenStatus(e.currentTarget.value as BarrierConditionStatus)}>
                    <option value="intact">Íntegro</option>
                    <option value="degraded">Degradado</option>
                    <option value="breached">Rompido</option>
                    <option value="not_verified">Não Verificado</option>
                  </select>
                </label>
              </div>
              <div
                class={`alert-banner ${
                  assetIntegrityResult.overallSemaphore === 'red'
                    ? 'alert-banner-danger'
                    : assetIntegrityResult.overallSemaphore === 'amber'
                      ? 'alert-banner-warn'
                      : 'alert-banner-ok'
                }`}
                style={{ marginTop: 'var(--space-3)' }}
              >
                <span>
                  <strong>Semáforo Não-Compensatório: {assetIntegrityResult.sampleQualityFlag}</strong> ·
                  Risco Interaquífero CSM: {assetIntegrityResult.crossAquiferPathwayRisk ? 'SIM' : 'NÃO'} -{' '}
                  {assetIntegrityResult.csmPathwayNotice}
                </span>
              </div>
            </div>

            <div class="panel-card">
              <div class="panel-header">
                <div>
                  <h3 class="panel-title">Transferência Portátil de Elemento 3D (ECBT-ELEMENT//v1//)</h3>
                  <p class="panel-subtitle">Copie/cole qualquer ativo entre projetos com integridade SHA-256 fail-closed.</p>
                </div>
                <button
                  type="button"
                  class="btn btn-sm"
                  onClick={() => void handleCopyText(encodedFirstElement, 'Código ECBT-ELEMENT//v1')}
                >
                  Copiar Elemento Atual
                </button>
              </div>
              <textarea
                class="textarea-input"
                value={portableInput || encodedFirstElement}
                onInput={(e) => setPortableInput(e.currentTarget.value)}
                aria-label="Código portátil ECBT-ELEMENT//v1"
              />
              {decodedPortableResult && (
                <p class="panel-subtitle" style={{ marginTop: 'var(--space-2)' }}>
                  {decodedPortableResult.ok
                    ? `Decodificado com integridade SHA-256 verificada: ${decodedPortableResult.element.label} (${decodedPortableResult.element.family}).`
                    : `Bloqueio Fail-Closed (${decodedPortableResult.errorCode}): ${decodedPortableResult.message}`}
                </p>
              )}
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* SUBTAB 4: GEOTIFF / WORLD FILE & PROCESS RECIPE -> 1-CLICK 3D    */}
        {/* ================================================================ */}
        {activeSubTab === 'geotiff_recipes' && (
          <div class="view-container" data-ecbyts-section="geotiff-recipes">
            <div class="panel-card">
              <div class="panel-header">
                <div>
                  <h3 class="panel-title">Leitor Zero-Clique de World File (.tfw/.jgw) &amp; Cabeçalho Binário GeoTIFF</h3>
                  <p class="panel-subtitle">
                    Interpreta endianness (II/MM), Classic TIFF (42) vs BigTIFF (43) e tags GeoTIFF sem bibliotecas externas.
                  </p>
                </div>
                <div class="studio-submodule-links">
                  <label class="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
                    <span>Carregar GeoTIFF real (.tif/.tiff)</span>
                    <input
                      type="file"
                      accept=".tif,.tiff"
                      class="sr-file-input"
                      data-ecbyts-file-input="real-geotiff"
                      onChange={(e) => void handleRealGeotiffFileUpload(e)}
                    />
                  </label>
                  <button
                    type="button"
                    class={`btn btn-sm${realGeotiffUpload === null && tiffDemoMode === 'classic_geotiff' ? ' btn-primary' : ''}`}
                    onClick={() => {
                      setRealGeotiffUpload(null);
                      setWorldFileEditedForUpload(false);
                      setTiffDemoMode('classic_geotiff');
                    }}
                  >
                    Exemplo GeoTIFF Classic (42)
                  </button>
                  <button
                    type="button"
                    class={`btn btn-sm${realGeotiffUpload === null && tiffDemoMode === 'bigtiff' ? ' btn-primary' : ''}`}
                    onClick={() => {
                      setRealGeotiffUpload(null);
                      setWorldFileEditedForUpload(false);
                      setTiffDemoMode('bigtiff');
                    }}
                  >
                    Exemplo BigTIFF (43)
                  </button>
                </div>
              </div>

              <div class="form-grid">
                <label class="control-field">
                  <span class="control-label">World File (6 linhas: A, D, B, E, C, F)</span>
                  <textarea
                    class="textarea-input"
                    value={worldFileText}
                    onInput={(e) => {
                      setWorldFileText(e.currentTarget.value);
                      if (realGeotiffUpload !== null) {
                        setWorldFileEditedForUpload(true);
                      }
                    }}
                  />
                </label>
                <div class="control-field" data-ecbyts-geotiff-summary>
                  <span class="control-label">
                    {realGeotiffUpload !== null
                      ? `Arquivo real: ${realGeotiffUpload.filename} (${realGeotiffUpload.byteLength.toLocaleString('pt-BR')} B)`
                      : 'Diagnóstico Binário (Exemplo sintético) + Bounding Box'}
                  </span>
                  {realGeotiffUpload !== null && !realGeotiffUpload.summary.ok && (
                    <div class="alert-banner alert-banner-danger" style={{ marginTop: 'var(--space-2)' }}>
                      <span>
                        <strong>Erro TIFF/GeoTIFF ({realGeotiffUpload.summary.errorCode}):</strong>{' '}
                        {realGeotiffUpload.summary.errorMessage}
                      </span>
                    </div>
                  )}
                  {geoDisplay.headerInfo && (
                    <p class="panel-subtitle">
                      Formato: <strong>{geoDisplay.headerInfo.format}</strong> ({geoDisplay.headerInfo.byteOrder} · magic{' '}
                      {geoDisplay.headerInfo.magic}) · Dimensão: {geoDisplay.headerInfo.imageWidth ?? '--'} ×{' '}
                      {geoDisplay.headerInfo.imageLength ?? '--'} px · IFD: {geoDisplay.headerInfo.ifdEntryCount} tags · EPSG detectado:{' '}
                      <strong>{geoDisplay.resolvedEpsgCode ?? 'não embutido'}</strong>
                    </p>
                  )}
                  {realGeotiffUpload !== null &&
                    realGeotiffUpload.summary.ok &&
                    realGeotiffUpload.summary.warnings.length > 0 && (
                      <div class="alert-banner alert-banner-warn" style={{ marginTop: 'var(--space-2)' }}>
                        <span>{realGeotiffUpload.summary.warnings.join(' | ')}</span>
                      </div>
                    )}
                  {geoDisplay.resolvedBoundingBox ? (
                    <p class="panel-subtitle" data-ecbyts-geotiff-bbox-source={geoDisplay.bboxSourceLabel ?? undefined}>
                      BBox: X [{geoDisplay.resolvedBoundingBox.minX}, {geoDisplay.resolvedBoundingBox.maxX}] · Y [
                      {geoDisplay.resolvedBoundingBox.minY}, {geoDisplay.resolvedBoundingBox.maxY}] (
                      {geoDisplay.resolvedBoundingBox.widthUnits} × {geoDisplay.resolvedBoundingBox.heightUnits} m)
                      {geoDisplay.bboxSourceLabel ? ` · Origem: ${geoDisplay.bboxSourceLabel}` : ''}
                    </p>
                  ) : realGeotiffUpload !== null && !realGeotiffUpload.summary.ok ? (
                    <p class="panel-subtitle">Bounding Box nao calculado porque o arquivo TIFF/GeoTIFF enviado foi rejeitado.</p>
                  ) : (
                    <p class="panel-subtitle">World File inválido ou dimensões ausentes - forneça 6 linhas numéricas válidas.</p>
                  )}
                </div>
              </div>
            </div>

            <div class="panel-card">
              <div class="panel-header">
                <div>
                  <h3 class="panel-title">Compilador Declarativo ProcessRecipe → TwinProjectSnapshot 3D</h3>
                  <p class="panel-subtitle">
                    Trava dimensional fail-closed: bloqueia mistura de bases produtivas (ex.: per_t_rom × per_t_product) ou moedas sem câmbio datado.
                  </p>
                </div>
                {recipeResult.ok && (
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    onClick={() => {
                      onApplySnapshot?.(recipeResult.snapshot);
                      setFeedbackMsg(`Receita "${recipeResult.snapshot.title}" aplicada ao gêmeo 3D.`);
                    }}
                  >
                    1-Clique: Aplicar Receita no 3D
                  </button>
                )}
              </div>

              <div class="form-grid">
                <label class="control-field">
                  <span class="control-label">Base Produtiva da Receita</span>
                  <select
                    class="select-input"
                    value={recipeBasis}
                    onChange={(e) => setRecipeBasis(e.currentTarget.value as ProductionBasis)}
                  >
                    <option value="per_t_rom">per_t_rom (por t ROM)</option>
                    <option value="per_t_product">per_t_product (por t produto)</option>
                    <option value="per_mwh">per_mwh (por MWh)</option>
                    <option value="per_unit">per_unit (por unidade)</option>
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">Teste de Trava Dimensional</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', paddingTop: '0.4rem' }}>
                    <input
                      type="checkbox"
                      checked={injectBasisMismatch}
                      onChange={(e) => setInjectBasisMismatch(e.currentTarget.checked)}
                    />
                    Injetar mistura per_t_rom × per_t_product
                  </span>
                </label>
              </div>

              {!recipeResult.ok ? (
                <div class="alert-banner alert-banner-danger" style={{ marginTop: 'var(--space-3)' }}>
                  <span>
                    <strong>Bloqueio Dimensional ({recipeResult.errorCode}):</strong>{' '}
                    {recipeResult.violations.join(' | ')}
                  </span>
                </div>
              ) : (
                <div class="alert-banner alert-banner-ok" style={{ marginTop: 'var(--space-3)' }}>
                  <span>
                    Receita compilada com sucesso: {recipeResult.snapshot.elements.length} operações unitárias ·
                    Custo insumos consolidado: {recipeResult.formattedTotalInputCost} · Digest:{' '}
                    <code>{recipeResult.recipeDigestSha256.slice(0, 16)}…</code>
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* SUBTAB 5: EU AI ACT ART. 50 + DOSSIER + CONFORMAL + CES/ROC + MAC */}
        {/* ================================================================ */}
        {activeSubTab === 'ai_conformal' && (
          <div class="view-container" data-ecbyts-section="ai-conformal-mac">
            <div class="panel-card">
              <div class="panel-header">
                <div>
                  <h3 class="panel-title">Máscara Visual IA × Humano (EU AI Act Art. 50) &amp; Dossiê de Evidências</h3>
                  <p class="panel-subtitle">
                    Prompts brutos são removidos antes da exportação ({provenanceAndDossier.promptsStrippedCount}{' '}
                    prompt(s) expurgado(s)). Lacunas no dossiê nunca são ocultadas.
                  </p>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: 'var(--text-sm)' }}>
                  <input
                    type="checkbox"
                    checked={showAiHumanMask}
                    onChange={(e) => setShowAiHumanMask(e.currentTarget.checked)}
                  />
                  Exibir máscara visual IA × Humano
                </label>
              </div>

              <div class="kpi-grid">
                <article class="kpi-card" data-tone="compliant">
                  <span class="kpi-label">Autoria Humana</span>
                  <strong class="kpi-value">{provenanceAndDossier.humanPct.toFixed(1)}%</strong>
                  <span class="kpi-meta">Redação integral por RT humano</span>
                </article>
                <article class="kpi-card" data-tone="alert_vp">
                  <span class="kpi-label">Mista (IA Revisada)</span>
                  <strong class="kpi-value">{provenanceAndDossier.reviewedPct.toFixed(1)}%</strong>
                  <span class="kpi-meta">Auditada por profissional</span>
                </article>
                <article class="kpi-card" data-tone="exceeded_vi">
                  <span class="kpi-label">Apenas IA</span>
                  <strong class="kpi-value">{provenanceAndDossier.aiOnlyPct.toFixed(1)}%</strong>
                  <span class="kpi-meta">Requer revisão humana</span>
                </article>
                <article
                  class="kpi-card"
                  data-tone={provenanceAndDossier.evidenceDossier.gapClaims > 0 ? 'alert_vp' : 'compliant'}
                >
                  <span class="kpi-label">Lacunas (Gaps) no Dossiê</span>
                  <strong class="kpi-value">
                    {provenanceAndDossier.evidenceDossier.gapClaims} / {provenanceAndDossier.evidenceDossier.totalClaims}
                  </strong>
                  <span class="kpi-meta">Completude: {provenanceAndDossier.evidenceDossier.completenessPct}%</span>
                </article>
              </div>

              {showAiHumanMask && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
                  {provenanceAndDossier.sanitizedLog.map((sec) => {
                    const tone =
                      sec.authorship === 'human'
                        ? 'compliant'
                        : sec.authorship === 'mixed_human_reviewed'
                          ? 'alert_vp'
                          : 'exceeded_vi';
                    return (
                      <div
                        key={sec.entryId}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: 'var(--space-2) var(--space-3)',
                          borderRadius: 'var(--radius-sm)',
                          background: 'var(--bg-surface-elevated)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <span>
                          <strong>{sec.sectionTitle}</strong> ({sec.characterCount} chars)
                        </span>
                        <span class="status-badge" data-status={tone}>
                          {sec.authorship}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div class="table-scroll" style={{ marginTop: 'var(--space-3)' }}>
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Afirmação (Claim)</th>
                      <th>Status</th>
                      <th>Elos Faltantes (Gaps)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {provenanceAndDossier.evidenceDossier.items.map((item) => (
                      <tr key={item.claimId}>
                        <td>
                          <strong>{item.claimId}:</strong> {item.claimStatement}
                        </td>
                        <td>
                          <span
                            class="status-badge"
                            data-status={item.status === 'verified_complete' ? 'compliant' : 'exceeded_vi'}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td>{item.missingLinks.length === 0 ? 'Nenhum (completo)' : item.missingLinks.join(', ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div class="panel-card">
              <h3 class="panel-title">Split Conformal Prediction, Frequência CES/ROC &amp; Curva MAC</h3>
              <div class="form-grid" style={{ marginTop: 'var(--space-3)' }}>
                <label class="control-field">
                  <span class="control-label">Predição Pontual (Conformal)</span>
                  <input class="text-input" type="number" step="0.5" value={conformalPoint} onInput={(e) => setConformalPoint(e.currentTarget.value)} />
                </label>
                <label class="control-field">
                  <span class="control-label">Nível Alpha (1 − α cobertura)</span>
                  <select class="select-input" value={conformalAlpha} onChange={(e) => setConformalAlpha(e.currentTarget.value)}>
                    <option value="0.10">α = 0.10 (90% garantia)</option>
                    <option value="0.20">α = 0.20 (80% garantia)</option>
                  </select>
                </label>
                <label class="control-field">
                  <span class="control-label">CES/ROC Razão C/Limite</span>
                  <input class="text-input" type="number" step="0.05" value={cesRatio} onInput={(e) => setCesRatio(e.currentTarget.value)} />
                </label>
                <label class="control-field">
                  <span class="control-label">Tendência (%/ano)</span>
                  <input class="text-input" type="number" step="0.5" value={cesSlope} onInput={(e) => setCesSlope(e.currentTarget.value)} />
                </label>
                <label class="control-field">
                  <span class="control-label">Campanhas Conformes Consecutivas</span>
                  <input class="text-input" type="number" min="0" value={cesStreak} onInput={(e) => setCesStreak(e.currentTarget.value)} />
                </label>
                <label class="control-field">
                  <span class="control-label">Teto Orçamento MAC (USD)</span>
                  <input class="text-input" type="number" step="1000" value={macBudgetCapUsd} onInput={(e) => setMacBudgetCapUsd(e.currentTarget.value)} />
                </label>
              </div>

              <div class="kpi-grid" style={{ marginTop: 'var(--space-3)' }}>
                {conformalResult.ok && (
                  <article class="kpi-card" data-tone="compliant">
                    <span class="kpi-label">Intervalo Conformal ({Math.round(conformalResult.targetCoverage * 100)}%)</span>
                    <strong class="kpi-value">
                      [{conformalResult.lowerBound.toFixed(2)}, {conformalResult.upperBound.toFixed(2)}]
                    </strong>
                    <span class="kpi-meta">q̂ = ±{conformalResult.qHat.toFixed(2)} (livre de distribuição)</span>
                  </article>
                )}
                <article
                  class="kpi-card"
                  data-tone={
                    cesRocResult.frequency === 'quarterly'
                      ? 'exceeded_vi'
                      : cesRocResult.frequency === 'semiannual'
                        ? 'alert_vp'
                        : 'compliant'
                  }
                >
                  <span class="kpi-label">Frequência CES/ROC</span>
                  <strong class="kpi-value">{cesRocResult.frequency.toUpperCase()}</strong>
                  <span class="kpi-meta">A cada {cesRocResult.intervalMonths} meses</span>
                </article>
                <article class="kpi-card" data-tone="compliant">
                  <span class="kpi-label">Abatimento MAC Total</span>
                  <strong class="kpi-value">{macCurveResult.totalAbatementUnits} {macCurveResult.abatementUnitLabel}</strong>
                  <span class="kpi-meta">
                    Medidas ganha-ganha (custo &lt; 0): {macCurveResult.negativeCostWinWinCount}
                  </span>
                </article>
              </div>

              <div class="table-scroll" style={{ marginTop: 'var(--space-3)' }}>
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Medida de Abatimento (Mais Barata Primeiro)</th>
                      <th>USD / {macCurveResult.abatementUnitLabel}</th>
                      <th>Abatimento Acumulado</th>
                      <th>No Orçamento?</th>
                    </tr>
                  </thead>
                  <tbody>
                    {macCurveResult.curve.map((m) => (
                      <tr key={m.measureId}>
                        <td>{m.rank}</td>
                        <td>{m.name}</td>
                        <td>{m.costPerUnitAbatedMajor.toFixed(2)}</td>
                        <td>{m.cumulativeAbatementEnd}</td>
                        <td>
                          <span class="status-badge" data-status={m.withinBudget ? 'compliant' : 'alert_vp'}>
                            {m.withinBudget ? 'Dentro' : 'Acima teto'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
export default ProEngineeringP0P1Panel;
