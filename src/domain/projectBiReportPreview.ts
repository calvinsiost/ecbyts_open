// AGPL-3.0-only
import type { TwinProjectSnapshot, TwinScoreReport } from '../contracts/types.ts';
import { NORMATIVE_CATALOG_EDITION } from './normativeCatalog.ts';
import { canonicalSnapshotDigest } from './sealAttestation.ts';
import { buildReproducibleReportIr } from './reproducibleReportGenerator.ts';

export interface ProjectBiReportPreviewOptions {
  readonly regulatoryProfileSummaryPtBr?: string | null;
  readonly isIllustrativeScreening?: boolean;
}

/** This local preview has no verified technical signatory or issuing organization. */
export async function buildProjectBiReportPreview(
  snapshot: TwinProjectSnapshot,
  scores: TwinScoreReport,
  logicalShadowCells: number,
  activeNormsCount: number,
  generatedAtIso: string,
  options?: ProjectBiReportPreviewOptions,
) {
  const sourceYear = new Date(snapshot.updatedAtIso).getUTCFullYear();
  const generatedYear = new Date(generatedAtIso).getUTCFullYear();
  if (!Number.isFinite(sourceYear) || !Number.isFinite(generatedYear)) {
    throw new Error('Data da revisão ou da geração inválida.');
  }
  const hash = await canonicalSnapshotDigest(snapshot);
  const sourceId = `snapshot-${hash}`;
  const catalogRefId = 'catalogo-normativo-verificado';
  const valuationUnavailable =
    snapshot.observations.length === 0 || scores.valuationAvailable === false;
  const explicitProfileSummary = options?.regulatoryProfileSummaryPtBr?.trim() ?? '';
  const hasExplicitProfile = explicitProfileSummary.length > 0;
  const hasAppliedNorms = Number.isFinite(activeNormsCount) && activeNormsCount > 0;

  const regulatoryParagraph = hasExplicitProfile
    ? explicitProfileSummary
    : hasAppliedNorms
      ? 'A contagem preliminar de normas depende da configuração explícita de jurisdição, porte, potencial poluidor e efetivo do empreendimento; confirme o perfil regulatório antes de utilizar este valor em parecer.'
      : 'Nenhuma norma ou perfil regulatório foi aplicado a este projeto até o momento; configure explicitamente jurisdição, porte, potencial poluidor e efetivo antes de emitir avaliação de aplicabilidade normativa.';

  const screeningReferenceTitle = hasExplicitProfile
    ? options?.isIllustrativeScreening === false
      ? 'Triagem regulatória calculada para o perfil configurado do empreendimento'
      : 'Triagem regulatória calculada com hipóteses de cenário informadas no painel'
    : hasAppliedNorms
      ? 'Triagem regulatória calculada a partir de parâmetros preliminares sujeitos a confirmação'
      : 'Triagem regulatória pendente de configuração explícita do empreendimento';

  const paragraphs: string[] = [
    regulatoryParagraph,
    `O projeto ${snapshot.title} contém ${snapshot.observations.length} observações. O resumo usa a revisão ${hash}.`,
  ];
  if (valuationUnavailable) {
    paragraphs.push(
      'Valoração patrimonial indisponível: projeto sem observações analíticas ou premissa patrimonial cadastrada (nenhum valor padrão foi fabricado).',
    );
  }
  paragraphs.push(
    `Catálogo normativo aplicado (${NORMATIVE_CATALOG_EDITION.catalogVersion}): ${NORMATIVE_CATALOG_EDITION.cetesbEdition} e ${NORMATIVE_CATALOG_EDITION.conamaEdition}.`,
  );

  return buildReproducibleReportIr({
    unsignedPreview: true,
    reportId: `REP-${snapshot.projectId}-${hash}`,
    template: snapshot.vertical === 'contaminated_sites' ? 'gac_technical' : 'executive_esg_brief',
    targetFormat: 'markdown',
    locale: 'pt-BR',
    generatedAtIso,
    organizationName: 'Organização não informada',
    projectTitle: snapshot.title,
    twinOriginHash: hash,
    technicalResponsible: { name: '', council: '', registrationId: '' },
    kpis: {
      ecbtScoreBrl: scores.ecbtNetValueBrl,
      ecbtUncertaintyBrl: scores.uncertaintyBandBrl,
      eisScore: scores.eisScore5,
      eisVetoed: scores.eisAxes.vetoTriggered,
      shadowAreaFraction: logicalShadowCells / 25,
      activeNormsCount,
      sourceRefId: sourceId,
    },
    sections: [{
      sectionId: 'sintese',
      title: 'Origem dos indicadores',
      paragraphs,
      sourceRefIds: [sourceId, 'triagem-do-painel', catalogRefId],
    }],
    references: [{
      id: sourceId,
      authors: ['Modelo digital do projeto'],
      title: `${snapshot.title} · ${snapshot.projectId} · SHA-256 ${hash}`,
      publisherOrNorm: 'Dados da revisão usada nesta prévia',
      year: sourceYear,
    }, {
      id: 'triagem-do-painel',
      authors: ['Painel de análise'],
      title: screeningReferenceTitle,
      publisherOrNorm: 'Avaliação de cenário, sem determinação de aplicabilidade jurídica ao empreendimento',
      year: generatedYear,
      accessedAtIso: generatedAtIso,
    }, {
      id: catalogRefId,
      authors: ['CETESB', 'CONAMA'],
      title: `${NORMATIVE_CATALOG_EDITION.cetesbEdition} e ${NORMATIVE_CATALOG_EDITION.conamaEdition}`,
      publisherOrNorm: `Catálogo normativo verificado (${NORMATIVE_CATALOG_EDITION.catalogVersion})`,
      year: 2021,
      accessedAtIso: generatedAtIso,
    }],
  });
}
