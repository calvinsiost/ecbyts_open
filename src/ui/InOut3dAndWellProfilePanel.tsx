// AGPL-3.0-only - Clean-room Lazy Panel for Typed In-Out 3D (SI) & NBR 15495-1 Well Profile (20 ABGE Lithologies).
// Zero boot-bundle cost (loaded lazily inside ModelDataCrudPanel), zero raw HTML injection,
// zero untyped window globals, zero any, deterministic ASCII ordering, zero emojis, zero em/en-dashes.

import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  PORT_VALUE_STATES,
  type ElementPortMedium,
  type PortValueState,
  type SupportedLocale,
  type TwinElement,
  type TwinProjectSnapshot,
} from '../contracts/types.ts';
import {
  ABGE_LITHOLOGY_CATALOG,
  resolveAbgeLithology,
  type AbgeLithologyType,
  type LithologyLayer,
} from '../domain/spatialCatalogPdplu.ts';
import {
  buildNbr15495WellProfileSvg,
  evaluateInOut3dNetwork,
  validateElementHierarchy,
  type Nbr15495WellProfileSpec,
} from '../domain/universalArchetypeAndInOutEngine.ts';

export type InOutWellSubViewId = 'inout_si' | 'well_profile_nbr15495';

export interface InOut3dAndWellProfilePanelProps {
  readonly locale: SupportedLocale;
  readonly snapshot: TwinProjectSnapshot;
  readonly initialSubView?: InOutWellSubViewId;
  readonly onNotify?: (tone: 'ok' | 'warn' | 'danger', text: string) => void;
}

const PORT_STATE_LABEL_PT: Readonly<Record<PortValueState, string>> = Object.freeze({
  current: 'Atual (current)',
  unverified: 'Não verificado (unverified)',
  pending: 'Pendente (pending)',
  missing: 'Ausente (missing)',
  invalid: 'Inválido (invalid)',
  stale: 'Obsoleto (stale)',
  error: 'Erro (error)',
});

const PORT_STATE_LABEL_EN: Readonly<Record<PortValueState, string>> = Object.freeze({
  current: 'Current',
  unverified: 'Unverified',
  pending: 'Pending',
  missing: 'Missing',
  invalid: 'Invalid',
  stale: 'Stale',
  error: 'Error',
});

const MEDIUM_LABEL_PT: Readonly<Record<ElementPortMedium, string>> = Object.freeze({
  water: 'Água',
  air: 'Ar / Gás',
  soil: 'Solo / Subsolo',
  energy: 'Energia',
  mass: 'Massa',
  waste: 'Resíduo',
  signal: 'Sinal / Telemetria',
  custom: 'Personalizado',
});

const MEDIUM_LABEL_EN: Readonly<Record<ElementPortMedium, string>> = Object.freeze({
  water: 'Water',
  air: 'Air / Gas',
  soil: 'Soil / Subsurface',
  energy: 'Energy',
  mass: 'Mass',
  waste: 'Waste',
  signal: 'Signal / Telemetry',
  custom: 'Custom',
});

function statePillStyle(state: PortValueState): {
  readonly background: string;
  readonly border: string;
  readonly color: string;
} {
  switch (state) {
    case 'current':
      return {
        background: 'var(--status-compliant-bg)',
        border: '1px solid var(--status-compliant-border)',
        color: 'var(--status-compliant-text)',
      };
    case 'unverified':
    case 'pending':
    case 'missing':
      return {
        background: 'var(--status-alert-bg)',
        border: '1px solid var(--status-alert-border)',
        color: 'var(--status-alert-text)',
      };
    case 'invalid':
    case 'stale':
    case 'error':
    default:
      return {
        background: 'var(--status-exceeded-bg)',
        border: '1px solid var(--status-exceeded-border)',
        color: 'var(--status-exceeded-text)',
      };
  }
}

