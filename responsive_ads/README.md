# responsive_ads

Self-serve promo embed: a publisher drops a `<div>` plus one `<script>` tag
into a page, and this folder's `embed.js` renders a campaign creative into
that div, sized to fit it. Runs on our own sites (opensubtitles.org, .com,
ai.opensubtitles.com). No dependencies, modern browsers only.

## Quick start

```html
<div id="aios-promo-1" style="width:728px;height:90px"></div>
<script async src="https://ai.opensubtitles.com/embed/promo.js"
        data-aios-ad-target="aios-promo-1"
        data-aios-ad-campaign="promo"></script>
```

Copy-paste version: `snippet.html`. Working demo with every edge case:
`preview.html` (serve this folder over HTTP, see below).

## Script tag attributes

| Attribute | Required | Meaning |
|---|---|---|
| `data-aios-ad-target` | yes | id of the div the ad renders into |
| `data-aios-ad-campaign` | no | campaign id; defaults to `promo`; loads `campaigns/<id>.json` |
| `data-aios-ad-theme` | no | force `light` or `dark` (else auto-detected) |
| `data-aios-ad-lang` | no | force a language code (else browser language) |

Multiple embeds per page are supported (one script tag per target div).

## Campaign files

Campaigns use multiple files: one shared manifest plus one file per
variation (so brand/logo/url stay in one place and only
texts/translations vary).

`campaigns/<campaign>.json` — manifest:

```json
{
	"brand": "ai.opensubtitles.com",
	"logo": "https://ai.opensubtitles.com/assets/img/logo-64.png",
	"url": "https://ai.opensubtitles.com/",
	"variants": [
		"ai-subtitles-in-seconds"
	]
}
```

`campaigns/<campaign>/<variant-id>.json` — one variation (filename = the
descriptive variant id):

```json
{
	"languages": {
		"en": { "title": "...", "text": "...", "cta": "..." },
		"de": { "title": "...", "text": "...", "cta": "..." }
	}
}
```

- `brand` — wordmark text shown next to the logo in the full tier.
- `logo` — URL of the logo image shown in the full tier (absolute URL, or
  relative to the campaign JSON). Hidden automatically if it fails to load.
  When the brand element cannot be displayed (tiers below `full` in slots
  too small for it), the logo reappears as a centered watermark behind the
  content instead of disappearing: 86% transparent, sized to 90% of the
  slot's smaller dimension. In slots with enough room the real brand stays
  visible instead (see Sizing).
- `url` — CTA target; the loader appends the locale prefix for non-`en`
  languages (`/de/`, ...) unless a language object carries its own `url`.
- `variants` — ordered list of descriptive variant ids. Each id maps to
  `campaigns/<campaign>/<id>.json`. Adding a variation = add one JSON file
  and list its id here; no embed code or publisher changes needed.
- `languages` (in a variant file) — one object per language; optional
  per-language `dir: "rtl"` and `url` overrides. Languages not present fall
  back to `en`.
- Backwards compatible: a campaign JSON with no `variants` list is treated
  as a single creative (the old one-file format) and works as before.
- Cache lifetime of these JSON files is a serving decision (see Serving).

## Sizing

- Width comes from the target div. Height comes from the target div too;
  if the div has no height (< 40px), the ad sizes its own height from the
  content and sets `min-height` on the div to pre-reserve space.
- **Portrait** (height > width, e.g. 160x600, 300x600): column layout —
  logo and wordmark stacked on top (larger sizes), headline, wrapped text
  and CTA below, all centered.
- **Landscape:** single row, content cluster centered. When horizontal
  space is too tight for logo + wordmark side by side but height allows,
  the brand stacks vertically (logo above name, both larger) before the
  ad gives up the brand and steps down a tier. When a horizontal
  arrangement would squeeze the copy into an unreadable strip (measured
  against its own natural single-line width, e.g. Japanese in a 363x305
  box), or when no horizontal arrangement fits at all (narrow but tall
  slots such as 230x190), the loader tries a vertical stack — brand,
  headline, text and CTA centered top to bottom — before ever falling
  back to the CTA-only `minimal` tier.
