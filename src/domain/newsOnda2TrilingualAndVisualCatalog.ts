// AGPL-3.0-only — Clean-room Onda 2 /news Trilingual Bodies (EN-US / ES-ES), Procedural Technical SVG Schematics,
// Guided Tour Launch Cards & Rescued Institutional/Product Flagship Articles (AT-188 / v0.0.55).
// Pure TypeScript module (server_wired): zero node:* imports, zero window.*, zero inline style="" attributes, 0 B in /app bundle.

import {
  escapeHtml,
  escapeXml,
  type LocalizedFamilyTextMap,
  type PublicLocaleFamily,
} from './publicSurfacesSeoRouter.ts';
import type {
  NewsAdversarialClaimRecord,
  NewsArticleAdversarialAudit,
} from './newsAdversarialClaimGate.ts';
import type { ShowcaseCaseId } from './showcaseCasesAndSystemicLens.ts';

export interface TrilingualSectionPair {
  readonly en: readonly { readonly heading: string; readonly body: string }[];
  readonly es: readonly { readonly heading: string; readonly body: string }[];
}

export interface FlagshipNewsArticleSeed {
  readonly slug: string;
  readonly publishedAtIso: string;
  readonly readingTimeMin: number;
  readonly category:
    | 'geoestatistica_gac'
    | 'normas_conformidade'
    | 'custodia_prova_formal'
    | 'gemeos_digitais_3d'
    | 'clima_acv'
    | 'agentes_ia_mcp';
  readonly tags: readonly string[];
  readonly accentHex: string;
  readonly titleByFamily: LocalizedFamilyTextMap;
  readonly summaryByFamily: LocalizedFamilyTextMap;
  readonly sections: readonly { readonly heading: string; readonly body: string }[];
  readonly relatedShowcaseSlug?: ShowcaseCaseId;
  readonly guidedTourId?: string;
}

export interface GuidedTourLinkSpec {
  readonly tourId: string;
  readonly badgeByFamily: LocalizedFamilyTextMap;
  readonly titleByFamily: LocalizedFamilyTextMap;
  readonly ctaByFamily: LocalizedFamilyTextMap;
}

const ONDA2_AUDIT_DATE_ISO = '2026-11-27T14:30:00Z';
const ONDA2_AUDITOR_PROTOCOL =
  'ecbyts.adversarial-claim-gate/1.0.0 (AT-188 Onda 2 clean-room editorial & trilingual verification)';

function sec(heading: string, body: string): { readonly heading: string; readonly body: string } {
  return Object.freeze({ heading, body });
}

function makeAudit(
  slug: string,
  claims: readonly NewsAdversarialClaimRecord[],
): NewsArticleAdversarialAudit {
  return Object.freeze({
    slug,
    auditedAtIso: ONDA2_AUDIT_DATE_ISO,
    auditorProtocol: ONDA2_AUDITOR_PROTOCOL,
    claims: Object.freeze(claims.map((c) => Object.freeze(c))),
  });
}

/**
 * Complete native English (en-US) and Spanish (es-ES) section bodies for all 19 baseline articles
 * + all 8 new Onda 2 flagship articles (27/27 articles with 100% native PT/EN/ES bodies).
 */
