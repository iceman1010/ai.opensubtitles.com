# ai.opensubtitles.com — Website

SEO-first demo & marketing site. PHP 8.3 + FatFreeFramework, server-rendered,
vanilla JS, no build step. All API calls happen in browser JS (direct or via the
existing same-domain proxy); PHP only renders pages. 

## Run (dev)

    composer install
    cp app/config.local.php.example app/config.local.php   # then set your Api-Key in it
    php -S localhost:8080 -t public public/index.php

Then open http://localhost:8080 (German pages under /de/...).

`app/config.local.php` is git-ignored and holds deployment-local values
(currently the public Api-Key). `app/config.php` ships with `'api_key' => ''`;
`App::boot()` merges the local file over it when present. Missing local file =
site renders but API calls fail with empty Api-Key. Production needs the same
file deployed next to `config.php` (not via git).

## Structure

    public/          webroot: index.php bootstrap, .htaccess, js assets
    app/
      App.php        boot: config (+ git-ignored config.local.php overrides),
                     theme UI paths, locale, routes
      config.php     theme, locales, api proxy base, cache TTL (no secrets)
      routes.php     route table (plain PHP array)
      Controllers/   one class per page group (render-only)
      Services/      Locale, PricingCache, StatsCache
    ui/
      base/          shared base templates (fallback layer)
      themes/        theme packs; templates here override base
    dict/            F3 lexicon: en.json (source of truth), de.json, es.json,
                     fr.json, pt-BR.json, tr.json, it.json, ar.json, ru.json, pl.json, ja.json, ko.json, id.json, vi.json, th.json, hi.json, uk.json, sk.json, cs.json, ro.json, nl.json, sv.json, da.json, fi.json, no.json, el.json, hu.json, he.json, bg.json, hr.json, sr.json, sl.json, lt.json, lv.json, et.json, sq.json, mk.json, ca.json, is.json, be.json, bs.json, ms.json, fa.json, af.json, gl.json, az.json, uz.json, ur.json, pt.json, zh-CN.json, tl.json, zh-TW.json (all keys
                     present in each; missing
                     keys would fall back to EN. NOTE: multi-part filenames
                     must uppercase the region — F3 turns LANGUAGE "pt-br"
                     into file "pt-BR.json"; URL prefix stays lowercase
                     /pt-br/) + _context.json (key notes for translators;
                     not loaded by F3)
    js/              vanilla JS: api client, mediainfo/ffmpeg glue, upload, polling
    vendor/          composer packages (fatfree core)
    cache/           pricing cache (file-based)

## Notes

- Theme switching: set `theme` in `app/config.php`; theme templates in
  `ui/themes/<name>/` override `ui/base/`. Stylesheets live in `ui/css/<name>/`
  as numbered source files (`00-tokens.css` first) and are joined + minified
  server-side: an F3 route (`app/App.php`, `Web::minify()`, per-file mtime
  cache) serves them at `/assets/css/<name>/main.css`; `Base::render` adds a
  `?v=<max-mtime>` cache-buster. Edit the sources, reload — no build step.
  F3 CACHE is on (`App::boot`) and the route has a 1-year TTL: browsers get
  `max-age=31536000` + 304 revalidation; any source edit changes the `?v=`,
  so a fresh build is guaranteed on the next reload.
- Dark/light toggle rides CSS tokens (`data-theme` attribute), preference in
  localStorage, defaults to `prefers-color-scheme`.
- Locale: URLs are `/` (en) and `/de/...`; `app/config.php` `languages` map
  (locale => label + flag + English `name` + optional `flag_overrides`) is the
  single source of truth for available languages. `App::boot()` wraps all main route handlers
  so `Services\Locale::apply()` runs before each controller — dict lookups in
  controllers (e.g. `page_title`) resolve the request's locale. First visit
  without a `site_locale` cookie gets an ask-first client-side modal
  (`public/js/locale-prompt.js` in the core-tail bundle): the suggested
  language comes from `navigator.languages` first, then the Cloudflare
  visitor country (`/cdn-cgi/trace` → config `geo_map`); the origin never
  redirects on headers (homepage is full-page cached at the CDN anyway).
  With a pinned cookie, locale-less URLs 302 to the pinned locale (bots carry
  no cookie and never see that redirect — one language per URL for crawlers).
  All internal `<a href>` page links in templates are locale-aware via the
  `lp` hive var (`{{ @lp }}/faq`; empty for en) — new templates must use it
  on page links, never on assets. JS `location.href` navigations stay plain
  and rely on the cookie redirect. The header language popover
  (`public/js/lang-select.js`, nav-menu pattern) overrides: sets the cookie
  (1y) and navigates via the page's hreflang alternates; labels render in the
  current UI language via browser-native `Intl.DisplayNames` (no library).
