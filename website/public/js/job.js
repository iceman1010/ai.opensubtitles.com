(function () {
	if (!window.AI.requireAuth()) return;

	const DEBUG = window.SITE.debug;

	const I18N = window.JOB_I18N || {};
	function t(key) {
		return (typeof I18N[key] === 'string' && I18N[key]) || key;
	}

	const root = document.getElementById('job-status-card');
	if (!root) return;

	const kind = root.dataset.jobType;
	const jobId = root.dataset.jobId;
	if (DEBUG) console.debug('[job-debug] start', { kind: kind, jobId: jobId });

	const stateEl = document.getElementById('job-state');
	const processingBox = document.getElementById('job-processing');
	const processingTimerEl = document.getElementById('processing-timer');
	const detailEl = document.getElementById('job-detail');
	const downloadButton = document.getElementById('job-download');
	const previewButton = document.getElementById('job-preview');
	const errorEl = document.getElementById('job-errors');
	const qualityEl = document.getElementById('job-quality');
	const qualityNoteEl = document.getElementById('job-quality-note');
	const readabilityCard = document.getElementById('readability-card');
	const readabilityStats = document.getElementById('readability-stats');
	const readabilityLimits = document.getElementById('readability-limits');
	const readabilitySummary = document.getElementById('readability-summary');
	const readabilityProblems = document.getElementById('readability-problems');
	const readabilityDetails = document.getElementById('readability-details');

	const POLL_START = 3000;
	const POLL_MAX = 30000;
	const POLL_TIMEOUT = 20 * 60 * 1000;
	const PROBLEM_CHUNK = 50;
	let pendingProblems = [];
	let problemObserver = null;
	const started = Date.now();

	let processingTimerId = null;

	const REFUND_DELAY = 2000;
	const REFUND_TICK = 70;
	const REFUND_MAX_STEPS = 30;
	let refundAnimated = false;

	function animateRefund(priceEl, leftEl, price, creditsLeft, refund) {
		if (refundAnimated || !priceEl || !leftEl) return;
		refundAnimated = true;
		const steps = Math.max(1, Math.min(Math.round(refund), REFUND_MAX_STEPS));
		const step = refund / steps;
		const set = (used, left) => {
			priceEl.textContent = fmt(used);
			leftEl.textContent = fmt(left);
		};
		const finish = () => set(0, creditsLeft + refund);
		if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			finish();
			return;
		}
		setTimeout(() => {
			let i = 0;
			const timerId = setInterval(() => {
				i += 1;
				if (i >= steps) {
					clearInterval(timerId);
					finish();
					return;
				}
				set(price - step * i, creditsLeft + step * i);
			}, REFUND_TICK);
		}, REFUND_DELAY);
	}

	function startProcessing() {
		if (!processingBox.hidden) return;
		processingBox.hidden = false;
		processingTimerEl.textContent = '0:00';
		const started = Date.now();
		processingTimerId = setInterval(() => {
			const s = Math.floor((Date.now() - started) / 1000);
			processingTimerEl.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
		}, 1000);
	}

	function stopProcessing() {
		processingBox.hidden = true;
		if (processingTimerId) {
			clearInterval(processingTimerId);
			processingTimerId = null;
		}
	}

	async function poll() {
		let response;
		try {
			response = await window.AI.status(kind, jobId);
		if (DEBUG) console.debug('[job-debug] poll response:', JSON.parse(JSON.stringify(response)));
		} catch (e) {
			if (e.auth) return;
			stateEl.textContent = t('state_retrying');
			return schedule(POLL_MAX);
		}

		if (response.status === 'COMPLETED' && response.data) {
			stopProcessing();
			stateEl.textContent = '';
			renderComplete(response.data);
			return;
		}

		if (response.status === 'ERROR' || response.status === 'TIMEOUT') {
			stopProcessing();
			stateEl.textContent = response.status === 'TIMEOUT' ? t('state_timed_out') : t('state_failed');
			errorEl.hidden = false;
			errorEl.textContent = (response.errors && response.errors.join(', ')) || t('failed_fallback');
			return;
		}

		if (Date.now() - started > POLL_TIMEOUT) {
			stopProcessing();
			stateEl.textContent = t('state_still_processing');
			return;
		}

		stateEl.textContent = '';
		startProcessing();
		if (DEBUG) console.debug('[job-debug] no terminal branch matched — keep polling', { status: response.status, hasData: !!response.data });
		schedule(POLL_START);
	}

	let currentDelay = POLL_START;
	function schedule(delay) {
		currentDelay = Math.min(Math.max(delay, currentDelay * 1.2), POLL_MAX);
		setTimeout(poll, currentDelay);
	}

	const el = Common.make;

	function fmt(n) {
		return typeof n === 'number' ? Number.isInteger(n) ? String(n) : n.toFixed(1) : '–';
	}

	function timecode(seconds) {
		if (typeof seconds !== 'number') return '–';
		const h = Math.floor(seconds / 3600);
		const m = Math.floor((seconds % 3600) / 60);
		const s = Math.floor(seconds % 60);
		const mm = String(m).padStart(2, '0');
		const ss = String(s).padStart(2, '0');
		return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
	}

	function renderComplete(data) {
		Common.track('job_completed', { job_type: kind, credits_spent: data.total_price,
			duration_s: Math.round((Date.now() - started) / 1000) });
		stateEl.textContent = t('state_completed');
		detailEl.hidden = false;

		const nameEl = document.getElementById('job-file');
		const priceEl = document.getElementById('job-price');
		const leftEl = document.getElementById('job-credits-left');
		if (nameEl) nameEl.textContent = data.file_name || '';
		if (priceEl) priceEl.textContent = data.total_price !== undefined ? data.total_price : '–';
		if (leftEl) leftEl.textContent = data.credits_left !== undefined ? data.credits_left : '–';

		if (data.quality) {
			try {
				qualityEl.hidden = false;
				const passed = data.quality.valid === true;
				qualityEl.textContent = passed
					? t('quality_pass')
					: t('quality_fail').replace('{n}', String(data.quality_refund || 0));
				qualityEl.classList.add(passed ? 'quality-pass' : 'quality-fail');
				if (!passed && qualityNoteEl) {
					qualityNoteEl.textContent = t('quality_fail_note');
					qualityNoteEl.hidden = false;
				}
				if (!passed && data.quality_refund > 0) {
					animateRefund(priceEl, leftEl, Number(data.total_price || 0), Number(data.credits_left || 0), Number(data.quality_refund));
				}
			} catch (e) {
				console.error('[job] quality render failed:', e);
			}
		}

		if (data.credits_left !== undefined) {
			var finalBalance = Number(data.credits_left || 0);
			if (data.quality && data.quality.valid !== true && data.quality_refund > 0) {
				finalBalance = finalBalance + Number(data.quality_refund);
			}
			document.dispatchEvent(new CustomEvent('ai:credits-update', { detail: { credits: Math.round(finalBalance), animate: true } }));
		}

		if (data.readability) {
			try {
				renderReadability(data.readability);
			} catch (e) {
				console.error('[job] readability render failed:', e);
			}
		}

		try {
			downloadButton.hidden = false;
			downloadButton.addEventListener('click', async () => {
				downloadButton.disabled = true;
				try {
					await window.AI.downloadFile(data.url, data.file_name);
					Common.track('result_downloaded', { job_type: kind, source: 'job_page' });
				} catch (e) {
					qualityEl.hidden = false;
					qualityEl.textContent = t('download_failed').replace('{n}', e.message);
				}
				downloadButton.disabled = false;
			});
		} catch (e) {
			console.error('[job] download wiring failed:', e);
		}

		try {
			previewButton.hidden = false;
			previewButton.addEventListener('click', async () => {
				previewButton.disabled = true;
				try {
					const content = await window.AI.fileText(data.url);
					PreviewModal.open(data.file_name, content, {
						download: t('download'),
						close: t('close'),
						font_smaller: t('font_smaller'),
						font_larger: t('font_larger'),
						find_placeholder: t('find_placeholder'),
						find: t('find'),
						cues: t('cues'),
						prev_match: t('prev_match'),
						next_match: t('next_match')
					}, null, 'job');
				} catch (e) {
					if (!e.auth) {
						errorEl.hidden = false;
						errorEl.textContent = t('preview_failed') + ': ' + e.message;
					}
				} finally {
					previewButton.disabled = false;
				}
			});
		} catch (e) {
			console.error('[job] preview wiring failed:', e);
		}
	}

	function renderReadability(r) {
		readabilityCard.hidden = false;
		readabilityStats.innerHTML = '';
		readabilitySummary.innerHTML = '';
		readabilityProblems.innerHTML = '';

		const th = r.thresholds || {};
		const maxCpsOver = typeof r.max_cps === 'number' && typeof th.max_cps === 'number' && r.max_cps > th.max_cps;
		const maxCplOver = typeof r.max_cpl === 'number' && typeof th.max_cpl === 'number' && r.max_cpl > th.max_cpl;

		const stats = [
			[t('captions'), fmt(r.captions), false],
			[t('analyzed'), fmt(r.analyzed), false],
			[t('avg_speed'), fmt(r.avg_cps) + ' cps', false],
			[t('max_speed'), fmt(r.max_cps) + ' cps', maxCpsOver],
			[t('longest_line'), fmt(r.max_cpl) + ' chars', maxCplOver]
		];
		for (const [label, value, over] of stats) {
			const chip = el('div', 'stat-chip' + (over ? ' over-limit' : ''));
			chip.appendChild(el('span', 'stat-label', label));
			chip.appendChild(el('span', 'stat-value', value));
			readabilityStats.appendChild(chip);
		}

		readabilityLimits.textContent = t('limits') + ': ' +
			fmt(th.max_cps) + ' cps · ' + fmt(th.max_cpl) + ' ' + t('chars_line') + ' · ' +
			fmt(th.max_lines) + ' ' + t('lines');

		const byType = r.problems_by_type || {};
		const typeEntries = Object.entries(byType).filter(([, count]) => count > 0);
		const total = typeEntries.reduce((sum, [, count]) => sum + count, 0);

		if (total === 0) {
			readabilitySummary.appendChild(el('p', 'quality-pass', t('no_problems')));
			readabilityDetails.hidden = true;
			return;
		}

		readabilitySummary.appendChild(el('p', 'read-issues-line',
			total + ' ' + t('issues_total')));

		for (const [type, count] of typeEntries) {
			readabilitySummary.appendChild(el('span', 'issue-chip',
				t(type) + ': ' + count));
		}

		const problems = r.problems || [];
		readabilityDetails.hidden = problems.length === 0;
		setupProblemLazyLoading(problems);
	}

	function setupProblemLazyLoading(problems) {
		if (problemObserver) {
			problemObserver.disconnect();
			problemObserver = null;
		}
		pendingProblems = problems.slice();
		readabilityProblems.innerHTML = '';
		const sentinel = document.createElement('div');
		sentinel.id = 'read-sentinel';
		readabilityProblems.appendChild(sentinel);
		problemObserver = new IntersectionObserver((entries) => {
			if (entries.some((entry) => entry.isIntersecting)) appendProblemChunk();
		});
		problemObserver.observe(sentinel);
	}

	function appendProblemChunk() {
		const sentinel = document.getElementById('read-sentinel');
		const chunk = pendingProblems.splice(0, PROBLEM_CHUNK);
		chunk.forEach((p) => readabilityProblems.insertBefore(renderProblem(p), sentinel));
		if (pendingProblems.length === 0 && problemObserver) {
			problemObserver.disconnect();
			problemObserver = null;
			if (sentinel) sentinel.hidden = true;
		}
	}

	function renderProblem(p) {
		const row = el('div', 'read-problem ' + (p.severity === 'critical' ? 'sev-critical' : 'sev-minor'));
		const meta = el('div', 'read-meta');

		meta.appendChild(el('strong', null, '#' + p.caption));
		meta.appendChild(el('span', 'sev-badge ' + (p.severity === 'critical' ? 'sev-critical' : 'sev-minor'), p.severity));
		const rt = el('span', 'read-time', timecode(p.start_seconds) + ' → ' + timecode(p.end_seconds));
		rt.dir = 'ltr';
		meta.appendChild(rt);
		if (typeof p.duration_seconds === 'number') meta.appendChild(el('span', null, fmt(p.duration_seconds) + 's'));
		if (typeof p.chars === 'number') meta.appendChild(el('span', null, p.chars + ' ' + t('chars')));
		if (typeof p.cps === 'number') meta.appendChild(el('span', null, fmt(p.cps) + ' cps'));

		row.appendChild(meta);

		if (p.text) {
			const rt = el('div', 'read-text', p.text);
			rt.dir = 'auto';
			row.appendChild(rt);
		}

		const issues = el('div', 'read-issues');
		for (const issue of p.issues || []) {
			const unit = issue.type === 'reading_speed' ? ' cps' : '';
			issues.appendChild(el('span', 'issue-chip sev-' + (issue.severity === 'critical' ? 'critical' : 'minor'),
				t(issue.type) + ': ' + fmt(issue.value) + unit +
				' (' + t('limit') + ' ' + fmt(issue.limit) + unit + ')'));
		}
		if (issues.childNodes.length) row.appendChild(issues);

		return row;
	}

	window.AI.renderReadability = renderReadability;

	poll().catch((e) => console.error('[job] poll crashed:', e));
})();
