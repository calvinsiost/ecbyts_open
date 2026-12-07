// AGPL-3.0-only — Clean-room Contextual Help Router, Plain-Language Glossary & Lay Mode Engine (AT-127, AT-191).

import {
  buildFaqAnchorHref,
  resolveFaqEntryByTermOrAnchor,
  type CanonicalFaqAnchorId,
} from './faqAndGlossaryEngine.ts';
import type { PublicLocale } from './publicSurfacesSeoRouter.ts';

export interface GlossaryTermEntry {
  readonly termId: string;
  readonly technicalLabelPtBr: string;
  readonly layLabelPtBr: string;
  readonly oneLineSummaryPtBr: string;
  readonly detailedExplanationPtBr: string;
  readonly whyItMattersPtBr: string;
  readonly relatedMetricKey?: string;
  readonly faqAnchor?: CanonicalFaqAnchorId;
  readonly faqHref?: string;
}

export function resolveGlossaryFaqHref(termId: string, locale: PublicLocale = 'pt-BR'): string {
  return buildFaqAnchorHref(resolveFaqEntryByTermOrAnchor(termId).anchorId, locale);
}

export interface ContextualScreenHelp {
  readonly screenKey: string;
  readonly titlePtBr: string;
  readonly goalPtBr: string;
  readonly quickStepsPtBr: readonly string[];
  readonly keyTermIds: readonly string[];
  readonly docsAnchorHref: string;
}