export const NEWS_TRILINGUAL_SECTIONS_BY_SLUG: Readonly<Record<string, TrilingualSectionPair>> =
  Object.freeze({
    'krigagem-3d-zona-sombra-logica': {
      en: [
        sec(
          'Why smooth contour maps conceal subsurface uncertainty',
          'In Contaminated Site Management (CSM), smooth concentration contours interpolated via simple inverse-distance weighting often create a false sense of certainty. Three-dimensional ordinary kriging computes optimal spatial weights from field-measured variograms and delivers two inseparable outputs for every subsurface voxel: the estimated concentration and the kriging estimation variance.',
        ),
        sec(
          'Defining the Logical Shadow Zone in spatial auditing',
          'A Logical Shadow Zone marks every portion of the 3D domain where distance to sampled monitoring wells exceeds the variogram range or where normalized estimation variance surpasses the decision threshold. Instead of declaring an unsampled partition compliant by omission, ecbyts-zero explicitly flags volumes lacking sufficient evidentiary coverage.',
        ),
        sec(
          'Optimal borehole placement and campaign efficiency',
          'By combining the 3D variance field with hydraulic gradient direction, licensed engineers pinpoint where the next monitoring well reduces plume volume uncertainty the most. This prevents redundant drilling campaigns and supports defensible investigation plans before environmental agencies.',
        ),
      ],
      es: [
        sec(
          'Por qué los mapas suaves ocultan la incertidumbre del subsuelo',
          'En la Gestión de Áreas Contaminadas (GAC), los mapas de isoconcentración generados por interpolación simple suelen transmitir una falsa sensación de certeza. El kriging ordinario 3D calcula pesos óptimos a partir del variograma medido en campo y entrega dos resultados inseparables por cada vóxel: la concentración estimada y la varianza de kriging.',
        ),
        sec(
          'El concepto de Zona de Sombra Lógica en la auditoría espacial',
          'Llamamos Zona de Sombra Lógica a toda porción del dominio tridimensional donde la distancia a los pozos muestreados supera el alcance del variograma o donde la varianza normalizada excede el umbral aceptable de decisión. En lugar de asumir conformidad por falta de datos, ecbyts-zero señala explícitamente el volumen sin cobertura suficiente.',
        ),
        sec(
          'Malla óptima de sondeo y eficiencia de campaña',
          'Al cruzar el mapa de varianza 3D con el gradiente hidráulico subterráneo, el ingeniero identifica dónde perforar el próximo pozo de monitoreo para maximizar la reducción de incertidumbre volumétrica, evitando campañas redundantes ante la autoridad ambiental.',
        ),
      ],
    },
    'conama-420-cetesb-dd125-triagem-rastreavel': {
      en: [
        sec(
          'From manual spreadsheets to a CAS-indexed normative catalog',
          'Unit conversion mistakes (mg/kg vs. µg/kg or mg/L vs. µg/L) and inconsistent analyte naming across laboratories are frequent root causes of screening errors. Indexing every substance by its unique CAS Registry Number eliminates ambiguity and binds each reading directly to CONAMA Resolution 420/2009 and CETESB Board Decision 125/2021 tables.',
        ),
        sec(
          'VRQ, VP, and VI guidance thresholds explained clearly',
          'Brazilian guidance values act as progressive alert tiers: VRQ (Quality Reference Value) reflects clean background soil; VP (Prevention Value) warns of potential harm to soil and water functions; and VI (Investigation Value, differentiated for agricultural, residential, or industrial land use) triggers detailed risk investigation.',
        ),
        sec(
          'Auditable screening records per partition and campaign',
          'In ecbyts-zero, every exceedance generates a deterministic record capturing measured value, applied threshold, matrix, sampling date, and active normative reference so independent reviewers reproduce the exact same classification without hidden spreadsheet formulas.',
        ),
      ],
      es: [
        sec(
          'De la hoja de cálculo manual al catálogo normativo indexado por CAS',
          'Los errores de conversión de unidades (mg/kg frente a µg/kg o mg/L frente a µg/L) y las variaciones de nombres químicos entre laboratorios son frecuentes en proyectos GAC. Indexar cada analito por su número CAS único elimina ambigüedades y vincula cada resultado con las tablas de CONAMA 420/2009 y CETESB DD 125/2021.',
        ),
        sec(
          'Valores orientadores VRQ, VP y VI explicados con claridad',
          'Los valores orientadores operan como escalones de alerta: VRQ representa la condición natural de referencia; VP señala el umbral de prevención para proteger funciones del suelo y del agua; y VI (diferenciado por uso agrícola, residencial o industrial) exige investigación detallada de riesgo a la salud humana.',
        ),
        sec(
          'Registros auditables por partición y campaña analítica',
          'En ecbyts-zero, cada superación produce un registro determinista con valor medido, límite normativo aplicado, matriz, fecha de campaña e identificador regulatorio, permitiendo reproducir exactamente la clasificación sin fórmulas ocultas.',
        ),
      ],
    },
    'autodeclaracao-iso-14021-sem-greenwashing': {
      en: [
        sec(
          'What ISO 14021 genuinely authorizes for first-party declarations',
          'ISO 14021 governs Type II first-party environmental self-declarations issued under the declarant’s own responsibility with verifiable measurements and explicit scope boundaries. It is distinct from independent third-party accreditation; its strength comes from radical transparency regarding what was measured, when, and what lies outside scope.',
        ),
        sec(
          'Automated blocking of vague green claims under EU Directive 2024/825',
          'Both ISO 14021 and European Directive 2024/825 prohibit unsubstantiated generic environmental labels. The vocabularyGuardCore engine inspects reports and seal text prior to issuance, requiring objective metrics, engineering units, time horizons, and normative citations.',
        ),
        sec(
          'Public QR verification by any citizen, client, or auditor',
          'Every first-party self-declaration issued on the platform is cryptographically bound to its .ecbt v2 container and verifiable at /verify-stamp. Scanning the QR code reveals payload and declaration digests, validity window, covered partition, and any logical shadow zone.',
        ),
      ],
      es: [
        sec(
          'Qué autoriza realmente la norma ISO 14021 en primera parte',
          'La norma ISO 14021 regula las autodeclaraciones ambientales de primera parte emitidas bajo responsabilidad directa del declarante con mediciones verificables y alcance explícito. No equivale a una acreditación independiente de tercera parte; su valor reside en la transparencia sobre qué se midió, cuándo y qué quedó excluido.',
        ),
        sec(
          'Bloqueo automatizado de afirmaciones vagas según la Directiva UE 2024/825',
          'Tanto ISO 14021 como la Directiva Europea 2024/825 prohíben etiquetas ambientales genéricas sin respaldo cuantitativo. El motor vocabularyGuardCore inspecciona informes y sellos antes de su emisión, exigiendo indicador objetivo, unidad de medida, horizonte temporal y referencia normativa.',
        ),
        sec(
          'Verificación pública del sello por cualquier ciudadano o auditor',
          'Cada autodeclaração de 1ª parte queda vinculada criptográficamente al contenedor .ecbt v2 y puede comprobarse en /verify-stamp mediante código QR, exponiendo resúmenes SHA-256, vigencia, partición cubierta y eventual zona de sombra lógica.',
        ),
      ],
    },
    'custodia-ecbt-v2-rfc8785-sha3': {
      en: [
        sec(
          'RFC 8785 canonicalization: identical data always yields identical bytes',
          'In ordinary JSON files, swapping two object keys or adding whitespace completely alters the cryptographic hash even when scientific values are unchanged. RFC 8785 (JSON Canonicalization Scheme — JCS) enforces a unique deterministic serialization across browser and server before hashing.',
        ),
        sec(
          'Why SHA-256 and SHA3-256 are computed in parallel',
          'The .ecbt v2 container computes two mathematically distinct hash families side by side: SHA-256 (Merkle-Damgård construction, FIPS 180-4) and SHA3-256 (Keccak sponge construction, FIPS 202), ensuring multi-decade tamper detection for licensing and remediation archives.',
        ),
        sec(
          'Ingestion Merkle trees and detached Ed25519 signature quorums',
          'Imported laboratory sample batches form leaves of a Merkle tree capable of pinpointing any retroactive edit to a single measurement, while detached Ed25519 signatures allow engineer, laboratory, and reviewer to counter-sign the canonical root cleanly.',
        ),
      ],
      es: [
        sec(
          'Canonicalización RFC 8785: el mismo dato produce siempre el mismo hash',
          'En archivos JSON convencionales, cambiar el orden de dos claves o añadir espacios altera por completo el hash criptográfico sin modificar ningún número científico. El estándar RFC 8785 (JCS) impone una serialización determinista idéntica entre navegador y servidor.',
        ),
        sec(
          'Por qué combinar SHA-256 y SHA3-256 en paralelo',
          'El contenedor .ecbt v2 calcula simultáneamente dos familias matemáticas independientes: SHA-256 (Merkle-Damgård, FIPS 180-4) y SHA3-256 (esponja Keccak, FIPS 202), aportando resiliencia criptográfica durante décadas de seguimiento ambiental.',
        ),
        sec(
          'Árboles de Merkle de ingesta y quórum de firmas Ed25519',
          'Cada lote analítico importado conforma hojas de un árbol de Merkle que detecta cualquier alteración retroactiva en una muestra individual, mientras las firmas separadas Ed25519 permiten que consultor, laboratorio y revisor firmen la misma raíz canónica.',
        ),
      ],
    },
    'gemeo-digital-saneamento-eta-ete': {
      en: [
        sec(
          'Unifying drinking water, wastewater, and energy balances on one 3D map',
          'Water (WTP/ETA) and wastewater treatment plants (WWTP/ETE) often fragment hydraulic operations, electricity bills, and piezometric monitoring into isolated silos. In the ecbyts-zero 3D twin, every flocculator, UASB reactor, clarifier, and polishing pond sits on real SIRGAS 2000 coordinates linked to mass and energy flows.',
        ),
        sec(
          'UASB anaerobic reactors, biofilters, and methane (CH4) cogeneration',
          'Upflow Anaerobic Sludge Blanket (UASB) reactors digest organic load without energy-heavy blowers and generate methane-rich biogas. After H2S scrubbing, CHP gensets convert biogas into plant electricity, lowering operating cost and fugitive emissions under ISO 14064-1.',
        ),
        sec(
          'Subsurface groundwater surveillance around polishing ponds',
          'Even when treated effluent meets CONAMA 430/2011 discharge limits, liner integrity requires subsurface verification. Upgradient and downgradient monitoring wells track nitrate and trace metals, validating containment and feeding the monetary ECBT Score.',
        ),
      ],
      es: [
        sec(
          'Integrando agua potable, aguas residuales y balance energético en un mapa 3D',
          'Las plantas potabilizadoras (ETA) y depuradoras (ETE) suelen separar operación hidráulica, consumo eléctrico e informes piezométricos en silos aislados. En el gemelo 3D de ecbyts-zero, cada tanque, reactor UASB, clarificador y laguna ocupa su coordenada SIRGAS 2000 conectada a flujos de agua, energía y gases.',
        ),
        sec(
          'Reactores anaerobios UASB, biofiltros y cogeneración con metano (CH4)',
          'En la etapa anaerobia UASB, los microorganismos degradan materia orgánica generando biogás rico en metano. Tras el abatimiento de H2S, motogeneradores convierten ese biogás en electricidad para bombeo, reduciendo costos operativos y emisiones fugitivas bajo ISO 14064-1.',
        ),
        sec(
          'Vigilancia hidrogeológica en torno a lagunas de pulimento',
          'Incluso cumpliendo los límites de vertido CONAMA 430/2011, la estanqueidad de geomembranas exige control subterráneo mediante pozos aguas arriba y aguas abajo que vigilan nitratos y metales traza e integran el cálculo del ECBT Score.',
        ),
      ],
    },
    'pegada-hidrica-energetica-data-center-ia': {
      en: [
        sec(
          'PUE and WUE: measuring AI campus energy and water without blind spots',
          'As AI server racks reach 132 kW per cabinet in illustrative 100 MW campus scenarios, thermal management directly impacts local watersheds. Power Usage Effectiveness (PUE) and Water Usage Effectiveness (WUE, ISO/IEC 30134-9) quantify electrical overhead and liters of water evaporated per kWh of compute.',
        ),
        sec(
          '100 MWh BESS storage and fewer diesel generator test runs',
          'Replacing frequent diesel backup testing with LFP Battery Energy Storage Systems (BESS) shaves 230 kV grid peaks, cuts nitrogen oxide (NOx) exhaust, and lowers underground fuel tank leak exposure while SCR catalysts treat emergency standby runs.',
        ),
        sec(
          'Cooling-tower blowdown containment, trace metals, and PFAS surveillance',
          'Cooling blowdown concentrates dissolved salts, corrosion inhibitors, and dielectric fluid residuals. Modeling HDPE containment basins paired with downgradient monitoring wells audits chromium, nickel, and persistent compounds before they reach shallow groundwater.',
        ),
      ],
      es: [
        sec(
          'PUE y WUE: midiendo energía y agua en campus de IA sin puntos ciegos',
          'Con gabinetes de IA que alcanzan 132 kW por rack en escenarios ilustrativos de 100 MW, la disipación térmica presiona las cuencas locales. Los indicadores PUE y WUE (ISO/IEC 30134-9) miden la sobrecarga eléctrica y los litros de agua consumidos por kWh de cómputo.',
        ),
        sec(
          'Baterías BESS de 100 MWh y reducción de pruebas con generadores diésel',
          'La incorporación de bancos de baterías LFP (BESS) absorbe picos de la red de 230 kV, disminuye horas de combustión diésel y emisiones de NOx, y reduce la exposición de tanques subterráneos UST.',
        ),
        sec(
          'Contención de purgas térmicas, metales traza y vigilancia de PFAS',
          'El agua de purga de torres de enfriamiento concentra sales e inhibidores de corrosión. Modelar balsas impermeabilizadas en PEAD vinculadas a pozos de control permite auditar cromo, níquel y compuestos persistentes antes de alcanzar el acuífero.',
        ),
      ],
    },
    'floresta-urbana-microclima-conforto-termico': {
      en: [
        sec(
          'Urban heat islands measured by canopy and edge microclimate sensors',
          'Impervious asphalt and concrete store solar heat and release it overnight. Pairing canopy and street-edge IoT sensors inside the 3D twin captures real temperature and humidity gradients, reaching illustrative cooling reductions around 3.4 °C along continuous tree corridors.',
        ),
        sec(
          'Bioretention rain gardens and shallow aquifer recharge',
          'Beyond canopy shading and evapotranspiration, permeable bioretention soils attenuate stormwater peaks during intense rainfall and filter road runoff particulates before recharge reaches urban streams and shallow wells.',
        ),
        sec(
          'Auditable ecosystem valuation inside ECBT Score',
          'Biomass carbon stock, peak runoff attenuation, and thermal relief for nearby schools and residents are consolidated into transparent monetary valuation bands with explicit uncertainty intervals.',
        ),
      ],
      es: [
        sec(
          'Islas de calor urbanas medidas con sensores de dosel y borde',
          'El asfalto y el hormigón acumulan radiación solar diurna y elevan la temperatura nocturna. Al integrar sensores IoT bajo el dosel arbóreo y en el borde vial, el gemelo digital registra gradientes reales con reducciones ilustrativas cercanas a 3,4 °C en corredores verdes.',
        ),
        sec(
          'Biorretención, jardines de lluvia y recarga del acuífero somero',
          'Además del sombreado y la evapotranspiración, los suelos permeables amortiguan picos pluviales y retienen sedimentos del escurrimiento urbano antes de recargar arroyos y pozos.',
        ),
        sec(
          'Valoración auditable de servicios ecosistémicos en el ECBT Score',
          'El stock de biomasa, la atenuación de drenaje y el alivio térmico para escuelas y vecinos se integran en un balance monetario transparente con bandas explícitas de incertidumbre.',
        ),
      ],
    },
    'risco-saude-humana-tier2-rbca': {
      en: [
        sec(
          'Why advance from generic screening (Tier 1) to site-specific risk (Tier 2)',
          'When groundwater or soil exceeds an Investigation Value (VI), Risk-Based Corrective Action (RBCA Tier 2 and CETESB procedures) incorporates local hydrogeology, depth to water, distance to receptors, and building parameters rather than relying solely on generic conservative assumptions.',
        ),
        sec(
          'Hazard Index (HI) and Incremental Lifetime Cancer Risk (ILCR) in plain language',
          'Non-carcinogenic exposure ratios sum into the Hazard Index (target HI < 1.0), whereas carcinogenic compounds such as benzene or trichloroethene are evaluated via Incremental Lifetime Cancer Risk against Brazil’s 1-in-100,000 (10^-5) benchmark.',
        ),
        sec(
          'Vapor intrusion attenuation and SSTL remediation targets',
          'Volatile compounds migrating through vadose soil into indoor air are modeled through Johnson & Ettinger attenuation factors, inverting exposure equations to derive Site-Specific Target Levels (SSTL) that focus remediation capital where risk actually exists.',
        ),
      ],
      es: [
        sec(
          'Por qué avanzar del cribado genérico (Nivel 1) al riesgo específico (Nivel 2)',
          'Cuando una concentración supera el Valor de Investigación (VI), la metodología RBCA Nivel 2 y los procedimientos de CETESB incorporan hidrogeología local, profundidad freática y distancia a receptores reales.',
        ),
        sec(
          'Índice de Peligro (HI) y Riesgo Carcinogénico Incremental (ILCR) sin jerga opaca',
          'El Índice de Peligro (HI) suma cocientes de dosis no carcinogénicas (meta HI < 1,0), mientras que el ILCR estima la probabilidad adicional de cáncer a lo largo de la vida frente al umbral regulatorio de 10^-5.',
        ),
        sec(
          'Intrusión de vapores y derivación de metas SSTL eficientes',
          'La migración de compuestos volátiles hacia interiores se modela mediante factores de atenuación de Johnson & Ettinger, invirtiendo las ecuaciones para obtener niveles objetivo específicos del sitio (SSTL).',
        ),
      ],
    },
    'inventario-gee-iso-14064-1-ipcc-ar6': {
      en: [
        sec(
          'Clear organizational and operational boundaries under ISO 14064-1',
          'A defensible Greenhouse Gas (GHG) inventory begins with unambiguous organizational control boundaries and direct/indirect emission categories under ISO 14064-1, binding each stationary, mobile, or fugitive source to physical activity units and documentary proof.',
        ),
        sec(
          'IPCC Sixth Assessment Report (AR6) GWP100 conversion factors',
          'IPCC AR6 100-year Global Warming Potentials (GWP100) convert methane (CH4), nitrous oxide (N2O), and fluorinated gases into metric tons of CO2 equivalent (t CO2e) while pinning the exact factor revision inside the dossier.',
        ),
        sec(
          'GUM uncertainty propagation inside the .ecbt v2 custody bundle',
          'Activity data and emission factors carry measurement uncertainty. The solver combines variances via ISO GUM and deterministic Monte Carlo runs, sealing confidence intervals inside .ecbt v2.',
        ),
      ],
      es: [
        sec(
          'Límites organizacionales y operativos claros según ISO 14064-1',
          'Un inventario confiable de Gases de Efecto Invernadero (GEI) parte de fronteras organizacionales inequívocas y categorías de emisiones directas e indirectas conforme a ISO 14064-1, vinculando cada fuente a su dato físico y respaldo documental.',
        ),
        sec(
          'Factores de conversión GWP100 del Sexto Informe del IPCC (AR6)',
          'Los potenciales de calentamiento global a 100 años (GWP100) del IPCC AR6 convierten metano (CH4), óxido nitroso (N2O) y gases fluorados en toneladas de CO2 equivalente (t CO2e) conservando la versión exacta del factor.',
        ),
        sec(
          'Propagación de incertidumbre GUM integrada al expediente .ecbt v2',
          'El motor combina incertidumbres de actividad y de factor según la guía GUM y simulaciones deterministas de Monte Carlo, publicando el intervalo de confianza dentro del contenedor .ecbt v2.',
        ),
      ],
    },
    'triagem-acv-iso-14040-decisao-engenharia': {
      en: [
        sec(
          'Preventing hidden burden shifting across environmental media',
          'Excavating contaminated soil for off-site landfilling may clean a parcel quickly while generating substantial diesel emissions and reagent consumption elsewhere. Screening Life Cycle Assessment under ISO 14040 and ISO 14044 prevents solving a local issue by creating a larger external liability.',
        ),
        sec(
          'Functional unit and system boundary in engineering practice',
          'Fair comparison requires an identical functional unit — such as treating 1,000 m3 of effluent or remediating 100 m3 of BTEX-impacted aquifer — summing reagent mass, primary energy (MJ), water (L), and kg CO2e across declared boundaries.',
        ),
        sec(
          'Multi-criteria decision analysis linking LCA, 10-year cost, and risk',
          'Screening LCA feeds directly into Multi-Criteria Analysis (MCA) so technical and financial leads compare 10-year cash flows, carbon abatement, and water footprint side by side before authorizing capex.',
        ),
      ],
      es: [
        sec(
          'Evitando la transferencia oculta de impactos entre compartimentos',
          'Una excavación rápida con transporte externo puede limpiar un terreno generando altas emisiones de diésel fuera del sitio. El cribado de ACV bajo ISO 14040 e ISO 14044 evita trasladar el pasivo de un medio ambiental a otro.',
        ),
        sec(
          'Unidad funcional y frontera del sistema en la práctica',
          'Comparar dos alternativas exige exactamente la misma unidad funcional — como tratar 1.000 m3 de efluente o remediar 100 m3 de acuífero — contabilizando insumos, megajulios de energía, agua y kg CO2e.',
        ),
        sec(
          'Análisis multicriterio conectando ACV, costo a 10 años y riesgo',
          'El cribado de ACV se integra al Análisis Multicriterio (MCA) para evaluar desembolso en 10 años, reducción de emisiones y huella hídrica antes de aprobar obras.',
        ),
      ],
    },
    'verificacao-formal-z3-lean4-meio-ambiente': {
      en: [
        sec(
          'Why sample unit tests alone cannot prove critical environmental invariants',
          'Conventional unit tests check a handful of developer-chosen examples while leaving millions of input combinations untested. Formal verification translates physical and normative rules into mathematical logic to check whether any counterexample can exist.',
        ),
        sec(
          'Layer L1 with SMT-LIB and Z3: automated counterexample hunting',
          'ecbyts-zero emits standardized SMT-LIB 2.6 scripts for the Z3 solver to verify that zero transparency can never yield a high EIS 3CTA+T score and mass balances cannot violate conservation; an unsat verdict proves absence of counterexamples.',
        ),
        sec(
          'Layer L2 in Lean 4: machine-checked structural theorems',
          'Permanent properties — including compliance monotonicity, Occam anti-residue meta-complexity, and non-compensatory veto theorems — are expressed in Lean 4 without sorry axioms for independent verification.',
        ),
      ],
      es: [
        sec(
          'Por qué las pruebas unitarias aisladas no bastan en reglas críticas',
          'Las pruebas tradicionales evalúan pocos casos puntuales dejando millones de combinaciones sin explorar. La verificación formal traduce reglas físicas y normativas a lógica matemática para demostrar ausencia de contraejemplos.',
        ),
        sec(
          'Capa L1 con SMT-LIB y Z3: búsqueda automática de contraejemplos',
          'ecbyts-zero genera scripts SMT-LIB 2.6 para el solver Z3 verificando reglas de veto del índice EIS 3CTA+T y conservación de masa; un resultado unsat demuestra que ningún contraejemplo es posible en ese dominio.',
        ),
        sec(
          'Capa L2 en Lean 4: teoremas verificados por máquina',
          'Propiedades estructurales como monotonicidad normativa, penalización de residuo innecesario y veto no compensatorio se formalizan en Lean 4 sin axiomas sorry para auditoría independiente.',
        ),
      ],
    },
    'webmcp-agentes-ia-governanca-ambiental': {
      en: [
        sec(
          'Language models organize context; deterministic solvers execute math',
          'Large Language Models excel at summarizing regulatory context, yet they must never guess concentrations, risk quotients, or cryptographic hashes. Over Model Context Protocol (MCP / JSON-RPC 2.0), ecbyts-zero exposes 22 typed tools that delegate calculations to deterministic solvers.',
        ),
        sec(
          'Standardized agent discovery: llms.txt, agent-card.json, and WebMCP',
          'Autonomous agents inspect /llms.txt, /.well-known/agent-card.json, and declarative data-ecbyts-* DOM contracts rather than brittle screen scraping, while WebMCP exposes safe read access to active twin state.',
        ),
        sec(
          'Least-privilege scopes, LGPD PII stripping, and Human-in-the-Loop sign-off',
          'Public reads require zero credentials, whereas project mutations demand authenticated Bearer scopes and explicit licensed-engineer approval (HITL), with client-side PII guards redacting tax IDs, emails, and phones before any external prompt.',
        ),
      ],
      es: [
        sec(
          'Los modelos de lenguaje estructuran contexto; los solvers calculan',
          'Los modelos de lenguaje explican normas con claridad, pero jamás deben improvisar concentraciones, índices de riesgo o hashes criptográficos. Mediante MCP sobre JSON-RPC 2.0, ecbyts-zero expone 22 herramientas tipadas conectadas a solvers deterministas.',
        ),
        sec(
          'Descubrimiento estandarizado: llms.txt, agent-card.json y WebMCP',
          'La plataforma publica /llms.txt, /.well-known/agent-card.json y contratos DOM data-ecbyts-* junto al adaptador WebMCP para lectura estructurada del estado del gemelo digital.',
        ),
        sec(
          'Permisos mínimos, protección de datos personales y supervisión humana (HITL)',
          'Las consultas públicas no exigen credenciales, mientras que las escrituras requieren token Bearer autenticado y aprobación explícita del ingeniero responsable, eliminando CPF, correos y teléfonos antes de enviar prompts.',
        ),
      ],
    },
    'monitoramento-garimpo-mercurio-rejeitos': {
      en: [
        sec(
          'Mapping baseline mining liabilities in degraded pit scenario S0',
          'Uncontrolled extraction pits leave erodible tailings piles and residual mercury (Hg) hotspots capable of leaching into shallow aquifers and riparian streams. Building baseline scenario S0 in 3D aligns degraded topography with upgradient, core, and downgradient wells.',
        ),
        sec(
          'Engineered containment scenario S1 and auditable PRAD milestones',
          'Scenario S1 models clay- or geomembrane-lined tailings cells, turbidity settling basins, modular activated-carbon filtration, and native revegetation milestones under a Degraded Area Recovery Plan (PRAD) prioritized via GUT matrices.',
        ),
        sec(
          'Continuous custody evidence protecting downstream communities',
          'Comparing S0 versus S1 mercury mass flux alongside .ecbt v2 laboratory custody gives regulators, lenders, and riparian communities verifiable visibility into containment effectiveness.',
        ),
      ],
      es: [
        sec(
          'Mapeo del pasivo minero histórico en el escenario base S0',
          'Las excavaciones sin control dejan pilas de relaves expuestas a erosión pluvial y focos de mercurio (Hg) con potencial de lixiviación hacia acuíferos someros y cursos fluviales.',
        ),
        sec(
          'Ingeniería de contención (escenario S1) y seguimiento PRAD auditable',
          'El escenario S1 modela celdas impermeabilizadas con arcilla o geomembrana, balsas de decantación, filtración en carbón activado y revegetación nativa del PRAD con priorización GUT.',
        ),
        sec(
          'Evidencia continua para proteger a las comunidades ribereñas',
          'Al contrastar la reducción de carga de mercurio entre S0 y S1 vinculada a la custodia .ecbt v2, organismos licenciadores y comunidades verifican con transparencia la eficacia de la barrera.',
        ),
      ],
    },
    'estatistica-dados-censurados-kaplan-meier-ros': {
      en: [
        sec(
          'The silent distortion of substituting zero or half the detection limit',
          'Environmental datasets routinely contain left-censored non-detect readings (<DL). Substituting zero understates risk while substituting DL/2 fabricates artificial variance spikes whenever laboratories report multiple detection limits across campaigns.',
        ),
        sec(
          'Flipped Kaplan-Meier and Regression on Order Statistics (ROS)',
          'Following USEPA and Helsel statistical guidance, ecbyts-zero applies non-parametric left-censored Kaplan-Meier estimation and log-normal Regression on Order Statistics (ROS) without arbitrary value fabrication.',
        ),
        sec(
          'Defensible means, Mann-Kendall trends, and 95% UCL bounds',
          'Observations marked belowDetectionLimit automatically feed the censored statistics engine, producing defensible 95% Upper Confidence Limits (UCL95) for RBCA exposure assessment and plume stability closure.',
        ),
      ],
      es: [
        sec(
          'El sesgo silencioso de sustituir por cero o por la mitad del límite',
          'En campañas ambientales reales abundan lecturas no detectadas (<LD). Sustituirlas por cero subestima el riesgo y reemplazarlas por LD/2 distorsiona la desviación estándar cuando coexisten distintos límites analíticos.',
        ),
        sec(
          'Kaplan-Meier invertido y Regression on Order Statistics (ROS)',
          'Siguiendo las recomendaciones de USEPA y Dennis Helsel, el motor aplica el estimador no paramétrico Kaplan-Meier para censura izquierda y regresión log-normal ROS sin sustitución arbitraria.',
        ),
        sec(
          'Impacto directo en medias, tendencias e intervalos UCL95',
          'Toda muestra marcada con belowDetectionLimit ingresa al motor censurado para calcular límites superiores de confianza del 95% (UCL95) defendibles en evaluaciones RBCA y cierre de plumas.',
        ),
      ],
    },
    'assinatura-hibrida-pos-quantica-evidencia-ambiental': {
      en: [
        sec(
          'Why environmental evidence requires 30-year cryptographic durability',
          'Unlike ephemeral web sessions, contaminated-site closure dossiers and remediation consent decrees may face judicial or real-estate scrutiny 20 to 30 years after signing, requiring resilience against future quantum cryptanalysis.',
        ),
        sec(
          'Hybrid architecture pairing classical Ed25519 with NIST FIPS 204 ML-DSA',
          'The post-quantum custody adapter combines battle-tested Ed25519 signatures with lattice-based ML-DSA (NIST FIPS 204), requiring joint verification over canonical SHA-256 and SHA3-256 digests.',
        ),
        sec(
          'Smooth offline verification across algorithm generations',
          'Because each .ecbt v2 envelope records algorithm identifiers, schema versions, and public-key fingerprints explicitly, offline verifiers validate classical and hybrid post-quantum bundles deterministically.',
        ),
      ],
      es: [
        sec(
          'Por qué la evidencia ambiental requiere durabilidad criptográfica de 30 años',
          'A diferencia de una sesión efímera, un expediente de remediación o cierre ambiental puede auditarse en litigios o transacciones inmobiliarias 20 o 30 años después de su firma.',
        ),
        sec(
          'Arquitectura híbrida combinando Ed25519 clásico con ML-DSA (NIST FIPS 204)',
          'El adaptador poscuántico une firmas clásicas Ed25519 con el estándar de retículos ML-DSA (FIPS 204), exigiendo validación conjunta sobre los resúmenes canónicos SHA-256 y SHA3-256.',
        ),
        sec(
          'Transición gradual sin romper la verificación sin conexión',
          'Al registrar explícitamente el esquema criptográfico y la huella de clave pública en el sobre .ecbt v2, los auditores validan paquetes clásicos e híbridos de forma determinista.',
        ),
      ],
    },
    'premio-aberto-80-15-5-chaves-ecbt-ongs': {
      en: [
        sec(
          'Proportional 80% / 15% / 5% split with 0% platform fee in open calls',
          'In open technical prize calls, sponsor pools allocate 80% to approved technical modelers, 15% to originators of reused open-source .ecbt keys, and 5% to open-source environmental NGOs with 0% platform intermediation fee, settled in exact BigInt cents.',
        ),
        sec(
          'Blind technical evaluation firewall for the Licensed Engineer (RT)',
          'Before reaching the reviewing engineer, the blind firewall strips names, emails, and execution origin so evaluation rests strictly on conceptual fidelity, L1 physical invariants, Occam clean complexity, and consolidated ECBT Score.',
        ),
        sec(
          'Cryptographic lineage for open .ecbt keys and verified NGO disbursements',
          'SHA-256 parent digests prove exact byte lineage of reused open keys, enabling reproducible calculation of the 15% originator share and 5% NGO allocation subject to external institutional eligibility checks.',
        ),
      ],
      es: [
        sec(
          'Distribución proporcional 80% / 15% / 5% con comisión 0% en llamadas abiertas',
          'En convocatorias técnicas abiertas, el fondo asigna 80% a modeladores aprobados, 15% a autores de claves .ecbt abiertas reutilizadas y 5% a ONG ambientales de código abierto con 0% de comisión y liquidación exacta en centavos BigInt.',
        ),
        sec(
          'Firewall de evaluación ciega por el Responsable Técnico (RT)',
          'Antes de la revisión del RT, el sistema elimina nombres, correos y origen de ejecución para evaluar estrictamente modelo conceptual, invariantes físicos L1, parsimonia estructural y ECBT Score.',
        ),
        sec(
          'Linaje criptográfico de claves .ecbt y repase auditable a ONG ambientales',
          'Los resúmenes SHA-256 de origen acreditan la reutilización técnica para liquidar el 15% de originadores y el 5% destinado a ONG con elegibilidad institucional verificada.',
        ),
      ],
    },
    'bim-ifc-gis-cad-sirgas2000-gemeo-3d': {
      en: [
        sec(
          'Geodetic alignment in SIRGAS 2000 and datum invariant enforcement',
          'Combining SIRGAS 2000 UTM surveys (IBGE PR 1/2005, EPSG:4674) with legacy local CAD coordinates risks metric offsets between wells and structures; invariant INV-CRS-002 validates EPSG metadata prior to spatial computation while field topographic checks remain mandatory for executive works.',
        ),
        sec(
          'Open interoperability across IFC, DXF, GeoJSON, KML, and Shapefile',
          'Standardized parsers ingest IFC (ISO 16739) BIM geometry, DXF vector entities, and GeoJSON/KML/Shapefile layers into typed 3D twin primitives preserving layer attributes and bounding boxes without proprietary lock-in.',
        ),
        sec(
          'LAS 2.0 borehole logs wired directly into 3D subsurface stratigraphy',
          'CWLS LAS 2.0 depth curves (gamma ray, resistivity, clay/sand/rock transitions) bind directly to SIRGAS 2000 wellhead coordinates to build hydrogeological cross-sections and feed 3D kriging without manual retyping.',
        ),
      ],
      es: [
        sec(
          'Alineación geodésica en SIRGAS 2000 y control de datum',
          'Integrar levantamientos SIRGAS 2000 (EPSG:4674 y UTM) con planos CAD locales exige validar el código EPSG mediante el invariante INV-CRS-002 antes del cálculo espacial, manteniendo verificación topográfica en campo para obras ejecutivas.',
        ),
        sec(
          'Interoperabilidad abierta: IFC, DXF, GeoJSON, KML y Shapefile',
          'El intercambio en formatos abiertos convierte geometrías BIM IFC (ISO 16739), entidades CAD DXF y capas GeoJSON, KML y Shapefile en primitivas tipadas del gemelo 3D sin dependencia propietaria.',
        ),
        sec(
          'Perfiles de pozo LAS 2.0 integrados al subsuelo 3D',
          'Los registros geofísicos y litológicos LAS 2.0 se vinculan a las coordenadas SIRGAS 2000 de cada sondeo para generar secciones hidrogeológicas y alimentar el kriging 3D sin transcripción manual.',
        ),
      ],
    },
    'git-para-chaves-ecbt-branch-merge-auditoria': {
      en: [
        sec(
          'Directed Acyclic Graph (DAG) commit history for .ecbt keys',
          'Copying folders with manual suffixes destroys decision memory across monitoring campaigns. In a SHA-256 commit DAG over .ecbt keys, every immutable snapshot links to its parent commits, author, timestamp, and exact element set.',
        ),
        sec(
          'Scenario branches and 3-way merge guarded by L1 physical invariants',
          'Multidisciplinary teams branch S0/S1 remediation alternatives in parallel; 3-way merges evaluate L1 physical invariants (INV-DIM-001, INV-CRS-002, INV-ND-003) and require explicit engineer resolution whenever concurrent edits touch the same sample.',
        ),
        sec(
          'Selective cherry-pick and metric 3D visual diffing',
          'Cherry-pick ports isolated campaign updates preserving source commit hashes, while structural and 3D scene diff overlays highlight added, removed, or displaced elements with metric precision.',
        ),
      ],
      es: [
        sec(
          'Grafo acíclico dirigido (DAG) de commits para claves .ecbt',
          'Duplicar carpetas manualmente destruye la trazabilidad entre campañas. En un DAG de commits SHA-256 sobre claves .ecbt, cada snapshot inmutable apunta a sus commits padres registrando autoría, fecha y elementos exactos.',
        ),
        sec(
          'Ramas de escenarios y merge de 3 vías protegido por invariantes L1',
          'Los equipos abren ramas aisladas para evaluar remediaciones en paralelo; el merge de 3 vías ejecuta invariantes L1 (INV-DIM-001, INV-CRS-002, INV-ND-003) y exige decisión explícita del RT ante conflictos en una misma muestra.',
        ),
        sec(
          'Cherry-pick selectivo y comparación visual 3D entre revisiones',
          'Cherry-pick traslada correcciones puntuales conservando la referencia criptográfica de origen, combinado con diff estructural y visual 3D para auditar desplazamientos métricos.',
        ),
      ],
    },
    'transparencia-iso-14021-autodeclaracao-custodia': {
      en: [
        sec(
          'ISO 14021 first-party self-declaration and honest regulatory boundaries',
          'ISO 14021 governs first-party self-declarations backed by verifiable evidence and explicit scope limits while keeping professional engineering sign-off (ART/TRT/RRT) and agency licensing mandatory, blocking vague claims under EU Directive 2024/825.',
        ),
        sec(
          'RFC 8785 canonical JSON and dual SHA-256 + SHA3-256 digests',
          'RFC 8785 JCS normalizes key ordering and numeric serialization so browser and server compute identical SHA-256 (FIPS 180-4) and SHA3-256 (FIPS 202) digests over sealed dossiers.',
        ),
        sec(
          'Why deterministic solver replay outperforms black-box spreadsheets',
          'Independent reviewers replay the pure deterministic solver over the canonical .ecbt v2 bundle to confirm inputs, digests, and normative classifications match byte for byte, while field sampling fidelity remains under laboratory and engineer responsibility.',
        ),
      ],
      es: [
        sec(
          'Autodeclaración ISO 14021 de 1ª parte y límites regulatorios honestos',
          'ISO 14021 regula declaraciones de primera parte respaldadas por evidencia verificable y alcance delimitado sin sustituir ART/TRT/RRT ni licencias ambientales, bloqueando etiquetas vagas incompatibles con la Directiva UE 2024/825.',
        ),
        sec(
          'Canonicalización RFC 8785 y doble digest SHA-256 + SHA3-256',
          'RFC 8785 JCS normaliza claves y números para que navegador y servidor obtengan idénticos resúmenes SHA-256 y SHA3-256 sobre cada expediente sellado.',
        ),
        sec(
          'Por qué la repetición determinista supera a las hojas opacas',
          'Cualquier auditor reejecuta el solver puro sobre el paquete .ecbt v2 canónico confirmando coincidencia exacta de entradas, resúmenes y clasificaciones normativas.',
        ),
      ],
    },
    // --- 8 NEW ONDA 2 FLAGSHIP ARTICLES ---
    'o-que-e-digital-twin-ambiental': {
      en: [
        sec(
          'Beyond static 3D visualization: coupling geometry, subsurface, and physics',
          'An environmental 3D/4D digital twin is not a decorative architectural render. In ecbyts-zero, SIRGAS 2000 terrain, boreholes, hydraulic structures, and monitoring series connect directly to 29 deterministic physical solvers and L1 unit/datum invariants, keeping explicit scope limits whenever field measurements are sparse.',
        ),
        sec(
          'The 4D dimension: multi-campaign timelines and S0 vs. S1 scenarios',
          'Adding time (4D) binds sequential laboratory campaigns, seasonal water-table shifts, and remediation interventions into versioned .ecbt v2 snapshots so teams compare baseline S0 against engineered alternatives S1 with transparent GUM uncertainty bands.',
        ),
        sec(
          'Team decision-making in chat paired with licensed engineer accountability',
          'Instead of scattering PDFs and spreadsheets across email threads, field teams, modelers, legal representatives, and the Licensed Engineer (RT with ART, TRT, or RRT) inspect the exact same 3D cross-section and audit trail inside a unified workspace.',
        ),
      ],
      es: [
        sec(
          'Más allá de la maqueta visual: geometría, subsuelo y física acoplados',
          'Un gemelo digital ambiental 3D/4D no es un render decorativo. En ecbyts-zero, el terreno en SIRGAS 2000, los sondeos y las estructuras operativas se conectan a 29 solvers físicos deterministas e invariantes L1, declarando explícitamente las zonas sin cobertura muestral.',
        ),
        sec(
          'La dimensión 4D: series históricas de campañas y escenarios S0 frente a S1',
          'Incorporar el tiempo (4D) vincula campañas sucesivas de laboratorio, variaciones estacionales del nivel freático e intervenciones de ingeniería en snapshots .ecbt v2 versionados con bandas de incertidumbre GUM.',
        ),
        sec(
          'Decisión colaborativa en equipo con responsabilidad técnica formal',
          'Equipos de campo, modeladores, representantes legales y el Responsable Técnico (con ART, TRT o RRT) revisan el mismo corte subterráneo 3D y memoria de cálculo en un espacio unificado.',
        ),
      ],
    },
    'custo-oculto-do-pdf-estatico': {
      en: [
        sec(
          'Where engineering hours disappear when dossiers freeze into flat PDFs',
          'Exporting an environmental study solely as a static PDF severs numbers from their coordinate system, detection limits, and calculation formulas. In subsequent campaigns, teams spend days re-typing borehole tables and reconciling unit mismatches across disconnected files.',
        ),
        sec(
          'Silent transcription drift versus .ecbt v2 canonical replay',
          'Manual copy-paste between laboratory spreadsheets, CAD drawings, and text reports introduces silent transcription errors. Pairing human-readable reports with a canonical .ecbt v2 container (RFC 8785 JCS + SHA-256/SHA3-256) lets reviewers verify integrity and replay calculations deterministically.',
        ),
        sec(
          'Preserving institutional memory across decades of site stewardship',
          'When personnel or consultancies change over multi-year remediation schedules, structured .ecbt v2 history preserves UTM/SIRGAS 2000 coordinates, censored <DL flags, and RT decisions without replacing mandatory regulatory filings.',
        ),
      ],
      es: [
        sec(
          'Dónde se pierden horas de ingeniería cuando el estudio muere en un PDF plano',
          'Entregar un diagnóstico únicamente como PDF estático desconecta las concentraciones de sus coordenadas, límites de detección y fórmulas. En la campaña siguiente, los equipos redigitan tablas enteras y corrigen discrepancias manuales de unidades.',
        ),
        sec(
          'Errores silenciosos de transcripción frente a la repetición canónica .ecbt v2',
          'Copiar datos manualmente entre planillas, planos CAD e informes introduce derivas silenciosas. Acompañar el informe legible con el contenedor .ecbt v2 (RFC 8785 + SHA-256/SHA3-256) permite comprobar integridad y repetir el cálculo de forma determinista.',
        ),
        sec(
          'Memoria institucional duradera en pasivos de largo plazo',
          'Ante cambios de equipo a lo largo de años de monitoreo, el historial estructurado conserva coordenadas SIRGAS 2000, banderas <LD y decisiones del RT, complementando los protocolos oficiales del organismo ambiental.',
        ),
      ],
    },
    'model-owner-papeis-de-responsabilidade': {
      en: [
        sec(
          'Occam’s Razor in governance: RACI matrix with a single final approver (count A = 1)',
          'Shared ambiguity destroys accountability when an environmental project fails. The RACI governance engine in ecbyts-zero enforces strict single-approver uniqueness (count of A equals 1 per activity) across Modeler, Licensed Engineer (RT), Legal Representative (RL), and Independent Auditor.',
        ),
        sec(
          'Recording RT technical decisions, failure consequences, and escalation chains',
          'Every critical RT decision recorded inside the .ecbt snapshot explicitly documents the chosen technical boundary, failure scenario, four-axis impact assessment (human health, environment, legal/council liability, and BRL contingency reserve), and ordered SLA escalation recipients.',
        ),
        sec(
          'Fair complexity-based seal pricing with full Modeler exemption',
          'Technical Modelers build and iterate models at zero seal cost (exempt), whereas formal attestation seals for RT, RL, and Auditor scale transparently from the base unit multiplied by clean structural model complexity while penalizing redundant residue.',
        ),
      ],
      es: [
        sec(
          'Navaja de Occam en gobernanza: matriz RACI con aprobador único (count A = 1)',
          'La ambigüedad diluye responsabilidades cuando un proyecto falla. El motor RACI de ecbyts-zero exige unicidad estricta de aprobador final (exactamente una A por actividad) entre Modelador, Responsable Técnico (RT), Representante Legal (RL) y Auditor.',
        ),
        sec(
          'Decisiones del RT, impactos en caso de fallo y cadena de escalamiento',
          'Cada decisión técnica firmada por el RT dentro del snapshot .ecbt registra hipótesis adoptada, escenario de fallo, impactos en cuatro dimensiones (salud humana, medio ambiente, marco legal/consejo y provisión financiera en BRL) y destinatarios con plazos SLA.',
        ),
        sec(
          'Precio justo por complejidad limpia e isención total para el Modelador',
          'El Modelador construye y simula sin costo de sello (exento), mientras que el registro formal para RT, RL y Auditor escala según la complejidad estructural útil penalizando residuos innecesarios.',
        ),
      ],
    },
    'gemeo-3d-mapa-de-riscos-sst': {
      en: [
        sec(
          'Spatializing occupational hygiene hazards in metric 3D coordinates',
          'Traditional 2D hazard maps flatten multi-level industrial plants and open-pit benches. Modeling acoustic sources (ISO 9613-2 / ABNT NBR 10151), thermal stress zones, and atmospheric dispersion plumes in 3D reveals exposure gradients across walkways and operator stations under ISO 45001.',
        ),
        sec(
          'Energetic Leq dB(A) summation and barrier attenuation scenarios',
          'Sound pressure levels combine logarithmically rather than linearly. The deterministic acoustic solver computes energetic Leq dB(A) superposition across compressors, crushers, and haul routes, comparing baseline exposure S0 against acoustic enclosures and berms S1.',
        ),
        sec(
          'Integrating SST controls with legal hygiene programs and RT sign-off',
          '3D risk envelopes support engineering prioritization under NR-01 and NR-09 hierarchy of controls while preserving mandatory field dosimetry and occupational physician/engineer sign-off.',
        ),
      ],
      es: [
        sec(
          'Espacialización tridimensional de riesgos ocupacionales (SST) en coordenadas métricas',
          'Los mapas de riesgo bidimensionales aplanan plantas industriales de varios niveles y bancos mineros. Modelar fuentes acústicas (ISO 9613-2 / NBR 10151), carga térmica y plumas atmosféricas en 3D expone gradientes reales de exposición bajo ISO 45001.',
        ),
        sec(
          'Suma energética Leq en dB(A) y simulación de barreras físicas',
          'Los niveles sonoros se suman logarítmicamente por energía acústica. El solver determinista calcula la superposición Leq dB(A) entre equipos y compara el escenario base S0 frente a pantallas acústicas S1.',
        ),
        sec(
          'Integración con programas legales de higiene ocupacional y firma RT',
          'Los mapas 3D orientan controles colectivos bajo NR-01 y NR-09 sin sustituir la dosimetría instrumental reglamentaria ni la habilitación legal de seguridad y medicina del trabajo.',
        ),
      ],
    },
    'ponto-cego-caminhao-fora-de-estrada': {
      en: [
        sec(
          'Geometric 3D shadow cones around ultra-class haul trucks',
          'Off-highway mining trucks feature elevated operator cabs that create extensive ground-level blind zones to the right-hand side and rear. Projecting 3D visibility cones over actual haul-road grades and intersections exposes collision conflict zones with light utility vehicles.',
        ),
        sec(
          'Designing safety berms, grade separations, and V2X radar coverage',
          'In the illustrative mine safety showcase, engineers compare S0 shared intersections against S1 physical segregation berms, dedicated light-vehicle lanes, and V2X proximity-detection envelopes aligned with ISO 5006 visibility principles and NR-22.',
        ),
        sec(
          'Auditable operational risk reduction without replacing mine traffic rules',
          'Geometric visibility simulation highlights structural layout hazards before earthworks begin, complementing mandatory mine traffic plans, operator training, and onboard proximity hardware.',
        ),
      ],
      es: [
        sec(
          'Conos geométricos 3D de sombra visual en camiones fuera de carretera',
          'Los camiones mineros de gran porte presentan cabinas elevadas que generan amplias zonas ciegas frontales derechas y traseras. Proyectar conos 3D sobre rampas e intersecciones reales revela puntos críticos de conflicto con vehículos livianos.',
        ),
        sec(
          'Diseño de bermas de segregación, cruces desnivelados y cobertura V2X',
          'En el escenario demostrativo minero, el equipo compara intersecciones mixtas S0 frente a bermas físicas S1, vías segregadas y sensores de proximidad V2X alineados con criterios geométricos ISO 5006 y NR-22.',
        ),
        sec(
          'Reducción auditable del riesgo vial complementando los protocolos de mina',
          'La simulación geométrica 3D anticipa puntos ciegos de trazado antes de construir rampas, complementando planes de tránsito minero, capacitación y mantenimiento de sensores embarcados.',
        ),
      ],
    },
    'desenvolvimento-llm-ecbt-modelo-proprio': {
      en: [
        sec(
          'Strict architectural boundary: neural language assistance vs. exact physics',
          'The ECBT domain language architecture follows an unbreakable engineering rule: neural models assist with natural-language synthesis, regulatory navigation, and structured extraction, whereas every physical, statistical, financial, and cryptographic result is computed exclusively by deterministic code.',
        ),
        sec(
          'Dual open/commercial licensing and provenance tagging (CHECKED, GROUNDED, PROSE)',
          'Local ecbt-small execution operates under AGPL-3.0-only with zero cloud data leakage, while every assisted output carries explicit epistemic provenance tags distinguishing solver-checked facts from grounded citations and narrative prose.',
        ),
        sec(
          'Zero-retention privacy guard and mandatory licensed-engineer review',
          'Before any external provider call, client-side PII guards strip personal identifiers, and no model suggestion mutates a sealed .ecbt dossier without explicit Human-in-the-Loop approval.',
        ),
      ],
      es: [
        sec(
          'Frontera arquitectónica estricta: asistencia lingüística frente a física exacta',
          'La arquitectura de modelos ECBT respeta una regla innegociable: los modelos neuronales apoyan la redacción técnica y lectura normativa, mientras que todo cálculo físico, estadístico, financiero y criptográfico corre exclusivamente en código determinista.',
        ),
        sec(
          'Licenciamiento dual y etiquetas de procedencia (CHECKED, GROUNDED, PROSE)',
          'El modelo local ecbt-small opera bajo licencia AGPL-3.0-only sin fuga de datos, etiquetando cada respuesta según provenga de verificación determinista, fuente documental anclada o texto explicativo.',
        ),
        sec(
          'Filtro de privacidad LGPD y revisión humana obligatoria del RT',
          'Antes de consultar proveedores externos se eliminan identificadores personales y ninguna sugerencia modifica un expediente .ecbt sin validación explícita del profesional habilitado.',
        ),
      ],
    },
    'orgaos-ambientais-governanca-e-validador-institucional': {
      en: [
        sec(
          'Three independent questions answered in seconds at /verify-stamp',
          'Public and institutional reviewers inspecting an environmental submission need immediate clarity on three distinct questions: whether the .ecbt file bytes were altered since sealing, whether the dual SHA-256 payload and declaration hashes match the registry, and exactly which scope and responsibility commitments the declarant assumed.',
        ),
        sec(
          'Dual-hash binding, ART/TRT/RRT reference, and revocation transparency',
          'Each registered ISO 14021 first-party self-declaration binds both canonical snapshot digest and declaration digest alongside the Responsible Engineer’s council reference and live revocation status, without implying government endorsement.',
        ),
        sec(
          'Inspecting Logical Shadow Zones and censored data before regulatory sign-off',
          'Rather than reviewing static images alone, agency analysts audit variogram shadow masks, <DL statistical treatment, and L1 invariant pass/fail receipts directly from the canonical container.',
        ),
      ],
      es: [
        sec(
          'Tres preguntas independientes respondidas al instante en /verify-stamp',
          'Revisores institucionales y auditores obtienen respuesta inmediata a tres preguntas separadas: si el archivo .ecbt fue alterado tras el sellado, si el doble hash de datos y declaración coincide con el registro, y qué alcance asumió exactamente el declarante.',
        ),
        sec(
          'Doble vínculo criptográfico, referencia ART/TRT/RRT y estado de revocación',
          'Cada autodeclaração ISO 14021 de 1ª parte vincula el hash canónico del modelo y el hash de la declaración junto al documento de responsabilidad técnica y estado de revocación, sin implicar aval gubernamental.',
        ),
        sec(
          'Inspección de Zonas de Sombra Lógica y datos <LD en revisiones técnicas',
          'En lugar de revisar solo figuras fijas, los analistas auditan máscaras de varianza espacial, tratamiento estadístico censurado e invariantes físicos L1 sobre el paquete canónico.',
        ),
      ],
    },
    'trilha-dos-tours': {
      en: [
        sec(
          'Hands-on learning inside the live 3D Studio without passive slide decks',
          'Guided Spotlight Tours walk engineers, executives, auditors, and agency reviewers step by step through real interactive controls inside /app — from importing SIRGAS 2000 spreadsheets and LAS 2.0 logs to inspecting 3D cross-sections and sealing an ISO 14021 self-declaration.',
        ),
        sec(
          'Role-based journeys across contaminated sites, sanitation, mining, climate, and AI',
          'With 22 structured tours spanning contaminated sites, geotechnical dams, urban forestry, GHG/LCA screening, RACI governance, and MCP agent workflows, newcomers reach their first verifiable 3D model in minutes.',
        ),
        sec(
          'Deterministic KPI checkpoints at every tour step',
          'Each tour step highlights the exact DOM contract (data-ecbyts-*) and verifies live indicators such as ECBT Score, EIS 3CTA+T, and L1 invariants so teams practice on realistic demonstrator cases before importing proprietary field data.',
        ),
      ],
      es: [
        sec(
          'Aprendizaje práctico dentro del Estudio 3D en vivo sin diapositivas pasivas',
          'Los Tours Guiados interactivos conducen paso a paso a ingenieros, directivos y auditores sobre los controles reales de /app: desde importar planillas SIRGAS 2000 y perfiles LAS 2.0 hasta inspeccionar cortes 3D y emitir una autodeclaración ISO 14021.',
        ),
        sec(
          'Recorridos por perfil para áreas contaminadas, saneamiento, minería, clima e IA',
          'Con 22 recorridos estructurados que cubren GAC, geotecnia, bosque urbano, inventario GEI/ACV, matriz RACI y herramientas MCP, cualquier profesional construye su primer modelo verificable en pocos minutos.',
        ),
        sec(
          'Puntos de control deterministas en cada etapa del recorrido',
          'Cada paso ilumina el contrato DOM exacto (data-ecbyts-*) y comprueba indicadores reales como ECBT Score, EIS 3CTA+T e invariantes L1 sobre casos demostrativos seguros.',
        ),
      ],
    },
  });

