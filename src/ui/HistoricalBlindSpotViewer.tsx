// AGPL-3.0-only - Clean-room implementation for ecbyts-zero.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { readHistoricalReport } from './historicalReportContent.tsx';
import {
  FO2003_SOURCE,
  decodeHistoricalBlindSpotScene,
  type HistoricalBlindSpotScene,
  type HistoricalInOut,
} from '../domain/historicalBlindSpotScene.ts';
import {
  decodeHistoricalTransport,
  readExactBytes,
} from '../domain/historicalBlindSpotTransport.ts';
import { mountHistoricalScene } from '../viz3d/historicalBlindSpotRenderer.ts';
import '../styles/historicalBlindSpot.css';

const pagePath = '/m/jhtd6yda';
const defaultContentPath = '/api/public/historical-blind-spot/jhtd6yda/content';
const notice =
  'Cenário elaborado para fins acadêmicos. Pode conter erros e simplificações. Não substitui o relatório oficial de investigação.';
function isAllowedPublicationContentUrl(candidate: unknown): candidate is string {
  if (typeof candidate !== 'string') return false;
  const trimmed = candidate.trim();
  if (trimmed === defaultContentPath || trimmed === `${pagePath}/content`) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      (parsed.pathname.endsWith('/items/jhtd6yda/content') ||
        parsed.pathname.endsWith('/jhtd6yda/content'))
    );
  } catch {
    return false;
  }
}
function referredAfterNotice() {
  if (location.hash !== '#aviso-lido' || !document.referrer) return false;
  const ref = new URL(document.referrer);
  return ref.origin === location.origin && ref.pathname.replace(/\/$/, '') === pagePath;
}
async function readPublication(signal: AbortSignal) {
  const permission = await fetch(pagePath + '/cena/acesso', {
    signal,
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
  });
  if (!permission.ok)
    throw Error(
      permission.status === 404
        ? 'Esta publicação não está disponível.'
        : 'Não foi possível confirmar a publicação.',
    );
  const manifest: unknown = await permission.json();
  if (
    !manifest ||
    typeof manifest !== 'object' ||
    !('contentUrl' in manifest) ||
    !isAllowedPublicationContentUrl(manifest.contentUrl)
  )
    throw Error('A origem do arquivo não foi confirmada.');
  const reply = await fetch(manifest.contentUrl, {
    signal,
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  });
  if (!reply.ok || !reply.body)
    throw Error('O arquivo deixou de estar disponível na publicação de origem.');
  const transfer = await readExactBytes(reply.body, FO2003_SOURCE.transportBytes);
  signal.throwIfAborted();
  return decodeHistoricalBlindSpotScene(await decodeHistoricalTransport(transfer));
}

