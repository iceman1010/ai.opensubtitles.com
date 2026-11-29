(function () {
	var list = document.querySelector('.steps[data-steps-reveal]');
	if (!list) return;

	var START_DELAY_MS = 1000;
	var STEP_DELAY_MS = 1000;
	var CARD_COUNT = 3;

	function reducedMotion() {
		return window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
	}

	function inSingleRow(items) {
		if (items.length !== CARD_COUNT) return false;
		var top = items[0].getBoundingClientRect().top;
		for (var i = 0; i < items.length; i++) {
			var rect = items[i].getBoundingClientRect();
			var style = window.getComputedStyle(items[i]);
			if (rect.width === 0 || rect.height === 0) return false;
			if (style.display === 'none' || style.visibility === 'hidden') return false;
			if (Math.abs(rect.top - top) > 1) return false;
		}
		return true;
	}

	function canAnimate() {
		if (reducedMotion()) return false;
		return inSingleRow(list.children);
	}

	function clearPending() {
		list.classList.remove('reveal-pending');
		var items = list.children;
		for (var i = 0; i < items.length; i++) items[i].classList.remove('is-visible');
	}

	function settle() {
		document.documentElement.classList.remove('js-steps-reveal');
	}

	function start() {
		if (!canAnimate()) {
			clearPending();
			settle();
			return;
		}
		var items = list.children;
		for (var i = 0; i < CARD_COUNT; i++) {
			(function (item, index) {
				window.setTimeout(function () {
					item.classList.add('is-visible');
				}, index * STEP_DELAY_MS);
			})(items[i], i);
		}
	}

	if (canAnimate()) {
		list.classList.add('reveal-pending');
		window.setTimeout(start, START_DELAY_MS);
	} else {
		settle();
	}
})();
