App.ready.then((user) => {
  const { h, api, toast, fmtDate } = App;
  const root = document.getElementById('admin-root');

  if (!user) { App.requireLogin(user); return; }
  if (user.role !== 'admin') {
    root.replaceChildren(h('div', { class: 'alert' }, 'You need an admin account to view this page.'));
    return;
  }

  const panel = h('div');
  const tabs = [
    ['overview', 'Overview', renderOverview],
    ['reports', 'Reports', renderReports],
    ['users', 'Users', renderUsers],
    ['bans', 'Blocked connections', renderBans],
    ['messages', 'Messages', renderMessages],
  ];
  const tabBar = h('div', { class: 'tabs', role: 'tablist' });

  function show(key) {
    tabBar.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.key === key));
    panel.replaceChildren(h('p', { class: 'muted' }, 'Loading...'));
    const tab = tabs.find((t) => t[0] === key);
    tab[2]().catch((e) => panel.replaceChildren(h('div', { class: 'alert' }, e.message)));
  }
  tabs.forEach(([key, label]) => {
    tabBar.appendChild(h('button', { type: 'button', 'data-key': key, role: 'tab', onclick: () => show(key) }, label));
  });
  root.replaceChildren(tabBar, panel);

  // ---- Overview ----
  async function renderOverview() {
    const d = await api('/admin/overview');
    const kpi = (label, value) => h('div', { class: 'card kpi' }, h('b', null, value), h('span', { class: 'muted small' }, label));
    panel.replaceChildren(h('div', { class: 'kpis' },
      kpi('Online now', d.online), kpi('Accounts', d.users), kpi('Open reports', d.openReports),
      kpi('Unread messages', d.unreadContacts), kpi('Active connection bans', d.bans)));
  }

  // ---- Reports ----
  async function renderReports() {
    const filter = h('select', { 'aria-label': 'Filter reports', style: 'width:auto' },
      h('option', { value: 'open' }, 'Open reports'), h('option', { value: 'all' }, 'All reports'));
    const list = h('div', { class: 'stack', style: 'margin-top:16px' });
    panel.replaceChildren(filter, list);

    async function load() {
      const d = await api('/admin/reports?status=' + filter.value);
      if (!d.reports.length) { list.replaceChildren(h('p', { class: 'muted' }, 'Nothing here.')); return; }
      list.replaceChildren(...d.reports.map(card));
    }
    async function resolve(id, action) {
      if (action === 'ban' && !confirm('Ban this person? Their account (if any) is suspended and their connection is blocked for 7 days.')) return;
      try {
        await api('/admin/reports/' + id + '/resolve', 'POST', { action });
        toast(action === 'ban' ? 'Banned' : 'Dismissed');
        load();
      } catch (e) { toast(e.message, 'error'); }
    }
    function card(r) {
      const who = (x) => (x.name || 'unknown') + (x.userId ? ' (account)' : ' (guest)');
      return h('div', { class: 'card report' },
        h('div', { class: 'report-head' },
          h('span', { class: 'badge warn' }, r.reason),
          h('span', { class: 'badge ' + r.status }, r.status),
          h('span', { class: 'muted small' }, fmtDate(r.createdAt))),
        h('div', null, h('strong', null, 'Reported: '), who(r.reported), h('span', { class: 'muted' }, ' · reported by ' + who(r.reporter))),
        r.details ? h('div', { class: 'muted' }, '“' + r.details + '”') : null,
        h('details', null,
          h('summary', { class: 'small strong', style: 'cursor:pointer' }, 'Last messages (' + r.transcript.length + ')'),
          h('div', { class: 'transcript' },
            r.transcript.length
              ? r.transcript.map((m) => h('div', null, h('span', { class: 'muted' }, m.from + ': '), m.text))
              : h('span', { class: 'muted' }, 'No messages were sent.'))),
        r.status === 'open'
          ? h('div', { class: 'row' },
              h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => resolve(r._id, 'dismiss') }, 'Dismiss'),
              h('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: () => resolve(r._id, 'ban') }, 'Ban reported person'))
          : null);
    }
    filter.addEventListener('change', load);
    await load();
  }

  // ---- Users ----
  async function renderUsers() {
    const search = h('input', { type: 'text', placeholder: 'Search by username or email', 'aria-label': 'Search users' });
    const out = h('div', { style: 'margin-top:16px;overflow-x:auto' });
    panel.replaceChildren(search, out);

    async function load() {
      const d = await api('/admin/users?q=' + encodeURIComponent(search.value.trim()));
      if (!d.users.length) { out.replaceChildren(h('p', { class: 'muted' }, 'No users found.')); return; }
      out.replaceChildren(h('table', { class: 'table' },
        h('thead', null, h('tr', null, ['User', 'Email', 'Joined', 'Chats', 'Status', ''].map((t) => h('th', null, t)))),
        h('tbody', null, d.users.map((u) =>
          h('tr', null,
            h('td', null, u.username, u.role === 'admin' ? h('span', { class: 'badge', style: 'margin-left:6px' }, 'admin') : null),
            h('td', null, u.email),
            h('td', null, new Date(u.createdAt).toLocaleDateString()),
            h('td', null, (u.stats && u.stats.chats) || 0),
            h('td', null, u.banned ? h('span', { class: 'badge warn' }, 'banned') : 'active'),
            h('td', null, u.role === 'admin' ? '' : h('button', {
              class: 'btn btn-ghost btn-sm', type: 'button',
              onclick: async () => {
                try { await api('/admin/users/' + u._id + '/ban', 'POST', { banned: !u.banned }); toast(u.banned ? 'Unbanned' : 'Banned'); load(); }
                catch (e) { toast(e.message, 'error'); }
              },
            }, u.banned ? 'Unban' : 'Ban')))))));
    }
    let timer;
    search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load().catch(() => {}), 300); });
    await load();
  }

  // ---- Blocked connections ----
  async function renderBans() {
    const d = await api('/admin/bans');
    if (!d.bans.length) { panel.replaceChildren(h('p', { class: 'muted' }, 'No connections are blocked right now.')); return; }
    panel.replaceChildren(
      h('p', { class: 'muted small' }, 'Blocks lift on their own after 7 days. You can lift one sooner. The row marked "your connection" is the network you are using now.'),
      h('div', { style: 'overflow-x:auto' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, ['Code', 'Reason', 'Blocked', 'Lifts on', ''].map((t) => h('th', null, t)))),
        h('tbody', null, d.bans.map((b) => h('tr', null,
          h('td', null, b.code, b.mine ? h('span', { class: 'badge warn', style: 'margin-left:6px' }, 'your connection') : null),
          h('td', null, b.reason || '-'),
          h('td', null, fmtDate(b.createdAt)),
          h('td', null, new Date(b.expiresAt).toLocaleDateString()),
          h('td', null, h('button', {
            class: 'btn btn-ghost btn-sm', type: 'button',
            onclick: async () => {
              try { await api('/admin/bans/' + b.id, 'DELETE'); toast('Block lifted'); renderBans(); }
              catch (e) { toast(e.message, 'error'); }
            },
          }, 'Lift block'))))))));
  }

  // ---- Contact messages ----
  async function renderMessages() {
    const d = await api('/admin/contacts');
    if (!d.contacts.length) { panel.replaceChildren(h('p', { class: 'muted' }, 'No messages yet.')); return; }
    panel.replaceChildren(h('div', { class: 'stack' }, d.contacts.map((c) =>
      h('div', { class: 'card report' },
        h('div', { class: 'report-head' },
          h('strong', null, c.name),
          h('a', { href: 'mailto:' + c.email }, c.email),
          h('span', { class: 'muted small' }, fmtDate(c.createdAt)),
          c.handled ? h('span', { class: 'badge' }, 'handled') : h('span', { class: 'badge warn' }, 'new')),
        h('div', { style: 'white-space:pre-wrap' }, c.message),
        c.handled ? null : h('div', { class: 'row' }, h('button', {
          class: 'btn btn-ghost btn-sm', type: 'button',
          onclick: async () => { try { await api('/admin/contacts/' + c._id + '/handled', 'POST'); renderMessages(); } catch (e) { toast(e.message, 'error'); } },
        }, 'Mark handled'))))));
  }

  show('overview');
});