- The loader renders the richest content tier that fits and re-fits on
  resize (ResizeObserver). Text never truncates mid-word: when space runs
  out it steps down a tier.
  - `full` — brand + headline + text + CTA
  - `mid` — headline + text + CTA
  - `compact` — headline + CTA; in wide, short slots (e.g. 728x48) the
    brand stays visible alongside if it fits (`compact` with brand)
  - `minimal` — CTA only
- Before a tier is given up, the headline scales down in steps (90% → 80%,
  floor 70% of its size) if that makes the tier fit — text shrinks instead
  of disappearing; below 70% the content is stepped down instead.
- The opposite also applies: when a tier already fits at 100%, the brand
  (logo + wordmark, when shown) first scales up in steps (115% → 160%),
  then the headline scales up in steps (110% → 160%). Each step
  is kept only while the same fit checks pass (overflow, per-element
  clipping, overlap, height, copy readability), so spare space gets
  filled without ever breaking the fit. Headlines that had to shrink are
  never scaled up.
- Below the floor the div stays empty: landscape 220px wide / 36px high,
  portrait 120px wide (provisional values — tune in `embed.js` constants
  `MIN_WIDTH`, `MIN_WIDTH_PORTRAIT`, `MIN_HEIGHT`, `AUTO_HEIGHT_MIN`,
  `TIGHT_HEIGHT_MAX`, `TITLE_SCALES`, `TITLE_SCALES_UP`, `BRAND_SCALES`,
  `COPY_MIN_RATIO`;
  the first campaign size is 728 x 90).

## Language

Resolution order: `data-aios-ad-lang` → browser languages
(`navigator.languages`, exact code first, then base language, e.g.
`de-AT` → `de`, matched against the languages the campaign JSON offers) →
`en`. Geo/IP is not used. `dir` comes from the language entry.

## Variation rotation

- One ad is shown per page impression (no timed on-page carousel).
- Per campaign, a shuffle-bag in `sessionStorage` (key
  `aios-embed:v1:<campaign>`) remembers which variants were already shown
  in the current browser-tab session. Each impression shows the next unseen
  variant; when all have been shown, the bag reshuffles and the cycle loops.
- If storage is unavailable or blocked, the embed falls back to a random
  variant so the ad still renders (no cross-load memory in that case).
- A campaign with a single variant behaves exactly like before.

## Theme

Resolution order: `data-aios-ad-theme` → host page's `<html data-theme>`
→ `prefers-color-scheme`. Changes are followed live (the site's toggle and
OS scheme changes flip the ad). Colours reuse the site's CSS custom
properties (`--paper`, `--ink`, `--accent`, ...) when the host defines
them — on ai.opensubtitles.com the ad then matches the visitor's theme and
accent colour; otherwise the fallback palette from
`website/ui/css/caption-light/00-tokens.css` applies (values mirrored in
`embed.js`).

Rendering happens inside a Shadow DOM root, so host CSS cannot break the
ad and the ad cannot leak into the host page.

## Effects

Both effects are ports of the website's own implementations, themed through
the same tokens, and both respect `prefers-reduced-motion` (static/no
animation) and pause when the tab is hidden.

- **Background orbs** — port of the site's bokeh canvas (`public/js/bg-bokeh.js`
  + `#bg-bokeh` CSS): a canvas behind the content with drifting blurred
  orbs, hue derived from the site's `--accent` (fallback: the ad's own
  accent token), separate light/dark palettes, 1.5s animated recolor on
  theme/accent change. Everything scales with the slot: orb radius 8–16%
  of the smaller dimension, 3–8 orbs by area, blur 9% of slot height,
  drift speed proportional to height.
