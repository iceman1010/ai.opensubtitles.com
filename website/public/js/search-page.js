(function () {
	const state = {
		mode: 'features',
		page: 1,
		totalPages: 1,
		totalCount: 0,
		query: '',
		imdbKind: 'imdb_id',
		lastParams: null
	};

	const el = Common.el;
	const qsa = (sel) => document.querySelectorAll(sel);
	const i18n = Common.i18n('search-i18n');
	const i18n_placeholder_subtitles = i18n.placeholder_subtitles || 'Search…';
	const i18n_placeholder_features = i18n.placeholder_features || 'Search…';
	const displayName = Common.displayName;
	const langBadge = Common.langBadge;
	const formatSize = Common.formatSize;
	const formatDate = Common.formatDate;
	const posterUrlFor = Common.posterUrlFor;
	const posterBox = Common.posterBox;
	const fetchSubtitleContent = Common.fetchSubtitleContent;
	const setButtonBusy = Common.setButtonBusy;
	const localePrefix = Common.localePrefix;

	function showError(message) {
		Common.showError(el('search-error'), message);
	}

	function clearError() {
		el('search-error').hidden = true;
		el('search-error').textContent = '';
	}

	function setBusy(busy) {
		el('search-submit').disabled = busy;
		el('search-submit').querySelector('.btn-label').textContent = busy ? i18n.searching : i18n.submit;
	}

	async function loadLanguages() {
		const select = el('search-language');
		let list;
		try {
			list = await Common.loadLangNames();
		} catch (e) {
			list = [{ language_code: 'en', language_name: 'English' }];
		}
		select.replaceChildren();
		list.forEach((lang) => {
			const opt = document.createElement('option');
			opt.value = lang.language_code;
			opt.textContent = displayName(lang.language_code) || lang.language_name;
			select.appendChild(opt);
		});
		const saved = AI.getConfig().lastSearchLanguage;
		const codes = Array.from(select.options).map((o) => o.value);
		select.value = saved && codes.includes(saved) ? saved : (codes.includes('en') ? 'en' : codes[0]);
	}

	function buildParams() {
		const query = el('search-query').value.trim();
		const imdb = el('search-imdb').value.trim();
		const year = parseInt(el('search-year').value, 10);
		const type = el('search-type').value;
		const params = { page: state.page };
		if (query) params.query = query;
		if (imdb) params[state.imdbKind] = imdb;
		if (!isNaN(year)) params.year = year;
		if (state.mode === 'subtitles') {
			params.languages = el('search-language').value;
			if (type) params.type = type;
		} else if (type) {
			params.type = type;
		}
		return params;
	}

	function renderSubtitles(data) {
		const grid = el('results-grid');
		const items = data.data || [];
		if (!items.length) {
			const empty = Common.tpl('tpl-search-empty');
			empty.textContent = i18n.empty;
			grid.replaceChildren(empty);
			return;
		}
		const frag = document.createDocumentFragment();
		items.forEach((item) => {
			const a = item.attributes || {};
			const fd = a.feature_details || {};
			const file = (a.files && a.files[0]) || {};
			const imdbId = fd.imdb_id;
			const onDemand = a.uploader && a.uploader.name === i18n.on_demand_uploader;
			const size = formatSize(file.file_name);
			const uploaded = formatDate(a.upload_date);

			const card = Common.tpl('tpl-search-sub-card');
			card.dataset.fileId = file.file_id || '';
			card.dataset.fileName = file.file_name || '';
			card.dataset.lang = a.language || '';

			const poster = fd.feature_id ? posterBox(posterUrlFor(fd.feature_id), fd.title || a.release) : posterBox(null);
			card.querySelector('[data-slot="poster"]').replaceWith(poster);

			const h3 = card.querySelector('h3');
			h3.appendChild(document.createTextNode(fd.title || a.release || '?'));
			if (fd.year) {
				h3.appendChild(document.createTextNode(' '));
				const year = document.createElement('span');
				year.className = 'sub-year';
				year.textContent = '(' + fd.year + ')';
				h3.appendChild(year);
			}

			card.querySelector('[data-slot="lang-badge"]').replaceWith(langBadge(a.language));

			const release = card.querySelector('[data-slot="release"]');
			if (a.release) release.textContent = i18n.release + ': ' + a.release;
			else release.remove();

			const meta = card.querySelector('[data-slot="meta"]');
			meta.appendChild(Common.make('span', null, String(a.download_count || 0) + ' ' + i18n.downloads));
			if (size) meta.appendChild(Common.make('span', null, size));
			if (a.fps > 0) meta.appendChild(Common.make('span', null, a.fps + ' fps'));
			if (uploaded) meta.appendChild(Common.make('span', null, i18n.uploaded + ' ' + uploaded));

			const chipsWrap = card.querySelector('[data-slot="chips"]');
			const chipTexts = [];
			if (a.hearing_impaired) chipTexts.push(i18n.hearing_impaired);
			if (a.ai_translated) chipTexts.push(i18n.ai_translated);
			if (a.foreign_parts_only) chipTexts.push(i18n.foreign_parts);
			if (a.from_trusted) chipTexts.push(i18n.trusted);
			if (chipTexts.length) {
				chipTexts.forEach((text) => {
					const chip = Common.tpl('tpl-issue-chip');
					chip.textContent = text;
					chipsWrap.appendChild(chip);
				});
			} else {
				chipsWrap.remove();
			}

			const uploader = card.querySelector('[data-slot="uploader"]');
			uploader.appendChild(document.createTextNode(i18n.by + ' ' + ((a.uploader && a.uploader.name) || '?')));
			if (onDemand) {
				uploader.appendChild(document.createTextNode(' · '));
				const od = document.createElement('span');
				od.className = 'sub-ondemand';
				od.title = i18n.on_demand;
				od.textContent = 'AI';
				uploader.appendChild(od);
				const note = document.createElement('p');
				note.className = 'sub-ondemand-note';
				note.textContent = i18n.on_demand_note;
				uploader.after(note);
			}
			if (imdbId) {
				uploader.appendChild(document.createTextNode(' · '));
				const link = document.createElement('a');
				link.className = 'sub-imdb';
				link.href = 'https://www.imdb.com/title/tt' + String(imdbId).padStart(7, '0');
				link.target = '_blank';
				link.rel = 'noopener';
				link.textContent = 'IMDb';
				uploader.appendChild(link);
			}

			card.querySelector('[data-action="preview"] .btn-label').textContent = i18n.preview;
			card.querySelector('[data-action="download"] .btn-label').textContent = i18n.download;
			card.querySelector('[data-action="translate"] .btn-label').textContent = i18n.translate;
			if (a.ai_translated || onDemand) card.querySelector('[data-action="translate"]').remove();

			card.querySelectorAll('[data-slot]').forEach((n) => n.removeAttribute('data-slot'));
			frag.appendChild(card);
		});
		grid.replaceChildren(frag);
	}

	function renderFeatures(data) {
		const grid = el('results-grid');
		const items = data.data || [];
		if (!items.length) {
			const empty = Common.tpl('tpl-search-empty');
			empty.textContent = i18n.empty;
			grid.replaceChildren(empty);
			return;
		}
		const frag = document.createDocumentFragment();
		items.forEach((item) => {
			const a = item.attributes || {};
			const imdbId = a.imdb_id;
			const isShow = a.feature_type === 'Tvshow';
			const counts = isShow ? a.seasons_count : a.subtitles_count;
			const countLabel = isShow ? i18n.episodes_count : i18n.subtitles_count;

			const card = Common.tpl('tpl-search-feature-card');
			card.dataset.imdb = imdbId || '';
			card.dataset.featureType = a.feature_type || '';
			card.querySelector('[data-slot="poster"]').replaceWith(posterBox(a.img_url, a.title));

			const h3 = card.querySelector('h3');
			h3.appendChild(document.createTextNode(a.title || '?'));
			if (a.year) {
				h3.appendChild(document.createTextNode(' '));
				const year = document.createElement('span');
				year.className = 'sub-year';
				year.textContent = '(' + a.year + ')';
				h3.appendChild(year);
			}

			card.querySelector('[data-slot="type-badge"]').textContent = a.feature_type || '';

			const parent = card.querySelector('[data-slot="parent"]');
			if (a.parent_title) parent.textContent = a.parent_title;
			else parent.remove();

			const meta = card.querySelector('[data-slot="meta"]');
			if (counts !== undefined && counts !== null) {
				const s = document.createElement('span');
				s.textContent = String(counts) + ' ' + countLabel;
				meta.appendChild(s);
			}
			if (imdbId) {
				const link = document.createElement('a');
				link.className = 'sub-imdb';
				link.href = 'https://www.imdb.com/title/tt' + String(imdbId).padStart(7, '0');
				link.target = '_blank';
				link.rel = 'noopener';
				link.textContent = 'IMDb ' + String(imdbId);
				meta.appendChild(link);
			}

			const actions = card.querySelector('[data-slot="actions"]');
			if (imdbId && a.subtitles_count !== 0) {
				actions.querySelector('.btn-label').textContent = i18n.find_subtitles;
			} else {
				actions.remove();
			}

			card.querySelectorAll('[data-slot]').forEach((n) => n.removeAttribute('data-slot'));
			frag.appendChild(card);
		});
		grid.replaceChildren(frag);
	}

	function renderResults(data) {
		const isSubs = state.mode === 'subtitles';
		el('results-title').textContent = isSubs ? i18n.results_title_subtitles : i18n.results_title_features;
		state.totalCount = data.total_count || 0;
		state.totalPages = Math.max(1, data.total_pages || 1);
		el('results-meta').textContent = state.totalCount.toLocaleString() + ' ' + i18n.found;
		if (isSubs) renderSubtitles(data);
		else renderFeatures(data);
		qsa('.pagination').forEach((pag) => { pag.hidden = state.totalPages <= 1; });
		qsa('.page-info').forEach((node) => { node.textContent = i18n.page_of + ' ' + state.page + ' ' + i18n.of + ' ' + state.totalPages; });
		qsa('.page-prev').forEach((btn) => { btn.disabled = state.page <= 1; });
		qsa('.page-next').forEach((btn) => { btn.disabled = state.page >= state.totalPages; });
		el('search-results').hidden = false;
	}

	const URL_KEYS = ['mode', 'q', 'lang', 'year', 'type', 'imdb', 'parent', 'page'];

	function urlFromParams(params) {
		const q = new URLSearchParams();
		if (state.mode === 'features') q.set('mode', 'features');
		if (params.query) q.set('q', params.query);
		if (params.languages) q.set('lang', params.languages);
		if (params.year) q.set('year', params.year);
		if (params.type) q.set('type', params.type);
		if (params.imdb_id) q.set('imdb', params.imdb_id);
		if (params.parent_imdb_id) q.set('parent', params.parent_imdb_id);
		if (state.page > 1) q.set('page', state.page);
		const s = q.toString();
		return s ? '?' + s : '';
	}

	function syncUrl() {
		const qs = urlFromParams(buildParams());
		const target = location.pathname + qs;
		if (location.search !== qs) history.replaceState(null, '', target);
	}

	function syncModeUrl() {
		const p = new URLSearchParams(location.search);
		p.set('mode', state.mode);
		const qs = p.toString();
		if (location.search !== '?' + qs) history.replaceState(null, '', location.pathname + '?' + qs);
	}

	async function runSearch() {
		const params = buildParams();
		if (!params.query && !params.imdb_id && !params.parent_imdb_id) return;
		syncUrl();
		clearError();
		setBusy(true);
		state.lastParams = Object.assign({}, params);
		try {
			const data = state.mode === 'subtitles'
				? await AI.searchSubtitles(params)
				: await AI.searchFeatures(params);
			renderResults(data);
			Common.track('search', { search_term: params.query, search_mode: state.mode,
				search_language: params.languages || '', result_count: data.total_count || 0 });
		} catch (e) {
			showError(i18n.error + ' ' + e.message);
		} finally {
			setBusy(false);
		}
	}

	function requireLogin(card, action) {
		if (AI.loggedIn()) return true;
		sessionStorage.setItem('ai_redirect_after_login', location.pathname + location.search);
		if (state.lastParams) {
			var pending = card && action ? { action: action, fileId: card.dataset.fileId, fileName: card.dataset.fileName || '', lang: card.dataset.lang || '' } : null;
			sessionStorage.setItem('ai_resume_search', JSON.stringify({ params: state.lastParams, mode: state.mode, imdbKind: state.imdbKind, pending: pending }));
		}
		location.href = localePrefix() + '/login';
		return false;
	}

	async function handleCardAction(card, action, button) {
		const fileId = card.dataset.fileId;
		const fileName = card.dataset.fileName || 'subtitles.srt';
		if (!fileId || !requireLogin(card, action)) return;
		if (action === 'preview') {
			setButtonBusy(button, true, i18n.loading_preview);
			try {
				const content = await fetchSubtitleContent(fileId);
				PreviewModal.open(fileName.endsWith('.srt') ? fileName : fileName + '.srt', content, {
					download: i18n.download,
					close: i18n.close,
					font_smaller: i18n.font_smaller,
					font_larger: i18n.font_larger,
					find_placeholder: i18n.find_placeholder,
					find: i18n.find,
					cues: i18n.cues,
					prev_match: i18n.prev_match,
					next_match: i18n.next_match
				}, card.dataset.lang, 'search_preview');
			} catch (e) {
				showError(i18n.download_failed + ' ' + e.message);
			} finally {
				setButtonBusy(button, false);
			}
		} else if (action === 'download') {
			setButtonBusy(button, true, i18n.downloading);
			try {
				const content = await fetchSubtitleContent(fileId);
				AI.downloadText(content, fileName.endsWith('.srt') ? fileName : fileName + '.srt');
				Common.track('subtitle_downloaded', { source: 'search_results', language: card.dataset.lang || '' });
			} catch (e) {
				showError(i18n.download_failed + ' ' + e.message);
			} finally {
				setButtonBusy(button, false);
			}
		} else if (action === 'translate') {
			setButtonBusy(button, true, i18n.downloading);
			try {
				const content = await fetchSubtitleContent(fileId);
				sessionStorage.setItem('ai_newjob_pending', JSON.stringify({
					name: fileName.endsWith('.srt') ? fileName : fileName + '.srt',
					content: content,
					lang: card.dataset.lang || '',
					ts: Date.now()
				}));
				location.href = localePrefix() + '/new';
			} catch (e) {
				showError(i18n.download_failed + ' ' + e.message);
				setButtonBusy(button, false);
			}
		}
	}

	function setMode(mode) {
		state.mode = mode;
		state.imdbKind = 'imdb_id';
		el('tab-subtitles').setAttribute('aria-pressed', mode === 'subtitles');
		el('tab-features').setAttribute('aria-pressed', mode === 'features');
		const label = mode === 'subtitles' ? i18n_placeholder_subtitles : i18n_placeholder_features;
		el('search-query').placeholder = label;
		el('search-query').setAttribute('aria-label', label);
		el('search-language').closest('label').hidden = mode === 'features';
		el('search-results').hidden = true;
		qsa('.pagination').forEach((pag) => { pag.hidden = true; });
		syncModeUrl();
	}

	function prefersReducedMotion() {
		return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	}

	function keepViewOnPagination(btn, barTopBefore) {
		const pag = btn.closest('.pagination');
		if (!pag || barTopBefore == null) return;
		const delta = pag.getBoundingClientRect().top - barTopBefore;
		if (delta) window.scrollBy(0, delta);
	}

	const FADE_MS = 300;

	async function swapResultsPage(refresh) {
		const grid = el('results-grid');
		if (prefersReducedMotion()) return refresh();
		grid.classList.add('is-fading');
		try {
			await Promise.all([
				new Promise((resolve) => setTimeout(resolve, FADE_MS)),
				Promise.resolve(refresh())
			]);
		} finally {
			grid.classList.remove('is-fading');
		}
	}

	function bind() {
		el('search-form').addEventListener('submit', (e) => {
			e.preventDefault();
			state.page = 1;
			runSearch();
		});
		el('tab-subtitles').addEventListener('click', () => setMode('subtitles'));
		el('tab-features').addEventListener('click', () => setMode('features'));
		el('search-advanced-toggle').addEventListener('click', () => {
			const panel = el('search-advanced');
			panel.hidden = !panel.hidden;
			el('search-advanced-toggle').textContent = i18n.advanced + (panel.hidden ? ' ▾' : ' ▴');
		});
		el('search-language').addEventListener('change', () => {
			AI.saveConfig({ lastSearchLanguage: el('search-language').value });
		});
		const paginate = (btn) => {
			const barTop = btn.closest('.pagination').getBoundingClientRect().top;
			swapResultsPage(runSearch).then(() => keepViewOnPagination(btn, barTop));
		};
		qsa('.page-prev').forEach((btn) => btn.addEventListener('click', () => {
			if (state.page > 1) { state.page--; paginate(btn); }
		}));
		qsa('.page-next').forEach((btn) => btn.addEventListener('click', () => {
			if (state.page < state.totalPages) { state.page++; paginate(btn); }
		}));
		el('results-grid').addEventListener('error', (e) => {
			const img = e.target;
			if (!img.classList || !img.classList.contains('feature-poster-img')) return;
			const box = img.parentElement;
			box.classList.remove('has-img');
			box.removeAttribute('data-poster');
			box.classList.add('poster-empty');
			box.replaceChildren(Common.tpl('tpl-poster-error-fallback'));
		}, true);
		el('lightbox-overlay').addEventListener('click', () => {
			el('lightbox-overlay').hidden = true;
			el('lightbox-img').src = '';
			el('lightbox-img').alt = '';
		});
		el('results-grid').addEventListener('click', (e) => {
			const posterEl = e.target.closest('.feature-poster.has-img');
			if (posterEl && posterEl.dataset.poster) {
				el('lightbox-img').src = posterEl.dataset.poster;
				el('lightbox-img').alt = posterEl.dataset.title || '';
				el('lightbox-overlay').hidden = false;
				el('lightbox-overlay').focus();
				return;
			}
			const button = e.target.closest('button[data-action]');
			if (!button) return;
			const card = e.target.closest('.sub-card');
			if (!card) return;
			const action = button.dataset.action;
			if (action === 'find') {
				const imdb = card.dataset.imdb;
				if (!imdb) return;
				setMode('subtitles');
				state.imdbKind = card.dataset.featureType === 'Tvshow' ? 'parent_imdb_id' : 'imdb_id';
				el('search-imdb').value = imdb;
				el('search-advanced').hidden = false;
				el('search-query').value = '';
				el('search-type').value = '';
				state.page = 1;
				runSearch();
				window.scrollTo(0, 0);
				return;
			}
			handleCardAction(card, action, button);
		});
		document.addEventListener('keydown', (e) => {
			if (e.key === 'Escape' && !el('lightbox-overlay').hidden) {
				el('lightbox-overlay').hidden = true;
				el('lightbox-img').src = '';
				el('lightbox-img').alt = '';
			}
		});
	}

	function applyUrlState() {
		const p = new URLSearchParams(location.search);
		if (!URL_KEYS.some((k) => p.has(k))) return false;
		setMode(p.get('mode') === 'features' ? 'features' : 'subtitles');
		const query = (p.get('q') || '').trim();
		const imdb = (p.get('imdb') || '').trim();
		const parent = (p.get('parent') || '').trim();
		if (query) el('search-query').value = query;
		if (imdb || parent) {
			el('search-imdb').value = imdb || parent;
			state.imdbKind = parent ? 'parent_imdb_id' : 'imdb_id';
			el('search-advanced').hidden = false;
		}
		const year = parseInt(p.get('year'), 10);
		if (!isNaN(year)) el('search-year').value = year;
		const type = p.get('type') || '';
		if (type) el('search-type').value = type;
		const lang = p.get('lang') || '';
		if (lang) {
			const codes = Array.from(el('search-language').options).map((o) => o.value);
			if (codes.includes(lang)) el('search-language').value = lang;
		}
		state.page = Math.max(1, parseInt(p.get('page'), 10) || 1);
		runSearch();
		return true;
	}

	function applyImdbPrefill() {
		var imdb = el('search-form').dataset.imdbPrefill;
		if (!imdb || sessionStorage.getItem('ai_resume_search')) return;
		setMode('subtitles');
		state.imdbKind = el('search-form').dataset.imdbKind === 'parent_imdb_id' ? 'parent_imdb_id' : 'imdb_id';
		el('search-imdb').value = imdb;
		el('search-advanced').hidden = false;
		state.page = 1;
		runSearch();
	}

	async function resumeSearch() {
		var raw = sessionStorage.getItem('ai_resume_search');
		if (!raw) return false;
		sessionStorage.removeItem('ai_resume_search');
		try {
			var saved = JSON.parse(raw);
			if (!saved || !saved.params) return false;
			setMode(saved.mode === 'features' ? 'features' : 'subtitles');
			var p = saved.params;
			state.imdbKind = saved.imdbKind === 'parent_imdb_id' ? 'parent_imdb_id' : 'imdb_id';
			if (p.query) el('search-query').value = p.query;
			if (p.imdb_id || p.parent_imdb_id) {
				el('search-imdb').value = p.imdb_id || p.parent_imdb_id;
				el('search-advanced').hidden = false;
			}
			if (p.year) el('search-year').value = p.year;
			if (p.type) el('search-type').value = p.type;
			if (p.languages) {
				var codes = Array.from(el('search-language').options).map((o) => o.value);
				if (codes.includes(p.languages)) el('search-language').value = p.languages;
			}
			state.page = p.page || 1;
			await runSearch();
			if (AI.loggedIn()) replayPendingAction(saved.pending);
			return true;
		} catch (e) {
			console.error('[search] resume failed:', e);
			return false;
		}
	}

	function replayPendingAction(pending) {
		if (!pending || !pending.fileId || !pending.action) return;
		var card = document.querySelector('.sub-card[data-file-id="' + CSS.escape(pending.fileId) + '"]');
		if (!card) return;
		card.scrollIntoView({ behavior: 'smooth', block: 'center' });
		var button = card.querySelector('button[data-action="' + pending.action + '"]');
		if (button) handleCardAction(card, pending.action, button);
	}

	function initPopularSearches() {
		const box = el('popular-searches');
		if (!box || !box.dataset.popularUrl) return;
		const list = box.querySelector('.popular-list');
		const modal = el('popular-modal');
		const moreBtn = el('popular-more');
		const CACHE_KEY = 'ai_popular_terms_v4';
		const CACHE_TTL = 3600000;
		let terms = [];
		let recent = [];
		let lastFocus = null;
		let cached = null;
		try {
			const raw = sessionStorage.getItem(CACHE_KEY);
			if (raw) {
				const saved = JSON.parse(raw);
				if (Array.isArray(saved.terms) && saved.terms.length && Date.now() - saved.ts < CACHE_TTL) {
					cached = saved.terms;
					if (Array.isArray(saved.recent)) recent = saved.recent;
				}
			}
		} catch (e) {}
		const norm = (entry) => (typeof entry === 'string' ? { term: entry, count: 0 } : entry);
		const render = () => {
			const top = recent.length ? recent : terms.slice(0, 10);
			top.forEach((entry) => {
				const li = document.createElement('li');
				const link = document.createElement('a');
				link.href = localePrefix() + '/search?q=' + encodeURIComponent(entry.term);
				link.title = entry.term;
				link.textContent = entry.term;
				li.appendChild(link);
				list.appendChild(li);
			});
			if (moreBtn && terms.length > 10) moreBtn.hidden = false;
			list.hidden = false;
			box.dataset.state = 'ready';
		};
		function onModalKey(e) {
			if (e.key === 'Escape') {
				e.stopPropagation();
				closeModal();
				return;
			}
			if (e.key !== 'Tab') return;
			const focusables = modal.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])');
			if (!focusables.length) return;
			const first = focusables[0];
			const last = focusables[focusables.length - 1];
			const active = document.activeElement;
			if (!modal.contains(active) || (e.shiftKey && (active === first || active === modal.querySelector('.modal-card')))) {
				e.preventDefault();
				last.focus();
			} else if (!e.shiftKey && active === last) {
				e.preventDefault();
				first.focus();
			}
		}
		function closeModal() {
			modal.hidden = true;
			document.removeEventListener('keydown', onModalKey, true);
			if (lastFocus) lastFocus.focus();
		}
		const openModal = () => {
			const tbody = modal.querySelector('tbody');
			if (!tbody.children.length) {
				const frag = document.createDocumentFragment();
				terms.forEach((entry, i) => {
					const tr = document.createElement('tr');
					const rank = document.createElement('td');
					rank.className = 'pt-rank';
					rank.textContent = String(i + 1);
					const termTd = document.createElement('td');
					const btn = document.createElement('button');
					btn.type = 'button';
					btn.className = 'pt-term';
					btn.dataset.term = entry.term;
					btn.title = entry.term;
					btn.textContent = entry.term;
					termTd.appendChild(btn);
					const countTd = document.createElement('td');
					countTd.className = 'pt-count';
					countTd.textContent = (entry.count || 0).toLocaleString();
					tr.appendChild(rank);
					tr.appendChild(termTd);
					tr.appendChild(countTd);
					frag.appendChild(tr);
				});
				tbody.replaceChildren(frag);
			}
			lastFocus = document.activeElement;
			modal.hidden = false;
			modal.querySelector('.modal-card').focus();
			document.addEventListener('keydown', onModalKey, true);
		};
		if (modal && el('popular-modal-close')) {
			modal.addEventListener('click', (e) => {
				if (e.target === modal) closeModal();
			});
			el('popular-modal-close').addEventListener('click', closeModal);
			modal.querySelector('tbody').addEventListener('click', (e) => {
				const btn = e.target.closest('.pt-term');
				if (!btn) return;
				closeModal();
				el('search-query').value = btn.dataset.term;
				state.page = 1;
				runSearch();
				window.scrollTo(0, 0);
			});
			if (moreBtn) moreBtn.addEventListener('click', openModal);
		}
		if (cached) {
			terms = cached.map(norm);
			return render();
		}
		fetch(box.dataset.popularUrl).then((res) => res.ok ? res.json() : null).then((data) => {
			if (!data || !Array.isArray(data.terms) || !data.terms.length) {
				box.dataset.state = 'error';
				return;
			}
			terms = data.terms.map(norm).filter((entry) => entry && typeof entry.term === 'string' && entry.term);
			recent = Array.isArray(data.recent)
				? data.recent.map(norm).filter((entry) => entry && typeof entry.term === 'string' && entry.term)
				: [];
			if (!terms.length) {
				box.dataset.state = 'error';
				return;
			}
			try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), terms: terms, recent: recent })); } catch (e) {}
			render();
		}).catch(() => { box.dataset.state = 'error'; });
	}

	bind();
	initPopularSearches();
	loadLanguages().then(() => {
		return resumeSearch().then((resumed) => {
			if (resumed) return;
			if (applyUrlState()) return;
			applyImdbPrefill();
		});
	}).catch((e) => console.error('[search] init chain failed:', e));
})();