export const ECBYTS_GLOSSARY_TERMS: readonly GlossaryTermEntry[] = Object.freeze([
  Object.freeze({
    termId: 'logical_shadow',
    technicalLabelPtBr: 'Sombra Lógica (ex.: 9/25)',
    layLabelPtBr: 'Áreas sem amostra (pontos cegos)',
    oneLineSummaryPtBr: 'Partes do terreno que estão longe de qualquer poço ou medição real.',
    detailedExplanationPtBr:
      'O mapa é dividido em 25 células de auditoria espacial. Toda célula a mais de 28 metros de qualquer amostra medida entra em "Sombra Lógica" — significa que o sistema se recusa a fingir conformidade onde ninguém mediu de verdade.',
    whyItMattersPtBr:
      'Reduzir áreas sem amostra diminui a incerteza financeira em reais e libera a emissão da Autodeclaração ISO 14021 (limite máximo de 12% sem amostra).',
    relatedMetricKey: 'remediation-shadow',
  }),
  Object.freeze({
    termId: 'ecbt_score',
    technicalLabelPtBr: 'ECBT Score Líquido (BRL)',
    layLabelPtBr: 'Saldo Financeiro do Projeto (R$)',
    oneLineSummaryPtBr: 'Valor estimado do ativo menos passivos de remediação, multas prováveis e desconto por falta de dados.',
    detailedExplanationPtBr:
      'Traduz o diagnóstico técnico em reais com margem de incerteza (± R$). Quanto menos violações e menos áreas sem amostra, menor o passivo e maior a previsibilidade para diretoria, bancos e auditorias.',
    whyItMattersPtBr:
      'Permite comparar cenários técnicos (ex.: duas tecnologias de remediação ou duas chaves .ecbt) em linguagem econômica auditável.',
    relatedMetricKey: 'ecbt-net-brl',
  }),
  Object.freeze({
    termId: 'eis_score',
    technicalLabelPtBr: 'EIS 3CTA+T (Suporte de Integridade)',
    layLabelPtBr: 'Nota de Confiabilidade dos Dados (0 a 5)',
    oneLineSummaryPtBr: 'Mede transparência, auditabilidade, completude, atualidade e consistência dos dados sem permitir maquiagem.',
    detailedExplanationPtBr:
      'Usa média geométrica não-compensatória: se transparência ou auditabilidade forem baixas (<= 2), um veto automático trava o índice para impedir que uma nota alta esconda falhas graves de rastreabilidade.',
    whyItMattersPtBr:
      'Garante que decisões econômicas e selos só sejam emitidos sobre dados completos e rastreáveis.',
    relatedMetricKey: 'eis-score5',
  }),
  Object.freeze({
    termId: 'vi_vp',
    technicalLabelPtBr: 'VP e VI (Excedências)',
    layLabelPtBr: 'Alerta Preventivo e Limite Crítico',
    oneLineSummaryPtBr: 'VP é o sinal amarelo (prevenção) e VI é o sinal vermelho (intervenção obrigatória).',
    detailedExplanationPtBr:
      'Valor de Prevenção (VP) indica que a concentração começou a subir e merece monitoramento reforçado. Valor de Intervenção (VI) significa que o limite legal ou do Preset foi ultrapassado e exige plano de ação.',
    whyItMattersPtBr:
      'Permite enxergar o problema antes de virar emergência ou gerar multa ambiental.',
    relatedMetricKey: 'exceedances',
  }),
  Object.freeze({
    termId: 'gut_progress',
    technicalLabelPtBr: 'Avanço Ponderado GUT',
    layLabelPtBr: 'Cumprimento das Obrigações da Licença (%)',
    oneLineSummaryPtBr: 'Mede quanto das condicionantes da licença já foi entregue, dando peso maior às mais graves e urgentes.',
    detailedExplanationPtBr:
      'GUT significa Gravidade × Urgência × Tendência. Uma condicionante vencida e crítica pesa muito mais no percentual do que uma tarefa simples com prazo longo.',
    whyItMattersPtBr:
      'Evita perder a validade da licença ambiental por esquecer uma obrigação de alto risco.',
    relatedMetricKey: 'gut-progress',
  }),
  Object.freeze({
    termId: 'preset',
    technicalLabelPtBr: 'Preset Abstrato (ecbt.preset/1.0.0)',
    layLabelPtBr: 'Pacote de Regras & Limites',
    oneLineSummaryPtBr: 'Conjunto plugável de limites, custos unitários e gatilhos SE → ENTÃO que você encaixa sobre qualquer chave .ecbt.',
    detailedExplanationPtBr:
      'Separa os dados brutos da sua operação (chave .ecbt) das regras que avaliam esses dados (norma CONAMA/CETESB, NR-15, ANM 95, meta interna ESG ou regra própria). Você pode testar a mesma chave sob 2 Presets diferentes lado a lado.',
    whyItMattersPtBr:
      'Torna o ecbyts universal para qualquer setor, impede manipulação de custos nos Prêmios /prize e calcula automaticamente quanto o território ainda suporta.',
  }),
  Object.freeze({
    termId: 'multd',
    technicalLabelPtBr: 'MULTD (Multi-Chaves .ecbt Lado a Lado)',
    layLabelPtBr: 'Comparação Simultânea de Modelos',
    oneLineSummaryPtBr: 'Permite manter várias chaves .ecbt abertas em abas no mesmo local e comparar duas chaves lado a lado.',
    detailedExplanationPtBr:
      'Você pode abrir a Chave A (ex.: situação atual ou entrega de um modelador) e a Chave B (ex.: pós-remediação ou entrega concorrente) em duas cenas 3D sincronizadas com diferença automática em reais, capacidade de suporte e gatilhos.',
    whyItMattersPtBr:
      'Acelera revisão técnica, auditorias, decisões de investimento e avaliação cega do Responsável Técnico.',
  }),
  Object.freeze({
    termId: 'iso14021_seal',
    technicalLabelPtBr: 'Autodeclaração ISO 14021 + Hash SHA-256',
    layLabelPtBr: 'Selo Verificável com Impressão Digital',
    oneLineSummaryPtBr: 'Declaração de primeira parte travada por código matemático único que detecta qualquer alteração posterior.',
    detailedExplanationPtBr:
      'Se alguém alterar um único número do projeto depois de emitir o selo, o código SHA-256 muda imediatamente e o verificador público (/verify-stamp) acusa divergência. Não substitui auditoria de terceira parte.',
    whyItMattersPtBr:
      'Dá transparência verificável para clientes, bancos, órgãos ambientais e sociedade.',
  }),
  Object.freeze({
    termId: 'vr_cma',
    technicalLabelPtBr: 'VRQ e CMA (Referência e Risco Tier 2)',
    layLabelPtBr: 'Nível Natural e Limite Máximo Seguro',
    oneLineSummaryPtBr: 'VRQ é a concentração natural do solo limpo; CMA é o máximo aceitável para proteger saúde humana.',
    detailedExplanationPtBr:
      'Enquanto VP e VI são valores genéricos de norma, o CMA (Concentração Máxima Aceitável) é calculado sob medida para o risco toxicológico do local (Tier 2).',
    whyItMattersPtBr:
      'Evita gastar milhões remediando o que já é seguro ou subestimar riscos reais perto de moradores.',
  }),
  Object.freeze({
    termId: 'conama_cetesb',
    technicalLabelPtBr: 'CONAMA 420 / CETESB DD 125 & DD 38',
    layLabelPtBr: 'Normas Oficiais de Áreas Contaminadas',
    oneLineSummaryPtBr: 'Regras brasileiras oficiais para investigar, avaliar risco e remediar solo e água subterrânea.',
    detailedExplanationPtBr:
      'Estabelecem as etapas do Gerenciamento de Áreas Contaminadas (GAC) e os valores orientadores de qualidade usados em licenciamento e fiscalização.',
    whyItMattersPtBr:
      'Garante que o diagnóstico do gêmeo digital fale a língua oficial aceita por órgãos ambientais.',
  }),
  Object.freeze({
    termId: 'plume_well',
    technicalLabelPtBr: 'Pluma de Contaminação & Poço de Monitoramento',
    layLabelPtBr: 'Mancha Subterrânea e Ponto de Coleta',
    oneLineSummaryPtBr: 'A pluma é o caminho que o contaminante percorre na água subterrânea; o poço é o tubo onde se mede a concentração.',
    detailedExplanationPtBr:
      'Os poços de monitoramento (PM-01, PM-02…) permitem medir o nível d’água e coletar amostras químicas ao longo do tempo para acompanhar se a pluma cresce ou recua.',
    whyItMattersPtBr:
      'Sem poços bem posicionados, o modelo fica com Áreas sem Amostra (Sombra) e alta incerteza.',
  }),
  Object.freeze({
    termId: 'merkle_uncertainty',
    technicalLabelPtBr: 'Árvore de Merkle & Incerteza (GUM / Monte Carlo)',
    layLabelPtBr: 'Rastreabilidade das Amostras e Margem de Erro',
    oneLineSummaryPtBr: 'Liga cada número final ao arquivo bruto do laboratório e mostra a faixa realista (± R$ e P5–P95).',
    detailedExplanationPtBr:
      'A Árvore de Merkle encadeia hashes de cada dado importado; a propagação de incerteza calcula o melhor caso (P5), o mais provável (P50) e o pior caso (P95).',
    whyItMattersPtBr:
      'Impede números mágicos sem margem de erro e prova a origem exata de cada dado em auditorias.',
  }),
  Object.freeze({
    termId: 'prize_split',
    technicalLabelPtBr: 'Prêmios Cegos /prize (80% / 15% / 5%)',
    layLabelPtBr: 'Competição Técnica Justa com Rateio Proporcional',
    oneLineSummaryPtBr: '80% vai aos Data Modelers aprovados às cegas pelo RT, 15% às chaves .ecbt open-source gratuitas usadas no final e 5% a ONGs ambientais open-source.',
    detailedExplanationPtBr:
      'A Ecbyts cobra 0% sobre o fundo do prêmio e se remunera por Licenças, Cobrança dos Selos e Marketplace. Tudo com dados e custos congelados no Preset.',
    whyItMattersPtBr:
      'Alinha o incentivo econômico para menor custo real, ciência aberta e avaliação 100% sem viés.',
  }),
  Object.freeze({
    termId: 'censored_lq',
    technicalLabelPtBr: 'Dados Censurados (<LD / <LQ)',
    layLabelPtBr: 'Abaixo do Limite do Equipamento',
    oneLineSummaryPtBr: 'Quando o laboratório não detecta a substância, o valor real fica entre zero e o limite do aparelho — nunca é forçado a zero.',
    detailedExplanationPtBr:
      'O ecbyts aplica métodos estatísticos reconhecidos (Kaplan-Meier, ROS e MLE) em vez de substituir silenciosamente <LQ por zero.',
    whyItMattersPtBr:
      'Evita subestimar contaminação em baixas concentrações e reprovação por auditores.',
  }),
]);

