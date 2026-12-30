// seasonal.js — decorative seasonal ornaments (Christmas, New Year, …).
// Fully config-driven via /assets/seasonal/config.json — see docs/SEASONAL.md.
// Everything runs client-side by design: pages are Cloudflare full-page cached,
// so the origin cannot geo-vary (same reason locale-prompt.js is client-side).
// Visitor country comes from Common.country() (cf_country / /cdn-cgi/trace).
// Renders nothing unless an event is active in the config, today's LOCAL date
// falls in its window, the visitor's country matches (or it is worldwide) and
// the slot physically fits the screen. '?season=<id>' forces an event for one
// pageview (date/country/enabled checks bypassed, viewport fitting still
// applies); '?season=none' suppresses all decorations. All decorations are
// aria-hidden and never interactive.
(function () {
	'use strict';

	var CFG_URL = '/assets/seasonal/config.json';
	var STORE_KEY = 'ai_seasonal_cfg';
	var STORE_TTL = 3600000; // 1h — config version bump + this TTL governs change latency
	var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
	var getCountry = window.Common && window.Common.country ? window.Common.country : function (cb) { cb(''); };
	var seasonalI18n = window.Common && window.Common.i18n ? window.Common.i18n('seasonal-i18n') : {};

	function saveData() {
		return !!(navigator.connection && navigator.connection.saveData);
	}

	function assetUrl(name) {
		return '/assets/seasonal/' + name + '.svg';
	}

	function loadConfig(cb) {
		var cached = null;
		try { cached = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) {}
		if (cached && cached.cfg && cached.fetched && Date.now() - cached.fetched < STORE_TTL) {
			return cb(cached.cfg);
		}
		var now = Date.now();
		fetch(CFG_URL).then(function (res) {
			return res.ok ? res.json() : null;
		}).then(function (cfg) {
			if (!cfg) return cb(cached && cached.cfg ? cached.cfg : null);
			try { localStorage.setItem(STORE_KEY, JSON.stringify({ cfg: cfg, fetched: now })); } catch (e) {}
			cb(cfg);
		}).catch(function () {
			cb(cached && cached.cfg ? cached.cfg : null);
		});
	}

	function monthDay() {
		var d = new Date();
		var m = d.getMonth() + 1;
		var day = d.getDate();
		return (m < 10 ? '0' + m : '' + m) + '-' + (day < 10 ? '0' + day : '' + day);
	}

	// MM-DD range; start > end wraps across the year boundary (12-29 → 01-02).
	function inFixedRange(md, start, end) {
		if (!start || !end) return false;
		return start <= end ? (md >= start && md <= end) : (md >= start || md <= end);
	}

	// explicit windows keyed by Gregorian year; a year may hold a single
	// [start, end] range OR a list of ranges (e.g. 2030's double Ramadan)
	function inExplicitRange(md, rec) {
		var occ = rec && rec.occurrences;
		var ranges = occ && occ[String(new Date().getFullYear())];
		if (!ranges) return false;
		if (ranges.length === 2 && typeof ranges[0] === 'string') ranges = [ranges];
		for (var i = 0; i < ranges.length; i++) {
			if (inFixedRange(md, ranges[i][0], ranges[i][1])) return true;
		}
		return false;
	}

	function inRegion(cc, cfg, ev) {
		if (!Array.isArray(ev.regions) || !ev.regions.length) return true;
		var groups = cfg.regions || {};
		for (var i = 0; i < ev.regions.length; i++) {
			if ((groups[ev.regions[i]] || []).indexOf(cc) !== -1) return true;
		}
		return false;
	}

	// chosen site language (lang-nav data-current), e.g. 'he' — lets an event
	// target readers of a locale anywhere, independent of their country
	function siteLocale() {
		var nav = document.getElementById('lang-nav');
		return nav && nav.dataset && nav.dataset.current ? nav.dataset.current : '';
	}

	var MONTHS = { january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11 };
	var WEEKDAYS = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };

	// 'nth-weekday': e.g. "4th Thursday of November" (Thanksgiving), computed —
	// no per-year tables. week: -1 = last occurrence. window: days active from
	// the computed day (inclusive).
	function inNthWeekdayWindow(rec, md) {
		var m = MONTHS[rec.month];
		var wd = WEEKDAYS[rec.weekday];
		if (m === undefined || wd === undefined || !rec.week) return false;
		var y = new Date().getFullYear();
		var daysInMonth = new Date(y, m + 1, 0).getDate();
		var day = 1 + ((wd - new Date(y, m, 1).getDay()) + 7) % 7;
		if (rec.week === -1) {
			day = daysInMonth - ((new Date(y, m, daysInMonth).getDay() - wd + 7) % 7);
		} else {
			day += (rec.week - 1) * 7;
			if (day > daysInMonth) return false; // no nth occurrence this year
		}
		var win = rec.window || 1;
		for (var d = 0; d < win; d++) {
			var dd = day + d;
			if (dd > daysInMonth) break;
			var mmpart = (m + 1 < 10 ? '0' : '') + (m + 1);
			var ddpart = (dd < 10 ? '0' : '') + dd;
			if (md === mmpart + '-' + ddpart) return true;
		}
		return false;
	}

	// '?season=' override: <event id> renders that event alone (any config id,
	// disabled ones included; date/country/locale/enabled checks bypassed),
	// 'none' suppresses everything, unknown values fall back to normal
	// behavior. Per pageview only — nothing is stored or persisted.
	function forcedSeason() {
		try {
			return new URLSearchParams(window.location.search).get('season');
		} catch (e) {
			return null;
		}
	}

	function activeEvents(cfg, cc) {
		var sl = siteLocale();
		var md = monthDay();
		return (cfg.events || []).filter(function (ev) {
			if (ev.enabled === false) return false;
			var rec = ev.recurrence || {};
			if (rec.type === 'fixed') {
				if (!inFixedRange(md, rec.start, rec.end)) return false;
			} else if (rec.type === 'explicit') {
				if (!inExplicitRange(md, rec)) return false;
			} else if (rec.type === 'nth-weekday') {
				if (!inNthWeekdayWindow(rec, md)) return false;
			} else {
				return false;
			}
			var countryHit = inRegion(cc, cfg, ev);
			var localeHit = Array.isArray(ev.locales) && ev.locales.indexOf(sl) !== -1;
			return countryHit || localeHit;
		});
	}

	// effect slots (snowfall) have no static form — any motion blocker drops them;
	// static image slots only lose their animation
	function slotDrops(name, spec, slot, w) {
		if (slot['min-viewport'] && w < slot['min-viewport']) return true;
		var isEffect = !!spec.effect;
		if (isEffect && reduceMotion.matches) return true;
		if (slot['static-under'] && w < slot['static-under'] && isEffect) return true;
		var savePolicy = slot['save-data'] || (isEffect ? 'skip' : 'static');
		if (saveData() && (savePolicy === 'skip' || isEffect)) return true;
		return false;
	}

	function motionFor(spec, slot, w) {
		var motion = (spec && spec.motion) || 'none';
		if (reduceMotion.matches) return 'none';
		if (saveData()) return 'none';
		if (slot && slot['static-under'] && w < slot['static-under']) return 'none';
		return motion;
	}

	function renderNav(asset, motion, greeting) {
		if (document.getElementById('seasonal-nav')) return;
		var header = document.querySelector('.site-header');
		var brand = header && header.querySelector('.brand');
		if (!header || !brand) return;
		// baseline = header height WITHOUT the ornament; if inserting it grows
		// the header (nav wraps into more rows) the ornament does not fit
		var baseH = header.getBoundingClientRect().height;
		var wrap = document.createElement('div');
		wrap.id = 'seasonal-nav';
		wrap.className = 'seasonal-nav';
		wrap.setAttribute('aria-hidden', 'true');
		var ornament = document.createElement('div');
		ornament.className = 'seasonal-nav-icon' + (motion !== 'none' ? ' seasonal-' + motion : '');
		ornament.style.backgroundImage = 'url("' + asset + '")';
		wrap.appendChild(ornament);
		if (greeting) {
			var text = document.createElement('span');
			text.className = 'seasonal-nav-text';
			text.textContent = greeting;
			wrap.appendChild(text);
		}
		header.insertBefore(wrap, brand.nextSibling);
		// keep it only when everything still sits on ONE line: no horizontal
		// overflow and no height growth (ornamental first to go — owner rule)
		var fits = header.scrollWidth <= header.clientWidth + 1
			&& header.getBoundingClientRect().height <= baseH + 1;
		if (!fits) {
			wrap.remove();
		}
	}

	function renderBackground(spec, motion) {
		if (document.getElementById('seasonal-bg')) return;
		if (spec.effect === 'snowfall') {
			renderSnowfall(assetUrl(spec.asset), spec.count || 20);
			return;
		}
		if (spec.effect === 'fireworks') {
			renderFireworks(spec);
			return;
		}
		var el = document.createElement('div');
		el.id = 'seasonal-bg';
		el.className = 'seasonal-fit-' + (spec.fit || 'contain') + (motion !== 'none' ? ' seasonal-' + motion : '');
		el.style.backgroundImage = 'url("' + assetUrl(spec.asset) + '")';
		el.setAttribute('aria-hidden', 'true');
		document.body.appendChild(el);
	}

	var fwInstance = null;
	var fwPaused = false;

	// fireworks-js is vendored at /lib/fireworks-js (MIT, see LICENSE there) and
	// lazy-loaded only while a fireworks effect is active. It mounts its own
	// canvas inside our layer; the layer keeps aria-hidden + pointer-events none.
	// marker 'seasonalfw' is hyphen-free on purpose — loadScript markers become
	// dataset keys and hyphens make them throw (see loadScript in common.js).
	function renderFireworks(spec) {
		var el = document.createElement('div');
		el.id = 'seasonal-bg';
		el.className = 'seasonal-fireworks';
		el.setAttribute('aria-hidden', 'true');
		document.body.appendChild(el);
		var opts = {
			autoresize: true,
			opacity: typeof spec.opacity === 'number' ? spec.opacity : 0.5,
			intensity: typeof spec.intensity === 'number' ? spec.intensity : 30,
			hue: {
				min: typeof spec['hue-min'] === 'number' ? spec['hue-min'] : 0,
				max: typeof spec['hue-max'] === 'number' ? spec['hue-max'] : 360
			},
			rocketsPoint: { min: 20, max: 80 },
			mouse: { click: false, move: false, max: 1 },
			sound: { enabled: false }
		};
		var mounted = el;
		window.Common.loadScript('/lib/fireworks-js/fireworks.umd.js', 'seasonalfw', 'fireworks-js').then(function () {
			if (!mounted.isConnected) return; // re-fit happened while loading
			var FW = window.Fireworks && (window.Fireworks.Fireworks || window.Fireworks.default);
			if (typeof FW !== 'function') return;
			fwInstance = new FW(mounted, opts);
			fwInstance.start();
		}).catch(function () {});
	}

	function setFireworksPaused(paused) {
		if (!fwInstance || paused === fwPaused) return;
		fwInstance.pause(); // toggle semantics in fireworks-js
		fwPaused = paused;
	}

	function stopFireworks() {
		if (!fwInstance) return;
		try { fwInstance.stop(true); } catch (e) {}
		fwInstance = null;
		fwPaused = false;
	}

	// random per-flake geometry via CSS vars: position, size, speed, wind
	// affinity, opacity; wind gusts: ~70% share gust group A (same duration +
	// delay -> they change direction together), the rest group B
	function renderSnowfall(asset, count) {
		var el = document.createElement('div');
		el.id = 'seasonal-bg';
		el.className = 'seasonal-snowfall';
		el.setAttribute('aria-hidden', 'true');
		for (var i = 0; i < count; i++) {
			var flake = document.createElement('div');
			flake.className = 'seasonal-flake';
			flake.style.left = (Math.random() * 100).toFixed(2) + '%';
			flake.style.setProperty('--s', (10 + Math.random() * 16).toFixed(1) + 'px');
			flake.style.setProperty('--d', (7 + Math.random() * 8).toFixed(2) + 's');
			flake.style.setProperty('--delay', (-Math.random() * 15).toFixed(2) + 's');
			var wind = document.createElement('div');
			wind.className = 'seasonal-flake-wind' + (Math.random() < 0.7 ? '' : ' seasonal-wind-b');
			wind.style.setProperty('--wind-a', ((0.3 + Math.random() * 0.7) * 4).toFixed(2) + 'vw');
			// slow random tumble around the flake's own center: the spin layer
			// carries NO translation, so the pivot is always the flake itself;
			// delta is a multiple of 60deg (6-fold symmetry) → seamless loop
			var sprite = document.createElement('div');
			sprite.className = 'seasonal-flake-inner';
			sprite.style.backgroundImage = 'url("' + asset + '")';
			var r0 = Math.round((Math.random() * 360 - 180) / 60) * 60;
			var spin = (2 + Math.round(Math.random() * 4)) * 60 * (Math.random() < 0.5 ? -1 : 1);
			sprite.style.setProperty('--r0', r0 + 'deg');
			sprite.style.setProperty('--r1', (r0 + spin) + 'deg');
			sprite.style.setProperty('--o', (0.4 + Math.random() * 0.3).toFixed(2));
			wind.appendChild(sprite);
			flake.appendChild(wind);
			el.appendChild(flake);
		}
		document.body.appendChild(el);
	}

	function renderCorner(asset) {
		var root = document.documentElement;
		root.style.setProperty('--seasonal-corner-img', 'url("' + asset + '")');
		root.classList.add('seasonal-corner');
	}

	function clearSeasonal() {
		stopFireworks();
		var nav = document.getElementById('seasonal-nav');
		if (nav) nav.remove();
		var bg = document.getElementById('seasonal-bg');
		if (bg) bg.remove();
		var root = document.documentElement;
		root.classList.remove('seasonal-corner');
		root.style.removeProperty('--seasonal-corner-img');
	}

	var lastCfg = null;
	var lastCC = '';

	function render(cfg, cc) {
		lastCfg = cfg;
		lastCC = cc;
		clearSeasonal();
		var forced = forcedSeason();
		var active;
		if (forced === 'none') {
			active = [];
		} else if (forced) {
			active = (cfg.events || []).filter(function (ev) { return ev.id === forced; });
			if (!active.length) active = activeEvents(cfg, cc);
		} else {
			active = activeEvents(cfg, cc);
		}
		if (!active.length) return;
		// one event per slot — higher priority wins a contested slot
		active.sort(function (a, b) { return (b.priority || 0) - (a.priority || 0); });
		var claims = {};
		active.forEach(function (ev) {
			Object.keys(ev.slots || {}).forEach(function (name) {
				if (!claims[name]) claims[name] = ev;
			});
		});
		var w = window.innerWidth;
		Object.keys(claims).forEach(function (name) {
			var ev = claims[name];
			var spec = (ev.slots || {})[name] || {};
			var slot = (cfg.slots || {})[name] || {};
			if (slotDrops(name, spec, slot, w)) return;
			if (name === 'nav-ornament') {
				renderNav(assetUrl(spec.asset), motionFor(spec, slot, w), spec.greeting ? seasonalI18n[spec.greeting] : '');
			} else if (name === 'background') {
				renderBackground(spec, motionFor(spec, slot, w));
			} else if (name === 'card-corner') {
				renderCorner(assetUrl(spec.asset));
			}
		});
	}

	document.addEventListener('visibilitychange', function () {
		document.documentElement.classList.toggle('seasonal-paused', document.hidden);
		setFireworksPaused(document.hidden);
	});

	// slots re-fit on resize/rotation: too-large decorations are removed
	var resizeTimer = 0;
	window.addEventListener('resize', function () {
		clearTimeout(resizeTimer);
		resizeTimer = setTimeout(function () {
			if (lastCfg) render(lastCfg, lastCC);
		}, 150);
	});

	loadConfig(function (cfg) {
		if (!cfg || cfg.enabled === false) return;
		getCountry(function (cc) {
			render(cfg, cc);
		});
	});
})();
