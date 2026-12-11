(function () {
	var buttons = document.querySelectorAll('button[data-pkg]');

	function loginRedirect() {
		sessionStorage.setItem('ai_redirect_after_login', location.pathname);
		location.href = '/login';
	}

	Array.prototype.forEach.call(buttons, function (btn) {
		btn.addEventListener('click', loginRedirect);
	});

	if (window.AI && window.AI.loggedIn()) {
		window.AI.creditPackages().then(function (packages) {
			var urls = {};
			(packages || []).forEach(function (pkg) {
				if (pkg.name && pkg.checkout_url) urls[pkg.name] = pkg.checkout_url;
			});
			Array.prototype.forEach.call(buttons, function (btn) {
				var url = urls[btn.getAttribute('data-pkg')];
				if (!url) return;
				btn.removeEventListener('click', loginRedirect);
				btn.addEventListener('click', function () {
					window.open(url, '_blank');
				});
			});
		}).catch(function () {
			Array.prototype.forEach.call(buttons, function (btn) {
				btn.removeEventListener('click', loginRedirect);
				btn.addEventListener('click', function () {
					location.href = '/buy';
				});
			});
		});
	}

	var carousel = document.querySelector('.example-carousel');
	if (carousel) {
		var picker = carousel.querySelector('.example-picker');
		var prevBtn = carousel.querySelector('.example-nav-prev');
		var nextBtn = carousel.querySelector('.example-nav-next');
		if (picker && prevBtn && nextBtn) {
			var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			var cardStep = function () {
				var card = picker.querySelector('.example-card');
				var gap = parseFloat(window.getComputedStyle(picker).columnGap);
				if (!isFinite(gap)) gap = 16;
				return card ? card.getBoundingClientRect().width + gap : 240;
			};
			var navUpdate = function () {
				var max = picker.scrollWidth - picker.clientWidth;
				prevBtn.disabled = picker.scrollLeft <= 1;
				nextBtn.disabled = max <= 1 || picker.scrollLeft >= max - 1;
			};
			var navGo = function (dir) {
				picker.scrollBy({ left: dir * cardStep(), behavior: reduced ? 'auto' : 'smooth' });
			};
			prevBtn.addEventListener('click', function () { navGo(-1); });
			nextBtn.addEventListener('click', function () { navGo(1); });
			picker.addEventListener('scroll', navUpdate, { passive: true });
			window.addEventListener('resize', navUpdate);
			navUpdate();
		}
	}

	var dataEl = document.getElementById('pricing-examples-data');
	if (!dataEl) return;

	var data;
	try {
		data = JSON.parse(dataEl.textContent);
	} catch (e) {
		return;
	}

	var creditsLabel = '';
	var labelsEl = document.getElementById('pricing-examples-labels');
	if (labelsEl) {
		try {
			creditsLabel = JSON.parse(labelsEl.textContent).credits || '';
		} catch (e) {}
	}

	var GROUPS = ['Transcription', 'Translation'];

	function fmtCost(value) {
		return String(Math.ceil(value));
	}

	function movieById(id) {
		var movies = data.movies || [];
		for (var i = 0; i < movies.length; i++) {
			if (movies[i].id === id) return movies[i];
		}
		return null;
	}

	function unitsFor(group, movie) {
		return group === 'Transcription' ? movie.runtime_min * 60 : movie.characters;
	}

	function renderTable(group, movie) {
		var table = document.querySelector('.example-table[data-group="' + group + '"]');
		if (!table) return;
		var tbody = table.querySelector('tbody');
		if (!tbody) return;
		while (tbody.firstChild) tbody.removeChild(tbody.firstChild);
		var services = (data.services && data.services[group]) || [];
		var rows = [];
		services.forEach(function (svc) {
			if (!svc || typeof svc.price !== 'number') return;
			rows.push({ name: svc.display_name || svc.name || '', credits: svc.price * unitsFor(group, movie) });
		});
		rows.sort(function (a, b) { return a.credits - b.credits; });
		rows.forEach(function (row) {
			var tr = document.createElement('tr');
			var th = document.createElement('th');
			th.scope = 'row';
			th.textContent = row.name;
			var td = document.createElement('td');
			var strong = document.createElement('strong');
			strong.className = 'ex-credits';
			strong.textContent = fmtCost(row.credits);
			td.appendChild(strong);
			if (creditsLabel) td.appendChild(document.createTextNode(' ' + creditsLabel));
			tr.appendChild(th);
			tr.appendChild(td);
			tbody.appendChild(tr);
		});
	}

	function render(id) {
		var movie = movieById(id);
		if (!movie) return;
		GROUPS.forEach(function (group) {
			renderTable(group, movie);
			var unitsEl = document.querySelector('[data-units="' + group + '"] .ex-units-n');
			if (unitsEl) unitsEl.textContent = String(unitsFor(group, movie));
		});
	}

	var radios = document.querySelectorAll('input[name="pricing-example"]');
	var resultsEl = document.querySelector('.example-results');
	var pickerEl = document.querySelector('.example-picker');
	var pointerNavAt = 0;
	if (pickerEl) {
		pickerEl.addEventListener('pointerdown', function () {
			pointerNavAt = Date.now();
		}, { passive: true });
		pickerEl.addEventListener('keydown', function () {
			pointerNavAt = 0;
		}, { passive: true });
	}
	function focusResults() {
		if (!resultsEl) return;
		var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		var rect = resultsEl.getBoundingClientRect();
		var visible = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
		if (visible < rect.height * 0.25) {
			resultsEl.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
		}
		resultsEl.focus({ preventScroll: true });
	}
	function flashResults() {
		if (!resultsEl) return;
		resultsEl.classList.remove('flash');
		void resultsEl.offsetWidth;
		resultsEl.classList.add('flash');
	}
	if (resultsEl) {
		resultsEl.addEventListener('animationend', function () {
			resultsEl.classList.remove('flash');
		});
	}
	Array.prototype.forEach.call(radios, function (radio) {
		radio.addEventListener('change', function () {
			if (!radio.checked) return;
			render(radio.value);
			flashResults();
			if (Date.now() - pointerNavAt < 1000) focusResults();
		});
	});
})();
