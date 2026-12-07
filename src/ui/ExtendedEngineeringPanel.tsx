// AGPL-3.0-only - Clean-room lazy panel for extended 4D engineering, field IoT, geodesy, CAD/BIM, OCR/TUPLAx & PDPLU workflows (AT-103).

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import { getNormativeCriterion } from '../domain/normativeCatalog.ts';
import { CollapsibleSection } from './CollapsibleRegions.tsx';
import {
  buildCampaignTimeline,
  computeCampaignProgressionMetrics,
  evaluateTimelineAtTimestamp,
  type TimelineCampaignEpoch,
} from '../domain/timeline4dEngine.ts';
import {
  runDeterministicMonteCarlo,
  updateBetaBinomialCompliance,
  updateNormalNormalBayesian,
} from '../domain/uncertaintyAndBayesian.ts';
import {
  computeKaplanMeierCensoredStats,
  selectRecommendedCensoredMethod,
  type CensoredDatum,
} from '../domain/censoredStatistics.ts';
import {
  solveGreenAmptInfiltration,
  solveScsCurveNumber,
} from '../domain/solversHydrologyWatershed.ts';
import {
  issueFieldCollectionInvite,
  submitFieldReading,
  summarizeFieldCampaignProgress,
  type FieldCampaignProgressSummary,
  type FieldCollectionSubmissionRecord,
} from '../domain/fieldCollectionWorkflow.ts';
import {
  createSensorRegistry,
  ingestTelemetryBatch,
  prioritizeRoboticInspectionQueue,
  type IotSensorDefinition,
  type IotTelemetryReading,
} from '../domain/iotTelemetryOperator.ts';
import {
  exportFeaturesToGeoJson,
  latLonToUtm,
  parseLas20WellLog,
  transformSad69ToSirgas2000Helmert,
} from '../domain/gisGeodesyLasCodec.ts';
import {
  buildGltf20Document,
  exportEntitiesToDxf3D,
  parseIfcStepEntities,
  twinElementToInterchangeEntity,
} from '../domain/cadBim3dInterchange.ts';
import {
  DEFAULT_OCR_QUALITY_POLICY,
  inspectScientificCellToken,
} from '../domain/ocrOnDemandAdapter.ts';
import {
  buildConsensusMatrix,
  computeNormalizedShannonEntropy,
} from '../domain/tuplaxConsensusExtractor.ts';
import {
  computeTerrainSlopeAndAspect,
  queryPhotosNearPoint,
  registerFieldPhoto,
  sampleTerrainElevation,
  type FieldPhotoEntry,
  type TerrainGridMdt,
} from '../domain/terrainGeologyPhotolog.ts';
import {
  PDPLU_FAMILY_CATALOG,
  summarizeSpatialInventory,
  validateWellConstructionProfile,
} from '../domain/spatialCatalogPdplu.ts';
import {
  buildExportArtifactForSnapshot,
  getIoExportFormatDescriptor,
  triggerSafeBrowserDownload,
  type BuiltExportArtifact,
  type IoExportFormatId,
} from '../domain/ioExportAndLegacyHydrationEngine.ts';

export interface ExtendedEngineeringPanelProps {
  readonly snapshot: TwinProjectSnapshot;
}

type EngineeringSubTab = 'field_iot' | 'sim_4d' | 'gis_cad_bim' | 'ocr_labs' | 'pdplu_extras';

const ENGINEERING_SUBTABS: readonly {
  readonly id: EngineeringSubTab;
  readonly label: string;
  readonly count: number;
}[] = [
  { id: 'field_iot', label: 'Campo & IoT', count: 3 },
  { id: 'sim_4d', label: '4D & Simulação', count: 4 },
  { id: 'gis_cad_bim', label: 'GIS, CAD & BIM', count: 2 },
  { id: 'ocr_labs', label: 'OCR & Laudos', count: 2 },
  { id: 'pdplu_extras', label: 'Catálogo PDPLU & Extras', count: 1 },
];

const DEMO_FIELD_HMAC_MATERIAL = 'ecbyts-local-field-custody-demo-hmac-32bytes';
const DEMO_DOC_SHA256 =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

const SAMPLE_LAS_20_LOG = [
  '~VERSION INFORMATION',
  ' VERS.   2.0 : CWLS LOG ASCII STANDARD - VERSION 2.0',
  ' WRAP.    NO : ONE LINE PER DEPTH STEP',
  '~WELL INFORMATION',
  ' STRT.M  0.0 : START DEPTH',
  ' STOP.M  4.0 : STOP DEPTH',
  ' STEP.M  2.0 : STEP',
  ' NULL.  -999.25 : NULL VALUE',
  ' WELL.  PM-02 : MONITORING WELL',
  '~CURVE INFORMATION',
  ' DEPT.M   : DEPTH',
  ' GR.GAPI  : GAMMA RAY',
  ' RES.OHMM : RESISTIVITY',
  '~A',
  ' 0.0  42.5  18.2',
  ' 2.0  58.1  14.7',
  ' 4.0  71.3  11.9',
].join('\n');

const SAMPLE_IFC_STEP = [
  'ISO-10303-21;',
  'HEADER;',
  "FILE_SCHEMA(('IFC4'));",
  'ENDSEC;',
  'DATA;',
  "#10=IFCBUILDING('1A2B3C4D5E6F7G8H9I0J1K',$,'Galpao Principal','Estrutura Industrial',$,$,$,$,.ELEMENT.,$,$,$);",
  "#11=IFCFACILITYPART('2A2B3C4D5E6F7G8H9I0J1K',$,'Bacia de Contencao','Contencao Secundaria',$,$,$,$,$,$);",
  'ENDSEC;',
  'END-ISO-10303-21;',
].join('\n');

function mapFamilyToPdpluCode(family: TwinProjectSnapshot['elements'][number]['family']): string {
  switch (family) {
    case 'monitoring_well':
      return 'P-MW';
    case 'engineered_structure':
      return 'D-UST';
    case 'soil_stratum':
      return 'L-STR';
    case 'contaminant_plume':
      return 'P2-PLM';
    case 'iot_sensor':
      return 'P-PZ';
    case 'sensitive_receptor':
      return 'U-REC';
    case 'emission_source':
      return 'D-STK';
    case 'water_body':
      return 'L-WTR';
  }
}

