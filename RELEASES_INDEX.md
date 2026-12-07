# Releases Index & AGPL-3.0 Section 13 Correspondence (`calvinsiost/ecbyts_open`)

Maintainer: **ECBYTS LTDA** (CNPJ `68.538.915/0001-99`)
License: **GNU AGPL-3.0-only** (dual commercial licensing available; see `LICENSE` and `LICENSE-DUAL.md`).

## Active Production Releases (`ecbyts-zero` Clean-Room Architecture)

| Public Tag | Date (UTC) | Live Production Build Hash (`ecbyts.com/app` & `/terms`) | Notes |
| --- | --- | --- | --- |
| `v0.0.93` (`main`) | 2026-12-07 | `6f0eb09b982ad3317dc6f71bca359c6f5f8568d1` | Clean-room `ecbyts-zero` public Corresponding Source: `DEC-60` (primary Chat & ISO 14021 Seals, lazy Invite a Friend modal, WhatsApp Community Group CTA), `DEC-P18` (Hub Ambiental 3D Home across 7 locales, `ar-SA < 48 KiB`), OAuth 2.1 PKCE/DCR `/mcp` (33 MCP tools), Audit v4 hardening (Layer 1 runtime fail-closed FIPS 180-4 prime-derived SHA-256 verification for `wllama.wasm` & OPFS `.gguf`, `0%` clean-room overlap, clean public `package.json`, anti-spoof rate key, hardened `cla-gate.yml` + `CODEOWNERS`). Staging `treeSha256`: `7f54fbcb126cfa6703835bc2175b3d9631df5cc77bd4dfaa95cc1d3e8da0b49f`. |
| `v0.0.87` | 2026-12-07 | `9ac4a0d1fc8f7daf09403f79a8846b4f3a3ca6db` | Initial clean-room `ecbyts-zero` public release (`DEC-42` + `DEC-59` Prometheus Local 2-Layer architecture; commit `d4991f36a51b311752c27b1e5b3958f1b2ae3045`). |

## Archived Legacy Line (Preserved Intact, Zero History Deleted)

- Archive branch (read-only protected): `archive/legacy-v0-2026-12-06` -> commit `4568e82ffb8a3dca55c2c7ee4f5f47047aefab3a`
- Archive tag (legacy `main`): `legacy-v0-archive-2026-12-06` -> commit `4568e82ffb8a3dca55c2c7ee4f5f47047aefab3a`
- Archive tag (legacy PR/branch): `legacy-branch-archive-2026-12-06` -> commit `f6d75b467399bd97d2aa4f1c3be8bfd9435af6d1`

## Companion AI Inference Repository & Separate Open Weights

- `calvinsiost/prometheus_open` (`v0.1.1-inference`): Clean-room inference runtime (`ecbt_vcm`, hardened `ecbt_runtime_rs`, deterministic verifiers, **zero binary weights in Git**).
- Optional Apache-2.0 quantized GGUF weights and MIT `@wllama/wllama` WASM runtime for Layer 1/Layer 2 local inference are distributed separately over HTTPS R2 CDN (`https://pub-7f135607203642d593623337d2cb7ded.r2.dev/prometheus-local/v1/`) with `LICENSE` (Apache-2.0), `wllama-4.0.0/LICENSE` (MIT), `NOTICE.txt`, and `manifest.json` (`SHA-256` verified fail-closed in runtime).