function Values({
  row,
  description,
  onLocate,
}: {
  row: HistoricalInOut;
  description: unknown;
  onLocate: () => void;
}) {
  return (
    <section data-source-element={row.elementId}>
      <h3>{row.title}</h3>
      <dl>
        {row.controls.map(({ bindingId, label, control }) => {
          const labels = row.outputValueLabels[bindingId];
          const value =
            labels?.[String(control.baselineValue)] ??
            String(control.baselineValue) + ' ' + control.unitId;
          return (
            <div key={bindingId} data-source-binding={bindingId}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          );
        })}
      </dl>
      {typeof description === 'string' && (
        <details>
          <summary>Ver no Inspetor</summary>
          <div data-source-description={row.elementId}>
            {description.split(/\n\s*\n/).map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>
        </details>
      )}
      <button type="button" onClick={onLocate}>
        Vista 3D
      </button>
    </section>
  );
}
export function HistoricalBlindSpotViewer() {
  const [consented, setConsented] = useState(referredAfterNotice),
    [retry, setRetry] = useState(0);
  const [model, setModel] = useState<HistoricalBlindSpotScene | null>(null);
  const [error, setError] = useState(''),
    [ready, setReady] = useState(false);
  const [viewIndex, setViewIndex] = useState(0),
    [moment, setMoment] = useState(0);
  const [playing, setPlaying] = useState(false),
    [comparison, setComparison] = useState(-1);
  const [tourStep, setTourStep] = useState(-1);
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<ReturnType<typeof mountHistoricalScene> | null>(null);
  const timeline = useRef(moment);
  timeline.current = moment;
  const storyboard = useRef<HTMLElement>(null),
    facts = useRef<HTMLElement>(null);
  const lastScene = useRef(-1);
  const reportPanel = useRef<HTMLDetailsElement>(null);
  const report = useMemo(() => readHistoricalReport(model?.source.report), [model]);
  useEffect(() => {
    document.title = 'Ponto cego de caminhão fora de estrada · Ecbyts';
    if (!consented) return;
    const controller = new AbortController();
    setError('');
    setReady(false);
    setModel(null);
    setPlaying(false);
    setMoment(0);
    setTourStep(-1);
    setComparison(-1);
    setViewIndex(0);
    lastScene.current = -1;
    void readPublication(controller.signal)
      .then((m) => {
        if (!controller.signal.aborted) setModel(m);
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : 'Leitura do arquivo indisponível.');
      });
    return () => controller.abort();
  }, [consented, retry]);
  useEffect(() => {
    if (!model || !host.current) return;
    let active = true;
    try {
      const renderer = mountHistoricalScene(host.current, model);
      live.current = renderer;
      void renderer.ready
        .then(() => {
          if (active) setReady(true);
        })
        .catch(() => {
          if (active) {
            setError('Não foi possível desenhar os modelos 3D originais.');
            setReady(false);
            renderer.dispose();
            live.current = null;
          }
        });
      return () => {
        active = false;
        if (live.current === renderer) {
          renderer.dispose();
          live.current = null;
        }
      };
    } catch {
      setError('O navegador não conseguiu iniciar a visualização 3D.');
    }
  }, [model]);
  const index = Math.min(model ? model.campaigns.length - 1 : 0, Math.floor(moment));
  const chosenView = model?.scenes[viewIndex];
  const frameView = chosenView?.campaignsStart.length
    ? model?.scenes.findIndex((v) => v.campaignsStart.includes(model.campaigns[index]!.id))
    : undefined;
  const displayedView = frameView !== undefined && frameView >= 0 ? frameView : viewIndex;
  useEffect(() => {
    if (!model || !ready || !live.current) return;
    if (lastScene.current !== displayedView) {
      live.current.setView(model.scenes[displayedView]!);
      lastScene.current = displayedView;
    }
    live.current.applyTime(moment, model.scenes[displayedView]);
  }, [model, ready, displayedView, moment]);
  useEffect(() => {
    if (!model || !playing) return;
    const final = model.campaigns.length - 1,
      start = performance.now(),
      first = timeline.current >= final ? 0 : timeline.current;
    let next = 0,
      last = -100;
    function advance(t: number) {
      if (t - last >= 70) {
        const part = Math.min(final, first + (t - start) / 1600);
        setMoment(part);
        last = t;
        if (part >= final) {
          setPlaying(false);
          return;
        }
      }
      next = requestAnimationFrame(advance);
    }
    next = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(next);
  }, [model, playing]);
  function selectView(i: number) {
    if (!model) return;
    setPlaying(false);
    setViewIndex(i);
    const selected = model.scenes[i]!,
      id = selected.campaignsStart[0],
      index = model.campaigns.findIndex((c) => c.id === id);
    if (index >= 0) setMoment(index);
    else if (i === 0) setMoment(0);
    live.current?.setView(selected);
  }
  function selectMoment(i: number) {
    if (!model) return;
    setPlaying(false);
    setMoment(i);
    const j = model.scenes.findIndex((v) => v.campaignsStart.includes(model.campaigns[i]!.id));
    if (j >= 0) setViewIndex(j);
  }

  const io = model?.inOut.find((row) => row.referenceCampaignId === model.campaigns[index]?.id);
  const compared = model?.inOut.find(
    (row) => row.referenceCampaignId === model.campaigns[comparison]?.id,
  );
  function readings(row: HistoricalInOut) {
    const element = model?.elements.find((e) => e.id === row.elementId);
    return (
      <Values
        row={row}
        description={element?.data.description}
        onLocate={() => {
          const campaign =
            model?.campaigns.findIndex((c) => c.id === row.referenceCampaignId) ?? -1;
          if (campaign >= 0) selectMoment(campaign);
          host.current?.focus({ preventScroll: true });
          host.current?.scrollIntoView({ block: 'center' });
        }}
      />
    );
  }
  const tour = model?.tours[0],
    step = tour?.steps[tourStep];
  const tourSection = useRef<HTMLElement>(null);
  const tourHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (tourStep < 0) return;
    const raf = requestAnimationFrame(() => {
      tourHeading.current?.focus({ preventScroll: true });
      tourSection.current?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(raf);
  }, [tourStep]);
  function showTour(i: number) {
    if (tour) setTourStep(i);
  }
  function inspectTourTarget() {
    const target = step?.target.includes('storyboard')
      ? storyboard.current
      : step?.target.includes('report')
        ? facts.current
        : host.current;
    if (target === facts.current && reportPanel.current) reportPanel.current.open = true;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'center' });
  }
  return (
    <main class="historical-viewer">
      <header>
        <a href={pagePath}>Voltar à publicação</a>
        <h1>Ponto cego de caminhão fora de estrada</h1>
      </header>
      {!consented && (
        <section class="historical-consent">
          <p>{notice}</p>
          <button type="button" onClick={() => setConsented(true)}>
            Li o aviso e quero abrir o cenário em 3D
          </button>
        </section>
      )}
      {consented && error && (
        <section role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => setRetry((n) => n + 1)}>
            Tentar novamente
          </button>
        </section>
      )}
      {consented && !error && !ready && <p role="status">Carregando o cenário original…</p>}
      {model && !error && (
        <>
          <div class="historical-stage" ref={host} tabIndex={-1} data-testid="historical-stage" />
          {ready && (
            <>
              <section
                ref={storyboard}
                tabIndex={-1}
                class="historical-navigation"
                aria-label="Vistas e momentos"
              >
                <label>
                  Vista
                  <select
                    value={displayedView}
                    onChange={(e) => selectView(Number(e.currentTarget.value))}
                  >
                    {model.scenes.map((v, i) => (
                      <option key={v.id} value={i}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Momento
                  <select
                    value={index}
                    onChange={(e) => selectMoment(Number(e.currentTarget.value))}
                  >
                    {model.campaigns.map((c, i) => (
                      <option key={c.id} value={i}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" onClick={() => setPlaying((p) => !p)}>
                  {playing ? 'Pausar movimento' : 'Reproduzir movimento'}
                </button>
                <label>
                  Linha do tempo
                  <input
                    type="range"
                    min={0}
                    max={model.campaigns.length - 1}
                    step=".01"
                    value={moment}
                    onInput={(e) => {
                      setPlaying(false);
                      setMoment(Number(e.currentTarget.value));
                    }}
                    aria-valuetext={model.campaigns[index]?.name}
                  />
                </label>
              </section>
              <details class="historical-details">
                <summary>Comparar condições dos momentos (In-Out)</summary>
                <label>
                  Comparar com
                  <select
                    value={comparison}
                    onChange={(e) => setComparison(Number(e.currentTarget.value))}
                  >
                    <option value={-1}>Selecionar outro momento</option>
                    {model.campaigns.map((c, i) => (
                      <option value={i} key={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div class="historical-values">
                  {io && readings(io)}
                  {compared && comparison !== index && readings(compared)}
                </div>
              </details>
              {tour && (
                <section ref={tourSection} class="historical-tour" aria-label="Visita guiada">
                  {step ? (
                    <>
                      <p>
                        {tour.name} · {tourStep + 1} de {tour.steps.length}
                      </p>
                      <h2 ref={tourHeading} tabIndex={-1}>
                        {step.title}
                      </h2>
                      <p class="historical-narrative" tabIndex={0}>
                        {step.body}
                      </p>
                      <button type="button" onClick={inspectTourTarget}>
                        Ver área indicada
                      </button>
                      <button
                        type="button"
                        disabled={tourStep === 0}
                        onClick={() => showTour(tourStep - 1)}
                      >
                        Anterior
                      </button>
                      {tourStep < tour.steps.length - 1 && (
                        <button type="button" onClick={() => showTour(tourStep + 1)}>
                          Próximo
                        </button>
                      )}
                      <button type="button" onClick={() => setTourStep(-1)}>
                        Encerrar visita
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => showTour(0)}>
                      Iniciar visita guiada
                    </button>
                  )}
                </section>
              )}
              <section ref={facts} tabIndex={-1} aria-label="Relatório do cenário">
                {report && (
                  <details ref={reportPanel}>
                    <summary>{report.title}</summary>
                    {report.blocks}
                  </details>
                )}
                <p>{notice}</p>
              </section>
            </>
          )}
        </>
      )}
    </main>
  );
}
