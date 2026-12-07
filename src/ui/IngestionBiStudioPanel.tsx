// AGPL-3.0-only - Clean-room lazy-loaded Ingestion, BI, Scenarios, Reports & EDMS Studio Panel (Ondas 5-7).

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { TwinProjectSnapshot, TwinScoreReport } from '../contracts/types.ts';
import { classifyAndPlanDroppedFiles } from '../domain/dropToTwinIntentEngine.ts';
import { BUILTIN_LAB_EDD_PROFILES, parseLimsEddText } from '../domain/limsEddUniversalParser.ts';
import {
  computeBoxPlotStats,
  computeHydrogeochemistryPiperStiff,
} from '../domain/dataStudioPipelinesBi.ts';
import {
  evaluateScenariosTopsis,
  runWeightSensitivityAnalysis,
} from '../domain/scenariosMcaOrchestrator.ts';
import {
  renderReportMarkdown,
  type ReproducibleReportBundle,
} from '../domain/reproducibleReportGenerator.ts';
import {
  inspectFileMagicAndSafety,
  type FileMagicInspectionResult,
} from '../domain/edmsDocumentVault.ts';
import { evaluateRegulatoryApplicability } from '../domain/regulatoryApplicabilityEngine.ts';
import { evaluateNoiseDosimetry } from '../domain/occupationalSafetyOhs.ts';
import {
  eddRecordsToGatekeeperInputs,
  eddRecordsToLabQaqcInputs,
  evaluateThreeBucketGatekeeper,
  twinSnapshotToGatekeeperInputs,
  validateLabQaqcBatch,
} from '../domain/dataGatekeeperAndLabQaqcEngine.ts';
import {
  buildCampaignComparisonView,
  buildConceptualSystemModel,
} from '../domain/figureFactoryAndCsmPdcaEngine.ts';
import {
  buildExportArtifactForSnapshot,
  triggerSafeBrowserDownload,
  type IoExportPlateSize,
} from '../domain/ioExportAndLegacyHydrationEngine.ts';
import { ProEngineeringP0P1Panel } from './ProEngineeringP0P1Panel.tsx';
import { buildProjectBiReportPreview } from '../domain/projectBiReportPreview.ts';
import { processUploadedFileBytes } from './localPersistenceClient.ts';

export interface IngestionBiStudioPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly scores: TwinScoreReport;
  readonly logicalShadowCells: number;
  readonly onApplySnapshot?: (nextSnapshot: TwinProjectSnapshot) => void;
}

const DEFAULT_EDD_CSV = [
  'amostra;poco;data_coleta;matriz;parametro;resultado;unidade;ld;qualificador',
  'AMO-101;PM-01;18/11/2026;agua_subterranea;Benzeno;14,2;ug/L;0,5;',
  'AMO-102;PM-02;18/11/2026;agua_subterranea;Benzeno;<0,5;ug/L;0,5;U',
  'AMO-103;PM-03;18/11/2026;agua_subterranea;Tolueno;285,0;ug/L;1,0;',
  'AMO-104;PM-04;18/11/2026;agua_subterranea;PCE;42,5;ug/L;0,5;',
].join('\n');