export const NEWS_ONDA2_FLAGSHIP_SEEDS: readonly FlagshipNewsArticleSeed[] = Object.freeze([
  Object.freeze({
    slug: 'o-que-e-digital-twin-ambiental',
    publishedAtIso: '2026-11-27T11:00:00Z',
    readingTimeMin: 8,
    category: 'gemeos_digitais_3d',
    tags: ['gemeo-digital-3d', 'modelagem-4d', 'sirgas-2000', 'decisao-tecnica', 'ecbt-score'],
    accentHex: '#24c4c2',
    titleByFamily: Object.freeze({
      pt: 'O que é um Gêmeo Digital Ambiental 3D/4D: física determinística, subsolo e decisão em equipe',
      en: 'What Is a 3D/4D Environmental Digital Twin: Deterministic Physics, Subsurface, and Team Decisions',
      es: 'Qué es un Gemelo Digital Ambiental 3D/4D: física determinista, subsuelo y decisión en equipo',
      ar: 'ما هو التوأم الرقمي البيئي ثلاثي ورباعي الأبعاد: الفيزياء الحتمية وباطن الأرض وقرار الفريق',
    }),
    summaryByFamily: Object.freeze({
      pt: 'Entenda a diferença entre uma maquete visual estática e um gêmeo digital 3D/4D acoplado a 29 solvers físicos, coordenadas SIRGAS 2000 e trilha auditável no cenário demonstrativo da plataforma.',
      en: 'Understand the difference between a static 3D render and a 3D/4D environmental digital twin wired to 29 deterministic physical solvers, SIRGAS 2000 coordinates, and auditable team workflows.',
      es: 'Comprende la diferencia entre una maqueta visual estática y un gemelo digital 3D/4D conectado a 29 solvers físicos deterministas, coordenadas SIRGAS 2000 y flujo colaborativo auditable.',
      ar: 'تعرّف على الفارق بين المجسم البصري الثابت والتوأم الرقمي البيئي المتصل بـ 29 محركاً فيزيائياً حتمياً ونظام SIRGAS 2000.',
    }),
    sections: Object.freeze([
      sec(
        'Além da maquete visual: acoplando geometria, subsolo e física determinística',
        'Um gêmeo digital ambiental 3D/4D não é uma ilustração estática de arquitetura. No ecbyts-zero, o relevo georreferenciado em SIRGAS 2000, os poços de monitoramento e as estruturas hidráulicas conectam-se diretamente a 29 solvers determinísticos e aos invariantes físicos L1, sinalizando Zona de Sombra Lógica sempre que a malha amostral de campo for insuficiente.',
      ),
      sec(
        'A dimensão 4D: evolução entre campanhas e comparação de cenários S0 e S1',
        'Adicionar a dimensão temporal permite encadear campanhas laboratoriais sucessivas e comparar em um cenário demonstrativo o passivo base S0 contra alternativas de engenharia S1 com bandas explícitas de incerteza segundo o guia GUM e Monte Carlo.',
      ),
      sec(
        'Decisão compartilhada em equipe com responsabilidade técnica preservada',
        'Em vez de dispersar planilhas e figuras soltas por e-mail, modeladores, gestores e o Responsável Técnico habilitado com ART, TRT ou RRT inspecionam o mesmo corte 3D e o mesmo contêiner .ecbt v2 antes de qualquer deliberação formal.',
      ),
    ]),
    relatedShowcaseSlug: 'saneamento_eta_ete',
    guidedTourId: 'tour-ecbt-score-eis',
  }),
  Object.freeze({
    slug: 'custo-oculto-do-pdf-estatico',
    publishedAtIso: '2026-11-27T10:30:00Z',
    readingTimeMin: 7,
    category: 'custodia_prova_formal',
    tags: ['ecbt-v2', 'rfc-8785', 'custodia', 'reprodutibilidade', 'auditoria'],
    accentHex: '#68a4e3',
    titleByFamily: Object.freeze({
      pt: 'O custo oculto do PDF estático na engenharia ambiental: retrabalho e perda de linhagem de dados',
      en: 'The Hidden Cost of Static PDFs in Environmental Engineering: Rework and Lost Data Lineage',
      es: 'El costo oculto del PDF estático en ingeniería ambiental: retrabajo y pérdida de linaje de datos',
      ar: 'التكلفة الخفية لملفات PDF الثابتة في الهندسة البيئية: إعادة العمل وفقدان سلسلة نسب البيانات',
    }),
    summaryByFamily: Object.freeze({
      pt: 'Por que encerrar estudos técnicos apenas em arquivos PDF estáticos gera redigitação entre campanhas e como o par relatório humano mais contêiner .ecbt v2 preserva reprodutibilidade.',
      en: 'Why locking environmental studies exclusively inside flat PDFs forces manual retyping across campaigns, and how pairing human reports with canonical .ecbt v2 containers preserves replayability.',
      es: 'Por qué entregar estudios únicamente en PDF estáticos obliga a redigitar campañas enteras y cómo combinar informes legibles con contenedores .ecbt v2 mantiene la reproducibilidad.',
      ar: 'لماذا يؤدي حصر الدراسات البيئية في ملفات PDF ثابتة إلى إعادة الإدخال اليدوي وكيف تحفظ حاوية .ecbt v2 قابلية التكرار.',
    }),
    sections: Object.freeze([
      sec(
        'Onde horas técnicas desaparecem quando os dados congelam em páginas fixas',
        'Quando um diagnóstico ambiental é arquivado exclusivamente como PDF estático, concentrações químicas perdem o vínculo computacional com coordenadas SIRGAS 2000, limites de detecção laboratoriais e equações utilizadas. Na campanha semestral seguinte, equipes técnicas redigitam tabelas de poços em um cenário ilustrativo de retrabalho recorrente.',
      ),
      sec(
        'Deriva de transcrição manual versus replay canônico RFC 8785',
        'Copiar números manualmente entre laudos, desenhos CAD e editores de texto introduz risco de erro de unidades. Ao parear o documento de leitura humana com o contêiner .ecbt v2 canonicalizado via RFC 8785 e duplo digest SHA-256 e SHA3-256, auditores conferem integridade de bytes sem depender de planilhas opacas.',
      ),
      sec(
        'Continuidade institucional sem substituir protocolos oficiais de licenciamento',
        'Ao longo de cronogramas plurianuais de monitoramento, manter chaves .ecbt versionadas preserva a memória de cálculo entre consultorias e revisores, complementando integralmente os ritos documentais exigidos pelos órgãos licenciadores e a assinatura de ART, TRT ou RRT.',
      ),
    ]),
    relatedShowcaseSlug: 'posto_btex_dnapl',
    guidedTourId: 'tour-custodia-ecbt-v2',
  }),
  Object.freeze({
    slug: 'model-owner-papeis-de-responsabilidade',
    publishedAtIso: '2026-11-27T10:00:00Z',
    readingTimeMin: 9,
    category: 'normas_conformidade',
    tags: ['matriz-raci', 'responsavel-tecnico', 'art-trt-rrt', 'iso-14021', 'governanca'],
    accentHex: '#f59e0b',
    titleByFamily: Object.freeze({
      pt: 'Matriz RACI e Decisões do Responsável Técnico (RT): aprovador único, consequências e escalonamento',
      en: 'RACI Matrix and Licensed Engineer (RT) Decisions: Single Approver, Failure Impacts, and Escalation',
      es: 'Matriz RACI y Decisiones del Responsable Técnico (RT): aprobador único, impactos y escalamiento',
      ar: 'مصفوفة RACI وقرارات المهندس المسؤول: المعتمد الوحيد وتبعات الإخفاق وسلسلة التصعيد',
    }),
    summaryByFamily: Object.freeze({
      pt: 'Como a Navalha de Occam na governança RACI impõe aprovador único por entrega e registra no modelo .ecbt as decisões do RT, impactos em quatro dimensões e a quem endereçar contingências.',
      en: 'How Occam’s Razor in RACI governance enforces a single final approver per deliverable and records RT technical decisions, four-dimensional failure consequences, and SLA escalation paths inside .ecbt.',
      es: 'Cómo la Navaja de Occam en la matriz RACI exige un único aprobador final y registra en el modelo .ecbt las decisiones del RT, consecuencias en cuatro dimensiones y cadena de escalamiento.',
      ar: 'كيف تفرض مصفوفة RACI معتمداً نهائياً واحداً وتوثق قرارات المهندس المسؤول وتبعات الفشل ومسارات التصعيد داخل نموذج .ecbt.',
    }),
    sections: Object.freeze([
      sec(
        'Navalha de Occam na governança: unicidade estrita de aprovador final na Matriz RACI',
        'Quando múltiplos papéis dividem informalmente a palavra final, alertas críticos ficam sem dono. No ecbyts-zero, a matriz RACI do projeto exige matematicamente um único Aprovador Final por atividade entre Modelador Técnico, Responsável Técnico (RT com ART, TRT ou RRT), Representante Legal (RL) e Auditor Independente.',
      ),
      sec(
        'Decisões do RT, consequências de falha em 4 eixos e cadeia de endereçamento',
        'Cada decisão técnica estruturante assumida pelo RT dentro do contêiner .ecbt registra o parâmetro decidido, o cenário ilustrativo de falha, os impactos sobre saúde humana, meio ambiente, esfera jurídica/conselho de classe e reserva financeira de contingência, além da cadeia ordenada de escalonamento indicando gatilho, prazo e a quem endereçar.',
      ),
      sec(
        'Assinatura sem atrito (padrão DocuSign) e qualidade estrutural em Lean 4',
        'Para incentivar modelagem rigorosa e aprovação sem atrito, Modelador, Responsável Legal (RL) convidado e Auditor convidado pagam R$ 0,00 para modelar, revisar ou assinar. A conta gratuita inclui 20 selos públicos grátis, o Plano Pro/Enterprise inclui selos ilimitados, e o avulso opcional no Free tem preço fixo de R$ 25,00 por projeto publicado, enquanto a complexidade estrutural útil em Lean 4 atua como indicador técnico de qualidade limpa e critério de rateio em /prize.',
      ),
    ]),
    relatedShowcaseSlug: 'posto_btex_dnapl',
    guidedTourId: 'tour-ecbt-score-eis',
  }),
  Object.freeze({
    slug: 'gemeo-3d-mapa-de-riscos-sst',
    publishedAtIso: '2026-11-26T18:00:00Z',
    readingTimeMin: 8,
    category: 'gemeos_digitais_3d',
    tags: ['sst', 'iso-45001', 'acustica', 'nr-01', 'gemeo-digital-3d'],
    accentHex: '#f43f5e',
    titleByFamily: Object.freeze({
      pt: 'Gêmeo 3D e Mapa de Riscos Ocupacionais (SST): acústica ISO 9613, calor e gestão sob ISO 45001',
      en: '3D Twin and Occupational Risk Mapping (OHS): ISO 9613 Acoustics, Thermal Load, and ISO 45001',
      es: 'Gemelo 3D y Mapa de Riesgos Ocupacionales (SST): acústica ISO 9613, carga térmica e ISO 45001',
      ar: 'التوأم ثلاثي الأبعاد وخرائط المخاطر المهنية: الصوتيات وفق ISO 9613 والإجهاد الحراري ومعيار ISO 45001',
    }),
    summaryByFamily: Object.freeze({
      pt: 'Como representar fontes de ruído, atenuação por barreiras, conforto térmico e rotas operacionais em coordenadas métricas 3D alinhadas à ISO 45001 e NR-01 em cenários demonstrativos.',
      en: 'How to model industrial noise sources, barrier attenuation, thermal stress, and operator walkways in metric 3D coordinates aligned with ISO 45001 and NR-01 in demonstrator scenarios.',
      es: 'Cómo modelar fuentes de ruido, atenuación por barreras, estrés térmico y rutas operativas en coordenadas métricas 3D alineadas con ISO 45001 y NR-01 en escenarios demostrativos.',
      ar: 'كيفية نمذجة مصادر الضوضاء وحواجز التوهين والحمل الحراري ومسارات المشغلين في فضاء متري ثلاثي الأبعاد وفق ISO 45001.',
    }),
    sections: Object.freeze([
      sec(
        'Do mapa 2D estático ao envelope tridimensional de exposição ocupacional',
        'Plantas baixas tradicionais comprimem galpões de múltiplos níveis e bancadas industriais em círculos planos aproximados. No gêmeo 3D do ecbyts-zero, fontes acústicas modeladas segundo ISO 9613-2 e ABNT NBR 10151, zonas térmicas e plumas atmosféricas são avaliadas na cota exata dos postos de trabalho sob diretrizes da ISO 45001.',
      ),
      sec(
        'Soma energética acústica e simulação de enclausuramento S0 versus S1',
        'Níveis de pressão sonora somam-se por potência energética logarítmica e não por adição aritmética simples. O solver determinístico compara em cenário demonstrativo a exposição base S0 contra a instalação de barreiras acústicas e enclausuramento de compressores S1.',
      ),
      sec(
        'Apoio de engenharia à hierarquia de controles NR-01 sem dispensar dosimetria',
        'A visualização 3D antecipa interferências físicas para priorizar medidas coletivas previstas na NR-01 e NR-09, mantendo indispensáveis os ensaios instrumentais de higiene ocupacional em campo e a emissão de ART ou registro legal competente.',
      ),
    ]),
    relatedShowcaseSlug: 'ponto_cego_mina',
    guidedTourId: 'tour-ponto-cego-mina',
  }),
  Object.freeze({
    slug: 'ponto-cego-caminhao-fora-de-estrada',
    publishedAtIso: '2026-11-26T15:00:00Z',
    readingTimeMin: 7,
    category: 'gemeos_digitais_3d',
    tags: ['mineracao', 'ponto-cego', 'seguranca-operacional', 'nr-22', 'gemeo-digital-3d'],
    accentHex: '#fb923c',
    titleByFamily: Object.freeze({
      pt: 'Ponto cego em caminhões fora de estrada na mineração: cones 3D de visibilidade, bermas e NR-22',
      en: 'Haul-Truck Blind Spots in Mining: 3D Visibility Cones, Segregation Berms, and NR-22 Safety',
      es: 'Puntos ciegos en camiones mineros fuera de carretera: conos 3D de visibilidad, bermas y NR-22',
      ar: 'النقاط العمياء في شاحنات التعدين الثقيلة: مخاريط الرؤية ثلاثية الأبعاد والحواجز ومعيار NR-22',
    }),
    summaryByFamily: Object.freeze({
      pt: 'Análise geométrica 3D de sombras visuais em caminhões de mineração, segregação de vias leves, leiras de segurança e cobertura de sensores em cenário demonstrativo alinhado à ISO 5006 e NR-22.',
      en: 'Geometric 3D analysis of haul-truck visual shadow cones, light-vehicle lane segregation, safety berms, and proximity coverage in an illustrative mining scenario aligned with ISO 5006 and NR-22.',
      es: 'Análisis geométrico 3D de conos de sombra visual en camiones mineros, segregación de vehículos livianos, bermas y sensores en un escenario demostrativo alineado con ISO 5006 y NR-22.',
      ar: 'تحليل هندسي ثلاثي الأبعاد لمخاريط الظل البصري لشاحنات التعدين وفصل المسارات والحواجز الواقية وفق ISO 5006 وNR-22.',
    }),
    sections: Object.freeze([
      sec(
        'Geometria tridimensional das zonas de sombra ao redor de equipamentos pesados',
        'Caminhões fora de estrada possuem cabines elevadas e carrocerias largas que projetam extensos cones de obstrução visual na dianteira direita e na retaguarda. Modelar esses cones em 3D sobre a inclinação real das rampas em SIRGAS 2000 evidencia onde caminhonetes de apoio ficariam ocultas ao operador segundo princípios da ISO 5006.',
      ),
      sec(
        'Comparação S0 versus S1: leiras físicas, cruzamentos segregados e alerta de proximidade',
        'No caso demonstrativo de segurança operacional em mina, o engenheiro compara cruzamentos compartilhados S0 contra a implantação de leiras de segregação, baias recuadas e cobertura de detecção de proximidade S1 em conformidade com diretrizes de circulação da NR-22.',
      ),
      sec(
        'Planejamento preventivo de traçado aliado à gestão operacional de campo',
        'A verificação geométrica no gêmeo digital reduz conflitos de projeto antes da abertura de acessos, atuando como complemento técnico aos planos de trânsito de lavra, treinamentos obrigatórios, sinalização e responsabilidade técnica formal com ART.',
      ),
    ]),
    relatedShowcaseSlug: 'ponto_cego_mina',
    guidedTourId: 'tour-ponto-cego-mina',
  }),
  Object.freeze({
    slug: 'desenvolvimento-llm-ecbt-modelo-proprio',
    publishedAtIso: '2026-11-26T12:00:00Z',
    readingTimeMin: 8,
    category: 'agentes_ia_mcp',
    tags: ['ecbt-small', 'agpl-3-0', 'governanca', 'agentes-ia', 'lean-4'],
    accentHex: '#38bdf8',
    titleByFamily: Object.freeze({
      pt: 'Arquitetura de Modelos ECBT e Fronteira Determinística: assistência em linguagem versus física exata',
      en: 'ECBT Model Architecture and the Deterministic Boundary: Language Assistance vs. Exact Physics',
      es: 'Arquitectura de Modelos ECBT y Frontera Determinista: asistencia lingüística frente a física exacta',
      ar: 'معمارية نماذج ECBT والحد الحتمي الفاصل: المساعدة اللغوية مقابل الحساب الفيزيائي الدقيق',
    }),
    summaryByFamily: Object.freeze({
      pt: 'Como a família de modelos ECBT separa síntese textual assistiva da execução determinística nos 29 solvers físicos, Lean 4 e custódia .ecbt v2, preservando privacidade LGPD e revisão humana.',
      en: 'How the ECBT model architecture separates assistive language synthesis from deterministic execution across 29 physical solvers, Lean 4 specs, and .ecbt v2 custody under LGPD and HITL review.',
      es: 'Cómo la arquitectura ECBT separa la síntesis asistiva en lenguaje natural de la ejecución determinista en 29 solvers físicos, Lean 4 y custodia .ecbt v2 con privacidad LGPD y revisión humana.',
      ar: 'كيف تفصل معمارية ECBT بين التلخيص اللغوي المساعد والتنفيذ الحتمي عبر 29 محركاً فيزيائياً وبراهين Lean 4 وحفظ .ecbt v2.',
    }),
    sections: Object.freeze([
      sec(
        'Separação estrutural: modelos neurais organizam texto; solvers determinísticos calculam',
        'Na engenharia ambiental e ocupacional, um erro de arredondamento ou uma citação inventada compromete decisões críticas. Por desenho arquitetural no ecbyts-zero, modelos de linguagem auxiliam na estruturação de contexto e consulta documental, enquanto os 29 solvers físicos, a verificação Z3/Lean 4 e os hashes SHA-256 executam exclusivamente em código determinístico auditável.',
      ),
      sec(
        'Licenciamento dual transparente e proveniência explícita de cada resposta',
        'A execução local do ecbt-small segue licença aberta AGPL-3.0-only no equipamento do usuário, enquanto cada bloco assistido registra etiqueta explícita diferenciando cálculo verificado por solver, referência normativa ancorada e prosa explicativa.',
      ),
      sec(
        'Remoção prévia de dados pessoais sob LGPD e aprovação obrigatória pelo RT',
        'Antes de qualquer interação com provedores em nuvem, o filtro local da plataforma remove identificadores pessoais sujeitos à LGPD, e nenhuma sugestão automatizada altera chaves .ecbt seladas sem validação humana explícita (HITL) do Responsável Técnico com ART, TRT ou RRT.',
      ),
    ]),
    relatedShowcaseSlug: 'datacenter_ia',
    guidedTourId: 'tour-mcp-agent-audit',
  }),
  Object.freeze({
    slug: 'orgaos-ambientais-governanca-e-validador-institucional',
    publishedAtIso: '2026-11-25T16:00:00Z',
    readingTimeMin: 8,
    category: 'normas_conformidade',
    tags: ['orgaos-ambientais', 'auditoria', 'verify-stamp', 'iso-14021', 'ecbt-v2'],
    accentHex: '#4ad6a5',
    titleByFamily: Object.freeze({
      pt: 'Governança para Órgãos Ambientais e Auditores: verificação independente em /verify-stamp e dupla custódia',
      en: 'Governance for Environmental Agencies and Auditors: Independent /verify-stamp Checks and Dual Custody',
      es: 'Gobernanza para Organismos Ambientales y Auditores: verificación independiente en /verify-stamp y doble custodia',
      ar: 'الحوكمة للهيئات البيئية والمدققين: التحقق المستقل عبر /verify-stamp والحفظ التشفيري المزدوج',
    }),
    summaryByFamily: Object.freeze({
      pt: 'Como analistas institucionais e auditores conferem integridade de pacotes .ecbt v2, duplo hash de autodeclaração ISO 14021, vínculo de ART/TRT/RRT e zonas de sombra lógica.',
      en: 'How institutional analysts and independent auditors verify .ecbt v2 byte integrity, dual-hash ISO 14021 first-party declarations, ART/TRT/RRT references, and logical shadow zones.',
      es: 'Cómo analistas institucionales y auditores comprueban integridad de paquetes .ecbt v2, doble hash de autodeclaración ISO 14021, vínculo ART/TRT/RRT y zonas de sombra lógica.',
      ar: 'كيف يتحقق المحللون المؤسسيون والمدققون المستقلون من سلامة حزم .ecbt v2 والبصمة المزدوجة وفق ISO 14021 ومناطق الظل المنطقي.',
    }),
    sections: Object.freeze([
      sec(
        'Três verificações independentes para auditoria rápida e sem ambiguidade',
        'No verificador público /verify-stamp do ecbyts-zero, qualquer auditor ou analista confere imediatamente três perguntas independentes: se os bytes do contêiner .ecbt v2 permaneceram íntegros desde a emissão via RFC 8785 e SHA-256, se o selo consta ativo ou revogado no registro, e qual escopo exato o declarante assumiu.',
      ),
      sec(
        'Duplo vínculo criptográfico (modelo + declaração) e referência de conselho profissional',
        'Cada registro de autodeclaração ambiental de 1ª parte sob ABNT NBR ISO 14021 vincula simultaneamente o digest do snapshot técnico e o digest do termo declaratório junto à referência de ART, TRT ou RRT, deixando expresso que a plataforma não emite licença estatal nem substitui parecer de órgão público.',
      ),
      sec(
        'Inspeção transparente de Zona de Sombra Lógica e dados censurados (<LD)',
        'Ao abrir a memória técnica associada ao dossiê, revisores inspecionam onde a variância de krigagem exigiu máscara de sombra lógica e como leituras não detectadas foram tratadas por Kaplan-Meier e ROS segundo diretrizes da USEPA.',
      ),
    ]),
    relatedShowcaseSlug: 'floresta_urbana',
    guidedTourId: 'tour-verify-stamp-iso14021',
  }),
  Object.freeze({
    slug: 'trilha-dos-tours',
    publishedAtIso: '2026-11-25T12:00:00Z',
    readingTimeMin: 7,
    category: 'gemeos_digitais_3d',
    tags: ['tours-guiados', 'gemeo-digital-3d', 'sirgas-2000', 'iso-14021', 'ecbt-score'],
    accentHex: '#818cf8',
    titleByFamily: Object.freeze({
      pt: 'Trilha de Tours Guiados Interativos no Estúdio 3D: da planilha de campo à autodeclaração ISO 14021',
      en: 'Interactive Guided Tours Track in the 3D Studio: From Field Spreadsheets to ISO 14021 Self-Declarations',
      es: 'Ruta de Tours Guiados Interactivos en el Estudio 3D: de la planilla de campo a la autodeclaración ISO 14021',
      ar: 'مسار الجولات التفاعلية الموجهة في الاستوديو ثلاثي الأبعاد: من جداول الميدان إلى إعلان ISO 14021',
    }),
    summaryByFamily: Object.freeze({
      pt: 'Conheça os 22 roteiros interativos passo a passo que guiam engenheiros, gestores e auditores diretamente sobre os controles reais do Estúdio 3D em casos demonstrativos.',
      en: 'Explore the 22 step-by-step interactive Spotlight tours guiding engineers, executives, and auditors directly across live 3D Studio controls on demonstrator cases.',
      es: 'Conoce los 22 recorridos interactivos paso a paso que guían a ingenieros, directivos y auditores directamente sobre los controles reales del Estudio 3D en casos demostrativos.',
      ar: 'استكشف 22 جولة تفاعلية موجهة تقود المهندسين والمديرين والمدققين خطوة بخطوة عبر أدوات الاستوديو ثلاثي الأبعاد.',
    }),
    sections: Object.freeze([
      sec(
        'Prática guiada diretamente sobre os controles reais da aplicação',
        'Em vez de vídeos longos desatualizados, o motor de tours guiados do ecbyts-zero conduz o usuário diretamente na interface ao vivo: da ingestão de planilhas em SIRGAS 2000 e perfis LAS 2.0 até cortes subterrâneos, matriz RACI e conferência de invariantes físicos L1.',
      ),
      sec(
        'Jornadas organizadas por perfil técnico e setor em casos demonstrativos seguros',
        'Os 22 tours cobrem gerenciamento de áreas contaminadas sob CONAMA 420, saneamento ETA/ETE, segurança operacional em mineração, inventário ISO 14064-1, triagem ACV ISO 14040 e auditoria por agentes MCP em cenários demonstrativos livres de dados confidenciais.',
      ),
      sec(
        'Pontos de verificação de ECBT Score, EIS 3CTA+T e emissão de selo de 1ª parte',
        'Cada etapa destaca o seletor declarativo correspondente e confere indicadores como ECBT Score, índice EIS 3CTA+T e requisitos da ABNT NBR ISO 14021, preparando a equipe antes do trabalho sobre projetos reais acompanhados por ART, TRT ou RRT.',
      ),
    ]),
    relatedShowcaseSlug: 'posto_btex_dnapl',
    guidedTourId: 'tour-gac-conama420',
  }),
]);

