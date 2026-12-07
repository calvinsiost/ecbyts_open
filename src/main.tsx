// AGPL-3.0-only — Clean-room Preact bootstrap & deferred zero-PII error/funnel beacon for ecbyts-zero.

import { render } from 'preact';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './ui/App.tsx';

const mountNode = document.getElementById('app');
if (!mountNode) {
  throw new Error('Elemento raiz #app não encontrado no documento HTML.');
}

if (location.pathname === '/app/historico-ponto-cego') {
  void import('./ui/HistoricalBlindSpotViewer.tsx')
    .then(({ HistoricalBlindSpotViewer }) => render(<HistoricalBlindSpotViewer />, mountNode))
    .catch(() => { mountNode.textContent = 'Não foi possível carregar o visualizador. Recarregue a página.'; });
} else {
  render(<App />, mountNode);
  void import('./ui/clientZeroPiiBeacon.ts').then((m) => m.installLightweightClientTelemetry());
}
