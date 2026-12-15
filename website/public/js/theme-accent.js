(function () {
	'use strict';

	var KEY = 'theme-accent';
	var root = document.documentElement;

	function hexToRgb(hex) {
		var m = String(hex || '').trim().match(/^#?([0-9a-f]{6})$/i);
		if (!m) return null;
		var n = parseInt(m[1], 16);
		return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
	}

	function glow(hex, a) {
		var c = hexToRgb(hex);
		if (!c) return '';
		return 'rgb(' + c.r + ' ' + c.g + ' ' + c.b + ' / ' + a + ')';
	}

	function colors() {
		var s = getComputedStyle(root);
		return {
			blue: s.getPropertyValue('--theme-accent-blue').trim(),
			green: s.getPropertyValue('--theme-accent-green').trim(),
			red: s.getPropertyValue('--theme-accent-red').trim()
		};
	}

	var transitionTimer = 0;

	function apply(name, animate) {
		var map = colors();
		var color = map[name];
		var cur = root.style.getPropertyValue('--accent').trim();
		var want = (name === 'blue' || !color) ? '' : color;
		var changed = cur !== want;
		if (changed && animate) {
			root.classList.add('theme-accent-transition');
			if (transitionTimer) clearTimeout(transitionTimer);
			transitionTimer = setTimeout(function () {
				root.classList.remove('theme-accent-transition');
				transitionTimer = 0;
			}, 1500);
		}
		if (changed) {
			if (!want) {
				root.style.removeProperty('--accent');
				root.style.removeProperty('--brand-glow');
				root.style.removeProperty('--nav-glow');
			} else {
				root.style.setProperty('--accent', want);
				root.style.setProperty('--brand-glow', glow(want, 0.5));
				root.style.setProperty('--nav-glow', glow(want, 0.6));
			}
		}
		var dots = document.querySelectorAll('.theme-accent-dot[data-accent]');
		for (var i = 0; i < dots.length; i++) {
			var on = dots[i].getAttribute('data-accent') === name;
			dots[i].classList.toggle('is-active', on);
			dots[i].setAttribute('aria-pressed', on ? 'true' : 'false');
		}
	}

	function read() {
		try {
			var v = localStorage.getItem(KEY);
			if (v === 'green' || v === 'red' || v === 'blue') return v;
		} catch (e) {}
		return 'blue';
	}

	function save(name) {
		try { localStorage.setItem(KEY, name); } catch (e) {}
	}

	var current = read();
	apply(current, false);

	document.addEventListener('click', function (e) {
		var btn = e.target.closest ? e.target.closest('.theme-accent-dot[data-accent]') : null;
		if (!btn) return;
		var name = btn.getAttribute('data-accent');
		if (name !== 'blue' && name !== 'green' && name !== 'red') return;
		current = name;
		save(name);
		apply(name, true);
	});
})();