export const HELP_MODAL_DOCS_ANCHORS = Object.freeze([
  '/docs#guia-rapido',
  '/docs#solvers-fisicos',
  '/docs#normas-gac',
  '/docs#custodia-selo',
  '/docs#ia-lgpd',
] as const);

export const CONTEXTUAL_SCREEN_HELP_MAP: Readonly<Record<string, ContextualScreenHelp>> = Object.freeze({
  studio: Object.freeze({
    screenKey: 'studio',
    titlePtBr: 'Estúdio MULTD (3D, 2D e 2 Chaves Lado a Lado)',
    goalPtBr: 'Visualize e edite seu projeto no 3D, alterne entre abas de chaves .ecbt ou compare 2 chaves lado a lado.',
    quickStepsPtBr: Object.freeze([
      'Use o botão esquerdo para girar a cena 3D e a roda do mouse para dar zoom.',
      'Clique com o botão direito em qualquer elemento ou no fundo 3D para abrir ações rápidas e ligar/desligar camadas.',
      'Clique em "+ Nova Chave" no topo para abrir outro estudo em aba, ou em "Ver 2 Chaves Lado a Lado" para comparar cenários e Presets.',
      'Arraste arquivos CSV, JSON ou .ecbt diretamente para cima da tela 3D para importar dados.',
    ]),
    keyTermIds: Object.freeze(['multd', 'logical_shadow', 'preset', 'ecbt_score']),
    docsAnchorHref: '/docs#guia-rapido',
  }),
  solvers: Object.freeze({
    screenKey: 'solvers',
    titlePtBr: 'Simuladores Físicos 4D, Geoestatística e Valoração',
    goalPtBr: 'Ajuste parâmetros físicos (escoamento, transporte de pluma, estabilidade de talude, dispersão no ar) e veja impacto imediato.',
    quickStepsPtBr: Object.freeze([
      'Arraste os controles deslizantes à esquerda para simular cenários de solo, água subterrânea, taludes e ar.',
      'Acompanhe à direita o volume contaminado, a área sem amostra (Sombra) e a faixa de incerteza do ECBT Score em reais.',
    ]),
    keyTermIds: Object.freeze(['ecbt_score', 'logical_shadow', 'eis_score']),
    docsAnchorHref: '/docs#solvers-fisicos',
  }),
  compliance: Object.freeze({
    screenKey: 'compliance',
    titlePtBr: 'Conformidade Normativa, Presets e Licenças (GUT)',
    goalPtBr: 'Confira quais pontos estão dentro do padrão, em alerta preventivo ou acima do limite crítico, além do prazo das licenças.',
    quickStepsPtBr: Object.freeze([
      'Verifique primeiro as linhas em vermelho (acima do limite crítico) e amarelo (alerta preventivo).',
      'Acompanhe a barra de condicionantes no rodapé para evitar atraso em obrigações críticas da licença.',
    ]),
    keyTermIds: Object.freeze(['vi_vp', 'gut_progress', 'preset']),
    docsAnchorHref: '/docs#normas-gac',
  }),
  seal: Object.freeze({
    screenKey: 'seal',
    titlePtBr: 'Autodeclaração Ambiental ISO 14021 e Integridade',
    goalPtBr: 'Emita o manifesto assinado do projeto e confira se todas as travas físicas automáticas (L1) foram aprovadas.',
    quickStepsPtBr: Object.freeze([
      'Preencha o nome do declarante e o registro profissional (CREA/CRQ/CFT/CAU).',
      'Clique em "Emitir Declaração" para gerar a impressão digital verificável no portal público /verify-stamp.',
    ]),
    keyTermIds: Object.freeze(['iso14021_seal', 'eis_score', 'logical_shadow']),
    docsAnchorHref: '/docs#custodia-selo',
  }),
  assistantMarket: Object.freeze({
    screenKey: 'assistantMarket',
    titlePtBr: 'Assistente IA (Proteção LGPD) & Catálogo Público',
    goalPtBr: 'Faça perguntas técnicas sobre o projeto ativo com mascaramento automático de dados pessoais antes de enviar à IA.',
    quickStepsPtBr: Object.freeze([
      'Digite sua dúvida sobre a chave aberta ou escolha um atalho de pergunta rápida.',
      'Confira o selo de proteção LGPD que oculta CPF, e-mail e chaves automaticamente no seu navegador.',
    ]),
    keyTermIds: Object.freeze(['ecbt_score', 'preset', 'multd']),
    docsAnchorHref: '/docs#ia-lgpd',
  }),
});

