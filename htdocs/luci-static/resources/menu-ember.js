'use strict';
'require baseclass';
'require ui';

/* Ember: sidebar navigation for LuCI (same menu data as menu-bootstrap.js) */

const ICONS = {
	"status": "<path d=\"M3 12h4l2.5-6 5 12 2.5-6h4\"/>",
	"system": "<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7\"/>",
	"services": "<rect x=\"3.5\" y=\"3.5\" width=\"7\" height=\"7\" rx=\"1.6\"/><rect x=\"13.5\" y=\"3.5\" width=\"7\" height=\"7\" rx=\"1.6\"/><rect x=\"3.5\" y=\"13.5\" width=\"7\" height=\"7\" rx=\"1.6\"/><rect x=\"13.5\" y=\"13.5\" width=\"7\" height=\"7\" rx=\"3.5\"/>",
	"network": "<rect x=\"9\" y=\"3\" width=\"6\" height=\"5\" rx=\"1.2\"/><rect x=\"2.5\" y=\"16\" width=\"6\" height=\"5\" rx=\"1.2\"/><rect x=\"15.5\" y=\"16\" width=\"6\" height=\"5\" rx=\"1.2\"/><path d=\"M12 8v4M5.5 16v-4h13v4\"/>",
	"vpn": "<path d=\"M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z\"/><path d=\"M9 12l2 2 4-4\"/>",
	"nas": "<rect x=\"3.5\" y=\"4\" width=\"17\" height=\"7\" rx=\"1.8\"/><rect x=\"3.5\" y=\"13\" width=\"17\" height=\"7\" rx=\"1.8\"/><path d=\"M7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6\"/>",
	"statistics": "<path d=\"M4 20V10M10 20V4M16 20v-7M21 20H3\"/>",
	"docker": "<rect x=\"3\" y=\"11\" width=\"18\" height=\"7\" rx=\"2\"/><path d=\"M6 11V8h3v3M9 11V8h3v3M12 11V8h3v3M9 8V5h3v3\"/>",
	"logout": "<path d=\"M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4\"/><path d=\"M10 16l-4-4 4-4M6 12h10\"/>",
	"default": "<circle cx=\"12\" cy=\"12\" r=\"8\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/>"
};

function icon(name, cls) {
	const svg = '<svg class="' + (cls || 'em-ico') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS['default']) + '</svg>';
	const tpl = document.createElement('template');
	tpl.innerHTML = svg;
	return tpl.content.firstChild;
}

function chevron() {
	const tpl = document.createElement('template');
	tpl.innerHTML = '<svg class="em-chev" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>';
	return tpl.content.firstChild;
}