- **Navigation flash** — port of the site's `nav-glow-pulse` /
  `nav-glow-focus-pulse` keyframes (`02-header-footer.css`): a one-shot
  0.9s glow on logo, wordmark, headline, text and CTA, played
  - once when the ad first renders,
  - on mouse over the card,
  - on keyboard focus (separate keyframe name, so the flash restarts on
    focus even while hovered — same trick as the site).
  Glow colour comes from the site's `--nav-glow` token with the site's
  values as fallbacks.

## UTM

The CTA link (`target="_blank"`, `rel="noopener"`) gets
`utm_source` = hostname of the page showing the ad, `utm_medium=embed`,
`utm_campaign` = campaign id, `utm_content` = variant id (when the campaign
uses variants). Clicking anywhere on the banner also triggers the CTA link.

## Serving

**Not served anywhere yet — this is an open owner decision.** Nothing in
`website/` was created or changed for this project; a previous plan that
symlinked this folder into `website/public/embed/` was reverted on owner
order (2026-12-26).

The loader fetches campaign files relative to its own URL
(`campaigns/<id>.json` manifest and `campaigns/<id>/<variant>.json`
variants, next to the script), so whatever serving layout is decided later
must keep that folder structure — e.g. a folder in the public tree, a
symlink, or a dedicated subdomain. The URL in `snippet.html`
(`https://ai.opensubtitles.com/embed/promo.js`) is a placeholder until the
owner fixes the final path. The name deliberately avoids "ad"/"ads"/
"banner": ad blockers filter URLs on those patterns.

- Cross-origin hosts (opensubtitles.org) fetch the campaign JSON via CORS:
  the JSON response will need `Access-Control-Allow-Origin` for the
  embedding hosts (server-side — owner's decision, not done in code here).
  Same-origin embeds need no header. The script itself is a classic script
  and needs no CORS.
- Cache lifetime of the script should be long (rarely changes); the JSON
  short enough for campaign updates to propagate (owner decides at wiring
  time; publishers can also bust with `?v=`).

## Local preview

```
cd responsive_ads
python3 -m http.server 8123
```

Open `http://127.0.0.1:8123/preview.html`. Slots cover every tier and
orientation: horizontal banners (728x90 down to the 220px floor, fixed and
auto height), vertical layouts (160x600 skyscraper, 300x250 rectangle,
300x600 half-page), forced dark and forced German instances, and the
below-floor empty slot. Page theme button mimics the site's toggle.

Two dropdowns pin every slot for wording checks: **Campaign** (`Mixed
(default)` = normal rotation, plus each campaign id) and, once a campaign is
chosen, **Variant** (`Mixed (all variants)` plus that campaign's variant
ids from its manifest). Picking a variant shows it in all 14 slots at once;
selection is kept in `sessionStorage` (`aios-embed:preview-campaign` /
`aios-embed:preview-variant`) and restored on reload. When you add a
campaign file, add its id to the `CAMPAIGNS` array at the top of the
inline script in `preview.html`.

A third dropdown, **Language**, overrides the browser language for every
slot (`Auto (browser)` restores normal detection). It lists every locale
available in the campaign's variant files (fetched dynamically on load) and
overrides per-slot `data-aios-ad-lang` attributes too — so you can preview
Japanese on s11 even though it normally forces German. Selection persists in
`sessionStorage` (`aios-embed:preview-lang`).

The last slot is resizable for manual fit checks: drag its corner handle
(bottom-right) to change width and height, the label above shows the live
px size, and the ad re-fits (tier/brand/scale) as you drag.

## Tests

`tests/embed-check.js` is a playwright MCP snippet (same style as
`website/tests/browser/*.js`): serve this folder on `127.0.0.1:8123`, then
run the snippet against `http://127.0.0.1:8123/preview.html`. 32 checks:
tier selection and orientation per slot, headline scale factor, empty
below the floor, theme resolution and override, language resolution and
override, UTM parameters (including variant id), locale prefix, re-fit on
resize without clipping, `prefers-color-scheme` fallback, per-session
variant rotation (all variants shown once before looping) and the
storage-blocked fallback. `preview-light.png` / `preview-dark.png` in the
same folder are generated screenshots (regenerate after visual changes).
