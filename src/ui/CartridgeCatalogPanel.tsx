// AGPL-3.0-only - Lazy Cartridges & Dynamic Pareto Mundial UI for ecbyts-zero (PLN-66A / PLN-66B).
// Zero boot-bundle cost (dynamically imported), zero window globals, zero any, zero em/en-dashes, zero emojis.

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { RegulatoryMatrix, TwinProjectSnapshot } from '../contracts/types.ts';
import {
  fetchAllActiveRulePacks,
  fetchCartridgeIndex,
  fetchVerifiedCartridge,
  type CartridgeEnvelopeV2,
  type CartridgeIndexCatalog,
  type CartridgeIndexEntry,
  type RulePackPayloadV2,
} from '../client/cartridgeLoader.ts';
import {
  OFFICIAL_PILOT_SOLVER_PACKS,
  buildSolverFourSurfaceManifest,
  type DeclarativeSolverSpec,
} from '../domain/solverCartridgeHostEngine.ts';
import { CARTRIDGE_FOUR_AXIS_DEFINITIONS } from '../domain/technicalMeritAndMarketplaceHonestyEngine.ts';
import {
  composeRulePackEnvelope,
  stripDemoToCleanBlueprint,
  type CartridgeLicense,
  type ResolvedEnvelopeCriterion,
  type RulePackEnvelopeResult,
  type RulePackPayload,
  type SignedEcbtCartridgeV2,
} from '../domain/universalCartridgeRuntime.ts';

export type CartridgeCatalogSubTab = 'blueprints' | 'rulepacks' | 'demos' | 'solvers';

export interface CartridgeCatalogPanelProps {
  readonly onLoadCleanBlueprintSnapshot: (
    snapshot: TwinProjectSnapshot,
    titlePtBr: string,
    cartridgeId: string,
    sha256: string,
  ) => void;
  readonly onLoadSandboxDemoSnapshot: (
    snapshot: TwinProjectSnapshot,
    titlePtBr: string,
    cartridgeId: string,
    sha256: string,
  ) => void;
  readonly onOpenSolverRoute?: (slug: string, studioRoute: string) => void;
  readonly onNotify: (tone: 'ok' | 'warn' | 'danger', text: string) => void;
}

interface LoadedBlueprintPayload {
  readonly kind: 'domain_blueprint';
  readonly sectorCode?: string;
  readonly summaryPtBr?: string;
  readonly recommendedRulePackIds?: readonly string[];
  readonly emptyStarterSnapshot: TwinProjectSnapshot;
}

interface LoadedDemoWorldPayload {
  readonly kind: 'demo_world';
  readonly baseBlueprintCartridgeId: string;
  readonly disclaimerPtBr?: string;
  readonly snapshot: TwinProjectSnapshot;
}

function toValidCartridgeLicense(raw: string): CartridgeLicense {
  if (
    raw === 'AGPL-3.0-only' ||
    raw === 'CC-BY-4.0' ||
    raw === 'CC0-1.0' ||
    raw === 'MIT' ||
    raw === 'PROPRIETARY_TENANT'
  ) {
    return raw;
  }
  return 'AGPL-3.0-only';
}