export interface LayModeLabels {
  readonly kpiEcbt: string;
  readonly kpiEis: string;
  readonly kpiExceedances: string;
  readonly kpiGut: string;
  readonly kpiShadowProvision: string;
  readonly shadowToggleOn: string;
  readonly shadowToggleOff: string;
}

export function resolveUiLabelsForMode(layMode: boolean): LayModeLabels {
  if (layMode) {
    return Object.freeze({
      kpiEcbt: 'Saldo Ambiental (R$)',
      kpiEis: 'Confiabilidade dos Dados',
      kpiExceedances: 'Limites Estourados',
      kpiGut: 'Obrigações em Dia',
      kpiShadowProvision: 'Custo Est. · Sem Amostra',
      shadowToggleOn: 'Áreas sem amostra: ON',
      shadowToggleOff: 'Áreas sem amostra: OFF',
    });
  }
  return Object.freeze({
    kpiEcbt: 'ECBT Score Líquido',
    kpiEis: 'Integridade (EIS)',
    kpiExceedances: 'Excedências VI',
    kpiGut: 'Licenças (GUT)',
    kpiShadowProvision: 'Provisão · Sem Amostra',
    shadowToggleOn: 'Áreas sem amostra (Sombra): ON',
    shadowToggleOff: 'Áreas sem amostra (Sombra): OFF',
  });
}

