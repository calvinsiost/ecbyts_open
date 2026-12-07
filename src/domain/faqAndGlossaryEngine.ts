// AGPL-3.0-only — Clean-room Unified Plain-Language FAQ, Glossary Anchor SSOT & SSR /faq Page Engine (AT-191 / FAQ-SSOT-01).

import {
  ECBYTS_BRAND_FONTS,
  ECBYTS_BRAND_NAME,
  ECBYTS_SELF_HOSTED_FONT_FACES_CSS,
  ECBYTS_SYSTEM_VERSION,
  buildEcbytsFaviconDataUri,
  renderEcbytsDropletSvg,
} from './brandIdentity.ts';
import {
  CORE_TRANSLATED_LOCALES,
  DEFAULT_PUBLIC_LOCALE,
  DEFAULT_PUBLIC_OG_IMAGE_PATH,
  DEFAULT_PUBLIC_ORIGIN,
  PUBLIC_LOCALE_PROFILES,
  escapeHtml,
  normalizeBaseOrigin,
  normalizePublicLocale,
  safeSerializeJsonLd,
  type PublicLocale,
  type PublicLocaleFamily,
} from './publicSurfacesSeoRouter.ts';

export type FaqBlockId =
  | 'sigilo_open_source'
  | 'gemeo_conceitos'
  | 'responsabilidade_selo'
  | 'planos_pagamentos'
  | 'premios_consultoria_suporte';

export type CanonicalFaqAnchorId =
  | 'open-source-sigilo'
  | 'onde-ficam-dados'
  | 'quando-algo-fica-publico'
  | 'lgpd-seguranca'
  | 'casca-vs-enterprise'
  | 'gemeo-digital'
  | 'chave-ecbt'
  | 'dre-ambiental'
  | 'integridade-eis'
  | 'zona-de-sombra'
  | 'krigagem-3d'
  | 'vp-vi-cma'
  | 'preset'
  | 'gut'
  | 'selo-iso-14021'
  | 'hash-sha256'
  | 'matriz-raci'
  | 'prova-matematica'
  | 'precos-e-gratuito'
  | 'pix-cartao-nfse'
  | 'reembolso'
  | 'premios-80-15-5'
  | 'consultoria-e-ia'
  | 'suporte-contato';

export interface FaqLocalizedItemCopy {
  readonly shortTermLabel: string;
  readonly question: string;
  readonly oneLineLaySummary: string;
  readonly detailedAnswer: string;
}

export interface CanonicalFaqEntry {
  readonly anchorId: CanonicalFaqAnchorId;
  readonly blockId: FaqBlockId;
  readonly featuredConfidentiality?: boolean;
  readonly localized: Readonly<Record<PublicLocaleFamily, FaqLocalizedItemCopy>>;
}

export interface FaqBlockDefinition {
  readonly blockId: FaqBlockId;
  readonly order: number;
  readonly featuredTop?: boolean;
  readonly titleByFamily: Readonly<Record<PublicLocaleFamily, string>>;
  readonly subtitleByFamily: Readonly<Record<PublicLocaleFamily, string>>;
}

export const FAQ_BLOCKS_CATALOG: readonly FaqBlockDefinition[] = Object.freeze([
  Object.freeze({
    blockId: 'sigilo_open_source',
    order: 1,
    featuredTop: true,
    titleByFamily: Object.freeze({
      pt: '1. Sigilo Absoluto dos Seus Dados vs. Software de Código Aberto',
      en: '1. Strict Data Confidentiality vs. Open-Source Software',
      es: '1. Confidencialidad Estricta de tus Datos vs. Software de Código Abierto',
      ar: '1. سرية بياناتك الكاملة مقابل البرمجيات مفتوحة المصدر',
    }),
    subtitleByFamily: Object.freeze({
      pt: 'Entenda em linguagem simples por que abrir a "casca" (o caderno e as réguas de cálculo) garante transparência sem jamais expor o conteúdo dos seus projetos.',
      en: 'Understand in plain language why an open "shell" (the notebook and rulers) guarantees auditability without ever exposing your private project data.',
      es: 'Comprende de forma sencilla por qué abrir la "cáscara" (el cuaderno y las reglas de cálculo) garantiza transparencia sin exponer jamás el contenido de tus proyectos.',
      ar: 'تعرّف بلغة مبسطة لماذا تضمن الشيفرة المفتوحة شفافية الحسابات دون كشف أي جزء من بيانات مشاريعك الخاصة.',
    }),
  }),
  Object.freeze({
    blockId: 'gemeo_conceitos',
    order: 2,
    titleByFamily: Object.freeze({
      pt: '2. Gêmeo Digital 3D e Termos Técnicos Traduzidos para Leigos',
      en: '2. 3D Digital Twin & Technical Terms Explained in Plain Language',
      es: '2. Gemelo Digital 3D y Términos Técnicos Explicados para No Especialistas',
      ar: '2. التوأم الرقمي ثلاثي الأبعاد والمصطلحات التقنية بلغة واضحة',
    }),
    subtitleByFamily: Object.freeze({
      pt: 'Significado direto de cada indicador que aparece no mapa 3D, nos cartões e nos relatórios.',
      en: 'Direct plain-language meaning of every indicator shown across the 3D map, cards, and reports.',
      es: 'Significado directo y claro de cada indicador visible en el mapa 3D, tarjetas e informes.',
      ar: 'شرح مباشر لكل مؤشر يظهر في الخريطة ثلاثية الأبعاد والبطاقات والتقارير.',
    }),
  }),
  Object.freeze({
    blockId: 'responsabilidade_selo',
    order: 3,
    titleByFamily: Object.freeze({
      pt: '3. Selo ISO 14021, Matriz RACI, Responsável Técnico e Prova Matemática',
      en: '3. ISO 14021 Seal, RACI Matrix, Licensed Engineer & Mathematical Proof',
      es: '3. Sello ISO 14021, Matriz RACI, Responsable Técnico y Prueba Matemática',
      ar: '3. ختم ISO 14021 ومصفوفة RACI والمهندس المسؤول والبرهان الرياضي',
    }),
    subtitleByFamily: Object.freeze({
      pt: 'Quem responde por cada decisão, o que o QR Code público comprova e onde entra o registro profissional.',
      en: 'Who owns each decision, what the public QR Code proves, and how licensed engineering sign-off works.',
      es: 'Quién responde por cada decisión, qué comprueba el código QR público y cómo aplica la firma profesional.',
      ar: 'من يتحمل مسؤولية كل قرار وما الذي يثبته رمز QR العام ودور المهندس المعتمد.',
    }),
  }),
  Object.freeze({
    blockId: 'planos_pagamentos',
    order: 4,
    titleByFamily: Object.freeze({
      pt: '4. Uso Gratuito, Planos, Pix/Cartão/Boleto, NFS-e e Reembolso',
      en: '4. Free Tier, Plans, Payments, Tax Invoice & 7-Day Refund',
      es: '4. Uso Gratuito, Planes, Pagos, Factura Fiscal y Reembolso',
      ar: '4. الاستخدام المجاني والخطط والدفع والفاتورة الضريبية والاسترداد',
    }),
    subtitleByFamily: Object.freeze({
      pt: 'Preços sem letras miúdas, isenção para Modeladores, nota fiscal em 100% das compras e garantia legal.',
      en: 'Transparent pricing, free access for Modelers, tax invoices on 100% of purchases, and statutory refund rights.',
      es: 'Precios transparentes, exención para Modeladores, factura fiscal en el 100% de las compras y garantía legal.',
      ar: 'أسعار شفافة وإعفاء للمنمذجين وفاتورة ضريبية لكل عملية شراء وضمان استرداد قانوني.',
    }),
  }),
  Object.freeze({
    blockId: 'premios_consultoria_suporte',
    order: 5,
    titleByFamily: Object.freeze({
      pt: '5. Prêmios Técnicos (80/15/5), Consultoria B2B e Suporte',
      en: '5. Blind Technical Prizes (80/15/5), B2B Consulting & Support',
      es: '5. Premios Técnicos (80/15/5), Consultoría B2B y Soporte',
      ar: '5. الجوائز التقنية (80/15/5) والاستشارات المؤسسية والدعم',
    }),
    subtitleByFamily: Object.freeze({
      pt: 'Como funcionam os desafios técnicos sem viés, a implantação assistida e nossos canais diretos.',
      en: 'How blind technical challenges, guided enterprise rollouts, and official support channels work.',
      es: 'Cómo funcionan los desafíos técnicos ciegos, la implantación asistida y nuestros canales directos.',
      ar: 'كيف تعمل التحديات التقنية المحايدة والنشر المؤسسي وقنوات الدعم الرسمية.',
    }),
  }),
]);

