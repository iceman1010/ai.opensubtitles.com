(function () {
	'use strict';

	var langNames = {};

	function el(id) {
		return document.getElementById(id);
	}

	function i18n(id) {
		const node = document.getElementById(id);
		return node ? Object.assign({}, node.dataset) : {};
	}

	function esc(value) {
		return String(value === undefined || value === null ? '' : value)
			.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
	}

	function meta(name) {
		const node = document.querySelector('meta[name="' + name + '"]');
		return node ? node.getAttribute('content') || '' : '';
	}

	function localePrefix() {
		return meta('locale-prefix');
	}

	function showError(box, message) {
		box.textContent = message;
		box.hidden = false;
	}

	function setButtonBusy(button, busy, label) {
		const span = button.querySelector('.btn-label');
		if (!span) return;
		if (busy) {
			span.dataset.original = span.textContent;
			span.textContent = label;
			button.disabled = true;
		} else {
			span.textContent = span.dataset.original || span.textContent;
			button.disabled = false;
		}
	}

	function formatSize(fileName) {
		const match = /(\d+(?:[.,]\d+)?)\s?(KB|MB|GB)/i.exec(fileName || '');
		return match ? match[1] + ' ' + match[2].toUpperCase() : null;
	}

	function formatDate(iso) {
		if (!iso) return null;
		try {
			return new Date(iso).toLocaleDateString();
		} catch (e) {
			return null;
		}
	}

	function make(tag, className, text) {
		const node = document.createElement(tag);
		if (className) node.className = className;
		if (text !== undefined) node.textContent = text;
		return node;
	}

	function tpl(id) {
		var t = document.getElementById(id);
		if (!t || !t.content || !t.content.firstElementChild) throw new Error('Missing template: ' + id);
		return t.content.firstElementChild.cloneNode(true);
	}

	function icon(name) {
		const svg = tpl('tpl-icon');
		svg.querySelector('use').setAttribute('href', '#icon-' + name);
		return svg;
	}

	function iconBtn(classes, label, iconName, iconOnly) {
		const btn = make('button', classes);
		btn.type = 'button';
		btn.appendChild(icon(iconName));
		if (iconOnly) {
			btn.setAttribute('aria-label', label);
			btn.title = label;
		} else {
			btn.appendChild(make('span', 'btn-label', label));
		}
		return btn;
	}

	// Loads a script once (resolves immediately when already loaded).
	// WARNING: marker becomes a DOMStringMap key (script.dataset[marker]) and
	// must be a valid JS identifier — NO HYPHENS. dataset['a-b'] THROWS
	// synchronously and the load silently dies (incident 2026-12-22,
	// seasonal.js used 'seasonal-fw'). label exists only for the error message.
	function loadScript(src, marker, label) {
		return new Promise((resolve, reject) => {
			const existing = document.querySelector('script[data-' + marker + '="1"]');
			if (existing) return resolve();
			const script = document.createElement('script');
			script.src = src;
			script.dataset[marker] = '1';
			script.onload = resolve;
			script.onerror = () => reject(new Error('Failed to load ' + label));
			document.head.appendChild(script);
		});
	}

	function storedCountry() {
		try { return (localStorage.getItem('cf_country') || '').toUpperCase(); } catch (e) { return ''; }
	}

	function country(cb) {
		if (!cb) return;
		const cached = storedCountry();
		if (cached) return cb(cached);
		if (!window.fetch) return cb('');
		fetch('/cdn-cgi/trace').then((res) => res.text()).then((text) => {
			const match = /(?:^|\n)loc=([A-Za-z]{2})(?:\n|$)/.exec(text || '');
			const cc = match ? match[1].toUpperCase() : '';
			if (cc) { try { localStorage.setItem('cf_country', cc); } catch (e) {} }
			cb(cc);
		}).catch(() => cb(''));
	}

	const FLAGS = '/lib/circle-flags/';
	const LANG_COUNTRY = {
		ab: 'ge', af: 'za', sq: 'al', am: 'et', ar: 'sa', an: 'es', hy: 'am', as: 'in', at: 'es',
		'az-az': 'az', eu: 'es', be: 'by', bn: 'bd', bs: 'ba', br: 'fr', bg: 'bg', my: 'mm', ca: 'es',
		'zh-ca': 'hk', 'zh-cn': 'cn', 'zh-tw': 'tw', hr: 'hr', cs: 'cz', da: 'dk', pr: 'af', 'es-mx': 'mx',
		ze: 'cn', nl: 'nl', en: 'gb', et: 'ee', ex: 'es', fi: 'fi', fr: 'fr', gd: 'gb-sct', gl: 'es', ka: 'ge',
		de: 'de', el: 'gr', he: 'il', hi: 'in', hu: 'hu', is: 'is', ig: 'ng', id: 'id', ga: 'ie',
		it: 'it', ja: 'jp', kn: 'in', kk: 'kz', km: 'kh', ko: 'kr', lv: 'lv', lt: 'lt', lb: 'lu',
		mk: 'mk', ms: 'my', ml: 'in', ma: 'in', mr: 'in', mn: 'mn', me: 'me', nv: 'us', ne: 'np',
		se: 'sami', no: 'no', oc: 'fr', or: 'in', fa: 'ir', pl: 'pl', 'pt-pt': 'pt', 'pt-br': 'br',
		pm: 'mz', ps: 'af', ro: 'ro', ru: 'ru', sx: 'in', sr: 'rs', sd: 'pk', si: 'lk', sk: 'sk',
		sl: 'si', so: 'so', 'az-zb': 'ir', es: 'es', sp: 'es', ea: 'mx', sw: 'tz', sv: 'se', sy: 'sy',
		tl: 'ph', ta: 'in', tt: 'ru', te: 'in', 'tm-td': 'tl', th: 'th', tr: 'tr', tk: 'tm', uk: 'ua',
		ur: 'pk', uz: 'uz', vi: 'vn', cy: 'gb-wls'
	};

	function displayName(code) {
		const key = String(code || '').toLowerCase();
		const loc = document.documentElement.lang || 'en';
		if (window.Intl && Intl.DisplayNames) {
			try {
				const name = new Intl.DisplayNames([loc], { type: 'language' }).of(key);
				if (name && name !== key) return name;
			} catch (e) {}
		}
		return null;
	}

	function langName(code) {
		const key = String(code || '').toLowerCase();
		return displayName(key) || langNames[key] || key.toUpperCase();
	}

	function langFlagSrc(code) {
		const key = String(code || '').toLowerCase();
		const nf = window.LangFlag;
		if (nf) {
			const flag = nf.flagFor(key, nf.country());
			if (flag) return FLAGS + flag + '.svg';
		}
		const explicit = LANG_COUNTRY[key];
		if (explicit) return FLAGS + explicit + '.svg';
		const m = /^([a-z]{2,8})-([a-z]{2})$/.exec(key);
		if (m) return FLAGS + m[2] + '.svg';
		const base = key.split('-')[0];
		return LANG_COUNTRY[base] ? FLAGS + LANG_COUNTRY[base] + '.svg' : null;
	}

	function langBadge(code) {
		const key = String(code || '').toLowerCase();
		const src = langFlagSrc(key) || FLAGS + 'xx.svg';
		const node = tpl('tpl-lang-badge');
		const img = node.querySelector('img');
		img.src = src;
		img.alt = langName(key);
		img.dataset.lang = key;
		node.appendChild(document.createTextNode(langName(key)));
		return node;
	}

	async function loadLangNames() {
		try {
			const list = await AI.searchLanguages();
			langNames = {};
			list.forEach((lang) => { langNames[lang.language_code] = lang.language_name; });
			return list;
		} catch (e) {
			langNames = { en: 'English' };
			throw e;
		}
	}

	function posterUrlFor(featureId) {
		const s = String(featureId);
		return 'https://s8.opensubtitles.com/features/' + s.slice(-1) + '/' + s.slice(-2, -1) + '/' + s.slice(-3, -2) + '/' + s + '.jpg';
	}

	function posterBox(imgUrl, title) {
		if (imgUrl) {
			const node = tpl('tpl-poster');
			node.dataset.poster = imgUrl;
			node.dataset.title = title || '';
			const img = node.querySelector('img');
			img.src = imgUrl;
			img.alt = title || '';
			return node;
		}
		return tpl('tpl-poster-empty');
	}

	async function fetchSubtitleContent(fileId) {
		const data = await AI.downloadSubtitleFile(fileId);
		if (data && data.link) {
			const res = await fetch(data.link);
			return res.text();
		}
		if (data && data.file) return data.file;
		throw new Error('No subtitle content in response');
	}

	function fillSelect(select, items, valueKey, labelKey, preferred, placeholder) {
		select.innerHTML = '';
		if (placeholder) {
			const ph = document.createElement('option');
			ph.value = '';
			ph.textContent = placeholder;
			select.appendChild(ph);
		}
		for (const item of items) {
			const option = document.createElement('option');
			option.value = item[valueKey];
			option.textContent = item[labelKey];
			select.appendChild(option);
		}
		if (preferred && select.querySelector('option[value="' + preferred + '"]')) select.value = preferred;
		else if (placeholder) select.value = '';
	}

	function apiIds(apis) {
		if (Array.isArray(apis)) return apis.map((a) => typeof a === 'string' ? a : a.name || a.id).filter(Boolean);
		if (apis && typeof apis === 'object') {
			return Object.keys(apis).map((key) => apis[key] && apis[key].name ? apis[key].name : key);
		}
		return [];
	}

	function baseLanguage(code) {
		return String(code || '').split(/[-_]/)[0].toLowerCase();
	}

	function remapLanguage(code, languages) {
		if (!code) return '';
		if (languages.some((l) => l.language_code === code)) return code;
		const base = baseLanguage(code);
		const hit = languages.find((l) => baseLanguage(l.language_code) === base);
		return hit ? hit.language_code : '';
	}

	function fmtCredits(value) {
		return value.toFixed(5).replace(/0+$/, '').replace(/\.$/, '');
	}

	function track(name, params) {
		if (!window.Common.analyticsGranted || typeof window.gtag !== 'function') return;
		window.gtag('event', name, params || {});
	}

	window.Common = {
		analyticsGranted: false,
		el: el,
		i18n: i18n,
		esc: esc,
		meta: meta,
		localePrefix: localePrefix,
		showError: showError,
		setButtonBusy: setButtonBusy,
		formatSize: formatSize,
		formatDate: formatDate,
		make: make,
		tpl: tpl,
		icon: icon,
		iconBtn: iconBtn,
		loadScript: loadScript,
		storedCountry: storedCountry,
		country: country,
		displayName: displayName,
		langName: langName,
		langFlagSrc: langFlagSrc,
		langBadge: langBadge,
		loadLangNames: loadLangNames,
		posterUrlFor: posterUrlFor,
		posterBox: posterBox,
		fetchSubtitleContent: fetchSubtitleContent,
		fillSelect: fillSelect,
		apiIds: apiIds,
		baseLanguage: baseLanguage,
		remapLanguage: remapLanguage,
		fmtCredits: fmtCredits,
		track: track
	};
})();