function parseInputFloat(raw: string, fallback: number): number {
  const clean = raw.replace(/\s+/g, '').replace(',', '.');
  if (clean.length === 0) return fallback;
  const parsed = Number(clean);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function formatNum(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '-';
  return value.toFixed(decimals);
}

interface EditableLithologyRow {
  readonly rowKey: string;
  readonly depthFromM: string;
  readonly depthToM: string;
  readonly lithology: AbgeLithologyType;
  readonly kMS: string;
  readonly description: string;
}

const DEFAULT_EDITABLE_LAYERS: readonly EditableLithologyRow[] = Object.freeze([
  {
    rowKey: 'row-1',
    depthFromM: '0',
    depthToM: '1.5',
    lithology: 'fill',
    kMS: '1e-5',
    description: 'Camada superficial de aterro compactado',
  },
  {
    rowKey: 'row-2',
    depthFromM: '1.5',
    depthToM: '5.0',
    lithology: 'clay',
    kMS: '1e-8',
    description: 'Horizonte argiloso confinante',
  },
  {
    rowKey: 'row-3',
    depthFromM: '5.0',
    depthToM: '9.5',
    lithology: 'sand',
    kMS: '2e-4',
    description: 'Areia média saturada',
  },
  {
    rowKey: 'row-4',
    depthFromM: '9.5',
    depthToM: '12.0',
    lithology: 'weathered_rock',
    kMS: '3e-6',
    description: 'Rocha alterada na base',
  },
]);

export function InOut3dAndWellProfilePanel({
  locale,
  snapshot,
  initialSubView = 'inout_si',
  onNotify,
}: InOut3dAndWellProfilePanelProps) {
  const isPt = locale.startsWith('pt');
  const [subView, setSubView] = useState<InOutWellSubViewId>(initialSubView);

  // Live evaluation of typed In-Out 3D SI network & hierarchy
  const networkEval = useMemo(
    () => evaluateInOut3dNetwork(snapshot.elements),
    [snapshot.elements],
  );
  const hierarchyEval = useMemo(
    () => validateElementHierarchy(snapshot.elements),
    [snapshot.elements],
  );

  const elementsWithPorts = useMemo(
    () =>
      snapshot.elements.filter(
        (el): el is TwinElement => Array.isArray(el.ports) && el.ports.length > 0,
      ),
    [snapshot.elements],
  );

  // NBR 15495-1 Well Profile interactive state
  const monitoringWells = useMemo(
    () => snapshot.elements.filter((el) => el.family === 'monitoring_well'),
    [snapshot.elements],
  );

  const [selectedWellId, setSelectedWellId] = useState<string>(
    () => monitoringWells[0]?.id ?? 'PM-01',
  );
  const [wellTitle, setWellTitle] = useState<string>(
    () => monitoringWells[0]?.label ?? 'Poço de Monitoramento PM-01',
  );

  useEffect(() => {
    const firstWell = snapshot.elements.find((el) => el.family === 'monitoring_well');
    setSelectedWellId(firstWell?.id ?? 'PM-01');
    setWellTitle(firstWell?.label ?? 'Poço de Monitoramento PM-01');
  }, [snapshot.projectId]);
  const [groundElevationM, setGroundElevationM] = useState<string>('742.5');
  const [totalDepthM, setTotalDepthM] = useState<string>('12.0');
  const [casingTopM, setCasingTopM] = useState<string>('-0.6');
  const [casingBottomM, setCasingBottomM] = useState<string>('6.0');
  const [bentoniteFromM, setBentoniteFromM] = useState<string>('4.0');
  const [bentoniteToM, setBentoniteToM] = useState<string>('5.5');
  const [filterFromM, setFilterFromM] = useState<string>('5.5');
  const [filterToM, setFilterToM] = useState<string>('11.5');
  const [screenFromM, setScreenFromM] = useState<string>('6.0');
  const [screenToM, setScreenToM] = useState<string>('11.0');
  const [sumpBottomM, setSumpBottomM] = useState<string>('11.5');
  const [staticWaterLevelM, setStaticWaterLevelM] = useState<string>('4.8');
  const [lithologyRows, setLithologyRows] = useState<readonly EditableLithologyRow[]>(
    DEFAULT_EDITABLE_LAYERS,
  );
  const [rowSeq, setRowSeq] = useState<number>(5);

  const wellProfileSpec = useMemo<Nbr15495WellProfileSpec>(() => {
    const parsedLayers: LithologyLayer[] = lithologyRows.map((row) => ({
      depthFromM: parseInputFloat(row.depthFromM, Number.NaN),
      depthToM: parseInputFloat(row.depthToM, Number.NaN),
      lithology: row.lithology,
      hydraulicConductivityMS: parseInputFloat(row.kMS, Number.NaN),
      description: row.description,
    }));

    const swlTrimmed = staticWaterLevelM.trim();
    const swlParsed = swlTrimmed.length > 0 ? parseInputFloat(swlTrimmed, Number.NaN) : null;
    const groundTrimmed = groundElevationM.trim();
    const groundParsed =
      groundTrimmed.length > 0 ? parseInputFloat(groundTrimmed, Number.NaN) : undefined;

    return {
      wellId: selectedWellId.trim() || 'PM-01',
      wellTitle: wellTitle.trim() || selectedWellId.trim() || 'PM-01',
      familyCode: 'P-MW',
      ...(groundParsed !== undefined ? { groundElevationM: groundParsed } : {}),
      staticWaterLevelM: swlParsed,
      totalDepthM: parseInputFloat(totalDepthM, Number.NaN),
      casingTopM: parseInputFloat(casingTopM, Number.NaN),
      casingBottomM: parseInputFloat(casingBottomM, Number.NaN),
      bentoniteSealFromM: parseInputFloat(bentoniteFromM, Number.NaN),
      bentoniteSealToM: parseInputFloat(bentoniteToM, Number.NaN),
      filterPackFromM: parseInputFloat(filterFromM, Number.NaN),
      filterPackToM: parseInputFloat(filterToM, Number.NaN),
      screenFromM: parseInputFloat(screenFromM, Number.NaN),
      screenToM: parseInputFloat(screenToM, Number.NaN),
      sumpBottomM: parseInputFloat(sumpBottomM, Number.NaN),
      lithologyLayers: parsedLayers,
      datumLabel: `EPSG:${snapshot.crsEpsg}`,
    };
  }, [
    selectedWellId,
    wellTitle,
    groundElevationM,
    staticWaterLevelM,
    totalDepthM,
    casingTopM,
    casingBottomM,
    bentoniteFromM,
    bentoniteToM,
    filterFromM,
    filterToM,
    screenFromM,
    screenToM,
    sumpBottomM,
    lithologyRows,
    snapshot.crsEpsg,
  ]);

  const wellSvgResult = useMemo(
    () => buildNbr15495WellProfileSvg(wellProfileSpec),
    [wellProfileSpec],
  );

  const svgPreviewDataUri = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(wellSvgResult.svgMarkup)}`,
    [wellSvgResult.svgMarkup],
  );

  function handleSelectWellElement(elId: string): void {
    setSelectedWellId(elId);
    const found = monitoringWells.find((w) => w.id === elId);
    if (found) {
      setWellTitle(found.label);
      const heightM = Math.max(2, found.dimensions.height);
      setTotalDepthM(String(heightM));
    }
  }

  function handleUpdateLithologyRow(
    rowKey: string,
    patch: Partial<Omit<EditableLithologyRow, 'rowKey'>>,
  ): void {
    setLithologyRows((prev) =>
      prev.map((row) => {
        if (row.rowKey !== rowKey) return row;
        let nextK = patch.kMS ?? row.kMS;
        if (patch.lithology !== undefined && patch.lithology !== row.lithology && patch.kMS === undefined) {
          const spec = resolveAbgeLithology(patch.lithology);
          if (spec) {
            nextK = String(spec.typicalHydraulicConductivityMS);
          }
        }
        return {
          ...row,
          ...patch,
          kMS: nextK,
        };
      }),
    );
  }

  function handleAddLithologyRow(): void {
    const last = lithologyRows[lithologyRows.length - 1];
    const startDepth = last ? last.depthToM : '0';
    const nextEnd = String(parseInputFloat(startDepth, 0) + 2);
    const nextRow: EditableLithologyRow = {
      rowKey: `row-${rowSeq}`,
      depthFromM: startDepth,
      depthToM: nextEnd,
      lithology: 'sandstone',
      kMS: '1e-5',
      description: '',
    };
    setRowSeq((n) => n + 1);
    setLithologyRows((prev) => [...prev, nextRow]);
  }

  function handleRemoveLithologyRow(rowKey: string): void {
    setLithologyRows((prev) => (prev.length > 1 ? prev.filter((r) => r.rowKey !== rowKey) : prev));
  }

  function handleExportWellSvg(): void {
    if (
      typeof document === 'undefined' ||
      !document.body ||
      typeof globalThis.URL === 'undefined' ||
      typeof Blob === 'undefined'
    ) {
      return;
    }
    const safeFileSlug =
      (wellProfileSpec.wellId || 'well-profile')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 64) || 'well-profile';
    const blob = new Blob([wellSvgResult.svgMarkup], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const blobUrl = globalThis.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = blobUrl;
    anchor.rel = 'noopener';
    anchor.download = `perfil-nbr15495-${safeFileSlug}.svg`;
    try {
      document.body.appendChild(anchor);
      anchor.click();
      onNotify?.(
        'ok',
        isPt
          ? `Perfil construtivo SVG exportado: perfil-nbr15495-${safeFileSlug}.svg`
          : `Well construction SVG exported: perfil-nbr15495-${safeFileSlug}.svg`,
      );
    } catch {
      onNotify?.(
        'warn',
        isPt
          ? 'Não foi possível exportar o arquivo SVG neste navegador.'
          : 'Could not export the SVG file in this browser.',
      );
    } finally {
      anchor.remove();
      globalThis.URL.revokeObjectURL(blobUrl);
    }
  }

  return (
    <div
      class="ecbt-crud-form-card"
      data-ecbyts-panel="inout-3d-and-well-profile"
      style={{ gap: '0.75rem' }}
    >
      <div class="ecbt-crud-toolbar">
        <div class="ecbt-crud-row-actions" role="tablist" aria-label="Portas In-Out e Perfil NBR 15495-1">
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'inout_si'}
            data-ecbyts-inout-tab="inout_si"
            class={
              subView === 'inout_si'
                ? 'ecbt-crud-tab ecbt-crud-subtab ecbt-crud-tab-active'
                : 'ecbt-crud-tab ecbt-crud-subtab'
            }
            onClick={() => setSubView('inout_si')}
          >
            {isPt
              ? `Portas In-Out 3D SI (${networkEval.totalPorts})`
              : `Typed 3D In-Out SI Ports (${networkEval.totalPorts})`}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'well_profile_nbr15495'}
            data-ecbyts-inout-tab="well_profile_nbr15495"
            class={
              subView === 'well_profile_nbr15495'
                ? 'ecbt-crud-tab ecbt-crud-subtab ecbt-crud-tab-active'
                : 'ecbt-crud-tab ecbt-crud-subtab'
            }
            onClick={() => setSubView('well_profile_nbr15495')}
          >
            {isPt
              ? `Perfil Construtivo NBR 15495-1 (${ABGE_LITHOLOGY_CATALOG.length} Litologias ABGE)`
              : `Well Construction Profile NBR 15495-1 (${ABGE_LITHOLOGY_CATALOG.length} ABGE Lithologies)`}
          </button>
        </div>
        <span class="kpi-meta">
          {hierarchyEval.ok
            ? isPt
              ? `Hierarquia OK (profundidade máx. ${hierarchyEval.maxDepth}, ${hierarchyEval.containerIds.length} contêiner(es))`
              : `Hierarchy OK (max depth ${hierarchyEval.maxDepth}, ${hierarchyEval.containerIds.length} container(s))`
            : isPt
              ? `Hierarquia com ${hierarchyEval.errors.length} erro(s)`
              : `Hierarchy has ${hierarchyEval.errors.length} error(s)`}
        </span>
      </div>

      {/* SUB-VIEW 1: TYPED IN-OUT 3D (SI) BALANCES & 7 PORT STATES */}
      {subView === 'inout_si' && (
        <div
          class="ecbt-crud-panel"
          data-ecbyts-inout-view="inout_si"
          style={{ gap: '0.65rem' }}
        >
          <div class="ecbt-crud-row-actions" style={{ gap: '0.45rem' }}>
            {PORT_VALUE_STATES.map((st) => {
              const count = networkEval.stateSummary[st];
              const style = statePillStyle(st);
              return (
                <span
                  key={st}
                  data-ecbyts-port-state-count={st}
                  style={{
                    ...style,
                    padding: '0.18rem 0.5rem',
                    borderRadius: '999px',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                  }}
                >
                  {isPt ? PORT_STATE_LABEL_PT[st] : PORT_STATE_LABEL_EN[st]}: {count}
                </span>
              );
            })}
          </div>

          {networkEval.diagnostics.length > 0 && (
            <div
              class={
                networkEval.errorCount > 0
                  ? 'alert-banner alert-banner-danger'
                  : 'alert-banner alert-banner-warn'
              }
              data-ecbyts-inout-alerts="true"
              style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.3rem' }}
            >
              <strong>
                {isPt
                  ? `Diagnósticos de Rede In-Out 3D (${networkEval.errorCount} erro(s), ${networkEval.warningCount} aviso(s)):`
                  : `3D In-Out Network Diagnostics (${networkEval.errorCount} error(s), ${networkEval.warningCount} warning(s)):`}
              </strong>
              {networkEval.diagnostics.slice(0, 6).map((diag, idx) => (
                <span key={`${diag.elementId}-${diag.portId}-${diag.code}-${idx}`} style={{ fontSize: '0.78rem' }}>
                  [{diag.code}] {diag.messagePtBr}
                </span>
              ))}
            </div>
          )}

          <strong class="ecbt-crud-section-title">
            {isPt
              ? 'Balanço SI por Meio e Unidade (somente portas no estado current)'
              : 'SI Balance by Medium & Unit (current state ports only)'}
          </strong>

          <div class="table-scroll ecbt-crud-table-wrap">
            <table class="data-table ecbt-crud-table" data-ecbyts-table="inout-si-balances">
              <thead>
                <tr>
                  <th>{isPt ? 'Meio' : 'Medium'}</th>
                  <th>{isPt ? 'Unidade SI' : 'SI Unit'}</th>
                  <th>{isPt ? 'Entradas (in)' : 'Inputs (in)'}</th>
                  <th>{isPt ? 'Saídas (out)' : 'Outputs (out)'}</th>
                  <th>{isPt ? 'Saldo Líquido' : 'Net Balance'}</th>
                  <th>{isPt ? 'Desvio (%)' : 'Closure Err (%)'}</th>
                  <th>{isPt ? 'Status' : 'Status'}</th>
                </tr>
              </thead>
              <tbody>
                {networkEval.balances.length === 0 ? (
                  <tr>
                    <td colSpan={7} class="kpi-meta">
                      {isPt
                        ? 'Nenhuma porta tipada In-Out cadastrada nos elementos deste modelo. Adicione portas ao criar ou editar um elemento acima.'
                        : 'No typed In-Out ports configured on elements yet. Add ports while creating or editing an element above.'}
                    </td>
                  </tr>
                ) : (
                  networkEval.balances.map((bal) => (
                    <tr key={bal.groupKey} data-ecbyts-balance-row={bal.groupKey}>
                      <td>{isPt ? MEDIUM_LABEL_PT[bal.medium] : MEDIUM_LABEL_EN[bal.medium]}</td>
                      <td class="mono-cell">{bal.unitSi}</td>
                      <td class="mono-cell">{formatNum(bal.totalIn, 3)}</td>
                      <td class="mono-cell">{formatNum(bal.totalOut, 3)}</td>
                      <td class="mono-cell">{formatNum(bal.netBalance, 3)}</td>
                      <td class="mono-cell">
                        {bal.closureErrorPct !== null ? `${formatNum(bal.closureErrorPct, 2)}%` : '-'}
                      </td>
                      <td>
                        <span
                          style={{
                            ...(bal.closedWithinTolerance
                              ? statePillStyle('current')
                              : bal.excludedPortCount > 0
                                ? statePillStyle('stale')
                                : statePillStyle('pending')),
                            padding: '0.15rem 0.45rem',
                            borderRadius: '999px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                          }}
                        >
                          {bal.closedWithinTolerance
                            ? isPt
                              ? 'Fechado SI'
                              : 'SI Closed'
                            : bal.excludedPortCount > 0
                              ? isPt
                                ? `Bloqueado (${bal.excludedPortCount} não-atual)`
                                : `Blocked (${bal.excludedPortCount} non-current)`
                              : isPt
                                ? 'Desbalanceado'
                                : 'Unbalanced'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <strong class="ecbt-crud-section-title">
            {isPt
              ? 'Lista de Portas por Elemento (7 estados explícitos sem cache obsoleto)'
              : 'Element Ports Directory (7 explicit states, zero stale cache)'}
          </strong>

          <div class="table-scroll ecbt-crud-table-wrap">
            <table class="data-table ecbt-crud-table" data-ecbyts-table="inout-ports-list">
              <thead>
                <tr>
                  <th>{isPt ? 'Elemento' : 'Element'}</th>
                  <th>{isPt ? 'Porta' : 'Port'}</th>
                  <th>{isPt ? 'Direção' : 'Direction'}</th>
                  <th>{isPt ? 'Meio' : 'Medium'}</th>
                  <th>{isPt ? 'Valor SI' : 'SI Value'}</th>
                  <th>{isPt ? 'Estado' : 'State'}</th>
                  <th>{isPt ? 'Conexão' : 'Connection'}</th>
                </tr>
              </thead>
              <tbody>
                {elementsWithPorts.length === 0 ? (
                  <tr>
                    <td colSpan={7} class="kpi-meta">
                      {isPt
                        ? 'Sem portas declaradas no projeto ativo.'
                        : 'No ports declared in active project.'}
                    </td>
                  </tr>
                ) : (
                  elementsWithPorts.flatMap((el) =>
                    (el.ports ?? []).map((port, portIdx) => {
                      const stStyle = statePillStyle(port.state);
                      return (
                        <tr key={`${el.id}::${port.portId}::${portIdx}`}>
                          <td>
                            <strong>{el.label}</strong>
                          </td>
                          <td>
                            <span class="mono-cell">{port.portId}</span> - {port.label}
                          </td>
                          <td class="mono-cell">{port.direction}</td>
                          <td>{isPt ? MEDIUM_LABEL_PT[port.medium] : MEDIUM_LABEL_EN[port.medium]}</td>
                          <td class="mono-cell">
                            {port.value !== null && Number.isFinite(port.value)
                              ? `${formatNum(port.value, 3)} ${port.unitSi}`
                              : `- ${port.unitSi}`}
                          </td>
                          <td>
                            <span
                              style={{
                                ...stStyle,
                                padding: '0.14rem 0.45rem',
                                borderRadius: '999px',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                              }}
                            >
                              {port.state}
                            </span>
                          </td>
                          <td class="mono-cell">
                            {port.connectedElementId
                              ? `${port.connectedElementId}${port.connectedPortId ? `.${port.connectedPortId}` : ''}`
                              : '-'}
                          </td>
                        </tr>
                      );
                    }),
                  )
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: NBR 15495-1 WELL CONSTRUCTION PROFILE & 20 ABGE LITHOLOGIES */}
      {subView === 'well_profile_nbr15495' && (
        <div
          class="ecbt-crud-panel"
          data-ecbyts-inout-view="well_profile_nbr15495"
          style={{ gap: '0.7rem' }}
        >
          <div class="ecbt-crud-form-grid">
            {monitoringWells.length > 0 && (
              <label class="control-field">
                <span class="control-label">
                  {isPt ? 'Poço do Modelo' : 'Model Monitoring Well'}
                </span>
                <select
                  class="select-input"
                  value={selectedWellId}
                  data-ecbyts-input="well-profile-select"
                  onChange={(ev) => handleSelectWellElement(ev.currentTarget.value)}
                >
                  {monitoringWells.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.label} ({w.id})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label class="control-field">
              <span class="control-label">{isPt ? 'Título / Código do Poço' : 'Well Title / ID'}</span>
              <input
                type="text"
                class="text-input"
                value={wellTitle}
                data-ecbyts-input="well-profile-title"
                onInput={(ev) => setWellTitle(ev.currentTarget.value)}
              />
            </label>
            <label class="control-field">
              <span class="control-label">{isPt ? 'Cota Boca (m)' : 'Ground Elev. (m)'}</span>
              <input
                type="text"
                class="text-input"
                value={groundElevationM}
                onInput={(ev) => setGroundElevationM(ev.currentTarget.value)}
              />
            </label>
            <label class="control-field">
              <span class="control-label">{isPt ? 'Profundidade Total (m)' : 'Total Depth (m)'}</span>
              <input
                type="text"
                class="text-input"
                value={totalDepthM}
                onInput={(ev) => setTotalDepthM(ev.currentTarget.value)}
              />
            </label>
            <label class="control-field">
              <span class="control-label">{isPt ? 'Nível d Água NA (m)' : 'Static Water Level (m)'}</span>
              <input
                type="text"
                class="text-input"
                value={staticWaterLevelM}
                onInput={(ev) => setStaticWaterLevelM(ev.currentTarget.value)}
              />
            </label>
            <label class="control-field">
              <span class="control-label">{isPt ? 'Revestimento Topo / Base (m)' : 'Casing Top / Bottom (m)'}</span>
              <div class="ecbt-crud-dims-edit">
                <input
                  type="text"
                  class="text-input ecbt-crud-num-input"
                  value={casingTopM}
                  aria-label="Topo revestimento"
                  onInput={(ev) => setCasingTopM(ev.currentTarget.value)}
                />
                <input
                  type="text"
                  class="text-input ecbt-crud-num-input"
                  value={casingBottomM}
                  aria-label="Base revestimento"
                  onInput={(ev) => setCasingBottomM(ev.currentTarget.value)}
                />
              </div>
            </label>
            <label class="control-field">
              <span class="control-label">{isPt ? 'Selo Bentonita De / Até (m)' : 'Bentonite Seal From / To (m)'}</span>
              <div class="ecbt-crud-dims-edit">
                <input
                  type="text"
                  class="text-input ecbt-crud-num-input"
                  value={bentoniteFromM}
                  aria-label="Selo bentonita inicio"
                  onInput={(ev) => setBentoniteFromM(ev.currentTarget.value)}
                />
                <input
                  type="text"
                  class="text-input ecbt-crud-num-input"
                  value={bentoniteToM}
                  aria-label="Selo bentonita fim"
                  onInput={(ev) => setBentoniteToM(ev.currentTarget.value)}
                />
              </div>
            </label>
            <label class="control-field">
              <span class="control-label">{isPt ? 'Pré-filtro De / Até (m)' : 'Filter Pack From / To (m)'}</span>
              <div class="ecbt-crud-dims-edit">
                <input
                  type="text"
                  class="text-input ecbt-crud-num-input"
                  value={filterFromM}
                  aria-label="Pre-filtro inicio"
                  onInput={(ev) => setFilterFromM(ev.currentTarget.value)}
                />
                <input
                  type="text"
                  class="text-input ecbt-crud-num-input"
                  value={filterToM}
                  aria-label="Pre-filtro fim"
                  onInput={(ev) => setFilterToM(ev.currentTarget.value)}
                />
              </div>
            </label>
            <label class="control-field">
              <span class="control-label">{isPt ? 'Filtro De / Até / Decant. (m)' : 'Screen From / To / Sump (m)'}</span>
              <div class="ecbt-crud-dims-edit">
                <input
                  type="text"
                  class="text-input ecbt-crud-num-input"
                  value={screenFromM}
                  aria-label="Filtro inicio"
                  onInput={(ev) => setScreenFromM(ev.currentTarget.value)}
                />
                <input
                  type="text"
                  class="text-input ecbt-crud-num-input"
                  value={screenToM}
                  aria-label="Filtro fim"
                  onInput={(ev) => setScreenToM(ev.currentTarget.value)}
                />
                <input
                  type="text"
                  class="text-input ecbt-crud-num-input"
                  value={sumpBottomM}
                  aria-label="Base decantador"
                  onInput={(ev) => setSumpBottomM(ev.currentTarget.value)}
                />
              </div>
            </label>
          </div>

          <div class="ecbt-crud-toolbar">
            <strong class="ecbt-crud-section-title">
              {isPt
                ? `Camadas Litológicas ABGE (${lithologyRows.length})`
                : `ABGE Lithologic Layers (${lithologyRows.length})`}
            </strong>
            <div class="ecbt-crud-row-actions">
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="well-add-lithology-layer"
                onClick={handleAddLithologyRow}
              >
                {isPt ? '+ Adicionar Camada ABGE' : '+ Add ABGE Layer'}
              </button>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-ecbyts-action="well-export-svg"
                onClick={handleExportWellSvg}
              >
                {isPt ? 'Exportar SVG NBR 15495-1' : 'Export NBR 15495-1 SVG'}
              </button>
            </div>
          </div>

          <div class="table-scroll ecbt-crud-table-wrap">
            <table class="data-table ecbt-crud-table" data-ecbyts-table="well-lithology-layers">
              <thead>
                <tr>
                  <th>{isPt ? 'De (m)' : 'From (m)'}</th>
                  <th>{isPt ? 'Até (m)' : 'To (m)'}</th>
                  <th>{isPt ? 'Litologia ABGE (20)' : 'ABGE Lithology (20)'}</th>
                  <th>K (m/s)</th>
                  <th>{isPt ? 'Descrição' : 'Description'}</th>
                  <th>{isPt ? 'Ação' : 'Action'}</th>
                </tr>
              </thead>
              <tbody>
                {lithologyRows.map((row) => (
                  <tr key={row.rowKey}>
                    <td>
                      <input
                        type="text"
                        class="text-input ecbt-crud-num-input"
                        value={row.depthFromM}
                        aria-label="Profundidade inicial"
                        onInput={(ev) =>
                          handleUpdateLithologyRow(row.rowKey, { depthFromM: ev.currentTarget.value })
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        class="text-input ecbt-crud-num-input"
                        value={row.depthToM}
                        aria-label="Profundidade final"
                        onInput={(ev) =>
                          handleUpdateLithologyRow(row.rowKey, { depthToM: ev.currentTarget.value })
                        }
                      />
                    </td>
                    <td>
                      <select
                        class="select-input ecbt-crud-inline-input"
                        value={row.lithology}
                        aria-label="Litologia ABGE"
                        onChange={(ev) =>
                          handleUpdateLithologyRow(row.rowKey, {
                            lithology: ev.currentTarget.value as AbgeLithologyType,
                          })
                        }
                      >
                        {ABGE_LITHOLOGY_CATALOG.map((spec) => (
                          <option key={spec.code} value={spec.code}>
                            {spec.abgeSymbolCode} - {isPt ? spec.labelPtBr : spec.labelEn} ({spec.category})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        type="text"
                        class="text-input ecbt-crud-num-input"
                        value={row.kMS}
                        aria-label="Condutividade hidraulica m/s"
                        onInput={(ev) =>
                          handleUpdateLithologyRow(row.rowKey, { kMS: ev.currentTarget.value })
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        class="text-input ecbt-crud-inline-input"
                        value={row.description}
                        aria-label="Descricao da camada"
                        onInput={(ev) =>
                          handleUpdateLithologyRow(row.rowKey, { description: ev.currentTarget.value })
                        }
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        class="btn btn-sm"
                        disabled={lithologyRows.length <= 1}
                        onClick={() => handleRemoveLithologyRow(row.rowKey)}
                      >
                        {isPt ? 'Remover' : 'Remove'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!wellSvgResult.ok && (
            <div
              class="alert-banner alert-banner-danger"
              data-ecbyts-well-issues="true"
              style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}
            >
              <strong>
                {isPt
                  ? `Pendências de geometria NBR 15495-1 (${wellSvgResult.errors.length}):`
                  : `NBR 15495-1 geometry errors (${wellSvgResult.errors.length}):`}
              </strong>
              {wellSvgResult.errors.slice(0, 5).map((err, idx) => (
                <span key={`${err.code}-${idx}`} style={{ fontSize: '0.78rem' }}>
                  [{err.code}] {err.message}
                </span>
              ))}
            </div>
          )}

          {wellSvgResult.warnings.length > 0 && (
            <div
              class="alert-banner alert-banner-warn"
              data-ecbyts-well-warnings="true"
              style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}
            >
              <strong>
                {isPt
                  ? `Avisos técnicos NBR 15495-1 (${wellSvgResult.warnings.length}):`
                  : `NBR 15495-1 technical warnings (${wellSvgResult.warnings.length}):`}
              </strong>
              {wellSvgResult.warnings.slice(0, 5).map((warn, idx) => (
                <span key={`${warn.code}-${idx}`} style={{ fontSize: '0.78rem' }}>
                  [{warn.code}] {warn.message}
                </span>
              ))}
            </div>
          )}

          <div
            data-ecbyts-well-svg-preview="true"
            style={{
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-canvas)',
              padding: '0.5rem',
              overflowX: 'auto',
            }}
          >
            <img
              src={svgPreviewDataUri}
              alt={
                isPt
                  ? `Perfil Construtivo NBR 15495-1 do poço ${wellProfileSpec.wellId}`
                  : `NBR 15495-1 Well Construction Profile for ${wellProfileSpec.wellId}`
              }
              style={{
                display: 'block',
                width: '100%',
                maxWidth: '740px',
                height: 'auto',
                margin: '0 auto',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