export const CANONICAL_FAQ_ENTRIES: readonly CanonicalFaqEntry[] = Object.freeze([
  Object.freeze({
    anchorId: 'open-source-sigilo',
    blockId: 'sigilo_open_source',
    featuredConfidentiality: true,
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'AGPL-3.0 e Sigilo dos Dados',
        question: 'O software é código aberto (AGPL-3.0). Isso significa que meus dados ficam abertos?',
        oneLineLaySummary:
          'Não: o código aberto é apenas a casca (o caderno e as réguas); os dados que você escreve dentro dele são 100% sigilosos e privados.',
        detailedAnswer:
          'Não. Pense na diferença entre a casca e o conteúdo: o código aberto AGPL-3.0-only é apenas a casca do programa — como um caderno em branco e réguas transparentes — para que qualquer auditor, órgão ambiental ou cliente confira as fórmulas matemáticas e tenha certeza de que não existe caixa-preta. Já as suas planilhas, coordenadas, laudos e valores são o conteúdo escrito dentro do caderno: permanecem 100% privados e sigilosos sob seu controle, exatamente como acontece quando você escreve um contrato confidencial no LibreOffice, navega no Firefox ou roda um banco privado no Linux.',
      }),
      en: Object.freeze({
        shortTermLabel: 'AGPL-3.0 & Data Secrecy',
        question: 'The software is open-source (AGPL-3.0). Does that mean my project data becomes public?',
        oneLineLaySummary:
          'No: open source covers only the software shell (the blank notebook and rulers); your written data stays 100% private and confidential.',
        detailedAnswer:
          'No. Think of the shell versus the content: the AGPL-3.0-only license applies strictly to the software shell — like a transparent ruler and blank ledger — so auditors can inspect every equation with zero black boxes. Your spreadsheets, coordinates, and financial figures are the content inside that notebook: they remain 100% private and confidential, just like writing a private document in LibreOffice, Firefox, or Linux.',
      }),
      es: Object.freeze({
        shortTermLabel: 'AGPL-3.0 y Secreto de Datos',
        question: 'El software es de código abierto (AGPL-3.0). ¿Significa que mis datos quedan públicos?',
        oneLineLaySummary:
          'No: el código abierto es solo la cáscara (el cuaderno y las reglas); tus datos son el contenido y permanecen 100% privados y confidenciales.',
        detailedAnswer:
          'No. Distingue entre la cáscara y el contenido: el código abierto AGPL-3.0-only es únicamente la estructura del programa — el cuaderno y las reglas de cálculo — para que cualquier auditor verifique que no existen cajas negras. Tus planillas, coordenadas y costos son el contenido escrito en el cuaderno: permanecen 100% confidenciales, igual que al redactar un documento privado en LibreOffice, Firefox o Linux.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'AGPL-3.0 وسرية البيانات',
        question: 'البرنامج مفتوح المصدر (AGPL-3.0). هل يعني ذلك أن بيانات مشروعي تصبح علنية؟',
        oneLineLaySummary:
          'لا: المصدر المفتوح يخص قالب البرنامج ومعادلاته فقط، بينما تبقى بياناتك ومحتواك سرية وخاصة بنسبة 100%.',
        detailedAnswer:
          'لا. رخصة AGPL-3.0-only تشمل هيكل البرنامج ومعادلاته فقط (كالدفتر الفارغ والمسطرة الشفافة) لضمان عدم وجود صناديق سوداء، أما جداولك وإحداثياتك وملفاتك فهي المحتوى الخاص بك وتظل سرية تماماً مثل كتابة مستند خاص على LibreOffice أو Linux.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'onde-ficam-dados',
    blockId: 'sigilo_open_source',
    featuredConfidentiality: true,
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Armazenamento Local vs. Nuvem',
        question: 'Onde meus arquivos e modelos 3D ficam guardados?',
        oneLineLaySummary:
          'Por padrão ficam salvos apenas no seu próprio computador/navegador; só vão para a nuvem privada se você clicar em salvar na nuvem.',
        detailedAnswer:
          'No modo gratuito local, tudo o que você importa ou edita fica gravado exclusivamente na memória local do seu próprio navegador (no seu computador ou celular), sem enviar planilhas para servidores externos. Se você criar uma conta e clicar em "Salvar na nuvem", o projeto é gravado em banco PostgreSQL criptografado em trânsito e isolado exclusivamente para a sua conta e organização.',
      }),
      en: Object.freeze({
        shortTermLabel: 'Local vs. Cloud Storage',
        question: 'Where are my files and 3D models stored?',
        oneLineLaySummary:
          'By default they stay strictly on your own device/browser; they only sync to encrypted private cloud storage when you explicitly save to cloud.',
        detailedAnswer:
          'In local mode, every spreadsheet and 3D edit stays inside your own browser storage on your device. Only when you sign in and click to sync to cloud is your project stored in an organization-isolated PostgreSQL vault.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Guardado Local vs. Nube',
        question: '¿Dónde se guardan mis archivos y modelos 3D?',
        oneLineLaySummary:
          'Por defecto se guardan solo en tu propio navegador/dispositivo; únicamente suben a tu nube privada si eliges sincronizar.',
        detailedAnswer:
          'En el modo local gratuito, todo permanece en el almacenamiento local de tu propio navegador. Solo cuando inicias sesión y eliges guardar en la nube se almacena en una bóveda PostgreSQL aislada para tu organización.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'التخزين المحلي مقابل السحابة',
        question: 'أين تُحفظ ملفاتي ونماذجي ثلاثية الأبعاد؟',
        oneLineLaySummary:
          'تُحفظ افتراضياً على جهازك ومتصفحك فقط، ولا تنتقل إلى السحابة الخاصة إلا عند اختيارك الحفظ السحابي.',
        detailedAnswer:
          'في الوضع المحلي تبقى جميع البيانات داخل متصفح جهازك دون إرسالها لخوادم خارجية، وعند تفعيل المزامنة السحابية تُحفظ في قاعدة بيانات معزولة لمؤسستك.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'quando-algo-fica-publico',
    blockId: 'sigilo_open_source',
    featuredConfidentiality: true,
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Controle de Publicação',
        question: 'Quando algum projeto ou número meu pode ficar visível ao público?',
        oneLineLaySummary:
          'Nunca de forma automática: algo só fica público se você clicar deliberadamente para publicar um Selo QR, modelo no Marketplace ou Desafio.',
        detailedAnswer:
          'Nenhum rascunho, conversa de equipe ou projeto em nuvem é público. Uma informação só se torna consultável externamente em três ações voluntárias iniciadas por você: (1) registrar publicamente o resumo de uma Autodeclaração ISO 14021 para conferência via QR Code em /verify-stamp (com opção LGPD de exibir ou ocultar nome e documento), (2) publicar um modelo/plugin aberto no /marketplace, ou (3) abrir/submeter um desafio em /prize.',
      }),
      en: Object.freeze({
        shortTermLabel: 'Publication Control',
        question: 'When can any part of my project become publicly visible?',
        oneLineLaySummary:
          'Never automatically: items only become public if you deliberately publish a QR Seal, a Marketplace plugin, or a Prize challenge.',
        detailedAnswer:
          'Drafts, team workspaces, and cloud projects are private by default. Data is shared publicly only when you explicitly publish a verifiable ISO 14021 QR summary to /verify-stamp, list a model in /marketplace, or submit to /prize.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Control de Publicación',
        question: '¿Cuándo puede hacerse visible al público algún dato de mi proyecto?',
        oneLineLaySummary:
          'Nunca automáticamente: solo si decides publicar un Sello QR, un modelo en Marketplace o participar en un Premio.',
        detailedAnswer:
          'Ningún borrador ni proyecto en la nube es público por defecto. Solo se publica lo que confirmas expresamente al registrar un Sello QR en /verify-stamp, publicar en /marketplace o participar en /prize.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'التحكم في النشر العلني',
        question: 'متى يمكن أن يظهر أي جزء من مشروعي للجمهور؟',
        oneLineLaySummary:
          'لا يحدث ذلك تلقائياً أبداً، بل فقط عندما تختار بنفسك نشر ختم QR أو نموذج في السوق أو تحدٍ.',
        detailedAnswer:
          'جميع المسودات والمشاريع السحابية خاصة افتراضياً، ولا يُنشر أي ملخص إلا بموافقتك الصريحة عند إصدار ختم QR أو النشر في السوق.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'lgpd-seguranca',
    blockId: 'sigilo_open_source',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Isolamento RLS e LGPD',
        question: 'Como a plataforma protege dados pessoais (LGPD) e separa uma empresa da outra?',
        oneLineLaySummary:
          'Cada empresa tem cofre isolado no banco de dados (FORCE RLS), senhas criptografadas e mascaramento automático de CPF/e-mail antes da IA.',
        detailedAnswer:
          'Na nuvem, o banco PostgreSQL aplica isolamento obrigatório linha a linha (FORCE Row Level Security): uma organização jamais consegue ler linhas de outra. Senhas usam derivação forte, cookies são protegidos contra scripts maliciosos, o assistente mascara CPF, telefone e e-mail localmente antes de qualquer consulta e você pode exportar ou excluir seus dados a qualquer momento conforme o Art. 18 da LGPD (Lei 13.709/2018).',
      }),
      en: Object.freeze({
        shortTermLabel: 'Tenant Isolation & LGPD/GDPR',
        question: 'How does the platform protect personal data and isolate organizations?',
        oneLineLaySummary:
          'Database-enforced Row Level Security (FORCE RLS) isolates every tenant, paired with local PII redaction and one-click export/erasure.',
        detailedAnswer:
          'Cloud tables enforce PostgreSQL FORCE Row Level Security per organization, strong password hashing, automatic client-side PII masking before AI prompts, and full LGPD/GDPR export and erasure rights.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Aislamiento RLS y Privacidad',
        question: '¿Cómo protege la plataforma los datos personales y separa a cada empresa?',
        oneLineLaySummary:
          'Cada organización está aislada en base de datos (FORCE RLS), con enmascaramiento automático de datos personales y exportación/borrado.',
        detailedAnswer:
          'PostgreSQL aplica FORCE Row Level Security por organización, cifrado robusto de contraseñas, ocultamiento local de datos personales antes de consultas de IA y portabilidad/supresión completa bajo LGPD y GDPR.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'عزل المؤسسات وحماية الخصوصية',
        question: 'كيف تحمي المنصة البيانات الشخصية وتعزل كل مؤسسة عن الأخرى؟',
        oneLineLaySummary:
          'يُطبّق عزل صارم على مستوى الصفوف (FORCE RLS) لكل مؤسسة مع إخفاء تلقائي للبيانات الشخصية وحق التصدير والمحو.',
        detailedAnswer:
          'تفرض قاعدة البيانات عزل FORCE RLS لكل مؤسسة مع تشفير قوي لكلمات المرور وحجب البيانات الشخصية محلياً قبل أي استعلام.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'casca-vs-enterprise',
    blockId: 'sigilo_open_source',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Núcleo Aberto vs. Planos Comerciais',
        question: 'Qual é a diferença entre o núcleo aberto gratuito e os planos Pro / Enterprise?',
        oneLineLaySummary:
          'O uso local no navegador é gratuito e aberto (AGPL-3.0); os planos Pro e Enterprise adicionam nuvem em equipe, vínculos formais e implantação dedicada.',
        detailedAnswer:
          'Qualquer pessoa pode modelar em 3D, rodar os 29 motores físicos e exportar chaves .ecbt localmente de graça sob AGPL-3.0-only. Já a sincronização em nuvem para até 50 projetos, salas multiusuário com convite de Responsável Técnico / Legal / Auditor, emissão pública de Selos QR e recursos corporativos (SSO SAML, banco dedicado e SLA) fazem parte da camada comercial da ECBYTS LTDA.',
      }),
      en: Object.freeze({
        shortTermLabel: 'Open Core vs. Commercial Tiers',
        question: 'What is the difference between the free open core and Pro / Enterprise plans?',
        oneLineLaySummary:
          'Local browser modeling is free under AGPL-3.0; Pro and Enterprise add multi-user cloud rooms, formal sign-off links, and dedicated governance.',
        detailedAnswer:
          'Anyone can build 3D twins, run all 29 physical solvers, and export .ecbt keys locally for free. Cloud sync (up to 50 projects in Pro), multi-user RT/RL/Auditor rooms, public QR seals, and Enterprise SSO/SLA belong to the managed commercial offering.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Núcleo Abierto vs. Planes Comerciales',
        question: '¿Cuál es la diferencia entre el núcleo abierto gratuito y los planes Pro / Enterprise?',
        oneLineLaySummary:
          'El uso local en el navegador es gratuito (AGPL-3.0); Pro y Enterprise suman nube colaborativa, vínculos formales y gobierno dedicado.',
        detailedAnswer:
          'Cualquier usuario puede modelar en 3D y exportar claves .ecbt localmente gratis. La nube colaborativa hasta 50 proyectos, salas multiusuario RT/RL/Auditor, sellos QR públicos y SSO Enterprise corresponden a los planes comerciales.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'النواة المفتوحة مقابل الخطط التجارية',
        question: 'ما الفرق بين النواة المفتوحة المجانية وخطط Pro وEnterprise؟',
        oneLineLaySummary:
          'الاستخدام المحلي مجاني ومفتوح، بينما تضيف خطط Pro وEnterprise السحابة الجماعية والربط المهني والحوكمة المؤسسية.',
        detailedAnswer:
          'يمكن لأي مستخدم النمذجة ثلاثية الأبعاد محلياً مجاناً، وتوفر الخطط التجارية المزامنة السحابية وغرف العمل المشتركة والدخول الموحد للمؤسسات.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'gemeo-digital',
    blockId: 'gemeo_conceitos',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Gêmeo Digital 3D',
        question: 'O que é um Gêmeo Digital 3D ambiental na prática?',
        oneLineLaySummary:
          'É uma maquete viva e calculável do seu terreno, estação ou obra, unindo superfície, subsolo, água, ar e custos no mesmo mapa.',
        detailedAnswer:
          'Em vez de dezenas de planilhas e PDFs separados que ninguém consegue cruzar, o Gêmeo Digital 3D transforma seus poços, camadas de solo, tanques, rios e medições químicas em um modelo tridimensional interativo no navegador, permitindo simular alternativas ("E se instalarmos uma barreira hidráulica?") e enxergar o efeito físico e financeiro na hora.',
      }),
      en: Object.freeze({
        shortTermLabel: '3D Digital Twin',
        question: 'What is an environmental 3D Digital Twin in practice?',
        oneLineLaySummary:
          'A live, calculable 3D replica of your site or facility uniting terrain, subsoil, water, air, and financial balance in one place.',
        detailedAnswer:
          'Instead of scattered spreadsheets and static PDFs, a 3D Digital Twin turns boreholes, soil layers, structures, and lab readings into an interactive browser model where you can test remediation scenarios and see physical and financial outcomes immediately.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Gemelo Digital 3D',
        question: '¿Qué es un Gemelo Digital 3D ambiental en la práctica?',
        oneLineLaySummary:
          'Una maqueta viva y calculable de tu terreno o planta que une superficie, subsuelo, agua, aire y costos en un solo mapa.',
        detailedAnswer:
          'En lugar de planillas y PDFs sueltos, el Gemelo Digital 3D convierte pozos, estratos de suelo y mediciones en un modelo interactivo donde puedes simular escenarios de remediación y ver su impacto físico y económico al instante.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'التوأم الرقمي 3D',
        question: 'ما هو التوأم الرقمي البيئي ثلاثي الأبعاد عملياً؟',
        oneLineLaySummary:
          'نموذج ثلاثي الأبعاد تفاعلي وقابل للحساب يجمع التضاريس والطبقات الجوفية والمياه والتكاليف في مشهد واحد.',
        detailedAnswer:
          'بدلاً من الجداول والملفات المتفرقة، يحوّل التوأم الرقمي الآبار وطبقات التربة والقياسات إلى مشهد تفاعلي لمحاكاة البدائل فوراً.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'chave-ecbt',
    blockId: 'gemeo_conceitos',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Chave .ecbt',
        question: 'O que é um arquivo ou Chave .ecbt (.ecbt v2)?',
        oneLineLaySummary:
          'É o pacote aberto e portátil do projeto contendo geometria 3D, medições, balanço, decisões RACI/RT e impressão digital anti-adulteração.',
        detailedAnswer:
          'A Chave .ecbt é um arquivo aberto baseado em JSON canônico (RFC 8785 JCS) que guarda todo o estado do modelo sem prender você à plataforma. No modo MULTD, você pode abrir duas chaves .ecbt lado a lado (por exemplo, antes e depois de uma obra) para comparar diferenças técnicas e econômicas em tempo real.',
      }),
      en: Object.freeze({
        shortTermLabel: '.ecbt Key',
        question: 'What is an .ecbt key (.ecbt v2 container)?',
        oneLineLaySummary:
          'A portable, zero-lock-in project package holding 3D geometry, lab data, RACI/RT decisions, and tamper-evident cryptographic digests.',
        detailedAnswer:
          'An .ecbt key is an open canonical JSON container (RFC 8785 JCS) storing the complete twin state so your data is never locked in, and letting you compare two .ecbt keys side by side.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Clave .ecbt',
        question: '¿Qué es un archivo o Clave .ecbt (.ecbt v2)?',
        oneLineLaySummary:
          'El paquete abierto y portátil del proyecto con geometría 3D, mediciones, decisiones RACI/RT y huella digital contra alteraciones.',
        detailedAnswer:
          'La Clave .ecbt es un contenedor JSON canónico abierto que guarda todo tu proyecto sin bloqueo de proveedor y permite comparar dos escenarios lado a lado.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'مفتاح .ecbt',
        question: 'ما هو ملف أو مفتاح .ecbt؟',
        oneLineLaySummary:
          'حزمة مشروع مفتوحة ومحمولة تضم الهندسة ثلاثية الأبعاد والقياسات وقرارات المهندس المسؤول وبصمة التشفير.',
        detailedAnswer:
          'ملف قياسي مفتوح يحفظ كامل المشروع دون احتكار ويتيح مقارنة نموذجين جنباً إلى جنب.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'dre-ambiental',
    blockId: 'gemeo_conceitos',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Saldo / DRE Ambiental',
        question: 'O que significa Saldo Ambiental ou DRE Ambiental (ECBT Score em R$)?',
        oneLineLaySummary:
          'É o balanço financeiro do projeto em reais: valor dos ativos preservados menos custos de solução, passivos e reserva para incertezas.',
        detailedAnswer:
          'Traduz a engenharia ambiental para a língua da diretoria e do financeiro: soma os benefícios e ativos protegidos (água tratada, área limpa, energia recuperada, risco evitado) e subtrai os passivos de remediação, obrigações pendentes e provisão para áreas sem amostra. Nunca contabiliza contaminante como ativo.',
      }),
      en: Object.freeze({
        shortTermLabel: 'Environmental Balance (DRE)',
        question: 'What does Environmental Balance / DRE (ECBT Score in BRL) mean?',
        oneLineLaySummary:
          'The net monetary balance of the project: preserved environmental assets minus remediation liabilities and uncertainty provisions.',
        detailedAnswer:
          'Translates physical engineering into clear financial terms by subtracting remediation liabilities, regulatory risks, and blind-spot provisions from protected asset value.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Saldo / DRE Ambiental',
        question: '¿Qué significa Saldo Ambiental o DRE Ambiental (ECBT Score)?',
        oneLineLaySummary:
          'El balance económico neto del proyecto: valor de los activos preservados menos pasivos de remediación y provisión por incertidumbre.',
        detailedAnswer:
          'Traduce el diagnóstico técnico al lenguaje financiero restando costos de remediación y áreas sin muestra del valor del activo protegido.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'الرصيد المالي البيئي',
        question: 'ما معنى الرصيد البيئي الصافي (ECBT Score)؟',
        oneLineLaySummary:
          'الميزان المالي الصافي للمشروع: قيمة الأصول المحمية مطروحاً منها التزامات المعالجة ومخصصات عدم اليقين.',
        detailedAnswer:
          'يحوّل التشخيص الهندسي إلى مؤشر مالي واضح عبر طرح تكاليف المعالجة والمخاطر من قيمة الأصل البيئي.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'integridade-eis',
    blockId: 'gemeo_conceitos',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Integridade Técnica (EIS)',
        question: 'O que mede a Nota de Integridade Técnica (EIS de 0,00 a 5,00)?',
        oneLineLaySummary:
          'É a nota de confiabilidade dos dados (0 a 5) que trava automaticamente se faltar transparência ou rastreabilidade, impedindo maquiagem.',
        detailedAnswer:
          'Calculada por média geométrica não-compensatória sobre transparência, auditabilidade, completude, atualidade e consistência física. Se os dados não tiverem origem rastreável, a nota não pode ser inflada por outros itens.',
      }),
      en: Object.freeze({
        shortTermLabel: 'Technical Integrity (EIS)',
        question: 'What does the Technical Integrity Score (EIS 0.00 to 5.00) measure?',
        oneLineLaySummary:
          'A non-compensatory data reliability grade (0 to 5) that blocks high scores whenever transparency or audit trails are weak.',
        detailedAnswer:
          'Uses a non-compensatory geometric mean across transparency, auditability, completeness, timeliness, and physical consistency so weak evidence cannot be masked.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Integridad Técnica (EIS)',
        question: '¿Qué mide la Nota de Integridad Técnica (EIS de 0,00 a 5,00)?',
        oneLineLaySummary:
          'La nota de confiabilidad de los datos (0 a 5) que impide maquillar resultados cuando falta trazabilidad o transparencia.',
        detailedAnswer:
          'Emplea una media geométrica no compensatoria para garantizar que una falla grave de auditoría no quede oculta por otros indicadores.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'النزاهة التقنية (EIS)',
        question: 'ماذا يقيس مؤشر النزاهة التقنية (EIS من 0 إلى 5)؟',
        oneLineLaySummary:
          'درجة موثوقية البيانات من 0 إلى 5 تمنع تجميل النتائج عند ضعف الشفافية أو قابلية التدقيق.',
        detailedAnswer:
          'يعتمد متوسطاً هندسياً غير تعويضي لضمان عدم إخفاء نقص الأدلة خلف مؤشرات أخرى.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'zona-de-sombra',
    blockId: 'gemeo_conceitos',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Sombra Lógica',
        question: 'O que é Zona de Sombra Lógica (Áreas sem Amostra)?',
        oneLineLaySummary:
          'São trechos do terreno longe de qualquer poço ou coleta real, onde o sistema avisa honestamente que ninguém mediu ainda.',
        detailedAnswer:
          'Muitos mapas interpolam cores suaves onde não há nenhum dado real, criando falsa sensação de segurança. No Ecbyts, células distantes de pontos medidos entram em Sombra Lógica: o sistema destaca visualmente o ponto cego, sugere onde furar o próximo poço e exige cobertura mínima antes de emitir o Selo ISO 14021.',
      }),
      en: Object.freeze({
        shortTermLabel: 'Logical Shadow',
        question: 'What is a Logical Shadow Zone (Unsampled Blind Spot)?',
        oneLineLaySummary:
          'Parts of the site far from any real borehole or measurement where the engine honestly flags missing field evidence.',
        detailedAnswer:
          'Instead of guessing smooth colors where nobody sampled, cells beyond the evidence radius are flagged as Logical Shadow so teams know where new wells are needed.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Sombra Lógica',
        question: '¿Qué es la Zona de Sombra Lógica (Áreas sin Muestra)?',
        oneLineLaySummary:
          'Sectores del terreno alejados de cualquier pozo o medición real donde el sistema señala honestamente un punto ciego.',
        detailedAnswer:
          'En vez de inventar colores donde nadie midió, el motor marca las celdas sin cobertura muestral para orientar nuevos sondeos y proteger decisiones.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'منطقة الظل المنطقي',
        question: 'ما هي منطقة الظل المنطقي (المناطق غير المقيسة)؟',
        oneLineLaySummary:
          'أجزاء من الموقع بعيدة عن أي بئر أو عينة حقيقية يوضّح النظام بصدق عدم وجود قياس ميداني فيها.',
        detailedAnswer:
          'بدلاً من تخمين القيم في المناطق الخالية من العينات، يبرز النظام نقاط العمى لتوجيه حفر الآبار الجديدة.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'krigagem-3d',
    blockId: 'gemeo_conceitos',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Krigagem 3D',
        question: 'O que é Krigagem 3D nos mapas de contaminação?',
        oneLineLaySummary:
          'É o método geoestatístico que estima concentrações e a margem de incerteza entre um poço medido e outro em três dimensões.',
        detailedAnswer:
          'Diferente de uma média simples, a Krigagem Ordinária 3D considera a distância, a profundidade e a direção preferencial do escoamento subterrâneo, entregando tanto o valor estimado quanto a incerteza espacial em cada bloco (voxel) do subsolo.',
      }),
      en: Object.freeze({
        shortTermLabel: '3D Kriging',
        question: 'What is 3D Kriging in plume mapping?',
        oneLineLaySummary:
          'A geostatistical method that estimates 3D concentrations and spatial uncertainty between measured boreholes.',
        detailedAnswer:
          'Ordinary 3D Kriging accounts for distance, depth, and flow anisotropy to compute both the best spatial estimate and estimation variance across subsoil voxels.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Kriging 3D',
        question: '¿Qué es el Kriging 3D en los mapas subterráneos?',
        oneLineLaySummary:
          'El método geoestadístico que estima concentraciones e incertidumbre espacial en 3D entre los pozos medidos.',
        detailedAnswer:
          'Considera distancia, profundidad y dirección de flujo subterráneo para estimar tanto la concentración como el margen de incertidumbre en cada bloque 3D.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'التقدير الجيوإحصائي 3D',
        question: 'ما هو التقدير الجيوإحصائي ثلاثي الأبعاد (Kriging 3D)؟',
        oneLineLaySummary:
          'طريقة إحصائية مكانية لتقدير التراكيز وهامش عدم اليقين بين الآبار المقيسة في ثلاثة أبعاد.',
        detailedAnswer:
          'يراعي المسافة والعمق واتجاه الجريان الجوفي لحساب التقدير المكاني وتباين الخطأ لكل خلية حجمية.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'vp-vi-cma',
    blockId: 'gemeo_conceitos',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'VP, VI e CMA',
        question: 'O que significam as siglas VP, VI, VRQ e CMA nas análises de solo e água?',
        oneLineLaySummary:
          'VRQ é o solo limpo natural, VP é o sinal amarelo de prevenção, VI é o sinal vermelho legal e CMA é o limite seguro calculado para a saúde no local.',
        detailedAnswer:
          'Definidos pela Resolução CONAMA 420 e DD CETESB 125/38: VRQ (Valor de Referência de Qualidade), VP (Valor de Prevenção, exige monitoramento), VI (Valor de Intervenção, exige investigação detalhada e ação) e CMA (Concentração Máxima Aceitável na avaliação de risco à saúde humana).',
      }),
      en: Object.freeze({
        shortTermLabel: 'VP, VI & CMA Limits',
        question: 'What do VP, VI, VRQ, and CMA mean in soil and groundwater tables?',
        oneLineLaySummary:
          'VRQ is natural background, VP is yellow preventive alert, VI is red intervention threshold, and CMA is the site-specific safe health limit.',
        detailedAnswer:
          'Under CONAMA 420 and CETESB DD 125/38: background quality (VRQ), preventive threshold (VP), mandatory intervention threshold (VI), and site-specific risk-based maximum acceptable concentration (CMA).',
      }),
      es: Object.freeze({
        shortTermLabel: 'VP, VI y CMA',
        question: '¿Qué significan VP, VI, VRQ y CMA en suelo y agua subterránea?',
        oneLineLaySummary:
          'VRQ es nivel natural, VP alerta preventiva amarilla, VI límite rojo de intervención y CMA concentración máxima segura para la salud.',
        detailedAnswer:
          'Valores orientadores normativos (CONAMA 420 / CETESB DD 125) para prevención, intervención obligatoria y evaluación de riesgo toxicológico específico del sitio.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'حدود VP وVI وCMA',
        question: 'ماذا تعني اختصارات VP وVI وVRQ وCMA في تحاليل التربة والمياه؟',
        oneLineLaySummary:
          'VRQ المستوى الطبيعي، وVP تنبيه وقائي أصفر، وVI حد التدخل الإلزامي الأحمر، وCMA الحد الآمن للصحة في الموقع.',
        detailedAnswer:
          'معايير مرجعية لتصنيف جودة التربة والمياه الجوفية وتحديد الحاجة للمراقبة أو التدخل الهندسي.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'preset',
    blockId: 'gemeo_conceitos',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Preset de Regras',
        question: 'O que é um Preset (Pacote de Regras e Limites)?',
        oneLineLaySummary:
          'É o cartucho de normas e custos unitários (ex.: CONAMA 420, CETESB, NR-22 ou regra interna) aplicado sobre os dados do seu projeto.',
        detailedAnswer:
          'Como cada estado, país ou setor industrial tem limites legais diferentes, o Ecbyts separa os dados medidos no terreno (Chave .ecbt) do pacote de regras (Preset). Assim você pode testar o mesmo terreno sob duas normas diferentes sem redigitar nada.',
      }),
      en: Object.freeze({
        shortTermLabel: 'Rule Preset',
        question: 'What is a Rule Preset?',
        oneLineLaySummary:
          'A pluggable cartridge of regulatory thresholds and unit costs applied on top of your raw project measurements.',
        detailedAnswer:
          'Separates raw site data (.ecbt key) from jurisdictional rules (CONAMA, CETESB, EPA, or internal targets) so you can evaluate the same twin under multiple standards.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Preset Normativo',
        question: '¿Qué es un Preset (Paquete de Reglas y Límites)?',
        oneLineLaySummary:
          'Un cartucho enchufable de límites normativos y costos unitarios aplicado sobre las mediciones de tu proyecto.',
        detailedAnswer:
          'Separa los datos de campo (Clave .ecbt) de la norma aplicable para evaluar el mismo proyecto bajo distintas jurisdicciones sin reescribir datos.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'حزمة القواعد (Preset)',
        question: 'ما هي حزمة القواعد والحدود (Preset)؟',
        oneLineLaySummary:
          'وحدة معايير وحدود قانونية وتكاليف قابلة للتبديل تُطبّق فوق بيانات مشروعك الخام.',
        detailedAnswer:
          'تفصل بيانات الموقع الخام عن القوانين المحلية لتمكين اختبار المشروع وفق تشريعات متعددة بسهولة.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'gut',
    blockId: 'gemeo_conceitos',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Prioridade GUT',
        question: 'O que significa Licenças e Avanço GUT?',
        oneLineLaySummary:
          'Mede o cumprimento das obrigações da licença ambiental dando peso maior ao que é mais Grave, Urgente e com pior Tendência.',
        detailedAnswer:
          'Evita que 10 tarefas simples mascarem 1 condicionante crítica prestes a vencer, alertando com antecedência renovações de licença (como o prazo de 120 dias da LC 140/2011).',
      }),
      en: Object.freeze({
        shortTermLabel: 'GUT Permit Priority',
        question: 'What does GUT Permit Progress mean?',
        oneLineLaySummary:
          'Tracks environmental permit conditions weighted by Gravity, Urgency, and Trend so critical deadlines are never masked.',
        detailedAnswer:
          'Weights each permit obligation by Gravity × Urgency × Trend and alerts teams ahead of statutory renewal windows.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Prioridad GUT',
        question: '¿Qué significa Avance Ponderado GUT en licencias?',
        oneLineLaySummary:
          'Mide el cumplimiento de condicionantes ambientales ponderando Gravedad, Urgencia y Tendencia.',
        detailedAnswer:
          'Impide que tareas menores oculten una obligación crítica próxima a vencer y alerta plazos legales de renovación.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'أولوية التراخيص GUT',
        question: 'ما معنى تقدم شروط الترخيص وفق مصفوفة GUT؟',
        oneLineLaySummary:
          'يقيس إنجاز التزامات الترخيص البيئي مرجحاً بالخطورة والاستعجال والاتجاه لمنع فوات المواعيد الحرجة.',
        detailedAnswer:
          'يمنح وزناً أعلى للشروط عالية الخطورة وقريبة الانتهاء لضمان استمرارية الامتثال القانوني.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'selo-iso-14021',
    blockId: 'responsabilidade_selo',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Selo ISO 14021 (1ª Parte)',
        question: 'O que o Selo de Autodeclaração Ambiental ISO 14021 comprova — e o que ele NÃO substitui?',
        oneLineLaySummary:
          'É uma autodeclaração ambiental de 1ª parte com QR Code verificável que trava a memória de cálculo; não é acreditação de 3ª parte nem substitui ART/TRT/RRT.',
        detailedAnswer:
          'Seguindo estritamente a norma ABNT NBR ISO 14021, trata-se de uma autodeclaração ambiental de primeira parte emitida sob responsabilidade do declarante, com escopo delimitado, invariantes físicos conferidos e código público em /verify-stamp. Ela NÃO constitui acreditação ou atestado independente de terceira parte, NÃO equivale a licença de órgão ambiental e NÃO substitui a Anotação de Responsabilidade Técnica (ART, TRT ou RRT) assinada por profissional habilitado no CREA, CRQ, CFT ou CAU.',
      }),
      en: Object.freeze({
        shortTermLabel: 'ISO 14021 Seal (1st-Party)',
        question: 'What does the ISO 14021 Self-Declaration Seal prove — and what does it NOT replace?',
        oneLineLaySummary:
          'A verifiable first-party ISO 14021 self-declaration locking calculation integrity; not third-party accreditation and not a replacement for licensed engineer sign-off.',
        detailedAnswer:
          'Issued under ISO 14021 as a first-party environmental self-declaration with public QR digest verification at /verify-stamp. It does not constitute third-party accreditation, a government permit, or a substitute for statutory licensed professional filings (ART/TRT/RRT).',
      }),
      es: Object.freeze({
        shortTermLabel: 'Sello ISO 14021 (1.ª Parte)',
        question: '¿Qué comprueba el Sello de Autodeclaración ISO 14021 y qué NO reemplaza?',
        oneLineLaySummary:
          'Una autodeclaración ambiental de 1.ª parte con QR verificable; no equivale a acreditación de 3.ª parte ni sustituye firma profesional habilitada.',
        detailedAnswer:
          'Emitida bajo ISO 14021 como autodeclaración de primera parte verificable en /verify-stamp. No representa acreditación independiente de tercera parte ni reemplaza registros profesionales oficiales (ART/TRT/RRT).',
      }),
      ar: Object.freeze({
        shortTermLabel: 'ختم ISO 14021 (الطرف الأول)',
        question: 'ماذا يثبت ختم الإعلان الذاتي ISO 14021 وما الذي لا يغني عنه؟',
        oneLineLaySummary:
          'إعلان بيئي ذاتي من الطرف الأول برمز QR قابل للتحقق؛ لا يمثل اعتماد طرف ثالث ولا يغني عن توقيع المهندس المرخص.',
        detailedAnswer:
          'يصدر وفق معيار ISO 14021 كإعلان ذاتي موثق رقمياً في /verify-stamp ولا يعد ترخيصاً حكومياً أو بديلاً عن الاعتماد المهني الرسمي.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'hash-sha256',
    blockId: 'responsabilidade_selo',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Impressão Digital SHA-256',
        question: 'O que é o código Hash SHA-256 impresso no Selo e na Chave .ecbt?',
        oneLineLaySummary:
          'É uma impressão digital matemática única: se alguém mudar uma única vírgula do arquivo depois de assinado, o código muda na hora e acusa adulteração.',
        detailedAnswer:
          'O hash SHA-256 (combinado ao SHA3-256) gera um código de 64 caracteres a partir dos dados exatos do projeto, sem revelar os dados secretos em si. Qualquer pessoa com o arquivo pode conferir em /verify-stamp se o documento continua idêntico ao original.',
      }),
      en: Object.freeze({
        shortTermLabel: 'SHA-256 Fingerprint',
        question: 'What is the SHA-256 Hash printed on the Seal and .ecbt Key?',
        oneLineLaySummary:
          'A unique mathematical fingerprint: changing a single digit after signing alters the hash immediately and exposes tampering.',
        detailedAnswer:
          'Dual SHA-256 and SHA3-256 digests produce a 64-character cryptographic fingerprint from canonical project data so anyone can verify integrity at /verify-stamp.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Huella Digital SHA-256',
        question: '¿Qué es el código Hash SHA-256 del Sello y la Clave .ecbt?',
        oneLineLaySummary:
          'Una huella matemática única: si alguien altera una sola coma después de firmar, el código cambia al instante y detecta la adulteración.',
        detailedAnswer:
          'El resumen criptográfico SHA-256 + SHA3-256 genera una huella de 64 caracteres que permite comprobar en /verify-stamp que el archivo no fue modificado.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'البصمة الرقمية SHA-256',
        question: 'ما هو رمز البصمة SHA-256 المطبوع على الختم؟',
        oneLineLaySummary:
          'بصمة رياضية فريدة تتغير فوراً إذا جرى تعديل رقم واحد في الملف بعد اعتماده مما يكشف أي تلاعب.',
        detailedAnswer:
          'ينتج التلخيص التشفيري SHA-256 رمزاً من 64 خانة يتيح التحقق العلني من سلامة الملف عبر /verify-stamp.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'matriz-raci',
    blockId: 'responsabilidade_selo',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Matriz RACI e Decisões do RT',
        question: 'Como funcionam a Matriz RACI e o registro de decisões e consequências do Responsável Técnico (RT)?',
        oneLineLaySummary:
          'Define exatamente um único Aprovador Final por entrega e registra no modelo cada decisão do RT, o impacto se algo der errado e a quem acionar.',
        detailedAnswer:
          'Pela Navalha de Occam da responsabilização, cada atividade exige exatamente um único Aprovador Final ("A"). Além disso, o modelo guarda as decisões técnicas tomadas pelo RT, os impactos potenciais em saúde, meio ambiente, esfera jurídica e reserva financeira caso uma hipótese falhe, e a cadeia ordenada de escalonamento (gatilho, prazo e destinatário).',
      }),
      en: Object.freeze({
        shortTermLabel: 'RACI Matrix & RT Decisions',
        question: 'How do the RACI Matrix and Licensed Engineer (RT) decision records work?',
        oneLineLaySummary:
          'Enforces a single Final Approver ("A") per deliverable and records each RT engineering decision, failure consequences, and escalation path.',
        detailedAnswer:
          'Every governance activity requires exactly one Accountable ("A") role, while embedding RT technical decisions, four-dimensional failure impacts, and SLA escalation chains directly inside the .ecbt model.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Matriz RACI y Decisiones RT',
        question: '¿Cómo funcionan la Matriz RACI y el registro de decisiones del Responsable Técnico (RT)?',
        oneLineLaySummary:
          'Exige un único Aprobador Final ("A") por entregable y documenta cada decisión del RT, sus impactos ante fallas y a quién escalar.',
        detailedAnswer:
          'Aplica unicidad estricta de Aprobador Final e incorpora en el modelo .ecbt las decisiones técnicas del RT, consecuencias potenciales y cadena de escalamiento.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'مصفوفة RACI وقرارات المهندس المسؤول',
        question: 'كيف تعمل مصفوفة RACI وسجل قرارات المهندس المسؤول (RT)؟',
        oneLineLaySummary:
          'تفرض معتمداً نهائياً واحداً لكل مخرج وتوثق قرارات المهندس المسؤول وتبعات الفشل ومسار التصعيد.',
        detailedAnswer:
          'تضمن وضوح المسؤولية عبر تحديد معتمد واحد وتوثيق آثار المخاطر الصحية والبيئية والمالية وخطة الاستجابة.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'prova-matematica',
    blockId: 'responsabilidade_selo',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Prova Matemática (Lean 4)',
        question: 'O que é a Verificação Matemática em tempo real (Lean 4 e Invariantes L1)?',
        oneLineLaySummary:
          'É um conferidor automático que impede contradições físicas, unidades trocadas ou passivos escondidos antes da assinatura humana.',
        detailedAnswer:
          'Enquanto um arquivo PDF aceita qualquer texto digitado, a Chave .ecbt passa por invariantes físicos L1 (balanço de massa, coordenadas geodésicas válidas, limites e orçamento) e gera código formal verificável em Lean 4.36.0 sem lacunas ("zero sorry"), auxiliando o julgamento humano obrigatório do RT.',
      }),
      en: Object.freeze({
        shortTermLabel: 'Formal Proof (Lean 4)',
        question: 'What is real-time Mathematical Verification (Lean 4 & L1 Invariants)?',
        oneLineLaySummary:
          'An automated mathematical checker that catches physical contradictions, unit errors, or hidden liabilities before human sign-off.',
        detailedAnswer:
          'Unlike static PDFs, .ecbt keys run deterministic L1 physical checks and compile into zero-sorry Lean 4.36.0 specifications supporting mandatory licensed human judgment.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Prueba Matemática (Lean 4)',
        question: '¿Qué es la Verificación Matemática en tiempo real (Lean 4 e Invariantes L1)?',
        oneLineLaySummary:
          'Un verificador matemático automático que detecta contradicciones físicas o errores de unidades antes de la firma humana.',
        detailedAnswer:
          'A diferencia de un PDF estático, cada clave .ecbt valida invariantes físicos L1 y genera especificación formal Lean 4.36.0 sin huecos en apoyo al criterio humano del RT.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'البرهان الرياضي (Lean 4)',
        question: 'ما هو التحقق الرياضي الفوري عبر Lean 4 وثوابت L1؟',
        oneLineLaySummary:
          'مدقق رياضي آلي يكشف التناقضات الفيزيائية وأخطاء الوحدات قبل الاعتماد البشري.',
        detailedAnswer:
          'يتحقق من ثوابت الكتلة والإحداثيات والميزانية ويولّد مواصفة Lean 4.36.0 خالية من الثغرات لدعم قرار المهندس المختص.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'precos-e-gratuito',
    blockId: 'planos_pagamentos',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Gratuito, Pro e Selo Avulso',
        question: 'O que é gratuito para sempre e quanto custam o Plano Pro e o Selo ISO 14021?',
        oneLineLaySummary:
          'Modelar localmente e assinar como convidado (Modelador, RL ou Auditor) é R$ 0; Free inclui 20 selos grátis, Pro custa R$ 49,00/mês com selos ilimitados e o avulso fixo é R$ 25,00/projeto.',
        detailedAnswer:
          'Você pode criar projetos locais ilimitados gratuitamente, salvar até 3 projetos na nuvem e emitir até 20 selos públicos grátis na conta Free. Modelador, Responsável Legal (RL) convidado e Auditor convidado pagam sempre R$ 0,00 para modelar, revisar ou assinar (padrão DocuSign). O Plano Pro custa R$ 49,00/mês (ou R$ 490,00/ano) já com selos públicos ISO 14021 ilimitados para equipes com até 50 projetos em nuvem. Quem preferir seguir no Free após os 20 selos grátis pode publicar projetos pontuais por R$ 25,00 fixo por projeto (pago uma única vez por quem publica). O Enterprise parte de R$ 499,00/mês sob proposta.',
      }),
      en: Object.freeze({
        shortTermLabel: 'Free, Pro & Per-Seal Pricing',
        question: 'What is free forever and how much do the Pro Plan and ISO 14021 Seal cost?',
        oneLineLaySummary:
          'Local modeling and invited signing (Modeler, RL, Auditor) are R$ 0; Free includes 20 free seals, Pro is R$ 49.00/mo with unlimited seals, and optional per-project seal is fixed R$ 25.00.',
        detailedAnswer:
          'Unlimited local projects, up to 3 cloud projects, and 20 public seals are free. Modelers and invited signers (Legal Responsible / Auditor) always pay R$ 0.00 to build, review, or sign. Pro is R$ 49.00/mo (or R$ 490.00/yr) with unlimited ISO 14021 public seals included. Free accounts past the 20-seal quota can optionally publish single projects for a fixed R$ 25.00 per project (paid once by the publisher), and Enterprise starts at R$ 499.00/mo under custom quote.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Gratis, Pro y Sello Individual',
        question: '¿Qué es gratis para siempre y cuánto cuestan el Plan Pro y el Sello ISO 14021?',
        oneLineLaySummary:
          'Modelar localmente y firmar como invitado (Modelador, RL o Auditor) cuesta R$ 0; Free incluye 20 sellos gratis, Pro cuesta R$ 49,00/mes con sellos ilimitados y el sello individual fijo es R$ 25,00.',
        detailedAnswer:
          'Proyectos locales ilimitados, hasta 3 proyectos en la nube y 20 sellos públicos son gratuitos. Modelador, RL invitado y Auditor invitado pagan siempre R$ 0,00. El Plan Pro cuesta R$ 49,00/mes (o R$ 490,00/año) con sellos públicos ISO 14021 ilimitados; tras la cuota gratuita en Free, publicar un proyecto puntual cuesta R$ 25,00 fijos por proyecto.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'المجاني وخطط Pro والختم',
        question: 'ما المتاح مجاناً وكم تبلغ تكلفة خطة Pro وختم ISO 14021؟',
        oneLineLaySummary:
          'النمذجة المحلية مجانية (والمنمذج معفى من رسوم الختم)، ويبدأ الختم من R$ 25.00 للمهندس المسؤول وخطة Pro بـ R$ 49.00 شهرياً.',
        detailedAnswer:
          'المشاريع المحلية غير المحدودة وحتى 3 مشاريع سحابية مجانية، ويُعفى المنمذج من رسوم الختم بينما تبدأ خطة Pro من R$ 49.00 شهرياً.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'pix-cartao-nfse',
    blockId: 'planos_pagamentos',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Pix, Cartão, Boleto e NFS-e',
        question: 'Quais meios de pagamento são aceitos e recebo Nota Fiscal (NFS-e)?',
        oneLineLaySummary:
          'Aceitamos Pix instantâneo, cartão e boleto pela conta PJ oficial, com emissão de NFS-e em 100% das compras.',
        detailedAnswer:
          'Os pagamentos são processados em ambiente criptografado em nome de ECBYTS LTDA (CNPJ 68.538.915/0001-99), aceitando Pix instantâneo, cartão de crédito e boleto bancário. Seu CPF ou CNPJ é informado diretamente na tela segura de pagamento para emissão de Nota Fiscal de Serviços Eletrônica (NFS-e) em 100% das compras.',
      }),
      en: Object.freeze({
        shortTermLabel: 'Pix, Card, Boleto & Tax Invoice',
        question: 'Which payment methods are accepted and do I receive an official tax invoice (NFS-e)?',
        oneLineLaySummary:
          'Instant Pix, card, and boleto via ECBYTS LTDA, with an electronic service tax invoice (NFS-e) issued on 100% of purchases.',
        detailedAnswer:
          'Payments run through encrypted checkout under ECBYTS LTDA (CNPJ 68.538.915/0001-99) supporting Pix, credit card, and boleto, with tax ID collection for automatic NFS-e issuance.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Pix, Tarjeta, Boleto y Factura',
        question: '¿Qué medios de pago se aceptan y recibo factura fiscal (NFS-e)?',
        oneLineLaySummary:
          'Aceptamos Pix instantáneo, tarjeta y boleto bajo ECBYTS LTDA, emitiendo factura electrónica NFS-e en el 100% de las compras.',
        detailedAnswer:
          'Los pagos se procesan de forma segura a nombre de ECBYTS LTDA (CNPJ 68.538.915/0001-99) con emisión garantizada de NFS-e.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'وسائل الدفع والفاتورة الضريبية',
        question: 'ما وسائل الدفع المتاحة وهل أحصل على فاتورة ضريبية رسمية (NFS-e)؟',
        oneLineLaySummary:
          'نقبل Pix الفوري والبطاقات البنكية وBoleto عبر شركة ECBYTS LTDA مع إصدار فاتورة ضريبية في 100% من المشتريات.',
        detailedAnswer:
          'تُعالج المدفوعات بأمان باسم ECBYTS LTDA مع إصدار فاتورة خدمات إلكترونية رسمية لكل عملية شراء.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'reembolso',
    blockId: 'planos_pagamentos',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Garantia 7 Dias e Cancelamento',
        question: 'Existe garantia de reembolso ou multa para cancelar assinatura?',
        oneLineLaySummary:
          'Você tem reembolso integral de 100% em até 7 dias corridos (CDC Art. 49) e pode cancelar planos a qualquer momento sem multa.',
        detailedAnswer:
          'Em respeito integral ao Código de Defesa do Consumidor (Lei 8.078/1990, Art. 49), qualquer compra online pode ser reembolsada em 100% dentro de 7 dias corridos. Fora desse prazo, assinaturas podem ser canceladas em 1 clique sem fidelidade ou multa, e seus arquivos .ecbt continuam 100% seus.',
      }),
      en: Object.freeze({
        shortTermLabel: '7-Day Refund & Zero Penalty',
        question: 'Is there a refund guarantee or cancellation penalty?',
        oneLineLaySummary:
          '100% full refund within 7 calendar days (Brazilian Consumer Code Art. 49) and penalty-free cancellation anytime.',
        detailedAnswer:
          'Every online purchase carries a 7-day 100% refund guarantee under CDC Art. 49, subscriptions cancel anytime with zero penalty, and your .ecbt exports remain yours forever.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Garantía de 7 Días sin Multa',
        question: '¿Existe garantía de reembolso o multa por cancelación?',
        oneLineLaySummary:
          'Reembolso íntegro del 100% en 7 días corridos (CDC Art. 49) y cancelación en cualquier momento sin multa.',
        detailedAnswer:
          'Toda compra cuenta con 7 días corridos de reembolso total y puedes cancelar tu suscripción cuando quieras sin penalidades ni retención de tus archivos .ecbt.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'ضمان الاسترداد 7 أيام',
        question: 'هل يوجد ضمان لاسترداد المبلغ أو غرامة عند إلغاء الاشتراك؟',
        oneLineLaySummary:
          'استرداد كامل بنسبة 100% خلال 7 أيام تقويمية وإلغاء الاشتراك في أي وقت دون أي غرامة.',
        detailedAnswer:
          'تخضع جميع المشتريات لضمان استرداد كامل خلال 7 أيام ويمكن إلغاء الاشتراك متى شئت مع الاحتفاظ الكامل بملفاتك.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'premios-80-15-5',
    blockId: 'premios_consultoria_suporte',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Prêmios 80% / 15% / 5% (Taxa 0%)',
        question: 'Como funcionam os Desafios Técnicos (/prize) com rateio 80% / 15% / 5% e taxa 0%?',
        oneLineLaySummary:
          '80% vai aos modeladores aprovados às cegas pelo RT, 15% aos autores de chaves .ecbt abertas reutilizadas e 5% a ONGs ambientais, com 0% de taxa da Ecbyts.',
        detailedAnswer:
          'Empresas publicam um desafio técnico congelando dados e regras. O firewall cego remove nomes e identidades antes da avaliação do Responsável Técnico, que julga apenas mérito físico e menor custo real sem bonificar resíduo inútil. Do prêmio bruto, 80% remunera modeladores aprovados, 15% remunera criadores de chaves .ecbt gratuitas usadas na solução e 5% apoia ONGs ambientais verificadas — sem comissão da plataforma.',
      }),
      en: Object.freeze({
        shortTermLabel: '80% / 15% / 5% Blind Prizes',
        question: 'How do Blind Technical Prizes (/prize) work with the 80% / 15% / 5% split and 0% fee?',
        oneLineLaySummary:
          '80% goes to blind-approved modelers, 15% to reused open-source .ecbt key authors, and 5% to environmental NGOs, with 0% Ecbyts fee.',
        detailedAnswer:
          'A blind firewall strips author identity before RT review so pure engineering merit wins, allocating 80% to modelers, 15% to open-source .ecbt contributors, and 5% to verified NGOs.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Premios Ciegos 80/15/5 (Tasa 0%)',
        question: '¿Cómo funcionan los Desafíos Técnicos (/prize) con reparto 80% / 15% / 5% y tasa 0%?',
        oneLineLaySummary:
          '80% para modeladores aprobados a ciegas por el RT, 15% para claves .ecbt abiertas reutilizadas y 5% para ONGs ambientales, con 0% de comisión.',
        detailedAnswer:
          'El firewall ciego oculta identidades ante el RT para premiar mérito técnico limpio sin cobrar comisión sobre el fondo del premio.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'جوائز 80/15/5 برسوم 0%',
        question: 'كيف تعمل التحديات التقنية (/prize) بتوزيع 80% / 15% / 5% ورسوم 0%؟',
        oneLineLaySummary:
          '80% للمنمذجين المعتمدين بتقييم أعمى، و15% لمطوري مفاتيح .ecbt المفتوحة، و5% للمنظمات البيئية دون عمولة للمنصة.',
        detailedAnswer:
          'تُخفى هوية المشاركين قبل مراجعة المهندس المسؤول لضمان الحياد الكامل وتوزيع الجائزة بدقة.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'consultoria-e-ia',
    blockId: 'premios_consultoria_suporte',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Consultoria 3D/4D e Formação IA',
        question: 'Como funcionam a Consultoria Ambiental 3D/4D e a Formação Corporativa em Agentes de IA?',
        oneLineLaySummary:
          'Estruturamos o Gêmeo Digital 3D/4D da sua área em dias ou semanas e treinamos equipes técnicas no programa executivo de 12 módulos em IA auditável.',
        detailedAnswer:
          'Em /consultoria atendemos empresas em duas frentes B2B com NFS-e PJ e confidencialidade contratual: (1) diagnóstico rápido (5 a 10 dias úteis) e implantação completa (3 a 6 semanas) de Gêmeos Digitais 3D/4D para áreas contaminadas, saneamento, barragens e indústria; e (2) Formação Corporativa em Engenharia de Agentes de IA (12 módulos práticos, 24 horas) focada em segurança, governança humana e protocolo MCP.',
      }),
      en: Object.freeze({
        shortTermLabel: '3D/4D Consulting & Corporate AI',
        question: 'How do 3D/4D Environmental Consulting and Corporate AI Agent Training work?',
        oneLineLaySummary:
          'We deploy tailored 3D/4D Digital Twins for industrial sites and train engineering teams through our 12-module Corporate AI program.',
        detailedAnswer:
          'At /consultoria we deliver rapid 3D diagnostics (5-10 business days), full twin rollouts (3-6 weeks), and a 24-hour, 12-module Corporate AI Engineering curriculum.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Consultoría 3D/4D y Formación IA',
        question: '¿Cómo funcionan la Consultoría Ambiental 3D/4D y la Formación Corporativa en IA?',
        oneLineLaySummary:
          'Implantamos Gemelos Digitales 3D/4D para operaciones reales y capacitamos equipos en el programa corporativo de 12 módulos de agentes de IA.',
        detailedAnswer:
          'En /consultoria ofrecemos diagnóstico 3D (5 a 10 días hábiles), implantación integral (3 a 6 semanas) y formación corporativa de 12 módulos (24 horas).',
      }),
      ar: Object.freeze({
        shortTermLabel: 'الاستشارات 3D/4D وتدريب الذكاء الاصطناعي',
        question: 'كيف تعمل الاستشارات البيئية 3D/4D وبرنامج تدريب وكلاء الذكاء الاصطناعي للمؤسسات؟',
        oneLineLaySummary:
          'ننفذ توائم رقمية 3D/4D للمواقع الصناعية وندرب الفرق الهندسية ضمن منهج مؤسسي من 12 وحدة عملية.',
        detailedAnswer:
          'نقدم في /consultoria تشخيصاً سريعاً وتنفيذاً متكاملاً للتوائم الرقمية إلى جانب برنامج تدريبي مؤسسي من 12 وحدة.',
      }),
    }),
  }),
  Object.freeze({
    anchorId: 'suporte-contato',
    blockId: 'premios_consultoria_suporte',
    localized: Object.freeze({
      pt: Object.freeze({
        shortTermLabel: 'Suporte e Encarregado LGPD',
        question: 'Como falar com o suporte técnico, comercial ou com o Encarregado de Dados (DPO)?',
        oneLineLaySummary:
          'Pelos e-mails oficiais suporte@ecbyts.com, consultoria@ecbyts.com, seguranca@ecbyts.com e DPO founder@ecbyts.com, ou pelo atendimento em /contato.',
        detailedAnswer:
          'A ECBYTS LTDA (CNPJ 68.538.915/0001-99, São Paulo-SP) atende dúvidas operacionais em suporte@ecbyts.com, projetos B2B em consultoria@ecbyts.com (e WhatsApp Comercial em /consultoria), relatos de segurança em seguranca@ecbyts.com e demandas de privacidade LGPD (Art. 41) diretamente com o Encarregado Calvin Stefan Iost em founder@ecbyts.com.',
      }),
      en: Object.freeze({
        shortTermLabel: 'Support & Data Protection Officer',
        question: 'How do I contact technical support, commercial advisory, or the DPO?',
        oneLineLaySummary:
          'Reach us at suporte@ecbyts.com, consultoria@ecbyts.com, seguranca@ecbyts.com, and DPO founder@ecbyts.com, or visit /contato.',
        detailedAnswer:
          'ECBYTS LTDA (CNPJ 68.538.915/0001-99, São Paulo, Brazil) provides support via suporte@ecbyts.com, B2B advisory at consultoria@ecbyts.com, security disclosure at seguranca@ecbyts.com, and LGPD DPO contact at founder@ecbyts.com.',
      }),
      es: Object.freeze({
        shortTermLabel: 'Soporte y Delegado de Datos',
        question: '¿Cómo contactar con soporte técnico, área comercial o el Delegado de Datos (DPO)?',
        oneLineLaySummary:
          'Escríbenos a suporte@ecbyts.com, consultoria@ecbyts.com, seguranca@ecbyts.com y DPO founder@ecbyts.com, o visita /contato.',
        detailedAnswer:
          'ECBYTS LTDA (CNPJ 68.538.915/0001-99, São Paulo, Brasil) atiende en suporte@ecbyts.com, consultoria@ecbyts.com y privacidad LGPD en founder@ecbyts.com.',
      }),
      ar: Object.freeze({
        shortTermLabel: 'الدعم ومسؤول حماية البيانات',
        question: 'كيف أتواصل مع الدعم الفني أو الاستشارات أو مسؤول حماية البيانات (DPO)؟',
        oneLineLaySummary:
          'عبر البريد الرسمي suporte@ecbyts.com وconsultoria@ecbyts.com وfounder@ecbyts.com أو صفحة /contato.',
        detailedAnswer:
          'تستقبل شركة ECBYTS LTDA استفسارات الدعم والمشاريع والخصوصية عبر قنواتها الرسمية الموضحة في /contato.',
      }),
    }),
  }),
]);