export const NEWS_ONDA2_ADVERSARIAL_LEDGERS: Readonly<Record<string, NewsArticleAdversarialAudit>> =
  Object.freeze({
    'o-que-e-digital-twin-ambiental': makeAudit('o-que-e-digital-twin-ambiental', [
      {
        claimId: 'dt-01',
        claimExcerpt: '29 solvers físicos',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/docsThreeLayersEngine.ts + src/domain/publicSurfacesSeoRouter.ts (catálogo de 29 solvers determinísticos)',
        adversarialChallenge: 'Ter 29 solvers determinísticos dispensa calibração hidrogeológica e amostragem física de campo?',
        scopeBoundaryAndRebuttal: 'Não: os solvers garantem reprodutibilidade matemática exata sobre os dados informados, mas exigem malha de campo válida e sinalizam Zona de Sombra Lógica onde faltam amostras.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'dt-02',
        claimExcerpt: 'SIRGAS 2000, os poços de monitoramento e as estruturas hidráulicas conectam-se diretamente a 29 solvers',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/gisGeodesyLasCodec.ts + src/domain/physicalInvariantsGate.ts (INV-CRS-002 SIRGAS 2000)',
        adversarialChallenge: 'O modelo 3D corrige sozinho erros topográficos brutos cometidos na coleta de coordenadas em campo?',
        scopeBoundaryAndRebuttal: 'Não: o motor valida consistência geodésica e projeção métrica, cabendo ao levantamento topográfico e ao RT atestar a exatidão posicional em campo.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'dt-03',
        claimExcerpt: 'cenário demonstrativo o passivo base S0 contra alternativas de engenharia S1 com bandas explícitas de incerteza segundo o guia GUM e Monte Carlo',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'ISO/IEC Guide 98-3 (GUM) + src/domain/uncertaintyAndBayesian.ts + src/domain/showcaseCasesAndSystemicLens.ts',
        adversarialChallenge: 'As faixas de incerteza Monte Carlo nos casos demonstrativos representam garantias financeiras para qualquer terreno real?',
        scopeBoundaryAndRebuttal: 'Não: os casos S0/S1 da vitrine são cenários demonstrativos explícitos; projetos reais dependem de ensaios laboratoriais e orçamentação específica.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'dt-04',
        claimExcerpt: 'Responsável Técnico habilitado com ART, TRT ou RRT inspecionam o mesmo corte 3D e o mesmo contêiner .ecbt v2',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'Lei nº 6.496/1977 (ART), Lei nº 12.378/2010 (RRT), Lei nº 13.639/2018 (TRT) + src/domain/custodyV2.ts',
        adversarialChallenge: 'A revisão compartilhada no software substitui o protocolo formal de responsabilidade técnica nos conselhos de classe?',
        scopeBoundaryAndRebuttal: 'Não: o ambiente unifica a evidência técnica da equipe, mantendo obrigatória a emissão formal de ART, TRT ou RRT pelo profissional habilitado.',
        verdict: 'verified',
      },
    ]),

    'custo-oculto-do-pdf-estatico': makeAudit('custo-oculto-do-pdf-estatico', [
      {
        claimId: 'pdf-01',
        claimExcerpt: 'contêiner .ecbt v2 preserva reprodutibilidade',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/custodyV2.ts + src/domain/cryptoCanonicalCore.ts (ecbt.container/2.0.0)',
        adversarialChallenge: 'Usar o contêiner .ecbt v2 elimina a necessidade de gerar relatórios PDF legíveis para órgãos públicos?',
        scopeBoundaryAndRebuttal: 'Não: a arquitetura recomenda justamente o par relatório humano legível acompanhado do contêiner .ecbt v2 verificável, respeitando os formatos exigidos pelo órgão.',
        verdict: 'verified',
      },
      {
        claimId: 'pdf-02',
        claimExcerpt: 'SIRGAS 2000, limites de detecção laboratoriais e equações utilizadas',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'IBGE Resolução PR nº 1/2005 (SIRGAS 2000) + src/domain/xlsxAndGeodeticIntakeEngine.ts',
        adversarialChallenge: 'Todo arquivo PDF carece completamente de tabelas estruturadas ou anexos digitais?',
        scopeBoundaryAndRebuttal: 'Alguns processos anexam planilhas avulsas, mas sem canonicalização criptográfica nem vínculo direto aos solvers; o texto qualifica esse padrão como cenário ilustrativo recorrente.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'pdf-03',
        claimExcerpt: 'RFC 8785 e duplo digest SHA-256 e SHA3-256',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'IETF RFC 8785 (JCS), NIST FIPS 180-4 (SHA-256) e NIST FIPS 202 (SHA3-256) + src/domain/custodyV2.ts',
        adversarialChallenge: 'O duplo digest criptográfico corrige um erro de digitação cometido antes do selamento do pacote?',
        scopeBoundaryAndRebuttal: 'Não: comprova ausência de adulteração após o selamento e elimina redigitação em campanhas futuras, mas a validação primária do laudo cabe ao laboratório e ao RT.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'pdf-04',
        claimExcerpt: 'chaves .ecbt versionadas preserva a memória de cálculo entre consultorias e revisores, complementando integralmente os ritos documentais exigidos pelos órgãos licenciadores e a assinatura de ART, TRT ou RRT',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'Lei nº 6.496/1977, Lei nº 12.378/2010, Lei nº 13.639/2018 + src/domain/twinVersionDiffEngine.ts',
        adversarialChallenge: 'Arquivar chaves .ecbt dispensa o protocolo nos sistemas estaduais ou federais de licenciamento?',
        scopeBoundaryAndRebuttal: 'Não: o texto explicita que o versionamento técnico complementa e jamais substitui os protocolos oficiais e registros de conselho.',
        verdict: 'verified',
      },
    ]),

    'model-owner-papeis-de-responsabilidade': makeAudit('model-owner-papeis-de-responsabilidade', [
      {
        claimId: 'raci-01',
        claimExcerpt: 'governança RACI impõe aprovador único por entrega e registra no modelo .ecbt as decisões do RT',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/raciAndRtDecisionGovernanceEngine.ts (unicidade count(A) === 1 e RtTechnicalDecisionRecord)',
        adversarialChallenge: 'A matriz RACI interna do software altera contratos civis ou estatutos societários externos da empresa?',
        scopeBoundaryAndRebuttal: 'Não: organiza e trava com clareza a governança técnica dentro do projeto .ecbt, operando em harmonia com instrumentos societários, procurações e ART.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'raci-02',
        claimExcerpt: 'ecbyts-zero, a matriz RACI do projeto exige matematicamente um único Aprovador Final por atividade entre Modelador Técnico, Responsável Técnico (RT com ART, TRT ou RRT)',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/raciAndRtDecisionGovernanceEngine.ts + Lei nº 6.496/1977 (ART)',
        adversarialChallenge: 'Qualquer usuário sem habilitação legal pode se autodeclarar RT perante órgãos externos apenas marcando a matriz?',
        scopeBoundaryAndRebuttal: 'Não: a emissão de decisão técnica exige credencial profissional verificável (CREA/CRQ/CAU/CFT) e não substitui a ART registrada no conselho competente.',
        verdict: 'verified',
      },
      {
        claimId: 'raci-03',
        claimExcerpt: 'contêiner .ecbt registra o parâmetro decidido, o cenário ilustrativo de falha, os impactos sobre saúde humana',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'src/domain/raciAndRtDecisionGovernanceEngine.ts + src/ui/RaciAndRtDecisionsPanel.tsx',
        adversarialChallenge: 'Registrar a cadeia de escalonamento no arquivo .ecbt dispara automaticamente notificações emergenciais a órgãos públicos?',
        scopeBoundaryAndRebuttal: 'Não: documenta formalmente gatilhos, prazos e destinatários acordados pela equipe; comunicações legais externas seguem os canais regulatórios obrigatórios.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'raci-04',
        claimExcerpt: 'Modelador, Responsável Legal (RL) convidado e Auditor convidado pagam R$ 0,00 para modelar, revisar ou assinar',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/raciAndRtDecisionGovernanceEngine.ts (computeDynamicComplexitySealQuote, DEC-58) + server/app.ts + ABNT NBR ISO 14021',
        adversarialChallenge: 'Um usuário poderia inflar elementos vazios no modelo para alterar artificialmente a métrica de qualidade estrutural?',
        scopeBoundaryAndRebuttal: 'Não: o preço avulso do selo é fixo (R$ 25,00/projeto após os 20 grátis no Free; ilimitado no Pro) e a métrica de complexidade estrutural em Lean 4 desconta em dobro bits de resíduo e sobras não estruturais.',
        verdict: 'verified',
      },
      {
        claimId: 'raci-05',
        claimExcerpt: 'A conta gratuita inclui 20 selos públicos grátis, o Plano Pro/Enterprise inclui selos ilimitados, e o avulso opcional no Free tem preço fixo de R$ 25,00 por projeto publicado, enquanto a complexidade estrutural útil em Lean 4 atua como indicador técnico de qualidade limpa e critério de rateio em /prize.',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'DEC-58 + src/domain/plansAndCreditsLedger.ts + src/domain/raciAndRtDecisionGovernanceEngine.ts + formal/EcbytsTwinConservation.lean + src/domain/blindPrizePoolMonetizationEngine.ts',
        adversarialChallenge: 'Os 20 selos públicos gratuitos ou o avulso fixo de R$ 25,00 conferem acreditação de terceira parte, ou o rateio por complexidade estrutural em Lean 4 pode ser manipulado inflando ruído no modelo?',
        scopeBoundaryAndRebuttal: 'Não: a cota gratuita (20 selos públicos grátis no Free), os selos ilimitados no Pro/Enterprise e o avulso fixo de R$ 25,00 cobrem exclusivamente Autodeclaração Ambiental de 1ª parte (ABNT NBR ISO 14021) sem substituir ART/TRT/RRT nem acreditação externa; no rateio em /prize, a complexidade estrutural útil em Lean 4 desconta em dobro bits de resíduo sob julgamento humano cego final do RT.',
        verdict: 'verified',
      },
    ]),

    'gemeo-3d-mapa-de-riscos-sst': makeAudit('gemeo-3d-mapa-de-riscos-sst', [
      {
        claimId: 'sst-00',
        claimExcerpt: 'coordenadas métricas 3D alinhadas à ISO 45001 e NR-01 em cenários demonstrativos',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'ISO 45001:2018 + Norma Regulamentadora NR-01 (GRO/PGR) + src/domain/solversGeotechAirNoiseThermal.ts',
        adversarialChallenge: 'Modelar rotas e zonas em 3D dispensa a elaboração formal do PGR e inspeções presenciais no estabelecimento?',
        scopeBoundaryAndRebuttal: 'Não: os cenários demonstrativos apoiam engenharia preventiva e layout coletivo, mantendo obrigatórios o PGR assinado e medições in loco.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'sst-01',
        claimExcerpt: 'ISO 9613, calor e gestão sob ISO 45001',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'ISO 9613-2 (Acoustics — Attenuation of sound outdoors), ABNT NBR 10151 e ISO 45001:2018 + src/domain/solversGeotechAirNoiseThermal.ts',
        adversarialChallenge: 'A modelagem acústica ISO 9613-2 em 3D substitui laudos de dosimetria de ruído ocupacional (NHO-01 / NR-15)?',
        scopeBoundaryAndRebuttal: 'Não: o artigo explicita que a simulação apoia engenharia preventiva e priorização de barreiras, mantendo obrigatória a dosimetria instrumental em campo.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'sst-02',
        claimExcerpt: 'ecbyts-zero, fontes acústicas modeladas segundo ISO 9613-2 e ABNT NBR 10151, zonas térmicas e plumas atmosféricas são avaliadas na cota exata dos postos de trabalho sob diretrizes da ISO 45001',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/solversGeotechAirNoiseThermal.ts + src/domain/universalTransportFieldsV2.ts',
        adversarialChallenge: 'Reflexões acústicas internas complexas em galpões fechados são idênticas à propagação aberta ISO 9613-2?',
        scopeBoundaryAndRebuttal: 'Não: ambientes internos reverberantes exigem coeficientes específicos e aferição in loco por profissional de higiene ocupacional.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'sst-03',
        claimExcerpt: 'solver determinístico compara em cenário demonstrativo a exposição base S0 contra a instalação de barreiras acústicas',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'src/domain/solversGeotechAirNoiseThermal.ts + src/domain/universalTransportFieldsV2.ts (soma energética Leq)',
        adversarialChallenge: 'O ganho de atenuação do cenário demonstrativo S1 aplica-se igualmente a qualquer frequência espectral?',
        scopeBoundaryAndRebuttal: 'Não: a eficácia real de enclausuramentos e barreiras depende do espectro em bandas de oitava, altura efetiva e vedação acústica.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'sst-04',
        claimExcerpt: 'NR-01 e NR-09, mantendo indispensáveis os ensaios instrumentais de higiene ocupacional em campo e a emissão de ART',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'Portaria MTP — Normas Regulamentadoras NR-01 (GRO/PGR) e NR-09 + Lei nº 6.496/1977 (ART)',
        adversarialChallenge: 'O mapa 3D do gêmeo digital vale sozinho como PGR assinado sem inspeção presencial?',
        scopeBoundaryAndRebuttal: 'Não: constitui ferramenta de engenharia para estudo de controles coletivos, subordinada aos ensaios presenciais e responsabilidade técnica habilitada.',
        verdict: 'verified',
      },
    ]),

    'ponto-cego-caminhao-fora-de-estrada': makeAudit('ponto-cego-caminhao-fora-de-estrada', [
      {
        claimId: 'mina-01',
        claimExcerpt: 'cenário demonstrativo alinhado à ISO 5006 e NR-22',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'ISO 5006:2017 (Earth-moving machinery — Operator’s field of view) e NR-22 (Segurança e Saúde Ocupacional na Mineração)',
        adversarialChallenge: 'Projetar cones geométricos 3D elimina falhas humanas ou neblina/poeira intensa na operação real de lavra?',
        scopeBoundaryAndRebuttal: 'Não: identifica obstruções geométricas estruturais de cabine e traçado viário, devendo operar junto a sensores embarcados, controle de poeira e treinamento.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'mina-02',
        claimExcerpt: 'SIRGAS 2000 evidencia onde caminhonetes de apoio ficariam ocultas ao operador segundo princípios da ISO 5006',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'ISO 5006:2017 + IBGE SIRGAS 2000 + src/domain/showcaseCasesAndSystemicLens.ts (ponto_cego_mina)',
        adversarialChallenge: 'Todos os modelos comerciais de caminhões fora de estrada possuem exatamente o mesmo cone geométrico de sombra?',
        scopeBoundaryAndRebuttal: 'Não: cada fabricante e altura de cabine possui envelope específico que deve ser parametrizado conforme manual técnico da frota real.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'mina-03',
        claimExcerpt: 'cones 3D de visibilidade, bermas e NR-22',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'Norma Regulamentadora NR-22 (Mineração — vias de circulação, leiras e sinalização) + Lei nº 6.496/1977 (ART)',
        adversarialChallenge: 'Simular leiras de segregação no software dispensa projeto geotécnico de dimensionamento das leiras na mina?',
        scopeBoundaryAndRebuttal: 'Não: o texto ressalta que a verificação 3D complementa os planos formais de trânsito de lavra e exige responsabilidade técnica com ART.',
        verdict: 'verified',
      },
      {
        claimId: 'mina-03b',
        claimExcerpt: 'cobertura de detecção de proximidade S1 em conformidade com diretrizes de circulação da NR-22',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'Norma Regulamentadora NR-22 + src/domain/showcaseCasesAndSystemicLens.ts (ponto_cego_mina)',
        adversarialChallenge: 'A cobertura geométrica S1 substitui testes de campo dos sensores de proximidade embarcados?',
        scopeBoundaryAndRebuttal: 'Não: apoia o desenho viário preventivo em cenário demonstrativo, exigindo comissionamento físico e manutenção periódica da frota.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'mina-04',
        claimExcerpt: 'gêmeo digital reduz conflitos de projeto antes da abertura de acessos, atuando como complemento técnico aos planos de trânsito de lavra, treinamentos obrigatórios, sinalização e responsabilidade técnica formal com ART',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/showcaseCasesAndSystemicLens.ts (ponto_cego_mina) + src/domain/fieldPwaSupportAndLegalShield.ts',
        adversarialChallenge: 'O software controla em tempo real os freios dos caminhões na mina?',
        scopeBoundaryAndRebuttal: 'Não: atua como plataforma de modelagem espacial e avaliação de cenários de engenharia S0/S1, sem atuação sobre sistemas embarcados de frenagem.',
        verdict: 'verified',
      },
    ]),

    'desenvolvimento-llm-ecbt-modelo-proprio': makeAudit('desenvolvimento-llm-ecbt-modelo-proprio', [
      {
        claimId: 'llm-01',
        claimExcerpt: '29 solvers físicos, Lean 4 e custódia .ecbt v2, preservando privacidade LGPD',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/ecbtLlmProviderRouter.ts + src/domain/aiUserChatPiiGuard.ts + Lei nº 13.709/2018 (LGPD)',
        adversarialChallenge: 'O modelo de linguagem pode alterar diretamente um valor numérico calculado pelo solver determinístico?',
        scopeBoundaryAndRebuttal: 'Não: toda grandeza física, estatística, financeira e hash criptográfico provém exclusivamente dos motores determinísticos em TypeScript/Lean 4.',
        verdict: 'verified',
      },
      {
        claimId: 'llm-02',
        claimExcerpt: 'ecbyts-zero, modelos de linguagem auxiliam na estruturação de contexto e consulta documental, enquanto os 29 solvers físicos, a verificação Z3/Lean 4 e os hashes SHA-256 executam exclusivamente em código determinístico',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/mcpServerRegistry.ts + src/domain/ecbtToLean4ObjectiveEngine.ts + NIST FIPS 180-4 (SHA-256)',
        adversarialChallenge: 'E se o texto explicativo gerado por IA interpretar de forma incompleta uma condicionante municipal específica?',
        scopeBoundaryAndRebuttal: 'Por isso toda prosa assistida recebe etiqueta explícita de proveniência e permanece sujeita à revisão obrigatória do Responsável Técnico.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'llm-03',
        claimExcerpt: 'AGPL-3.0-only no equipamento do usuário, enquanto cada bloco assistido registra etiqueta explícita diferenciando cálculo verificado por solver',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'LICENSE (GNU AGPL-3.0-only) + src/domain/ecbtLlmProviderRouter.ts',
        adversarialChallenge: 'Todos os modelos comerciais de grande porte em nuvem também são distribuídos sob AGPL-3.0-only?',
        scopeBoundaryAndRebuttal: 'Não: a licença AGPL-3.0-only aplica-se ao núcleo público ecbyts-zero e ao modelo local ecbt-small, conforme política de licenciamento dual documentada.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'llm-04',
        claimExcerpt: 'plataforma remove identificadores pessoais sujeitos à LGPD, e nenhuma sugestão automatizada altera chaves .ecbt seladas sem validação humana explícita (HITL) do Responsável Técnico com ART, TRT ou RRT',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'Lei nº 13.709/2018 (LGPD), Lei nº 6.496/1977 (ART) + src/domain/aiUserChatPiiGuard.ts',
        adversarialChallenge: 'Um filtro léxico local de PII consegue detectar 100% de referências indiretas em texto livre sem revisão humana?',
        scopeBoundaryAndRebuttal: 'Bloqueia padrões estruturados (CPF, CNPJ, e-mails, telefones e chaves), devendo o usuário abster-se de inserir segredos industriais em texto livre.',
        verdict: 'qualified_with_scope_limit',
      },
    ]),

    'orgaos-ambientais-governanca-e-validador-institucional': makeAudit(
      'orgaos-ambientais-governanca-e-validador-institucional',
      [
        {
          claimId: 'org-01',
          claimExcerpt: 'pacotes .ecbt v2, duplo hash de autodeclaração ISO 14021, vínculo de ART/TRT/RRT',
          evidenceKind: 'primary_norm_text',
          sourceRef: 'ABNT NBR ISO 14021:2017 + Lei nº 6.496/1977 + src/domain/verifyStampViewModel.ts + server/app.ts',
          adversarialChallenge: 'Um resultado válido em /verify-stamp significa que o órgão ambiental aprovou o mérito do estudo?',
          scopeBoundaryAndRebuttal: 'Não: comprova integridade criptográfica e autoria declarada de 1ª parte, sem implicar aprovação estatal ou substituir licenciamento público.',
          verdict: 'verified',
        },
        {
          claimId: 'org-02',
          claimExcerpt: 'ecbyts-zero, qualquer auditor ou analista confere imediatamente três perguntas independentes: se os bytes do contêiner .ecbt v2 permaneceram íntegros desde a emissão via RFC 8785 e SHA-256',
          evidenceKind: 'measured_repo_artifact',
          sourceRef: 'IETF RFC 8785, NIST FIPS 180-4 + src/domain/commercialAndLegalPagesEngine.ts (/verify-stamp L04)',
          adversarialChallenge: 'Se um selo for posteriormente revogado por erro material constatado pelo RT, o verificador mostra essa revogação?',
          scopeBoundaryAndRebuttal: 'Sim: a tabela self_declaration_seals armazena estado de revogação e exibe imediatamente o motivo na consulta pública.',
          verdict: 'verified',
        },
        {
          claimId: 'org-03',
          claimExcerpt: 'ABNT NBR ISO 14021 vincula simultaneamente o digest do snapshot técnico e o digest do termo declaratório junto à referência de ART, TRT ou RRT, deixando expresso que a plataforma não emite licença',
          evidenceKind: 'primary_norm_text',
          sourceRef: 'ABNT NBR ISO 14021:2017 + db/schema.sql (self_declaration_seals declaration_sha256 & technical_document_ref)',
          adversarialChallenge: 'O registro da numeração de ART no banco verifica online a situação cadastral em todos os CREAs estaduais em tempo real?',
          scopeBoundaryAndRebuttal: 'Valida formato e vincula o identificador declarado de forma imutável ao hash, cabendo ao auditor conferir a certidão junto ao respectivo conselho regional.',
          verdict: 'qualified_with_scope_limit',
        },
        {
          claimId: 'org-04',
          claimExcerpt: 'krigagem exigiu máscara de sombra lógica e como leituras não detectadas foram tratadas por Kaplan-Meier e ROS segundo diretrizes da USEPA',
          evidenceKind: 'peer_reviewed_literature',
          sourceRef: 'Helsel (2012) Statistics for Censored Environmental Data + USEPA ProUCL Guidance + src/domain/censoredStatistics.ts',
          adversarialChallenge: 'Métodos Kaplan-Meier e ROS produzem estimativas confiáveis quando quase 100% das amostras estão abaixo do limite de detecção?',
          scopeBoundaryAndRebuttal: 'Não: quando a proporção de valores detectados é insuficiente, o motor sinaliza baixa cobertura estatística e impede extrapolação indevida.',
          verdict: 'qualified_with_scope_limit',
        },
      ],
    ),

    'trilha-dos-tours': makeAudit('trilha-dos-tours', [
      {
        claimId: 'tour-01',
        claimExcerpt: 'autodeclaração ISO 14021',
        evidenceKind: 'primary_norm_text',
        sourceRef: 'ABNT NBR ISO 14021:2017 + src/domain/guidedToursCatalog.ts',
        adversarialChallenge: 'Concluir um tour guiado interativo confere habilitação profissional ou atestado técnico ao usuário?',
        scopeBoundaryAndRebuttal: 'Não: os tours são roteiros práticos de uso da ferramenta sobre cenários demonstrativos, sem conferir atribuição legal nem substituir ART/TRT/RRT.',
        verdict: 'verified',
      },
      {
        claimId: 'tour-02',
        claimExcerpt: '22 roteiros interativos passo a passo que guiam engenheiros, gestores e auditores diretamente sobre os controles reais do Estúdio 3D em casos demonstrativos',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/guidedToursCatalog.ts (GUIDED_TOURS_MANIFEST com 22 tours validados) + src/ui/GuidedTourOverlay.tsx',
        adversarialChallenge: 'Executar um tour guiado sobrescreve projetos reais salvos pelo usuário na sua carteira?',
        scopeBoundaryAndRebuttal: 'Não: os roteiros operam sobre casos demonstrativos isolados da biblioteca pública, preservando intactos os projetos próprios do usuário.',
        verdict: 'verified',
      },
      {
        claimId: 'tour-03',
        claimExcerpt: 'motor de tours guiados do ecbyts-zero conduz o usuário diretamente na interface ao vivo: da ingestão de planilhas em SIRGAS 2000',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'IBGE SIRGAS 2000 + src/domain/xlsxAndGeodeticIntakeEngine.ts + src/ui/GuidedTourOverlay.tsx',
        adversarialChallenge: 'Os 22 tours cobrem todas as legislações municipais específicas de cada cidade brasileira?',
        scopeBoundaryAndRebuttal: 'Não: abordam normas estruturantes nacionais e internacionais (CONAMA 420, ISO 14064-1, ISO 14040, ISO 14021), cabendo ao RT parametrizar regras locais.',
        verdict: 'qualified_with_scope_limit',
      },
      {
        claimId: 'tour-04',
        claimExcerpt: '22 tours cobrem gerenciamento de áreas contaminadas sob CONAMA 420, saneamento ETA/ETE, segurança operacional em mineração, inventário ISO 14064-1, triagem ACV ISO 14040 e auditoria por agentes MCP em cenários demonstrativos',
        evidenceKind: 'illustrative_scenario_declared',
        sourceRef: 'Resolução CONAMA 420/2009, ABNT NBR ISO 14064-1, ISO 14040 + src/domain/guidedToursCatalog.ts',
        adversarialChallenge: 'Os valores exibidos durante os tours representam medições oficiais de empreendimentos reais?',
        scopeBoundaryAndRebuttal: 'Não: utilizam exclusivamente conjuntos de dados sintéticos e demonstrativos construídos em sala limpa.',
        verdict: 'verified',
      },
      {
        claimId: 'tour-05',
        claimExcerpt: 'ECBT Score, índice EIS 3CTA+T e requisitos da ABNT NBR ISO 14021, preparando a equipe antes do trabalho sobre projetos reais acompanhados por ART, TRT ou RRT',
        evidenceKind: 'measured_repo_artifact',
        sourceRef: 'src/domain/ecbtScoreValuationEngine.ts + src/domain/eisTenAxisEngine.ts + Lei nº 6.496/1977',
        adversarialChallenge: 'Obter bom EIS 3CTA+T em um tour demonstrativo autoriza emitir selo comercial sem dados reais verificados?',
        scopeBoundaryAndRebuttal: 'Não: a emissão válida exige projeto real auditado, vínculo de responsabilidade técnica e verificação anti-greenwashing.',
        verdict: 'verified',
      },
    ]),
  });

