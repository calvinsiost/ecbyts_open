// AGPL-3.0-only - Lazy-loaded Corporate AI Agent Engineering Program (12 Modules) & Technical Consulting Intake Panel.

import { useEffect, useState } from 'preact/hooks';
import type { SupportedLocale, VerticalDomainId } from '../contracts/types.ts';
import { t } from '../i18n/bootCore.ts';
import {
  captureAndReadMarketingAttributionFromSearch,
  readCsrfCookieToken,
  resolveCheckoutReturnBannerFromSearch,
} from './localPersistenceClient.ts';
import { trackGoogleAdsConversion } from '../domain/googleAdsConsentAndSeoEngine.ts';

export interface CatalogConsultingPanelProps {
  readonly locale: SupportedLocale;
  readonly vertical: VerticalDomainId;
  readonly authToken?: string | null;
  readonly onRequestLogin?: () => void;
}

const AI_COURSE_MODULES = [
  { code: '01', title: 'O modelo não é o agente', desc: 'Inferência de linguagem vs. sistema engenheirado com observação, ferramentas e verificação.' },
  { code: '02', title: 'Ambiente operacional (Harness): o espaço', desc: 'Contratos de ferramentas, orçamento de contexto, isolamento de arquivos e guardas operacionais.' },
  { code: '03', title: 'Ciclos (Loops): o tempo', desc: 'Ciclos de percepção-ação-verificação, critérios explícitos de parada e recuperação de falhas.' },
  { code: '04', title: 'Grafos: a estrutura', desc: 'Pipelines determinísticos multi-etapas, paralelismo entre subagentes e aprovação humana.' },
  { code: '05', title: 'Ambiente vs. ciclo vs. grafo', desc: 'Critérios objetivos de arquitetura para escolher entre ambiente, laço autônomo e grafo fixo.' },
  { code: '06', title: 'Claude Code, Codex, Antigravity, Kimi e DSH', desc: 'Configuração real de regras, skills, subagentes e revisão nas 5 ferramentas da equipe.' },
  { code: '07', title: 'Prática guiada: IssueBot em 5 etapas', desc: 'Construção guiada de um agente que tria issues, edita código, roda testes e abre revisão.' },
  { code: '08', title: 'Catálogo de falhas', desc: 'Deriva de contexto, loop estagnado, chamada inválida e falso verde · como cortá-los na raiz.' },
  { code: '09', title: 'Avaliações para o ambiente', desc: 'Suítes reproduzíveis de avaliação ponta a ponta antes de atualizar modelos ou ferramentas.' },
  { code: '10', title: 'Segurança', desc: 'Menor privilégio, isolamento de segredos, defesa contra prompt injection e trilha auditável.' },
  { code: '11', title: 'Economia operacional', desc: 'Custo por entrega verificada, cache de contexto, roteamento por camadas e teto de gasto.' },
  { code: '12', title: 'Checklist de entrega em produção', desc: 'Telemetria, caminhos de contingência, reversão rápida e governança em produção.' },
] as const;

const CONSULTING_DRAFT_STORAGE_KEY = 'ecbyts.consulting_intake_draft.v1' as const;

type ConsultingTeamSize = '1-10' | '11-50' | '51-250' | '250+';
type ConsultingScope =
  | 'corporate_ai_course'
  | 'digital_twin_rollout'
  | 'normative_modeling'
  | 'enterprise_integration';

const VALID_TEAM_SIZES: ReadonlySet<string> = new Set(['1-10', '11-50', '51-250', '250+']);
const VALID_SCOPES: ReadonlySet<string> = new Set([
  'corporate_ai_course',
  'digital_twin_rollout',
  'normative_modeling',
  'enterprise_integration',
]);