const FAQ_BY_ANCHOR: ReadonlyMap<string, CanonicalFaqEntry> = new Map(
  CANONICAL_FAQ_ENTRIES.map((entry) => [entry.anchorId, entry]),
);

export const TERM_ALIAS_TO_FAQ_ANCHOR: Readonly<Record<string, CanonicalFaqAnchorId>> = Object.freeze({
  'open-source-sigilo': 'open-source-sigilo',
  agpl_sigilo: 'open-source-sigilo',
  'onde-ficam-dados': 'onde-ficam-dados',
  'quando-algo-fica-publico': 'quando-algo-fica-publico',
  'lgpd-seguranca': 'lgpd-seguranca',
  'casca-vs-enterprise': 'casca-vs-enterprise',
  'gemeo-digital': 'gemeo-digital',
  'chave-ecbt': 'chave-ecbt',
  multd: 'chave-ecbt',
  'dre-ambiental': 'dre-ambiental',
  ecbt_score: 'dre-ambiental',
  'integridade-eis': 'integridade-eis',
  eis_score: 'integridade-eis',
  'zona-de-sombra': 'zona-de-sombra',
  logical_shadow: 'zona-de-sombra',
  plume_well: 'zona-de-sombra',
  'krigagem-3d': 'krigagem-3d',
  merkle_uncertainty: 'hash-sha256',
  censored_lq: 'vp-vi-cma',
  'vp-vi-cma': 'vp-vi-cma',
  vi_vp: 'vp-vi-cma',
  vr_cma: 'vp-vi-cma',
  conama_cetesb: 'vp-vi-cma',
  preset: 'preset',
  gut: 'gut',
  gut_progress: 'gut',
  'selo-iso-14021': 'selo-iso-14021',
  iso14021_seal: 'selo-iso-14021',
  'hash-sha256': 'hash-sha256',
  sha256: 'hash-sha256',
  'matriz-raci': 'matriz-raci',
  matriz_raci: 'matriz-raci',
  raci: 'matriz-raci',
  'prova-matematica': 'prova-matematica',
  lean4: 'prova-matematica',
  'precos-e-gratuito': 'precos-e-gratuito',
  'pix-cartao-nfse': 'pix-cartao-nfse',
  'reembolso': 'reembolso',
  'premios-80-15-5': 'premios-80-15-5',
  prize_split: 'premios-80-15-5',
  'consultoria-e-ia': 'consultoria-e-ia',
  'suporte-contato': 'suporte-contato',
});