- Language flags: circular SVGs vendored in `public/lib/circle-flags/`
  (source: github.com/HatScripts/circle-flags, gh-pages snapshot 2026-09-30,
  MIT, full set: 430 flags, ~1.7 MB — user-approved 2026-09-30). Each
  language has a default flag plus optional per-country overrides (visitor
  country -> flag) for politically ambiguous languages (en: gb default,
  us/ca/au/nz/in overrides — user-approved 2026-09-30; future
  language->flag mappings are delegated to the agent, recorded in plan.md).
  The visitor country is detected **client-side** via Cloudflare's edge
  endpoint `/cdn-cgi/trace` (`loc=XX`, all plans, proxied zones only),
  cached in `localStorage` (`cf_country`), and swaps default flags after
  render — the HTML stays identical for every visitor, so Cloudflare
  full-page caching stays safe. Without Cloudflare (dev) flags fall back to
  the defaults. Search results reuse the same logic (`window.LangFlag`
  exported by `lang-select.js` + `LANG_COUNTRY` map in `search-page.js`):
  the subtitle card's language pill shows the circle flag plus the full
  language name (API list first, `Intl.DisplayNames` fallback); languages
  without a mapped flag use the generic gray `xx.svg`.
- Login gate by country (`login_gate_countries` in `app/config.php`,
  overridden in `config.local.php` — uppercase ISO codes, same style as
  `cookie_banner_countries`): visitors from listed countries must be logged
  in to use the subtitle pages (`/search/file/@id`, `/search/legacy/@id`).
  The list reaches JS via the `login-gate-countries` meta tag in
  `layout.html`; `subtitle-page.js` resolves the country through
  `Common.country()` (Cloudflare `/cdn-cgi/trace`, cached in `cf_country`)
  BEFORE any API call and, for a listed country without a login token,
  hides the card and redirects to `/login` with a return URL
  (`ai_redirect_after_login`). Client-side on purpose: the HTML stays
  identical for every visitor (Cloudflare full-page caching stays safe)
  and login state lives only in the browser (no PHP sessions). Unknown
  country (no Cloudflare, e.g. dev) = not gated; to test locally set
  `localStorage.cf_country = 'SG'`.
- Model/pricing cache: `Services\PricingCache` fetches `/info/services` +
  `/info/credits` into `cache/pricing.json` (6 h TTL, `pricing_cache_ttl`),
  feeding `/pricing` and llms.txt. Force-refresh: `GET /cache/clear?key=…`
  (`Controllers\Cache`, key hardcoded there) — refetches immediately and
  returns old/new `fetched_at` as JSON, 404 on a wrong key; on a failed API
  fetch it deletes the stale file so the next page hit retries instead of
  waiting out another full TTL. A failed fetch alone would keep stale data
  for another 6 h (`markFailedAttempt` re-stamps `fetched_at`).
- Statistics cache: `Services\StatsCache` fetches the public GA4 model-stats
  Apps Script JSON (`APP.stats_url`) into `cache/statistics.json` (1 h TTL,
  `stats_cache_ttl`), feeding server-side rendered charts on `/statistics`
  (joined with `PricingCache` for display names and credit rates). On a cold
  or empty server cache, `public/js/statistics-page.js` falls back to
  client-side fetching.

### API reference page (`/api-docs`)
- Generated from the OpenAPI spec `assets/opensubtitles_openapi.json` (single
  source of truth). After editing the JSON run
  `python3 assets/generate_api_docs.py` (rewrites `ui/base/api.html`) and
  `php tests/clear_f3_cache.php`.
- The generator validates its own output: well-formed XML (F3 requirement),
  exactly 2 F3 tokens, no broken internal anchors. Spec descriptions may
  contain `{{...}}` placeholders — these are entity-encoded so F3 never sees
  them. The spec's `..open_api.json/paths/...` cross-links become same-page
  anchors.
