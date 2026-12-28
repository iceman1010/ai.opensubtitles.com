async (page) => {
	const BASE = 'http://127.0.0.1:8123';
	const out = { steps: [] };
	const ok = (name, cond) => out.steps.push(name + ': ' + (cond ? 'OK' : 'FAIL'));

	await page.context().newCDPSession(page).then(c => c.send('Network.setCacheDisabled', { cacheDisabled: true }));
	await page.emulateMedia({ colorScheme: 'light' });
	await page.addInitScript(() => {
		try { sessionStorage.setItem('aios-embed:v1:promo', JSON.stringify(Array(30).fill('ai-subtitles-in-seconds'))); } catch (e) {}
	});
	await page.goto(BASE + '/preview.html', { waitUntil: 'load' });

	const snap = () => page.evaluate(() => {
		const read = (id) => {
			const host = document.getElementById(id).querySelector('.aios-ad');
			if (!host) return { mounted: false };
			const rootEl = host.shadowRoot.querySelector('.aios-root');
			const row = host.shadowRoot.querySelector('.aios-row');
			const cta = host.shadowRoot.querySelector('.aios-cta');
			const copy = host.shadowRoot.querySelector('.aios-copy');
			const hidden = row.hasAttribute('hidden');
			const nat = (el) => {
				if (!el || !el.offsetWidth) return 0;
				const prev = el.style.width;
				el.style.width = 'max-content';
				const n = el.offsetWidth;
				el.style.width = prev;
				return n;
			};
			const natMax = Math.max(nat(host.shadowRoot.querySelector('.aios-title')), nat(host.shadowRoot.querySelector('.aios-text')));
			return {
				mounted: true,
				tier: hidden ? 'none' : row.dataset.tier,
				theme: host.dataset.theme,
				orient: row.dataset.orient,
				brand: row.dataset.brand,
				layout: row.dataset.layout,
				scale: parseFloat(row.style.getPropertyValue('--aios-title-scale') || '1'),
				copyRatio: !hidden && copy.offsetWidth && natMax ? +(copy.clientWidth / natMax).toFixed(2) : null,
				dir: rootEl.getAttribute('dir'),
				label: rootEl.getAttribute('aria-label'),
				title: host.shadowRoot.querySelector('.aios-title').textContent,
				text: host.shadowRoot.querySelector('.aios-text').textContent,
				cta: cta.textContent,
				href: cta.href,
				visible: !hidden && row.offsetHeight > 0
			};
		};
		const ids = ['s1','s2','s3','s4','s5','s6','s7','s8','s9','s10','s11','s12','s13','s14','s16'];
		return ids.reduce((acc, id) => (acc[id] = read(id), acc), {});
	});

	await page.waitForFunction(() => {
		const host = document.querySelector('#s1 .aios-ad');
		if (!host || !host.shadowRoot) return false;
		const row = host.shadowRoot.querySelector('.aios-row');
		const title = host.shadowRoot.querySelector('.aios-title');
		return row && !row.hasAttribute('hidden') && title && title.textContent.length > 0;
	}, null, { timeout: 10000 });
	await page.waitForTimeout(300);
	let s = await snap();

	const promoVariants = {
		'ai-subtitles-in-seconds': {
			en: { title: 'AI subtitles in seconds', text: 'Translate, transcribe subtitles with AI.', cta: 'Try it now' },
			de: { title: 'KI-Untertitel in Sekunden', text: 'Untertitel per KI übersetzen und transkribieren', cta: 'Jetzt ausprobieren' }
		},
		'pick-model-and-price': {
			en: { title: 'You pick model and price', text: 'AI subtitles with a wide choice of models, from budget to premium.', cta: 'Try it now' },
			de: { title: 'Modell und Preis wählen', text: 'KI-Untertitel mit großer Modellauswahl – von günstig bis premium.', cta: 'Jetzt ausprobieren' }
		},
		'choose-your-ai-model': {
			en: { title: 'Choose your AI model', text: 'Translate or transcribe subtitles with the model you prefer.', cta: 'Try it now' },
			de: { title: 'Wähl dein KI-Modell', text: 'Untertitel übersetzen oder transkribieren – mit dem Modell deiner Wahl.', cta: 'Jetzt ausprobieren' }
		},
		'credits-never-expire': {
			en: { title: 'Credits that never expire', text: 'Subtitle translation & transcription. Save up to 30% on bigger packs.', cta: 'Try it now' },
			de: { title: 'Credits, die nie verfallen', text: 'Untertitel übersetzen & transkribieren. Bei größeren Paketen bis zu 30 % sparen.', cta: 'Jetzt ausprobieren' }
		},
		'find-any-language': {
			en: { title: 'Find subtitles in any language', text: 'Search our database — missing results are created on demand.', cta: 'Try it now' },
			de: { title: 'Untertitel in jeder Sprache finden', text: 'Unsere Datenbank durchsuchen – fehlende Ergebnisse entstehen bei Bedarf.', cta: 'Jetzt ausprobieren' }
		}
	};
	const promoVariantId = (href) => {
		const m = href.match(/[?&]utm_content=([^&]+)/);
		return m ? decodeURIComponent(m[1]) : '';
	};

	ok('s1-full-tier', s.s1.tier === 'full' && s.s1.visible);
	const s1Vid = promoVariantId(s.s1.href);
	const s1V = promoVariants[s1Vid] && promoVariants[s1Vid].en;
	ok('s1-english-default', !!s1V && s.s1.label === s1V.title && s.s1.title === s1V.title && s.s1.text === s1V.text && s.s1.cta === s1V.cta);
	ok('s1-utm-source-hostname', s.s1.href.includes('utm_source=127.0.0.1'));
	ok('s1-utm-medium-embed', s.s1.href.includes('utm_medium=embed'));
	ok('s1-utm-campaign-promo', s.s1.href.includes('utm_campaign=promo'));
	ok('s1-utm-content-variant', !!s1V && s.s1.href.includes('utm_content=' + s1Vid));
	ok('s1-no-locale-prefix-en', !s.s1.href.includes('127.0.0.1:8123/en') && s.s1.href.startsWith('https://ai.opensubtitles.com/'));

	ok('s2-auto-height-full', s.s2.tier === 'full' && s.s2.visible);
	ok('s3-full-tier-still-fits', s.s3.tier === 'full' && s.s3.visible);
	ok('s4-mid-tier', s.s4.tier === 'mid' && s.s4.visible);
	ok('s5-mid-tier-wraps', s.s5.tier === 'mid' && s.s5.visible);
	ok('s6-compact-tight', s.s6.tier === 'compact' && s.s6.visible);
	ok('s7-compact-scaled-headline', s.s7.tier === 'compact' && s.s7.visible && s.s7.scale === 0.8);
	ok('s8-empty-below-floor', s.s8.tier === 'none' && !s.s8.visible);
	ok('s9-full-tier-scaled-headline', s.s9.tier === 'full' && s.s9.visible && s.s9.scale === 0.8);
	ok('s10-dark-override', s.s10.theme === 'dark');
	const s11Vid = promoVariantId(s.s11.href);
	const s11V = promoVariants[s11Vid] && promoVariants[s11Vid].de;
	ok('s11-german-override', !!s11V && s.s11.label === s11V.title && s.s11.title === s11V.title && s.s11.text === s11V.text && s.s11.cta === s11V.cta);
	ok('s11-locale-prefix-de', s.s11.href.startsWith('https://ai.opensubtitles.com/de/') && s.s11.href.includes('utm_campaign=promo'));
	ok('s11-utm-content-variant', !!s11V && s.s11.href.includes('utm_content=' + s11Vid));
	ok('s12-portrait-skyscraper', s.s12.visible && s.s12.orient === 'portrait' && ['full', 'mid'].includes(s.s12.tier));
	ok('s13-rectangle-landscape', s.s13.visible && s.s13.orient === 'landscape' && s.s13.tier === 'full' && s.s13.layout === 'column');
	ok('s14-portrait-halfpage', s.s14.visible && s.s14.orient === 'portrait' && ['full', 'mid'].includes(s.s14.tier));
	ok('s16-ja-copy-not-squeezed', s.s16.visible && s.s16.tier === 'full' && s.s16.layout === 'column' && s.s16.copyRatio !== null && s.s16.copyRatio >= 0.4);

	ok('light-theme-follows-page', s.s1.theme === 'light' && s.s2.theme === 'light');

	// theme flip via html data-theme (site toggle behaviour)
	await page.click('#theme-toggle');
	await page.waitForTimeout(200);
	s = await snap();
	ok('dark-theme-follows-page', s.s1.theme === 'dark' && s.s10.theme === 'dark');
	await page.click('#theme-toggle');
	await page.waitForTimeout(200);

	// narrow the full-tier slot: must step down, never truncate
	await page.evaluate(() => { document.getElementById('s1').style.width = '400px'; });
	await page.waitForTimeout(400);
	const s1r = await page.evaluate(() => {
		const host = document.getElementById('s1').querySelector('.aios-ad');
		const row = host.shadowRoot.querySelector('.aios-row');
		const el = (c) => host.shadowRoot.querySelector('.' + c);
		const clipped = (c) => { const e = el(c); return e.offsetWidth > 0 && e.scrollWidth > e.clientWidth + 1; };
		const rects = ['aios-brand', 'aios-title', 'aios-text', 'aios-cta'].map(el).filter(e => e.offsetWidth > 0).map(e => e.getBoundingClientRect());
		let overlap = false;
		for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
			const a = rects[i], b = rects[j];
			if (a.right > b.left && b.right > a.left && a.bottom > b.top && b.bottom > a.top) overlap = true;
		}
		return {
			tier: row.dataset.tier,
			bad: row.scrollWidth > row.clientWidth + 1 || overlap
				|| ['aios-brand', 'aios-title', 'aios-text', 'aios-cta'].some(clipped)
		};
	});
	ok('s1-resize-no-clipping', s1r.tier !== 'none' && !s1r.bad);
	await page.evaluate(() => { document.getElementById('s1').style.width = '728px'; });

	// prefers-color-scheme fallback (no html data-theme, no override)
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.reload({ waitUntil: 'load' });
	await page.waitForFunction(() => {
		const host = document.querySelector('#s1 .aios-ad');
		if (!host || !host.shadowRoot) return false;
		const row = host.shadowRoot.querySelector('.aios-row');
		const title = host.shadowRoot.querySelector('.aios-title');
		return row && !row.hasAttribute('hidden') && title && title.textContent.length > 0;
	}, null, { timeout: 10000 });
	await page.waitForTimeout(300);
	s = await snap();
	ok('scheme-fallback-dark', s.s1.theme === 'dark');
	await page.emulateMedia({ colorScheme: 'light' });

	// variant rotation: shuffle-bag shows all variants once before looping (sessionStorage)
	await page.unrouteAll({ behavior: 'ignoreErrors' });
	const rotManifest = { brand: 'ai.opensubtitles.com', logo: 'https://ai.opensubtitles.com/assets/img/logo-64.png', url: 'https://ai.opensubtitles.com/', variants: ['alpha', 'beta'] };
	const rotVariants = {
		alpha: { languages: { en: { title: 'Alpha title', text: 'Alpha text.', cta: 'Alpha CTA' } } },
		beta: { languages: { en: { title: 'Beta title', text: 'Beta text.', cta: 'Beta CTA' } } }
	};
	const rotPage = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"></head><body>
	<div id="r1" style="width:728px;height:90px"></div>
	<script async src="${BASE}/embed.js" data-aios-ad-target="r1" data-aios-ad-campaign="rot"></script>
	</body></html>`;
	await page.route('**/rotpage.html', route => route.fulfill({ contentType: 'text/html', body: rotPage }));
	await page.route('**/campaigns/rot.json', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(rotManifest) }));
	await page.route('**/campaigns/rot/alpha.json', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(rotVariants.alpha) }));
	await page.route('**/campaigns/rot/beta.json', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(rotVariants.beta) }));
	await page.evaluate(() => { try { sessionStorage.removeItem('aios-embed:v1:rot'); } catch (e) {} });
	const readRot = async () => {
		await page.waitForFunction(() => {
			const host = document.querySelector('#r1 .aios-ad');
			return host && host.shadowRoot && host.shadowRoot.querySelector('.aios-row:not([hidden])');
		}, null, { timeout: 10000 });
		await page.waitForTimeout(200);
		return page.evaluate(() => {
			const host = document.querySelector('#r1 .aios-ad');
			const row = host.shadowRoot.querySelector('.aios-row');
			const cta = host.shadowRoot.querySelector('.aios-cta');
			return { title: host.shadowRoot.querySelector('.aios-title').textContent, href: cta.href, tier: row.dataset.tier };
		});
	};
	await page.goto(BASE + '/rotpage.html', { waitUntil: 'load' });
	const r1 = await readRot();
	await page.goto(BASE + '/rotpage.html', { waitUntil: 'load' });
	const r2 = await readRot();
	await page.goto(BASE + '/rotpage.html', { waitUntil: 'load' });
	const r3 = await readRot();
	const seen = [r1.title, r2.title];
	ok('rotation-first-two-different', r1.title !== r2.title);
	ok('rotation-first-two-cover-both', seen.includes('Alpha title') && seen.includes('Beta title'));
	ok('rotation-loops-after-all-seen', ['Alpha title', 'Beta title'].includes(r3.title));
	ok('rotation-utm-content-alpha-or-beta', (r1.href.includes('utm_content=alpha') && r2.href.includes('utm_content=beta')) || (r1.href.includes('utm_content=beta') && r2.href.includes('utm_content=alpha')));
	ok('rotation-utm-content-loops', r3.href.includes('utm_content=alpha') || r3.href.includes('utm_content=beta'));

	// fallback when sessionStorage is blocked: ad still renders a random variant
	const blocked = await page.context().newPage();
	await blocked.route('**/rotpage.html', route => route.fulfill({ contentType: 'text/html', body: rotPage }));
	await blocked.route('**/campaigns/rot.json', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(rotManifest) }));
	await blocked.route('**/campaigns/rot/alpha.json', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(rotVariants.alpha) }));
	await blocked.route('**/campaigns/rot/beta.json', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(rotVariants.beta) }));
	await blocked.addInitScript(() => {
		Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('blocked'); } });
	});
	await blocked.goto(BASE + '/rotpage.html', { waitUntil: 'load' });
	await blocked.waitForFunction(() => {
		const host = document.querySelector('#r1 .aios-ad');
		return host && host.shadowRoot && host.shadowRoot.querySelector('.aios-row:not([hidden])');
	}, null, { timeout: 10000 });
	await blocked.waitForTimeout(200);
	const rb = await blocked.evaluate(() => {
		const host = document.querySelector('#r1 .aios-ad');
		return { title: host.shadowRoot.querySelector('.aios-title').textContent, href: host.shadowRoot.querySelector('.aios-cta').href };
	});
	ok('rotation-fallback-storage-blocked', ['Alpha title', 'Beta title'].includes(rb.title) && (rb.href.includes('utm_content=alpha') || rb.href.includes('utm_content=beta')));
	await blocked.close();

	return { result: out.steps.every(x => x.endsWith(': OK')) ? 'PASS' : 'FAIL', steps: out.steps, snapshot: s };
}