export function resolveFaqEntryByTermOrAnchor(rawId: string): CanonicalFaqEntry {
  const cleaned = rawId.trim().replace(/^#+/, '').toLowerCase();
  const mapped = TERM_ALIAS_TO_FAQ_ANCHOR[cleaned] ?? (cleaned as CanonicalFaqAnchorId);
  return FAQ_BY_ANCHOR.get(mapped) ?? CANONICAL_FAQ_ENTRIES[0]!;
}

export function buildFaqAnchorHref(
  rawId: string,
  locale: PublicLocale = DEFAULT_PUBLIC_LOCALE,
): string {
  const entry = resolveFaqEntryByTermOrAnchor(rawId);
  const prefix = locale === DEFAULT_PUBLIC_LOCALE ? '' : `/${locale}`;
  return `${prefix}/faq#${entry.anchorId}`;
}

export const CONFIDENTIAL_OPEN_SOURCE_TRUST_COPY: Readonly<
  Record<PublicLocaleFamily, { readonly badgeText: string; readonly ctaLabel: string }>
> = Object.freeze({
  pt: Object.freeze({
    badgeText: 'Software aberto, seus dados 100% sigilosos',
    ctaLabel: 'Entenda no FAQ',
  }),
  en: Object.freeze({
    badgeText: 'Open-source software, your data 100% confidential',
    ctaLabel: 'Read in FAQ',
  }),
  es: Object.freeze({
    badgeText: 'Software abierto, tus datos 100% confidenciales',
    ctaLabel: 'Ver en el FAQ',
  }),
  ar: Object.freeze({
    badgeText: 'برمجيات مفتوحة المصدر وبياناتك سرية 100%',
    ctaLabel: 'اقرأ في الأسئلة الشائعة',
  }),
});

export function renderPublicFaqTrustBadgeHtml(locale: PublicLocale = DEFAULT_PUBLIC_LOCALE): string {
  const family = PUBLIC_LOCALE_PROFILES[normalizePublicLocale(locale)].family;
  const copy = CONFIDENTIAL_OPEN_SOURCE_TRUST_COPY[family];
  const href = buildFaqAnchorHref('open-source-sigilo', locale);
  const lockSvg =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  return `<a class="faq-confidential-badge" data-ecbyts-trust-badge="open-source-confidential" href="${escapeHtml(href)}">${lockSvg}<span>${escapeHtml(copy.badgeText)} &rarr; <strong>${escapeHtml(copy.ctaLabel)}</strong></span></a>`;
}

export function renderPublicFaqTermLinkHtml(
  termOrAnchorId: string,
  visibleLabel?: string,
  locale: PublicLocale = DEFAULT_PUBLIC_LOCALE,
): string {
  const resolvedLocale = normalizePublicLocale(locale);
  const family = PUBLIC_LOCALE_PROFILES[resolvedLocale].family;
  const entry = resolveFaqEntryByTermOrAnchor(termOrAnchorId);
  const loc = entry.localized[family];
  const label = visibleLabel ?? loc.shortTermLabel;
  const href = buildFaqAnchorHref(entry.anchorId, resolvedLocale);
  return `<a class="faq-term-link" data-ecbyts-faq-link="${escapeHtml(entry.anchorId)}" href="${escapeHtml(href)}" title="${escapeHtml(loc.oneLineLaySummary)}">${escapeHtml(label)}<span class="faq-term-qmark" aria-hidden="true">?</span></a>`;
}

function normalizeSearchToken(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function searchCanonicalFaqEntries(
  query: string,
  locale: PublicLocale = DEFAULT_PUBLIC_LOCALE,
): readonly CanonicalFaqEntry[] {
  const q = normalizeSearchToken(query);
  if (q.length === 0) return CANONICAL_FAQ_ENTRIES;
  const family = PUBLIC_LOCALE_PROFILES[normalizePublicLocale(locale)].family;
  return CANONICAL_FAQ_ENTRIES.filter((entry) => {
    const loc = entry.localized[family];
    const hay = normalizeSearchToken(
      `${entry.anchorId} ${loc.shortTermLabel} ${loc.question} ${loc.oneLineLaySummary} ${loc.detailedAnswer}`,
    );
    return hay.includes(q);
  });
}

export function buildFaqPageJsonLd(
  origin: string = DEFAULT_PUBLIC_ORIGIN,
  locale: PublicLocale = DEFAULT_PUBLIC_LOCALE,
): Record<string, unknown> {
  const safeOrigin = normalizeBaseOrigin(origin);
  const resolvedLocale = normalizePublicLocale(locale);
  const family = PUBLIC_LOCALE_PROFILES[resolvedLocale].family;
  const prefix = resolvedLocale === DEFAULT_PUBLIC_LOCALE ? '' : `/${resolvedLocale}`;
  const canonicalUrl = `${safeOrigin}${prefix}/faq`;

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    url: canonicalUrl,
    inLanguage: resolvedLocale,
    mainEntity: CANONICAL_FAQ_ENTRIES.map((entry) => {
      const loc = entry.localized[family];
      return {
        '@type': 'Question',
         '@id': `${canonicalUrl}#${entry.anchorId}`,
        name: loc.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `${loc.oneLineLaySummary} ${loc.detailedAnswer}`,
        },
      };
    }),
  };
}

