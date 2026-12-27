# AGENTS.md — responsive_ads (promo embed)

Agent rules for THIS folder only. The site-wide rules live in the repo-root
`AGENTS.md` and `website/AGENTS.md`; they still apply. This file records
what the owner wants from the promo-embed project and what earlier sessions
learned the hard way. Read it before touching anything here.

## What this project is

A self-serve promo embed: a publisher drops a `<div>` + one `<script>` tag
and `embed.js` renders a campaign creative into that div, sized to fit it.
Runs on our own sites (opensubtitles.org, .com, ai.opensubtitles.com).
No dependencies, modern browsers only, everything lives in this folder.

Owner goals, in priority order:

1. The ad must visually match the website (tokens, logo, typography) and
   carry the site's effects (bokeh background, nav flash).
2. It must fit any slot without ever cutting content short, wrapping into
   a slideshow, or overlapping elements — it steps down instead.
3. Campaign content is updatable from our side (campaign JSON) without
   publisher changes.
4. Multilingual, following the website's spirit: browser language decides,
   never geo-IP, never auto-redirect (owner decision 2026-12-26 — do not
   reintroduce Accept-Language or Cloudflare-country logic).

## Owner decisions already taken (do not relitigate)

- First/primary size: 728 x 90. Height of the ad comes from the target div
  (auto-height only when the div has none).
- Language: `data-aios-ad-lang` → browser languages (exact, then base
  language) → `en`. No prompt, no geo.
- Theme: `data-aios-ad-theme` → host `<html data-theme>` →
  `prefers-color-scheme`, followed live.
- CTA: locale-prefixed homepage of ai.opensubtitles.com, new tab,
  `rel="noopener"`; UTM: `utm_source` = page hostname, `utm_medium=embed`,
  `utm_campaign` = campaign id, `utm_content` = variant id (when variants
  exist).
- First campaign wording (EN + DE) is the `ai-subtitles-in-seconds` variant
  (approved text).
- Variations: multiple files, NOT one file. `campaigns/<campaign>.json` is a
  manifest (shared `brand`/`logo`/`url` + `variants` id list);
  each variation is `campaigns/<campaign>/<id>.json` (texts/translations
  only, filename = descriptive id). Brand/logo/url stay shared.
- Rotation: per impression (page load), not a timed on-page carousel. One ad
  per page. Shuffle-bag in `sessionStorage` key `aios-embed:v1:<campaign>`
  shows every variant once per session before looping; reshuffles on
  exhaustion. Storage blocked/unavailable → random variant fallback (ad still
  renders). "Session" = browser tab session (sessionStorage), decided
  2026-12-27.
- Headline scales down at most 30% before a tier is given up
  (`TITLE_SCALES`, floor 0.7).
- Watermark logo: 75% transparent (opacity .25), sized to 90% of the
  slot's smaller dimension, ONLY when the brand element cannot be
  displayed — never as a substitute where the real brand fits
  (`compact` + brand keeps it visible in wide short slots like 728x48).
- Source of truth is THIS folder. **Nothing may be created, changed or
  deleted under `website/`** — on 2026-12-26 the two symlinks that had been
  placed in `website/public/embed/` were removed on owner order. Serving
  is entirely undecided (path, subdomain, CORS, cache lifetimes).
- No "ad"/"ads"/"banner" in any URL or filename (ad blockers filter on
  those).

## How to work here (session lessons — follow these)

- **Nothing under `website/` without an explicit per-item order in the
  current message.** Even when an earlier approved plan mentions it, and
  even when the owner asked a question that could be read as approval
  (2026-12-26 correction: `website/public/embed/` symlinks were created
  this way after the owner had said not to mix into `website/` — the
  ambiguity had to be asked about, not assumed. Owner: "not acceptable").
- **No trial-and-error loops.** The owner stopped a session for burning
  tokens on fix-fail-fix cycles without consulting. Rule: when a test
  result surprises you, STOP, measure, report the finding in plain
  language, propose the fix, wait for approval — then implement in one
  bounded pass. Announce the number of verification runs you expect to
  need and stay within it.
- **Measure, never guess.** Tier choices, overflow, overlap and scaling
  must be reasoned from `getBoundingClientRect`/`scrollWidth`/`scrollHeight`
  measurements, not from estimated text widths. Every test expectation
  must be grounded in a measurement taken from the live page. Test
  assertions are only ever changed to match a MEASURED behaviour, with the
  reason stated to the owner; silently weakening assertions to go green is
  forbidden.
- **Every decision belongs to the owner**: wording, campaign naming,
  branding, floors and tuning constants, opacity/scale values, UTM values,
  serving. Report → propose exact change → wait → execute. When he says
  "follow your recommendation", implement exactly that and nothing extra.
- **Git is the owner's job.** No git commands. Symlinks are created with
  plain `ln -s` when he asks. Never edit version files.
