// Shared helpers, header, footer and session loading. Every page loads this first.
(function () {
  'use strict';

  const COLORS = ['#0d9488', '#2563eb', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#4b5563', '#16a34a'];

  // 30 profile pictures. Keep the keys in sync with ICON_KEYS in src/util.js.
  const ICONS = {
    circle: '<circle cx="12" cy="12" r="7.5"/>',
    square: '<rect x="5" y="5" width="14" height="14" rx="2.5"/>',
    triangle: '<path d="M12 4l9 16H3z"/>',
    diamond: '<path d="M12 3l9 9-9 9-9-9z"/>',
    star: '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/>',
    heart: '<path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z"/>',
    hexagon: '<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/>',
    pentagon: '<path d="M12 3l8.5 6.2-3.2 10H6.7l-3.2-10z"/>',
    plus: '<path d="M9.5 3h5v6.5H21v5h-6.5V21h-5v-6.5H3v-5h6.5z"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    bolt: '<path d="M13.5 2L5 13.5h6L10 22l9-12h-6z"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5 4.3 4.3 0 0 1 17.5 18z"/>',
    leaf: '<path d="M20 4C10 4 4.5 8.5 4.5 15.5c0 1.8.5 3.4 1.3 4.5 1-.9 2.2-1.5 3.7-1.8C16.5 16.7 20 12 20 4z"/>',
    drop: '<path d="M12 2.5S5 10 5 14.5a7 7 0 0 0 14 0C19 10 12 2.5 12 2.5z"/>',
    flame: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.2 1.5 1 2.5 2 2.5 0-4-1-6 1-9z"/>',
    note: '<path d="M9 17V5l10-2v12" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="6.5" cy="17" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>',
    smile: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="10" r="1.3"/><circle cx="15" cy="10" r="1.3"/><path d="M8 14.5a5 5 0 0 0 8 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    target: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="12" cy="12" r="3"/>',
    chat: '<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>',
    crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
    shield: '<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z"/>',
    bookmark: '<path d="M6 3h12v18l-6-4.5L6 21z"/>',
    gem: '<path d="M7 3h10l4 6-9 12L3 9z"/>',
    cat: '<path d="M4 4l5 3h6l5-3v9a8 8 0 0 1-16 0z"/>',
    mountain: '<path d="M2 20l7-12 4 6 3-4 6 10z"/>',
    flower: '<circle cx="12" cy="6" r="3.5"/><circle cx="18" cy="10.5" r="3.5"/><circle cx="15.8" cy="17.5" r="3.5"/><circle cx="8.2" cy="17.5" r="3.5"/><circle cx="6" cy="10.5" r="3.5"/><circle cx="12" cy="12" r="3"/>',
    cursor: '<path d="M5 3l14 8-6 1.5L10 19z"/>',
    waves: '<path d="M3 8c3-3 6 3 9 0s6 3 9 0M3 14c3-3 6 3 9 0s6 3 9 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    ghost: '<path d="M5 21V11a7 7 0 0 1 14 0v10l-3.5-3-3.5 3-3.5-3z"/>',
  };

  const LOGO_SVG =
    '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#f2a916"/>' +
    '<path d="M8 11a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6.5a3 3 0 0 1-3 3h-5.5L11 24.5V20.5a3 3 0 0 1-3-3z" fill="#14202e"/>' +
    '<circle cx="12.5" cy="14.2" r="1.35" fill="#f2a916"/><circle cx="16" cy="14.2" r="1.35" fill="#f2a916"/><circle cx="19.5" cy="14.2" r="1.35" fill="#f2a916"/></svg>';
  const THEME_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  const BURGER_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  const BELL_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8zM10.3 20a2 2 0 0 0 3.4 0"/></svg>';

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

  // A round profile picture: the chosen icon, or the first letter of the name.
  function avatar(name, color, size, icon) {
    const a = h('span', { class: 'avatar' + (size ? ' ' + size : ''), 'aria-hidden': 'true' });
    a.style.background = color || COLORS[0];
    if (icon && ICONS[icon]) {
      a.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor">' + ICONS[icon] + '</svg>';
    } else {
      a.textContent = (name || '?').charAt(0);
    }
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

  function timeAgo(d) {
    const s = Math.max(1, Math.floor((Date.now() - new Date(d).getTime()) / 1000));
    if (s < 60) return s + 's';
    const m = Math.floor(s / 60);
    if (m < 60) return m + 'm';
    const hr = Math.floor(m / 60);
    if (hr < 24) return hr + 'h';
    const day = Math.floor(hr / 24);
    if (day < 7) return day + 'd';
    return new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric' });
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

  // ---------- notifications bell ----------
  function notifText(n) {
    const who = '@' + n.actor.username;
    const quote = n.text ? ': “' + n.text + '”' : '';
    switch (n.type) {
      case 'friend_request': return who + ' sent you a friend request';
      case 'friend_accepted': return who + ' accepted your friend request';
      case 'follow': return who + ' started following you';
      case 'like': return who + ' liked your post' + quote;
      case 'comment': return who + ' commented on your post' + quote;
      default: return who + ' has an update for you';
    }
  }
  function notifHref(n) {
    if ((n.type === 'like' || n.type === 'comment') && n.post) return '/post/' + n.post;
    if (n.type === 'friend_request') return '/friends';
    return '/u/' + n.actor.username;
  }

  function buildBell() {
    const badge = h('span', { class: 'bell-badge', hidden: true });
    const btn = h('button', { class: 'icon-btn bell', type: 'button', 'aria-label': 'Notifications', 'aria-haspopup': 'true' });
    btn.innerHTML = BELL_SVG;
    btn.appendChild(badge);

    const list = h('div', { class: 'notif-list' });
    const markBtn = h('button', { class: 'btn btn-ghost btn-sm', type: 'button' }, 'Mark all read');
    const panel = h('div', { class: 'notif-panel', hidden: true },
      h('div', { class: 'notif-head' }, h('strong', null, 'Notifications'), markBtn), list);
    const wrapEl = h('div', { class: 'notif-wrap' }, btn, panel);

    function setCount(n) {
      badge.hidden = !(n > 0);
      badge.textContent = n > 99 ? '99+' : n;
      btn.setAttribute('aria-label', n > 0 ? 'Notifications (' + n + ' new)' : 'Notifications');
    }
    function refreshCount() {
      api('/notifications/count').then((d) => setCount(d.unread || 0)).catch(() => {});
    }
    async function markAll() {
      try { await api('/notifications/read', 'POST'); } catch (e) { return; }
      setCount(0);
      list.querySelectorAll('.notif.unread').forEach((x) => x.classList.remove('unread'));
    }
    async function open() {
      list.replaceChildren(h('p', { class: 'muted small', style: 'padding:14px' }, 'Loading...'));
      try {
        const d = await api('/notifications');
        if (!d.notifications.length) {
          list.replaceChildren(h('p', { class: 'muted small', style: 'padding:18px;text-align:center' }, 'Nothing yet. Likes, comments, follows and friend requests will show up here.'));
          return;
        }
        let anyUnread = false;
        list.replaceChildren(...d.notifications.map((n) => {
          if (!n.read) anyUnread = true;
          return h('a', { class: 'notif' + (n.read ? '' : ' unread'), href: notifHref(n) },
            avatar(n.actor.username, n.actor.avatarColor, 'sm', n.actor.avatarIcon),
            h('div', { class: 'notif-body' },
              h('div', null, notifText(n)),
              h('div', { class: 'muted small' }, timeAgo(n.createdAt))));
        }));
        if (anyUnread) api('/notifications/read', 'POST').then(() => setCount(0)).catch(() => {});
      } catch (e) {
        list.replaceChildren(h('p', { class: 'muted small', style: 'padding:14px' }, e.message));
      }
    }

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      panel.hidden = !panel.hidden;
      if (!panel.hidden) open();
    });
    panel.addEventListener('click', (e) => e.stopPropagation());
    markBtn.addEventListener('click', markAll);
    document.addEventListener('click', () => { panel.hidden = true; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') panel.hidden = true; });
    window.addEventListener('chatme:notify', refreshCount);

    refreshCount();
    setInterval(refreshCount, 45000);
    return wrapEl;
  }

  // ---------- header and footer ----------
  function buildHeader(user) {
    const path = location.pathname.replace(/\/$/, '') || '/';
    const link = (href, label) => h('a', { href, class: path === href ? 'active' : '' }, label);
    const nav = h('nav', { class: 'nav', id: 'nav' },
      link('/', 'Home'), link('/chat', 'Chat'), link('/feed', 'Feed'),
      user ? link('/friends', 'Friends') : null,
      link('/rules', 'Rules'), link('/about', 'About'));

    if (user) {
      const fl = nav.querySelector('a[href="/friends"]');
      if (fl) {
        api('/friends/summary').then((d) => {
          const n = (d.requests || 0) + (d.unread || 0);
          if (n > 0) fl.appendChild(h('span', { class: 'badge-count', 'aria-label': n + ' new' }, n > 99 ? '99+' : n));
        }).catch(() => {});
      }
    }

    const logo = h('a', { href: '/', class: 'logo', 'aria-label': 'Chatme home' });
    logo.innerHTML = LOGO_SVG + '<span>Chatme</span>';

    const themeBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Switch light or dark theme', onclick: toggleTheme });
    themeBtn.innerHTML = THEME_SVG;

    const actions = h('div', { class: 'header-actions' });
    if (user) actions.appendChild(buildBell());
    actions.appendChild(themeBtn);

    if (user) {
      const menu = h('div', { class: 'menu', hidden: true, role: 'menu' },
        h('a', { href: '/u/' + user.username }, 'My profile'),
        h('a', { href: '/profile' }, 'Edit profile'),
        h('a', { href: '/feed?tab=saved' }, 'Saved posts'),
        h('a', { href: '/settings' }, 'Settings'),
        user.role === 'admin' ? h('a', { href: '/admin' }, 'Admin') : null,
        h('button', { type: 'button', onclick: async () => { try { await api('/auth/logout', 'POST'); } catch (e) {} location.href = '/'; } }, 'Log out'));
      const trigger = h('button', { class: 'user-btn', type: 'button', 'aria-haspopup': 'menu', onclick: (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; } },
        avatar(user.username, user.avatarColor, 'sm', user.avatarIcon), h('span', { class: 'user-name' }, user.username));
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
        h('div', { class: 'footer-brand' }, logo, h('p', { class: 'muted small', style: 'margin-top:12px' }, 'A small random chat site. Text only, adults only.')),
        h('div', { class: 'footer-cols' },
          col('Product', [['/chat', 'Start chatting'], ['/feed', 'Feed'], ['/signup', 'Create account'], ['/about', 'About']]),
          col('Safety', [['/rules', 'Community rules'], ['/contact', 'Contact us']]),
          col('Legal', [['/terms', 'Terms of use'], ['/privacy', 'Privacy policy']]))),
      h('div', { class: 'container footer-bottom muted small' }, '© ' + new Date().getFullYear() + ' Chatme'));
  }

  // Text pages (rules, terms, privacy, about) get a contents list on the left and a help card on the right.
  function layoutProse() {
    const art = document.querySelector('main > article.prose');
    if (!art) return;
    const main = art.parentElement;
    const heads = Array.from(art.querySelectorAll('h2'));
    const toc = h('nav', { class: 'card toc hide-sm', 'aria-label': 'On this page' },
      h('h2', { class: 'f-title' }, 'On this page'),
      heads.map((hd, i) => {
        hd.id = hd.id || 'sec-' + (i + 1);
        return h('a', { href: '#' + hd.id }, hd.textContent);
      }));
    const help = h('aside', { class: 'card side-help hide-md' },
      h('h3', null, 'Need help?'),
      h('p', { class: 'muted small' }, 'Found a problem, want to appeal a ban, or just have a question? We read every message.'),
      h('a', { class: 'btn btn-primary btn-sm', href: '/contact' }, 'Contact us'),
      h('div', { class: 'side-links' },
        h('a', { href: '/rules' }, 'Community rules'),
        h('a', { href: '/terms' }, 'Terms of use'),
        h('a', { href: '/privacy' }, 'Privacy policy'),
        h('a', { href: '/about' }, 'About Chatme')));
    main.classList.add('prose-layout');
    main.replaceChildren(toc, art, help);
  }

  function requireLogin(user) {
    if (user) return true;
    location.replace('/login?next=' + encodeURIComponent(location.pathname));
    return false;
  }

  const App = (window.App = { h, api, toast, avatar, tagsInput, applyTheme, fmtDate, timeAgo, requireLogin, COLORS, ICONS, user: null });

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
      layoutProse();
      return user;
    });
})();