interface FaqUiChrome {
  readonly pageTitle: string;
  readonly pageDescription: string;
  readonly badge: string;
  readonly h1: string;
  readonly lead: string;
  readonly analogyCalloutTitle: string;
  readonly analogyCalloutBody: string;
  readonly searchPlaceholder: string;
  readonly searchButton: string;
  readonly allBlocksLabel: string;
  readonly openStudioCta: string;
  readonly pricingCta: string;
  readonly summaryPrefix: string;
  readonly navProduct3d: string;
  readonly navLibrary: string;
  readonly navPricing: string;
  readonly navConsulting: string;
  readonly navSignIn: string;
  readonly footerVersionLabel: string;
}

const FAQ_UI_BY_FAMILY: Readonly<Record<PublicLocaleFamily, FaqUiChrome>> = Object.freeze({
  pt: Object.freeze({
    pageTitle: 'Perguntas Frequentes (FAQ) e Glossário para Leigos — Sigilo & Gêmeo Digital 3D | Ecbyts',
    pageDescription:
      'Tire suas dúvidas em linguagem clara: por que o código aberto AGPL-3.0 é apenas a casca enquanto seus dados ficam 100% sigilosos, o que significam os termos do mapa 3D, Selo ISO 14021, preços e suporte.',
    badge: 'FAQ & Glossário em Linguagem Clara • Dados 100% Sigilosos',
    h1: 'Perguntas Frequentes (FAQ) e Guia Rápido para Leigos',
    lead: 'Explicações diretas, sem juridiquês nem jargão escondido, sobre privacidade dos seus projetos, funcionamento do Gêmeo Digital 3D, responsabilidades técnicas e planos.',
    analogyCalloutTitle: 'Resumo em 10 segundos: Casca Aberta vs. Conteúdo 100% Sigiloso',
    analogyCalloutBody:
      'O código aberto (AGPL-3.0-only) da Ecbyts abrange apenas a casca do software — o caderno em branco e as réguas matemáticas — para qualquer auditor comprovar que não há caixa-preta. Os seus dados, coordenadas, planilhas e valores são o conteúdo escrito dentro do caderno: permanecem 100% privados e sigilosos sob seu controle, igual ao LibreOffice, Firefox ou Linux.',
    searchPlaceholder: 'Buscar dúvida ou termo (ex.: sigilo, sombra lógica, ISO 14021, Pix, RACI)...',
    searchButton: 'Filtrar',
    allBlocksLabel: 'Índice Rápido por Tema',
    openStudioCta: 'Abrir Gêmeo Digital 3D Grátis',
    pricingCta: 'Ver Planos e Selo Avulso',
    summaryPrefix: 'Em 1 frase:',
    navProduct3d: 'Produto 3D',
    navLibrary: 'Biblioteca 3D',
    navPricing: 'Preços',
    navConsulting: 'Consultoria',
    navSignIn: 'Entrar',
    footerVersionLabel: 'Versão',
  }),
  en: Object.freeze({
    pageTitle: 'Frequently Asked Questions (FAQ) & Plain-Language Glossary — Data Confidentiality | Ecbyts',
    pageDescription:
      'Plain-language answers on why open-source AGPL-3.0 covers only the software shell while your project data stays 100% private, plus 3D Digital Twin terms, ISO 14021 seals, and pricing.',
    badge: 'Plain-Language FAQ & Glossary • 100% Confidential Data',
    h1: 'Frequently Asked Questions (FAQ) & Plain-Language Guide',
    lead: 'Clear, jargon-free answers about project privacy, how the 3D Digital Twin works, engineering accountability, and transparent plans.',
    analogyCalloutTitle: '10-Second Summary: Open Shell vs. 100% Private Content',
    analogyCalloutBody:
      'Ecbyts open-source code (AGPL-3.0-only) covers strictly the software shell — the blank notebook and transparent rulers — so auditors verify there are zero black boxes. Your spreadsheets, coordinates, and project numbers are the content written inside: 100% confidential and private, just like LibreOffice, Firefox, or Linux.',
    searchPlaceholder: 'Search question or term (e.g., confidentiality, shadow, ISO 14021, RACI)...',
    searchButton: 'Filter',
    allBlocksLabel: 'Quick Topic Index',
    openStudioCta: 'Open Free 3D Studio',
    pricingCta: 'View Plans & Seal Pricing',
    summaryPrefix: 'In 1 sentence:',
    navProduct3d: '3D Product',
    navLibrary: '3D Library',
    navPricing: 'Pricing',
    navConsulting: 'Consulting',
    navSignIn: 'Sign in',
    footerVersionLabel: 'Version',
  }),
  es: Object.freeze({
    pageTitle: 'Preguntas Frecuentes (FAQ) y Glosario Claro — Confidencialidad y Gemelo 3D | Ecbyts',
    pageDescription:
      'Respuestas claras: por qué el código abierto AGPL-3.0 es solo la cáscara del software mientras tus datos permanecen 100% confidenciales, glosario 3D, Sello ISO 14021 y precios.',
    badge: 'FAQ y Glosario en Lenguaje Claro • Datos 100% Confidenciales',
    h1: 'Preguntas Frecuentes (FAQ) y Guía Clara',
    lead: 'Explicaciones directas sobre el secreto de tus datos, el Gemelo Digital 3D, responsabilidades técnicas y planes.',
    analogyCalloutTitle: 'Resumen en 10 segundos: Cáscara Abierta vs. Contenido 100% Confidencial',
    analogyCalloutBody:
      'El código abierto (AGPL-3.0-only) abarca únicamente la cáscara del programa — el cuaderno y las reglas matemáticas — para auditar que no existen cajas negras. Tus planillas, coordenadas y costos son el contenido: permanecen 100% confidenciales y privados, igual que en LibreOffice, Firefox o Linux.',
    searchPlaceholder: 'Buscar pregunta o término (ej.: confidencialidad, sombra, ISO 14021, RACI)...',
    searchButton: 'Filtrar',
    allBlocksLabel: 'Índice Rápido por Tema',
    openStudioCta: 'Abrir Estudio 3D Gratis',
    pricingCta: 'Ver Planes y Sello',
    summaryPrefix: 'En 1 frase:',
    navProduct3d: 'Producto 3D',
    navLibrary: 'Biblioteca 3D',
    navPricing: 'Precios',
    navConsulting: 'Consultoría',
    navSignIn: 'Entrar',
    footerVersionLabel: 'Versión',
  }),
  ar: Object.freeze({
    pageTitle: 'الأسئلة الشائعة والدليل المبسط — سرية البيانات والتوأم الرقمي 3D | Ecbyts',
    pageDescription:
      'إجابات واضحة حول بقاء بياناتك سرية بنسبة 100% بينما يقتصر المصدر المفتوح على هيكل البرنامج فقط، مع شرح مصطلحات الخريطة 3D والأسعار.',
    badge: 'الأسئلة الشائعة بلغة مبسطة • سرية بيانات 100%',
    h1: 'الأسئلة الشائعة والدليل المبسط لغير المختصين',
    lead: 'إجابات مباشرة حول خصوصية مشاريعك وعمل التوأم الرقمي ثلاثي الأبعاد والمسؤولية الهندسية والخطط.',
    analogyCalloutTitle: 'ملخص سريع: قالب برمجي مفتوح ومحتوى سري 100%',
    analogyCalloutBody:
      'تغطي رخصة AGPL-3.0-only قالب البرنامج ومعادلاته فقط لضمان الشفافية الكاملة دون صناديق سوداء، أما جداولك وإحداثياتك وبياناتك فهي المحتوى الخاص بك وتبقى سرية تماماً مثل LibreOffice وFirefox وLinux.',
    searchPlaceholder: 'ابحث عن سؤال أو مصطلح...',
    searchButton: 'تصفية',
    allBlocksLabel: 'فهرس الموضوعات',
    openStudioCta: 'افتح الاستوديو 3D مجاناً',
    pricingCta: 'عرض الخطط والأسعار',
    summaryPrefix: 'باختصار:',
    navProduct3d: 'المنتج ثلاثي الأبعاد',
    navLibrary: 'المكتبة',
    navPricing: 'الأسعار',
    navConsulting: 'الاستشارات',
    navSignIn: 'دخول',
    footerVersionLabel: 'الإصدار',
  }),
});

