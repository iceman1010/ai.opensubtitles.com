async (page) => {
	const BASE = 'http://127.0.0.1:8123';
	const out = { steps: [] };
	const ok = (name, cond) => out.steps.push(name + ': ' + (cond ? 'OK' : 'FAIL'));

	await page.context().newCDPSession(page).then(c => c.send('Network.setCacheDisabled', { cacheDisabled: true }));
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto(BASE + '/preview.html', { waitUntil: 'load' });

	const snap = () => page.evaluate(() => {
		const read = (id) => {
			const host = document.getElementById(id).querySelector('.aios-ad');
			if (!host) return { mounted: false };
			const rootEl = host.shadowRoot.querySelector('.aios-root');
			const row = host.shadowRoot.querySelector('.aios-row');
			const cta = host.shadowRoot.querySelector('.aios-cta');
			const hidden = row.hasAttribute('hidden');
			return {
				mounted: true,
				tier: hidden ? 'none' : row.dataset.tier,
				theme: host.dataset.theme,
				orient: row.dataset.orient,
				brand: row.dataset.brand,
				scale: parseFloat(row.style.getPropertyValue('--aios-title-scale') || '1'),
				dir: rootEl.getAttribute('dir'),
				label: rootEl.getAttribute('aria-label'),
				title: host.shadowRoot.querySelector('.aios-title').textContent,
				text: host.shadowRoot.querySelector('.aios-text').textContent,
				cta: cta.textContent,
				href: cta.href,
				visible: !hidden && row.offsetHeight > 0
			};
		};
		const ids = ['s1','s2','s3','s4','s5','s6','s7','s8','s9','s10','s11','s12','s13','s14'];
		return ids.reduce((acc, id) => (acc[id] = read(id), acc), {});
	});

	await page.waitForFunction(() => {
		const host = document.querySelector('#s1 .aios-ad');
		return host && host.shadowRoot && host.shadowRoot.querySelector('.aios-row');
	}, null, { timeout: 10000 });
	await page.waitForTimeout(300);
	let s = await snap();

	ok('s1-full-tier', s.s1.tier === 'full' && s.s1.visible);
	ok('s1-english-default', s.s1.label === 'AI subtitles in seconds' && s.s1.cta === 'Try it now');
	ok('s1-utm-source-hostname', s.s1.href.includes('utm_source=127.0.0.1'));
	ok('s1-utm-medium-embed', s.s1.href.includes('utm_medium=embed'));
	ok('s1-utm-campaign-promo', s.s1.href.includes('utm_campaign=promo'));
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
	ok('s11-german-override', s.s11.label === 'KI-Untertitel in Sekunden' && s.s11.cta === 'Jetzt ausprobieren' && s.s11.title.includes('KI-Untertitel'));
	ok('s11-locale-prefix-de', s.s11.href.startsWith('https://ai.opensubtitles.com/de/') && s.s11.href.includes('utm_campaign=promo'));
	ok('s12-portrait-skyscraper', s.s12.visible && s.s12.orient === 'portrait' && ['full', 'mid'].includes(s.s12.tier));
	ok('s13-rectangle-landscape', s.s13.visible && s.s13.orient === 'landscape' && ['full', 'mid'].includes(s.s13.tier));
	ok('s14-portrait-halfpage', s.s14.visible && s.s14.orient === 'portrait' && ['full', 'mid'].includes(s.s14.tier));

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
	await page.waitForTimeout(300);
	s = await snap();
	ok('scheme-fallback-dark', s.s1.theme === 'dark');
	await page.emulateMedia({ colorScheme: 'light' });

	return { result: out.steps.every(x => x.endsWith(': OK')) ? 'PASS' : 'FAIL', steps: out.steps, snapshot: s };
}
