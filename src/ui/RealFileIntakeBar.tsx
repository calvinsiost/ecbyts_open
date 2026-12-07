// AGPL-3.0-only - Clean-room real file upload & drag-and-drop intake bar for ecbyts-zero (AT-098, AT-100).

import { useEffect, useRef, useState } from 'preact/hooks';
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import type {
  LegacyHydrationAuditSummary,
  UploadMerkleCustodyReceipt,
} from '../domain/ioExportAndLegacyHydrationEngine.ts';
import type {
  UploadedBatchFileReport,
  UploadedFileProcessResult,
} from './localPersistenceClient.ts';

const MAX_LEGACY_KEY_PASTE_CHARS = 2 * 1024 * 1024;

export interface RealFileIntakeBarProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly onApplySnapshot: (
    nextSnapshot: TwinProjectSnapshot,
    result: UploadedFileProcessResult,
  ) => void;
}

export function RealFileIntakeBar({
  snapshot,
  onApplySnapshot,
}: RealFileIntakeBarProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [importedCount, setImportedCount] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Arraste ou escolha 1 ou mais arquivos: planilhas CSV/XLSX de laboratorio, GeoJSON, Shapefile, DXF, IFC, LAS, KML, GeoTIFF, chaves .ecbt/.ecokey ou PDFs seguros.',
  );
  const [statusTone, setStatusTone] = useState<'compliant' | 'alert_vp' | 'exceeded_vi'>('compliant');
  const [batchReports, setBatchReports] = useState<readonly UploadedBatchFileReport[]>([]);
  const [merkleReceipt, setMerkleReceipt] = useState<UploadMerkleCustodyReceipt | null>(null);
  const [legacyKeyInput, setLegacyKeyInput] = useState<string>('');
  const [legacyAuditSummary, setLegacyAuditSummary] = useState<LegacyHydrationAuditSummary | null>(null);
  const [legacyWarnings, setLegacyWarnings] = useState<readonly string[]>([]);
  const inFlightRef = useRef<boolean>(false);
  const lastProjectIdRef = useRef<string>(snapshot.projectId);

  useEffect(() => {
    let cancelled = false;
    const projectChanged = lastProjectIdRef.current !== snapshot.projectId;
    lastProjectIdRef.current = snapshot.projectId;
    if (projectChanged) {
      setBatchReports([]);
      setLegacyAuditSummary(null);
      setLegacyWarnings([]);
      setImportedCount(0);
    }
    void import('./localPersistenceClient.ts').then((lp) => {
      if (cancelled) return;
      setMerkleReceipt(lp.readProjectUploadMerkleReceipt(snapshot.projectId));
    });
    const handleAccountCleared = (): void => {
      setMerkleReceipt(null);
      setBatchReports([]);
      setLegacyAuditSummary(null);
      setLegacyWarnings([]);
      setImportedCount(0);
    };
    globalThis.addEventListener?.('ecbyts:account-state-cleared', handleAccountCleared);
    return () => {
      cancelled = true;
      globalThis.removeEventListener?.('ecbyts:account-state-cleared', handleAccountCleared);
    };
  }, [snapshot.projectId]);

  async function ingestBrowserFiles(fileList: FileList | readonly File[]): Promise<void> {
    if (inFlightRef.current) return;
    const filesCopy = Array.from(fileList);
    if (filesCopy.length === 0) return;
    inFlightRef.current = true;
    setBusy(true);
    setStatusTone('alert_vp');
    setStatusMessage(
      filesCopy.length === 1
        ? `Verificando seguranca e lendo "${filesCopy[0]?.name ?? 'arquivo'}"...`
        : `Verificando seguranca e processando lote com ${filesCopy.length} arquivos...`,
    );
    try {
      const lp = await import('./localPersistenceClient.ts');
      const batch = await lp.processUploadedFilesBatch(
        filesCopy,
        snapshot,
        (progress) => setStatusMessage(progress),
      );
      setBatchReports(batch.fileReports);
      if (batch.merkleReceipt !== null) {
        setMerkleReceipt(batch.merkleReceipt);
      }
      const nextLegacySummary = batch.legacyAuditSummary ?? batch.primaryResult?.legacyAuditSummary;
      if (nextLegacySummary !== undefined) {
        setLegacyAuditSummary(nextLegacySummary);
        setLegacyWarnings(batch.warnings ?? batch.primaryResult?.warnings ?? []);
      } else {
        setLegacyAuditSummary(null);
        setLegacyWarnings([]);
      }
      setStatusMessage(batch.summary);

      if (!batch.ok) {
        setImportedCount(0);
        setStatusTone('exceeded_vi');
        return;
      }

      const totalImported = batch.totalImportedElements + batch.totalImportedObservations;
      setImportedCount(totalImported);
      setStatusTone(batch.errorCount > 0 || batch.blockedCount > 0 ? 'alert_vp' : 'compliant');

      if (batch.nextSnapshot !== snapshot) {
        const appliedResult: UploadedFileProcessResult = batch.primaryResult ?? {
          ok: true,
          blocked: false,
          kind: 'classified_document',
          fileName: filesCopy[0]?.name ?? 'lote',
          summary: batch.summary,
          nextSnapshot: batch.nextSnapshot,
          importedElementsCount: batch.totalImportedElements,
          importedObservationsCount: batch.totalImportedObservations,
          ...(batch.merkleReceipt !== null ? { merkleReceipt: batch.merkleReceipt } : {}),
        };
        lastProjectIdRef.current = batch.nextSnapshot.projectId;
        onApplySnapshot(batch.nextSnapshot, appliedResult);
      }
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.message : String(err);
      setImportedCount(0);
      setStatusTone('exceeded_vi');
      setStatusMessage(`Falha ao processar lote de arquivos: ${detail}`);
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  async function handleHydrateLegacyKey(): Promise<void> {
    if (inFlightRef.current) return;
    if (legacyKeyInput.length > MAX_LEGACY_KEY_PASTE_CHARS) {
      setStatusTone('exceeded_vi');
      setStatusMessage(
        `Chave legada excede o limite seguro de ${MAX_LEGACY_KEY_PASTE_CHARS.toLocaleString('pt-BR')} caracteres.`,
      );
      return;
    }
    if (legacyKeyInput.trim().length === 0) {
      setStatusTone('alert_vp');
      setStatusMessage('Cole uma chave legada (ECO1..4, ECBT.A..C ou JSON ecbt.container/2.0.0) antes de hidratar.');
      return;
    }
    inFlightRef.current = true;
    setBusy(true);
    setStatusTone('alert_vp');
    setStatusMessage('Validando e hidratando chave legada com etiqueta unverified_legacy...');
    try {
      const lp = await import('./localPersistenceClient.ts');
      const res = await lp.hydrateLegacyKeyTextWithMerkle(legacyKeyInput, snapshot);
      setStatusMessage(res.summary);
      if (!res.ok) {
        setLegacyAuditSummary(null);
        setLegacyWarnings([]);
        setStatusTone('exceeded_vi');
        return;
      }
      setLegacyAuditSummary(res.legacyAuditSummary ?? null);
      setLegacyWarnings(res.warnings ?? []);
      if (res.merkleReceipt) {
        setMerkleReceipt(res.merkleReceipt);
      }
      const totalImported =
        (res.importedElementsCount ?? 0) + (res.importedObservationsCount ?? 0);
      setImportedCount(totalImported);
      setStatusTone('alert_vp');
      lastProjectIdRef.current = res.nextSnapshot.projectId;
      onApplySnapshot(res.nextSnapshot, res);
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.message : String(err);
      setStatusTone('exceeded_vi');
      setStatusMessage(`Erro ao hidratar chave legada: ${detail}`);
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  function handleFileInputChange(ev: Event): void {
    const input = ev.currentTarget as HTMLInputElement | null;
    if (inFlightRef.current || !input?.files?.[0]) {
      if (input) input.value = '';
      return;
    }
    const filesCopy = Array.from(input.files);
    void ingestBrowserFiles(filesCopy);
    input.value = '';
  }

  function handleDragOver(ev: DragEvent): void {
    ev.preventDefault();
    if (!isDragging) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(ev: DragEvent): void {
    ev.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(ev: DragEvent): void {
    ev.preventDefault();
    setIsDragging(false);
    if (inFlightRef.current) return;
    if (!ev.dataTransfer?.files?.[0]) return;
    void ingestBrowserFiles(ev.dataTransfer.files);
  }

  return (
    <section
      class="panel-card"
      data-ecbyts-dropzone="real-intake"
      data-dragging={isDragging ? 'true' : 'false'}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{
        padding: '0.7rem 1rem',
        borderStyle: isDragging ? 'dashed' : 'solid',
        borderColor: isDragging ? 'var(--accent-primary)' : undefined,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <strong style={{ display: 'block', fontSize: '0.9rem' }}>
            Importar arquivos reais em lote (.xlsx, CSV, GeoJSON, Shapefile, DXF, IFC, LAS, KML, GLB, GeoTIFF ou .ecbt)
          </strong>
          <div
            data-ecbyts-intake-status
            data-imported-count={importedCount > 0 ? String(importedCount) : undefined}
            data-tone={statusTone}
            role="status"
            aria-live="polite"
            style={{
              marginTop: '0.2rem',
              fontSize: '0.8rem',
              color:
                statusTone === 'exceeded_vi'
                  ? 'var(--status-exceeded-text)'
                  : statusTone === 'alert_vp'
                    ? 'var(--status-alert-text)'
                    : 'var(--text-secondary)',
            }}
          >
            {statusMessage}
          </div>
          {merkleReceipt !== null && (
            <div
              data-ecbyts-merkle-receipt
              style={{
                marginTop: '0.3rem',
                fontSize: '0.75rem',
                fontFamily: 'var(--font-mono)',
                color: 'var(--text-secondary)',
              }}
            >
              Custodia Merkle #{merkleReceipt.sequenceNumber} ({merkleReceipt.fileCount} arquivo(s) ·{' '}
              {merkleReceipt.totalBytes.toLocaleString('pt-BR')} B) · Root SHA-256:{' '}
              <code>{merkleReceipt.rootSha256.slice(0, 16)}</code> · Selo:{' '}
              <code>{merkleReceipt.chainSealSha256.slice(0, 16)}</code>
            </div>
          )}
          <div
            data-ecbyts-panel="official-templates-links"
            style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.35rem', fontSize: '0.76rem' }}
          >
            <span>Modelos oficiais:</span>
            <a href="/docs/templates/lims_csv" download="template_lims_ecbyts.csv">
              Baixar CSV Laboratorial
            </a>
            <span>·</span>
            <a href="/docs/templates/geojson_wells" download="template_pocos_ecbyts.geojson">
              Baixar GeoJSON Poços
            </a>
            <span>·</span>
            <a href="/docs/templates/ecbt_minimal" download="template_minimo.ecbt.json">
              Baixar .ecbt Mínimo
            </a>
          </div>
        </div>

        <label
          class="btn btn-primary btn-sm"
          style={{
            position: 'relative',
            flex: '0 0 auto',
            cursor: busy ? 'wait' : 'pointer',
          }}
        >
          <span>{busy ? 'Processando...' : 'Escolher arquivos'}</span>
          <input
            type="file"
            multiple
            class="sr-file-input"
            data-ecbyts-file-input="real-intake"
            accept=".xlsx,.csv,.tsv,.json,.geojson,.ecbt,.ecokey,.shp,.dbf,.prj,.dxf,.ifc,.las,.kml,.glb,.gltf,.obj,.tif,.tiff,.txt,.svg,.pdf"
            disabled={busy}
            onChange={handleFileInputChange}
          />
        </label>
      </div>

      {batchReports.length > 0 && (
        <details
          data-ecbyts-batch-report
          style={{ marginTop: '0.5rem', fontSize: '0.78rem' }}
        >
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
            Relatorio do lote ({batchReports.length} arquivo(s) processado(s))
          </summary>
          <ul style={{ margin: '0.35rem 0 0', paddingInlineStart: '1.15rem' }}>
            {batchReports.map((rep, idx) => (
              <li key={`${rep.fileName}-${idx}`}>
                <strong>[{rep.blocked ? 'BLOQUEADO' : rep.ok ? 'OK' : 'ERRO'}]</strong>{' '}
                {rep.fileName} ({rep.byteLength.toLocaleString('pt-BR')} B): {rep.summary}
              </li>
            ))}
          </ul>
        </details>
      )}

      <details
        data-ecbyts-section="legacy-key-import"
        style={{ marginTop: '0.5rem', fontSize: '0.8rem' }}
      >
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
          Importar chave legada (ECO1..4 / ECBT.A..C / Container v2)
        </summary>
        <div style={{ marginTop: '0.45rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <textarea
            class="textarea-input"
            rows={3}
            data-ecbyts-input="legacy-key-textarea"
            placeholder="Cole aqui a chave legada ECO1..4, ECBT.A..C, JSON ecbt.container/2.0.0 ou snapshot JSON legado..."
            value={legacyKeyInput}
            onInput={(e) => setLegacyKeyInput(e.currentTarget.value)}
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="hydrate-legacy-key"
              disabled={busy}
              onClick={() => void handleHydrateLegacyKey()}
            >
              Hidratar chave legada
            </button>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
              Regra INV-ORIG-008: itens hidratados recebem etiqueta <code>unverified_legacy</code> até revisão técnica.
            </span>
          </div>
          {legacyAuditSummary !== null && (
            <div
              class="alert-banner alert-banner-warn"
              data-ecbyts-legacy-summary
              style={{ marginTop: '0.2rem', fontSize: '0.76rem' }}
            >
              <div>
                <strong>Migração legada ({legacyAuditSummary.sourceFormat}) · Origem: unverified_legacy</strong>
                <div>
                  Elementos: {legacyAuditSummary.elementsCount} · Camadas: {legacyAuditSummary.layersCount} ·
                  Observacoes: {legacyAuditSummary.observationsCount} · Parametros:{' '}
                  {legacyAuditSummary.preservedParameterKeys.length > 0
                    ? legacyAuditSummary.preservedParameterKeys.join(', ')
                    : 'nenhum'}
                </div>
                {legacyWarnings.length > 0 && (
                  <ul style={{ margin: '0.25rem 0 0', paddingInlineStart: '1.1rem' }}>
                    {legacyWarnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </details>
    </section>
  );
}
