(function () {
	if (!window.AI.requireAuth()) return;

	let currentFile = null;
	let currentKind = null;
	let duration = undefined;
	let currentChars = undefined;
	let prices = null;
	let userBalance = null;
	let balanceAsked = false;
	let lastEstimateText = '';
	let pendingHandoffLang = null;
	let pendingHandoffTarget = null;
	let pendingHandoffModel = null;
	let handoffAutoSubmit = false;

	const fillSelect = Common.fillSelect;
	const apiIds = Common.apiIds;
	const fmtCredits = Common.fmtCredits;

	const DETECT_SECONDS = 240;
	const HANDOFF_TTL = 120000;
	const FADE_MS = 440;

	const dropzone = document.getElementById('dropzone');
	const fileInput = document.getElementById('file-input');
	const detectResult = document.getElementById('detect-result');
	const langDetect = document.getElementById('lang-detect');
	const optionsPanel = document.getElementById('options-panel');
	const transcribeOptions = document.getElementById('transcribe-options');
	const translateOptions = document.getElementById('translate-options');
	const convertBox = document.getElementById('convert-progress');
	const convertBar = document.getElementById('convert-bar');
	const convertTimerEl = document.getElementById('convert-timer');
	const uploadBox = document.getElementById('upload-progress');
	const uploadBar = document.getElementById('upload-bar');
	const errorBox = document.getElementById('job-error');
	const submitButton = document.getElementById('job-submit');
	const fileDetails = document.getElementById('file-details');
	const fileDetailsToggle = document.getElementById('file-details-toggle');
	const fileDetailsBody = document.getElementById('file-details-body');
	const detectModal = document.getElementById('detect-modal');
	const fileSlot = document.getElementById('file-slot');
	const fileCard = document.getElementById('file-card');
	const fileCardName = document.getElementById('file-card-name');
	const fileCardHead = fileCard.querySelector('.file-card-head');
	const fileReplace = document.getElementById('file-replace');
	const pageHead = document.getElementById('new-page-head');
	const costBox = document.getElementById('cost-estimate');
	const costValue = document.getElementById('cost-estimate-value');
	const costBalance = document.getElementById('cost-estimate-balance');
	const costNote = document.getElementById('cost-estimate-note');
	if (!dropzone || !fileInput || !submitButton) {
		console.error('[new-job] required page elements missing — init skipped');
		return;
	}
	const submitLabel = submitButton.querySelector('.btn-label');
	const baseSubmitText = submitLabel.textContent;

	const i18nNode = document.getElementById('newjob-i18n');
	const I18N = Object.assign({}, i18nNode ? i18nNode.dataset : {});
	const SELECT_LANGUAGE = I18N.select_language || 'Select Language';

	function showError(message) {
		Common.showError(errorBox, message);
	}

	function message(key, arg) {
		const text = I18N[key] || key;
		return arg === undefined || arg === null ? text : text.replace('{n}', arg);
	}

	let convertTimerId = null;

	function startConvertTimer() {
		const started = Date.now();
		convertTimerEl.textContent = '0:00';
		convertTimerId = setInterval(() => {
			const s = Math.floor((Date.now() - started) / 1000);
			convertTimerEl.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
		}, 1000);
	}

	function stopConvertTimer() {
		if (convertTimerId) {
			clearInterval(convertTimerId);
			convertTimerId = null;
		}
		convertTimerEl.textContent = '';
	}

	let dropzoneTimerId = null;

	function reset() {
		clearTimeout(dropzoneTimerId);
		dropzone.hidden = false;
		dropzone.classList.remove('fade-out');
		dropzone.removeAttribute('aria-hidden');
		fileCard.hidden = true;
		fileSlot.after(detectResult);
		pageHead.classList.remove('has-file');
		errorBox.hidden = true;
		optionsPanel.hidden = true;
		stopConvertTimer();
		convertBox.hidden = true;
		uploadBox.hidden = true;
		submitButton.disabled = false;
		langDetect.hidden = true;
		langDetect.classList.remove('ok', 'fail');
		fileDetails.hidden = true;
		fileDetailsBody.hidden = true;
		fileDetailsBody.innerHTML = '';
		fileDetailsToggle.classList.remove('open');
		fileDetailsToggle.setAttribute('aria-expanded', 'false');
		detectModal.hidden = true;
		costBox.hidden = true;
		costBalance.hidden = true;
		submitLabel.textContent = baseSubmitText;
	}

	function wireDropTarget(target) {
		target.addEventListener('dragover', (e) => {
			e.preventDefault();
			target.classList.add('dragover');
		});
		target.addEventListener('dragleave', () => target.classList.remove('dragover'));
		target.addEventListener('drop', (e) => {
			e.preventDefault();
			target.classList.remove('dragover');
			if (e.dataTransfer.files.length) onFile(e.dataTransfer.files[0]);
		});
	}

	function wireDropzone() {
		document.addEventListener('dragover', (e) => e.preventDefault());
		document.addEventListener('drop', (e) => e.preventDefault());
		if (!dropzone) return;
		wireDropTarget(dropzone);
		wireDropTarget(fileCard);
		dropzone.addEventListener('click', () => fileInput.click());
		dropzone.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				fileInput.click();
			}
		});
		fileReplace.addEventListener('click', () => fileInput.click());
		fileInput.addEventListener('change', () => {
			if (fileInput.files.length) onFile(fileInput.files[0]);
		});
	}

	function showFileCard(name) {
		fileCardName.textContent = name;
		fileCard.style.minHeight = dropzone.offsetHeight + 'px';
		fileCard.hidden = false;
		fileCardHead.appendChild(detectResult);
		pageHead.classList.add('has-file');
		dropzone.classList.add('fade-out');
		dropzone.setAttribute('aria-hidden', 'true');
		dropzoneTimerId = setTimeout(() => {
			dropzone.hidden = true;
		}, FADE_MS);
	}

	async function onFile(file) {
		reset();
		currentFile = file;
		currentKind = null;
		duration = undefined;
		currentChars = undefined;
		detectResult.hidden = false;
		detectResult.textContent = message('inspecting', file.name);

		try {
			const detection = await window.FileDetect.detect(file);
			currentKind = detection.kind === 'subtitle' || detection.kind === 'media' ? detection.kind : null;
			if (detection.duration) duration = detection.duration;
			const stats = detection.details && detection.details.subtitles;
			if (stats && isFinite(stats.characters)) currentChars = stats.characters;

			if (currentKind === null) {
				showError(detection.messageKey ? message(detection.messageKey, detection.messageArg) : message('unsupported_type', detection.ext));
				return;
			}

			const size = window.FileDetect.sizeCheck(file);
			if (!size.ok) {
				detectResult.textContent = message(size.errorKey, size.errorArg);
				return;
			}

			Common.track('file_selected', {
				file_format: detection.ext,
				job_type: detection.kind === 'media' ? 'transcribe' : 'translate'
			});

			detectResult.textContent = detection.kind === 'subtitle'
				? message('detected_subtitle')
				: message('detected_media') + (size.warningKey ? ' ' + message(size.warningKey, size.warningArg) : '');

			renderFileDetails(detection.details);
			showFileCard(file.name);
			await showOptions(detection.kind);
			if (detection.kind === 'media') showDetectConsent();
			else {
				if (pendingHandoffLang) applyHandoffLanguage();
				else detectSourceLanguage();
				applyHandoffTarget();
				if (handoffAutoSubmit) {
					handoffAutoSubmit = false;
					setTimeout(() => {
						if (!translateOptions.hidden && !submitButton.disabled) submitButton.click();
					}, 1000);
				}
			}
		} catch (e) {
			showError(e.message || message('process_failed'));
		}
	}

	async function showOptions(kind) {
		const info = await window.AI.serviceInfo(kind === 'subtitle' ? 'translation' : 'transcription');
		const apis = apiIds(info.data.apis);
		const stored = window.AI.getConfig();
		const lastApi = stored.lastApi;
		const lastLanguage = stored.lastUsedLanguage;

		if (kind === 'subtitle') {
			transcribeOptions.hidden = true;
			translateOptions.hidden = false;
			translateOptions.appendChild(langDetect);
			const handoffApi = pendingHandoffModel && apis.includes(pendingHandoffModel) ? pendingHandoffModel : null;
			pendingHandoffModel = null;
			const preApi = handoffApi || (apis.includes(lastApi) ? lastApi : apis[0]);
			const modelSelect = translateOptions.querySelector('select[name="model"]');
			fillSelect(modelSelect, apis.map((id) => ({ id: id, label: id })), 'id', 'label', preApi);
			await loadLanguages(modelSelect.value, lastLanguage);

			modelSelect.onchange = async () => {
				const previous = Array.from(translateOptions.querySelectorAll('select[data-role="language"]')).map((s) => s.value);
				await loadLanguages(modelSelect.value, null, previous);
				renderEstimate();
			};
		} else {
			translateOptions.hidden = true;
			transcribeOptions.hidden = false;
			transcribeOptions.appendChild(langDetect);
			const modelSelect = transcribeOptions.querySelector('select[name="model"]');
			fillSelect(modelSelect, apis.map((id) => ({ id: id, label: id })), 'id', 'label', apis.includes(lastApi) ? lastApi : apis[0]);
			await loadLanguages(modelSelect.value, lastLanguage);

			modelSelect.onchange = async () => {
				const select = transcribeOptions.querySelector('select[data-role="language"]');
				await loadLanguages(modelSelect.value, null, [select.value]);
				renderEstimate();
			};
		}

		optionsPanel.hidden = false;
		await loadPrices();
		loadBalance();
		renderEstimate();
	}

	function indexPrices(list) {
		const map = {};
		if (Array.isArray(list)) {
			for (const item of list) {
				const price = parseFloat(item && item.price);
				if (item && item.name && isFinite(price)) map[item.name] = price;
			}
		}
		return map;
	}

	async function loadPrices() {
		if (prices !== null) return;
		try {
			const info = await window.AI.servicesInfo();
			const services = info.data && (info.data.services || info.data);
			prices = {
				media: indexPrices(services && services.Transcription),
				subtitle: indexPrices(services && services.Translation)
			};
		} catch (e) {
			prices = false;
		}
	}

	function loadBalance() {
		if (balanceAsked || !window.AI.loggedIn()) return;
		balanceAsked = true;
		window.AI.getCredits().then((result) => {
			if (result && result.success) {
				userBalance = result.credits;
				renderEstimate();
			}
		}).catch(() => {});
	}

	function currentEstimate() {
		if (!prices || !currentKind) return null;
		const scope = currentKind === 'media' ? transcribeOptions : translateOptions;
		const apiSelect = scope.querySelector('select[name="model"]');
		if (!apiSelect || !apiSelect.value) return null;
		let price = prices[currentKind][apiSelect.value];
		if (!isFinite(price)) {
			const base = apiSelect.value.replace(/_(advanced|low)$/, '');
			if (base !== apiSelect.value) price = prices[currentKind][base];
		}
		if (!isFinite(price)) return null;
		const units = currentKind === 'media' ? duration : currentChars;
		return { price: price, units: isFinite(units) ? units : null };
	}

	function renderBalance(total) {
		if (userBalance === null) {
			costBalance.hidden = true;
			return;
		}
		costBalance.hidden = false;
		costBalance.classList.remove('form-error');
		costBalance.textContent = '';
		if (total !== null && userBalance < total) {
			costBalance.classList.add('form-error');
			costBalance.textContent = I18N.estimate_low + ' — ' + I18N.balance + ': ' + fmtCredits(userBalance) + ' ';
			const link = document.createElement('a');
			link.href = '/buy';
			link.textContent = I18N.buy_credits;
			costBalance.appendChild(link);
		} else {
			costBalance.textContent = I18N.balance + ': ' + fmtCredits(userBalance) + ' ' + I18N.credits_word;
		}
	}

	function estimateNode(label) {
		const strong = document.createElement('strong');
		strong.className = 'cost-estimate-amount';
		strong.textContent = label;
		return strong;
	}

	function renderEstimate() {
		const estimate = currentEstimate();
		if (!estimate) {
			costBox.hidden = true;
			submitLabel.textContent = baseSubmitText;
			lastEstimateText = '';
			return;
		}
		costBox.hidden = false;
		const total = estimate.units !== null ? Math.ceil(estimate.units * estimate.price) : null;
		if (total !== null) {
			const label = '≈ ' + fmtCredits(total) + ' ' + I18N.credits_word;
			if (label !== lastEstimateText) {
				lastEstimateText = label;
				costValue.textContent = I18N.estimate + ': ';
				costValue.appendChild(estimateNode(label));
				submitLabel.textContent = baseSubmitText + ' · ';
				submitLabel.appendChild(estimateNode(label));
			}
		} else {
			lastEstimateText = '';
			costValue.textContent = I18N.estimate + ': ' + fmtCredits(estimate.price) + ' ' + I18N.credits_word + ' / ' + (currentKind === 'media' ? I18N.per_second : I18N.per_character);
			submitLabel.textContent = baseSubmitText;
		}
		costNote.hidden = currentKind !== 'subtitle';
		renderBalance(total);
	}

	async function loadLanguages(apiId, preferred, previous) {
		const kind = currentKind === 'subtitle' ? 'translation' : 'transcription';
		const languages = await window.AI.languagesFor(kind, apiId);
		const scope = currentKind === 'subtitle' ? translateOptions : transcribeOptions;
		const selects = scope.querySelectorAll('select[data-role="language"]');
		selects.forEach((select, i) => {
			fillSelect(select, languages, 'language_code', 'language_name', remapLanguage((previous && previous[i]) || preferred, languages), SELECT_LANGUAGE);
		});
	}

	function setLangStatus(text, state, withSpinner) {
		langDetect.textContent = '';
		if (withSpinner) langDetect.appendChild(Object.assign(document.createElement('span'), { className: 'spinner' }));
		const textNode = document.createElement('span');
		textNode.className = 'lang-detect-text';
		textNode.textContent = text || '';
		langDetect.appendChild(textNode);
		langDetect.hidden = false;
		langDetect.classList.remove('ok', 'fail');
		if (state) langDetect.classList.add(state);
		langDetect.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
		textNode.classList.remove('pulse');
		void textNode.offsetWidth;
		textNode.classList.add('pulse');
		textNode.addEventListener('animationend', () => textNode.classList.remove('pulse'), { once: true });
	}

	function showDetectConsent() {
		detectModal.hidden = false;
		document.getElementById('detect-modal-yes').focus();
	}

	function skipDetection() {
		detectModal.hidden = true;
		setLangStatus(I18N.detect_skipped);
	}

	document.getElementById('detect-modal-yes').addEventListener('click', () => {
		detectModal.hidden = true;
		detectSourceLanguage();
	});
	document.getElementById('detect-modal-no').addEventListener('click', skipDetection);
	detectModal.addEventListener('click', (e) => {
		if (e.target === detectModal) skipDetection();
	});
	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && !detectModal.hidden) skipDetection();
		else if (e.key === 'Escape' && !sameLangModal.hidden) closeSameLangModal();
	});

	const sameLangModal = document.getElementById('same-lang-modal');
	const sameLangOk = document.getElementById('same-lang-modal-ok');

	function showSameLangModal() {
		sameLangModal.hidden = false;
		sameLangOk.focus();
	}

	function closeSameLangModal() {
		sameLangModal.hidden = true;
		submitButton.focus();
	}

	sameLangOk.addEventListener('click', closeSameLangModal);
	sameLangModal.addEventListener('click', (e) => {
		if (e.target === sameLangModal) closeSameLangModal();
	});
	sameLangModal.addEventListener('keydown', (e) => {
		if (e.key === 'Tab') {
			e.preventDefault();
			sameLangOk.focus();
		}
	});

	const baseLanguage = Common.baseLanguage;
	const remapLanguage = Common.remapLanguage;

	const esc = Common.esc;

	function fmtDuration(seconds) {
		if (!isFinite(seconds) || seconds <= 0) return null;
		const total = Math.round(seconds);
		const pad = (n) => String(n).padStart(2, '0');
		const h = Math.floor(total / 3600);
		const m = Math.floor((total % 3600) / 60);
		const s = total % 60;
		return h > 0 ? h + ':' + pad(m) + ':' + pad(s) : m + ':' + pad(s);
	}

	function fmtKbps(bitsPerSecond) {
		return isFinite(bitsPerSecond) && bitsPerSecond > 0 ? Math.round(bitsPerSecond / 1000) + ' kbps' : null;
	}

	function fmtKHz(hertz) {
		return isFinite(hertz) && hertz > 0 ? (hertz / 1000).toFixed(1) + ' kHz' : null;
	}

	function fmtChannels(track) {
		if (!isFinite(track.channels) || track.channels <= 0) return null;
		if (track.channels > 2 && track.layout) return track.channels + ' ch · ' + track.layout;
		return track.channels + ' ch';
	}

	function joinProfile(format, profile) {
		if (!format) return profile || null;
		return profile ? format + ' · ' + profile : format;
	}

	function detailRows(rows) {
		return rows
			.filter((r) => r[1] !== null && r[1] !== undefined && r[1] !== '')
			.map((r) => '<div class="fd-row"><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>')
			.join('');
	}

	function detailGroup(title, rows) {
		const html = detailRows(rows);
		return html ? '<div class="fd-group"><h4>' + esc(title) + '</h4><dl>' + html + '</dl></div>' : '';
	}

	function renderFileDetails(details) {
		if (!details) return;
		const L = I18N;
		const c = details.container || {};
		let html = detailGroup(L.details_container, [
			[L.details_format, joinProfile(c.format, c.profile)],
			[L.details_duration, fmtDuration(c.duration)],
			[L.details_size, isFinite(c.size) && c.size > 0 ? window.FileDetect.formatSize(c.size) : null],
			[L.details_bitrate, fmtKbps(c.bitrate)]
		]);
		for (const v of details.video || []) {
			html += detailGroup(L.details_video, [
				[L.details_format, joinProfile(v.format, v.profile)],
				[L.details_resolution, v.width > 0 && v.height > 0 ? v.width + ' × ' + v.height : null],
				[L.details_frame_rate, isFinite(v.frameRate) && v.frameRate > 0 ? Math.round(v.frameRate) + ' fps' : null],
				[L.details_bitrate, fmtKbps(v.bitrate)]
			]);
		}
		const audioTracks = details.audio || [];
		audioTracks.forEach((a, i) => {
			const title = audioTracks.length > 1 ? L.details_audio + ' ' + (i + 1) : L.details_audio;
			html += detailGroup(title, [
				[L.details_format, joinProfile(a.format, a.profile)],
				[L.details_channels, fmtChannels(a)],
				[L.details_sample_rate, fmtKHz(a.sampleRate)],
				[L.details_bitrate, fmtKbps(a.bitrate)],
				[L.details_language, a.language]
			]);
		});
		const s = details.subtitles;
		if (s) {
			html += detailGroup(L.details_subtitles, [
				[L.details_format, s.format],
				[L.details_captions, isFinite(s.captions) && s.captions > 0 ? s.captions.toLocaleString() : null],
				[L.details_duration, fmtDuration(s.duration)],
				[L.details_characters, isFinite(s.characters) && s.characters > 0 ? s.characters.toLocaleString() : null],
				[L.details_words, isFinite(s.words) && s.words > 0 ? s.words.toLocaleString() : null],
				[L.details_avg_length, isFinite(s.avgLength) && s.avgLength > 0 ? String(s.avgLength) : null]
			]);
		}
		if (!html) return;
		fileDetailsBody.innerHTML = html;
		fileDetailsBody.hidden = false;
		fileDetails.hidden = false;
	}

	fileDetailsToggle.addEventListener('click', () => {
		const open = fileDetailsToggle.getAttribute('aria-expanded') !== 'true';
		fileDetailsBody.hidden = !open;
		fileDetailsToggle.classList.toggle('open', open);
		fileDetailsToggle.setAttribute('aria-expanded', String(open));
	});

	function applyDetectedLanguage(lang) {
		if (!lang || !lang.ISO_639_1) {
			setLangStatus(I18N.language_detect_failed, 'fail');
			return;
		}
		const scope = currentKind === 'subtitle' ? translateOptions : transcribeOptions;
		const select = currentKind === 'subtitle'
			? scope.querySelectorAll('select[data-role="language"]')[0]
			: scope.querySelector('select[data-role="language"]');
		if (!select || !select.options.length) {
			setLangStatus(I18N.language_detect_failed, 'fail');
			return;
		}

		const base = baseLanguage(lang.ISO_639_1);
		let match = null;
		for (const option of select.options) {
			if (baseLanguage(option.value) === base) { match = option; break; }
		}
		if (match) {
			select.value = match.value;
			setLangStatus(I18N.language_detected + ' ' + (lang.name || match.textContent) + ' (' + match.value + ')', 'ok');
		} else {
			setLangStatus(I18N.language_detected + ' ' + (lang.name || lang.ISO_639_1) + ' (' + lang.ISO_639_1 + ')', 'ok');
		}
	}

	async function pollDetection(correlationId) {
		const started = Date.now();
		while (Date.now() - started < 120000) {
			const response = await window.AI.languageDetectionStatus(correlationId);
			if (response.status === 'COMPLETED' && response.data && response.data.language) {
				return response.data.language;
			}
			if (response.status === 'ERROR' || response.status === 'TIMEOUT') {
				throw new Error((response.errors && response.errors.join(', ')) || 'Language detection failed');
			}
			await new Promise((r) => setTimeout(r, 3000));
		}
		throw new Error('Language detection timed out');
	}

	async function detectSourceLanguage() {
		if (!currentFile || !currentKind) return;

		try {
			setLangStatus(I18N.detecting_language, null, true);

			let payload = currentFile;
			if (currentKind === 'media') {
				payload = await window.FFmpegService.convertToMonoMp3(currentFile, null, DETECT_SECONDS);
			}

			const response = await window.AI.detectLanguage(payload, DETECT_SECONDS);
			let lang = null;
			if (response && response.data && response.data.language) {
				lang = response.data.language;
			} else if (response && response.correlation_id) {
				lang = await pollDetection(response.correlation_id);
			} else {
				throw new Error((response && response.errors && response.errors.join(', ')) || 'Language detection failed');
			}
			applyDetectedLanguage(lang);
		} catch (e) {
			setLangStatus(I18N.language_detect_failed, 'fail');
		}
	}

	function applyHandoffLanguage() {
		const select = translateOptions.querySelectorAll('select[data-role="language"]')[0];
		const code = pendingHandoffLang;
		pendingHandoffLang = null;
		if (!select || !select.options.length || !code) {
			setLangStatus(I18N.language_detect_failed, 'fail');
			return;
		}
		const base = baseLanguage(code);
		let match = null;
		for (const option of select.options) {
			if (baseLanguage(option.value) === base) { match = option; break; }
		}
		if (match) {
			select.value = match.value;
			setLangStatus(I18N.source_lang_subtitle + ': ' + match.textContent + ' (' + match.value + ')', 'ok');
		} else {
			setLangStatus(I18N.source_lang_subtitle + ': ' + code, 'ok');
		}
		renderEstimate();
		submitButton.scrollIntoView({ behavior: 'smooth', block: 'center' });
	}

	function applyHandoffTarget() {
		const code = pendingHandoffTarget;
		pendingHandoffTarget = null;
		if (!code) return;
		const select = translateOptions.querySelectorAll('select[data-role="language"]')[1];
		if (!select || !select.options.length) return;
		const base = baseLanguage(code);
		for (const option of select.options) {
			if (option.value && baseLanguage(option.value) === base) {
				select.value = option.value;
				return;
			}
		}
	}

	submitButton.addEventListener('click', async () => {
		if (!currentFile || !currentKind) return;
		const langScope = currentKind === 'media' ? transcribeOptions : translateOptions;
		const missingLanguage = Array.from(langScope.querySelectorAll('select[data-role="language"]')).some((s) => !s.value);
		if (missingLanguage) {
			showError(SELECT_LANGUAGE);
			return;
		}
		if (currentKind === 'subtitle') {
			const langSelects = langScope.querySelectorAll('select[data-role="language"]');
			if (langSelects[0].value === langSelects[1].value) {
				showSameLangModal();
				return;
			}
		}
		submitButton.disabled = true;
		errorBox.hidden = true;

		try {
			let payload = currentFile;
			let api, language, from, to;

			if (currentKind === 'media') {
				convertBox.hidden = false;
				startConvertTimer();
				payload = await window.FFmpegService.convertToMonoMp3(currentFile, (p) => {
					convertBar.value = Math.round(p * 100);
				}, duration);
				stopConvertTimer();
				convertBox.hidden = true;

				const scope = transcribeOptions;
				api = scope.querySelector('select[name="model"]').value;
				language = scope.querySelector('select[data-role="language"]').value;
			} else {
				const scope = translateOptions;
				api = scope.querySelector('select[name="model"]').value;
				const langSelects = scope.querySelectorAll('select[data-role="language"]');
				from = langSelects[0].value;
				to = langSelects[1].value;
			}

			const options = currentKind === 'media'
				? { api: api, language: language }
				: { api: api, from: from, to: to };

			window.AI.saveConfig({
				lastApi: api,
				lastUsedLanguage: currentKind === 'media' ? language : to
			});

			uploadBox.hidden = false;
			const kind = currentKind === 'media' ? 'transcribe' : 'translate';
			const response = await window.AI.initiate(kind, payload, options, (p) => {
				uploadBar.value = Math.round(p * 100);
			});
			uploadBox.hidden = true;

			if (response && response.correlation_id) {
				Common.track('job_submitted', currentKind === 'media'
					? { job_type: 'transcribe', model: api, source_lang: language }
					: { job_type: 'translate', model: api, source_lang: from, target_lang: to });
				location.href = '/jobs/' + kind + '/' + encodeURIComponent(response.correlation_id);
			} else {
				showError((response && response.errors && response.errors.join(', ')) || message('submit_failed'));
				submitButton.disabled = false;
			}
		} catch (e) {
			stopConvertTimer();
			convertBox.hidden = true;
			uploadBox.hidden = true;
			const ambiguous = e && typeof e.status === 'number' && (e.status === 0 || e.status >= 500);
			showError(ambiguous ? I18N.possibly_submitted : (e.key ? message(e.key, e.arg) : (e.message || message('processing_failed'))));
			submitButton.disabled = false;
		}
	});

	wireDropzone();

	(function () {
		let raw = sessionStorage.getItem('ai_newjob_pending');
		if (!raw) return;
		sessionStorage.removeItem('ai_newjob_pending');
		let saved;
		try {
			saved = JSON.parse(raw);
		} catch (e) {
			return;
		}
		if (!saved || !saved.content || !saved.name) return;
		pendingHandoffLang = saved.lang || null;
		pendingHandoffTarget = saved.to_lang || null;
		pendingHandoffModel = saved.model || null;
		handoffAutoSubmit = saved.auto === true && typeof saved.ts === 'number' && (Date.now() - saved.ts) < HANDOFF_TTL;
		onFile(new File([saved.content], saved.name, { type: 'text/plain' }));
	})();
})();