- Served by `Controllers\ApiDocs` + `ui/base/api.html`; page chrome wording
  lives in the `apidocs.*` dict keys (en + de). Content itself is English-only
  (it is the spec's text).
- Adding a language: add one entry to the `languages` map in
  `app/config.php` (`label` + `flag` + optional `flag_overrides`) —
  routing, auto-forward, menu row, JS flags map, and hreflang all derive
  from it. Vendor the needed SVGs into `public/lib/circle-flags/`
  (lowercase ISO names matching the config values). Translate the dict via
  `docs/scripts/dict_tools.py` (`init` → merge batches → `check`/`leftover`;
  it catches duplicate keys, key drift vs en.json and lost `{n}` 
  placeholders — never hand-write a full dict file in one go). Every key
  needs a translator note in `dict/_context.json` (same key set as
  en.json; F3 never loads it — lexicon only loads `dict/<locale>.json`).
  Long-form `ui/base/content/<section>/<locale>.html` blocks are optional
  per locale and fall back to EN. Extend `tests/locale-redirect.sh` and
  this README's language list.
- Auth handoff: the site and the web client (`/ai-web`, same origin) share
  localStorage keys (`ai_opensubtitles_token*`, `ai_opensubtitles_config`);
  a login on the site carries over — the client verifies the cached token
  (`tokenLogin()`) without a second login, and "remember me" also stores the
  public Api-Key in the shared config so the client can auto-relogin after
  token expiry. Logout on either side logs out both.
- Pricing page renders from `cache/pricing.json`, refreshed from
  `api_base_server` (config) when older than 6h. Empty until configured.
  Refresh is serialized via `flock` on `cache/pricing.json.lock`, and a
  failed refresh re-dates the existing cache (or writes an empty
  placeholder) so stale data is served and the API is retried no sooner
  than the next 6h window — no per-request retry storm during outages.
  Model cards show credit prices (max 5 decimals) plus a computed USD line
  (1 credit = $0.01, config `credit_usd_rate`; per 1,000 chars / per minute).
  A "Credit packages" card grid (from POST `/ai/info/credits`, public, no
  Api-Key, same cache) is rendered server-side for anonymous visitors and
  crawlers; `/buy` stays the logged-in purchase flow. Each card has a
  "Purchase now" button (`public/js/pricing.js`): anonymous -> /login with
  return redirect to /pricing; logged in -> fetches checkout URLs from
  `/ai/credits/buy` (matched by package name) and opens checkout in a new
  tab. (In-page iframe modal was tried and reverted: shop sends
  frame-blocking headers.)
- Pricing "Real-world examples" calculator (between the model tables and
  credit packages): eight selectable example cards — three films (The Matrix,
  Inception, Toy Story) plus five series episodes (Simpsons "Marge vs. the
  Monorail" + "Last Exit to Springfield", The Office "Dinner Party", Breaking
  Bad "Ozymandias", Game of Thrones "Hardhome") — with the poster as
  full-card background (OpenSubtitles feature
  CDN, path derived from `feature_id`; inline style attr, cover/centered,
  portrait `aspect-ratio:2/3`, title centered on top, metadata stack pinned
  to the card bottom via `margin-top:auto`). Episode cards show the SERIES
  name as the prominent title with episode title + season/episode code in a
  smaller line beneath (`.example-episode`); film cards keep a plain title,
  no episode line. Cards show runtime, subtitle
  language, cue count, word count and the exact subtitle character count
  measured from each example's real downloaded English SRT (constants in
  `Controllers\Pricing::EXAMPLES`; measured + poster-verified via
  `docs/scripts/examples_research.py`). A muted note under the tables (dict
  `pricing.examples_note`, all 51 locales) spells out the dialogue-density
  insight: subtitle text per minute varies wildly between titles, so for
  translation the character count — not runtime — is what drives cost.
  Selecting a card scrolls the results into view only when less than 25%
  of them are visible (none of that yank on large screens) and plays the
  one-shot nav-glow blue flash on the cost tables every time they re-render. Layout: a carousel at ALL widths —
  exactly 3 cards per view on tablet/desktop (`flex-basis:
  calc((100% - 2 * var(--gap)) / 3)` from `$bp-tablet` up), one card + peek
  on smaller viewports; prev/next buttons visible whenever scrollable.
  Selecting a card recomputes both cost
  tables (one row per model, credits only — no USD by decision, discounts
  vary): transcription = per-second price × runtime seconds, translation =
  per-character price × subtitle characters, totals shown as whole credits
  rounded up (matches billing; llms pricing.md states "totals are rounded
  up"). The controller server-renders
  the default movie (first card) so no-JS visitors still see real numbers;
  `public/js/pricing.js` re-renders on selection from a JSON payload
  (`#pricing-examples-data`, `PricingCache->raw()` unformatted prices —
  stays correct when API prices change). The section is anchorable as
  `/pricing#examples` (`id="examples"`, `scroll-margin-top` clears the
  sticky header) — the cost teasers on `/transcribe` and `/translate` link
  there. Selecting a card with pointer/tap
  also scrolls the results region to the viewport top and moves focus there
  (`tabindex="-1"`; keyboard arrow selection keeps radio focus so the
  radiogroup stays arrow-navigable — announced via the aria-live region
  instead). Unit-word labels are dict keys
  in the SHARED `units.*` namespace (`common.*`/`nav.*`/`units.*` are the
  only cross-page namespaces — see docs/scripts/README.md), translated in
  all 51 locales 2026-12-10 — register calibrated per locale from its own
  `pricing.lead`/`per_min`/`per_kchars`
  translations); llms.txt pricing.md is generated
  separately and does not include this section.
