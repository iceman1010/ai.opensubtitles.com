(function () {
	const card = document.getElementById('subtitle-card');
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
		if (action === 'preview') {
			setButtonBusy(button, true, i18n.loading_preview);
			try {
				const content = await fetchSubtitleContent(fileId);
				PreviewModal.open(fileName, content, {
					download: i18n.download,
					close: i18n.close,
					font_smaller: i18n.font_smaller,
					font_larger: i18n.font_larger,
					find_placeholder: i18n.find_placeholder,
					find: i18n.find,
					cues: i18n.cues,
					prev_match: i18n.prev_match,
					next_match: i18n.next_match
				}, item.attributes.language);
			} catch (e) {
				Common.showError(errorBox, i18n.download_failed + ' ' + e.message);
			} finally {
				setButtonBusy(button, false);
			}
		} else if (action === 'download') {
			setButtonBusy(button, true, i18n.downloading);
			try {
				const content = await fetchSubtitleContent(fileId);
				AI.downloadText(content, fileName);
			} catch (e) {
				Common.showError(errorBox, i18n.download_failed + ' ' + e.message);
			} finally {
				setButtonBusy(button, false);
			}
		} else if (action === 'translate') {
			setButtonBusy(button, true, i18n.preparing);
			try {
				const content = await fetchSubtitleContent(fileId);
				sessionStorage.setItem('ai_newjob_pending', JSON.stringify({
					name: fileName,
					content: content,
					lang: (item.attributes && item.attributes.language) || '',
					to_lang: targetLang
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
		const typeIcon = fd.feature_type === 'Movie' ? '#icon-tag' : '#icon-languages';
		const onDemand = a.uploader && a.uploader.name === i18n.on_demand_uploader;
		const size = formatSize(file.file_name);
		const uploaded = formatDate(a.upload_date);

		const tpl = document.getElementById('tpl-subtitle-detail');
		const frag = tpl.content.cloneNode(true);
		const poster = fd.feature_id ? posterBox(posterUrlFor(fd.feature_id), fd.title || a.release) : posterBox(null);
		frag.querySelector('[data-slot="poster"]').replaceWith(poster);

		const h2 = frag.querySelector('h2');
		h2.querySelector('use').setAttribute('href', typeIcon);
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

		frag.querySelector('[data-action="preview"] .btn-label').textContent = i18n.preview;
		frag.querySelector('[data-action="download"] .btn-label').textContent = i18n.download;
		frag.querySelector('[data-action="translate"] .btn-label').textContent = i18n.translate;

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

	loadLanguages();
	bind();
	loadLanguages().then(loadMeta).then(resumePending);
})();