export function CatalogConsultingPanel({
  locale,
  vertical,
}: CatalogConsultingPanelProps) {
  const checkoutReturnBanner = resolveCheckoutReturnBannerFromSearch();

  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqOrg, setReqOrg] = useState('');
  const [reqSize, setReqSize] = useState<ConsultingTeamSize>('11-50');
  const [reqScope, setReqScope] = useState<ConsultingScope>('corporate_ai_course');
  const [submitting, setSubmitting] = useState(false);
  const [intakeFeedback, setIntakeFeedback] = useState<{
    readonly ok: boolean;
    readonly text: string;
  } | null>(null);

  useEffect(() => {
    captureAndReadMarketingAttributionFromSearch();
    try {
      const rawDraft = globalThis.localStorage?.getItem(CONSULTING_DRAFT_STORAGE_KEY);
      if (!rawDraft) return;
      const parsed = JSON.parse(rawDraft) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object') return;
      let restored = false;
      if (typeof parsed['requesterName'] === 'string' && parsed['requesterName'].trim().length > 0) {
        setReqName(parsed['requesterName']);
        restored = true;
      }
      if (typeof parsed['requesterEmail'] === 'string' && parsed['requesterEmail'].trim().length > 0) {
        setReqEmail(parsed['requesterEmail']);
        restored = true;
      }
      if (typeof parsed['organizationName'] === 'string' && parsed['organizationName'].trim().length > 0) {
        setReqOrg(parsed['organizationName']);
        restored = true;
      }
      if (typeof parsed['teamSize'] === 'string' && VALID_TEAM_SIZES.has(parsed['teamSize'])) {
        setReqSize(parsed['teamSize'] as ConsultingTeamSize);
      }
      if (typeof parsed['scope'] === 'string' && VALID_SCOPES.has(parsed['scope'])) {
        setReqScope(parsed['scope'] as ConsultingScope);
      }
      if (restored) {
        setIntakeFeedback({
          ok: true,
          text: 'Rascunho local restaurado automaticamente. Revise e clique em enviar quando estiver pronto.',
        });
      }
    } catch {
      // ignore restricted storage or malformed draft
    }
  }, []);

  async function handleConsultingSubmit(ev: Event): Promise<void> {
    ev.preventDefault();
    if (submitting) return;
    if (reqName.trim().length < 2 || !reqEmail.includes('@') || reqOrg.trim().length < 2) {
      setIntakeFeedback({
        ok: false,
        text: 'Preencha nome, e-mail corporativo válido e organização antes de enviar.',
      });
      return;
    }
    setSubmitting(true);
    try {
      const csrf = readCsrfCookieToken();
      const utm = captureAndReadMarketingAttributionFromSearch();
      let advertisingConsent: 'granted' | 'revoked' = 'revoked';
      try {
        if (globalThis.localStorage?.getItem('ecbyts.consent.v2') === 'granted') {
          advertisingConsent = 'granted';
        }
      } catch {
        advertisingConsent = 'revoked';
      }
      const res = await fetch('/api/consulting/intake', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'x-csrf-token': csrf } : {}),
        },
        body: JSON.stringify({
          requesterName: reqName.trim(),
          requesterEmail: reqEmail.trim(),
          organizationName: reqOrg.trim(),
          teamSize: reqSize,
          scope: reqScope,
          verticals: [vertical],
          advertisingConsent,
          ...(utm !== null && advertisingConsent === 'granted' ? { utm } : {}),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { intakeId: string };
        try {
          globalThis.localStorage?.removeItem(CONSULTING_DRAFT_STORAGE_KEY);
        } catch {
          // ignore storage restrictions
        }
        setReqName('');
        setReqEmail('');
        setReqOrg('');
        trackGoogleAdsConversion('generate_lead', { valueBrl: 1.0 });
        setIntakeFeedback({
          ok: true,
          text: `Solicitação registrada com sucesso (protocolo ${data.intakeId}).`,
        });
      } else {
        const errBody = (await res.json().catch(() => ({}))) as {
          readonly messagePtBr?: string;
          readonly detail?: string;
        };
        setIntakeFeedback({
          ok: false,
          text:
            errBody.messagePtBr ??
            errBody.detail ??
            'Não foi possível registrar a solicitação agora. Revise os campos e tente novamente.',
        });
      }
    } catch {
      try {
        globalThis.localStorage?.setItem(
          CONSULTING_DRAFT_STORAGE_KEY,
          JSON.stringify({
            requesterName: reqName.trim(),
            requesterEmail: reqEmail.trim(),
            organizationName: reqOrg.trim(),
            teamSize: reqSize,
            scope: reqScope,
            savedAtIso: new Date().toISOString(),
          }),
        );
      } catch {
        // ignore storage restrictions
      }
      setIntakeFeedback({
        ok: false,
        text: 'Sem conexão com o servidor no momento — rascunho salvo localmente.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main class="view-container">
      {checkoutReturnBanner !== null && (
        <div
          role="status"
          aria-live="polite"
          data-ecbyts-checkout-return={checkoutReturnBanner.status}
          class={
            checkoutReturnBanner.status === 'cancelled'
              ? 'alert-banner alert-banner-danger'
              : 'alert-banner alert-banner-ok'
          }
        >
          {checkoutReturnBanner.messagePtBr}
        </div>
      )}

      <section class="panel-card" data-ecbyts-section="corporate-ai-12m">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">{t(locale, 'catalog.aiCourseTitle')}</h2>
            <p class="panel-subtitle">
              Formação Corporativa de Engenharia de Agentes de IA · 12 módulos práticos (24h) para equipes técnicas e lideranças, com Declaração de Conclusão verificável por QR.
            </p>
          </div>
          <a
            class="btn btn-sm"
            href="/consultoria#curso-ia-corporativo"
            data-ecbyts-action="open-corporate-ai-program"
          >
            Ver programa corporativo
          </a>
        </div>
        <div class="cards-grid-3">
          {AI_COURSE_MODULES.map((m) => (
            <article key={m.code} class="module-card">
              <span class="module-code">MÓDULO {m.code}</span>
              <h3 class="module-title">{m.title}</h3>
              <p class="module-desc">{m.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section class="panel-card" data-ecbyts-section="consulting-intake">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">{t(locale, 'catalog.consultingTitle')}</h2>
            <p class="panel-subtitle">
              Diagnóstico Técnico &amp; Consultoria Sob Medida para implantação de gêmeos digitais, modelagem normativa e formação corporativa.
            </p>
          </div>
        </div>
        <form class="form-grid" noValidate onSubmit={(e) => void handleConsultingSubmit(e)}>
          <label class="control-field">
            <span class="control-label">Nome</span>
            <input class="text-input" required value={reqName} onInput={(e) => setReqName(e.currentTarget.value)} />
          </label>
          <label class="control-field">
            <span class="control-label">E-mail corporativo</span>
            <input class="text-input" type="email" required value={reqEmail} onInput={(e) => setReqEmail(e.currentTarget.value)} />
          </label>
          <label class="control-field">
            <span class="control-label">Organização</span>
            <input class="text-input" required value={reqOrg} onInput={(e) => setReqOrg(e.currentTarget.value)} />
          </label>
          <label class="control-field">
            <span class="control-label">Porte / Escopo</span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <select class="select-input" value={reqSize} onChange={(e) => setReqSize(e.currentTarget.value as typeof reqSize)}>
                <option value="1-10">1 a 10</option>
                <option value="11-50">11 a 50</option>
                <option value="51-250">51 a 250</option>
                <option value="250+">250+</option>
              </select>
              <select class="select-input" value={reqScope} onChange={(e) => setReqScope(e.currentTarget.value as typeof reqScope)}>
                <option value="corporate_ai_course">Curso de IA corporativo</option>
                <option value="digital_twin_rollout">Gêmeo digital sob medida</option>
                <option value="normative_modeling">Modelagem normativa</option>
                <option value="enterprise_integration">Integração corporativa</option>
              </select>
            </div>
          </label>
          <button type="submit" class="btn btn-primary form-grid-full" disabled={submitting}>
            {submitting ? 'Enviando solicitação…' : t(locale, 'catalog.submitBtn')}
          </button>
        </form>
        {intakeFeedback !== null && (
          <div
            role={intakeFeedback.ok ? 'status' : 'alert'}
            class={intakeFeedback.ok ? 'alert-banner alert-banner-ok' : 'alert-banner alert-banner-danger'}
            style={{ marginTop: '1rem' }}
          >
            {intakeFeedback.text}
          </div>
        )}
      </section>
    </main>
  );
}