const DEFAULT_TOUR_BY_CATEGORY: Readonly<
  Record<FlagshipNewsArticleSeed['category'], GuidedTourLinkSpec>
> = Object.freeze({
  geoestatistica_gac: Object.freeze({
    tourId: 'tour-gac-conama420',
    badgeByFamily: {
      pt: 'TOUR INTERATIVO · 6 MIN',
      en: 'INTERACTIVE TOUR · 6 MIN',
      es: 'TOUR INTERACTIVO · 6 MIN',
      ar: 'جولة تفاعلية · 6 دقائق',
    },
    titleByFamily: {
      pt: 'Pratique no Estúdio 3D: Triagem CONAMA 420, Krigagem 3D e Zona de Sombra',
      en: 'Practice in 3D Studio: CONAMA 420 Screening, 3D Kriging & Shadow Zones',
      es: 'Practica en el Estudio 3D: Cribado CONAMA 420, Kriging 3D y Zona de Sombra',
      ar: 'تدرّب في الاستوديو ثلاثي الأبعاد: فحص CONAMA 420 والكريجينغ ومناطق الظل',
    },
    ctaByFamily: {
      pt: 'Iniciar Tour Guiado no /app',
      en: 'Start Guided Tour in /app',
      es: 'Iniciar Tour Guiado en /app',
      ar: 'ابدأ الجولة الموجهة في /app',
    },
  }),
  normas_conformidade: Object.freeze({
    tourId: 'tour-ecbt-score-eis',
    badgeByFamily: {
      pt: 'TOUR INTERATIVO · 5 MIN',
      en: 'INTERACTIVE TOUR · 5 MIN',
      es: 'TOUR INTERACTIVO · 5 MIN',
      ar: 'جولة تفاعلية · 5 دقائق',
    },
    titleByFamily: {
      pt: 'Pratique no Estúdio 3D: Governança RACI, Decisões do RT e Autodeclaração ISO 14021',
      en: 'Practice in 3D Studio: RACI Governance, RT Decisions & ISO 14021 Self-Declaration',
      es: 'Practica en el Estudio 3D: Gobernanza RACI, Decisiones del RT y Autodeclaración ISO 14021',
      ar: 'تدرّب في الاستوديو: حوكمة RACI وقرارات المهندس المسؤول وإعلان ISO 14021',
    },
    ctaByFamily: {
      pt: 'Iniciar Tour de Governança',
      en: 'Launch Governance Tour',
      es: 'Iniciar Tour de Gobernanza',
      ar: 'ابدأ جولة الحوكمة',
    },
  }),
  custodia_prova_formal: Object.freeze({
    tourId: 'tour-custodia-ecbt-v2',
    badgeByFamily: {
      pt: 'TOUR INTERATIVO · 5 MIN',
      en: 'INTERACTIVE TOUR · 5 MIN',
      es: 'TOUR INTERACTIVO · 5 MIN',
      ar: 'جولة تفاعلية · 5 دقائق',
    },
    titleByFamily: {
      pt: 'Pratique no Estúdio 3D: Envelope .ecbt v2, Prova Formal Z3/Lean 4 e Verificador QR',
      en: 'Practice in 3D Studio: .ecbt v2 Custody, Z3/Lean 4 Proofs & QR Verifier',
      es: 'Practica en el Estudio 3D: Custodia .ecbt v2, Pruebas Z3/Lean 4 y Verificador QR',
      ar: 'تدرّب في الاستوديو: حاوية .ecbt v2 وبراهين Z3/Lean 4 والتحقق عبر QR',
    },
    ctaByFamily: {
      pt: 'Iniciar Tour de Custódia',
      en: 'Launch Custody Tour',
      es: 'Iniciar Tour de Custodia',
      ar: 'ابدأ جولة الحفظ التشفيري',
    },
  }),
  gemeos_digitais_3d: Object.freeze({
    tourId: 'tour-saneamento-eta-ete',
    badgeByFamily: {
      pt: 'TOUR 3D/4D AO VIVO · 6 MIN',
      en: 'LIVE 3D/4D TOUR · 6 MIN',
      es: 'TOUR 3D/4D EN VIVO · 6 MIN',
      ar: 'جولة ثلاثية الأبعاد مباشرة · 6 دقائق',
    },
    titleByFamily: {
      pt: 'Pratique no Estúdio 3D: Cortes Subterrâneos, Cenários S0 vs. S1 e Lente Sistêmica',
      en: 'Practice in 3D Studio: Subsurface Cross-Sections, S0 vs. S1 Scenarios & Systemic Lens',
      es: 'Practica en el Estudio 3D: Cortes Subterráneos, Escenarios S0 vs. S1 y Lente Sistémica',
      ar: 'تدرّب في الاستوديو: المقاطع الجوفية وسيناريوهات S0 مقابل S1 والعدسة النظامية',
    },
    ctaByFamily: {
      pt: 'Abrir Roteiro 3D Interativo',
      en: 'Open Interactive 3D Walkthrough',
      es: 'Abrir Recorrido 3D Interactivo',
      ar: 'افتح الجولة ثلاثية الأبعاد',
    },
  }),
  clima_acv: Object.freeze({
    tourId: 'tour-ghg-iso14064-lca',
    badgeByFamily: {
      pt: 'TOUR CLIMA & ACV · 6 MIN',
      en: 'CLIMATE & LCA TOUR · 6 MIN',
      es: 'TOUR CLIMA Y ACV · 6 MIN',
      ar: 'جولة المناخ ودورة الحياة · 6 دقائق',
    },
    titleByFamily: {
      pt: 'Pratique no Estúdio 3D: Inventário ISO 14064-1 (IPCC AR6) e Triagem ACV ISO 14040',
      en: 'Practice in 3D Studio: ISO 14064-1 Inventory (IPCC AR6) & ISO 14040 Screening LCA',
      es: 'Practica en el Estudio 3D: Inventario ISO 14064-1 (IPCC AR6) y Cribado ACV ISO 14040',
      ar: 'تدرّب في الاستوديو: جرد ISO 14064-1 وفحص دورة الحياة ISO 14040',
    },
    ctaByFamily: {
      pt: 'Iniciar Tour Clima & ACV',
      en: 'Launch Climate & LCA Tour',
      es: 'Iniciar Tour Clima y ACV',
      ar: 'ابدأ جولة المناخ',
    },
  }),
  agentes_ia_mcp: Object.freeze({
    tourId: 'tour-mcp-agent-audit',
    badgeByFamily: {
      pt: 'TOUR AGENTES & MCP · 5 MIN',
      en: 'AI AGENTS & MCP TOUR · 5 MIN',
      es: 'TOUR AGENTES Y MCP · 5 MIN',
      ar: 'جولة وكلاء الذكاء الاصطناعي · 5 دقائق',
    },
    titleByFamily: {
      pt: 'Pratique no Estúdio 3D: 22 Ferramentas MCP, Guarda LGPD e Supervisão Humana do RT',
      en: 'Practice in 3D Studio: 22 MCP Tools, LGPD PII Guard & Licensed Engineer HITL',
      es: 'Practica en el Estudio 3D: 22 Herramientas MCP, Filtro LGPD y Supervisión Humana del RT',
      ar: 'تدرّب في الاستوديو: 22 أداة MCP وحماية الخصوصية وإشراف المهندس المسؤول',
    },
    ctaByFamily: {
      pt: 'Iniciar Tour Agentes MCP',
      en: 'Launch MCP Agents Tour',
      es: 'Iniciar Tour Agentes MCP',
      ar: 'ابدأ جولة MCP',
    },
  }),
});

