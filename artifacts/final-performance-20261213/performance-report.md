# Rose & Ink performance and interaction results

Captured on 2026-12-13 using production Vite builds. These are controlled browser laboratory results, not field-user (RUM) measurements.

## Build and chunk graph

The former `id.includes('react')` manual chunk rule classified `@ark-ui/react` and `@zag-js/react` as React while the vendor rule also collected their dependencies. The emitted graph had a `vendor → react → vendor` cycle (12 and 208 cross-chunk edges). The rule now matches only the exact `react`, `react-dom`, and `scheduler` package directories; Ark/Zag moved into `ui`.

| Chunk | Previous raw / gzip | Current raw / gzip |
| --- | ---: | ---: |
| vendor | 430.1 / 127.3 KB | 315.8 / 99.9 KB |
| react | 320.6 / 101.8 KB | 192.9 / 60.5 KB |
| ui | 244.9 / 64.1 KB | 483.4 / 130.4 KB |
| Combined | 995.5 / 293.3 KB | 992.1 / 290.8 KB |

The combined shared bundle fell by 3.4 KB raw (0.34%) and 2.4 KB gzip (0.83%). This is a graph/correctness fix, not a material payload win. The UI chunk remains below Vite's 500 KB raw warning threshold; dynamic route chunks remain split. A no-manual-chunks experiment made the entry chunk roughly 879 KB and was rejected.

## Cold and warm route lab

Five repetitions per route, viewport, cache state and build. Browser cache was truly cold in fresh contexts, and warm results used a second ordinary navigation with hashed immutable assets. API calls went to a local CORS mock server without Playwright route interception. Desktop was 1440×1000, 1× CPU, 40 ms / 10 Mbps; mobile was 390×844, 4× CPU, 150 ms / 1.6 Mbps. Values below are medians from the corrected chunk build. JS/CSS bytes are transfer bytes; fonts are separate.

| Viewport / route | Cold LCP | Cold CLS | Cold TBT | Cold JS/CSS | Warm LCP | Warm TBT | Warm JS/CSS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop feed | 576 ms | 0.0097 | 35 ms | 331.0 KB | 180 ms | 0 ms | 0 B |
| Desktop poem | 576 ms | 0.0097 | 32 ms | 344.0 KB | 176 ms | 0 ms | 0 B |
| Desktop profile | 576 ms | 0.0097 | 31 ms | 330.0 KB | 176 ms | 0 ms | 0 B |
| Desktop editor | 612 ms | 0.0097 | 50 ms | 374.3 KB | 204 ms | 8 ms | 0 B |
| Mobile feed | 2840 ms | 0.0166 | 705 ms | 331.0 KB | 1128 ms | 648 ms | 0 B |
| Mobile poem | 3152 ms | 0.0166 | 1018 ms | 344.6 KB | 1132 ms | 665 ms | 0 B |
| Mobile profile | 3148 ms | 0.0166 | 979 ms | 330.0 KB | 1160 ms | 677 ms | 0 B |
| Mobile editor | 3044 ms | 0.0166 | 895 ms | 374.3 KB | 1216 ms | 689 ms | 0 B |

The mobile lab's TBT remains high under 4× CPU throttling, particularly on poem/profile routes. This is a concrete optimization target only after profiling representative production devices and real API latency; no speculative split or dependency replacement was made. Warm zero bytes refer to cached JS/CSS; the API mock is `no-store` and is still contacted.

## Editor interaction

The form parent previously subscribed to five fields and rebuilt the full field configuration and preview on each keystroke. The preview subscription now lives inside `PoemPreview`; form validation, draft persistence and the rendered preview remain intact.

| Viewport | Typing median before | Typing median after | Change | Recovery median before | Recovery median after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Desktop (1× CPU) | 3003 ms | 1081 ms | −64% | 939 ms | 911 ms |
| Mobile lab (4× CPU) | 18814 ms | 6409 ms | −66% | 4711 ms | 4623 ms |

Each median is from five repetitions with the same title and two-line poem sample, typed with 1 ms key spacing. A longer ~300-character mobile typing sample exceeded Playwright's default 30-second action limit before the change; it was not used to justify a timeout increase.

## Fonts, media and visual stability

- Lora is served locally as two Latin WOFF2 files (37,788 B regular and 23,636 B medium), with `font-display: swap` and a Latin `unicode-range`; no remote font request or eager preload is configured. This trades immediate fallback rendering for a possible font swap. Lab CLS medians stayed at 0.0097 desktop / 0.0166 mobile; production field layout shift still needs RUM confirmation.
- Avatar components reserve dimensions through fixed Chakra sizes. No image dimension/layout shift defect was observed in the lab routes.
- Audio keeps `preload="metadata"`, which supports the displayed duration and seeking control without an explicit eager full-media download request. The integrated disposable S3Mock journey verified upload, metadata, playback and retry; production CDN range/cache behavior is not established by S3Mock.
- The audio progress slider now uses the Rose & Ink semantic pink/text tokens rather than fixed saturated pink values.
- Reduced-motion handling remains in the global theme; hover, focus and active styles remain token-driven. No broad transition or animation changes were necessary in this performance pass.

## Validation and limits

- `bun run check:static`: passed (lint, Prettier, structure, dependency and architecture checks, TypeScript); only pre-existing `poem/Page.tsx` max-lines warning remains.
- Unit tests: 275/275 passed with one Vitest worker. Parallel full-suite runs showed two timing-sensitive failures that passed both in isolation and in the serial full-suite run.
- Production build: passed, 4,096 modules transformed; no Rollup circular-dependency or large-chunk warning. Existing Zod PURE-annotation warnings remain.
- Disposable backend integration: 43/43 integration tests passed; all 15 functional Playwright journeys passed in the final run. PostgreSQL and S3Mock were verified on `tmpfs`, then Compose cleanup was verified.
- The extra 40-navigation, CPU/network-throttled real-backend performance test exceeded its 8-minute test budget and was removed as temporary instrumentation. No backend-integrated performance medians are claimed. The completed five-run route metrics use the API mock; functional backend E2E uses real local disposable PostgreSQL/S3Mock.
- No RUM, production API/CDN, real mobile hardware, or deployed browser-cache policy was measured. Those require the actual deployment and user traffic.

Raw measurements: [server-mock route comparison](final-server-mock-performance-comparison.json), [editor before](editor-performance-before-fix.json), [editor after](editor-performance-after-fix.json). Interaction captures: [desktop typed](editor-desktop-typed.png), [desktop recovery](editor-desktop-recovery.png), [mobile typed](editor-mobile-typed.png), [mobile recovery](editor-mobile-recovery.png). Rose & Ink page captures from the preceding approved visual stage: [desktop home](../rose-ink-stage2-20261213/after/desktop-home.png), [mobile home](../rose-ink-stage2-20261213/after/mobile-home.png), [desktop poem](../rose-ink-stage2-20261213/after/desktop-poems-101.png), [mobile poem](../rose-ink-stage2-20261213/after/mobile-poems-101.png).