export function getContextualHelpForTab(tabId: string): ContextualScreenHelp {
  if (tabId === 'ingestionBi' || tabId === 'engineeringDeep' || tabId === 'operatorCas') {
    return CONTEXTUAL_SCREEN_HELP_MAP['solvers']!;
  }
  if (tabId === 'ghgLca' || tabId === 'complianceDeep') {
    return CONTEXTUAL_SCREEN_HELP_MAP['compliance']!;
  }
  if (tabId === 'formalOpt' || tabId === 'custodyDeep') {
    return CONTEXTUAL_SCREEN_HELP_MAP['seal']!;
  }
  if (tabId === 'catalog' || tabId === 'accountCommunity') {
    return CONTEXTUAL_SCREEN_HELP_MAP['assistantMarket']!;
  }
  return CONTEXTUAL_SCREEN_HELP_MAP[tabId] ?? CONTEXTUAL_SCREEN_HELP_MAP['studio']!;
}

function normalizeForAccentInsensitiveSearch(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function searchGlossaryTerms(query: string): readonly GlossaryTermEntry[] {
  const q = normalizeForAccentInsensitiveSearch(query);
  if (q.length === 0) return ECBYTS_GLOSSARY_TERMS;
  return ECBYTS_GLOSSARY_TERMS.filter((entry) => {
    const hay = normalizeForAccentInsensitiveSearch(
      `${entry.technicalLabelPtBr} ${entry.layLabelPtBr} ${entry.oneLineSummaryPtBr} ${entry.detailedExplanationPtBr} ${entry.whyItMattersPtBr}`,
    );
    return hay.includes(q);
  });
}
