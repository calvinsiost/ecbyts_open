// AGPL-3.0-only - Clean-room Unified Project Consulting ERP, Cadastral Registry, Contracts, WBS/Gantt/EVA & Timesheet Panel.
// ZERO DOM window globals, ZERO Unicode pictographic emojis, ZERO em/en-dashes, ZERO node:*, ZERO any.

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import {
  BRAZILIAN_UF_CODES,
  GAC_LIFECYCLE_STAGES,
  GAC_STAGE_LABELS_PT_BR,
  aggregateTimesheetAndSyncEva,
  buildIntegratedSiteRegistry,
  buildSyntheticValidCnpjFromBase12,
  createDefaultConsultingErpDataset,
  formatIntegerCentsPtBr,
  serializeIntegratedErpDossierToJson,
  serializeIntegratedErpWbsToCsv,
  validateFiscalTaxIdentifier,
  validateIbgeMunicipalityCode,
  type ClientLegalEntity,
  type ComputedWbsTaskNode,
  type ConsultingContractRecord,
  type ConsultingOrganization,
  type ContractAddendumItem,
  type GacLifecycleStage,
  type ManagedSiteArea,
  type TaxJurisdictionKind,
  type TimesheetEntryInput,
  type WbsScheduleTaskInput,
} from '../domain/projectConsultingErpGovernanceEngine.ts';
import { CollapsibleSection } from './CollapsibleRegions.tsx';

export type ProjectErpSubToolId =
  | 'areas_cnpj'
  | 'contracts'
  | 'wbs_gantt_eva'
  | 'timesheet';

export interface ProjectManagementErpPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly initialSubTool?: 'areas_cnpj' | 'contracts' | 'wbs_gantt_eva' | 'timesheet';
}

const SUB_TOOL_TABS: readonly {
  readonly id: ProjectErpSubToolId;
  readonly labelPtBr: string;
}[] = Object.freeze([
  { id: 'areas_cnpj', labelPtBr: '1. Org, CNPJ, Município & Áreas' },
  { id: 'contracts', labelPtBr: '2. Contratos & Centros de Custo' },
  { id: 'wbs_gantt_eva', labelPtBr: '3. Cronograma Gantt, WBS & EVA' },
  { id: 'timesheet', labelPtBr: '4. Timesheet / Horas Técnicas' },
]);

function formatIndexPtBr(val: number | null): string {
  if (val === null || !Number.isFinite(val)) {
    return 'N/A';
  }
  return val.toFixed(2).replace('.', ',');
}

function formatPctPtBr(val: number | null): string {
  if (val === null || !Number.isFinite(val)) {
    return '0,00%';
  }
  return `${val.toFixed(2).replace('.', ',')}%`;
}

