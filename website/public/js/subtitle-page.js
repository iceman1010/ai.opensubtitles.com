(function () {
	const card = document.getElementById('subtitle-card');
	if (!card) {
		console.error('[subtitle] subtitle-card node missing — init skipped');
		return;
	}
	let fileId = card.dataset.fileId;
	const idKind = card.dataset.idKind === 'legacy' ? 'legacy' : 'file';
	const targetLang = (new URLSearchParams(location.search).get('language') || '').trim();
	const detail = document.getElementById('subtitle-detail');
	const loading = document.getElementById('subtitle-loading');
	const notFound = document.getElementById('subtitle-notfound');
	const errorBox = document.getElementById('subtitle-error');
	const i18n = Common.i18n('subtitle-i18n');
	const formatSize = Common.formatSize;
	const formatDate = Common.formatDate;
	const langName = Common.langName;
	const langBadge = Common.langBadge;
	const posterUrlFor = Common.posterUrlFor;
	const posterBox = Common.posterBox;
	const fetchSubtitleContent = Common.fetchSubtitleContent;
	const setButtonBusy = Common.setButtonBusy;
	const localePrefix = Common.localePrefix;
	const fillSelect = Common.fillSelect;
	const apiIds = Common.apiIds;
	const remapLanguage = Common.remapLanguage;
	const fmtCredits = Common.fmtCredits;
	const FileDetect = window.FileDetect;
	let gateCountries = [];
	try { gateCountries = JSON.parse(Common.meta('login-gate-countries') || '[]'); } catch (e) {}
	let translateApi = '';
	let priceIndex = null;
	let priceRetries = 0;
	let subtitleChars = null;
	let contentPromise = null;

	function loadContent() {
		if (!contentPromise) {
			contentPromise = fetchSubtitleContent(fileId).catch((e) => {
				contentPromise = null;
				throw e;
			});
		}
		return contentPromise;
	}

	async function countCharacters() {
		try {
			const content = await loadContent();
			const stats = await FileDetect.subtitleStats(new File([content], 'subtitle.srt'));
			subtitleChars = stats && isFinite(stats.characters) ? stats.characters : null;
		} catch (e) {
			subtitleChars = null;
		}
		renderEstimate();
	}

	async function loadLanguages() {
		try { await Common.loadLangNames(); } catch (e) {}
	}

	function requireLogin(action) {
		if (AI.loggedIn()) return true;
		sessionStorage.setItem('ai_subtitle_pending', action);
		sessionStorage.setItem('ai_redirect_after_login', location.pathname + location.search);
		location.href = localePrefix() + '/login';
		return false;
	}

	function subtitleFileName(item) {
		const file = (item.attributes && item.attributes.files && item.attributes.files[0]) || {};
		const name = file.file_name || 'subtitles.srt';
		return name.endsWith('.srt') ? name : name + '.srt';
	}

	async function handleAction(item, action, button) {
		if (!requireLogin(action)) return;
		const fileName = subtitleFileName(item);
		if (action === 'translate') {
			setButtonBusy(button, true, i18n.preparing);
			try {
				const content = await loadContent();
				const toSelect = detail.querySelector('[data-role="to"]');
				const fromSelect = detail.querySelector('[data-role="from"]');
				sessionStorage.setItem('ai_newjob_pending', JSON.stringify({
					name: fileName,
					content: content,
					lang: (fromSelect && fromSelect.value) || (item.attributes && item.attributes.language) || '',
					to_lang: (toSelect && toSelect.value) || targetLang,
					model: translateApi || '',
					auto: true,
					ts: Date.now()
				}));
				location.href = localePrefix() + '/new';
			} catch (e) {
				if (e && e.name === 'QuotaExceededError') Common.showError(errorBox, i18n.stash_failed);
				else Common.showError(errorBox, i18n.download_failed + ' ' + e.message);
				setButtonBusy(button, false);
			}
		}
	}

	function render(item) {
		const a = item.attributes || {};
		const fd = a.feature_details || {};
		const file = (a.files && a.files[0]) || {};
		const imdbId = fd.imdb_id;
		const onDemand = a.uploader && a.uploader.name === i18n.on_demand_uploader;
		const size = formatSize(file.file_name);
		const uploaded = formatDate(a.upload_date);

		const tpl = document.getElementById('tpl-subtitle-detail');
		const frag = tpl.content.cloneNode(true);
		const poster = fd.feature_id ? posterBox(posterUrlFor(fd.feature_id), fd.title || a.release) : posterBox(null);
		frag.querySelector('[data-slot="poster"]').replaceWith(poster);

		const h2 = frag.querySelector('h2');
		h2.appendChild(document.createTextNode(fd.title || a.release || '?'));
		if (fd.year) {
			h2.appendChild(document.createTextNode(' '));
			const year = document.createElement('span');
			year.className = 'sub-year';
			year.textContent = '(' + fd.year + ')';
			h2.appendChild(year);
		}

		frag.querySelector('[data-slot="lang-badge"]').replaceWith(langBadge(a.language));

		const release = frag.querySelector('[data-slot="release"]');
		if (a.release) release.textContent = i18n.release + ': ' + a.release;
		else release.remove();

		const meta = frag.querySelector('[data-slot="meta"]');
		meta.appendChild(Common.make('span', null, String(a.download_count || 0) + ' ' + i18n.downloads));
		if (size) meta.appendChild(Common.make('span', null, size));
		if (a.fps > 0) meta.appendChild(Common.make('span', null, a.fps + ' fps'));
		if (uploaded) meta.appendChild(Common.make('span', null, i18n.uploaded + ' ' + uploaded));

		const chipsWrap = frag.querySelector('[data-slot="chips"]');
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

		const uploader = frag.querySelector('[data-slot="uploader"]');
		uploader.appendChild(document.createTextNode(i18n.by + ' ' + ((a.uploader && a.uploader.name) || '?')));
		if (onDemand) {
			uploader.appendChild(document.createTextNode(' · '));
			const od = document.createElement('span');
			od.className = 'sub-ondemand';
			od.title = i18n.on_demand;
			od.textContent = 'AI';
			uploader.appendChild(od);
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

		frag.querySelector('[data-action="translate"] .btn-label').textContent = i18n.translate;
		const modelLabel = frag.querySelector('[data-slot="model_label"]');
		if (modelLabel) modelLabel.textContent = i18n.model;
		const toLabel = frag.querySelector('[data-slot="to_label"]');
		if (toLabel) toLabel.textContent = i18n.translate_to;
		const fromLabel = frag.querySelector('[data-slot="from_label"]');
		if (fromLabel) fromLabel.textContent = i18n.translate_from;

		frag.querySelectorAll('[data-slot]').forEach((n) => n.removeAttribute('data-slot'));
		detail.replaceChildren(frag);
		fileId = String(file.file_id || fileId);
		detail.dataset.fileId = fileId;
		detail.dataset.fileName = file.file_name || '';
		detail.dataset.lang = a.language || '';
		document.title = (fd.title || a.release || i18n.release) +
			(fd.year ? ' (' + fd.year + ')' : '') +
			' · ' + langName(a.language) + ' subtitle · AI.Opensubtitles.com';
		detail.hidden = false;
	}

	async function loadMeta() {
		try {
			const params = idKind === 'legacy' ? { legacy_subtitle_id: fileId } : { file_id: fileId };
			const data = await AI.searchSubtitles(params);
			const items = (data && data.data) || [];
			if (!items.length) {
				notFound.hidden = false;
				return;
			}
			render(items[0]);
		} catch (e) {
			Common.showError(errorBox, i18n.error + ' ' + e.message);
		} finally {
			loading.hidden = true;
		}
	}

	async function loadLanguageSelects(api, preferredFrom, preferredTo) {
		const langs = await AI.languagesFor('translation', api);
		const from = detail.querySelector('[data-role="from"]');
		const to = detail.querySelector('[data-role="to"]');
		if (!from || !to) return;
		fillSelect(from, langs, 'language_code', 'language_name', remapLanguage(preferredFrom || detail.dataset.lang, langs), i18n.select_language);
		fillSelect(to, langs, 'language_code', 'language_name', remapLanguage(preferredTo, langs), i18n.select_language);
		renderEstimate();
	}

	async function countCharacters() {
		try {
			const content = await loadContent();
			const file = new File([content], 'subtitle.srt');
			const stats = await FileDetect.subtitleStats(file);
			subtitleChars = stats && isFinite(stats.characters) ? stats.characters : null;
		} catch (e) {
			subtitleChars = null;
		}
		renderEstimate();
	}

	async function initTranslateOptions() {
		const box = detail.querySelector('.sub-translate');
		if (!box) return;
		try {
			const info = await AI.serviceInfo('translation');
			const apis = apiIds(info.data.apis);
			if (!apis.length) return;
			const stored = AI.getConfig();
			const lastApi = stored.lastApi;
			if (targetLang) {
				const order = (apis.includes(lastApi) ? [lastApi] : []).concat(apis.filter((a) => a !== lastApi));
				translateApi = order[0];
				for (const api of order) {
					const langs = await AI.languagesFor('translation', api);
					if (remapLanguage(targetLang, langs)) { translateApi = api; break; }
				}
			} else {
				translateApi = apis.includes(lastApi) ? lastApi : apis[0];
			}
			const modelSelect = box.querySelector('[data-role="model"]');
			fillSelect(modelSelect, apis.map((id) => ({ id: id, label: id })), 'id', 'label', translateApi, '');
			modelSelect.addEventListener('change', () => {
				translateApi = modelSelect.value;
				const from = detail.querySelector('[data-role="from"]');
				loadLanguageSelects(translateApi, from ? from.value : '', detail.querySelector('[data-role="to"]').value).then(loadEstimatePrice);
			});
			await loadLanguageSelects(translateApi, '', targetLang || stored.lastUsedLanguage);
			await loadEstimatePrice();
			countCharacters();
			loadBalance();
			box.hidden = false;
		} catch (e) {
			console.error('[subtitle] translate options failed:', e);
		}
	}

	async function loadEstimatePrice() {
		if (priceIndex === null) {
			try {
				const info = await AI.servicesInfo();
				const services = info.data && (info.data.services || info.data);
				const map = {};
				const list = services && services.Translation;
				if (Array.isArray(list)) {
					for (const item of list) {
						if (item && item.name && isFinite(parseFloat(item.price))) map[item.name] = parseFloat(item.price);
					}
				}
				priceIndex = map;
			} catch (e) {
				priceIndex = false;
				if (priceRetries < 3) {
					priceRetries += 1;
					setTimeout(() => {
						if (priceIndex === false) {
							priceIndex = null;
							loadEstimatePrice();
						}
					}, 4000);
				}
			}
		}
		renderEstimate();
	}

	function renderEstimate() {
		const el = detail.querySelector('.sub-estimate');
		if (!el) return;
		let price = priceIndex && priceIndex[translateApi];
		if (!price && priceIndex) {
			const base = translateApi.replace(/_(advanced|low)$/, '');
			if (base !== translateApi) price = priceIndex[base];
		}
		if (!price) {
			el.hidden = true;
			return;
		}
		el.hidden = false;
		if (subtitleChars !== null) {
			el.textContent = i18n.estimate + ': ≈ ' + fmtCredits(Math.ceil(subtitleChars * price)) + ' ' + i18n.credits_word;
		} else {
			el.textContent = i18n.estimate + ': ≈ ' + fmtCredits(price * 1000) + ' ' + i18n.credits_word + ' / ' + i18n.per_kchars;
		}
	}

	function loadBalance() {
		if (!AI.loggedIn()) return;
		const el = detail.querySelector('.sub-balance');
		if (!el) return;
		AI.getCredits().then((result) => {
			if (result && result.success) {
				el.textContent = i18n.balance + ': ' + fmtCredits(result.credits || 0) + ' ' + i18n.credits_word;
				el.hidden = false;
			}
		}).catch(() => {});
	}

	function resumePending() {
		if (!AI.loggedIn()) return;
		const action = sessionStorage.getItem('ai_subtitle_pending');
		if (!action) return;
		sessionStorage.removeItem('ai_subtitle_pending');
		const button = detail.querySelector('button[data-action="' + action + '"]');
		if (button) handleAction(currentItem(), action, button);
	}

	function currentItem() {
		return {
			attributes: {
				language: detail.dataset.lang || '',
				files: [{ file_id: detail.dataset.fileId, file_name: detail.dataset.fileName }]
			}
		};
	}

	function bind() {
		detail.addEventListener('click', (e) => {
			const posterEl = e.target.closest('.feature-poster.has-img');
			if (posterEl && posterEl.dataset.poster) {
				document.getElementById('lightbox-img').src = posterEl.dataset.poster;
				document.getElementById('lightbox-img').alt = posterEl.dataset.title || '';
				document.getElementById('lightbox-overlay').hidden = false;
				document.getElementById('lightbox-overlay').focus();
				return;
			}
			const button = e.target.closest('button[data-action]');
			if (!button) return;
			handleAction(currentItem(), button.dataset.action, button);
		});
		detail.addEventListener('error', (e) => {
			const img = e.target;
			if (!img.classList || !img.classList.contains('feature-poster-img')) return;
			const box = img.parentElement;
			box.classList.remove('has-img');
			box.removeAttribute('data-poster');
			box.classList.add('poster-empty');
			box.replaceChildren(Common.tpl('tpl-poster-error-fallback'));
		}, true);
		document.getElementById('lightbox-overlay').addEventListener('click', () => {
			document.getElementById('lightbox-overlay').hidden = true;
			document.getElementById('lightbox-img').src = '';
			document.getElementById('lightbox-img').alt = '';
		});
		document.addEventListener('keydown', (e) => {
			const overlay = document.getElementById('lightbox-overlay');
			if (e.key === 'Escape' && !overlay.hidden) {
				overlay.hidden = true;
				document.getElementById('lightbox-img').src = '';
				document.getElementById('lightbox-img').alt = '';
			}
		});
	}

	function gateLogin() {
		sessionStorage.setItem('ai_redirect_after_login', location.pathname + location.search);
		card.hidden = true;
		location.href = localePrefix() + '/login';
	}

	function start() {
		loadLanguages().then(loadMeta).then(resumePending).then(initTranslateOptions)
			.catch((e) => console.error('[subtitle] init chain failed:', e));
	}

	loadLanguages();
	bind();
	Common.country(function (cc) {
		if (cc && gateCountries.indexOf(cc) !== -1 && !AI.loggedIn()) return gateLogin();
		start();
	});
})();
