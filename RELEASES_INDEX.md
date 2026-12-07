# Releases Index & AGPL-3.0 Section 13 Correspondence (`calvinsiost/ecbyts_open`)

Maintainer: **ECBYTS LTDA** (CNPJ `68.538.915/0001-99`)
License: **GNU AGPL-3.0-only** (dual commercial licensing available; see `LICENSE` and `LICENSE-DUAL.md`).

## Active Production Releases (`ecbyts-zero` Clean-Room Architecture)

| Public Tag | Date (UTC) | Live Production Build Hash (`ecbyts.com/app` & `/terms`) | Notes |
| --- | --- | --- | --- |
| `v0.0.87` (`main`) | 2026-12-07 | `9ac4a0d1fc8f7daf09403f79a8846b4f3a3ca6db` | Clean-room `ecbyts-zero` public Corresponding Source (DEC-42 + DEC-59 Prometheus Local 2-Layer architecture; zero binary weights in Git). Base staging `treeSha256`: `70dd995ef33c1cb5f648029f9ac62374a9176428ace61b170997ad24f2b9f5c8`. |

## Archived Legacy Line (Preserved Intact, Zero History Deleted)

Prior to the clean-room `ecbyts-zero` release (`v0.0.87`), the previous public repository state was permanently archived in read-only Git references before updating `main`:

- Archive branch: `archive/legacy-v0-2026-12-06` -> commit `4568e82ffb8a3dca55c2c7ee4f5f47047aefab3a`
- Archive tag (legacy `main`): `legacy-v0-archive-2026-12-06` -> commit `4568e82ffb8a3dca55c2c7ee4f5f47047aefab3a`
- Archive tag (legacy PR/branch): `legacy-branch-archive-2026-12-06` -> commit `f6d75b467399bd97d2aa4f1c3be8bfd9435af6d1`

## Companion AI Inference Repository

- `calvinsiost/prometheus_open` (`v0.1.0-inference`): Clean-room inference runtime (`ecbt_vcm`, `ecbt_runtime_rs`, deterministic verifiers, zero binary weights in Git).
- Optional Apache-2.0 quantized GGUF weights used by Layer 1/Layer 2 local inference are distributed separately over HTTPS CDN with explicit SHA-256 verification and `LICENSE`/`NOTICE.txt` alongside the artifacts.