- Cost teasers on `/transcribe` and `/translate` (2026-12-10): a
  server-rendered `.cost-teaser` section between the how-it-works steps and
  the features block — the first movie/character numbers of the pricing
  calculator as a mini table (3 cheapest models, credits rounded up, same
  `Pricing::EXAMPLES` constants via `Pricing::setTeaser()`, hidden when the
  pricing cache is empty). Page-unique dict keys (`transcribe.calc_*`,
  `translate.calc_*` — SEO: genuinely different wording per page), unit
  words from the shared `units.*` namespace; translated in all 51 locales
  same-day via `dict_tools.py merge-all` (2 batches 26+24).
- ffmpeg.wasm + mediainfo.js + subsrt-ts are self-hosted in `public/lib/`
  (`ffmpeg/`, `mediainfo/`, `subsrt-ts/`).
- Subtitle previews (search results, dashboard/job files) open in a modal with
  a virtualized cue list (`public/js/subtitle-viewer.js`, parsed with
  subsrt-ts): format badge, cue count, duration, text/cue-number search.
  Non-subtitle content falls back to the raw text view. The font-size buttons
  scale both views.
- Deep links & handoff state: `/search/imdb/{id}`, `/search/imdb/parent/{id}`
  (imdb_id with or without the `tt` prefix — normalized server-side in
  `Search::deepLink()`), `/search/file/{file_id}` (single-subtitle detail
  page, noindex) and `/search/legacy/{legacy_subtitle_id}` (same detail page
  keyed on the classic `attributes.legacy_subtitle_id`, resolved to the real
  `file_id` client-side) are render-only routes reusing the search/new-job
  pages; ids come from API responses (`feature_details.imdb_id`,
  `files[].file_id`, `attributes.legacy_subtitle_id`; public URL patterns
  documented in `ui/md/search.md`). The detail pages accept `?language={code}`;
  every visitor gets an on-page translate-options block (model select
  preselected to one supporting the requested language, source-language select
  preselected from the subtitle's database language,
  target-language select,
  cost estimate — balance and the whole-file total need a login) and the choices
  ride as `lang` (the selected
  source language) + `to_lang` inside
  `ai_newjob_pending` to preselect /new; anonymous visitors are sent to login on
  Translate and the code carries through. Cross-page state
  rides sessionStorage: `ai_resume_search` (search login-resume),
  `ai_subtitle_pending` + `ai_redirect_after_login` (anonymous detail-page
  actions resume after login), `ai_newjob_pending` (`lang` = subtitle source
  language, `to_lang` = requested target language, `model` = translation
  engine; Translate button hands
  the subtitle to /new, which builds an in-memory File and skips AI language
  detection; handoff arrivals auto-press the submit button one second after
  the form is ready — stash-less visits are never affected).
- Local dev runs on whatever PHP is installed; production target is PHP 8.3+.

### Google Analytics custom events
- All custom GA4 events go through `Common.track()` (consent-gated) — never
  call gtag from page files. Event catalog, GA4 Admin registration state,
  naming/PII rules and verification: `docs/ANALYTICS.md`.

