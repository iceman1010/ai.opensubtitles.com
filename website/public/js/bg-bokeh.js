(function () {
	'use strict';

	var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
	var root = document.documentElement;
	var canvas = document.createElement('canvas');
	canvas.id = 'bg-bokeh';
	canvas.setAttribute('aria-hidden', 'true');
	(document.body || root).prepend(canvas);

	var ctx = canvas.getContext('2d');
	if (!ctx) return;

	var STORE_KEY = 'bg-bokeh-state';
	var blobs = [];
	var raf = 0;
	var colorTween = null;

	function rgbToHsl(r, g, b) {
		r /= 255; g /= 255; b /= 255;
		var max = Math.max(r, g, b), min = Math.min(r, g, b);
		var h = 0, s = 0, l = (max + min) / 2;
		if (max !== min) {
			var d = max - min;
			s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
			switch (max) {
				case r: h = (g - b) / d + (g < b ? 6 : 0); break;
				case g: h = (b - r) / d + 2; break;
				case b: h = (r - g) / d + 4; break;
			}
			h /= 6;
		}
		return { h: h * 360, s: s * 100, l: l * 100 };
	}

	function parseColor(str) {
		var s = String(str || '').trim();
		var m = s.match(/rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)/i);
		if (m) return rgbToHsl(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
		m = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
		if (m) {
			var hex = m[1];
			if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
			var n = parseInt(hex, 16);
			return rgbToHsl((n >> 16) & 255, (n >> 8) & 255, n & 255);
		}
		return null;
	}

	function readAccent() {
		try {
			var v = getComputedStyle(root).getPropertyValue('--accent').trim();
			return parseColor(v);
		} catch (e) {
			return null;
		}
	}

	function palette() {
		var accent = readAccent();
		var dark = root.dataset.theme === 'dark';
		var h = accent ? accent.h : (dark ? 220 : 215);
		var baseS = accent ? accent.s : (dark ? 90 : 65);
		if (dark) {
			return {
				h: h,
				sMin: Math.max(20, Math.min(90, baseS - 30)),
				sRange: 35,
				lMin: 18,
				lRange: 37,
				a: 0.45
			};
		}
		return {
			h: h,
			sMin: Math.max(10, Math.min(80, baseS - 45)),
			sRange: 30,
			lMin: 80,
			lRange: 13,
			a: 1
		};
	}

	function loadState() {
		try {
			var raw = localStorage.getItem(STORE_KEY);
			if (!raw) return null;
			var data = JSON.parse(raw);
			if (!Array.isArray(data) || !data.length) return null;
			var out = [];
			for (var i = 0; i < data.length; i++) {
				var b = data[i];
				if (!b || typeof b.r !== 'number' || typeof b.x !== 'number' || typeof b.y !== 'number' || typeof b.ax !== 'number' || typeof b.ay !== 'number') return null;
				out.push({ r: b.r, x: b.x, y: b.y, ax: b.ax, ay: b.ay });
			}
			return out;
		} catch (e) {
			return null;
		}
	}

	function saveState() {
		try {
			var out = [];
			for (var i = 0; i < blobs.length; i++) {
				var b = blobs[i];
				out.push({ r: b.r, x: b.x, y: b.y, ax: b.ax, ay: b.ay });
			}
			localStorage.setItem(STORE_KEY, JSON.stringify(out));
		} catch (e) {}
	}

	function size() {
		var dpr = Math.min(window.devicePixelRatio || 1, 2);
		var w = window.innerWidth;
		var h = window.innerHeight;
		canvas.width = Math.floor(w * dpr);
		canvas.height = Math.floor(h * dpr);
		canvas.style.width = w + 'px';
		canvas.style.height = h + 'px';
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		return { w: w, h: h };
	}

	function makeBlob(w, h) {
		var p = palette();
		var r = Math.random() * 80 + 50;
		return {
			r: r,
			x: Math.random() * w,
			y: Math.random() * h,
			h: p.h,
			s: Math.floor(Math.random() * p.sRange + p.sMin),
			l: Math.floor(Math.random() * p.lRange + p.lMin),
			a: p.a,
			ax: Math.random() * 4 - 2,
			ay: Math.random() * 4 - 2
		};
	}

	function build() {
		var d = size();
		var p = palette();
		var saved = loadState();
		blobs = [];
		if (saved) {
			for (var i = 0; i < saved.length; i++) {
				var s = saved[i];
				blobs.push({
					r: s.r, x: s.x, y: s.y,
					h: p.h,
					s: Math.floor(Math.random() * p.sRange + p.sMin),
					l: Math.floor(Math.random() * p.lRange + p.lMin),
					a: p.a,
					ax: s.ax, ay: s.ay
				});
			}
		} else {
			for (var j = 0; j < 15; j++) blobs.push(makeBlob(d.w, d.h));
		}
	}

	function lerp(a, b, t) { return a + (b - a) * t; }

	function lerpHue(a, b, t) {
		var d = b - a;
		if (d > 180) d -= 360;
		if (d < -180) d += 360;
		return a + d * t;
	}

	function applyTween(now) {
		if (!colorTween) return false;
		var t = (now - colorTween.start) / colorTween.dur;
		if (t >= 1) t = 1;
		for (var i = 0; i < blobs.length; i++) {
			var f = colorTween.from[i];
			var to = colorTween.to[i];
			var b = blobs[i];
			b.h = lerpHue(f.h, to.h, t);
			b.s = lerp(f.s, to.s, t);
			b.l = lerp(f.l, to.l, t);
			b.a = lerp(f.a, to.a, t);
		}
		if (t >= 1) colorTween = null;
		return true;
	}

	function recolor(animate) {
		var p = palette();
		var from = [];
		var to = [];
		for (var i = 0; i < blobs.length; i++) {
			var b = blobs[i];
			from.push({ h: b.h, s: b.s, l: b.l, a: b.a });
			to.push({
				h: p.h,
				s: Math.floor(Math.random() * p.sRange + p.sMin),
				l: Math.floor(Math.random() * p.lRange + p.lMin),
				a: p.a
			});
		}
		if (animate === false || reduce.matches) {
			colorTween = null;
			for (var j = 0; j < blobs.length; j++) {
				blobs[j].h = to[j].h; blobs[j].s = to[j].s; blobs[j].l = to[j].l; blobs[j].a = to[j].a;
			}
			draw();
			return;
		}
		colorTween = { from: from, to: to, start: performance.now(), dur: 1500 };
		if (!raf) tweenOnly();
	}

	function tweenOnly() {
		function tick(now) {
			applyTween(now);
			draw();
			if (colorTween) {
				raf = window.requestAnimationFrame(tick);
			} else {
				raf = 0;
			}
		}
		raf = window.requestAnimationFrame(tick);
	}

	function draw() {
		var w = window.innerWidth;
		var h = window.innerHeight;
		ctx.clearRect(0, 0, w, h);
		for (var i = 0; i < blobs.length; i++) {
			var b = blobs[i];
			ctx.beginPath();
			ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2, false);
			ctx.fillStyle = 'hsla(' + b.h + ',' + b.s + '%,' + b.l + '%,' + b.a + ')';
			ctx.fill();
		}
	}

	function step(now) {
		var w = window.innerWidth;
		var h = window.innerHeight;
		for (var i = 0; i < blobs.length; i++) {
			var b = blobs[i];
			b.x += Math.cos(b.ax);
			b.y += Math.sin(b.ay);
			if (b.x < -b.r) b.x = w + b.r;
			if (b.x > w + b.r) b.x = -b.r;
			if (b.y < -b.r) b.y = h + b.r;
			if (b.y > h + b.r) b.y = -b.r;
			b.ax += 0.002;
			b.ay += 0.002;
		}
		applyTween(now || performance.now());
		draw();
		raf = window.requestAnimationFrame(step);
	}

	function stop() {
		if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
	}

	function start() {
		stop();
		draw();
		if (!reduce.matches) raf = window.requestAnimationFrame(step);
	}

	build();
	start();

	window.addEventListener('resize', function () {
		size();
		draw();
	});

	function persist() { saveState(); }
	window.addEventListener('pagehide', persist);
	document.addEventListener('visibilitychange', function () {
		if (document.visibilityState === 'hidden') {
			persist();
			stop();
		} else if (document.visibilityState === 'visible') {
			start();
		}
	});

	new MutationObserver(function (mutations) {
		for (var i = 0; i < mutations.length; i++) {
			var name = mutations[i].attributeName;
			if (name === 'data-theme' || name === 'style') { recolor(); return; }
		}
	}).observe(root, { attributes: true, attributeFilter: ['data-theme', 'style'] });

	var onReduce = function () { start(); };
	if (reduce.addEventListener) reduce.addEventListener('change', onReduce);
	else if (reduce.addListener) reduce.addListener(onReduce);
})();