const FAQ_INLINE_CSS = (`${ECBYTS_SELF_HOSTED_FONT_FACES_CSS}` + `
:root{--bg:#f4f7fa;--surface:#ffffff;--surface-alt:#edf3f8;--ink:#13202c;--muted:#4c5d6e;--border:#cbd8e6;--accent:#184791;--accent-strong:#0d8a96;--ok-bg:#e8f8f2;--ok-border:#188863;--ok-ink:#0b5239;--radius:14px}
@media (prefers-color-scheme: dark){:root{--bg:#0b1218;--surface:#121b24;--surface-alt:#182430;--ink:#eef6f8;--muted:#b5c9d7;--border:#253646;--accent:#5ac8c8;--accent-strong:#4ad6a5;--ok-bg:#0f2922;--ok-border:#25a97e;--ok-ink:#9ef0d2}}
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth;background:var(--bg);color:var(--ink)}
body{margin:0;font-family:${ECBYTS_BRAND_FONTS.body};line-height:1.6;background:var(--bg);color:var(--ink)}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
.wrap{max-width:1080px;margin-inline:auto;padding-inline:20px}
.site-header{position:sticky;top:0;z-index:20;background:var(--surface);border-bottom:1px solid var(--border)}
.header-inner{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:64px;flex-wrap:wrap;padding-block:8px}
.brand{display:inline-flex;align-items:center;gap:9px;font-family:${ECBYTS_BRAND_FONTS.display};font-weight:700;font-size:1.2rem;color:var(--ink);text-decoration:none}
.nav-list{list-style:none;margin:0;padding:0;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.nav-list a{display:inline-flex;padding:6px 12px;border-radius:999px;color:var(--muted);font-size:.9rem;font-weight:600;text-decoration:none}
.nav-list a:hover{background:var(--surface-alt);color:var(--ink)}
.nav-list a.nav-cta-pill{background:var(--accent);color:#fff;font-weight:700}
@media (prefers-color-scheme: dark){.nav-list a.nav-cta-pill{color:#072024}}
.hero{margin-top:26px;padding:28px;border-radius:var(--radius);background:var(--surface);border:1px solid var(--border)}
.badge{display:inline-flex;padding:4px 12px;border-radius:999px;background:var(--ok-bg);border:1px solid var(--ok-border);color:var(--ok-ink);font-size:.82rem;font-weight:700}
h1{margin:12px 0 10px;font-family:${ECBYTS_BRAND_FONTS.display};font-size:clamp(1.65rem,3.2vw,2.35rem);line-height:1.18}
.lead{margin:0 0 18px;color:var(--muted);max-width:70ch}
.callout-shell{margin:18px 0;padding:18px 20px;border-radius:12px;background:var(--ok-bg);border:1.5px solid var(--ok-border);color:var(--ok-ink)}
.callout-shell h2{margin:0 0 6px;font-size:1.06rem;font-family:${ECBYTS_BRAND_FONTS.display}}
.callout-shell p{margin:0;font-size:.95rem}
.cta-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.btn{display:inline-flex;align-items:center;padding:10px 16px;border-radius:10px;font-weight:700;font-size:.92rem;border:1px solid var(--border);background:var(--surface-alt);color:var(--ink);text-decoration:none;cursor:pointer}
.btn-primary{background:var(--accent);color:#fff;border-color:transparent}
@media (prefers-color-scheme: dark){.btn-primary{color:#072024}}
.search-bar{margin-top:20px;display:flex;gap:10px;flex-wrap:wrap}
.search-input{flex:1 1 280px;padding:11px 14px;border-radius:10px;border:1px solid var(--border);background:var(--surface);color:var(--ink);font:inherit}
.topic-nav{margin:22px 0;display:flex;flex-wrap:wrap;gap:8px}
.topic-pill{display:inline-flex;padding:6px 12px;border-radius:999px;background:var(--surface);border:1px solid var(--border);color:var(--ink);font-size:.85rem;font-weight:600}
.faq-block{margin-top:28px;padding:24px;border-radius:var(--radius);background:var(--surface);border:1px solid var(--border)}
.faq-block-featured{border:2px solid var(--ok-border)}
.faq-block h2{margin:0 0 6px;font-family:${ECBYTS_BRAND_FONTS.display};font-size:1.3rem}
.faq-block-sub{margin:0 0 16px;color:var(--muted);font-size:.93rem}
.faq-item{padding:16px 0;border-top:1px solid var(--border);scroll-margin-top:84px}
.faq-item:first-of-type{border-top:none;padding-top:4px}
.faq-item:target{background:var(--surface-alt);padding-inline:12px;border-radius:10px}
.faq-item-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}
.faq-item h3{margin:0;font-size:1.05rem;font-family:${ECBYTS_BRAND_FONTS.display}}
.faq-anchor-pill{font-family:${ECBYTS_BRAND_FONTS.mono};font-size:.76rem;color:var(--muted)}
.faq-one-line{margin:8px 0;padding:8px 12px;border-radius:8px;background:var(--surface-alt);font-weight:600;font-size:.92rem}
.faq-detail{margin:8px 0 0;color:var(--muted);font-size:.94rem}
.faq-hidden{display:none}
.site-footer{margin-top:40px;padding:28px 0 36px;border-top:1px solid var(--border);background:var(--surface);color:var(--muted);font-size:.86rem}
.footer-links{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:12px}
.ver-pill{display:inline-flex;padding:2px 8px;border-radius:999px;border:1px solid var(--border);font-family:${ECBYTS_BRAND_FONTS.mono};font-size:.75rem}
`).replace(/\n\s*/g, '').replace(/\s*([{};,])\s*/g, '$1').replace(/;\}/g, '}').trim();

