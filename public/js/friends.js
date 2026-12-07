(function () {
  const { h, api, toast, avatar } = App;

  App.ready.then((user) => {
    if (!App.requireLogin(user)) return;
    const $ = (id) => document.getElementById(id);

    let data = { friends: [], incoming: [], outgoing: [] };
    let current = null; // the friend whose conversation is open
    let loadTimer = null;

    const el = {
      shell: $('shell'), msgs: $('messages'), empty: $('c-empty'),
      msg: $('msg'), send: $('send'), remove: $('remove-btn'), report: $('report-btn'),
      name: $('c-name'), status: $('c-status'), avatar: $('c-avatar'),
    };

    // ---------- list ----------
    function row(f) {
      const sub = h('div', { class: 'sub' }, h('span', { class: 'dot' + (f.online ? '' : ' off') }), f.online ? 'Online' : 'Offline');
      const r = h('button', {
        type: 'button',
        class: 'f-row' + (current && current.id === f.id ? ' active' : ''),
        onclick: () => openConvo(f.id),
      },
        avatar(f.username, f.avatarColor, null, f.avatarIcon),
        h('div', { class: 'meta' }, h('div', { class: 'nm' }, f.username), sub),
        f.unread ? h('span', { class: 'badge-count', 'aria-label': f.unread + ' unread' }, f.unread > 99 ? '99+' : f.unread) : null);
      return r;
    }

    function renderList() {
      const reqBox = $('requests');
      reqBox.replaceChildren();
      if (data.incoming.length) {
        reqBox.appendChild(h('div', { class: 'f-section' },
          h('h2', { class: 'f-title' }, 'Requests'),
          data.incoming.map((r) => h('div', { class: 'req' },
            avatar(r.user.username, r.user.avatarColor, 'sm', r.user.avatarIcon),
            h('div', { style: 'flex:1;min-width:0' },
              h('div', { class: 'strong' }, r.user.username),
              r.user.bio ? h('div', { class: 'muted small' }, r.user.bio) : null),
            h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => respond(r.requestId, 'accept', r.user.username) }, 'Accept'),
            h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => respond(r.requestId, 'decline') }, 'Decline')))));
      }

      const list = $('friend-list');
      list.replaceChildren();
      if (!data.friends.length) {
        list.appendChild(h('p', { class: 'muted small' }, 'No friends yet.'));
      } else {
        data.friends.forEach((f) => list.appendChild(row(f)));
      }

      const out = $('outgoing');
      out.replaceChildren();
      if (data.outgoing.length) {
        out.appendChild(h('div', { class: 'f-section' },
          h('h2', { class: 'f-title' }, 'Sent requests'),
          data.outgoing.map((r) => h('div', { class: 'req' },
            avatar(r.user.username, r.user.avatarColor, 'sm', r.user.avatarIcon),
            h('div', { style: 'flex:1;min-width:0' }, h('div', { class: 'strong' }, r.user.username), h('div', { class: 'muted small' }, 'Waiting for a reply')),
            h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => cancel(r.requestId) }, 'Cancel')))));
      }
    }

    async function load() {
      try {
        data = await api('/friends');
      } catch (e) {
        toast(e.message, 'error');
        return;
      }
      if (current) {
        const still = data.friends.find((f) => f.id === current.id);
        if (!still) closeConvo();
        else { current = still; still.unread = 0; renderHead(); }
      }
      renderList();
    }
    function loadSoon() {
      clearTimeout(loadTimer);
      loadTimer = setTimeout(load, 300);
    }

    async function respond(id, action, name) {
      try {
        await api('/friends/requests/' + id + '/' + action, 'POST');
        toast(action === 'accept' ? 'You are now friends with ' + name + '.' : 'Request declined.');
        load();
      } catch (e) { toast(e.message, 'error'); }
    }
    async function cancel(id) {
      try { await api('/friends/requests/' + id, 'DELETE'); load(); } catch (e) { toast(e.message, 'error'); }
    }

    // ---------- conversation ----------
    function scrollDown() { el.msgs.scrollTop = el.msgs.scrollHeight; }
    function bubble(text, mine, at) {
      const b = h('div', { class: 'bubble ' + (mine ? 'me' : 'them'), title: at ? new Date(at).toLocaleString() : null }, text);
      el.msgs.appendChild(b);
      scrollDown();
    }

    function renderDetails() {
      const box = document.getElementById('f-details');
      if (!box) return;
      if (!current) { box.replaceChildren(h('h2', { class: 'side-title' }, 'Details'), h('p', { class: 'muted small' }, 'Select a friend to see their profile here.')); return; }
      box.replaceChildren(
        h('div', { class: 'mini-profile' },
          avatar(current.username, current.avatarColor, 'lg', current.avatarIcon),
          h('a', { href: '/u/' + current.username, class: 'name' }, '@' + current.username),
          h('div', { class: 'muted small' }, current.bio || 'No bio yet'),
          h('div', { class: 'muted small' }, current.online ? 'Online now' : 'Offline')),
        h('a', { class: 'btn btn-ghost btn-sm', href: '/u/' + current.username, style: 'width:100%;margin-top:12px' }, 'View profile and posts'));
    }

    function renderHead() {
      renderDetails();
      if (!current) {
        el.avatar.replaceChildren(avatar('?', '#9ca3af'));
        el.name.textContent = 'Select a friend';
        el.status.textContent = '';
        return;
      }
      el.avatar.replaceChildren(avatar(current.username, current.avatarColor, null, current.avatarIcon));
      el.name.replaceChildren(h('a', { href: '/u/' + current.username, style: 'color:inherit', title: 'View profile' }, current.username));
      el.status.textContent = current.online ? 'Online' : current.bio || 'Offline';
    }

    function closeConvo() {
      current = null;
      el.shell.classList.remove('show-convo');
      el.msgs.replaceChildren();
      el.empty.hidden = false;
      el.msg.disabled = el.send.disabled = true;
      el.remove.hidden = el.report.hidden = true;
      renderHead();
      renderList();
    }

    async function openConvo(id) {
      const f = data.friends.find((x) => x.id === id);
      if (!f) return;
      current = f;
      f.unread = 0;
      el.shell.classList.add('show-convo');
      el.empty.hidden = true;
      el.remove.hidden = el.report.hidden = false;
      el.msg.disabled = el.send.disabled = false;
      el.msgs.replaceChildren();
      renderHead();
      renderList();
      try {
        const d = await api('/friends/' + id + '/messages');
        if (!current || current.id !== id) return;
        if (!d.messages.length) {
          el.msgs.appendChild(h('div', { class: 'sys' }, 'This is the start of your conversation with ' + f.username + '. Messages are kept for 90 days.'));
        }
        d.messages.forEach((m) => bubble(m.text, m.from === user.id, m.at));
        el.msg.focus();
      } catch (e) { toast(e.message, 'error'); }
    }

    function send() {
      const text = el.msg.value.trim();
      if (!text || !current) return;
      socket.emit('dm', { to: current.id, text }, (ack) => {
        if (!ack || !ack.ok) toast(ack && ack.reason === 'notfriends' ? 'You are no longer friends.' : 'Message not sent.', 'error');
      });
      el.msg.value = '';
      el.msg.style.height = 'auto';
    }

    $('back').addEventListener('click', closeConvo);
    el.send.addEventListener('click', send);
    el.msg.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
    });
    el.msg.addEventListener('input', () => {
      el.msg.style.height = 'auto';
      el.msg.style.height = Math.min(el.msg.scrollHeight, 120) + 'px';
    });

    el.remove.addEventListener('click', async () => {
      if (!current || !confirm('Remove ' + current.username + ' from your friends? Your messages with them will be deleted.')) return;
      try { await api('/friends/' + current.id, 'DELETE'); toast('Friend removed.'); closeConvo(); load(); }
      catch (e) { toast(e.message, 'error'); }
    });

    const rd = $('report-dialog');
    el.report.addEventListener('click', () => { $('report-details').value = ''; rd.showModal(); });
    $('report-cancel').addEventListener('click', () => rd.close());
    $('report-send').addEventListener('click', async () => {
      if (!current) return;
      const btn = $('report-send');
      btn.disabled = true;
      try {
        await api('/friends/' + current.id + '/report', 'POST', { reason: $('report-reason').value, details: $('report-details').value });
        rd.close();
        toast('Report sent. Thank you.');
        closeConvo();
        load();
      } catch (e) { toast(e.message, 'error'); }
      btn.disabled = false;
    });

    // ---------- search ----------
    const sInput = $('search-input');
    const sOut = $('search-results');
    let sTimer = null;
    let sSeq = 0;
    let lastUsers = [];
    let lastQ = '';

    function actionFor(u) {
      if (u.relation === 'friends') {
        return h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => openConvo(u.id) }, 'Message');
      }
      if (u.relation === 'requested') {
        return h('button', { class: 'btn btn-ghost btn-sm', type: 'button', disabled: true }, 'Requested');
      }
      const b = h('button', { class: 'btn btn-primary btn-sm', type: 'button' }, u.relation === 'incoming' ? 'Accept' : 'Add friend');
      b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          const d = await api('/friends/request', 'POST', { userId: u.id });
          u.relation = d.status === 'friends' ? 'friends' : 'requested';
          toast(d.status === 'friends' ? 'You are now friends with ' + u.username + '.' : 'Request sent. They will see it when they are next online.');
          renderResults();
          load();
        } catch (e) {
          toast(e.message, 'error');
          b.disabled = false;
        }
      });
      return b;
    }

    function renderResults() {
      sOut.replaceChildren();
      if (lastQ.length < 2) return;
      sOut.appendChild(h('h2', { class: 'f-title' }, 'People'));
      if (!lastUsers.length) {
        sOut.appendChild(h('p', { class: 'muted small' }, 'No one found for "' + lastQ + '".'));
        return;
      }
      lastUsers.forEach((u) => {
        sOut.appendChild(h('div', { class: 'req' },
          avatar(u.username, u.avatarColor, 'sm', u.avatarIcon),
          h('div', { style: 'flex:1;min-width:0' },
            h('a', { href: '/u/' + u.username, class: 'strong' }, u.username),
            u.bio ? h('div', { class: 'muted small' }, u.bio) : null),
          actionFor(u)));
      });
    }

    async function search() {
      const q = sInput.value.trim().replace(/^@/, '');
      if (q.length < 2) { lastQ = ''; lastUsers = []; renderResults(); return; }
      const seq = ++sSeq;
      try {
        const d = await api('/friends/search?q=' + encodeURIComponent(q));
        if (seq !== sSeq) return;
        lastUsers = d.users;
        lastQ = q;
        renderResults();
      } catch (e) {
        toast(e.message, 'error');
      }
    }
    $('search-form').addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(sTimer); search(); });
    sInput.addEventListener('input', () => { clearTimeout(sTimer); sTimer = setTimeout(search, 350); });

    // ---------- live updates ----------
    const socket = io();
    socket.on('connect_error', (err) => {
      if (err && err.message === 'banned') {
        socket.disconnect();
        el.shell.replaceChildren(h('div', { class: 'card', style: 'grid-column:1/-1;align-self:start;max-width:560px' },
          h('h2', null, 'Access blocked'),
          h('p', { class: 'muted' }, 'This account or connection has been blocked.'),
          h('a', { class: 'btn btn-primary', href: '/contact' }, 'Contact us')));
      }
    });
    socket.on('dm', (m) => {
      const mine = m.from === user.id;
      const otherId = mine ? m.to : m.from;
      if (current && current.id === otherId) {
        bubble(m.text, mine, m.at);
        if (!mine) api('/friends/' + otherId + '/read', 'POST').catch(() => {});
      } else if (!mine) {
        toast(m.fromName + ': ' + m.text.slice(0, 50));
      }
      loadSoon();
    });
    socket.on('notification', () => window.dispatchEvent(new Event('chatme:notify')));
    socket.on('friends-changed', loadSoon);
    socket.on('friend-request', (d) => { toast(d.user.username + ' sent you a friend request.'); loadSoon(); });
    socket.on('friend-accepted', (d) => { toast(d.user.username + ' is now your friend.'); loadSoon(); });
    setInterval(load, 30000);

    renderHead();
    load().then(() => {
      const want = new URLSearchParams(location.search).get('u');
      if (want) openConvo(want);
    });
  });
})();