export function resolveArticleSectionsForFamily(
  slug: string,
  ptSections: readonly { readonly heading: string; readonly body: string }[],
  family: PublicLocaleFamily,
): {
  readonly sections: readonly { readonly heading: string; readonly body: string }[];
  readonly isNativeTranslatedBody: boolean;
} {
  if (family === 'pt') {
    return { sections: ptSections, isNativeTranslatedBody: true };
  }
  if (family === 'en' || family === 'es') {
    const tr = NEWS_TRILINGUAL_SECTIONS_BY_SLUG[slug];
    if (tr !== undefined) {
      const candidate = family === 'en' ? tr.en : tr.es;
      if (candidate.length > 0) {
        return { sections: candidate, isNativeTranslatedBody: true };
      }
    }
  }
  return { sections: ptSections, isNativeTranslatedBody: false };
}

/**
 * Renders a crisp, zero-inline-style, CSP-safe architectural SVG diagram tailored to each article's
 * engineering category and localized in PT/EN/ES/AR so no /news/<slug> page is ever a wall of plain text.
 */
export function renderArticleTechnicalSchematicHtml(
  params: {
    readonly slug: string;
    readonly category: FlagshipNewsArticleSeed['category'];
    readonly accentHex: string;
    readonly family: PublicLocaleFamily;
    readonly origin: string;
    readonly localizedPrefix: string;
  },
): string {
  const { category, accentHex, family, origin, localizedPrefix } = params;
  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(accentHex) ? accentHex : '#24c4c2';

  const figCaptionByFamily: LocalizedFamilyTextMap = {
    pt: 'Esquema Técnico Determinístico — Arquitetura de Verificação e Fluxo de Dados no ecbyts-zero',
    en: 'Deterministic Engineering Schematic — Verification Architecture & Data Flow in ecbyts-zero',
    es: 'Esquema Técnico Determinista — Arquitectura de Verificación y Flujo de Datos en ecbyts-zero',
    ar: 'مخطط هندسي حتمي — معمارية التحقق وتدفق البيانات في ecbyts-zero',
  };

  type StageLabels = readonly [string, string, string, string];
  const stagesByCategory: Readonly<
    Record<FlagshipNewsArticleSeed['category'], Readonly<Record<PublicLocaleFamily, StageLabels>>>
  > = {
    geoestatistica_gac: {
      pt: ['1. Sondagens SIRGAS 2000', '2. Variograma 3D + Krigagem', '3. Zona de Sombra Lógica', '4. Malha Ótima & RBCA'],
      en: ['1. SIRGAS 2000 Boreholes', '2. 3D Variogram + Kriging', '3. Logical Shadow Mask', '4. Optimal Grid & RBCA'],
      es: ['1. Sondeos SIRGAS 2000', '2. Variograma 3D + Kriging', '3. Zona de Sombra Lógica', '4. Malla Óptima y RBCA'],
      ar: ['1. آبار SIRGAS 2000', '2. كريجينغ ثلاثي الأبعاد', '3. قناع منطقة الظل', '4. الشبكة المثلى وRBCA'],
    },
    normas_conformidade: {
      pt: ['1. Laudos CAS & Limites', '2. Matriz RACI (A = 1)', '3. Decisões RT & SLA', '4. Autodeclaração ISO 14021'],
      en: ['1. CAS Lab Screening', '2. RACI Matrix (A = 1)', '3. RT Decisions & SLA', '4. ISO 14021 Self-Decl.'],
      es: ['1. Cribado CAS y Límites', '2. Matriz RACI (A = 1)', '3. Decisiones RT y SLA', '4. Autodeclaración ISO 14021'],
      ar: ['1. فحص CAS والمعايير', '2. مصفوفة RACI (A = 1)', '3. قرارات المهندس المسؤول', '4. إعلان ISO 14021'],
    },
    custodia_prova_formal: {
      pt: ['1. RFC 8785 JCS Bytes', '2. SHA-256 + SHA3-256', '3. Z3 UNSAT + Lean 4', '4. Ed25519 + ML-DSA QR'],
      en: ['1. RFC 8785 JCS Bytes', '2. SHA-256 + SHA3-256', '3. Z3 UNSAT + Lean 4', '4. Ed25519 + ML-DSA QR'],
      es: ['1. Bytes Canónicos JCS', '2. SHA-256 + SHA3-256', '3. Z3 UNSAT + Lean 4', '4. Ed25519 + ML-DSA QR'],
      ar: ['1. تطبيع RFC 8785', '2. SHA-256 + SHA3-256', '3. برهان Z3 وLean 4', '4. توقيع Ed25519 وML-DSA'],
    },
    gemeos_digitais_3d: {
      pt: ['1. IFC / DXF / LAS 2.0', '2. 29 Solvers Físicos 4D', '3. Cenários S0 vs. S1', '4. ECBT Score & EIS 3CTA+T'],
      en: ['1. IFC / DXF / LAS 2.0', '2. 29 Physical 4D Solvers', '3. S0 vs. S1 Scenarios', '4. ECBT Score & EIS 3CTA+T'],
      es: ['1. IFC / DXF / LAS 2.0', '2. 29 Solvers Físicos 4D', '3. Escenarios S0 vs. S1', '4. ECBT Score y EIS 3CTA+T'],
      ar: ['1. تكامل IFC وLAS 2.0', '2. 29 محركاً فيزيائياً', '3. مقارنة S0 مقابل S1', '4. مؤشر ECBT وEIS'],
    },
    clima_acv: {
      pt: ['1. Fronteira ISO 14064-1', '2. Fatores IPCC AR6 GWP', '3. Triagem ACV ISO 14040', '4. Incerteza GUM 10 Anos'],
      en: ['1. ISO 14064-1 Boundary', '2. IPCC AR6 GWP100', '3. ISO 14040 LCA Screen', '4. 10-Yr GUM Uncertainty'],
      es: ['1. Frontera ISO 14064-1', '2. Factores IPCC AR6', '3. Cribado ACV ISO 14040', '4. Incertidumbre GUM 10a'],
      ar: ['1. حدود ISO 14064-1', '2. عوامل IPCC AR6', '3. فحص دورة الحياة', '4. عدم اليقين GUM'],
    },
    agentes_ia_mcp: {
      pt: ['1. llms.txt & Agent Card', '2. Guarda LGPD Zero-PII', '3. 22 Tools MCP Exatas', '4. Aprovação Humana RT'],
      en: ['1. llms.txt & Agent Card', '2. LGPD Zero-PII Guard', '3. 22 Exact MCP Tools', '4. Licensed RT Sign-Off'],
      es: ['1. llms.txt y Agent Card', '2. Filtro LGPD Cero-PII', '3. 22 Tools MCP Exactas', '4. Aprobación Humana RT'],
      ar: ['1. بطاقة الوكيل وllms.txt', '2. حماية الخصوصية', '3. 22 أداة MCP حتمية', '4. اعتماد المهندس المسؤول'],
    },
  };

  const stages = stagesByCategory[category][family];
  const tourSpec = DEFAULT_TOUR_BY_CATEGORY[category];
  const activeLocCode = localizedPrefix.startsWith('/') ? localizedPrefix.slice(1) : '';
  const tourLangSuffix = activeLocCode.length > 0 ? `&lang=${encodeURIComponent(activeLocCode)}` : '';
  const tourHref = `${origin}/app?tour=${encodeURIComponent(tourSpec.tourId)}${tourLangSuffix}`;

  const svgMarkup = [
    `<svg class="tech-diagram-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 250" width="800" height="250" role="img" aria-label="${escapeXml(figCaptionByFamily[family])}">`,
    `  <title>${escapeXml(figCaptionByFamily[family])}</title>`,
    '  <defs>',
    '    <linearGradient id="tdBg" x1="0%" y1="0%" x2="100%" y2="100%">',
    '      <stop offset="0%" stop-color="#0d1721" />',
    '      <stop offset="100%" stop-color="#132638" />',
    '    </linearGradient>',
    '    <pattern id="tdHatch" width="10" height="10" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">',
    `      <line x1="0" y1="0" x2="0" y2="10" stroke="${safeAccent}" stroke-opacity="0.28" stroke-width="2" />`,
    '    </pattern>',
    '  </defs>',
    '  <rect width="800" height="250" rx="14" fill="url(#tdBg)" stroke="#284056" stroke-width="1.5" />',
    // Subsurface / architectural cross-section band in upper half
    '  <path d="M 24 88 Q 210 68 400 84 T 776 76 L 776 132 L 24 132 Z" fill="#162e42" opacity="0.72" />',
    `  <ellipse cx="290" cy="104" rx="92" ry="18" fill="${safeAccent}" fill-opacity="0.24" stroke="${safeAccent}" stroke-width="1.4" />`,
    '  <rect x="470" y="80" width="148" height="44" rx="6" fill="url(#tdHatch)" stroke="#f59e0b" stroke-dasharray="4 3" stroke-width="1.2" />',
    // Monitoring borehole verticals
    '  <line x1="150" y1="42" x2="150" y2="128" stroke="#7be8c2" stroke-width="2.2" />',
    '  <circle cx="150" cy="42" r="4.5" fill="#7be8c2" />',
    '  <line x1="290" y1="42" x2="290" y2="128" stroke="#38bdf8" stroke-width="2.2" />',
    '  <circle cx="290" cy="42" r="4.5" fill="#38bdf8" />',
    '  <line x1="665" y1="42" x2="665" y2="128" stroke="#7be8c2" stroke-width="2.2" />',
    '  <circle cx="665" cy="42" r="4.5" fill="#7be8c2" />',
    `  <text x="32" y="30" fill="${safeAccent}" font-family="JetBrains Mono,Consolas,monospace" font-size="11.5" font-weight="700">ECBYTS · 3D/4D DETERMINISTIC VERIFICATION PIPELINE · INV-L1 / .ECBT V2</text>`,
    '  <text x="480" y="73" fill="#fbbf24" font-family="JetBrains Mono,Consolas,monospace" font-size="10.5">SHADOW / UNCERTAINTY MASK</text>',
    // 4 pipeline node boxes in lower half
    ...[0, 1, 2, 3].map((idx) => {
      const x = 24 + idx * 192;
      const stageText = stages[idx] ?? '';
      const arrow =
        idx < 3
          ? `<path d="M ${x + 176} 184 L ${x + 190} 184" stroke="${safeAccent}" stroke-width="2" />`
          : '';
      return [
        `  <rect x="${x}" y="150" width="174" height="68" rx="10" fill="#101b24" stroke="${idx === 3 ? safeAccent : '#2f4b63'}" stroke-width="${idx === 3 ? '1.8' : '1.2'}" />`,
        `  <text x="${x + 12}" y="176" fill="#eef6f8" font-family="Outfit,Segoe UI,sans-serif" font-size="12.5" font-weight="700">${escapeXml(stageText)}</text>`,
        `  <text x="${x + 12}" y="201" fill="#93acc0" font-family="JetBrains Mono,Consolas,monospace" font-size="10.5">${idx === 0 ? 'SIRGAS 2000 · L1' : idx === 1 ? 'DETERMINISTIC' : idx === 2 ? 'AUDITABLE GATE' : 'SHA-256 · QR'}</text>`,
        arrow,
      ].join('\n');
    }),
    '</svg>',
  ].join('\n');

  return [
    '    <figure class="tech-diagram-card" data-ecbyts-news-visual="schematic-svg">',
    svgMarkup,
    `      <figcaption class="tech-diagram-caption">${escapeHtml(figCaptionByFamily[family])}</figcaption>`,
    '      <div class="tour-launch-strip" data-ecbyts-news-tour-card="true">',
    '        <div>',
    `          <span class="pill">${escapeHtml(tourSpec.badgeByFamily[family])}</span>`,
    `          <p class="tour-launch-title"><strong>${escapeHtml(tourSpec.titleByFamily[family])}</strong></p>`,
    '        </div>',
    `        <a class="btn btn-primary" href="${escapeHtml(tourHref)}">${escapeHtml(tourSpec.ctaByFamily[family])}</a>`,
    '      </div>',
    '    </figure>',
  ].join('\n');
}
