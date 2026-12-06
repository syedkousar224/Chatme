// Shared helpers, header, footer and session loading. Every page loads this first.
(function () {
  'use strict';

  const COLORS = ['#0d9488', '#2563eb', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#4b5563', '#16a34a'];

  const LOGO_SVG =
    '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#0d9488"/>' +
    '<path d="M9 10.5A2.5 2.5 0 0 1 11.5 8h9a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5H15l-4 3.5V20h-.5A2.5 2.5 0 0 1 8 17.5z" fill="#fff"/></svg>';
  const THEME_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  const BURGER_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M4 7h16M4 12h16M4 17h16"/></svg>';

  // Tiny element builder: h('div', {class: 'x'}, 'text', child, ...)
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    Object.keys(attrs || {}).forEach((k) => {
      const v = attrs[k];
      if (v === false || v == null) return;
      if (k === 'class') el.className = v;
      else if (k.indexOf('on') === 0 && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    (function add(list) {
      list.forEach((kid) => {
        if (Array.isArray(kid)) return add(kid);
        if (kid == null || kid === false) return;
        el.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
      });
    })(kids);
    return el;
  }

  async function api(path, method = 'GET', body) {
    const opts = { method, credentials: 'same-origin', headers: {} };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const res = await fetch('/api' + path, opts);
    let data = {};
    try { data = await res.json(); } catch (e) { /* no body */ }
    if (!res.ok) {
      const err = new Error(data.error || 'Something went wrong (' + res.status + ').');
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function toast(msg, kind) {
    let box = document.getElementById('toasts');
    if (!box) {
      box = h('div', { id: 'toasts', 'aria-live': 'polite' });
      document.body.appendChild(box);
    }
    const t = h('div', { class: 'toast ' + (kind || '') }, msg);
    box.appendChild(t);
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 260);
    }, 3200);
  }

  function avatar(name, color, size) {
    const a = h('span', { class: 'avatar' + (size ? ' ' + size : ''), 'aria-hidden': 'true' }, (name || '?').charAt(0));
    a.style.background = color || COLORS[0];
    return a;
  }

  function applyTheme(theme) {
    try { localStorage.setItem('theme', theme); } catch (e) { /* storage blocked */ }
    const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }

  function fmtDate(d) {
    return new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  }

  // Chip-style input for interests. root contains one <input>.
  function tagsInput(root, opts) {
    opts = opts || {};
    const max = opts.max || 5;
    const input = root.querySelector('input');
    let tags = (opts.initial || []).slice(0, max);

    function change() { if (opts.onChange) opts.onChange(tags.slice()); }
    function render() {
      root.querySelectorAll('.tag').forEach((n) => n.remove());
      tags.forEach((t, i) => {
        const chip = h('span', { class: 'tag' }, t,
          h('button', { type: 'button', 'aria-label': 'Remove ' + t, onclick: (e) => { e.stopPropagation(); tags.splice(i, 1); render(); change(); } }, '×'));
        root.insertBefore(chip, input);
      });
      input.disabled = tags.length >= max;
      input.placeholder = tags.length >= max ? '' : (opts.placeholder || 'Add one, press Enter');
    }
    function add(v) {
      v = v.replace(/,/g, '').trim().toLowerCase().slice(0, 24);
      if (!v || tags.includes(v) || tags.length >= max) return;
      tags.push(v);
      render();
      change();
    }
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        add(input.value);
        input.value = '';
      } else if (e.key === 'Backspace' && !input.value && tags.length) {
        tags.pop();
        render();
        change();
      }
    });
    input.addEventListener('blur', () => {
      if (input.value.trim()) { add(input.value); input.value = ''; }
    });
    root.addEventListener('click', () => input.focus());
    render();
    return { get: () => tags.slice(), set: (list) => { tags = list.slice(0, max); render(); } };
  }

  function toggleTheme() {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    if (App.user) api('/me/settings', 'PATCH', { theme: next }).catch(() => {});
  }

  function buildHeader(user) {
    const path = location.pathname.replace(/\/$/, '') || '/';
    const link = (href, label) => h('a', { href, class: path === href ? 'active' : '' }, label);
    const nav = h('nav', { class: 'nav', id: 'nav' }, link('/', 'Home'), link('/chat', 'Chat'), user ? link('/friends', 'Friends') : null, link('/rules', 'Rules'), link('/about', 'About'));

    const logo = h('a', { href: '/', class: 'logo', 'aria-label': 'Chatme home' });
    logo.innerHTML = LOGO_SVG + '<span>Chatme</span>';

    const themeBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Switch light or dark theme', onclick: toggleTheme });
    themeBtn.innerHTML = THEME_SVG;

    const actions = h('div', { class: 'header-actions' }, themeBtn);

    if (user) {
      const menu = h('div', { class: 'menu', hidden: true, role: 'menu' },
        h('a', { href: '/profile' }, 'Profile'),
        h('a', { href: '/settings' }, 'Settings'),
        user.role === 'admin' ? h('a', { href: '/admin' }, 'Admin') : null,
        h('button', { type: 'button', onclick: async () => { try { await api('/auth/logout', 'POST'); } catch (e) {} location.href = '/'; } }, 'Log out'));
      const trigger = h('button', { class: 'user-btn', type: 'button', 'aria-haspopup': 'menu', onclick: (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; } },
        avatar(user.username, user.avatarColor, 'sm'), h('span', { class: 'user-name' }, user.username));
      document.addEventListener('click', () => { menu.hidden = true; });
      actions.appendChild(h('div', { class: 'user-menu' }, trigger, menu));
    } else {
      const next = path === '/' || path === '/login' || path === '/signup' ? '' : '?next=' + encodeURIComponent(path);
      actions.appendChild(h('a', { href: '/login' + next, class: 'btn btn-ghost btn-sm' }, 'Log in'));
      actions.appendChild(h('a', { href: '/signup' + next, class: 'btn btn-primary btn-sm' }, 'Sign up'));
    }

    const burger = h('button', { class: 'icon-btn burger', type: 'button', 'aria-label': 'Open menu', onclick: () => nav.classList.toggle('open') });
    burger.innerHTML = BURGER_SVG;

    return h('header', { class: 'site-header' }, h('div', { class: 'container header-inner' }, logo, nav, actions, burger));
  }

  function buildFooter() {
    const col = (title, links) => h('div', null, h('h4', null, title), links.map((l) => h('a', { href: l[0] }, l[1])));
    const logo = h('a', { href: '/', class: 'logo' });
    logo.innerHTML = LOGO_SVG + '<span>Chatme</span>';
    return h('footer', { class: 'site-footer' },
      h('div', { class: 'container footer-inner' },
        h('div', { class: 'footer-brand' }, logo, h('p', { class: 'muted small', style: 'margin-top:12px' }, 'Text-only conversations with people you have not met yet. 18+ only.')),
        h('div', { class: 'footer-cols' },
          col('Product', [['/chat', 'Start chatting'], ['/signup', 'Create account'], ['/about', 'About']]),
          col('Safety', [['/rules', 'Community rules'], ['/contact', 'Contact us']]),
          col('Legal', [['/terms', 'Terms of use'], ['/privacy', 'Privacy policy']]))),
      h('div', { class: 'container footer-bottom muted small' }, '© ' + new Date().getFullYear() + ' Chatme'));
  }

  function requireLogin(user) {
    if (user) return true;
    location.replace('/login?next=' + encodeURIComponent(location.pathname));
    return false;
  }

  const App = (window.App = { h, api, toast, avatar, tagsInput, applyTheme, fmtDate, requireLogin, COLORS, user: null });

  App.ready = api('/session')
    .then((d) => d.user)
    .catch(() => null)
    .then((user) => {
      App.user = user;
      if (user) applyTheme(user.settings.theme);
      const hd = document.getElementById('site-header');
      if (hd) hd.replaceWith(buildHeader(user));
      const ft = document.getElementById('site-footer');
      if (ft) ft.replaceWith(buildFooter());
      return user;
    });
})();