return baseclass.extend({
	__init__() {
		ui.menu.load().then((tree) => this.render(tree));
		this.bindChrome();
		this.watchLayout();
	},

	render(tree) {
		let node = tree;
		let url = '';

		this.renderModeMenu(tree);

		if (L.env.dispatchpath.length >= 3) {
			for (let i = 0; i < 3 && node; i++) {
				node = node.children[L.env.dispatchpath[i]];
				url = url + (url ? '/' : '') + L.env.dispatchpath[i];
			}

			if (node)
				this.renderTabMenu(node, url);
		}
	},

	renderTabMenu(tree, url, level) {
		const container = document.querySelector('#tabmenu');
		const ul = E('ul', { 'class': 'tabs' });
		const children = ui.menu.getChildren(tree);
		let activeNode = null;

		children.forEach((child) => {
			const isActive = (L.env.dispatchpath[3 + (level || 0)] == child.name);
			const className = 'tabmenu-item-%s %s'.format(child.name, isActive ? ' active' : '');

			ul.appendChild(E('li', { 'class': className }, [
				E('a', { 'href': L.url(url, child.name) }, [ _(child.title) ])
			]));

			if (isActive)
				activeNode = child;
		});

		if (ul.children.length == 0)
			return E([]);

		container.appendChild(ul);
		container.style.display = '';

		if (activeNode)
			this.renderTabMenu(activeNode, url + '/' + activeNode.name, (level || 0) + 1);

		return ul;
	},

	renderMainMenu(tree, url) {
		const nav = document.querySelector('#topmenu');
		const children = ui.menu.getChildren(tree);
		const hasHeaderLogout = !!document.querySelector('header .em-logout');

		if (!nav)
			return;

		children.forEach((child) => {
			if (child.name == 'logout' && hasHeaderLogout)
				return;

			const subs = ui.menu.getChildren(child);
			const isActive = (L.env.dispatchpath[1] == child.name);

			if (subs.length) {
				const list = E('ul');

				subs.forEach((sub) => {
					const subActive = isActive && (L.env.dispatchpath[2] == sub.name);

					list.appendChild(E('li', { 'class': subActive ? 'active' : '' }, [
						E('a', {
							'class': 'em-nav-item',
							'href': L.url(url, child.name, sub.name),
							'aria-current': subActive ? 'page' : null
						}, [ E('span', { 'class': 'em-label' }, [ _(sub.title) ]) ])
					]));
				});

				const group = E('li', { 'class': 'em-group' + (isActive ? ' active open' : ''), 'data-name': child.name }, [
					E('button', {
						'type': 'button',
						'class': 'em-nav-item',
						'aria-expanded': isActive ? 'true' : 'false',
						'click': (ev) => {
							const open = group.classList.toggle('open');
							ev.currentTarget.setAttribute('aria-expanded', open ? 'true' : 'false');
						}
					}, [ icon(child.name), E('span', { 'class': 'em-label' }, [ _(child.title) ]), chevron() ]),
					E('div', { 'class': 'em-sub-wrap' }, [ E('div', { 'class': 'em-sub' }, [ list ]) ])
				]);

				nav.appendChild(group);
			}
			else {
				nav.appendChild(E('li', { 'class': 'em-leaf' + (isActive ? ' active' : ''), 'data-name': child.name }, [
					E('a', { 'class': 'em-nav-item', 'href': L.url(url, child.name) }, [
						icon(child.name), E('span', { 'class': 'em-label' }, [ _(child.title) ])
					])
				]));
			}
		});

		nav.style.display = '';
	},

	renderModeMenu(tree) {
		const ul = document.querySelector('#modemenu');
		const children = ui.menu.getChildren(tree);

		children.forEach((child, index) => {
			const isActive = L.env.requestpath.length
				? child.name === L.env.requestpath[0]
				: index === 0;

			ul.appendChild(E('li', { 'class': isActive ? 'active' : '' }, [
				E('a', { 'href': L.url(child.name) }, [ _(child.title) ])
			]));

			if (isActive)
				this.renderMainMenu(child, child.name);
		});

		if (ul.children.length > 1)
			ul.style.display = '';
	},

	bindChrome() {
		const body = document.body;
		const burger = document.querySelector('.em-burger');
		const scrim = document.querySelector('.em-scrim');
		const scheme = document.querySelector('.em-scheme');
		const setNav = (open) => {
			body.classList.toggle('em-nav-open', open);
			if (burger)
				burger.setAttribute('aria-expanded', open ? 'true' : 'false');
		};

		if (burger)
			burger.addEventListener('click', () => setNav(!body.classList.contains('em-nav-open')));

		if (scrim)
			scrim.addEventListener('click', () => setNav(false));

		document.addEventListener('keydown', (ev) => {
			if (ev.key === 'Escape' && body.classList.contains('em-nav-open'))
				setNav(false);
		});

		if (scheme)
			scheme.addEventListener('click', () => {
				const root = document.documentElement;
				const dark = root.getAttribute('data-darkmode') !== 'true';

				root.setAttribute('data-darkmode', dark ? 'true' : 'false');

				try { localStorage.setItem('ember.scheme', dark ? 'dark' : 'light'); }
				catch (e) {}
			});

		window.matchMedia('(min-width: 921px)').addEventListener('change', (mq) => {
			if (mq.matches)
				setNav(false);
		});
	},

	/* Tables that do not fit their card get .em-stack (rows become cards, see ember.css); a scrolling tab row
	 * shows its active tab. Re-checked when the page content or the available width changes. */
	watchLayout() {
		const phone = window.matchMedia('(max-width: 600px)');
		let queued = false;

		const fit = () => {
			queued = false;

			document.querySelectorAll('#maincontent .table, #modal_overlay .table').forEach((table) => {
				const box = table.parentElement;

				if (phone.matches || !box || box.closest('.table')) {
					table.classList.remove('em-stack');
					return;
				}

				/* a table in a hidden tab keeps its state until the tab is shown */
				if (!table.offsetParent)
					return;

				table.classList.remove('em-stack');

				const cs = window.getComputedStyle(box);
				const room = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);

				if (table.offsetWidth > room + 1)
					table.classList.add('em-stack');
			});

			document.querySelectorAll('.cbi-tabmenu, .tabs').forEach((ul) => {
				const active = ul.querySelector('li.cbi-tab, li.active');

				if (!active || ul.scrollWidth <= ul.clientWidth || ul.dataset.emShown === active.textContent)
					return;

				ul.dataset.emShown = active.textContent;
				ul.scrollLeft += active.getBoundingClientRect().left - ul.getBoundingClientRect().left - 12;
			});
		};

		const queue = () => {
			if (!queued) {
				queued = true;
				window.requestAnimationFrame(fit);
			}
		};

		new MutationObserver(queue).observe(document.body, {
			childList: true, subtree: true, attributes: true, attributeFilter: [ 'data-tab-active' ]
		});

		if (window.ResizeObserver)
			new ResizeObserver(queue).observe(document.getElementById('maincontent') || document.body);

		window.addEventListener('resize', queue);
		queue();
	}
});
