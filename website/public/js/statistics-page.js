(function () {
	const el = Common.el;
	const langBadge = Common.langBadge;
	const box = el('statistics-data');
	if (!box || !box.dataset.modelUrl) return;

	// Same name source as the nav language selector (lang-select.js):
	// SSR bar labels fall back to endonyms when PHP intl is missing, so
	// relabel them client-side in the selected UI language.
	function localizeSsrLangNames() {
		const loc = document.documentElement.lang || 'en';
		let dn = null;
		if (window.Intl && Intl.DisplayNames) {
			try { dn = new Intl.DisplayNames([loc, 'en'], { type: 'language' }); } catch (e) {}
		}
		if (!dn) return;
		const imgs = box.querySelectorAll('.stats-bars .lang-badge img[data-lang]');
		Array.prototype.forEach.call(imgs, (img) => {
			const code = img.dataset.lang;
			if (!code) return;
			let name = null;
			try { name = dn.of(code); } catch (e) {}
			if (!name || name.toLowerCase() === code.toLowerCase()) return;
			const text = name.charAt(0).toUpperCase() + name.slice(1);
			img.alt = text;
			Array.prototype.forEach.call(img.parentNode.childNodes, (node) => {
				if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) node.textContent = text;
			});
		});
	}

	if (box.dataset.ssr === '1') {
		localizeSsrLangNames();
		return;
	}

	const CACHE_KEY = 'ai_model_stats_v3';
	const CACHE_TTL = 3600000;
	const PALETTE = 10;
	const SVG_NS = 'http://www.w3.org/2000/svg';
	const DONUTS = {
		transcription: { svg: el('donut-transcribe'), legend: el('legend-transcribe'), valueKey: 'model', kind: 'transcription' },
		translation: { svg: el('donut-translate'), legend: el('legend-translate'), valueKey: 'model', kind: 'translation' },
		app_clients: { svg: el('donut-clients'), legend: el('legend-clients'), valueKey: 'client', kind: null }
	};
	const META = {
		transcription: { names: {}, prices: {} },
		translation: { names: {}, prices: {} }
	};
	// INTERIM fallback (owner-approved 2026-12-25; trimmed 2026-12-25 after the
	// owner fixed the backend catalog — /ai/info/services now serves the full
	// list with a proper "deepl_advanced" entry, verified 12/12 identical
	// responses). Kept ONLY for historical "deepl2" rows: that id is gone from
	// the catalog but still appears in the 28-day stats window. Catalog
	// values always win over these.
	const FALLBACK = {
		translation: {
			deepl2: { name: 'DeepL v2', price: 0.0003 }
		}
	};
	const BARS = {
		source_langs: el('bars-source'),
		target_langs: el('bars-target'),
		transcription_langs: el('bars-transcribe-langs')
	};
	const errorBox = el('stats-error');
	const lang = document.documentElement.lang || undefined;
	const fmt = (share) => (typeof share === 'number'
		? share.toLocaleString(lang, { maximumFractionDigits: 1 }) + ' %'
		: '–');

	function palette(i) {
		return 'var(--sc-' + ((i % PALETTE) + 1) + ')';
	}

	function label(value, isLang) {
		if (isLang && value === 'auto') {
			const text = box.dataset.autoLabel || value;
			const badge = document.createElement('span');
			badge.className = 'lang-badge';
			const img = document.createElement('img');
			img.className = 'lang-flag';
			img.src = '/lib/circle-flags/xx.svg';
			img.width = 15;
			img.height = 15;
			img.alt = text;
			badge.appendChild(img);
			badge.appendChild(document.createTextNode(text));
			return badge;
		}
		if (value === 'website' && box.dataset.websiteLabel) return document.createTextNode(box.dataset.websiteLabel);
		if (!isLang) return document.createTextNode(value);
		return langBadge(value);
	}

	async function loadModelMeta() {
		try {
			const services = await window.AI.servicesInfo();
			const sv = services && services.data && (services.data.services || services.data);
			const svKeys = { transcription: 'Transcription', translation: 'Translation' };
			for (const kind of Object.keys(META)) {
				const list = sv && sv[svKeys[kind]];
				if (Array.isArray(list)) {
					for (const item of list) {
						if (item && item.name) {
							const price = parseFloat(item.price);
							if (!(item.name in META[kind].names) && item.display_name) META[kind].names[item.name] = item.display_name;
							if (!(item.name in META[kind].prices) && isFinite(price)) META[kind].prices[item.name] = price;
						}
					}
				}
			}
		} catch (e) {}
	}

	function modelLabel(kind, id) {
		const m = META[kind];
		if (m && m.names[id]) return m.names[id];
		const f = FALLBACK[kind];
		return (f && f[id] && f[id].name) || id;
	}

	function costSuffix(kind, id) {
		let p = META[kind] && META[kind].prices[id];
		if (p === undefined) {
			const f = FALLBACK[kind];
			p = f && f[id] && f[id].price;
		}
		if (p === undefined) return '';
		const perUnit = kind === 'transcription' ? p * 60 : p * 1000;
		return '≈ ' + perUnit.toLocaleString(lang, { maximumFractionDigits: 2 });
	}

	function renderDonut(list, rows) {
		if (!list.svg || !list.legend) return;
		const card = list.svg.closest('.stats-card');
		if (!rows.length) {
			if (card) card.hidden = true;
			return;
		}
		if (card) card.hidden = false;
		const svg = list.svg;
		let acc = 0;
		rows.forEach((row, i) => {
			const slice = document.createElementNS(SVG_NS, 'circle');
			slice.setAttribute('cx', '21');
			slice.setAttribute('cy', '21');
			slice.setAttribute('r', '15.9155');
			slice.style.stroke = palette(i);
			slice.setAttribute('stroke-dasharray', row.share + ' ' + (100 - row.share));
			slice.setAttribute('stroke-dashoffset', String(25 - acc));
			svg.appendChild(slice);
			acc += row.share;

			const id = row[list.valueKey];
			let nameText;
			if (list.kind) {
				nameText = modelLabel(list.kind, id);
			} else if (id === 'website' && box.dataset.websiteLabel) {
				nameText = box.dataset.websiteLabel;
			} else {
				nameText = id;
			}
			const li = document.createElement('li');
			const dot = document.createElement('span');
			dot.className = 'legend-dot';
			dot.style.background = palette(i);
			li.appendChild(dot);
			const name = document.createElement('span');
			name.textContent = nameText;
			name.title = id;
			li.appendChild(name);
			const cost = costSuffix(list.kind, row[list.valueKey]);
			const costSpan = document.createElement('span');
			costSpan.className = 'legend-cost';
			costSpan.textContent = cost || '';
			li.appendChild(costSpan);
			const share = document.createElement('span');
			share.className = 'legend-share';
			share.textContent = fmt(row.share);
			li.appendChild(share);
			list.legend.appendChild(li);
		});
		svg.removeAttribute('hidden');
		const wrap = svg.closest('.donut-wrap');
		if (wrap) wrap.removeAttribute('hidden');
	}

	function renderBars(ul, rows) {
		if (!ul) return;
		const card = ul.closest('.stats-card');
		if (!rows.length) {
			if (card) card.hidden = true;
			return;
		}
		if (card) card.hidden = false;
		rows.forEach((row) => {
			const li = document.createElement('li');
			const labelCell = document.createElement('span');
			labelCell.className = 'bar-label';
			labelCell.appendChild(label(row.lang, true));
			const track = document.createElement('span');
			track.className = 'bar-track';
			const fill = document.createElement('span');
			fill.className = 'bar-fill';
			fill.style.width = Math.max(row.share, 0) + '%';
			track.appendChild(fill);
			const value = document.createElement('span');
			value.className = 'bar-value';
			value.textContent = fmt(row.share);
			li.title = fmt(row.share);
			li.appendChild(labelCell);
			li.appendChild(track);
			li.appendChild(value);
			ul.appendChild(li);
		});
	}

	function clearCharts() {
		// idempotent render: wipe SSR leftovers (if any) so the client render
		// can never append a second copy of the charts
		for (const kind of Object.keys(DONUTS)) {
			if (DONUTS[kind].legend) DONUTS[kind].legend.textContent = '';
			if (DONUTS[kind].svg) DONUTS[kind].svg.querySelectorAll('circle').forEach((c) => c.remove());
		}
		for (const kind of Object.keys(BARS)) {
			if (BARS[kind]) BARS[kind].textContent = '';
		}
	}

	function render(data) {
		clearCharts();
		for (const kind of Object.keys(DONUTS)) {
			const rows = Array.isArray(data[kind]) ? data[kind] : [];
			renderDonut(DONUTS[kind], rows);
		}
		for (const kind of Object.keys(BARS)) {
			const rows = Array.isArray(data[kind]) ? data[kind] : [];
			renderBars(BARS[kind], rows);
		}
	}

	let cached = null;
	try {
		const raw = sessionStorage.getItem(CACHE_KEY);
		if (raw) {
			const saved = JSON.parse(raw);
			if (saved && saved.data && Date.now() - saved.ts < CACHE_TTL) cached = saved.data;
		}
	} catch (e) {}
	async function init() {
		let data = cached;
		if (!data) {
			try {
				const res = await fetch(box.dataset.modelUrl);
				data = res.ok ? await res.json() : null;
				if (!data || !Array.isArray(data.transcription) || !Array.isArray(data.translation)) {
					throw new Error('bad payload');
				}
				try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: data })); } catch (e) {}
			} catch (e) {
				if (errorBox) errorBox.hidden = false;
				return;
			}
		}
		await loadModelMeta();
		render(data);
	}

	init();
})();