function adaptLoadedRulePackForEnvelope(
  env: CartridgeEnvelopeV2<RulePackPayloadV2>,
): SignedEcbtCartridgeV2<RulePackPayload> {
  const sha256 = env.digests['sha-256'];
  return Object.freeze({
    schemaVersion: env.schemaVersion,
    canonicalization: env.canonicalization,
    digests: env.digests,
    manifest: Object.freeze({
      cartridgeId: env.manifest.cartridgeId,
      namespace: env.manifest.namespace,
      version: env.manifest.version,
      scope: env.manifest.scope,
      priority: env.manifest.priority,
      validFromUtc: env.manifest.validFromUtc,
      validToUtc: env.manifest.validToUtc,
      provenanceTier: env.manifest.provenanceTier,
      sha256,
      kind: 'rule_pack',
      titleI18nKey: env.manifest.titleI18nKey,
      fallbackTitle: env.manifest.fallbackTitle,
      trustTier: env.manifest.trustTier,
      license: toValidCartridgeLicense(env.manifest.license),
      originatorAccountId: env.manifest.originatorAccountId,
      verifiedAtUtc: env.manifest.verifiedAtUtc,
      stalenessHorizonUtc: env.manifest.stalenessHorizonUtc,
      officialGazetteRef: env.manifest.officialGazetteRef,
      supersedesSha256: env.manifest.supersedesSha256,
      conflictGroup: env.manifest.conflictGroup,
      allowedPrincipals: env.manifest.allowedPrincipals,
      tags: env.manifest.tags,
    }),
    payload: Object.freeze({
      kind: 'rule_pack',
      jurisdictionIso3166: env.payload.jurisdictionIso3166,
      authorityCode: env.payload.authorityCode,
      criteria: env.payload.criteria,
      triggers: env.payload.triggers,
    }),
  });
}

function formatMatrixShortPtBr(matrix: RegulatoryMatrix): string {
  switch (matrix) {
    case 'groundwater':
      return 'Água subterrânea';
    case 'surface_water_effluent':
    case 'surface_water':
    case 'effluent':
      return 'Água superficial / Efluente';
    case 'soil_industrial':
      return 'Solo industrial';
    case 'soil_residential':
      return 'Solo residencial';
    case 'soil_agricultural':
      return 'Solo agrícola';
    case 'ambient_air_emission':
      return 'Ar / Emissão';
    default:
      return String(matrix).replace(/_/g, ' ');
  }
}

function formatNumericPtBr(val: number): string {
  if (!Number.isFinite(val)) return '0';
  const rounded = Math.abs(val) >= 1 ? Math.round(val * 1000) / 1000 : Number(val.toPrecision(4));
  return String(rounded).replace('.', ',');
}

function formatStrictestLimitPtBr(item: ResolvedEnvelopeCriterion): string {
  const c = item.criterion;
  const dir = c.thresholdDirection ?? 'upper_max';
  if (dir === 'bilateral_interval') {
    const lo = c.lowerBound !== null && c.lowerBound !== undefined ? formatNumericPtBr(c.lowerBound) : '?';
    const hi = c.upperBound !== null && c.upperBound !== undefined ? formatNumericPtBr(c.upperBound) : '?';
    return `${lo} a ${hi} ${c.unit}`;
  }
  if (dir === 'lower_min') {
    const lo = c.lowerBound !== null && c.lowerBound !== undefined ? c.lowerBound : c.vi;
    return `>= ${formatNumericPtBr(lo)} ${c.unit}`;
  }
  const hi = c.upperBound !== null && c.upperBound !== undefined ? c.upperBound : c.vi;
  return `<= ${formatNumericPtBr(hi)} ${c.unit}`;
}

const FOUR_AXIS_SUMMARY_LABEL_PT_BR = CARTRIDGE_FOUR_AXIS_DEFINITIONS.map(
  (axis) => axis.labelPtBr,
).join(' · ');