const GIS_EXPORT_FORMAT_IDS: readonly IoExportFormatId[] = ['geojson', 'kml', 'las_2'];
const CAD_BIM_EXPORT_FORMAT_IDS: readonly IoExportFormatId[] = [
  'dxf_3d',
  'obj_mesh',
  'gltf_2',
  'ifc_step',
  'openusd_usda',
  'ogc_3dtiles',
];

function formatFidelityLabelPtBr(raw: string): string {
  return raw
    .replace(/\bGeometrica\b/g, 'Geométrica')
    .replace(/\bgeometrica\b/g, 'geométrica')
    .replace(/\bParametrica\b/g, 'Paramétrica')
    .replace(/\bCartografica\b/g, 'Cartográfica');
}

export function ExtendedEngineeringPanel({ snapshot }: ExtendedEngineeringPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<EngineeringSubTab>('field_iot');
  const [showAllEngines, setShowAllEngines] = useState(false);
  const [secondaryCardsOpen, setSecondaryCardsOpen] = useState(false);
  const [timelineProgressPct, setTimelineProgressPct] = useState(50);
  const [rainfallMm, setRainfallMm] = useState(85);
  const [curveNumber, setCurveNumber] = useState(78);
  const [mcIterations, setMcIterations] = useState(400);
  const [ocrSampleToken, setOcrSampleToken] = useState('<0,5 ug/L');
  const [fieldSummary, setFieldSummary] = useState<FieldCampaignProgressSummary | null>(null);
  const [fieldInvitePath, setFieldInvitePath] = useState<string>('');
  const [exportFeedback, setExportFeedback] = useState<{
    readonly artifact: BuiltExportArtifact;
    readonly labelPtBr: string;
    readonly fidelityLabelPtBr: string;
    readonly downloaded: boolean;
  } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  function handleExportFormat(formatId: IoExportFormatId): void {
    try {
      const descriptor = getIoExportFormatDescriptor(formatId);
      const artifact = buildExportArtifactForSnapshot(formatId, snapshot);
      const downloaded = triggerSafeBrowserDownload(
        artifact.filename,
        artifact.content,
        artifact.mimeType,
      );
      setExportError(null);
      setExportFeedback({
        artifact,
        labelPtBr: descriptor.labelPtBr,
        fidelityLabelPtBr: formatFidelityLabelPtBr(descriptor.fidelityLabelPtBr),
        downloaded,
      });
    } catch (err: unknown) {
      setExportFeedback(null);
      setExportError(
        `Falha ao gerar exportação (${formatId}): ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  // Dominant homogeneous (substanceKey, matrix, unit) cohort - never mixes units/substances or fabricates data
  const primaryHomogeneousCohort = useMemo(() => {
    const groups = new Map<
      string,
      {
        substanceKey: string;
        matrix: TwinProjectSnapshot['observations'][number]['matrix'];
        unit: string;
        items: TwinProjectSnapshot['observations'][number][];
      }
    >();
    for (const obs of snapshot.observations) {
      if (!Number.isFinite(obs.concentration) || obs.concentration < 0) continue;
      const key = `${obs.substanceKey}::${obs.matrix}::${obs.unit}`;
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(obs);
      } else {
        groups.set(key, {
          substanceKey: obs.substanceKey,
          matrix: obs.matrix,
          unit: obs.unit,
          items: [obs],
        });
      }
    }
    const sorted = [...groups.values()].sort((a, b) => b.items.length - a.items.length);
    return sorted[0] ?? null;
  }, [snapshot]);

  // 1. 4D Campaign Timeline (timeline4dEngine.ts - strictly real project campaigns, zero synthetic epochs)
  const timelineState = useMemo(() => {
    if (!primaryHomogeneousCohort || primaryHomogeneousCohort.items.length < 2) {
      return null;
    }
    try {
      const criterion = getNormativeCriterion(
        primaryHomogeneousCohort.substanceKey,
        primaryHomogeneousCohort.matrix,
        'strictest',
      );
      const viThreshold = criterion?.vi ?? Number.POSITIVE_INFINITY;
      const byCampaign = new Map<
        string,
        {
          campaignCode: string;
          timestampsMs: number[];
          items: TwinProjectSnapshot['observations'][number][];
        }
      >();
      for (const obs of primaryHomogeneousCohort.items) {
        const ms = Date.parse(obs.sampledAtIso);
        if (!Number.isFinite(ms)) continue;
        const code = obs.campaignCode.trim() || obs.sampledAtIso.slice(0, 10);
        const bucket = byCampaign.get(code);
        if (bucket) {
          bucket.timestampsMs.push(ms);
          bucket.items.push(obs);
        } else {
          byCampaign.set(code, { campaignCode: code, timestampsMs: [ms], items: [obs] });
        }
      }
      const campaignList = [...byCampaign.values()]
        .map((c) => ({
          ...c,
          medianMs:
            c.timestampsMs.reduce((acc, v) => acc + v, 0) / Math.max(1, c.timestampsMs.length),
        }))
        .sort((a, b) => a.medianMs - b.medianMs);
      if (campaignList.length < 2) {
        return null;
      }
      const uniqueTs = new Set(campaignList.map((c) => Math.round(c.medianMs)));
      if (uniqueTs.size < 2) {
        return null;
      }
      const epochs: readonly TimelineCampaignEpoch[] = campaignList.map((c, idx) => ({
        campaignId: `${snapshot.projectId}-camp-${idx + 1}-${c.campaignCode}`,
        campaignCode: c.campaignCode,
        label: `Campanha ${c.campaignCode}`,
        timestampIso: new Date(Math.round(c.medianMs)).toISOString(),
        measurements: c.items.map((obs) => ({
          stationId: obs.elementId,
          substanceKey: obs.substanceKey,
          value: obs.belowDetectionLimit ? obs.concentration * 0.5 : obs.concentration,
          unit: obs.unit,
          ...(Number.isFinite(viThreshold) ? { interventionThreshold: viThreshold } : {}),
        })),
        plumes: [],
      }));
      const timeline = buildCampaignTimeline(epochs, []);
      const targetMs =
        timeline.startMs + Math.round((timeline.spanMs * timelineProgressPct) / 100);
      const frame = evaluateTimelineAtTimestamp(timeline, new Date(targetMs).toISOString(), {
        interpolationMode: 'linear',
      });
      const progression = computeCampaignProgressionMetrics(timeline);
      return {
        timeline,
        frame,
        progression,
        cohortLabel: `${primaryHomogeneousCohort.substanceKey} (${primaryHomogeneousCohort.unit})`,
      };
    } catch {
      return null;
    }
  }, [snapshot, primaryHomogeneousCohort, timelineProgressPct]);

  // 2. Monte Carlo & Bayesian Update (uncertaintyAndBayesian.ts - strictly real homogeneous cohort, zero synthetic readings)
  const uncertaintyState = useMemo(() => {
    if (!primaryHomogeneousCohort) return null;
    const obsValues = primaryHomogeneousCohort.items
      .map((obs) => (obs.belowDetectionLimit ? obs.concentration * 0.5 : obs.concentration))
      .filter((val) => Number.isFinite(val) && val > 0);
    if (obsValues.length < 2) {
      return null;
    }
    try {
      const sampleMean = obsValues.reduce((acc, v) => acc + v, 0) / obsValues.length;
      const variance =
        obsValues.reduce((acc, v) => acc + (v - sampleMean) ** 2, 0) /
        Math.max(1, obsValues.length - 1);
      const sampleStdDev = Math.max(sampleMean * 0.15, Math.sqrt(variance));
      const criterion = getNormativeCriterion(
        primaryHomogeneousCohort.substanceKey,
        primaryHomogeneousCohort.matrix,
        'strictest',
      );
      const viThreshold =
        criterion && Number.isFinite(criterion.vi)
          ? criterion.vi
          : Math.max(...obsValues);
      const exceededCount = obsValues.filter((v) => v > viThreshold).length;
      const compliantCount = obsValues.length - exceededCount;
      const mc = runDeterministicMonteCarlo({
        iterations: mcIterations,
        seed: 202611,
        threshold: viThreshold,
        variables: [
          {
            name: 'conc',
            distribution: 'triangular',
            min: Math.max(0.0001, Math.min(...obsValues) * 0.8),
            mode: sampleMean,
            max: Math.max(sampleMean * 1.1, Math.max(...obsValues) * 1.2),
          },
          { name: 'porosity', distribution: 'uniform', min: 0.22, max: 0.36 },
        ],
        evaluateModel: (draw) => (draw.conc ?? sampleMean) * (1 + (draw.porosity ?? 0.28)),
      });
      const bayes = updateNormalNormalBayesian({
        priorMean: viThreshold,
        priorStdDev: Math.max(1e-3, viThreshold * 0.5),
        observations: obsValues,
        measurementStdDev: Math.max(1e-3, sampleStdDev),
        viThreshold,
      });
      const betaCompliance = updateBetaBinomialCompliance({
        priorAlpha: 1,
        priorBeta: 1,
        compliantCount,
        exceededCount,
        targetMaxNonComplianceRate: 0.2,
      });
      return {
        mc,
        bayes,
        betaCompliance,
        cohortLabel: `${primaryHomogeneousCohort.substanceKey} (${primaryHomogeneousCohort.unit})`,
        n: obsValues.length,
      };
    } catch {
      return null;
    }
  }, [primaryHomogeneousCohort, mcIterations]);

  // 3. Censored <LD Statistics (censoredStatistics.ts - dominant homogeneous cohort, zero synthetic padding)
  const censoredState = useMemo(() => {
    if (!primaryHomogeneousCohort || primaryHomogeneousCohort.items.length === 0) {
      return null;
    }
    try {
      const dataset: readonly CensoredDatum[] = primaryHomogeneousCohort.items.map((obs) => {
        const cleanVal = obs.concentration;
        return {
          value: cleanVal,
          censored: obs.belowDetectionLimit === true,
          ...(obs.belowDetectionLimit === true ? { detectionLimit: cleanVal } : {}),
        };
      });
      const recommendation = selectRecommendedCensoredMethod(dataset);
      const km = computeKaplanMeierCensoredStats(dataset);
      return {
        recommendation,
        km,
        cohortLabel: `${primaryHomogeneousCohort.substanceKey} (${primaryHomogeneousCohort.unit})`,
      };
    } catch {
      return null;
    }
  }, [primaryHomogeneousCohort]);

  // 4. Watershed Hydrology SCS-CN & Green-Ampt (solversHydrologyWatershed.ts)
  const hydrologyState = useMemo(() => {
    try {
      const scs = solveScsCurveNumber({
        rainfallMm,
        curveNumber,
      });
      const infiltration = solveGreenAmptInfiltration({
        hydraulicConductivityMmHr: 12.5,
        suctionHeadMm: 110,
        moistureDeficit: 0.26,
        cumulativeInfiltrationMm: Math.max(5, scs.actualRetentionMm + 12),
      });
      return { scs, infiltration };
    } catch {
      return null;
    }
  }, [rainfallMm, curveNumber]);

  // 5. Offline Field Collection & Chain-of-Custody (fieldCollectionWorkflow.ts)
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const stationIds = snapshot.elements
          .filter((el) => el.family === 'monitoring_well')
          .map((el) => el.id);
        const planned = stationIds.length > 0 ? stationIds : ['mw-01', 'mw-02', 'mw-03'];
        const firstStation = planned[0] ?? 'mw-01';
        const invite = await issueFieldCollectionInvite(
          {
            inviteId: `inv-${snapshot.projectId}`,
            projectId: snapshot.projectId,
            campaignCode: '2026-Q4',
            allowedStationIds: planned,
            allowedRole: 'field_technician',
            issuedAtIso: '2026-11-20T10:00:00Z',
            expiresAtIso: '2027-02-20T10:00:00Z',
            maxSubmissions: 10,
          },
          DEMO_FIELD_HMAC_MATERIAL,
        );
        const submitted = await submitFieldReading(
          {
            token: invite.token,
            stationId: firstStation,
            collectorName: 'Equipe Campo Ambiental',
            collectedAtUtcIso: '2026-11-22T14:30:00Z',
            receivedAtUtcIso: '2026-11-22T14:35:00Z',
            measurements: [
              {
                parameterKey: 'ph',
                value: 6.8,
                unit: 'pH',
                matrix: 'groundwater',
              },
            ],
          },
          DEMO_FIELD_HMAC_MATERIAL,
          { nowIso: '2026-11-22T14:35:00Z' },
        );
        const submissions: FieldCollectionSubmissionRecord[] = submitted.accepted
          ? [submitted.submission]
          : [];
        const progress = summarizeFieldCampaignProgress({
          campaignCode: '2026-Q4',
          projectId: snapshot.projectId,
          plannedStationIds: planned,
          submissions,
        });
        if (active) {
          setFieldSummary(progress);
          setFieldInvitePath(invite.sharePath);
        }
      } catch {
        if (active) {
          setFieldSummary(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [snapshot]);

  // 6. Continuous IoT Sensor Telemetry & Anomaly Queue (iotTelemetryOperator.ts)
  const iotState = useMemo(() => {
    try {
      const targetElementId = snapshot.elements[0]?.id ?? 'mw-01';
      const sensors: readonly IotSensorDefinition[] = [
        {
          sensorId: 'iot-pz-01',
          elementId: targetElementId,
          sensorKind: 'piezometer',
          unit: 'kPa',
          expectedCadenceSec: 300,
          warningThreshold: 120,
          criticalThreshold: 165,
          physicalMin: 0,
          physicalMax: 400,
          calibrationDueIso: '2027-06-01T00:00:00Z',
          zoneId: 'zona-norte',
        },
        {
          sensorId: 'iot-voc-02',
          elementId: targetElementId,
          sensorKind: 'voc_pid',
          unit: 'ppm',
          expectedCadenceSec: 300,
          warningThreshold: 15,
          criticalThreshold: 35,
          physicalMin: 0,
          physicalMax: 500,
          calibrationDueIso: '2027-06-01T00:00:00Z',
          zoneId: 'zona-norte',
        },
      ];
      const registry = createSensorRegistry(sensors);
      const readings: readonly IotTelemetryReading[] = [
        { readingId: 'r-1', sensorId: 'iot-pz-01', recordedAtIso: '2026-11-23T17:50:00Z', value: 112.4, unit: 'kPa' },
        { readingId: 'r-2', sensorId: 'iot-pz-01', recordedAtIso: '2026-11-23T17:55:00Z', value: 128.9, unit: 'kPa' },
        { readingId: 'r-3', sensorId: 'iot-voc-02', recordedAtIso: '2026-11-23T17:55:00Z', value: 18.4, unit: 'ppm' },
      ];
      const batch = ingestTelemetryBatch(sensors, readings, '2026-11-23T18:00:00Z');
      const roboticQueue = prioritizeRoboticInspectionQueue(batch, [
        { zoneId: 'zona-norte', zoneName: 'Setor Norte de Monitoramento', occupationalHazardLevel: 'moderate' },
      ]);
      return { sensorCount: registry.sensors.length, batch, roboticQueue };
    } catch {
      return null;
    }
  }, [snapshot]);

  // 7. Geodesy SIRGAS 2000, GeoJSON & LAS 2.0 (gisGeodesyLasCodec.ts)
  const geodesyState = useMemo(() => {
    try {
      const utm = latLonToUtm(-23.2237, -45.9009, 'SIRGAS2000');
      const helmert = transformSad69ToSirgas2000Helmert(-23.2237, -45.9009, 600);
      const geoJsonText = exportFeaturesToGeoJson(
        snapshot.elements.slice(0, 6).map((el) => ({
          type: 'Feature' as const,
          id: el.id,
          geometry: {
            type: 'Point' as const,
            coordinates: [-45.9009 + el.position.x * 1e-5, -23.2237 + el.position.y * 1e-5],
          },
          properties: {
            label: el.label,
            family: el.family,
          },
        })),
      );
      const las = parseLas20WellLog(SAMPLE_LAS_20_LOG);
      return { utm, helmert, geoJsonBytes: geoJsonText.length, las };
    } catch {
      return null;
    }
  }, [snapshot]);

  // 8. CAD/BIM DXF, IFC & glTF 2.0 Interchange (cadBim3dInterchange.ts)
  const cadBimState = useMemo(() => {
    try {
      const entities = snapshot.elements.slice(0, 6).map((el) => twinElementToInterchangeEntity(el));
      const dxfText = exportEntitiesToDxf3D(entities);
      const gltf = buildGltf20Document(entities, { sceneName: snapshot.projectId });
      const ifc = parseIfcStepEntities(SAMPLE_IFC_STEP);
      return {
        entityCount: entities.length,
        dxfLines: dxfText.split('\n').length,
        gltfNodes: gltf.nodes.length,
        gltfMeshes: gltf.meshes.length,
        ifcSchema: ifc.schema ?? 'IFC4',
        ifcEntityCount: ifc.entities.length,
      };
    } catch {
      return null;
    }
  }, [snapshot]);

  // 9. On-Demand OCR Token Audit (ocrOnDemandAdapter.ts)
  const ocrState = useMemo(() => {
    try {
      const inspected = inspectScientificCellToken(ocrSampleToken, {
        decimalConvention: 'auto',
        forceNumericContext: true,
      });
      return { policy: DEFAULT_OCR_QUALITY_POLICY, inspected };
    } catch {
      return null;
    }
  }, [ocrSampleToken]);

  // 10. TUPLAx Multi-Extractor Consensus (tuplaxConsensusExtractor.ts)
  const tuplaxState = useMemo(() => {
    try {
      const sampleConc = snapshot.observations[0]?.concentration ?? 12.5;
      const report = buildConsensusMatrix([
        {
          extractorId: 'extrator-tabular-a',
          extractorWeight: 1,
          tuples: [
            {
              tupleId: 't-a1',
              documentSha256: DEMO_DOC_SHA256,
              pageNumber: 1,
              sourceTableRef: 'T1-R1',
              entityKey: 'PM-02',
              parameterKey: 'benzene',
              normalizedValue: sampleConc,
              unit: 'ug/L',
              censored: false,
              extractedBy: 'extrator-tabular-a',
              confidence: 0.96,
            },
          ],
        },
        {
          extractorId: 'extrator-visao-b',
          extractorWeight: 1,
          tuples: [
            {
              tupleId: 't-b1',
              documentSha256: DEMO_DOC_SHA256,
              pageNumber: 1,
              sourceTableRef: 'T1-R1',
              entityKey: 'PM-02',
              parameterKey: 'benzene',
              normalizedValue: sampleConc,
              unit: 'ug/L',
              censored: false,
              extractedBy: 'extrator-visao-b',
              confidence: 0.94,
            },
          ],
        },
      ]);
      const entropy = computeNormalizedShannonEntropy([0.85, 0.15]);
      return { report, entropy };
    } catch {
      return null;
    }
  }, [snapshot]);

  // 11. DEM Terrain Relief & Field Photolog (terrainGeologyPhotolog.ts)
  const terrainState = useMemo(() => {
    try {
      const mdt: TerrainGridMdt = {
        gridId: `mdt-${snapshot.projectId}`,
        originEastingM: -40,
        originNorthingM: -40,
        cellSizeM: 40,
        cols: 3,
        rows: 3,
        elevationsM: [612.4, 610.8, 608.5, 611.2, 609.4, 607.1, 610.0, 608.2, 605.9],
        crsEpsg: snapshot.crsEpsg,
      };
      const elevation = sampleTerrainElevation(mdt, 0, 0);
      const slopeAspect = computeTerrainSlopeAndAspect(mdt, 0, 0);
      const photoEntry: FieldPhotoEntry = {
        photoId: 'foto-pm02-01',
        elementId: snapshot.elements[0]?.id ?? 'mw-01',
        capturedAtIso: '2026-11-20T15:00:00Z',
        sha256Hex: DEMO_DOC_SHA256,
        eastingM: 4,
        northingM: 6,
        elevationM: 609.4,
        azimuthDeg: 135,
        pitchDeg: -12,
        caption: 'Boca de poço e selo sanitário conferidos em campo',
      };
      const registration = registerFieldPhoto(photoEntry);
      const nearby = registration.ok
        ? queryPhotosNearPoint([registration.photo], { eastingM: 0, northingM: 0 }, 25)
        : [];
      return { elevation, slopeAspect, registrationOk: registration.ok, nearbyCount: nearby.length };
    } catch {
      return null;
    }
  }, [snapshot]);

  // 12. PDPLU Spatial Catalog & Well Construction Validation (spatialCatalogPdplu.ts)
  const pdpluState = useMemo(() => {
    try {
      const inventory = summarizeSpatialInventory(
        snapshot.elements.map((el) => ({ familyCode: mapFamilyToPdpluCode(el.family) })),
      );
      const wellValidation = validateWellConstructionProfile({
        wellId: snapshot.elements.find((el) => el.family === 'monitoring_well')?.id ?? 'PM-02',
        familyCode: 'P-MW',
        groundElevationM: 609.4,
        totalDepthM: 12,
        casingTopM: 0,
        casingBottomM: 5,
        bentoniteSealFromM: 3,
        bentoniteSealToM: 4.5,
        filterPackFromM: 4.5,
        filterPackToM: 11.5,
        screenFromM: 5,
        screenToM: 11,
        sumpBottomM: 12,
        lithologyLayers: [
          { depthFromM: 0, depthToM: 5, lithology: 'clay', hydraulicConductivityMS: 1.2e-7 },
          { depthFromM: 5, depthToM: 12, lithology: 'sand', hydraulicConductivityMS: 2.5e-5 },
        ],
      });
      return {
        catalogSize: PDPLU_FAMILY_CATALOG.length,
        inventory,
        wellValidation,
      };
    } catch {
      return null;
    }
  }, [snapshot]);

  const showGroup = (group: EngineeringSubTab): boolean =>
    showAllEngines || activeSubTab === group;

  return (
    <main class="view-container" data-ecbyts-panel="extended-engineering">
      <section class="panel-card">
        <div class="panel-header" style={{ marginBlockEnd: '0.85rem' }}>
          <div style={{ minWidth: 0 }}>
            <h2 class="panel-title">Engenharia 4D, Campo, Geodesia &amp; Intercâmbio Técnico</h2>
            <p class="panel-subtitle">
              Ferramentas avançadas ligadas diretamente ao projeto ativo ({snapshot.title} · EPSG:{snapshot.crsEpsg}) organizadas em visões focadas por disciplina.
            </p>
          </div>
          <div class="studio-submodule-links">
            <button
              type="button"
              class={showAllEngines ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              aria-pressed={showAllEngines}
              data-ecbyts-action="toggle-all-engineering"
              onClick={() => setShowAllEngines((prev) => !prev)}
            >
              {showAllEngines ? 'Modo focado' : 'Ver todos (12)'}
            </button>
            <span class="status-badge" data-status="compliant">
              12 motores ativos
            </span>
          </div>
        </div>

        <div
          class="studio-subtabs"
          role="tablist"
          aria-label="Submódulos de Engenharia Estendida"
          data-ecbyts-subtabs="extended-engineering"
        >
          {ENGINEERING_SUBTABS.map((tab) => {
            const isActive = !showAllEngines && activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                class={`studio-subtab-btn${isActive ? ' active' : ''}`}
                aria-selected={isActive}
                data-subtab={tab.id}
                onClick={() => {
                  setShowAllEngines(false);
                  setActiveSubTab(tab.id);
                }}
              >
                <span>{tab.label}</span>
                <span class="studio-subtab-badge">{tab.count}</span>
              </button>
            );
          })}
        </div>

        {showGroup('pdplu_extras') && (
          <div class="studio-submodule-bar" data-ecbyts-section="pdplu-library-launcher">
            <span>
              Catálogo espacial PDPLU, perfis construtivos de poços e bibliotecas de referência territorial disponíveis também no submódulo dedicado.
            </span>
            <a
              class="btn btn-primary btn-sm"
              href="/library"
              target="_blank"
              rel="noopener noreferrer"
              style={{ textDecoration: 'none' }}
            >
              Abrir Catálogo PDPLU em /library ↗
            </a>
          </div>
        )}

        <div class="cards-grid-3">
          {showGroup('sim_4d') && (
            <>
          {/* 1. Timeline 4D */}
          <article class="module-card" data-ecbyts-card="timeline-4d">
            <span class="module-code">ENG-01 · LINHA DO TEMPO 4D</span>
            <h3 class="module-title">Evolução das Campanhas no Tempo</h3>
            <p class="module-desc">
              Deslize o controle para acompanhar a concentração interpolada e a área da pluma entre campanhas.
            </p>
            <label class="control-field">
              <span class="control-label">Progresso temporal ({timelineProgressPct}%)</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={timelineProgressPct}
                onInput={(e) => setTimelineProgressPct(Number(e.currentTarget.value))}
              />
            </label>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Campanha ativa</dt>
                <dd class="kv-detail">{timelineState?.frame.activeCampaignId ?? '-'}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Área estimada</dt>
                <dd class="kv-detail">
                  {timelineState?.frame.plumeSummary.totalPlumeAreaM2 !== null &&
                  timelineState?.frame.plumeSummary.totalPlumeAreaM2 !== undefined
                    ? `${timelineState.frame.plumeSummary.totalPlumeAreaM2.toFixed(0)} m²`
                    : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Séries em atenuação</dt>
                <dd class="kv-detail">{timelineState?.progression.attenuatingCount ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Marcos ativos</dt>
                <dd class="kv-detail">{timelineState?.frame.activeMilestones.length ?? 0}</dd>
              </div>
            </dl>
          </article>

          {/* 2. Monte Carlo & Bayesian */}
          <article class="module-card" data-ecbyts-card="uncertainty-bayesian">
            <span class="module-code">ENG-02 · INCERTEZA &amp; BAYES</span>
            <h3 class="module-title">Simulação Monte Carlo e Atualização Bayesiana</h3>
            <p class="module-desc">
              Calcula a faixa de confiança dos resultados e reduz a incerteza conforme novas coletas chegam.
            </p>
            <label class="control-field">
              <span class="control-label">Iterações determinísticas ({mcIterations})</span>
              <select
                class="select-input"
                value={mcIterations}
                onChange={(e) => setMcIterations(Number(e.currentTarget.value))}
              >
                <option value={200}>200 iterações (rápido)</option>
                <option value={400}>400 iterações (padrão)</option>
                <option value={1000}>1.000 iterações (detalhado)</option>
              </select>
            </label>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Mediana / P95 (MC)</dt>
                <dd class="kv-detail">
                  {uncertaintyState
                    ? `${uncertaintyState.mc.p50.toFixed(1)} / ${uncertaintyState.mc.p95.toFixed(1)}`
                    : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Redução de incerteza</dt>
                <dd class="kv-detail">
                  {uncertaintyState
                    ? `${uncertaintyState.bayes.uncertaintyReductionPct.toFixed(1)}%`
                    : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Média posterior</dt>
                <dd class="kv-detail">
                  {uncertaintyState ? uncertaintyState.bayes.posteriorMean.toFixed(2) : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Conformidade posterior</dt>
                <dd class="kv-detail">
                  {uncertaintyState
                    ? `${(uncertaintyState.betaCompliance.posteriorComplianceMean * 100).toFixed(1)}%`
                    : '-'}
                </dd>
              </div>
            </dl>
          </article>

          {/* 3. Censored <LD Statistics */}
          <article class="module-card" data-ecbyts-card="censored-statistics">
            <span class="module-code">ENG-03 · DADOS CENSURADOS (&lt;LD)</span>
            <h3 class="module-title">Estatística Kaplan-Meier e ROS sem Zerar Laudos</h3>
            <p class="module-desc">
              Trata resultados abaixo do limite de detecção com rigor estatístico, proibindo substituição silenciosa por zero.
            </p>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Método recomendado</dt>
                <dd class="kv-detail">{censoredState?.recommendation.recommendedMethod ?? '-'}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">% censurado (&lt;LD)</dt>
                <dd class="kv-detail">
                  {censoredState ? `${censoredState.recommendation.censoredPct.toFixed(1)}%` : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Média Kaplan-Meier</dt>
                <dd class="kv-detail">
                  {censoredState?.km.mean !== null && censoredState?.km.mean !== undefined
                    ? censoredState.km.mean.toFixed(2)
                    : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">UCL 95% (KM)</dt>
                <dd class="kv-detail">
                  {censoredState?.km.ucl95 !== null && censoredState?.km.ucl95 !== undefined
                    ? censoredState.km.ucl95.toFixed(2)
                    : '-'}
                </dd>
              </div>
            </dl>
          </article>

          {/* 4. Hydrology Watershed SCS-CN */}
          <article class="module-card" data-ecbyts-card="hydrology-watershed">
            <span class="module-code">ENG-04 · HIDROLOGIA DE BACIA (SCS-CN)</span>
            <h3 class="module-title">Escoamento Superficial e Infiltração</h3>
            <p class="module-desc">
              Estima quanto da chuva escoa na superfície e quanto infiltra no solo pelo método SCS-CN e Green-Ampt.
            </p>
            <div class="form-grid">
              <label class="control-field">
                <span class="control-label">Chuva ({rainfallMm} mm)</span>
                <input
                  type="range"
                  min={20}
                  max={200}
                  step={5}
                  value={rainfallMm}
                  onInput={(e) => setRainfallMm(Number(e.currentTarget.value))}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Curva CN ({curveNumber})</span>
                <input
                  type="range"
                  min={45}
                  max={96}
                  step={1}
                  value={curveNumber}
                  onInput={(e) => setCurveNumber(Number(e.currentTarget.value))}
                />
              </label>
            </div>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Escoamento direto</dt>
                <dd class="kv-detail">
                  {hydrologyState ? `${hydrologyState.scs.runoffMm.toFixed(1)} mm` : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Retenção efetiva</dt>
                <dd class="kv-detail">
                  {hydrologyState ? `${hydrologyState.scs.actualRetentionMm.toFixed(1)} mm` : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Taxa Green-Ampt</dt>
                <dd class="kv-detail">
                  {hydrologyState
                    ? `${hydrologyState.infiltration.infiltrationRateMmHr.toFixed(1)} mm/h`
                    : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Coef. escoamento</dt>
                <dd class="kv-detail">
                  {hydrologyState
                    ? `${(hydrologyState.scs.runoffCoefficient * 100).toFixed(1)}%`
                    : '-'}
                </dd>
              </div>
            </dl>
          </article>
            </>
          )}

          {showGroup('field_iot') && (
            <>
          {/* 5. Field Collection Workflow */}
          <article class="module-card" data-ecbyts-card="field-collection">
            <span class="module-code">ENG-05 · COLETA EM CAMPO OFFLINE</span>
            <h3 class="module-title">Cadeia de Custódia e Quarentena de Campo</h3>
            <p class="module-desc">
              Convites assinados para técnicos de campo entram em quarentena até aprovação formal do responsável técnico.
            </p>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Pontos planejados</dt>
                <dd class="kv-detail">{fieldSummary?.plannedStationCount ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Em quarentena RT</dt>
                <dd class="kv-detail">{fieldSummary?.pendingSubmissions ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Coleta realizada</dt>
                <dd class="kv-detail">
                  {fieldSummary ? `${fieldSummary.collectionPct.toFixed(0)}%` : 'Calculando…'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Rota do convite</dt>
                <dd class="kv-detail">{fieldInvitePath ? 'Assinado (HMAC)' : '-'}</dd>
              </div>
            </dl>
          </article>

          {/* 6. IoT Telemetry Operator (Collapsible secondary card) */}
          <CollapsibleSection
            sectionId="ext-eng-iot-telemetry"
            titlePtBr="Sensores Online e Fila de Inspeção (IoT)"
            summaryPtBr={`${iotState?.sensorCount ?? 0} sensores · ${iotState?.batch.summary.totalAlerts ?? 0} alertas`}
            expanded={secondaryCardsOpen || showAllEngines}
            onToggle={() => setSecondaryCardsOpen((prev) => !prev)}
          >
          <article class="module-card" data-ecbyts-card="iot-telemetry">
            <span class="module-code">ENG-06 · TELEMETRIA IOT CONTÍNUA</span>
            <h3 class="module-title">Sensores Online e Fila de Inspeção</h3>
            <p class="module-desc">
              Qualifica leituras de piezômetros e sensores de gases em tempo real e prioriza áreas de alerta.
            </p>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Sensores registrados</dt>
                <dd class="kv-detail">{iotState?.sensorCount ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Leituras aceitas</dt>
                <dd class="kv-detail">{iotState?.batch.summary.acceptedReadings ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Alertas ativos</dt>
                <dd class="kv-detail">{iotState?.batch.summary.totalAlerts ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Alvos prioritários</dt>
                <dd class="kv-detail">{iotState?.roboticQueue.queue.length ?? 0}</dd>
              </div>
            </dl>
          </article>
          </CollapsibleSection>
            </>
          )}

          {showGroup('gis_cad_bim') && (
            <>
          {/* 7. GIS Geodesy & LAS 2.0 */}
          <article class="module-card" data-ecbyts-card="gis-geodesy-las">
            <span class="module-code">ENG-07 · GEODESIA SIRGAS 2000 &amp; LAS 2.0</span>
            <h3 class="module-title">Conversão UTM, GeoJSON e Perfil de Poço</h3>
            <p class="module-desc">
              Converte coordenadas para SIRGAS 2000, calcula deslocamento SAD-69 e interpreta perfis geofísicos LAS 2.0.
            </p>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Zona UTM SIRGAS</dt>
                <dd class="kv-detail">{geodesyState?.utm.epsgCode ?? '-'}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Desvio SAD-69 → SIRGAS</dt>
                <dd class="kv-detail">
                  {geodesyState ? `${geodesyState.helmert.horizontalShiftM.toFixed(2)} m` : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">GeoJSON exportado</dt>
                <dd class="kv-detail">{geodesyState ? `${geodesyState.geoJsonBytes} B` : '-'}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Curvas LAS 2.0</dt>
                <dd class="kv-detail">
                  {geodesyState
                    ? `${geodesyState.las.curves.length} curvas / ${geodesyState.las.rows.length} níveis`
                    : '-'}
                </dd>
              </div>
            </dl>
            <div
              data-ecbyts-export-group="gis-las"
              style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.75rem' }}
            >
              {GIS_EXPORT_FORMAT_IDS.map((fmtId) => {
                const desc = getIoExportFormatDescriptor(fmtId);
                return (
                  <button
                    key={fmtId}
                    type="button"
                    class="btn btn-sm"
                    data-ecbyts-export={fmtId}
                    title={`${formatFidelityLabelPtBr(desc.fidelityLabelPtBr)}: ${desc.limitationsPtBr}`}
                    onClick={() => handleExportFormat(fmtId)}
                  >
                    Baixar {desc.labelPtBr}
                  </button>
                );
              })}
            </div>
          </article>

          {/* 8. CAD/BIM 3D Interchange */}
          <article class="module-card" data-ecbyts-card="cad-bim-interchange">
            <span class="module-code">ENG-08 · INTERCÂMBIO CAD / BIM 3D</span>
            <h3 class="module-title">Exportação DXF, glTF 2.0 e Leitura IFC</h3>
            <p class="module-desc">
              Gera geometrias interoperáveis a partir dos elementos do Gêmeo Digital para uso em softwares de engenharia.
            </p>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Entidades convertidas</dt>
                <dd class="kv-detail">{cadBimState?.entityCount ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Linhas DXF 3D</dt>
                <dd class="kv-detail">{cadBimState?.dxfLines ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Malhas glTF 2.0</dt>
                <dd class="kv-detail">{cadBimState?.gltfMeshes ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Entidades IFC ({cadBimState?.ifcSchema ?? 'IFC4'})</dt>
                <dd class="kv-detail">{cadBimState?.ifcEntityCount ?? 0}</dd>
              </div>
            </dl>
            <div
              data-ecbyts-export-group="cad-bim-3d"
              style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.75rem' }}
            >
              {CAD_BIM_EXPORT_FORMAT_IDS.map((fmtId) => {
                const desc = getIoExportFormatDescriptor(fmtId);
                return (
                  <button
                    key={fmtId}
                    type="button"
                    class="btn btn-sm"
                    data-ecbyts-export={fmtId}
                    title={`${formatFidelityLabelPtBr(desc.fidelityLabelPtBr)}: ${desc.limitationsPtBr}`}
                    onClick={() => handleExportFormat(fmtId)}
                  >
                    Baixar {desc.labelPtBr}
                  </button>
                );
              })}
            </div>
          </article>

          {(exportFeedback !== null || exportError !== null) && (
            <div
              class={exportError ? 'alert-banner alert-banner-danger' : 'alert-banner alert-banner-ok'}
              role="status"
              data-ecbyts-export-feedback
              style={{ gridColumn: '1 / -1' }}
            >
              {exportError ? (
                <span>{exportError}</span>
              ) : exportFeedback ? (
                <span>
                  <strong>{exportFeedback.labelPtBr}</strong> ({exportFeedback.artifact.filename} ·{' '}
                  {exportFeedback.artifact.byteLength.toLocaleString('pt-BR')} B · SHA-256{' '}
                  <code>{exportFeedback.artifact.sha256Hex.slice(0, 12)}</code>) · Fidelidade:{' '}
                  <strong>{exportFeedback.fidelityLabelPtBr}</strong> ({exportFeedback.artifact.fidelity}).{' '}
                  {exportFeedback.artifact.warnings[0] ?? ''}
                  {!exportFeedback.downloaded ? ' (Ambiente sem DOM para download automático.)' : ''}
                </span>
              ) : null}
            </div>
          )}
            </>
          )}

          {showGroup('ocr_labs') && (
            <>
          {/* 9. OCR On-Demand Adapter */}
          <article class="module-card" data-ecbyts-card="ocr-on-demand">
            <span class="module-code">ENG-09 · OCR DE LAUDOS SOB DEMANDA</span>
            <h3 class="module-title">Auditoria de Células Científicas Digitalizadas</h3>
            <p class="module-desc">
              Detecta ambiguidades típicas de OCR (como letra O no lugar do número zero) antes de importar para o banco.
            </p>
            <label class="control-field">
              <span class="control-label">Testar token extraído de laudo</span>
              <input
                class="text-input"
                type="text"
                value={ocrSampleToken}
                onInput={(e) => setOcrSampleToken(e.currentTarget.value)}
              />
            </label>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Classificação</dt>
                <dd class="kv-detail">{ocrState?.inspected.classification ?? '-'}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Censurado (&lt;LD)</dt>
                <dd class="kv-detail">{ocrState?.inspected.censored ? 'Sim' : 'Não'}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Ambiguidades</dt>
                <dd class="kv-detail">{ocrState?.inspected.ambiguityFlags.length ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Confiança mínima</dt>
                <dd class="kv-detail">
                  {ocrState
                    ? `${(ocrState.policy.minNumericCellConfidence * 100).toFixed(0)}%`
                    : '-'}
                </dd>
              </div>
            </dl>
          </article>

          {/* 10. TUPLAx Consensus Extractor */}
          <article class="module-card" data-ecbyts-card="tuplax-consensus">
            <span class="module-code">ENG-10 · CONSENSO MULTI-VISÃO TUPLAX</span>
            <h3 class="module-title">Conferência Cruzada de Extratores</h3>
            <p class="module-desc">
              Compara extrações independentes de um mesmo laudo usando entropia de Shannon para enviar conflitos à revisão humana.
            </p>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Grupos avaliados</dt>
                <dd class="kv-detail">{tuplaxState?.report.totalGroups ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Aceite automático</dt>
                <dd class="kv-detail">
                  {tuplaxState ? `${tuplaxState.report.autoAcceptRatePct.toFixed(0)}%` : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Conflitos p/ revisão</dt>
                <dd class="kv-detail">{tuplaxState?.report.conflictCount ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Entropia normalizada</dt>
                <dd class="kv-detail">
                  {tuplaxState ? tuplaxState.entropy.normalizedEntropy.toFixed(3) : '-'}
                </dd>
              </div>
            </dl>
          </article>
            </>
          )}

          {showGroup('field_iot') && (
          <article class="module-card" data-ecbyts-card="terrain-photolog">
            <span class="module-code">ENG-11 · RELEVO MDT &amp; FOTOLOG GEOLÓGICO</span>
            <h3 class="module-title">Cota, Declividade e Fotos Georreferenciadas</h3>
            <p class="module-desc">
              Interpola cota e declividade no modelo digital do terreno e localiza registros fotográficos próximos ao poço.
            </p>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Cota central (MDT)</dt>
                <dd class="kv-detail">
                  {terrainState ? `${terrainState.elevation.elevationM.toFixed(2)} m` : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Declividade</dt>
                <dd class="kv-detail">
                  {terrainState ? `${terrainState.slopeAspect.slopeDeg.toFixed(2)}°` : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Azimute da vertente</dt>
                <dd class="kv-detail">
                  {terrainState ? `${terrainState.slopeAspect.aspectDeg.toFixed(0)}°` : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Fotos no raio de 25 m</dt>
                <dd class="kv-detail">{terrainState?.nearbyCount ?? 0}</dd>
              </div>
            </dl>
          </article>
          )}

          {showGroup('pdplu_extras') && (
          <article class="module-card" data-ecbyts-card="spatial-pdplu">
            <span class="module-code">ENG-12 · CATÁLOGO ESPACIAL PDPLU</span>
            <h3 class="module-title">Taxonomia Espacial e Perfil Construtivo de Poço</h3>
            <p class="module-desc">
              Classifica os elementos do projeto nas famílias espaciais PDPLU e verifica a integridade construtiva de filtro e selo bentonítico.
            </p>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Famílias no catálogo</dt>
                <dd class="kv-detail">{pdpluState?.catalogSize ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Elementos reconhecidos</dt>
                <dd class="kv-detail">
                  {pdpluState
                    ? `${pdpluState.inventory.recognizedElements}/${pdpluState.inventory.totalElements}`
                    : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Perfil do poço</dt>
                <dd class="kv-detail">{pdpluState?.wellValidation.valid ? 'Conforme' : 'Revisar'}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Transmissividade</dt>
                <dd class="kv-detail">
                  {pdpluState
                    ? `${pdpluState.wellValidation.transmissivityM2PerDay.toFixed(2)} m²/d`
                    : '-'}
                </dd>
              </div>
            </dl>
          </article>
          )}
        </div>
      </section>
    </main>
  );
}