function parseStrictReaisToSafeCents(rawText: string): number | null {
  const cleaned = rawText.trim();
  if (cleaned.length === 0) return null;
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned;
  if (!/^[+-]?\d+(?:\.\d{1,4})?$/.test(normalized)) {
    return null;
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  const cents = Math.round(parsed * 100);
  return Number.isSafeInteger(cents) ? cents : null;
}

function isValidStrictIsoCalendarDate(rawIso: string): boolean {
  const trimmed = rawIso.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

function triggerCleanTextDownload(
  fileName: string,
  contentUtf8: string,
  mimeType: string,
): boolean {
  if (
    typeof globalThis.document === 'undefined' ||
    typeof globalThis.URL?.createObjectURL !== 'function'
  ) {
    return false;
  }
  const blobUrl = globalThis.URL.createObjectURL(
    new Blob([contentUtf8], { type: mimeType }),
  );
  try {
    const anchor = globalThis.document.createElement('a');
    anchor.href = blobUrl;
    anchor.download = fileName;
    anchor.rel = 'noopener';
    anchor.click();
    return true;
  } finally {
    globalThis.setTimeout(() => globalThis.URL.revokeObjectURL(blobUrl), 150);
  }
}

interface GanttChartProps {
  readonly tasks: readonly ComputedWbsTaskNode[];
  readonly totalDurationDays: number;
  readonly cutoffDay: number;
  readonly cutoffDateIso: string;
}

function WbsCpmGanttSvg({
  tasks,
  totalDurationDays,
  cutoffDay,
  cutoffDateIso,
}: GanttChartProps) {
  const safeSpanDays = Math.max(10, totalDurationDays);
  const leftLabelWidth = 250;
  const rightPadding = 28;
  const plotWidth = 520;
  const svgWidth = leftLabelWidth + plotWidth + rightPadding;
  const headerHeight = 38;
  const rowHeight = 36;
  const svgHeight = headerHeight + Math.max(1, tasks.length) * rowHeight + 24;

  const dayToX = (day: number): number =>
    leftLabelWidth + Math.round((Math.max(0, Math.min(safeSpanDays, day)) / safeSpanDays) * plotWidth);

  const tickStep = safeSpanDays <= 30 ? 5 : safeSpanDays <= 90 ? 10 : 20;
  const ticks: number[] = [];
  for (let d = 0; d <= safeSpanDays; d += tickStep) {
    ticks.push(d);
  }
  if (ticks[ticks.length - 1] !== safeSpanDays) {
    ticks.push(safeSpanDays);
  }

  const cutoffX = dayToX(cutoffDay);

  return (
    <div class="table-scroll" data-ecbyts-erp-gantt-wrap="true">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        width="100%"
        style={{ minWidth: '640px', maxHeight: '340px', display: 'block' }}
        role="img"
        aria-label="Gráfico Gantt CPM com destaque do Caminho Crítico em vermelho-coral e linha de corte EVA"
        data-ecbyts-erp-gantt-svg="true"
      >
        <rect
          x={0}
          y={0}
          width={svgWidth}
          height={svgHeight}
          rx={8}
          fill="var(--bg-surface-muted, #0e161d)"
          stroke="var(--border-subtle, #253646)"
        />

        {/* Gridlines and day axis ticks */}
        {ticks.map((dayVal) => {
          const xPos = dayToX(dayVal);
          return (
            <g key={`tick-${dayVal}`}>
              <line
                x1={xPos}
                y1={headerHeight - 6}
                x2={xPos}
                y2={svgHeight - 14}
                stroke="var(--border-subtle, #253646)"
                stroke-dasharray="3 3"
              />
              <text
                x={xPos}
                y={22}
                text-anchor="middle"
                font-size="11"
                fill="var(--text-muted, #93acc0)"
              >
                {`D${dayVal}`}
              </text>
            </g>
          );
        })}

        <text
          x={12}
          y={22}
          font-size="11"
          font-weight="600"
          fill="var(--text-secondary, #b9cdd9)"
        >
          Pacote WBS · Folga / Crítico
        </text>

        {/* Task rows */}
        {tasks.map((task, idx) => {
          const rowTop = headerHeight + idx * rowHeight;
          const barY = rowTop + 8;
          const barH = 18;
          const xEs = dayToX(task.ES);
          const xEf = Math.max(xEs + 6, dayToX(task.EF));
          const xLf = Math.max(xEf, dayToX(task.LF));
          const barWidth = Math.max(6, xEf - xEs);
          const progressWidth = Math.round(
            (barWidth * Math.max(0, Math.min(100, task.measuredPhysicalPct))) / 100,
          );

          const baseFill = task.isCriticalPath ? '#7a2828' : '#1b3f6b';
          const progressFill = task.isCriticalPath ? '#c85a5a' : '#24c4c2';
          const strokeColor = task.isCriticalPath ? '#f28b8b' : '#5ac8c8';
          const shortTitle =
            task.title.length > 27 ? `${task.title.slice(0, 26)}...` : task.title;

          return (
            <g
              key={task.taskId}
              data-ecbyts-gantt-bar={task.taskId}
              data-critical-path={task.isCriticalPath ? 'true' : 'false'}
            >
              {idx % 2 === 1 && (
                <rect
                  x={4}
                  y={rowTop}
                  width={svgWidth - 8}
                  height={rowHeight}
                  fill="rgba(90, 200, 200, 0.04)"
                />
              )}

              <text
                x={12 + task.depth * 10}
                y={rowTop + 21}
                font-size="11"
                font-weight={task.isCriticalPath ? '700' : '500'}
                fill={
                  task.isCriticalPath
                    ? 'var(--status-exceeded-text, #f2a2a2)'
                    : 'var(--text-primary, #eef6f8)'
                }
              >
                {`${task.wbsCode} ${shortTitle}`}
              </text>

              {/* Float whisker EF -> LF for non-critical tasks */}
              {task.totalFloatDays > 0 && xLf > xEf && (
                <g>
                  <line
                    x1={xEf}
                    y1={barY + barH / 2}
                    x2={xLf}
                    y2={barY + barH / 2}
                    stroke="#e8c46a"
                    stroke-width="2"
                    stroke-dasharray="4 2"
                  />
                  <line
                    x1={xLf}
                    y1={barY + 3}
                    x2={xLf}
                    y2={barY + barH - 3}
                    stroke="#e8c46a"
                    stroke-width="2"
                  />
                </g>
              )}

              {/* Scheduled bar ES -> EF */}
              <rect
                x={xEs}
                y={barY}
                width={barWidth}
                height={barH}
                rx={4}
                fill={baseFill}
                stroke={strokeColor}
                stroke-width={task.isCriticalPath ? 1.8 : 1.2}
              />

              {/* Physical progress fill */}
              {progressWidth > 0 && (
                <rect
                  x={xEs}
                  y={barY}
                  width={progressWidth}
                  height={barH}
                  rx={4}
                  fill={progressFill}
                />
              )}

              <text
                x={Math.min(svgWidth - 96, xEf + 6)}
                y={rowTop + 21}
                font-size="10"
                fill="var(--text-secondary, #b9cdd9)"
              >
                {task.isCriticalPath
                  ? `CRÍTICO · ${task.measuredPhysicalPct}%`
                  : `Folga ${task.totalFloatDays}d · ${task.measuredPhysicalPct}%`}
              </text>
            </g>
          );
        })}

        {/* Data Date / Cutoff vertical marker */}
        <line
          x1={cutoffX}
          y1={headerHeight - 8}
          x2={cutoffX}
          y2={svgHeight - 8}
          stroke="#e8c46a"
          stroke-width="2"
          stroke-dasharray="5 3"
        />
        <rect
          x={Math.max(leftLabelWidth, cutoffX - 58)}
          y={svgHeight - 20}
          width={116}
          height={16}
          rx={4}
          fill="#2b2000"
          stroke="#e8c46a"
        />
        <text
          x={Math.max(leftLabelWidth + 58, cutoffX)}
          y={svgHeight - 9}
          text-anchor="middle"
          font-size="10"
          font-weight="600"
          fill="#fae2a0"
        >
          {`Corte ${cutoffDateIso} (D${cutoffDay})`}
        </text>
      </svg>
    </div>
  );
}

export function ProjectManagementErpPanel({
  snapshot,
  initialSubTool = 'areas_cnpj',
}: ProjectManagementErpPanelProps) {
  const seed = useMemo(() => createDefaultConsultingErpDataset(snapshot), [snapshot.projectId]);

  const [activeSubTool, setActiveSubTool] = useState<ProjectErpSubToolId>(initialSubTool);
  useEffect(() => {
    setActiveSubTool(initialSubTool);
  }, [initialSubTool]);

  // State 1: Married Cadastral Hierarchy (Org -> Client CNPJ/TaxID -> Site IBGE/GAC)
  const [organization, setOrganization] = useState<ConsultingOrganization>(() => seed.organization);
  const [client, setClient] = useState<ClientLegalEntity>(() => seed.client);
  const [siteArea, setSiteArea] = useState<ManagedSiteArea>(() => seed.siteArea);

  // State 2: Consulting Contract & Addenda
  const [contract, setContract] = useState<ConsultingContractRecord>(() => seed.contract);
  const [newAddCode, setNewAddCode] = useState<string>('TA-02');
  const [newAddDesc, setNewAddDesc] = useState<string>(
    'Escopo complementar de ensaio piloto de oxidação química in situ (ISCO)',
  );
  const [newAddReais, setNewAddReais] = useState<string>('32000');
  const [newAddHours, setNewAddHours] = useState<string>('50');

  // State 3: WBS + CPM + Cutoff Date
  const [cutoffDateIso, setCutoffDateIso] = useState<string>(() => seed.wbsInput.cutoffDateIso);
  const [wbsTasks, setWbsTasks] = useState<readonly WbsScheduleTaskInput[]>(
    () => seed.wbsInput.tasks,
  );

  // State 4: Timesheet Entries
  const [timesheetEntries, setTimesheetEntries] = useState<readonly TimesheetEntryInput[]>(
    () => seed.timesheetEntries,
  );
  const [tsProfName, setTsProfName] = useState<string>('Dra. Helena Prado [SINTETICO]');
  const [tsProfRole, setTsProfRole] = useState<string>(
    'RT Hidrogeóloga · CREA-SP 5060000111-SINT',
  );
  const [tsTaskId, setTsTaskId] = useState<string>('wbs-4');
  const [tsWorkDate, setTsWorkDate] = useState<string>('2026-02-04');
  const [tsHours, setTsHours] = useState<string>('8');
  const [tsHourlyReais, setTsHourlyReais] = useState<string>('220');
  const [tsBillable, setTsBillable] = useState<boolean>(true);
  const [tsSummary, setTsSummary] = useState<string>(
    'Revisão de sensibilidade hidrogeológica e memorial de cálculo EVA',
  );

  // Collapsible secondary blocks & export feedback
  const [openAccordion, setOpenAccordion] = useState<string>('primary');
  const [exportStatusMsg, setExportStatusMsg] = useState<string>('');

  // Re-anchor projectId if user switches active snapshot
  useEffect(() => {
    const freshSeed = createDefaultConsultingErpDataset(snapshot);
    setOrganization(freshSeed.organization);
    setClient(freshSeed.client);
    setSiteArea(freshSeed.siteArea);
    setContract(freshSeed.contract);
    setCutoffDateIso(freshSeed.wbsInput.cutoffDateIso);
    setWbsTasks(freshSeed.wbsInput.tasks);
    setTimesheetEntries(freshSeed.timesheetEntries);
  }, [snapshot.projectId]);

  const registryOutcome = useMemo(() => {
    try {
      const report = buildIntegratedSiteRegistry({
        organizations: [organization],
        clients: [client],
        siteAreas: [siteArea],
        snapshot,
      });
      return { ok: true as const, report, errorMsg: null };
    } catch (err: unknown) {
      const fallback = buildIntegratedSiteRegistry({
        organizations: [seed.organization],
        clients: [seed.client],
        siteAreas: [seed.siteArea],
        snapshot,
      });
      const detail =
        err instanceof Error ? err.message : 'Dados cadastrais inválidos.';
      return {
        ok: false as const,
        report: fallback,
        errorMsg: `Aviso recuperável no cadastro: ${detail}`,
      };
    }
  }, [organization, client, siteArea, snapshot, seed]);

  const registryReport = registryOutcome.report;

  const clientTaxCheck = useMemo(
    () =>
      validateFiscalTaxIdentifier(
        client.taxJurisdiction,
        client.cnpjOrTaxId,
        client.countryIso2,
      ),
    [client.taxJurisdiction, client.cnpjOrTaxId, client.countryIso2],
  );

  const ibgeCheck = useMemo(
    () => validateIbgeMunicipalityCode(siteArea.ibgeMunicipalityCode, siteArea.uf),
    [siteArea.ibgeMunicipalityCode, siteArea.uf],
  );

  const fallbackSyncReport = useMemo(
    () =>
      aggregateTimesheetAndSyncEva({
        entries: seed.timesheetEntries,
        wbsInput: seed.wbsInput,
        contract: seed.contract,
        conditions: snapshot.conditions,
        referenceIso: seed.wbsInput.cutoffDateIso,
      }),
    [seed, snapshot.conditions],
  );

  const syncOutcome = useMemo(() => {
    try {
      const report = aggregateTimesheetAndSyncEva({
        entries: timesheetEntries,
        wbsInput: {
          projectStartIso: seed.wbsInput.projectStartIso,
          cutoffDateIso,
          tasks: wbsTasks,
        },
        contract,
        conditions: snapshot.conditions,
        referenceIso: cutoffDateIso,
      });
      return { ok: true as const, report, errorMsg: null };
    } catch (err: unknown) {
      const detail =
        err instanceof Error
          ? err.message
          : 'Parâmetros fora do intervalo seguro no cálculo ERP/EVA.';
      return {
        ok: false as const,
        report: fallbackSyncReport,
        errorMsg: `Aviso recuperável no cálculo ERP/EVA: ${detail}`,
      };
    }
  }, [
    timesheetEntries,
    seed.wbsInput.projectStartIso,
    cutoffDateIso,
    wbsTasks,
    contract,
    snapshot.conditions,
    fallbackSyncReport,
  ]);

  const syncReport = syncOutcome.report;
  const recoverableCalcWarning = syncOutcome.errorMsg ?? registryOutcome.errorMsg;

  const contractHealth = syncReport.syncedContractHealth;
  const wbsEva = syncReport.syncedWbsEva;
  const eva = wbsEva.eva;

  function handleRestoreValidSeedState(): void {
    setOrganization(seed.organization);
    setClient(seed.client);
    setSiteArea(seed.siteArea);
    setContract(seed.contract);
    setCutoffDateIso(seed.wbsInput.cutoffDateIso);
    setWbsTasks(seed.wbsInput.tasks);
    setTimesheetEntries(seed.timesheetEntries);
    setExportStatusMsg('Estado padrão íntegro restaurado com sucesso.');
  }

  function handleExportCsv(): void {
    const csv = serializeIntegratedErpWbsToCsv(registryReport, syncReport);
    const downloaded = triggerCleanTextDownload(
      `ecbyts-erp-wbs-eva-${snapshot.projectId}.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
    setExportStatusMsg(
      downloaded
        ? `CSV exportado (${wbsEva.tasks.length} pacotes WBS · fechamento contábil exato).`
        : `CSV gerado em memória (${csv.length} bytes).`,
    );
  }

  function handleExportJson(): void {
    const json = serializeIntegratedErpDossierToJson(registryReport, syncReport);
    const downloaded = triggerCleanTextDownload(
      `ecbyts-erp-dossie-${snapshot.projectId}.json`,
      json,
      'application/json;charset=utf-8',
    );
    setExportStatusMsg(
      downloaded
        ? `JSON completo exportado (${syncReport.entries.length} lançamentos de horas).`
        : `JSON gerado em memória (${json.length} bytes).`,
    );
  }

  function handleAddContractAddendum(ev: Event): void {
    ev.preventDefault();
    const deltaCents = parseStrictReaisToSafeCents(newAddReais);
    const deltaHours = Number(newAddHours.trim().replace(',', '.'));
    if (
      deltaCents === null ||
      !Number.isSafeInteger(deltaCents) ||
      !Number.isFinite(deltaHours)
    ) {
      setExportStatusMsg(
        'Valor do aditivo ou variação de horas inválido: informe números seguros.',
      );
      return;
    }
    if (newAddCode.trim().length < 2 || (deltaCents === 0 && deltaHours === 0)) {
      setExportStatusMsg('Informe código do aditivo e variação não nula de valor ou horas.');
      return;
    }
    const projectedContractCents = contractHealth.effectiveContractValueCents + deltaCents;
    if (!Number.isSafeInteger(projectedContractCents) || projectedContractCents < 0) {
      setExportStatusMsg(
        'Aditivo rejeitado: o valor efetivo acumulado do contrato não pode ficar negativo nem exceder inteiro seguro.',
      );
      return;
    }
    if (contractHealth.effectiveTechnicalHoursCap + deltaHours < 0) {
      setExportStatusMsg(
        'Aditivo rejeitado: o teto acumulado de horas técnicas não pode ficar negativo.',
      );
      return;
    }
    const approvedIso = isValidStrictIsoCalendarDate(cutoffDateIso)
      ? cutoffDateIso.trim()
      : seed.wbsInput.cutoffDateIso;
    const nextAddendum: ContractAddendumItem = {
      addendumId: `add-${contract.addenda.length + 1}-${Date.now()}`,
      code: newAddCode.trim(),
      description: newAddDesc.trim() || 'Aditivo contratual de escopo técnico',
      approvedAtIso: approvedIso,
      deltaValueCents: deltaCents,
      deltaTechnicalHours: deltaHours,
    };
    setContract((prev) => ({
      ...prev,
      addenda: [...prev.addenda, nextAddendum],
    }));
    setNewAddCode(`TA-0${contract.addenda.length + 2}`);
    setExportStatusMsg(`Aditivo ${nextAddendum.code} incorporado ao contrato e teto técnico.`);
  }

  function handleTaskPhysicalPctChange(taskId: string, rawPct: string): void {
    const num = Math.max(0, Math.min(100, Number(rawPct.replace(',', '.')) || 0));
    setWbsTasks((prev) =>
      prev.map((t) => (t.taskId === taskId ? { ...t, measuredPhysicalPct: num } : t)),
    );
  }

  function handleAddTimesheetEntry(ev: Event): void {
    ev.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tsWorkDate.trim()) || !isValidStrictIsoCalendarDate(tsWorkDate)) {
      setExportStatusMsg(
        'Data do apontamento inválida: informe uma data real no formato YYYY-MM-DD.',
      );
      return;
    }
    const hours = Number(tsHours.trim().replace(',', '.'));
    const hourlyCostCents = parseStrictReaisToSafeCents(tsHourlyReais);
    if (
      !Number.isFinite(hours) ||
      hours <= 0 ||
      hours > 1_000 ||
      hourlyCostCents === null ||
      !Number.isSafeInteger(hourlyCostCents) ||
      hourlyCostCents <= 0
    ) {
      setExportStatusMsg(
        'Informe horas válidas (0 < h <= 1000) e custo-hora positivo seguro.',
      );
      return;
    }
    const entry: TimesheetEntryInput = {
      entryId: `ts-${timesheetEntries.length + 1}-${Date.now()}`,
      professionalId: `prof-${tsProfName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'rt'}`,
      professionalName: tsProfName.trim() || 'Profissional Técnico [SINTETICO]',
      roleOrCouncilPtBr: tsProfRole.trim() || 'Engenharia / RT [SINTETICO]',
      wbsTaskId: tsTaskId,
      workDateIso: tsWorkDate.trim(),
      hoursWorked: hours,
      billable: tsBillable,
      hourlyCostCents,
      activitySummaryPtBr: tsSummary.trim() || 'Apontamento técnico em pacote WBS',
    };
    setTimesheetEntries((prev) => [...prev, entry]);
    setExportStatusMsg(
      `Apontamento de ${hours}h registrado em ${tsTaskId} e sincronizado no AC da WBS e margem do contrato.`,
    );
  }

  const cpiGood = eva.cpi === null || eva.cpi >= 1;
  const spiGood = eva.spi === null || eva.spi >= 1;

  return (
    <section
      class="panel-card"
      data-ecbyts-panel="project-management-erp-workbench"
      aria-label="Bancada Unificada de Gestão de Projetos, Cadastro CNPJ/IBGE, Contratos, WBS/Gantt/EVA e Timesheet"
    >
      {/* Header + Export Actions */}
      <div class="panel-header">
        <div>
          <h2 class="panel-title">
            ERP de Engenharia &amp; Consultoria · Cadastro, Contratos, WBS/EVA e Timesheet
          </h2>
          <p class="panel-subtitle">
            Fechamento contábil em centavos inteiros (zero ponto flutuante) · Dados cadastrais de
            demonstração marcados como [EXEMPLO SINTETICO - ZERO PII]
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="export-erp-csv"
            onClick={handleExportCsv}
          >
            Exportar CSV
          </button>
          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="export-erp-json"
            onClick={handleExportJson}
          >
            Exportar JSON
          </button>
        </div>
      </div>

      {/* Live Marriage Top Strip: Org -> CNPJ -> Área/Processo -> Contrato -> WBS -> Horas -> CPI/SPI */}
      <div
        class="messenger-unified-card"
        data-ecbyts-erp-lineage-bar="true"
        style={{
          display: 'flex',
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.25rem 0.45rem',
          marginBottom: '0.65rem',
          padding: '0.45rem 0.75rem',
          fontSize: 'var(--text-xs, 0.76rem)',
          lineHeight: 1.35,
        }}
      >
        <strong>Casamento Vivo Ponta a Ponta: </strong>
        <span>
          <strong>Org:</strong> {organization.tradeName}
        </span>
        {' -> '}
        <span>
          <strong>CNPJ/Tax ID:</strong> {clientTaxCheck.displayCode}{' '}
          ({clientTaxCheck.valid ? 'Módulo-11 OK' : 'Inválido'})
        </span>
        {' -> '}
        <span>
          <strong>Área/Processo:</strong> {siteArea.municipalityName}/{siteArea.uf} (IBGE{' '}
          {siteArea.ibgeMunicipalityCode}) · {siteArea.administrativeProcessNumber} ·{' '}
          {GAC_STAGE_LABELS_PT_BR[siteArea.gacStage]}
        </span>
        {' -> '}
        <span>
          <strong>Contrato:</strong> {contractHealth.contractCode} (
          {formatIntegerCentsPtBr(contractHealth.effectiveContractValueCents)} · Margem{' '}
          {formatPctPtBr(contractHealth.grossMarginPct)})
        </span>
        {' -> '}
        <span>
          <strong>WBS:</strong> {wbsEva.workPackageCount} pacotes ({wbsEva.projectDurationDays}d ·{' '}
          {wbsEva.criticalPathTaskIds.length} críticos)
        </span>
        {' -> '}
        <span>
          <strong>Horas:</strong> {syncReport.totals.totalHours.toFixed(1).replace('.', ',')}h /{' '}
          {contractHealth.effectiveTechnicalHoursCap}h
        </span>
        {' -> '}
        <span>
          <strong>CPI/SPI:</strong> CPI {formatIndexPtBr(eva.cpi)} · SPI {formatIndexPtBr(eva.spi)}
        </span>
      </div>

      {recoverableCalcWarning !== null && (
        <div
          role="alert"
          data-ecbyts-erp-recoverable-warning="true"
          class="alert-banner alert-banner-warn"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <span>{recoverableCalcWarning}</span>
          <button
            type="button"
            class="btn btn-sm"
            onClick={handleRestoreValidSeedState}
          >
            Restaurar Estado Válido
          </button>
        </div>
      )}

      {exportStatusMsg.length > 0 && (
        <div role="status" aria-live="polite" class="alert-banner alert-banner-ok">
          {exportStatusMsg}
        </div>
      )}

      {/* 4 Integrated Sub-Tabs */}
      <div
        role="tablist"
        aria-label="Sub-abas de Gestão Integrada de Projetos e ERP"
        style={{
          display: 'flex',
          gap: '0.5rem',
          flexWrap: 'wrap',
          marginBottom: '0.85rem',
        }}
      >
        {SUB_TOOL_TABS.map((tab) => {
          const selected = activeSubTool === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected ? 'true' : 'false'}
              class={selected ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-erp-subtab={tab.id}
              onClick={() => setActiveSubTool(tab.id)}
            >
              {tab.labelPtBr}
            </button>
          );
        })}
      </div>

      {/* =====================================================================
          SUB-TAB 1: ORG, CNPJ, MUNICIPIO & AREAS
         ===================================================================== */}
      {activeSubTool === 'areas_cnpj' && (
        <div data-ecbyts-erp-view="areas_cnpj">
          <CollapsibleSection
            sectionId="erp-cadastral-hierarchy"
            titlePtBr="Hierarquia Cadastral: Organização -> Cliente PJ (CNPJ / Tax ID) -> Área GAC (IBGE + Processo)"
            summaryPtBr={`${organization.tradeName} -> ${clientTaxCheck.displayCode} -> ${siteArea.municipalityName}/${siteArea.uf} (${GAC_STAGE_LABELS_PT_BR[siteArea.gacStage]})`}
            badgePtBr={registryReport.allValid ? 'Cadastro Íntegro' : 'Revisar Campos'}
            badgeTone={registryReport.allValid ? 'ok' : 'warn'}
            expanded={openAccordion === 'primary'}
            onToggle={() =>
              setOpenAccordion((prev) => (prev === 'primary' ? 'none' : 'primary'))
            }
          >
            <div class="form-grid">
              <label class="control-field">
                <span class="control-label">Organização Consultora ( Sintético )</span>
                <input
                  class="text-input"
                  value={organization.tradeName}
                  onInput={(e) =>
                    setOrganization((p) => ({ ...p, tradeName: e.currentTarget.value }))
                  }
                />
              </label>

              <label class="control-field">
                <span class="control-label">Jurisdição Fiscal do Cliente</span>
                <select
                  class="text-input"
                  value={client.taxJurisdiction}
                  onChange={(e) => {
                    const nextJur = e.currentTarget.value as TaxJurisdictionKind;
                    setClient((p) => ({
                      ...p,
                      taxJurisdiction: nextJur,
                      countryIso2: nextJur === 'BR_CNPJ' ? 'BR' : 'DE',
                      cnpjOrTaxId:
                        nextJur === 'BR_CNPJ'
                          ? buildSyntheticValidCnpjFromBase12('123456780001')
                          : 'DE123456789',
                    }));
                  }}
                >
                  <option value="BR_CNPJ">Brasil · CNPJ 14 dígitos (Módulo-11)</option>
                  <option value="INTL_TAX_ID">Internacional · Tax ID / VAT / EIN</option>
                </select>
              </label>

              <label class="control-field">
                <span class="control-label">
                  {client.taxJurisdiction === 'BR_CNPJ'
                    ? 'CNPJ do Cliente [EXEMPLO SINTETICO]'
                    : 'Tax ID / VAT / EIN Internacional [SINTETICO]'}
                </span>
                <input
                  class="text-input"
                  data-ecbyts-input="client-tax-id"
                  value={client.cnpjOrTaxId}
                  onInput={(e) =>
                    setClient((p) => ({ ...p, cnpjOrTaxId: e.currentTarget.value }))
                  }
                />
                <span class="kpi-meta">
                  {clientTaxCheck.valid
                    ? `Válido (${clientTaxCheck.displayCode})`
                    : `Inválido: ${clientTaxCheck.failureReason ?? 'verificar dígitos'}`}
                </span>
              </label>

              {client.taxJurisdiction === 'INTL_TAX_ID' && (
                <label class="control-field">
                  <span class="control-label">País ISO-2 (ex.: US, DE, CL)</span>
                  <input
                    class="text-input"
                    maxLength={2}
                    value={client.countryIso2}
                    onInput={(e) =>
                      setClient((p) => ({
                        ...p,
                        countryIso2: e.currentTarget.value.toUpperCase(),
                      }))
                    }
                  />
                </label>
              )}

              <label class="control-field">
                <span class="control-label">Razão Social Cliente [EXEMPLO SINTETICO]</span>
                <input
                  class="text-input"
                  value={client.legalName}
                  onInput={(e) =>
                    setClient((p) => ({ ...p, legalName: e.currentTarget.value }))
                  }
                />
              </label>

              <label class="control-field">
                <span class="control-label">Código IBGE do Município (7 dígitos)</span>
                <input
                  class="text-input"
                  data-ecbyts-input="ibge-code"
                  value={siteArea.ibgeMunicipalityCode}
                  onInput={(e) =>
                    setSiteArea((p) => ({ ...p, ibgeMunicipalityCode: e.currentTarget.value }))
                  }
                />
                <span class="kpi-meta">
                  {ibgeCheck.valid
                    ? `IBGE válido · UF derivada: ${ibgeCheck.ufCode}`
                    : `IBGE inválido: ${ibgeCheck.failureReason ?? 'verificar 7 dígitos'}`}
                </span>
              </label>

              <label class="control-field">
                <span class="control-label">Município e UF</span>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <input
                    class="text-input"
                    value={siteArea.municipalityName}
                    onInput={(e) =>
                      setSiteArea((p) => ({ ...p, municipalityName: e.currentTarget.value }))
                    }
                  />
                  <select
                    class="text-input"
                    style={{ maxWidth: '5.5rem' }}
                    value={siteArea.uf}
                    onChange={(e) =>
                      setSiteArea((p) => ({ ...p, uf: e.currentTarget.value }))
                    }
                  >
                    {BRAZILIAN_UF_CODES.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf}
                      </option>
                    ))}
                  </select>
                </div>
              </label>

              <label class="control-field">
                <span class="control-label">Órgão Ambiental Licenciador</span>
                <input
                  class="text-input"
                  value={siteArea.licensingAuthority}
                  onInput={(e) =>
                    setSiteArea((p) => ({ ...p, licensingAuthority: e.currentTarget.value }))
                  }
                />
              </label>

              <label class="control-field">
                <span class="control-label">Número do Processo Administrativo</span>
                <input
                  class="text-input"
                  value={siteArea.administrativeProcessNumber}
                  onInput={(e) =>
                    setSiteArea((p) => ({
                      ...p,
                      administrativeProcessNumber: e.currentTarget.value,
                    }))
                  }
                />
              </label>

              <label class="control-field">
                <span class="control-label">Etapa do Gerenciamento de Áreas Contaminadas (GAC)</span>
                <select
                  class="text-input"
                  data-ecbyts-input="gac-stage"
                  value={siteArea.gacStage}
                  onChange={(e) =>
                    setSiteArea((p) => ({
                      ...p,
                      gacStage: e.currentTarget.value as GacLifecycleStage,
                    }))
                  }
                >
                  {GAC_LIFECYCLE_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {GAC_STAGE_LABELS_PT_BR[stage]}
                    </option>
                  ))}
                </select>
              </label>

              <div class="control-field">
                <span class="control-label">Vínculo Direto com Gêmeo Digital 3D</span>
                <div class="kpi-meta">
                  <strong>projectId:</strong> {siteArea.projectId} ·{' '}
                  <strong>CRS:</strong> EPSG:{siteArea.coordinates.crsEpsg} ·{' '}
                  <strong>Lat/Lon:</strong> {siteArea.coordinates.latitudeDeg.toFixed(4)},{' '}
                  {siteArea.coordinates.longitudeDeg.toFixed(4)}
                </div>
              </div>
            </div>

            {registryReport.diagnostics.length > 0 && (
              <div class="alert-banner alert-banner-warn" style={{ marginTop: '0.75rem' }}>
                <div>
                  <strong>Diagnósticos Cadastrais:</strong>
                  {registryReport.diagnostics.map((d, i) => (
                    <div key={`${d.code}-${i}`} class="kpi-meta">
                      • [{d.code}] {d.messagePtBr}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CollapsibleSection>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 2: CONTRATOS & CENTROS DE CUSTO
         ===================================================================== */}
      {activeSubTool === 'contracts' && (
        <div data-ecbyts-erp-view="contracts">
          <div class="messenger-dre-kpi-strip" style={{ marginBottom: '0.75rem' }}>
            <div class="messenger-mini-kpi">
              <span>Valor Efetivo (Base + Aditivos)</span>
              <strong>{formatIntegerCentsPtBr(contractHealth.effectiveContractValueCents)}</strong>
              <span class="kpi-meta">
                Base {formatIntegerCentsPtBr(contractHealth.baseContractValueCents)} ·{' '}
                {contractHealth.approvedAddendaCount} aditivo(s)
              </span>
            </div>
            <div class="messenger-mini-kpi">
              <span>Retenção Contratual ({(contractHealth.retentionRateBps / 100).toFixed(2).replace('.', ',')}%)</span>
              <strong>{formatIntegerCentsPtBr(contractHealth.retentionHeldCents)}</strong>
              <span class="kpi-meta">
                Líquido recebível: {formatIntegerCentsPtBr(contractHealth.netReceivableAfterRetentionCents)}
              </span>
            </div>
            <div class="messenger-mini-kpi">
              <span>Teto de Horas Técnicas ({contractHealth.costCenterCode})</span>
              <strong>
                {contractHealth.consumedTechnicalHours.toFixed(1).replace('.', ',')}h /{' '}
                {contractHealth.effectiveTechnicalHoursCap}h
              </strong>
              <span class="kpi-meta">
                Uso: {formatPctPtBr(contractHealth.hoursUtilizationPct)}
              </span>
            </div>
            <div class="messenger-mini-kpi">
              <span>Margem Bruta Real (Contrato - AC)</span>
              <strong>{formatIntegerCentsPtBr(contractHealth.grossMarginCents)}</strong>
              <span class="kpi-meta">
                Margem: {formatPctPtBr(contractHealth.grossMarginPct)} · Status:{' '}
                {contractHealth.healthStatus}
              </span>
            </div>
          </div>

          {contractHealth.alerts.length > 0 && (
            <div
              class={
                contractHealth.scopeOverrunAlert
                  ? 'alert-banner alert-banner-danger'
                  : 'alert-banner alert-banner-warn'
              }
              data-ecbyts-contract-scope-alerts="true"
              style={{ marginBottom: '0.75rem' }}
            >
              <div>
                <strong>Alertas de Escopo, Teto de Horas e Condicionantes:</strong>
                {contractHealth.alerts.map((al, i) => (
                  <div key={`${al.code}-${i}`} class="kpi-meta">
                    • [{al.code}] {al.messagePtBr}
                  </div>
                ))}
              </div>
            </div>
          )}

          <CollapsibleSection
            sectionId="erp-contract-deliverables"
            titlePtBr="Entregáveis Contratuais Vinculados a Condicionantes (LicenseConditionItem) & Aditivos"
            summaryPtBr={`${contractHealth.deliverables.length} entregáveis · ${contractHealth.linkedConditionsCount} condicionantes vinculadas`}
            badgePtBr={contractHealth.scopeOverrunAlert ? 'Estouro de Escopo' : 'Escopo Controlado'}
            badgeTone={contractHealth.scopeOverrunAlert ? 'warn' : 'ok'}
            expanded={openAccordion === 'primary'}
            onToggle={() =>
              setOpenAccordion((prev) => (prev === 'primary' ? 'none' : 'primary'))
            }
          >
            <div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Entregável Contratual</th>
                    <th>Valor Alocado</th>
                    <th>Condicionantes Vinculadas</th>
                    <th>GUT Máx.</th>
                    <th>Avanço / Aceite</th>
                  </tr>
                </thead>
                <tbody>
                  {contractHealth.deliverables.map((del) => (
                    <tr key={del.deliverableId}>
                      <td class="mono-cell">{del.code}</td>
                      <td>{del.title}</td>
                      <td class="mono-cell">{formatIntegerCentsPtBr(del.allocatedValueCents)}</td>
                      <td>
                        {del.linkedConditionCodes.length > 0
                          ? del.linkedConditionCodes.join(', ')
                          : 'Sem condicionante'}
                      </td>
                      <td class="mono-cell">{del.maxGutScore || '-'}</td>
                      <td>
                        {del.acceptedByClient
                          ? 'Aceito (100%)'
                          : `${del.effectiveCompletionPct.toFixed(0)}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <details style={{ marginTop: '0.85rem' }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                Registrar Novo Termo Aditivo ou Ajustar Teto Contratual
              </summary>
              <form
                class="form-grid"
                style={{ marginTop: '0.65rem' }}
                onSubmit={handleAddContractAddendum}
              >
                <label class="control-field">
                  <span class="control-label">Código do Aditivo</span>
                  <input
                    class="text-input"
                    value={newAddCode}
                    onInput={(e) => setNewAddCode(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Acréscimo de Valor (R$)</span>
                  <input
                    class="text-input"
                    value={newAddReais}
                    onInput={(e) => setNewAddReais(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Horas Técnicas Adicionais (h)</span>
                  <input
                    class="text-input"
                    value={newAddHours}
                    onInput={(e) => setNewAddHours(e.currentTarget.value)}
                  />
                </label>
                <label class="control-field">
                  <span class="control-label">Justificativa Técnica</span>
                  <input
                    class="text-input"
                    value={newAddDesc}
                    onInput={(e) => setNewAddDesc(e.currentTarget.value)}
                  />
                </label>
                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <button type="submit" class="btn btn-primary btn-sm">
                    Incorporar Aditivo
                  </button>
                </div>
              </form>
            </details>
          </CollapsibleSection>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 3: CRONOGRAMA GANTT, WBS & EVA (PMBOK)
         ===================================================================== */}
      {activeSubTool === 'wbs_gantt_eva' && (
        <div data-ecbyts-erp-view="wbs_gantt_eva">
          {/* PMBOK EVA KPI Strip */}
          <div
            class="messenger-dre-kpi-strip"
            data-ecbyts-eva-kpi-strip="true"
            style={{ marginBottom: '0.75rem' }}
          >
            <div class="messenger-mini-kpi">
              <span>PV (Valor Planejado no Corte)</span>
              <strong>{formatIntegerCentsPtBr(eva.pvCents)}</strong>
              <span class="kpi-meta">BAC total: {formatIntegerCentsPtBr(eva.bacCents)}</span>
            </div>
            <div class="messenger-mini-kpi">
              <span>EV (Valor Agregado Medido)</span>
              <strong>{formatIntegerCentsPtBr(eva.evCents)}</strong>
              <span class="kpi-meta">
                Avanço físico ponderado: {formatPctPtBr(eva.physicalProgressWeightedPct)}
              </span>
            </div>
            <div class="messenger-mini-kpi">
              <span>AC (Custo Real Sincronizado)</span>
              <strong>{formatIntegerCentsPtBr(eva.acCents)}</strong>
              <span class="kpi-meta">
                CV: {formatIntegerCentsPtBr(eva.cvCents)} · SV:{' '}
                {formatIntegerCentsPtBr(eva.svCents)}
              </span>
            </div>
            <div class="messenger-mini-kpi">
              <span>Índices PMBOK (CPI &amp; SPI)</span>
              <strong
                style={{
                  color:
                    cpiGood && spiGood
                      ? 'var(--status-compliant-text, #7be8c2)'
                      : 'var(--status-exceeded-text, #f2a2a2)',
                }}
              >
                CPI {formatIndexPtBr(eva.cpi)} · SPI {formatIndexPtBr(eva.spi)}
              </strong>
              <span class="kpi-meta">
                EAC: {formatIntegerCentsPtBr(eva.eacCents)} · ETC:{' '}
                {formatIntegerCentsPtBr(eva.etcCents)} · VAC:{' '}
                {formatIntegerCentsPtBr(eva.vacCents)}
              </span>
            </div>
          </div>

          <CollapsibleSection
            sectionId="erp-gantt-cpm-chart"
            titlePtBr="Gráfico Gantt SVG · Método do Caminho Crítico (CPM) em Vermelho/Coral"
            summaryPtBr={`Duração ${wbsEva.projectDurationDays} dias (${wbsEva.projectStartIso} a ${wbsEva.projectFinishIso}) · ${wbsEva.criticalPathTaskIds.length} tarefas críticas`}
            badgePtBr={`CPI ${formatIndexPtBr(eva.cpi)} · SPI ${formatIndexPtBr(eva.spi)}`}
            badgeTone={cpiGood && spiGood ? 'ok' : 'warn'}
            expanded={openAccordion === 'primary'}
            onToggle={() =>
              setOpenAccordion((prev) => (prev === 'primary' ? 'none' : 'primary'))
            }
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                flexWrap: 'wrap',
                marginBottom: '0.6rem',
              }}
            >
              <span class="kpi-meta">
                Barras vermelhas/coral indicam folga zero (Caminho Crítico `totalFloatDays = 0`).
                Traço pontilhado dourado indica folga disponível (`EF..LF`).
              </span>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span class="kpi-meta">Data de Corte EVA:</span>
                <input
                  type="date"
                  class="text-input"
                  style={{ maxWidth: '10.5rem' }}
                  value={cutoffDateIso}
                  onInput={(e) => {
                    if (/^\d{4}-\d{2}-\d{2}$/.test(e.currentTarget.value)) {
                      setCutoffDateIso(e.currentTarget.value);
                    }
                  }}
                />
              </label>
            </div>

            <WbsCpmGanttSvg
              tasks={wbsEva.tasks}
              totalDurationDays={wbsEva.projectDurationDays}
              cutoffDay={wbsEva.cutoffDay}
              cutoffDateIso={wbsEva.cutoffDateIso}
            />

            <details style={{ marginTop: '0.85rem' }} open>
              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                Tabela Analítica EAP / WBS · Forward/Backward Pass (ES/EF/LS/LF) e Medição Física
              </summary>
              <div class="table-scroll" style={{ marginTop: '0.5rem' }}>
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>WBS</th>
                      <th>Pacote de Trabalho</th>
                      <th>ES..EF (LS..LF)</th>
                      <th>Folga</th>
                      <th>BAC</th>
                      <th>Avanço %</th>
                      <th>PV</th>
                      <th>EV</th>
                      <th>AC</th>
                      <th>CPI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {wbsEva.tasks.map((task) => (
                      <tr key={task.taskId}>
                        <td class="mono-cell">
                          <strong>{task.wbsCode}</strong>
                        </td>
                        <td>
                          <div>{task.title}</div>
                          <div class="kpi-meta">
                            {task.isCriticalPath ? 'Caminho Crítico' : 'Folga disponível'} ·{' '}
                            {task.responsibleRolePtBr}
                          </div>
                        </td>
                        <td class="mono-cell">
                          {`D${task.ES}..D${task.EF} (D${task.LS}..D${task.LF})`}
                        </td>
                        <td class="mono-cell">{`${task.totalFloatDays}d`}</td>
                        <td class="mono-cell">
                          {formatIntegerCentsPtBr(task.plannedBudgetBacCents)}
                        </td>
                        <td>
                          {task.isSummaryGroup ? (
                            <span>{`${task.measuredPhysicalPct.toFixed(0)}%`}</span>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={5}
                              class="text-input"
                              style={{ width: '4.6rem' }}
                              aria-label={`Avanço físico ${task.wbsCode}`}
                              value={task.measuredPhysicalPct}
                              onInput={(e) =>
                                handleTaskPhysicalPctChange(task.taskId, e.currentTarget.value)
                              }
                            />
                          )}
                        </td>
                        <td class="mono-cell">{formatIntegerCentsPtBr(task.pvCents)}</td>
                        <td class="mono-cell">{formatIntegerCentsPtBr(task.evCents)}</td>
                        <td class="mono-cell">{formatIntegerCentsPtBr(task.acCents)}</td>
                        <td class="mono-cell">{formatIndexPtBr(task.taskCpi)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </CollapsibleSection>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 4: TIMESHEET / HORAS TECNICAS -> RECONCILIACAO EVA + CONTRATO
         ===================================================================== */}
      {activeSubTool === 'timesheet' && (
        <div data-ecbyts-erp-view="timesheet">
          <div class="messenger-dre-kpi-strip" style={{ marginBottom: '0.75rem' }}>
            <div class="messenger-mini-kpi">
              <span>Horas Apontadas (Faturáveis vs Internas)</span>
              <strong>
                {syncReport.totals.billableHours.toFixed(1).replace('.', ',')}h fat. ·{' '}
                {syncReport.totals.nonBillableHours.toFixed(1).replace('.', ',')}h não-fat.
              </strong>
              <span class="kpi-meta">
                Utilização faturável: {formatPctPtBr(syncReport.totals.billableUtilizationPct)}
              </span>
            </div>
            <div class="messenger-mini-kpi">
              <span>Custo Técnico Timesheet (Labor AC)</span>
              <strong>{formatIntegerCentsPtBr(syncReport.totals.totalTimesheetCostCents)}</strong>
              <span class="kpi-meta">
                {syncReport.totals.entryCount} lançamento(s) por RT/Especialista
              </span>
            </div>
            <div class="messenger-mini-kpi">
              <span>AC Total na WBS (Horas + Campo/Lab)</span>
              <strong>
                {formatIntegerCentsPtBr(syncReport.accountingReconciliation.wbsTotalAcCents)}
              </strong>
              <span class="kpi-meta">
                Campo/Lab direto:{' '}
                {formatIntegerCentsPtBr(
                  syncReport.accountingReconciliation.wbsManualNonLaborCostCents,
                )}
              </span>
            </div>
            <div class="messenger-mini-kpi">
              <span>Fechamento Contábil na Margem</span>
              <strong>
                {formatIntegerCentsPtBr(
                  syncReport.accountingReconciliation.contractGrossMarginCents,
                )}
              </strong>
              <span class="kpi-meta">
                {syncReport.accountingReconciliation.reconciledZeroDrift
                  ? 'Reconciliado Zero-Drift (0 centavos de desvio)'
                  : 'Desvio detectado'}
              </span>
            </div>
          </div>

          <CollapsibleSection
            sectionId="erp-timesheet-ledger"
            titlePtBr="Apontamento de Horas Técnicas por Profissional/RT e Pacote da WBS"
            summaryPtBr={`${syncReport.totals.totalHours.toFixed(1).replace('.', ',')}h totais -> ${formatIntegerCentsPtBr(syncReport.totals.totalTimesheetCostCents)} sincronizados na WBS`}
            badgePtBr={
              syncReport.accountingReconciliation.reconciledZeroDrift
                ? 'Zero-Drift OK'
                : 'Verificar'
            }
            badgeTone={syncReport.accountingReconciliation.reconciledZeroDrift ? 'ok' : 'warn'}
            expanded={openAccordion === 'primary'}
            onToggle={() =>
              setOpenAccordion((prev) => (prev === 'primary' ? 'none' : 'primary'))
            }
          >
            <form
              class="form-grid"
              style={{ marginBottom: '0.85rem' }}
              onSubmit={handleAddTimesheetEntry}
            >
              <label class="control-field">
                <span class="control-label">Profissional / RT [SINTETICO]</span>
                <input
                  class="text-input"
                  value={tsProfName}
                  onInput={(e) => setTsProfName(e.currentTarget.value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Função / Conselho</span>
                <input
                  class="text-input"
                  value={tsProfRole}
                  onInput={(e) => setTsProfRole(e.currentTarget.value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Pacote da WBS</span>
                <select
                  class="text-input"
                  value={tsTaskId}
                  onChange={(e) => setTsTaskId(e.currentTarget.value)}
                >
                  {wbsEva.tasks
                    .filter((t) => !t.isSummaryGroup)
                    .map((t) => (
                      <option key={t.taskId} value={t.taskId}>
                        {`${t.wbsCode} · ${t.title}`}
                      </option>
                    ))}
                </select>
              </label>
              <label class="control-field">
                <span class="control-label">Data</span>
                <input
                  type="date"
                  class="text-input"
                  value={tsWorkDate}
                  onInput={(e) => setTsWorkDate(e.currentTarget.value)}
                />
              </label>
              <label class="control-field">
                <span class="control-label">Horas (h) e Custo-Hora (R$/h)</span>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <input
                    class="text-input"
                    placeholder="Horas"
                    value={tsHours}
                    onInput={(e) => setTsHours(e.currentTarget.value)}
                  />
                  <input
                    class="text-input"
                    placeholder="R$/h"
                    value={tsHourlyReais}
                    onInput={(e) => setTsHourlyReais(e.currentTarget.value)}
                  />
                </div>
              </label>
              <label class="control-field">
                <span class="control-label">Classificação e Resumo</span>
                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <select
                    class="text-input"
                    style={{ maxWidth: '8.5rem' }}
                    value={tsBillable ? 'billable' : 'non_billable'}
                    onChange={(e) => setTsBillable(e.currentTarget.value === 'billable')}
                  >
                    <option value="billable">Faturável</option>
                    <option value="non_billable">Não-faturável</option>
                  </select>
                  <input
                    class="text-input"
                    value={tsSummary}
                    onInput={(e) => setTsSummary(e.currentTarget.value)}
                  />
                </div>
              </label>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button type="submit" class="btn btn-primary btn-sm">
                  Lançar Horas e Sincronizar EVA
                </button>
              </div>
            </form>

            <div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Profissional / RT</th>
                    <th>Pacote WBS</th>
                    <th>Tipo</th>
                    <th>Horas</th>
                    <th>Custo-Hora</th>
                    <th>Custo Apurado (AC)</th>
                  </tr>
                </thead>
                <tbody>
                  {syncReport.entries.map((e) => (
                    <tr key={e.entryId}>
                      <td class="mono-cell">{e.workDateIso}</td>
                      <td>
                        <div>{e.professionalName}</div>
                        <div class="kpi-meta">{e.roleOrCouncilPtBr}</div>
                      </td>
                      <td>{`${e.wbsCode} · ${e.wbsTaskTitle}`}</td>
                      <td>{e.billable ? 'Faturável' : 'Não-faturável'}</td>
                      <td class="mono-cell">{`${e.hoursWorked.toFixed(2).replace('.', ',')}h`}</td>
                      <td class="mono-cell">{formatIntegerCentsPtBr(e.hourlyCostCents)}</td>
                      <td class="mono-cell">{formatIntegerCentsPtBr(e.laborCostCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <details style={{ marginTop: '0.75rem' }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                Resumo Consolidado por Profissional/RT ({syncReport.byProfessional.length})
              </summary>
              <div class="table-scroll" style={{ marginTop: '0.45rem' }}>
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Profissional / RT</th>
                      <th>Horas Faturáveis</th>
                      <th>Horas Internas</th>
                      <th>Utilização Fat.</th>
                      <th>Custo Total Alocado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {syncReport.byProfessional.map((p) => (
                      <tr key={p.professionalId}>
                        <td>
                          <strong>{p.professionalName}</strong>
                          <div class="kpi-meta">{p.roleOrCouncilPtBr}</div>
                        </td>
                        <td class="mono-cell">{`${p.billableHours.toFixed(1).replace('.', ',')}h`}</td>
                        <td class="mono-cell">{`${p.nonBillableHours.toFixed(1).replace('.', ',')}h`}</td>
                        <td class="mono-cell">{formatPctPtBr(p.billableUtilizationPct)}</td>
                        <td class="mono-cell">{formatIntegerCentsPtBr(p.totalLaborCostCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </CollapsibleSection>
        </div>
      )}
    </section>
  );
}
