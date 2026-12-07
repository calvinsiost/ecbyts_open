# ECBYTS Open (`calvinsiost/ecbyts_open`)

> **Selo de Sigilo e Transparencia:** Software aberto sob **GNU AGPL-3.0-only**,
> **dados do usuario 100% sigilosos** (zero copyleft sobre seus projetos, planilhas,
> laudos, medicoes ou resultados; execucao local-first sem envio obrigatorio a nuvem).

Nucleo modular *clean-room* da plataforma 3D/4D de gemeos digitais ambientais,
geotecnicos, de emissao e de seguranca ocupacional, com motores deterministicos,
cartuchos normativos assinados (`ECDSA P-256` + `SHA-256` / `SHA3-256`), provas
formais em Lean 4 (`formal/`) e verificador offline (`scripts/ecbt-verify.ts`).

## Estrutura do Repositorio

- `src/` - Frontend modular TypeScript + Preact + Three.js (chunk sob demanda) e motores de dominio puro.
- `server/` e `db/` - Servidor HTTP Web-Standard (Corresponding Source AGPL-3.0 secao 13) com PostgreSQL embarcado (PGlite) e schema SQL com `FORCE ROW LEVEL SECURITY`.
- `api/` - Adaptador serverless fino.
- `public/cartridges/v2/` - Cartuchos normativos e blueprints assinados criptograficamente.
- `formal/` - Especificacoes e teoremas formais verificados em Lean 4.
- `crates/` - Validador nativo em Rust.
- `scripts/` - Verificadores deterministicos de fronteira, cartuchos, isolamento de build e selo offline.

## Como Compilar e Verificar Localmente

Requisitos: Node.js 22+ e npm.

```bash
npm ci
npm run gate
```

Ou execute cada verificador individualmente:

```bash
npm run typecheck
npm test
npm run build
npm run verify:boundaries
npm run verify:cartridges
npm run verify:dist-isolation
```

Para iniciar o servidor local e o estudio web:

```bash
npm run api
npm run dev
```

## Licenciamento Dual (AGPL-3.0-only + Licenca Comercial / Enterprise)

- **Licenca Aberta:** Este repositorio e distribuido sob **GNU AGPL-3.0-only**
  (veja `LICENSE` e `LICENSE-DUAL.md`). Pela secao 13 (*Remote Network Interaction*),
  a obrigacao de disponibilizar o Corresponding Source e acionada quando ha
  interacao remota via rede com uma **versao modificada** do software (e nao
  pela mera execucao local).
- **Licenca Comercial / Enterprise:** Organizacoes que precisem incorporar o
  software em produtos fechados ou operar versoes modificadas em servicos de
  rede sem obrigacao de copyleft podem contratar licenca comercial diretamente
  com a **ECBYTS LTDA** (CNPJ `68.538.915/0001-99`, `contato@ecbyts.com`).
- **Pesos binarios futuros:** pesos binarios futuros de modelos Prometheus / ProSys
  permanecem sujeitos a liberacao juridica dedicada.
- **Conformidade e Governanca:** Veja `LICENSE-DUAL.md`, `CLA.md` (v2.0 com SHA-256),
  `TRADEMARKS.md`, `SECURITY.md`, `NOTICE` e `SBOM.cdx.json` (CycloneDX 1.5).

## Repositorio Irmao de IA

O motor de inferencia limpo **Prometheus / ProSys** (`ecbt_vcm` + `ecbt_runtime_rs`)
e publicado separadamente em `calvinsiost/prometheus_open` tambem sob `AGPL-3.0-only`.
