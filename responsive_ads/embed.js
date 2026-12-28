(function () {
	'use strict';

	if (window.__aiosEmbedLoaded) return;
	window.__aiosEmbedLoaded = true;

	const MIN_WIDTH = 220;
	const MIN_WIDTH_PORTRAIT = 120;
	const MIN_HEIGHT = 36;
	const AUTO_HEIGHT_MIN = 40;
	const TIGHT_HEIGHT_MAX = 60;
	const TITLE_SCALES = [1, 0.9, 0.8, 0.7];
	const TITLE_SCALES_UP = [1.1, 1.2, 1.3, 1.45, 1.6];
	const BRAND_SCALES = [1, 1.15, 1.3, 1.45, 1.6];
	const RTL_LANGS = ['ar', 'he', 'fa', 'ur'];
	const COPY_MIN_RATIO = 0.4;
	const LANDSCAPE_CONFIGS = [['full', 'row'], ['full', 'stack'], ['full', 'row', 'column'], ['full', 'stack', 'column'], ['mid', 'row'], ['compact', 'show'], ['compact', 'row'], ['mid', 'row', 'column'], ['compact', 'show', 'column'], ['compact', 'row', 'column'], ['minimal', 'row']];
	const PORTRAIT_CONFIGS = [['full', 'stack'], ['mid', 'row'], ['compact', 'row'], ['minimal', 'row']];

	const CSS = `
:host{
	all:initial;display:block;width:100%;height:100%;
	color-scheme:light;
	--aios-paper:var(--paper,var(--aios-fb-paper));
	--aios-surface:var(--surface,var(--aios-fb-surface));
	--aios-ink:var(--ink,var(--aios-fb-ink));
	--aios-ink-soft:var(--ink-soft,var(--aios-fb-ink-soft));
	--aios-line:var(--line,var(--aios-fb-line));
	--aios-accent:var(--accent,var(--aios-fb-accent));
	--aios-accent-ink:var(--accent-ink,var(--aios-fb-accent-ink));
	--aios-radius:var(--radius,var(--aios-fb-radius));
	--aios-radius-pill:var(--radius-pill,var(--aios-fb-radius-pill));
	--aios-shadow:var(--shadow,var(--aios-fb-shadow));
	--aios-font:var(--font,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif);
	--aios-fs-title:var(--fs-xl,1.05rem);
	--aios-fs-text:var(--fs-md,0.85rem);
	--aios-fs-cta:var(--fs-md,0.85rem);
	--aios-fs-brand:var(--fs-xs,0.75rem);
	--aios-nav-glow:var(--nav-glow,var(--aios-fb-nav-glow));
	--aios-fb-paper:#fafaf7;--aios-fb-surface:#ffffff;--aios-fb-ink:#111418;
	--aios-fb-ink-soft:#4a5058;--aios-fb-line:#e4e2da;--aios-fb-accent:#2563eb;
	--aios-fb-accent-ink:#ffffff;--aios-fb-radius:14px;
	--aios-fb-radius-pill:999px;--aios-fb-shadow:0 5px 15px rgb(17 20 24 / 8%);
	--aios-fb-nav-glow:rgb(37 99 235 / 55%);
}
:host([data-theme="dark"]){
	color-scheme:dark;
	--aios-fb-paper:#101216;--aios-fb-surface:#181b21;--aios-fb-ink:#eceae4;
	--aios-fb-ink-soft:#a3a8b0;--aios-fb-line:#2a2e36;--aios-fb-accent:#3b82f6;
	--aios-fb-accent-ink:#ffffff;--aios-fb-shadow:0 5px 15px rgb(0 0 0 / 45%);
	--aios-fb-nav-glow:rgb(59 130 246 / 55%);
}
.aios-root{
	position:relative;
	display:flex;width:100%;height:100%;
	background:var(--aios-surface);
	border:1px solid var(--aios-line);
	border-radius:var(--aios-radius);
	box-shadow:var(--aios-shadow);
	box-sizing:border-box;
	overflow:hidden;
	font-family:var(--aios-font);
}
.aios-orbs{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.aios-watermark{
	position:absolute;inset:0;pointer-events:none;
	background-repeat:no-repeat;background-position:center;background-size:contain;
	opacity:.14;
}
.aios-row{
	position:relative;z-index:1;
	display:flex;align-items:center;justify-content:center;gap:14px;
	width:100%;height:100%;
	padding:10px 16px;box-sizing:border-box;
	overflow:hidden;
}
.aios-row[hidden]{display:none}
.aios-row[data-tight="1"]{padding:6px 12px;gap:10px}
.aios-row[data-tight="1"] .aios-cta{padding:calc(7px * var(--aios-up-scale,1)) calc(14px * var(--aios-up-scale,1))}
.aios-brand{
	display:flex;align-items:center;gap:8px;flex:0 0 auto;
	color:var(--aios-ink-soft);white-space:nowrap;
}
.aios-brand-logo{width:calc(28px * var(--aios-brand-scale,1));height:calc(28px * var(--aios-brand-scale,1));flex:0 0 auto}
.aios-row[data-tight="1"] .aios-brand-logo{width:calc(22px * var(--aios-brand-scale,1));height:calc(22px * var(--aios-brand-scale,1))}
.aios-brand-text{
	font-size:calc(var(--aios-fs-text) * var(--aios-brand-scale,1));font-weight:600;line-height:1.2;letter-spacing:.02em;
	overflow:hidden;text-overflow:ellipsis;
}
.aios-copy{display:flex;flex-direction:column;justify-content:center;gap:3px;min-width:0;flex:0 1 auto}
.aios-title{
	margin:0;font-size:calc(var(--aios-fs-title) * var(--aios-title-scale,1));font-weight:600;line-height:1.25;min-width:max-content;
	color:var(--aios-ink);white-space:nowrap;
}
.aios-text{
	margin:0;font-size:calc(var(--aios-fs-text) * var(--aios-up-scale,1));line-height:1.35;
	color:var(--aios-ink-soft);
}
.aios-cta{
	flex:0 0 auto;display:inline-block;
	padding:calc(9px * var(--aios-up-scale,1)) calc(16px * var(--aios-up-scale,1));
	border-radius:var(--aios-radius-pill);
	background:var(--aios-accent);color:var(--aios-accent-ink);
	font-size:calc(var(--aios-fs-cta) * var(--aios-up-scale,1));font-weight:600;line-height:1;
	text-decoration:none;white-space:nowrap;
}
.aios-cta:hover,.aios-cta:focus-visible{filter:brightness(1.08);outline:2px solid var(--aios-accent);outline-offset:2px}
.aios-row:hover .aios-brand,.aios-row:hover .aios-title,.aios-row:hover .aios-text,.aios-row:hover .aios-cta{animation:aios-nav-glow-pulse .9s ease-out 1}
.aios-row:focus-within .aios-brand,.aios-row:focus-within .aios-title,.aios-row:focus-within .aios-text,.aios-row:focus-within .aios-cta{animation:aios-nav-glow-focus-pulse .9s ease-out 1}
.aios-row.aios-flash-intro .aios-brand,.aios-row.aios-flash-intro .aios-title,.aios-row.aios-flash-intro .aios-text,.aios-row.aios-flash-intro .aios-cta{animation:aios-nav-glow-pulse .9s ease-out 1}
@keyframes aios-nav-glow-pulse{
	0%,100%{text-shadow:0 0 0 rgb(0 0 0 / 0%);filter:drop-shadow(0 0 0 rgb(0 0 0 / 0%))}
	45%{text-shadow:0 0 5px var(--aios-nav-glow),0 0 11px var(--aios-nav-glow);filter:drop-shadow(0 0 2px var(--aios-nav-glow))}
}
@keyframes aios-nav-glow-focus-pulse{
	0%,100%{text-shadow:0 0 0 rgb(0 0 0 / 0%);filter:drop-shadow(0 0 0 rgb(0 0 0 / 0%))}
	45%{text-shadow:0 0 5px var(--aios-nav-glow),0 0 11px var(--aios-nav-glow);filter:drop-shadow(0 0 2px var(--aios-nav-glow))}
}
@media (prefers-reduced-motion: reduce){
	.aios-row:hover .aios-brand,.aios-row:hover .aios-title,.aios-row:hover .aios-text,.aios-row:hover .aios-cta,
	.aios-row:focus-within .aios-brand,.aios-row:focus-within .aios-title,.aios-row:focus-within .aios-text,.aios-row:focus-within .aios-cta,
	.aios-row.aios-flash-intro .aios-brand,.aios-row.aios-flash-intro .aios-title,.aios-row.aios-flash-intro .aios-text,.aios-row.aios-flash-intro .aios-cta{animation:none}
}
.aios-row[data-tier="mid"] .aios-brand{display:none}
.aios-row[data-brand="stack"] .aios-brand{flex-direction:column;gap:4px}
.aios-row[data-brand="stack"] .aios-brand-logo{width:calc(40px * var(--aios-brand-scale,1));height:calc(40px * var(--aios-brand-scale,1))}
.aios-row[data-brand="stack"] .aios-brand-text{font-size:calc(var(--aios-fs-title) * var(--aios-brand-scale,1))}
.aios-row[data-orient="portrait"]{flex-direction:column;gap:12px;padding:16px 12px}
.aios-row[data-orient="portrait"] .aios-copy{align-items:center;text-align:center}
.aios-row[data-orient="portrait"] .aios-text{text-align:center}
.aios-row[data-orient="portrait"] .aios-brand{flex:0 1 auto;min-width:0}
.aios-row[data-orient="portrait"] .aios-brand-text{white-space:normal;min-width:0;overflow:visible;text-overflow:unset}
.aios-row[data-wrap="1"] .aios-title{white-space:normal;min-width:0}
.aios-row[data-tier="compact"] .aios-brand,.aios-row[data-tier="compact"] .aios-text{display:none}
.aios-row[data-tier="compact"][data-brand="show"] .aios-brand{display:flex}
.aios-row[data-tier="minimal"] .aios-brand,.aios-row[data-tier="minimal"] .aios-text,.aios-row[data-tier="minimal"] .aios-copy{display:none}
.aios-row[data-layout="column"]{flex-direction:column;gap:10px}
.aios-row[data-layout="column"] .aios-copy{flex:0 0 auto;align-items:center}
.aios-row[data-layout="column"] .aios-title{text-align:center}
.aios-row[data-layout="column"] .aios-text{text-align:center}
`;

	const PROCESSED_SCRIPTS = new WeakSet();
	const PROCESSED_TARGETS = new Set();

	function warn(message) {
		console.warn('[aios-embed]', message);
	}

	function resolveTheme(explicit) {
		if (explicit === 'light' || explicit === 'dark') return explicit;
		const attr = document.documentElement.getAttribute('data-theme');
		if (attr === 'light' || attr === 'dark') return attr;
		return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
	}

	function resolveLang(cfg, override) {
		const languages = cfg.languages || {};
		if (override && languages[override]) return override;
		const wanted = navigator.languages || (navigator.language ? [navigator.language] : []);
		for (const tag of wanted) {
			const norm = String(tag || '').toLowerCase();
			if (!norm) continue;
			if (languages[norm]) return norm;
			const base = norm.split('-')[0];
			if (base && languages[base]) return base;
		}
		if (languages.en) return 'en';
		return Object.keys(languages)[0] || null;
	}

	function ctaHref(cfg, lang, campaign, variantId) {
		const own = cfg.languages[lang] || {};
		const base = own.url || cfg.url;
		const url = new URL(lang === 'en' ? '' : lang + '/', base);
		const query = new URLSearchParams(url.search);
		query.set('utm_source', location.hostname);
		query.set('utm_medium', 'embed');
		query.set('utm_campaign', campaign);
		if (variantId) query.set('utm_content', variantId);
		url.search = query.toString();
		return url.toString();
	}

	function pickVariant(variants, campaign) {
		const ids = variants.filter((v) => typeof v === 'string' && v);
		if (ids.length === 0) return null;
		if (ids.length === 1) return ids[0];
		const key = 'aios-embed:v1:' + campaign;
		let queue = [];
		try {
			const raw = sessionStorage.getItem(key);
			const parsed = JSON.parse(raw);
			if (Array.isArray(parsed)) queue = parsed.filter((v) => typeof v === 'string' && ids.includes(v));
		} catch (e) {}
		if (queue.length === 0) {
			queue = ids.slice();
			for (let i = queue.length - 1; i > 0; i--) {
				const j = Math.floor(Math.random() * (i + 1));
				const t = queue[i]; queue[i] = queue[j]; queue[j] = t;
			}
		}
		const next = queue.shift();
		try { sessionStorage.setItem(key, JSON.stringify(queue)); } catch (e) {}
		return next;
	}

	function rgbToHsl(r, g, b) {
		r /= 255; g /= 255; b /= 255;
		const max = Math.max(r, g, b), min = Math.min(r, g, b);
		const l = (max + min) / 2;
		let h = 0, s = 0;
		if (max !== min) {
			const d = max - min;
			s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
			if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
			else if (max === g) h = (b - r) / d + 2;
			else h = (r - g) / d + 4;
			h /= 6;
		}
		return { h: h * 360, s: s * 100 };
	}

	function parseColor(str) {
		let m = String(str || '').trim().match(/rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)/i);
		if (m) return rgbToHsl(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
		m = String(str || '').trim().match(/^#?([0-9a-f]{6})$/i);
		if (m) {
			const n = parseInt(m[1], 16);
			return rgbToHsl((n >> 16) & 255, (n >> 8) & 255, n & 255);
		}
		return null;
	}

	function makeOrbs(hostEl, rootEl, canvasEl) {
		const ctx = canvasEl.getContext('2d');
		if (!ctx) return { recolor() {}, resize() {} };
		const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
		let blobs = [];
		let raf = 0;
		let tween = null;
		const view = { w: 0, h: 0 };

		function accentHsl() {
			let v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
			if (!v) v = getComputedStyle(hostEl).getPropertyValue('--aios-fb-accent').trim();
			return parseColor(v) || { h: 215, s: 65 };
		}

		function palette() {
			const accent = accentHsl();
			if (hostEl.dataset.theme === 'dark') {
				return { h: accent.h, sMin: Math.max(20, Math.min(90, accent.s - 30)), sRange: 35, lMin: 18, lRange: 37, a: 0.45 };
			}
			return { h: accent.h, sMin: Math.max(10, Math.min(80, accent.s - 30)), sRange: 35, lMin: 80, lRange: 13, a: 1 };
		}

		function size() {
			const w = rootEl.clientWidth;
			const h = rootEl.clientHeight;
			if (!w || !h) return false;
			view.w = w;
			view.h = h;
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvasEl.width = Math.floor(w * dpr);
			canvasEl.height = Math.floor(h * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			const dim = Math.min(w, h);
			canvasEl.style.filter = 'blur(' + Math.round(Math.max(6, Math.min(50, dim * 0.09))) + 'px)';
			return true;
		}

		function makeBlob() {
			const p = palette();
			const dim = Math.min(view.w, view.h);
			return {
				r: Math.max(4, dim * (0.08 + Math.random() * 0.08)),
				x: Math.random() * view.w,
				y: Math.random() * view.h,
				h: p.h,
				s: Math.floor(Math.random() * p.sRange + p.sMin),
				l: Math.floor(Math.random() * p.lRange + p.lMin),
				a: p.a,
				ax: Math.random() * 4 - 2,
				ay: Math.random() * 4 - 2
			};
		}

		function buildBlobs() {
			const count = Math.max(3, Math.min(8, Math.round((view.w * view.h) / 40000)));
			blobs = [];
			for (let i = 0; i < count; i++) blobs.push(makeBlob());
		}

		function draw() {
			ctx.clearRect(0, 0, view.w, view.h);
			for (const b of blobs) {
				ctx.beginPath();
				ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2, false);
				ctx.fillStyle = 'hsla(' + b.h + ',' + b.s + '%,' + b.l + '%,' + b.a + ')';
				ctx.fill();
			}
		}

		function lerp(a, b, t) { return a + (b - a) * t; }

		function lerpHue(a, b, t) {
			let d = b - a;
			if (d > 180) d -= 360;
			if (d < -180) d += 360;
			return a + d * t;
		}

		function applyTween(now) {
			if (!tween) return;
			let t = (now - tween.start) / tween.dur;
			if (t >= 1) t = 1;
			for (let i = 0; i < blobs.length; i++) {
				blobs[i].h = lerpHue(tween.from[i].h, tween.to[i].h, t);
				blobs[i].s = lerp(tween.from[i].s, tween.to[i].s, t);
				blobs[i].l = lerp(tween.from[i].l, tween.to[i].l, t);
				blobs[i].a = lerp(tween.from[i].a, tween.to[i].a, t);
			}
			if (t >= 1) tween = null;
		}

		function recolor() {
			if (!blobs.length) return;
			const p = palette();
			const from = [];
			const to = [];
			for (const b of blobs) {
				from.push({ h: b.h, s: b.s, l: b.l, a: b.a });
				to.push({ h: p.h, s: Math.floor(Math.random() * p.sRange + p.sMin), l: Math.floor(Math.random() * p.lRange + p.lMin), a: p.a });
			}
			if (reduceMotion.matches) {
				for (let i = 0; i < blobs.length; i++) {
					blobs[i].h = to[i].h; blobs[i].s = to[i].s; blobs[i].l = to[i].l; blobs[i].a = to[i].a;
				}
				draw();
				return;
			}
			tween = { from, to, start: performance.now(), dur: 1500 };
		}

		function step(now) {
			const sp = Math.max(0.15, Math.min(1, Math.min(view.w, view.h) / 1080));
			for (const b of blobs) {
				b.x += Math.cos(b.ax) * sp;
				b.y += Math.sin(b.ay) * sp;
				if (b.x < -b.r) b.x = view.w + b.r;
				if (b.x > view.w + b.r) b.x = -b.r;
				if (b.y < -b.r) b.y = view.h + b.r;
				if (b.y > view.h + b.r) b.y = -b.r;
				b.ax += 0.002;
				b.ay += 0.002;
			}
			applyTween(now || performance.now());
			draw();
			raf = window.requestAnimationFrame(step);
		}

		function stop() {
			if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
		}

		function start() {
			stop();
			draw();
			if (!reduceMotion.matches) raf = window.requestAnimationFrame(step);
		}

		function resize() {
			const hadBlobs = blobs.length > 0;
			if (!size()) return;
			if (!hadBlobs) buildBlobs();
			draw();
		}

		buildBlobsGuarded();
		start();

		window.addEventListener('resize', resize);
		document.addEventListener('visibilitychange', () => {
			if (document.visibilityState === 'hidden') stop();
			else start();
		});
		const onReduce = () => start();
		if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', onReduce);

		function buildBlobsGuarded() {
			if (size()) buildBlobs();
		}

		return { recolor, resize };
	}

	function mount(tag) {
		const id = tag.getAttribute('data-aios-ad-target') || '';
		const target = id ? document.getElementById(id) : null;
		if (!target) {
			warn('target not found: #' + id);
			return false;
		}
		if (PROCESSED_TARGETS.has(id)) return true;
		PROCESSED_TARGETS.add(id);

		if (!tag.src) {
			warn('script tag has no src');
			return true;
		}
		const campaign = tag.getAttribute('data-aios-ad-campaign') || 'promo';
		const themeOverride = tag.getAttribute('data-aios-ad-theme');
		const langOverride = tag.getAttribute('data-aios-ad-lang');
		const manifestUrl = new URL('campaigns/' + encodeURIComponent(campaign) + '.json', tag.src);

		if (getComputedStyle(target).display === 'inline') target.style.display = 'block';

		const hostEl = document.createElement('div');
		hostEl.className = 'aios-ad';
		target.appendChild(hostEl);
		const root = hostEl.attachShadow({ mode: 'open' });
		root.innerHTML = '<style>' + CSS + '</style>'
			+ '<div class="aios-root" role="group">'
			+ '<canvas class="aios-orbs" aria-hidden="true"></canvas>'
			+ '<div class="aios-watermark" aria-hidden="true" hidden></div>'
			+ '<div class="aios-row" data-tier="full" hidden>'
			+ '<span class="aios-brand"><img class="aios-brand-logo" alt="" width="28" height="28" hidden><span class="aios-brand-text"></span></span>'
			+ '<div class="aios-copy">'
			+ '<p class="aios-title"></p>'
			+ '<p class="aios-text"></p>'
			+ '</div>'
			+ '<a class="aios-cta" target="_blank" rel="noopener"></a>'
			+ '</div></div>';

		const rootDiv = root.querySelector('.aios-root');
		const row = root.querySelector('.aios-row');
		const brandEl = root.querySelector('.aios-brand');
		const brandTextEl = root.querySelector('.aios-brand-text');
		const logoEl = root.querySelector('.aios-brand-logo');
		const watermarkEl = root.querySelector('.aios-watermark');
		let logoOk = false;

		function sizeWatermark() {
			const w = target.clientWidth;
			const h = target.clientHeight;
			if (!w || !h || !logoEl.naturalWidth) return;
			const box = 0.9 * Math.min(w, h);
			const scale = box / Math.max(logoEl.naturalWidth, logoEl.naturalHeight);
			watermarkEl.style.backgroundSize = Math.round(logoEl.naturalWidth * scale) + 'px ' + Math.round(logoEl.naturalHeight * scale) + 'px';
		}
		const titleEl = root.querySelector('.aios-title');
		const textEl = root.querySelector('.aios-text');
		const ctaEl = root.querySelector('.aios-cta');
		const copyEl = root.querySelector('.aios-copy');
		const fitEls = [brandEl, titleEl, textEl, ctaEl];
		const orb = makeOrbs(hostEl, rootDiv, root.querySelector('.aios-orbs'));

		hostEl.dataset.theme = resolveTheme(themeOverride);
		if (!themeOverride) {
			const apply = () => { hostEl.dataset.theme = resolveTheme(); orb.recolor(); };
			const mq = window.matchMedia('(prefers-color-scheme: dark)');
			if (mq.addEventListener) mq.addEventListener('change', apply);
			new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });
		}

		const fit = () => {
			const cfg = mount.cfg;
			if (!cfg) return;
			const w = target.clientWidth;
			const h = target.clientHeight;
			const autoH = h < AUTO_HEIGHT_MIN;
			const rectW = target.getBoundingClientRect().width;
			if (rectW < (h > w ? MIN_WIDTH_PORTRAIT : MIN_WIDTH) || (!autoH && h < MIN_HEIGHT)) {
				row.setAttribute('hidden', '');
				watermarkEl.hidden = true;
				return;
			}
			row.dataset.tight = !autoH && h < TIGHT_HEIGHT_MAX ? '1' : '0';
			row.dataset.orient = h > w ? 'portrait' : 'landscape';
			row.dataset.wrap = (h > w || (!autoH && h >= TIGHT_HEIGHT_MAX)) ? '1' : '0';
			const configs = h > w ? PORTRAIT_CONFIGS : LANDSCAPE_CONFIGS;
			const clipped = (el) => el.offsetWidth > 0 && el.scrollWidth > el.clientWidth + 1;
			const naturalWidth = (el) => {
				if (!el.offsetWidth) return 0;
				const prev = el.style.width;
				el.style.width = 'max-content';
				const n = el.offsetWidth;
				el.style.width = prev;
				return n;
			};
			const squeezed = () => {
				if (!copyEl.offsetWidth) return false;
				const nat = Math.max(naturalWidth(titleEl), naturalWidth(textEl));
				return nat > 0 && copyEl.clientWidth < COPY_MIN_RATIO * nat;
			};
			const overlaps = () => {
				const rects = fitEls.filter((el) => el.offsetWidth > 0).map((el) => el.getBoundingClientRect());
				for (let i = 0; i < rects.length; i++) {
					for (let j = i + 1; j < rects.length; j++) {
						const a = rects[i], b = rects[j];
						if (a.right > b.left && b.right > a.left && a.bottom > b.top && b.bottom > a.top) return true;
					}
				}
				return false;
			};
			for (const [tier, brand, layout] of configs) {
				row.dataset.tier = tier;
				row.dataset.brand = brand;
				row.dataset.layout = layout || 'row';
				for (const scale of TITLE_SCALES) {
					row.style.setProperty('--aios-title-scale', String(scale));
					row.style.setProperty('--aios-up-scale', '1');
					row.style.setProperty('--aios-brand-scale', '1');
					row.removeAttribute('hidden');
					const tooWide = row.scrollWidth > w + 1
						|| clipped(brandEl) || clipped(titleEl) || clipped(textEl) || clipped(ctaEl)
						|| overlaps();
					const tooTall = !autoH && row.scrollHeight > h + 1;
					if (!tooWide && !tooTall && !squeezed()) {
						let bestBrand = 1;
						if (getComputedStyle(brandEl).display !== 'none') {
							for (let bi = 1; bi < BRAND_SCALES.length; bi++) {
								const bs = BRAND_SCALES[bi];
								row.style.setProperty('--aios-brand-scale', String(bs));
								const bw = row.scrollWidth > w + 1
									|| clipped(brandEl) || clipped(titleEl) || clipped(textEl) || clipped(ctaEl)
									|| overlaps();
								const bh = !autoH && row.scrollHeight > h + 1;
								if (bw || bh) break;
								bestBrand = bs;
							}
							row.style.setProperty('--aios-brand-scale', String(bestBrand));
						}
						if (scale === 1) {
							let bestTitle = 1;
							for (const us of TITLE_SCALES_UP) {
								row.style.setProperty('--aios-title-scale', String(us));
								row.style.setProperty('--aios-up-scale', String(us));
								const uw = row.scrollWidth > w + 1
									|| clipped(brandEl) || clipped(titleEl) || clipped(textEl) || clipped(ctaEl)
									|| overlaps();
								const uh = !autoH && row.scrollHeight > h + 1;
								if (uw || uh) break;
								bestTitle = us;
							}
							row.style.setProperty('--aios-title-scale', String(bestTitle));
							row.style.setProperty('--aios-up-scale', String(bestTitle));
						}
						const brandHidden = getComputedStyle(brandEl).display === 'none';
						watermarkEl.hidden = !(logoOk && brandHidden);
						if (autoH) target.style.minHeight = hostEl.offsetHeight + 'px';
						return;
					}
				}
				row.style.setProperty('--aios-title-scale', '1');
				row.style.setProperty('--aios-up-scale', '1');
				row.style.setProperty('--aios-brand-scale', '1');
			}
			watermarkEl.hidden = true;
			row.style.setProperty('--aios-title-scale', '1');
			row.style.setProperty('--aios-up-scale', '1');
			row.style.setProperty('--aios-brand-scale', '1');
			row.setAttribute('hidden', '');
		};
		mount.cfg = null;

		const apply = (cfg, variantId) => {
			const lang = resolveLang(cfg, langOverride);
			if (!lang) {
				warn('campaign has no languages');
				return;
			}
			const texts = cfg.languages[lang];
			rootDiv.setAttribute('dir', texts.dir || (RTL_LANGS.indexOf(lang) >= 0 ? 'rtl' : 'ltr'));
			rootDiv.setAttribute('aria-label', texts.title || campaign);
			brandTextEl.textContent = cfg.brand || '';
			if (cfg.logo) {
				const url = new URL(cfg.logo, manifestUrl).href;
				logoEl.onerror = () => { logoOk = false; logoEl.hidden = true; watermarkEl.hidden = true; fit(); };
				logoEl.onload = () => { logoOk = true; sizeWatermark(); fit(); };
				logoEl.src = url;
				logoEl.hidden = false;
				watermarkEl.style.backgroundImage = 'url("' + url + '")';
			} else {
				logoEl.hidden = true;
				watermarkEl.hidden = true;
			}
			titleEl.textContent = texts.title || '';
			textEl.textContent = texts.text || '';
			ctaEl.textContent = texts.cta || '';
			ctaEl.href = ctaHref(cfg, lang, campaign, variantId);
			if (!introPlayed) {
				introPlayed = true;
				row.classList.add('aios-flash-intro');
			}
			mount.cfg = cfg;
			fit();
		};

		let introPlayed = false;
		row.addEventListener('animationend', (event) => {
			if (event.animationName === 'aios-nav-glow-pulse') row.classList.remove('aios-flash-intro');
		});
		rootDiv.addEventListener('click', (event) => {
			if (ctaEl.contains(event.target)) return;
			ctaEl.click();
		});

		if (window.ResizeObserver) {
			let scheduled = false;
			new ResizeObserver(() => {
				if (scheduled) return;
				scheduled = true;
				requestAnimationFrame(() => { scheduled = false; fit(); orb.resize(); sizeWatermark(); });
			}).observe(target);
		} else {
			window.addEventListener('resize', fit);
		}

		fetch(manifestUrl, { credentials: 'omit' })
			.then((response) => {
				if (!response.ok) throw new Error('HTTP ' + response.status);
				return response.json();
			})
			.then((manifest) => {
				const variants = Array.isArray(manifest.variants) ? manifest.variants : null;
				if (!variants) {
					apply(manifest, null);
					return null;
				}
				const variantId = pickVariant(variants, campaign);
				if (!variantId) throw new Error('campaign has no variants');
				const variantUrl = new URL('campaigns/' + encodeURIComponent(campaign) + '/' + encodeURIComponent(variantId) + '.json', tag.src);
				return fetch(variantUrl, { credentials: 'omit' })
					.then((response) => {
						if (!response.ok) throw new Error('HTTP ' + response.status);
						return response.json();
					})
					.then((variantData) => {
						const cfg = { brand: manifest.brand, logo: manifest.logo, url: manifest.url, languages: variantData.languages };
						apply(cfg, variantId);
					});
			})
			.catch((err) => warn('config failed (' + manifestUrl.href + '): ' + err.message));

		return true;
	}

	function init() {
		let pending = false;
		for (const tag of document.querySelectorAll('script[data-aios-ad-target]')) {
			if (PROCESSED_SCRIPTS.has(tag)) continue;
			PROCESSED_SCRIPTS.add(tag);
			if (!mount(tag)) pending = true;
		}
		if (pending && document.readyState === 'loading') {
			document.addEventListener('DOMContentLoaded', init, { once: true });
		}
	}

	init();
})();
