(function () {
	document.addEventListener('ai:auth-expired', () => {
		if (!location.pathname.includes('/login')) {
			sessionStorage.setItem('ai_redirect_after_login', location.pathname);
			var lp = document.querySelector('meta[name="locale-prefix"]');
			var prefix = lp ? lp.getAttribute('content') || '' : '';
			location.href = prefix + '/login?expired=1';
		}
	});

	const CREDITS_CACHE_KEY = 'ai_credits_cache';
	const CREDITS_TTL = 3600000;

	function readCreditsCache() {
		try {
			var c = JSON.parse(localStorage.getItem(CREDITS_CACHE_KEY) || 'null');
			if (c && typeof c.v === 'number' && (Date.now() - c.t) < CREDITS_TTL) return Math.round(c.v);
		} catch (e) {}
		return null;
	}

	function writeCreditsCache(v) {
		try {
			localStorage.setItem(CREDITS_CACHE_KEY, JSON.stringify({ v: Math.round(v), t: Date.now() }));
		} catch (e) {}
	}

	function renderCredits(v) {
		var a = document.getElementById('credits-amount');
		if (a) a.textContent = String(Math.round(v));
	}

	var creditsAnimTimer = null;

	function animateCreditsTo(target) {
		var a = document.getElementById('credits-amount');
		if (!a) return;
		var start = parseInt(a.textContent, 10);
		if (isNaN(start)) start = 0;
		target = Math.round(target);
		if (start === target) {
			a.textContent = String(target);
			return;
		}
		if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			a.textContent = String(target);
			return;
		}
		if (creditsAnimTimer) {
			clearInterval(creditsAnimTimer);
			creditsAnimTimer = null;
		}
		var duration = 1500;
		var tick = 75;
		var steps = duration / tick;
		var step = 0;
		var delta = target - start;
		creditsAnimTimer = setInterval(function () {
			step++;
			if (step >= steps) {
				clearInterval(creditsAnimTimer);
				creditsAnimTimer = null;
				a.textContent = String(target);
				return;
			}
			a.textContent = String(Math.round(start + delta * (step / steps)));
		}, tick);
	}

	function revealCreditsStrip(animate) {
		var s = document.getElementById('credits-strip');
		if (!s) return;
		if (!s.hidden && s.classList.contains('is-open')) return;
		s.hidden = false;
		if (animate && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
			s.classList.add('is-animate');
			s.offsetHeight;
			s.classList.add('is-open');
		} else {
			s.classList.add('is-open');
		}
	}

	async function fetchCredits(animateOnShow) {
		try {
			const result = await window.AI.getCredits();
			if (result && result.success) {
				const v = Math.round(result.credits || 0);
				renderCredits(v);
				writeCreditsCache(v);
				revealCreditsStrip(animateOnShow);
				return v;
			}
		} catch (e) {
			console.error('[credits] fetch failed', e);
		}
		return null;
	}

	function initCredits(loggedIn) {
		var strip = document.getElementById('credits-strip');
		if (!strip) return;

		document.addEventListener('ai:credits-update', (e) => {
			const v = e && e.detail && typeof e.detail.credits === 'number' ? Math.round(e.detail.credits) : null;
			if (v !== null) {
				if (e.detail.animate) {
					animateCreditsTo(v);
				} else {
					if (creditsAnimTimer) {
						clearInterval(creditsAnimTimer);
						creditsAnimTimer = null;
					}
					renderCredits(v);
				}
				writeCreditsCache(v);
				revealCreditsStrip(false);
			}
		});

		var refreshBtn = document.getElementById('credits-refresh');
		if (refreshBtn) {
			refreshBtn.addEventListener('click', () => {
				fetchCredits(false);
			});
		}

		if (!loggedIn) return;

		var cached = readCreditsCache();
		if (cached !== null) {
			renderCredits(cached);
			revealCreditsStrip(false);
			fetchCredits(false);
		} else {
			fetchCredits(true);
		}
	}

	function init() {
		const navLogin = document.getElementById('nav-login');
		const navLogout = document.getElementById('nav-logout');
		const loggedIn = window.AI && window.AI.loggedIn();
		if (navLogin && navLogout) {
			document.querySelectorAll('[data-auth]').forEach((el) => {
				const needsAuth = el.getAttribute('data-auth') === 'in';
				el.hidden = needsAuth ? !loggedIn : loggedIn;
			});
			navLogin.addEventListener('click', () => {
				sessionStorage.removeItem('ai_redirect_after_login');
				sessionStorage.removeItem('ai_resume_search');
			});
			navLogout.addEventListener('click', () => {
				window.AI.logout();
				location.href = '/';
			});
		}

		initCredits(!!loggedIn);

		const form = document.getElementById('login-form');
		if (!form) return;

		const stored = window.AI ? window.AI.getConfig() : {};

		const username = form.querySelector('input[name="username"]');
		if (username && stored.username) username.value = stored.username;

		const remember = form.querySelector('input[name="remember"]');
		if (remember && stored.password) remember.checked = true;

		const notice = document.getElementById('login-notice');
		if (notice && new URLSearchParams(location.search).get('expired')) {
			notice.hidden = false;
		}

		form.addEventListener('submit', async (e) => {
			e.preventDefault();
			const errorBox = document.getElementById('login-error');
			const button = form.querySelector('button[type="submit"]');
			errorBox.hidden = true;
			button.disabled = true;

			const username = form.querySelector('input[name="username"]').value.trim();
			const password = form.querySelector('input[name="password"]').value;
			const remember = form.querySelector('input[name="remember"]').checked;

			const result = await window.AI.login(username, password, remember);
			button.disabled = false;

			if (result.success) {
				const redirect = sessionStorage.getItem('ai_redirect_after_login') || '/dashboard';
				sessionStorage.removeItem('ai_redirect_after_login');
				location.href = redirect;
			} else {
				errorBox.textContent = result.error || 'Login failed';
				errorBox.hidden = false;
			}
		});
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
})();