export function CartridgeCatalogPanel({
  onLoadCleanBlueprintSnapshot,
  onLoadSandboxDemoSnapshot,
  onOpenSolverRoute,
  onNotify,
}: CartridgeCatalogPanelProps) {
  const [subTab, setSubTab] = useState<CartridgeCatalogSubTab>('blueprints');
  const [catalog, setCatalog] = useState<CartridgeIndexCatalog | null>(null);
  const [loadingIndex, setLoadingIndex] = useState<boolean>(true);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [selectedRulePackIds, setSelectedRulePackIds] = useState<readonly string[]>([]);
  const [paretoLoading, setParetoLoading] = useState<boolean>(false);
  const [paretoResult, setParetoResult] = useState<RulePackEnvelopeResult | null>(null);
  const [paretoSearch, setParetoSearch] = useState<string>('');

  async function loadIndex(bypassCache: boolean): Promise<void> {
    setLoadingIndex(true);
    setIndexError(null);
    try {
      const idx = await fetchCartridgeIndex({ bypassCache });
      setCatalog(idx);
      const rpIds = idx.entries.filter((e) => e.kind === 'rule_pack').map((e) => e.id);
      setSelectedRulePackIds((prev) => (prev.length > 0 ? prev : rpIds));
    } catch (err) {
      setIndexError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingIndex(false);
    }
  }

  useEffect(() => {
    void loadIndex(false);
  }, []);

  const blueprints = useMemo(
    () => (catalog ? catalog.entries.filter((e) => e.kind === 'domain_blueprint') : []),
    [catalog],
  );
  const rulePacks = useMemo(
    () => (catalog ? catalog.entries.filter((e) => e.kind === 'rule_pack') : []),
    [catalog],
  );
  const demos = useMemo(
    () => (catalog ? catalog.entries.filter((e) => e.kind === 'demo_world') : []),
    [catalog],
  );

  const filteredParetoRows = useMemo(() => {
    if (!paretoResult) return [];
    const q = paretoSearch.trim().toLowerCase();
    if (!q) return paretoResult.resolvedCriteria;
    return paretoResult.resolvedCriteria.filter(
      (row) =>
        row.criterion.substanceName.toLowerCase().includes(q) ||
        row.criterion.substanceKey.toLowerCase().includes(q) ||
        formatMatrixShortPtBr(row.criterion.matrix).toLowerCase().includes(q) ||
        row.winningCartridgeId.toLowerCase().includes(q) ||
        row.winningCitation.toLowerCase().includes(q),
    );
  }, [paretoResult, paretoSearch]);

  async function handleLoadBlueprint(entry: CartridgeIndexEntry): Promise<void> {
    setBusyId(entry.id);
    try {
      const verified = await fetchVerifiedCartridge<LoadedBlueprintPayload>(
        entry.path,
        entry.sha256,
      );
      const starter = verified.payload.emptyStarterSnapshot;
      const nowIso = new Date().toISOString();
      const cleanSnap: TwinProjectSnapshot = Object.freeze({
        ...starter,
        projectId: `real-${entry.id}-${Date.now().toString(36)}`,
        title: entry.title,
        updatedAtIso: nowIso,
        epistemicClass: 'REAL_PROJECT_DRAFT',
        domainCartridgeId: entry.id,
        elements: Object.freeze([]),
        observations: Object.freeze([]),
        conditions: Object.freeze([]),
        ghgInputs: Object.freeze([]),
        lcaInputs: Object.freeze([]),
      });
      onLoadCleanBlueprintSnapshot(cleanSnap, entry.title, entry.id, verified.digests['sha-256']);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onNotify('danger', `Falha ao validar cartucho "${entry.title}": ${msg}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleLoadDemo(
    entry: CartridgeIndexEntry,
    promoteToClean: boolean,
  ): Promise<void> {
    setBusyId(`${entry.id}:${promoteToClean ? 'clean' : 'demo'}`);
    try {
      const verified = await fetchVerifiedCartridge<LoadedDemoWorldPayload>(
        entry.path,
        entry.sha256,
      );
      const nowIso = new Date().toISOString();
      if (promoteToClean) {
        const cleanSnap = stripDemoToCleanBlueprint(verified.payload.snapshot, {
          newProjectId: `real-${entry.id}-${Date.now().toString(36)}`,
          newTitle: entry.title.replace(/^Demo\s+/i, ''),
          updatedAtIso: nowIso,
        });
        onLoadCleanBlueprintSnapshot(
          cleanSnap,
          cleanSnap.title,
          verified.payload.baseBlueprintCartridgeId,
          verified.digests['sha-256'],
        );
      } else {
        const sandboxSnap: TwinProjectSnapshot = Object.freeze({
          ...verified.payload.snapshot,
          updatedAtIso: nowIso,
          epistemicClass: 'SANDBOX_DEMO',
        });
        onLoadSandboxDemoSnapshot(
          sandboxSnap,
          entry.title,
          entry.id,
          verified.digests['sha-256'],
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onNotify('danger', `Falha ao carregar vitrine "${entry.title}": ${msg}`);
    } finally {
      setBusyId(null);
    }
  }

  function handleToggleRulePack(rulePackId: string): void {
    setSelectedRulePackIds((prev) =>
      prev.includes(rulePackId)
        ? prev.filter((id) => id !== rulePackId)
        : [...prev, rulePackId],
    );
  }

  async function handleComputeDynamicPareto(): Promise<void> {
    if (selectedRulePackIds.length === 0) {
      onNotify('warn', 'Selecione ao menos 1 pacote normativo para calcular o Pareto Mundial.');
      return;
    }
    setParetoLoading(true);
    try {
      const allActive = await fetchAllActiveRulePacks();
      const selectedSet = new Set(selectedRulePackIds);
      const chosen = allActive
        .filter((pack) => selectedSet.has(pack.manifest.cartridgeId))
        .map(adaptLoadedRulePackForEnvelope);
      if (chosen.length === 0) {
        onNotify('warn', 'Nenhum pacote normativo selecionado está vigente na data atual.');
        return;
      }
      const envelope = composeRulePackEnvelope(
        chosen,
        new Date().toISOString(),
        'strictest_pareto',
      );
      setParetoResult(envelope);
      onNotify(
        envelope.failClosedAbstain ? 'warn' : 'ok',
        `Pareto Mundial Dinâmico calculado: ${chosen.length} norma(s) combinada(s), ${envelope.resolvedCriteria.length} critério(s) mais restritivo(s)${envelope.paretoConflicts.length > 0 ? `, ${envelope.paretoConflicts.length} conflito(s) fail-closed` : ''}.`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onNotify('danger', `Falha ao compor Pareto Mundial Dinâmico: ${msg}`);
    } finally {
      setParetoLoading(false);
    }
  }

  async function handleCopySolverLink(spec: DeclarativeSolverSpec, studioRoute: string): Promise<void> {
    const origin =
      typeof globalThis.location?.origin === 'string' && globalThis.location.origin.startsWith('http')
        ? globalThis.location.origin
        : 'https://ecbyts.com';
    const fullUrl = `${origin}${studioRoute}`;
    try {
      if (globalThis.navigator?.clipboard?.writeText) {
        await globalThis.navigator.clipboard.writeText(fullUrl);
        onNotify('ok', `Link da calculadora "${spec.titlePtBr}" copiado: ${studioRoute}`);
        return;
      }
    } catch {
      // Fallback notification below
    }
    onNotify('ok', `Rota da calculadora "${spec.titlePtBr}": ${fullUrl}`);
  }

  function handleOpenSolver(spec: DeclarativeSolverSpec, studioRoute: string): void {
    if (onOpenSolverRoute) {
      onOpenSolverRoute(spec.slug, studioRoute);
      return;
    }
    try {
      if (typeof globalThis.location?.assign === 'function') {
        globalThis.location.assign(studioRoute);
        return;
      }
    } catch {
      // Ignore restricted navigation
    }
    onNotify('ok', `Abra a calculadora "${spec.titlePtBr}" em ${studioRoute}`);
  }

  return (
    <div
      class="ecbt-cartridge-catalog"
      data-ecbyts-panel="cartridge-catalog"
      aria-label="Catálogo de Cartuchos e Normas"
    >
      <div class="ecbt-cartridge-subtabs" role="tablist" aria-label="Categorias de cartuchos">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'blueprints'}
          data-ecbyts-cartridge-tab="blueprints"
          class={
            subTab === 'blueprints'
              ? 'ecbt-cartridge-tab ecbt-cartridge-tab-active'
              : 'ecbt-cartridge-tab'
          }
          onClick={() => setSubTab('blueprints')}
        >
          Esqueletos Limpos ({blueprints.length || 6})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'rulepacks'}
          data-ecbyts-cartridge-tab="rulepacks"
          class={
            subTab === 'rulepacks'
              ? 'ecbt-cartridge-tab ecbt-cartridge-tab-active'
              : 'ecbt-cartridge-tab'
          }
          onClick={() => setSubTab('rulepacks')}
        >
          Normas &amp; Pareto ({rulePacks.length || 8} + Pareto)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'demos'}
          data-ecbyts-cartridge-tab="demos"
          class={
            subTab === 'demos'
              ? 'ecbt-cartridge-tab ecbt-cartridge-tab-active'
              : 'ecbt-cartridge-tab'
          }
          onClick={() => setSubTab('demos')}
        >
          Vitrines 3D Sandbox ({demos.length || 6})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'solvers'}
          data-ecbyts-cartridge-tab="solvers"
          class={
            subTab === 'solvers'
              ? 'ecbt-cartridge-tab ecbt-cartridge-tab-active'
              : 'ecbt-cartridge-tab'
          }
          onClick={() => setSubTab('solvers')}
        >
          Calculadoras SI ({OFFICIAL_PILOT_SOLVER_PACKS.length})
        </button>
      </div>

      {subTab !== 'solvers' && loadingIndex && (
        <div class="ecbt-cartridge-status" role="status">
          Verificando índice SHA-256 dos cartuchos...
        </div>
      )}

      {subTab !== 'solvers' && indexError && (
        <div class="ecbt-cartridge-error" role="alert">
          <span>Falha ao carregar catálogo de cartuchos: {indexError}</span>
          <button
            type="button"
            class="btn btn-sm"
            onClick={() => void loadIndex(true)}
          >
            Tentar novamente
          </button>
        </div>
      )}

      {!loadingIndex && !indexError && subTab === 'blueprints' && (
        <div class="ecbt-cartridge-list" data-ecbyts-cartridge-panel="blueprints">
          <p class="kpi-meta ecbt-cartridge-intro">
            Projetos limpos (REAL_PROJECT_DRAFT) sem nenhum dado sintético. Carrega camadas e estrutura prontas para seus dados reais.
          </p>
          {blueprints.map((entry) => {
            const isBusy = busyId === entry.id;
            return (
              <div
                key={entry.id}
                class="ecbt-cartridge-card"
                data-ecbyts-cartridge-card={entry.id}
              >
                <div class="ecbt-cartridge-card-head">
                  <strong>{entry.title}</strong>
                  <span class="ecbt-cartridge-meta-code">{entry.sectorOrJurisdiction}</span>
                </div>
                <div class="kpi-meta" data-ecbyts-four-axis-indicator="true">
                  4 Eixos Técnicos: {FOUR_AXIS_SUMMARY_LABEL_PT_BR}
                </div>
                <div class="ecbt-cartridge-card-foot">
                  <span class="ecbt-cartridge-hash" title={entry.sha256}>
                    SHA-256: {entry.sha256.slice(0, 12)}
                  </span>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    disabled={busyId !== null}
                    data-ecbyts-action="load-blueprint-cartridge"
                    data-cartridge-id={entry.id}
                    onClick={() => void handleLoadBlueprint(entry)}
                  >
                    {isBusy ? 'Validando...' : 'Abrir Esqueleto Limpo'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loadingIndex && !indexError && subTab === 'rulepacks' && (
        <div class="ecbt-cartridge-list" data-ecbyts-cartridge-panel="rulepacks">
          <p class="kpi-meta ecbt-cartridge-intro">
            Marque as normas aplicáveis e calcule em 1 clique o envelope mais restritivo entre elas (Pareto Mundial Dinâmico).
          </p>
          <div class="kpi-meta" data-ecbyts-four-axis-indicator="true">
            Critérios de curadoria (4 Eixos Técnicos): {FOUR_AXIS_SUMMARY_LABEL_PT_BR}
          </div>
          <div class="ecbt-cartridge-rulepack-grid">
            {rulePacks.map((entry) => {
              const checked = selectedRulePackIds.includes(entry.id);
              return (
                <label
                  key={entry.id}
                  class="ecbt-cartridge-rulepack-item"
                  data-ecbyts-rulepack-toggle={entry.id}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleRulePack(entry.id)}
                  />
                  <span class="ecbt-cartridge-rulepack-text">
                    <strong>{entry.title}</strong>
                    <small>
                      {entry.sectorOrJurisdiction} · {entry.sha256.slice(0, 8)}
                    </small>
                  </span>
                </label>
              );
            })}
          </div>

          <div class="ecbt-cartridge-pareto-actions">
            <button
              type="button"
              class="btn btn-primary btn-sm"
              disabled={paretoLoading || selectedRulePackIds.length === 0}
              data-ecbyts-action="compute-dynamic-pareto"
              onClick={() => void handleComputeDynamicPareto()}
            >
              {paretoLoading
                ? 'Calculando Pareto...'
                : `Pareto Mundial Dinâmico (${selectedRulePackIds.length})`}
            </button>
            <button
              type="button"
              class="btn btn-sm"
              onClick={() => setSelectedRulePackIds(rulePacks.map((r) => r.id))}
            >
              Todas
            </button>
          </div>

          {paretoResult && (
            <div class="ecbt-cartridge-pareto-box" data-ecbyts-panel="dynamic-pareto-result">
              <div class="ecbt-cartridge-pareto-head">
                <strong>
                  Limites Mais Restritivos ({paretoResult.resolvedCriteria.length})
                </strong>
                <input
                  type="search"
                  class="text-input ecbt-cartridge-pareto-search"
                  placeholder="Filtrar parâmetro ou norma..."
                  value={paretoSearch}
                  onInput={(ev) => setParetoSearch(ev.currentTarget.value)}
                />
              </div>

              {paretoResult.paretoConflicts.length > 0 && (
                <div class="ecbt-cartridge-error" role="alert">
                  {paretoResult.paretoConflicts.map((conflict, idx) => (
                    <div key={`pc-${idx}`}>
                      Conflito fail-closed ({conflict.semanticKey}): {conflict.details}
                    </div>
                  ))}
                </div>
              )}

              <div class="table-scroll ecbt-cartridge-pareto-table-wrap">
                <table
                  class="data-table ecbt-cartridge-pareto-table"
                  data-ecbyts-table="dynamic-pareto-envelope"
                >
                  <thead>
                    <tr>
                      <th>Parâmetro</th>
                      <th>Matriz</th>
                      <th>Limite Mais Restritivo</th>
                      <th>Norma Vencedora</th>
                      <th>Hash SHA-256</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredParetoRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} class="kpi-meta">
                          Nenhum critério encontrado para o filtro atual.
                        </td>
                      </tr>
                    ) : (
                      filteredParetoRows.map((row) => (
                        <tr key={row.semanticKey}>
                          <td>
                            <strong>{row.criterion.substanceName}</strong>
                          </td>
                          <td>{formatMatrixShortPtBr(row.criterion.matrix)}</td>
                          <td class="mono-cell">{formatStrictestLimitPtBr(row)}</td>
                          <td>{row.winningCitation}</td>
                          <td class="mono-cell" title={row.winningCartridgeSha256}>
                            {row.winningCartridgeSha256.slice(0, 12)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {!loadingIndex && !indexError && subTab === 'demos' && (
        <div class="ecbt-cartridge-list" data-ecbyts-cartridge-panel="demos">
          <p class="kpi-meta ecbt-cartridge-intro">
            Vitrines 3D interativas em Modo Demonstração (SANDBOX_DEMO). Bloqueadas para Selo ISO 14021 / RT até promoção para Projeto Real Limpo.
          </p>
          {demos.map((entry) => {
            const isLoadingDemo = busyId === `${entry.id}:demo`;
            const isPromoting = busyId === `${entry.id}:clean`;
            return (
              <div
                key={entry.id}
                class="ecbt-cartridge-card ecbt-cartridge-card-sandbox"
                data-ecbyts-cartridge-card={entry.id}
              >
                <div class="ecbt-cartridge-card-head">
                  <strong>{entry.title}</strong>
                  <span class="ecbt-cartridge-sandbox-mark">SANDBOX</span>
                </div>
                <div class="ecbt-cartridge-card-meta">
                  <span>{entry.sectorOrJurisdiction}</span>
                  <span class="ecbt-cartridge-hash" title={entry.sha256}>
                    SHA-256: {entry.sha256.slice(0, 12)}
                  </span>
                </div>
                <div class="kpi-meta" data-ecbyts-four-axis-indicator="true">
                  4 Eixos Técnicos: {FOUR_AXIS_SUMMARY_LABEL_PT_BR}
                </div>
                <div class="ecbt-cartridge-card-actions">
                  <button
                    type="button"
                    class="btn btn-sm"
                    disabled={busyId !== null}
                    data-ecbyts-action="load-demo-cartridge"
                    data-cartridge-id={entry.id}
                    onClick={() => void handleLoadDemo(entry, false)}
                  >
                    {isLoadingDemo ? 'Abrindo...' : 'Abrir Vitrine 3D'}
                  </button>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    disabled={busyId !== null}
                    data-ecbyts-action="promote-demo-cartridge-to-clean"
                    data-cartridge-id={entry.id}
                    onClick={() => void handleLoadDemo(entry, true)}
                  >
                    {isPromoting ? 'Promovendo...' : 'Usar em Projeto Real (Limpo)'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'solvers' && (
        <div class="ecbt-cartridge-list" data-ecbyts-cartridge-panel="solvers">
          <p class="kpi-meta ecbt-cartridge-intro">
            Cartuchos declarativos oficiais solver_pack em unidades SI, com preservação de &lt;LQ, guarda de invariantes físicos e recibo criptográfico SHA-256.
          </p>
          {OFFICIAL_PILOT_SOLVER_PACKS.map((spec) => {
            const manifest = buildSolverFourSurfaceManifest(spec);
            return (
              <div
                key={spec.solverId}
                class="ecbt-cartridge-card"
                data-ecbyts-cartridge-card={spec.solverId}
                data-ecbyts-solver-slug={spec.slug}
              >
                <div class="ecbt-cartridge-card-head">
                  <strong>{spec.titlePtBr}</strong>
                  <span class="ecbt-cartridge-meta-code">
                    {spec.provenanceTier} · v{spec.version}
                  </span>
                </div>
                <div class="kpi-meta">{spec.summaryPtBr}</div>
                <div class="ecbt-cartridge-card-meta">
                  <span>
                    <strong>Norma:</strong> {spec.primaryNormCitation}
                  </span>
                </div>
                <div class="kpi-meta" data-ecbyts-four-axis-indicator="true">
                  4 Eixos Técnicos: {FOUR_AXIS_SUMMARY_LABEL_PT_BR}
                </div>
                <div class="ecbt-cartridge-card-actions">
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    data-ecbyts-action="open-pilot-solver"
                    data-solver-slug={spec.slug}
                    onClick={() => handleOpenSolver(spec, manifest.studioRoute)}
                  >
                    Abrir Calculadora
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    data-ecbyts-action="copy-pilot-solver-link"
                    data-solver-slug={spec.slug}
                    onClick={() => void handleCopySolverLink(spec, manifest.studioRoute)}
                  >
                    Copiar Link
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
