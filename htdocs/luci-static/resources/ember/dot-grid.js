/**
 * Ember theme for LuCI — interactive dot grid behind the login screen.
 * Port of the Ember dot-wave canvas (MIT): cursor repulsion with spring physics,
 * a ripple on click, sleeps at rest (0% CPU) and honours prefers-reduced-motion.
 * Colour comes from the --em-dot custom property, so it follows the light/dark scheme.
 */
(function (global) {
	'use strict';

	var host = document.querySelector('.em-login');
	if (!host || !global.HTMLCanvasElement) return;

	var mql = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
	var reducedMotion = !!(mql && mql.matches);

	var canvas = document.createElement('canvas');
	canvas.className = 'em-dot-grid';
	canvas.setAttribute('aria-hidden', 'true');
	var ctx = canvas.getContext('2d', { alpha: true });

	var SPACING = 28, BASE_R = 1.5, PUSH_RADIUS = 120, PUSH_STRENGTH = 18, SPRING_K = 110, DAMPING = 11;
	var WAVE_SPEED = 280, WAVE_BAND = 42, WAVE_MAX_R = 340, GLOW_ALPHA = 0.92;

	var W = 0, H = 0, nodes = [], waves = [], raf = 0, sleeping = true, prevTs = 0;
	var pointer = { x: -9999, y: -9999, active: false, lastMove: 0 };
	var pal = { r: 236, g: 145, b: 9, a: 0.22 };

	function readPalette() {
		var v = global.getComputedStyle(host).getPropertyValue('--em-dot').trim();
		var m = /rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)(?:[ ,/]+([\d.]+))?/.exec(v);
		if (m) pal = { r: +m[1], g: +m[2], b: +m[3], a: m[4] != null ? +m[4] : 0.22 };
	}

	function buildGrid() {
		nodes = [];
		var cols = Math.ceil(W / SPACING) + 1, rows = Math.ceil(H / SPACING) + 1;
		var offX = (W - (cols - 1) * SPACING) * 0.5, offY = (H - (rows - 1) * SPACING) * 0.5;
		for (var r = 0; r < rows; r++)
			for (var c = 0; c < cols; c++) {
				var hx = offX + c * SPACING, hy = offY + r * SPACING;
				nodes.push({ hx: hx, hy: hy, x: hx, y: hy, vx: 0, vy: 0, energy: 0 });
			}
	}

	function rgba(a) { return 'rgba(' + pal.r + ',' + pal.g + ',' + pal.b + ',' + a + ')'; }

	function drawStatic() {
		ctx.clearRect(0, 0, W, H);
		if (W <= 0 || H <= 0) return;
		ctx.fillStyle = rgba(pal.a);
		ctx.beginPath();
		for (var i = 0; i < nodes.length; i++) {
			ctx.moveTo(nodes[i].hx + BASE_R, nodes[i].hy);
			ctx.arc(nodes[i].hx, nodes[i].hy, BASE_R, 0, Math.PI * 2);
		}
		ctx.fill();
	}

	function stopLoop() {
		if (raf) cancelAnimationFrame(raf);
		raf = 0;
		sleeping = true;
	}

	function step(ts) {
		if (document.hidden) { stopLoop(); return; }

		var dt = Math.min((ts - (prevTs || ts)) / 1000, 0.04);
		prevTs = ts;

		if (pointer.active && ts - pointer.lastMove > 2500) pointer.active = false;

		for (var w = waves.length - 1; w >= 0; w--) {
			waves[w].r += WAVE_SPEED * dt;
			if (waves[w].r > WAVE_MAX_R) waves.splice(w, 1);
		}

		var pushR2 = PUSH_RADIUS * PUSH_RADIUS, px = pointer.x, py = pointer.y;
		var hasPointer = pointer.active, waveCount = waves.length, anyMoving = hasPointer || waveCount > 0;
		var lit = [];

		ctx.clearRect(0, 0, W, H);
		ctx.fillStyle = rgba(pal.a);
		ctx.beginPath();

		for (var i = 0; i < nodes.length; i++) {
			var n = nodes[i], tx = n.hx, ty = n.hy, e = 0;

			if (hasPointer) {
				var dx = n.hx - px, dy = n.hy - py, d2 = dx * dx + dy * dy;
				if (d2 < pushR2 && d2 > 0.01) {
					var d = Math.sqrt(d2), f = 1 - d / PUSH_RADIUS, s = f * f * (3 - 2 * f);
					tx += (dx / d) * PUSH_STRENGTH * s;
					ty += (dy / d) * PUSH_STRENGTH * s;
					if (s > e) e = s;
				}
			}

			for (var j = 0; j < waveCount; j++) {
				var wv = waves[j], wdx = n.hx - wv.x, wdy = n.hy - wv.y;
				var wd = Math.sqrt(wdx * wdx + wdy * wdy), band = Math.abs(wd - wv.r);
				if (band < WAVE_BAND && wd > 0.01) {
					var ring = (1 - band / WAVE_BAND) * (1 - wv.r / WAVE_MAX_R);
					tx += (wdx / wd) * ring * 14;
					ty += (wdy / wd) * ring * 14;
					if (ring > e) e = ring;
				}
			}

			n.vx += ((tx - n.x) * SPRING_K - n.vx * DAMPING) * dt;
			n.vy += ((ty - n.y) * SPRING_K - n.vy * DAMPING) * dt;
			n.x += n.vx * dt;
			n.y += n.vy * dt;
			n.energy += (e - n.energy) * Math.min(1, dt * 12);
			if (n.energy < 0.005) n.energy = 0;

			if (Math.abs(n.x - n.hx) > 0.06 || Math.abs(n.y - n.hy) > 0.06 ||
			    Math.abs(n.vx) > 0.15 || Math.abs(n.vy) > 0.15 || n.energy > 0.01) {
				anyMoving = true;
				lit.push(n);
			}
			else {
				n.x = n.hx; n.y = n.hy; n.vx = 0; n.vy = 0;
				ctx.moveTo(n.hx + BASE_R, n.hy);
				ctx.arc(n.hx, n.hy, BASE_R, 0, Math.PI * 2);
			}
		}
		ctx.fill();

		for (var k = 0; k < lit.length; k++) {
			var ln = lit[k], en = Math.min(1, ln.energy);
			ctx.beginPath();
			ctx.arc(ln.x, ln.y, BASE_R * (1 + 0.9 * en), 0, Math.PI * 2);
			ctx.fillStyle = rgba((pal.a + (GLOW_ALPHA - pal.a) * en).toFixed(3));
			ctx.fill();
		}

		if (!anyMoving) { drawStatic(); stopLoop(); return; }
		raf = requestAnimationFrame(step);
	}

	function wake() {
		if (reducedMotion || document.hidden || !sleeping) return;
		sleeping = false;
		prevTs = performance.now();
		raf = requestAnimationFrame(step);
	}

	function resize() {
		var rect = host.getBoundingClientRect();
		W = Math.ceil(rect.width);
		H = Math.ceil(rect.height);
		if (W <= 0 || H <= 0) return;
		var dpr = Math.min(global.devicePixelRatio || 1, 2);
		canvas.width = Math.floor(W * dpr);
		canvas.height = Math.floor(H * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		buildGrid();
		drawStatic();
	}

	function toLocal(e) {
		var rect = canvas.getBoundingClientRect();
		if (rect.width <= 0 || rect.height <= 0) return null;
		return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
	}

	host.insertBefore(canvas, host.firstChild);
	readPalette();
	resize();

	if (typeof ResizeObserver === 'function') new ResizeObserver(resize).observe(host);
	else global.addEventListener('resize', resize, { passive: true });

	global.addEventListener('pointermove', function (e) {
		if (reducedMotion) return;
		var p = toLocal(e);
		if (!p) return;
		pointer.x = p.x; pointer.y = p.y; pointer.active = true; pointer.lastMove = performance.now();
		wake();
	}, { passive: true });

	global.addEventListener('pointerdown', function (e) {
		if (reducedMotion) return;
		var p = toLocal(e);
		if (!p) return;
		waves.push({ x: p.x, y: p.y, r: 4 });
		if (waves.length > 3) waves.shift();
		wake();
	}, { passive: true });

	document.addEventListener('mouseleave', function () {
		if (pointer.active) { pointer.active = false; wake(); }
	}, { passive: true });

	document.addEventListener('visibilitychange', function () {
		if (document.hidden) stopLoop(); else drawStatic();
	});

	if (mql) {
		var onMotion = function (ev) {
			reducedMotion = !!ev.matches;
			if (reducedMotion) { pointer.active = false; waves.length = 0; stopLoop(); buildGrid(); drawStatic(); }
		};
		if (mql.addEventListener) mql.addEventListener('change', onMotion); else if (mql.addListener) mql.addListener(onMotion);
	}

	/* follow the light/dark switch */
	if (typeof MutationObserver === 'function')
		new MutationObserver(function () { readPalette(); if (sleeping) drawStatic(); })
			.observe(document.documentElement, { attributes: true, attributeFilter: ['data-darkmode'] });
})(window);
