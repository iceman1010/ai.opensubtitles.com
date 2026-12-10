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
	Array.prototype.forEach.call(radios, function (radio) {
		radio.addEventListener('change', function () {
			if (radio.checked) render(radio.value);
		});
	});
})();