const FAQ_PROGRESSIVE_FILTER_SCRIPT = `document.addEventListener('DOMContentLoaded',function(){var input=document.getElementById('faq-instant-search');var items=Array.prototype.slice.call(document.querySelectorAll('[data-ecbyts-faq-item]'));var blocks=Array.prototype.slice.call(document.querySelectorAll('[data-ecbyts-faq-block]'));if(!input||!items.length){return;}function norm(s){return String(s||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().trim();}function apply(){var q=norm(input.value);for(var i=0;i<items.length;i++){var el=items[i];var hay=norm(el.textContent+' '+el.getAttribute('id'));if(!q||hay.indexOf(q)!==-1){el.classList.remove('faq-hidden');}else{el.classList.add('faq-hidden');}}for(var b=0;b<blocks.length;b++){var blk=blocks[b];var vis=blk.querySelectorAll('[data-ecbyts-faq-item]:not(.faq-hidden)').length;if(vis>0){blk.classList.remove('faq-hidden');}else{blk.classList.add('faq-hidden');}}}input.addEventListener('input',apply);});`;

export interface RenderFaqPageOptions {
  readonly origin?: string;
  readonly locale?: PublicLocale;
  readonly filterQuery?: string;
}

export function renderFaqPageHtml(options?: RenderFaqPageOptions): string {
  const safeOrigin = normalizeBaseOrigin(options?.origin ?? DEFAULT_PUBLIC_ORIGIN);
  const resolvedLocale = normalizePublicLocale(options?.locale ?? DEFAULT_PUBLIC_LOCALE);
  const profile = PUBLIC_LOCALE_PROFILES[resolvedLocale];
  const family = profile.family;
  const ui = FAQ_UI_BY_FAMILY[family];
  const prefix = resolvedLocale === DEFAULT_PUBLIC_LOCALE ? '' : `/${resolvedLocale}`;
  const canonicalUrl = `${safeOrigin}${prefix}/faq`;
  const rawQuery = options?.filterQuery?.trim() ?? '';
  const matchedEntries = searchCanonicalFaqEntries(rawQuery, resolvedLocale);
  const matchedSet = new Set(matchedEntries.map((e) => e.anchorId));

  const isEnglishFallbackLocale = family === 'en' && resolvedLocale !== 'en-US';
  const faqRobots = isEnglishFallbackLocale || rawQuery.length > 0 ? 'noindex, follow' : 'index, follow';

  const hreflangTags =
    faqRobots === 'index, follow'
      ? [
          ...CORE_TRANSLATED_LOCALES.map((loc) => {
            const href = loc === DEFAULT_PUBLIC_LOCALE ? `${safeOrigin}/faq` : `${safeOrigin}/${loc}/faq`;
            return `<link rel="alternate" hreflang="${escapeHtml(loc)}" href="${escapeHtml(href)}" />`;
          }),
          `<link rel="alternate" hreflang="x-default" href="${escapeHtml(`${safeOrigin}/faq`)}" />`,
        ].join('')
      : '';

  const ogImageUrl = `${safeOrigin}${DEFAULT_PUBLIC_OG_IMAGE_PATH}`;
  const signUpLabel =
    family === 'pt'
      ? 'Criar Conta Grátis'
      : family === 'es'
        ? 'Crear Cuenta Gratis'
        : family === 'ar'
          ? 'إنشاء حساب مجاني'
          : 'Create Free Account';
  const conamaToolLabel =
    family === 'pt'
      ? 'Conferidor CONAMA'
      : family === 'es'
        ? 'Verificador CONAMA'
        : 'CONAMA Checker';

  const jsonLd = safeSerializeJsonLd(buildFaqPageJsonLd(safeOrigin, resolvedLocale));

  const topicNavHtml = FAQ_BLOCKS_CATALOG.map(
    (blk) =>
      `<a class="topic-pill" href="#bloco-${escapeHtml(blk.blockId)}">${escapeHtml(blk.titleByFamily[family])}</a>`,
  ).join('');

  const blocksHtml = FAQ_BLOCKS_CATALOG.map((blk) => {
    const entries = CANONICAL_FAQ_ENTRIES.filter(
      (entry) => entry.blockId === blk.blockId && matchedSet.has(entry.anchorId),
    );
    if (entries.length === 0) return '';
    const blockClass = blk.featuredTop ? 'faq-block faq-block-featured' : 'faq-block';
    const itemsHtml = entries
      .map((entry) => {
        const loc = entry.localized[family];
        return [
          `<article id="${escapeHtml(entry.anchorId)}" class="faq-item" data-ecbyts-faq-item="${escapeHtml(entry.anchorId)}">`,
          `<div class="faq-item-head">`,
          `<h3>${escapeHtml(loc.question)}</h3>`,
          `<a class="faq-anchor-pill" href="#${escapeHtml(entry.anchorId)}">#${escapeHtml(entry.anchorId)}</a>`,
          `</div>`,
          `<p class="faq-one-line"><strong>${escapeHtml(ui.summaryPrefix)}</strong> ${escapeHtml(loc.oneLineLaySummary)}</p>`,
          `<p class="faq-detail">${escapeHtml(loc.detailedAnswer)}</p>`,
          `</article>`,
        ].join('');
      })
      .join('');

    return [
      `<section id="bloco-${escapeHtml(blk.blockId)}" class="${blockClass}" data-ecbyts-faq-block="${escapeHtml(blk.blockId)}">`,
      `<h2>${escapeHtml(blk.titleByFamily[family])}</h2>`,
      `<p class="faq-block-sub">${escapeHtml(blk.subtitleByFamily[family])}</p>`,
      itemsHtml,
      `</section>`,
    ].join('');
  }).join('');

  const footerRequiredLinks = [
    ['/ferramentas/conama-420-cetesb', 'Conferidor CONAMA 420'],
    ['/ferramentas/inventario-gee-iso-14064', 'Calculadora GEE ISO 14064-1'],
    ['/app?view=channels', 'Canais Públicos'],
    ['/app?view=etl', 'ETL e Dados'],
    ['/app?view=reports', 'Relatórios e DRE'],
    ['/app?view=marketplace', 'Marketplace'],
    ['/app?view=prizes', 'Prêmios (/app)'],
    ['/prize', 'Prêmios (/prize)'],
    ['/verify-stamp', 'Verificar Selo'],
    ['/docs', 'Docs'],
    ['/references', 'Referências'],
    ['/api-docs', 'API & MCP'],
    ['/news', 'Notícias'],
    ['/pricing', 'Preços'],
    ['/consultoria', 'Consultoria'],
    ['/privacy', 'Privacidade LGPD'],
    ['/terms', 'Termos AGPL-3.0'],
    ['/llms.txt', 'llms.txt'],
    ['/.well-known/agent-card.json', 'Agent Card'],
  ]
    .map(([href, label]) => `<a href="${escapeHtml(href!)}">${escapeHtml(label!)}</a>`)
    .join('');

  return [
    '<!doctype html>',
    `<html lang="${escapeHtml(resolvedLocale)}" dir="${escapeHtml(profile.dir)}">`,
    '<head>',
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    `<meta name="ecbyts-version" content="${escapeHtml(ECBYTS_SYSTEM_VERSION)}" />`,
    '<meta name="ecbyts-build-hash" content="b55b31d" />',
    '<meta name="ecbyts-release-class" content="R0" />',
    `<link rel="icon" type="image/svg+xml" href="${escapeHtml(buildEcbytsFaviconDataUri('faq-fav'))}" />`,
    `<title>${escapeHtml(ui.pageTitle)}</title>`,
    `<meta name="description" content="${escapeHtml(ui.pageDescription)}" />`,
    `<meta name="robots" content="${faqRobots}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    ...(hreflangTags ? [hreflangTags] : []),
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="Ecbyts" />',
    `<meta property="og:title" content="${escapeHtml(ui.pageTitle)}" />`,
    `<meta property="og:description" content="${escapeHtml(ui.pageDescription)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:locale" content="${escapeHtml(profile.ogLocale)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    '<meta property="og:image:type" content="image/png" />',
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escapeHtml(ui.pageTitle)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(ui.pageDescription)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
    `<script type="application/ld+json">${jsonLd}</script>`,
    `<style>${FAQ_INLINE_CSS}</style>`,
    '</head>',
    `<body data-ecbyts-surface="faq" data-ecbyts-locale="${escapeHtml(resolvedLocale)}" data-ecbyts-dir="${escapeHtml(profile.dir)}">`,
    '<header class="site-header">',
    '<div class="wrap header-inner">',
    `<a class="brand" href="${escapeHtml(prefix || '/')}">${renderEcbytsDropletSvg({ size: 28, idPrefix: 'faq-brand-drop', decorative: true })}<span>${escapeHtml(ECBYTS_BRAND_NAME)}</span></a>`,
    '<nav aria-label="Navegação principal">',
    '<ul class="nav-list">',
    `<li><a href="/app">${escapeHtml(ui.navProduct3d)}</a></li>`,
    `<li><a href="/ferramentas/conama-420-cetesb">${escapeHtml(conamaToolLabel)}</a></li>`,
    `<li><a href="/library">${escapeHtml(ui.navLibrary)}</a></li>`,
    `<li><a href="/pricing">${escapeHtml(ui.navPricing)}</a></li>`,
    `<li><a href="/consultoria">${escapeHtml(ui.navConsulting)}</a></li>`,
    `<li><a href="/app?auth=login">${escapeHtml(ui.navSignIn)}</a></li>`,
    `<li><a class="nav-cta-pill" href="/app?auth=register">${escapeHtml(signUpLabel)}</a></li>`,
    '</ul>',
    '</nav>',
    '</div>',
    '</header>',
    '<main id="main-content" class="wrap">',
    '<section class="hero">',
    `<span class="badge">${escapeHtml(ui.badge)}</span>`,
    `<h1>${escapeHtml(ui.h1)}</h1>`,
    `<p class="lead">${escapeHtml(ui.lead)}</p>`,
    '<div class="callout-shell" data-ecbyts-faq-callout="shell-vs-content">',
    `<h2>${escapeHtml(ui.analogyCalloutTitle)}</h2>`,
    `<p>${escapeHtml(ui.analogyCalloutBody)}</p>`,
    '</div>',
    '<form class="search-bar" method="get" action="/faq" role="search">',
    `<input id="faq-instant-search" class="search-input" type="search" name="q" value="${escapeHtml(rawQuery)}" placeholder="${escapeHtml(ui.searchPlaceholder)}" aria-label="${escapeHtml(ui.searchPlaceholder)}" />`,
    `<button class="btn" type="submit">${escapeHtml(ui.searchButton)}</button>`,
    '</form>',
    '<div class="cta-row">',
    `<a class="btn btn-primary" href="/app">${escapeHtml(ui.openStudioCta)}</a>`,
    `<a class="btn" href="/pricing">${escapeHtml(ui.pricingCta)}</a>`,
    '</div>',
    '</section>',
    `<nav class="topic-nav" aria-label="${escapeHtml(ui.allBlocksLabel)}">${topicNavHtml}</nav>`,
    blocksHtml,
    '</main>',
    '<footer class="site-footer">',
    '<div class="wrap">',
    `<div class="footer-links">${footerRequiredLinks}</div>`,
    `<div>ECBYTS LTDA · CNPJ 68.538.915/0001-99 (Decreto 7.962/2013) · São Paulo-SP · Encarregado LGPD (DPO, Art. 41): Calvin Stefan Iost (founder@ecbyts.com) · <span class="ver-pill" data-ecbyts-version-pill="${escapeHtml(ECBYTS_SYSTEM_VERSION)}">${escapeHtml(ui.footerVersionLabel)} v${escapeHtml(ECBYTS_SYSTEM_VERSION)}</span></div>`,
    '</div>',
    '</footer>',
    `<script>${FAQ_PROGRESSIVE_FILTER_SCRIPT}</script>`,
    '</body>',
    '</html>',
  ].join('\n');
}