export function IngestionBiStudioPanel({
  snapshot,
  scores,
  logicalShadowCells,
  onApplySnapshot,
}: IngestionBiStudioPanelProps) {
  const [eddText, setEddText] = useState(DEFAULT_EDD_CSV);
  const [dropFileName, setDropFileName] = useState('laudo_laboratorio_2026_11.csv');

  const [costWeight, setCostWeight] = useState(35);
  const [riskWeight, setRiskWeight] = useState(40);
  const [timeWeight, setTimeWeight] = useState(25);

  const [reportState, setReportState] = useState<{
    snapshot: TwinProjectSnapshot;
    scores: TwinScoreReport;
    shadow: number;
    norms: number;
    bundle: ReproducibleReportBundle | null;
    text: string;
  } | null>(null);

  const [uploadedEdmsCheck, setUploadedEdmsCheck] = useState<FileMagicInspectionResult | null>(null);
  const [uploadedFileStatus, setUploadedFileStatus] = useState<string>('');
  const [uploadedFileTone, setUploadedFileTone] = useState<'compliant' | 'alert_vp' | 'exceeded_vi'>('compliant');
  const [plateSize, setPlateSize] = useState<IoExportPlateSize>('A4');

  const dropPlan = useMemo(
    () =>
      classifyAndPlanDroppedFiles([
        { fileName: dropFileName, mimeType: 'text/csv', sampleText: eddText },
        { fileName: 'malha_pocos_sirgas2000.geojson', sampleText: '{"type":"FeatureCollection","features":[]}' },
        { fileName: 'perfil_sondagem_pm01.las', sampleText: '~VERSION INFORMATION\nVERS. 2.0 : CWLS LOG ASCII STANDARD' },
      ]),
    [dropFileName, eddText],
  );

  const eddParsed = useMemo(() => {
    const profile = BUILTIN_LAB_EDD_PROFILES[0];
    if (!profile) return null;
    return parseLimsEddText(eddText, profile);
  }, [eddText]);

  const hydrochem = useMemo(
    () =>
      computeHydrogeochemistryPiperStiff({
        sampleId: `${snapshot.projectId}-PM01`,
        caMgL: 64.5,
        mgMgL: 18.2,
        naMgL: 41.0,
        kMgL: 5.4,
        hco3MgL: 245.0,
        so4MgL: 62.0,
        clMgL: 48.0,
      }),
    [snapshot.projectId],
  );

  const boxPlot = useMemo(() => {
    const vals = snapshot.observations.map((o) => o.concentration).filter((v) => Number.isFinite(v));
    if (vals.length === 0) return null;
    return computeBoxPlotStats(vals);
  }, [snapshot.observations]);

  const gatekeeperReport = useMemo(() => {
    const inputs = eddParsed?.records.length
      ? eddRecordsToGatekeeperInputs(eddParsed.records, dropFileName)
      : twinSnapshotToGatekeeperInputs(snapshot);
    return evaluateThreeBucketGatekeeper(inputs);
  }, [eddParsed, dropFileName, snapshot]);

  const labQaqcReport = useMemo(() => {
    const qaqcInputs = eddParsed?.records.length ? eddRecordsToLabQaqcInputs(eddParsed.records) : [];
    return validateLabQaqcBatch(qaqcInputs);
  }, [eddParsed]);

  const campaignLogView = useMemo(
    () => buildCampaignComparisonView(snapshot, { scaleMode: 'log10' }),
    [snapshot],
  );

  const csmModel = useMemo(() => buildConceptualSystemModel(snapshot), [snapshot]);

  const cartographicPlateArtifact = useMemo(
    () =>
      buildExportArtifactForSnapshot(
        plateSize === 'A3' ? 'svg_plate_a3' : 'svg_plate_a4',
        snapshot,
        { plateSize },
      ),
    [snapshot, plateSize],
  );

  function handleDownloadCartographicSvg(): void {
    triggerSafeBrowserDownload(
      cartographicPlateArtifact.filename,
      cartographicPlateArtifact.content,
      cartographicPlateArtifact.mimeType,
    );
  }

  const mcaCriteria = useMemo(
    () => [
      { id: 'capex_npv', label: 'Custo VPL (BRL)', weight: costWeight, direction: 'cost_lower_better' as const, unit: 'BRL' },
      { id: 'residual_risk', label: 'Risco Residual (HQ)', weight: riskWeight, direction: 'cost_lower_better' as const, unit: 'HQ' },
      { id: 'duration_months', label: 'Prazo (meses)', weight: timeWeight, direction: 'cost_lower_better' as const, unit: 'meses' },
      { id: 'ecbt_gain', label: 'Ganho ECBT Score', weight: 30, direction: 'benefit_higher_better' as const, unit: 'BRL' },
    ],
    [costWeight, riskWeight, timeWeight],
  );

  const mcaAlternatives = useMemo(
    () => [
      {
        scenarioId: 'pump_and_treat',
        label: 'Bombeamento e Tratamento (P&T)',
        metrics: { capex_npv: 680_000, residual_risk: 0.42, duration_months: 36, ecbt_gain: 510_000 },
      },
      {
        scenarioId: 'bioremediation_insitu',
        label: 'Biorremediação In Situ Estimulada',
        metrics: { capex_npv: 390_000, residual_risk: 0.31, duration_months: 24, ecbt_gain: 840_000 },
      },
      {
        scenarioId: 'prb_reactive_barrier',
        label: 'Barreira Reativa Permeável (PRB)',
        metrics: { capex_npv: 520_000, residual_risk: 0.18, duration_months: 18, ecbt_gain: 920_000 },
      },
    ],
    [],
  );

  const mcaReport = useMemo(
    () => evaluateScenariosTopsis(mcaAlternatives, mcaCriteria),
    [mcaAlternatives, mcaCriteria],
  );

  const mcaSensitivity = useMemo(
    () => runWeightSensitivityAnalysis(mcaAlternatives, mcaCriteria, 15),
    [mcaAlternatives, mcaCriteria],
  );

  const regAudit = useMemo(
    () =>
      evaluateRegulatoryApplicability({
        facilityId: snapshot.projectId,
        facilityName: snapshot.title,
        sector:
          snapshot.vertical === 'mining_aggregates'
            ? 'mining'
            : snapshot.vertical === 'agro_carbon_mrv'
              ? 'agribusiness_forestry'
              : 'chemical_manufacturing',
        state: 'SP',
        size: 'medium',
        pollutionPotential: 'high',
        employeeCount: 85,
        aspects: {
          suspectedOrConfirmedContamination: snapshot.vertical === 'contaminated_sites',
          dischargesLiquidEffluents: true,
          interfacesWithSurfaceWaterBody: true,
          abstractsSurfaceOrGroundwater: true,
          hasStationaryAirEmissionSources: snapshot.vertical === 'atmospheric_emissions',
          generatesRegulatedSolidWaste: true,
          involvesRuralPropertyOrNativeVegetation: snapshot.vertical === 'agro_carbon_mrv',
          hasDamOrTailingsStructure: snapshot.vertical === 'geotech_dams',
          handlesHazardousSubstances: true,
          hasFlammableOrCombustibleStorage: true,
          hasOccupationalAgentExposure: true,
          hasUnhealthyThresholdExposure: true,
          publishesEnvironmentalSelfDeclaration: true,
          performsProductLifecycleAssessment: true,
          tracksOrganizationalGhgInventory: true,
        },
      }),
    [snapshot.projectId, snapshot.title, snapshot.vertical],
  );

  const ohsNoise = useMemo(
    () =>
      evaluateNoiseDosimetry({
        standard: 'NHO-01',
        segments: [
          { label: 'Operação de bombas', levelDbA: 87, durationHours: 3.5 },
          { label: 'Sala de controle', levelDbA: 72, durationHours: 4.5 },
        ],
      }),
    [],
  );

  const activeEdmsCheck = uploadedEdmsCheck;

  async function handleRealIngestionFile(ev: Event): Promise<void> {
    const input = ev.currentTarget as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const lowerName = file.name.toLowerCase();
      const normalizedMime =
        file.type ||
        (lowerName.endsWith('.csv')
          ? 'text/csv'
          : lowerName.endsWith('.json')
            ? 'application/json'
            : lowerName.endsWith('.pdf')
              ? 'application/pdf'
              : lowerName.endsWith('.svg')
                ? 'image/svg+xml'
                : 'text/plain');
      const liveEdms = inspectFileMagicAndSafety(file.name, normalizedMime, bytes);
      setUploadedEdmsCheck(liveEdms);

      const result = await processUploadedFileBytes(file.name, file.type, bytes, snapshot);
      setUploadedFileStatus(result.summary);
      setUploadedFileTone(result.blocked || !result.ok ? 'exceeded_vi' : 'compliant');

      if (!result.blocked && (lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lowerName.endsWith('.txt'))) {
        const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
        setDropFileName(file.name);
        setEddText(text);
      }
      if (result.ok && result.nextSnapshot && result.nextSnapshot !== snapshot && onApplySnapshot) {
        onApplySnapshot(result.nextSnapshot);
      }
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.message : String(err);
      setUploadedFileTone('exceeded_vi');
      setUploadedFileStatus(`Erro ao ler "${file.name}": ${detail}`);
    } finally {
      if (input) {
        input.value = '';
      }
    }
  }

  const activeNormsCount = regAudit.summary.mandatoryCount;
  const currentReport = reportState?.snapshot === snapshot && reportState.scores === scores &&
    reportState.shadow === logicalShadowCells && reportState.norms === activeNormsCount ? reportState : null;
  const reportBundle = currentReport?.bundle;
  const reportMarkdown = currentReport?.text ?? '';

  useEffect(() => {
    let active = true;
    void buildProjectBiReportPreview(
      snapshot, scores, logicalShadowCells, activeNormsCount, new Date().toISOString(),
    ).then((bundle) => {
      if (active) setReportState({ snapshot, scores, shadow: logicalShadowCells, norms: activeNormsCount, bundle, text: renderReportMarkdown(bundle) });
    }).catch(() => {
      if (active) setReportState({ snapshot, scores, shadow: logicalShadowCells, norms: activeNormsCount, bundle: null, text: 'Não foi possível preparar a prévia desta revisão.' });
    });
    return () => {
      active = false;
    };
  }, [snapshot, scores, logicalShadowCells, activeNormsCount]);

  return (
    <main class="view-container" data-ecbyts-panel="ingestion-bi-studio">
      <section class="panel-card">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Ingestão Universal (Arrastar &amp; Soltar + LIMS/EDD) &amp; Regulatório / SST</h2>
            <p class="panel-subtitle">
              Detecção automática de arquivos, leitura laboratorial sem adivinhação de datas, aplicabilidade normativa (24 normas) e dosimetria NR-15/NHO-01.
            </p>
          </div>
          <span class="badge" data-tone="compliant">
            {regAudit.summary.mandatoryCount} normas obrigatórias · SST {ohsNoise.verdict}
          </span>
        </div>

        <div class="studio-layout" style={{ gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)', gap: '1rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', minWidth: 0, width: '100%' }}>
            <label class="field" style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem', width: '100%', minWidth: 0 }}>
              <span>Carregar arquivo real (CSV/LIMS ou inspeção EDMS)</span>
              <input
                type="file"
                class="text-input"
                style={{ width: '100%', boxSizing: 'border-box' }}
                data-ecbyts-file-input="ingestion-bi"
                accept=".csv,.tsv,.json,.geojson,.pdf,.xlsx,.svg,.txt,.ecbt,.ecokey"
                onChange={(e) => void handleRealIngestionFile(e)}
              />
            </label>
            {uploadedFileStatus && (
              <div
                class={
                  uploadedFileTone === 'exceeded_vi'
                    ? 'alert-banner alert-banner-danger'
                    : 'alert-banner alert-banner-ok'
                }
                data-ecbyts-ingestion-status
                data-tone={uploadedFileTone}
                style={{ fontSize: '0.8rem' }}
              >
                {uploadedFileStatus}
              </div>
            )}
            <label class="field" style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem', width: '100%', minWidth: 0 }}>
              <span>Arquivo solto no estúdio (Drop-to-Twin)</span>
              <input
                type="text"
                class="text-input"
                style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}
                value={dropFileName}
                onInput={(e) => setDropFileName(e.currentTarget.value)}
              />
            </label>
            <label class="field" style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem', width: '100%', minWidth: 0 }}>
              <span>Planilha LIMS / EDD (CSV ao vivo)</span>
              <textarea
                class="text-input"
                rows={6}
                value={eddText}
                onInput={(e) => setEddText(e.currentTarget.value)}
                style={{
                  width: '100%',
                  minWidth: 0,
                  boxSizing: 'border-box',
                  fontFamily: 'monospace',
                  fontSize: '0.78rem',
                  resize: 'vertical',
                }}
              />
            </label>
          </div>

          <div class="kpi-grid" style={{ gridTemplateColumns: '1fr 1fr', margin: 0 }}>
            <article class="kpi-card" data-tone="compliant">
              <span class="kpi-label">Intenção Detectada</span>
              <strong class="kpi-value" style={{ fontSize: '1.05rem' }}>
                {dropPlan.classifications[0]?.intent ?? '-'}
              </strong>
              <span class="kpi-meta">
                Pipeline: {dropPlan.classifications[0]?.recommendedPipeline ?? '-'} · {dropPlan.plan.steps.length} etapas
              </span>
            </article>
            <article class="kpi-card" data-tone={(eddParsed?.rejectedRows.length ?? 0) === 0 ? 'compliant' : 'alert_vp'}>
              <span class="kpi-label">Leitor LIMS/EDD</span>
              <strong class="kpi-value" style={{ fontSize: '1.05rem' }}>
                {eddParsed?.records.length ?? 0} registros
              </strong>
              <span class="kpi-meta">
                {eddParsed?.summary.censoredRows ?? 0} censurados (&lt;LD) · {eddParsed?.rejectedRows.length ?? 0} bloqueios
              </span>
            </article>
            <article class="kpi-card" data-tone={ohsNoise.actionLevelReached ? 'alert_vp' : 'compliant'}>
              <span class="kpi-label">SST Ruído NHO-01</span>
              <strong class="kpi-value" style={{ fontSize: '1.05rem' }}>
                {ohsNoise.nenDbA.toFixed(1).replace('.', ',')} dB(A)
              </strong>
              <span class="kpi-meta">
                Dose: {ohsNoise.totalDosePct.toFixed(0)}% · Veredito: {ohsNoise.verdict}
              </span>
            </article>
            <article class="kpi-card" data-tone="compliant">
              <span class="kpi-label">Hidrogeoquímica Piper/Stiff</span>
              <strong class="kpi-value" style={{ fontSize: '0.95rem' }}>
                {hydrochem.hydrochemicalFacies}
              </strong>
              <span class="kpi-meta">
                CBE: {hydrochem.cbePct.toFixed(2)}% ({hydrochem.qaQcStatus}) · Box-Plot Q2: {boxPlot ? boxPlot.median.toFixed(1) : '-'}
              </span>
            </article>
          </div>
        </div>
      </section>

      <section class="panel-card" data-ecbyts-section="scenarios-mca">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Comparador de Cenários &amp; Análise Multicritério (TOPSIS + Pareto)</h2>
            <p class="panel-subtitle">
              Ajuste os pesos abaixo para recalcular em tempo real o ranking TOPSIS, a fronteira de Pareto e a estabilidade de sensibilidade (±15%).
            </p>
          </div>
          <span class="badge" data-tone={mcaSensitivity.rankStable ? 'compliant' : 'alert_vp'}>
            Vencedor: {mcaReport.winnerScenarioId ?? '-'} · {mcaSensitivity.rankStable ? 'Estável ±15%' : 'Sensível a peso'}
          </span>
        </div>

        <div class="form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '0.75rem' }}>
          <label class="field">
            <span>Peso Custo VPL: {costWeight}</span>
            <input type="range" min="5" max="70" value={costWeight} onInput={(e) => setCostWeight(Number(e.currentTarget.value))} />
          </label>
          <label class="field">
            <span>Peso Risco Residual: {riskWeight}</span>
            <input type="range" min="5" max="70" value={riskWeight} onInput={(e) => setRiskWeight(Number(e.currentTarget.value))} />
          </label>
          <label class="field">
            <span>Peso Prazo Regulatório: {timeWeight}</span>
            <input type="range" min="5" max="70" value={timeWeight} onInput={(e) => setTimeWeight(Number(e.currentTarget.value))} />
          </label>
        </div>

        <table class="data-table">
          <thead>
            <tr>
              <th>Posição</th>
              <th>Cenário de Remediação</th>
              <th>Custo VPL</th>
              <th>Risco (HQ)</th>
              <th>Ganho ECBT Score</th>
              <th>TOPSIS C*</th>
              <th>Pareto</th>
            </tr>
          </thead>
          <tbody>
            {mcaReport.rankedScenarios.map((sc) => (
              <tr key={sc.scenarioId}>
                <td>#{sc.rank ?? '-'}</td>
                <td><strong>{sc.label}</strong></td>
                <td>R$ {(sc.rawMetrics['capex_npv'] ?? 0).toLocaleString('pt-BR')}</td>
                <td>{(sc.rawMetrics['residual_risk'] ?? 0).toFixed(2)}</td>
                <td>+R$ {(sc.rawMetrics['ecbt_gain'] ?? 0).toLocaleString('pt-BR')}</td>
                <td>{(sc.closenessCoefficient * 100).toFixed(1)}%</td>
                <td>
                  <span class="badge" data-tone={sc.isParetoOptimal ? 'compliant' : 'alert_vp'}>
                    {sc.isParetoOptimal ? 'Pareto Ótimo' : 'Dominado'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section class="panel-card" data-ecbyts-section="reports-edms">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Relatório Técnico ABNT Reproduzível &amp; Cofre Seguro de Documentos</h2>
            <p class="panel-subtitle">
              Resumo criptográfico SHA-256 com revisão normativa automática e verificação de segurança de documentos antes da pré-visualização.
            </p>
          </div>
        </div>

        <div class="studio-layout" style={{ gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div class="panel-card" style={{ margin: 0 }}>
            <h3 class="panel-title" style={{ fontSize: '0.95rem' }}>Verificação de Segurança do Documento</h3>
            {activeEdmsCheck ? (
              <>
                <p class="panel-subtitle">
                  Status:{' '}
                  <strong style={{ color: activeEdmsCheck.safe ? '#34d399' : '#f87171' }}>
                    {activeEdmsCheck.safe ? 'SEGURO PARA VISUALIZAÇÃO' : 'ARQUIVO BLOQUEADO POR SEGURANÇA'}
                  </strong>
                </p>
                <p style={{ fontSize: '0.82rem', margin: '0.4rem 0' }}>
                  Formato detectado: <code>{activeEdmsCheck.detectedKind}</code> · Modo de leitura:{' '}
                  <code>{activeEdmsCheck.recommendedPreviewMode}</code>
                </p>
                {activeEdmsCheck.rejectionCodes.length > 0 && (
                  <p style={{ fontSize: '0.8rem', color: '#f87171' }}>
                    Alertas de bloqueio: {activeEdmsCheck.rejectionCodes.join(', ')}
                  </p>
                )}
              </>
            ) : (
              <p class="panel-subtitle">
                Envie um documento acima para verificação automática de integridade e segurança antes da visualização.
              </p>
            )}
          </div>

          <div class="panel-card" style={{ margin: 0 }}>
            <h3 class="panel-title" style={{ fontSize: '0.95rem' }}>
              Prévia do relatório · {reportBundle?.complianceGate.passed ? 'sem assinatura técnica' : 'revisão pendente'}
            </h3>
            <p style={{ fontSize: '0.78rem', fontFamily: 'monospace', wordBreak: 'break-all' }}>
              {reportBundle && (<>SHA-256 do modelo: {reportBundle.custody.twinOriginHash}<br />SHA-256 do relatório: {reportBundle.irDigestSha256}</>)}
            </p>
            <pre
              style={{
                maxHeight: '140px',
                overflow: 'auto',
                fontSize: '0.74rem',
                padding: '0.5rem',
                borderRadius: '6px',
                background: 'rgba(15, 23, 42, 0.5)',
              }}
            >
              {reportMarkdown}
            </pre>
          </div>
        </div>
      </section>

      <details
        class="studio-collapsible-details"
        data-ecbyts-section="p0-gatekeeper-figures-csm"
      >
        <summary>
          <span>
            Porteiro 3 Baldes (14 Anomalias), QA/QC Laboratorial Stage 2A, Pranchas Cartográficas A4/A3 &amp; Modelo Conceitual (Fonte → Via → Receptor)
          </span>
          <span
            class="status-badge"
            data-status={gatekeeperReport.quarantineCount === 0 ? 'compliant' : 'alert_vp'}
          >
            Entra: {gatekeeperReport.admitCount} · Ressalva: {gatekeeperReport.caveatCount} · Fora: {gatekeeperReport.quarantineCount} ▾
          </span>
        </summary>
        <div class="studio-collapsible-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div class="split-grid-2">
            <div class="panel-card" style={{ margin: 0 }}>
              <h3 class="panel-title" style={{ fontSize: '0.95rem' }}>
                Porteiro Pré-Commit &amp; Validação QA/QC Laboratorial
              </h3>
              <p class="panel-subtitle">
                Entra: <strong>{gatekeeperReport.admitCount}</strong> · Entra com ressalva:{' '}
                <strong>{gatekeeperReport.caveatCount}</strong> · Fica de fora:{' '}
                <strong>{gatekeeperReport.quarantineCount}</strong> · QA/QC usáveis:{' '}
                <strong>{labQaqcReport.usableForComplianceCount}</strong> · Inconclusivos (LQ &gt; limite):{' '}
                <strong>{labQaqcReport.inconclusiveCount}</strong> · Rejeitados (R):{' '}
                <strong>{labQaqcReport.rejectedCount}</strong>
              </p>
              {gatekeeperReport.groupedRootCauses.length > 0 && (
                <ul style={{ margin: '0.4rem 0 0', paddingInlineStart: '1.1rem', fontSize: '0.8rem' }}>
                  {gatekeeperReport.groupedRootCauses.slice(0, 4).map((grp) => (
                    <li key={grp.groupKey}>
                      <strong>{grp.titlePtBr}</strong> ({grp.parameterKey}): {grp.occurrenceCount} registro(s)
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div class="panel-card" style={{ margin: 0 }}>
              <h3 class="panel-title" style={{ fontSize: '0.95rem' }}>
                Modelo Conceitual (CSM v{csmModel.csmVersion} · Grau {csmModel.confidenceGrade}) &amp; Prancha {plateSize}
              </h3>
              <p class="panel-subtitle">
                Fontes: <strong>{csmModel.sources.length}</strong> · Vias: <strong>{csmModel.pathways.length}</strong> · Receptores:{' '}
                <strong>{csmModel.receptors.length}</strong> · Ligações completas:{' '}
                <strong>{csmModel.completeLinkagesCount}</strong> · Série Log10:{' '}
                <strong>{campaignLogView.plottedObservationsCount}</strong> ponto(s) · Formato:{' '}
                <strong>{cartographicPlateArtifact.widthMm ?? 297}x{cartographicPlateArtifact.heightMm ?? 210} mm</strong>
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
                <label class="field" style={{ margin: 0, minWidth: '210px' }}>
                  <span style={{ fontSize: '0.75rem' }}>Tamanho da Prancha SVG</span>
                  <select
                    class="select-input"
                    data-ecbyts-select="cartographic-plate-size"
                    value={plateSize}
                    onChange={(e) => setPlateSize(e.currentTarget.value === 'A3' ? 'A3' : 'A4')}
                  >
                    <option value="A4">Prancha A4 (297x210 mm)</option>
                    <option value="A3">Prancha A3 (420x297 mm)</option>
                  </select>
                </label>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-ecbyts-action="download-cartographic-svg"
                  onClick={handleDownloadCartographicSvg}
                >
                  Baixar Prancha Cartográfica {plateSize} (.svg)
                </button>
              </div>
            </div>
          </div>

          <div class="split-grid-2">
            <img
              alt={`Prévia da prancha cartográfica ${plateSize} (${cartographicPlateArtifact.widthMm ?? 297}x${cartographicPlateArtifact.heightMm ?? 210} mm) com grade EPSG, norte e escala`}
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(cartographicPlateArtifact.content)}`}
              style={{
                width: '100%',
                background: '#ffffff',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-strong)',
              }}
            />
            <img
              alt="Diagrama vetorial Fonte para Via para Receptor do Modelo Conceitual"
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(csmModel.diagramSvg)}`}
              style={{
                width: '100%',
                background: '#ffffff',
                padding: '0.25rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-strong)',
              }}
            />
          </div>
        </div>
      </details>

      <details
        class="studio-collapsible-details"
        data-ecbyts-section="p1-enterprise-pro-suite"
      >
        <summary>
          <span>
            Suíte Corporativa Pro · Excel Auditável Aba Única, Power BI M, Provisão IAS 37 / ARO, Voxels &amp; Poços, GeoTIFF Zero-Clique, Proveniência IA (EU AI Act) &amp; Receitas
          </span>
          <span class="status-badge" data-status="compliant">
            Abrir Suíte Pro ▾
          </span>
        </summary>
        <div class="studio-collapsible-body">
          <ProEngineeringP0P1Panel
            snapshot={snapshot}
            {...(onApplySnapshot !== undefined ? { onApplySnapshot } : {})}
          />
        </div>
      </details>
    </main>
  );
}
