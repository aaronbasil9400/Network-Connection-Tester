# File Map

Use this file to identify the minimum file set for a task.

## Design system

### `DESIGN.md`

Role:
- visual identity source of truth ("Vitals Monitor")
- color/typography/shape/component tokens + rationale

Read for:
- any visual/UI change
- the ECG progress-bar design
- the retired "AI dashboard" clichés to avoid

### `docs/UI_REVAMP_PLAN.md`

Role:
- implementation record and testing plan for the Vitals Monitor redesign

### `assets/fonts/`

Role:
- self-hosted WOFF2 (IBM Plex Sans + IBM Plex Mono) referenced by `@font-face` in `site.css`

## Core diagnostic

### `index.html`

Role:
- main application markup
- diagnostic cards
- settings dialog
- educational content
- metadata/canonical/structured data
- core script/style references
- AdSense loader

Read for:
- UI structure
- SEO/meta
- script ordering
- page copy
- ad placement

### `assets/js/app.js`

Role:
Main runtime controller.

Contains:
- browser/device detection
- Network Information/Battery handling
- security assessment
- service checks
- latency HTTP request function
- speed tests
- quality score
- use-case thresholds
- diagnostic orchestration
- charts/history
- settings
- report/share

**Risk:** High.

### `assets/js/metrics.js`

Role:
Measurement math and sequential probe runner.

Contains:
- sample profile
- median
- jitter
- request-loss summary
- internet evidence helper
- sequential measurement runner

This is the preferred place for testable metric-algorithm changes.

**Risk:** High.

### `assets/js/fast.js`

Role:
- FAST-compatible Netflix Open Connect discovery
- adaptive download/upload workers
- progress aggregation and stability checks
- target validation and failure handling

The module is loaded after `metrics.js` and before `app.js`. It is an
undocumented third-party integration and must always have a working fallback.

### `assets/css/site.css`

Role:
Shared visual system and responsive layout.

Read for:
- overflow
- mobile layout
- cards/settings
- charts
- ads/content styling

### `ping.txt`

Role:
Dedicated same-origin latency payload.

Must contain:
`ok`

Must not be cached.

**Risk:** Critical to measurement accuracy.

## Configuration / integrations

### `assets/js/config.js`

Role:
Site name/origin and AdSense configuration.

Current ads enable flag is runtime configuration.

### `assets/js/ads.js`

Role:
Optional manual ad-unit handling.

### `assets/js/pwa.js`

Role:
Service-worker registration.

### `service-worker.js`

Role:
PWA caching/fallback.

Important:
- `/ping.txt` and service-probe bypass
- core cache version
- precache list

### `_headers`

Role:
Cloudflare Pages response headers/cache policy.

Important:
- security headers
- `/ping.txt` no-store
- service-worker no-cache

### `manifest.webmanifest`

Role:
PWA identity/install metadata.

## Tests

### `tests/metrics.test.js`

Behavioral metric tests:
- profile
- median
- jitter
- failure handling
- loss
- sequential runner
- warm-up exclusion

### `tests/app.test.js`

Contract/source tests:
- six security signals/weights
- isolation of quality probe from service checks
- latency-probe cache behavior
- report limitation wording

### `tests/fast.test.js`

Behavioral tests for:
- discovery URL and target validation
- range URL construction
- moving-average/stability math
- worker scaling
- cumulative data-budget enforcement
- provider result credibility

### `tests/validate_site.py`

Whole-site validation:
- HTML metadata
- canonical domain
- duplicate IDs
- branding
- AdSense
- icons/manifest/sitemap
- ping endpoint
- Cloudflare headers
- service-worker rules
- JS syntax
- unit tests

## Content pages

- `about/index.html`
- `how-it-works/index.html`
- `privacy/index.html`
- `terms/index.html`
- `contact/index.html`
- `guides/**/index.html`
- `404.html`

Read these for:
- content/SEO
- legal/privacy wording
- nav/footer consistency
- AdSense placement/scripts

Do not load every guide for a diagnostic-code task.

## Search/discovery

- `robots.txt`
- `sitemap.xml`
- `ads.txt`

## Release process

### `docs/RELEASE_CHECKLIST.md`

Role:
- pre-release validation and production smoke checks

Read for:
- release preparation
- cache/version changes
- deployment verification

## PWA/icon assets

`assets/icons/**`

Do not inspect binary icons for ordinary diagnostic changes.

## Task routing

| Task | Start with |
|---|---|
| Latency/jitter/loss math | `metrics.js` + `metrics.test.js` |
| Latency endpoint behavior | `app.js` + `ping.txt` + `_headers` + service worker |
| Speed test | `fast.js` + `app.js` |
| Quality score | `app.js` + add/update tests |
| Gaming/call/stream verdicts | `app.js` |
| Security signals | `app.js` + `app.test.js` |
| Service endpoints | `app.js` |
| Mobile UI | `index.html` + `site.css` |
| Design system / visual redesign | `DESIGN.md` + `docs/UI_REVAMP_PLAN.md` + `site.css` + `index.html` |
| PWA/cache | `service-worker.js` + `pwa.js` |
| AdSense | `config.js` + `ads.js` + HTML pages + validator |
| SEO | affected HTML + sitemap/robots + validator |
| Site-wide release validation | all files referenced by `validate_site.py` |
| Release preparation | `docs/RELEASE_CHECKLIST.md` + affected files |