- **Side effects need mentioning first**: local servers, screenshots,
  fixtures. The preview server is `python3 -m http.server 8123` in this
  folder; fetch does not work over `file://`.
- **Console dumps are not progress reports.** Summarize findings in tables
  or short lines, not raw JSON.

## Architecture facts (settled)

- `embed.js` — one IIFE, no dependencies. Scans
  `script[data-aios-ad-target]` tags (re-runs on DOMContentLoaded if a
  target was not parsed yet), one Shadow DOM root (mode open) per target.
  Loads campaign manifest (`campaigns/<id>.json`); if it lists `variants`,
  picks the next unseen variant via a sessionStorage shuffle-bag and loads
  `campaigns/<id>/<variant>.json`, then renders. Legacy single-file campaigns
  (no `variants`) render in one fetch as before.
- Tokens: declared on `:host` as `--aios-*: var(--site-token, fallback)`,
  dark fallbacks under `:host([data-theme="dark"])`. The site's tokens
  inherit THROUGH the shadow boundary, so on ai.opensubtitles.com the ad
  follows theme AND user accent; elsewhere the mirrored fallback palette
  applies (values copied from `website/ui/css/caption-light/00-tokens.css`
  — if tokens change there, update the mirror; a generated sync was
  discussed, not decided).
- Fit engine: per slot, tries `LANDSCAPE_CONFIGS` / `PORTRAIT_CONFIGS`
  (orientation = height > width), each with `TITLE_SCALES`. Checks:
  row overflow, per-element `scrollWidth` clipping, sibling rect overlap.
  Fails → next config; nothing fits → empty div. ResizeObserver re-fits.
- Watermark: `div.aios-watermark` between orb canvas and content; only
  shown when `logoOk` and the brand element computes `display:none`;
  sized by `sizeWatermark()` from the logo's natural aspect ratio.
- Orbs: `makeOrbs()` — canvas + rAF per instance, palette from
  `--accent`, `buildBlobs` count/radius/speed/blur proportional to slot;
  recolor via the theme MutationObserver (`data-theme` + `style` attrs).
- Flash: `aios-nav-glow-pulse` / `aios-nav-glow-focus-pulse` keyframes on
  all inner elements, triggered by row hover / `:focus-within` /
  `aios-flash-intro` class (added once on first render, removed on
  `animationend`).

## Known pitfalls (each cost a debugging session — do not rediscover)

- **Shadow CSS cannot style the host element by class.** `.aios-ad { … }`
  inside the shadow stylesheet matches nothing; use `:host` /
  `:host([attr])`. This once silently killed every token (transparent
  card, black text on dark background).
- **Ink overflow is invisible to `scrollWidth`.** A `white-space:nowrap`
  element inside a flex-shrunk container paints over its neighbours
  without growing any scrollWidth. Only the explicit per-element
  `clipped()` + rect-overlap checks catch it.
- **`min-width:max-content` on the title makes it unwrappable** — correct
  for thin strips (honest width measurement), wrong for slots with height
  headroom: there `data-wrap="1"` releases it so the headline wraps.
- Portrait floors differ from landscape (`MIN_WIDTH_PORTRAIT` 120 vs 220);
  don't "simplify" them back together — a 160x600 must render.
- Campaign files are fetched relative to the script URL
  (`new URL('campaigns/<id>.json', tag.src)` for the manifest, then
  `campaigns/<id>/<variant>.json` for the variant) — keep the folder
  structure stable or both preview and production break.
- A legacy single-file campaign JSON (no `variants` list) is treated as one
  creative and still works (back-compat).

## Tests

- `tests/embed-check.js` — playwright MCP snippet, run via
  `browser_run_code_unsafe({ filename: 'responsive_ads/tests/embed-check.js' })`
  against `http://127.0.0.1:8123/preview.html` (server: see above). 32
  checks: tiers/orientation/scale per slot, floor, theme, language, UTM
  (incl. `utm_content`), locale prefix, resize re-fit, color-scheme
  fallback, variant rotation (all-seen-before-loop) and storage-blocked
  fallback. Rotation tests use route-intercepted fixture campaigns (no
  extra files on disk).
- `tests/preview-*.png` are generated screenshots, not inputs. Regenerate
  after visual changes; owner decides whether they get committed.
- When adding a slot or feature: extend `preview.html` AND the snippet;
  ground every new assertion in a measurement first.

## Open items (as of 2026-12-27)

- Serving decisions by owner: public path confirmation, CORS header for
  opensubtitles.org, cache lifetimes, possible dedicated subdomain.
- More variation copy (EN/DE) to be brainstormed with owner; add as new
  `campaigns/promo/<id>.json` + id in manifest.
- Translations beyond EN/DE for campaign variants.
- Possibly generated token sync from `00-tokens.css` instead of the
  mirrored palette.
- `plan.md` decisions-log entry for the milestone was offered, not yet
  written (owner's call).
