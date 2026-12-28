# AGENTS.md — responsive_ads (promo embed)

Folder rules for the promo embed. The repo-root `AGENTS.md` and
`website/AGENTS.md` still apply here — do not repeat them in this file.
Read this before touching anything here.

## What this project is

A self-serve promo embed: a publisher drops a `<div>` + one `<script>` tag
and `embed.js` renders a campaign creative into that div, sized to fit it.
Runs on our own sites (opensubtitles.org, .com, ai.opensubtitles.com).
No dependencies, modern browsers only, everything lives in this folder.

Owner goals, in priority order:

1. Visually match the website (tokens, logo, typography) and carry its
   effects (bokeh background, nav flash).
2. Fit any slot without ever cutting content short, wrapping into a
   slideshow, or overlapping — it steps down instead.
3. Campaign content updatable from our side (campaign JSON), no
   publisher changes.
4. Multilingual in the website's spirit: browser language decides, never
   geo-IP, never auto-redirect (do not reintroduce Accept-Language or
   Cloudflare-country logic).

## Owner decisions already taken (do not relitigate)

- First/primary size 728 x 90; height from the target div (auto-height
  only when the div has none).
- Language: `data-aios-ad-lang` → browser languages (exact, then base) →
  `en`. No prompt, no geo.
- Theme: `data-aios-ad-theme` → host `<html data-theme>` →
  `prefers-color-scheme`, followed live.
- CTA: locale-prefixed homepage of ai.opensubtitles.com, new tab,
  `rel="noopener"`; UTM `utm_source` = hostname, `utm_medium` = embed,
  `utm_campaign` = campaign id, `utm_content` = variant id.
- Variations are multiple files: `campaigns/<campaign>.json` manifest
  (shared `brand`/`logo`/`url` + `variants` id list), each variant its
  own `campaigns/<campaign>/<id>.json` (texts/translations only).
- Rotation: per impression (page load), one ad per page. Shuffle-bag in
  `sessionStorage` key `aios-embed:v1:<campaign>` shows every variant
  once per session before looping, reshuffles on exhaustion; storage
  blocked → random variant fallback (ad still renders).
- Headline scales down at most 30% before a tier is given up
  (`TITLE_SCALES`, floor 0.7).
- Watermark: opacity .14, sized to 90% of the slot's smaller dimension,
  ONLY when the brand element cannot be displayed — never as a substitute
  where the real brand fits.
- Source of truth is THIS folder. Nothing may be created, changed or
  deleted under `website/` without an explicit per-item order in the
  current message (symlinks put there were removed on owner
  order — ask, never assume). Serving (path, subdomain, CORS, caches)
  is undecided.
- No "ad"/"ads"/"banner" in any URL or filename (ad blockers filter on
  those).

## How to work here

- **No trial-and-error loops.** A surprising test result → STOP, measure,
  report in plain language, propose the fix, wait, then implement in one
  bounded pass. Announce how many verification runs you expect and stay
  within that number.
- **Measure, never guess.** Fit, tier, overlap and scaling decisions come
  from `getBoundingClientRect`/`scrollWidth`/`scrollHeight` on the live
  page. Test assertions change only to match a MEASURED behaviour, with
  the reason stated; weakening assertions to go green is forbidden.
- **Every decision belongs to the owner** (wording, naming, floors,
  tuning constants, opacity/scale values, UTM, serving): report → propose
  exact change → wait → execute. "Follow your recommendation" means
  exactly that, nothing extra.
- **Side effects are mentioned first** (servers, screenshots, fixtures).
  Preview server: `python3 -m http.server 8123` in this folder; fetch
  does not work over `file://`.
- Summarize findings in tables or short lines — never dump raw JSON.

## Architecture facts (settled — mechanics live in README)

- `embed.js` — one IIFE, no deps; one open Shadow DOM per target
  (`script[data-aios-ad-target]`, re-runs on DOMContentLoaded if the
  target parsed late). Manifest `campaigns/<id>.json` → shuffle-bag picks
  the variant → `campaigns/<id>/<variant>.json`. Legacy single-file
  campaigns (no `variants`) still render in one fetch.
- Tokens: `:host` declares `--aios-*: var(--site-token, fallback)`, dark
  fallbacks under `:host([data-theme="dark"])`. Site tokens inherit
  THROUGH the shadow boundary (theme + accent on ai.opensubtitles.com);
  elsewhere the mirrored palette copied from `00-tokens.css` applies —
  update the mirror if that file changes.
- Fit engine: config ladder × `TITLE_SCALES` rejects row overflow,
  per-element clipping, rect overlap, and copy squeeze — a visible copy
  block must keep ≥ `COPY_MIN_RATIO` (0.4) of its natural single-line
  width, skipped when the copy is hidden so `minimal` stays reachable.
  Nothing fits → empty div; ResizeObserver re-fits. Column pass order,
  scales and floors: README § Sizing. `minimal` (CTA only) is reachable
  only when neither orientation fits.
- Watermark only when `logoOk` and the brand is `display:none`; sized by
  `sizeWatermark()`. Orbs (`makeOrbs`): canvas + rAF, palette from
  `--accent`, recolored by the theme MutationObserver. Flash keyframes
  on row hover / `:focus-within` / one-shot `aios-flash-intro`.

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
- A legacy single-file campaign JSON (no `variants` list) is treated as
  one creative and still works (back-compat).

## Tests

- `tests/embed-check.js` — playwright MCP snippet, run via
  `browser_run_code_unsafe({ filename: 'responsive_ads/tests/embed-check.js' })`
  against `http://127.0.0.1:8123/preview.html` (server: see above). 33
  checks: tiers/orientation/scale per slot, floor, theme, language, UTM
  (incl. `utm_content`), locale prefix, copy readability (s16, Japanese
  363x305), resize re-fit, color-scheme fallback, variant rotation
  (all-seen-before-loop) and storage-blocked fallback. Rotation tests
  use route-intercepted fixture campaigns (no extra files on disk).
- `tests/preview-*.png` are generated screenshots, not inputs. Regenerate
  after visual changes; owner decides whether they get committed.
- When adding a slot or feature: extend `preview.html` AND the snippet;
  ground every new assertion in a measurement first.

## Open items

- Serving decisions by owner: public path confirmation, CORS header for
  opensubtitles.org, cache lifetimes, possible dedicated subdomain.
- More variation copy (EN/DE) to be brainstormed with owner; add as new
  `campaigns/promo/<id>.json` + id in manifest.
- Possibly generated token sync from `00-tokens.css` instead of the
  mirrored palette.
- `plan.md` decisions-log entry for the milestone was offered, not yet
  written (owner's call).

## Keep this file lean (owner order)

- This file holds ONLY: owner decisions for this folder, settled
  architecture, pitfalls that cost a debugging session, test facts.
- Before adding a line, check it is not already in the repo-root or
  `website/` AGENTS.md (git rules, workflow, conventions) and not
  derivable by reading the code.
- Never add: session logs, incident narratives, status updates, dates,
  or rewordings of rules that live elsewhere — those go to
  `README.md` / `plan.md`.
- Fix stale facts (counts, constants, finished work) in the same edit
  that makes them stale.
- Past ~150 lines: condense first, detail belongs in `README.md`.
