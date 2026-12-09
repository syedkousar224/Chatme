(function () {
  const { h, toast, avatar } = App;

  App.ready.then((user) => {
    const $ = (id) => document.getElementById(id);
    const settings = user ? user.settings : { sound: true, showTyping: true, enterToSend: true };

    // Interests sidebar: open on desktop, collapsed on phones
    const side = $('side');
    const mq = window.matchMedia('(min-width: 861px)');
    const syncSide = () => { side.open = mq.matches; };
    syncSide();
    mq.addEventListener('change', syncSide);

    let savedGuest = [];
    try { savedGuest = JSON.parse(localStorage.getItem('guestInterests') || '[]'); } catch (e) { /* ignore */ }
    const tags = App.tagsInput($('tags'), {
      max: 5,
      initial: user ? user.interests : savedGuest,
      onChange: (t) => {
        if (!user) { try { localStorage.setItem('guestInterests', JSON.stringify(t)); } catch (e) { /* ignore */ } }
      },
    });
    if (!user) {
      $('side-account').textContent = 'Create an account';
      $('side-account').href = '/signup?next=/chat';
    }

    // ---- topic rooms ----
    const ROOMS = [
      ['any', 'Anyone'], ['music', 'Music'], ['movies', 'Movies and series'], ['study', 'Study and college'],
      ['cricket', 'Cricket and sports'], ['gaming', 'Gaming'], ['tech', 'Tech'], ['books', 'Books and poetry'],
      ['anime', 'Anime'], ['food', 'Food'],
    ];
    const roomSel = $('room');
    let roomCounts = {};
    function drawRooms() {
      const cur = roomSel.value || 'any';
      roomSel.replaceChildren(...ROOMS.map(([k, label]) => {
        const n = roomCounts[k] || 0;
        return h('option', { value: k }, label + (n ? ' (' + n + ' here)' : ''));
      }));
      roomSel.value = cur;
    }
    let savedRoom = 'any';
    try { savedRoom = localStorage.getItem('chatRoom') || 'any'; } catch (e) { /* ignore */ }
    if (!ROOMS.some(([k]) => k === savedRoom)) savedRoom = 'any';
    drawRooms();
    roomSel.value = savedRoom;
    roomSel.addEventListener('change', () => {
      try { localStorage.setItem('chatRoom', roomSel.value); } catch (e) { /* ignore */ }
      if (state === 'waiting') { socket.emit('leave'); setState('idle'); toast('Room changed. Press Start chat to search in it.'); }
    });

    // ---- state ----
    let socket = null;
    let botTimer = null;
    let state = 'connecting'; // connecting | idle | waiting | chatting | ended
    let partner = null;
    let me = null;
    let myTyping = false;
    let typingTimer = null;
    let unread = 0;

    const el = {
      primary: $('primary'), report: $('report-btn'), friend: $('friend-btn'), msg: $('msg'), send: $('send'),
      messages: $('messages'), empty: $('empty'), spinner: $('empty-spinner'),
      emptyTitle: $('empty-title'), emptyText: $('empty-text'),
      pName: $('partner-name'), pStatus: $('partner-status'), pAvatar: $('partner-avatar'),
      typing: $('typing'),
    };

    function renderPartner() {
      if (state === 'chatting' && partner) {
        el.pAvatar.replaceChildren(avatar(partner.name, partner.color, null, partner.icon));
        el.pName.textContent = partner.name;
        el.pStatus.textContent = partner.bot ? 'Automated bot, not a real person' : partner.bio || (partner.member ? 'Member' : 'Anonymous');
      } else {
        el.pAvatar.replaceChildren(avatar('?', '#9ca3af'));
        el.pName.textContent = partner && state === 'ended' ? partner.name : 'No one yet';
        el.pStatus.textContent = state === 'ended' ? 'Left the chat' : state === 'waiting' ? 'Searching...' : 'Not connected';
      }
    }

    function setState(next) {
      state = next;
      const chatting = next === 'chatting';
      el.msg.disabled = el.send.disabled = !chatting;
      const withBot = !!(partner && partner.bot);
      el.report.hidden = !chatting || withBot;
      el.friend.hidden = !chatting || withBot;
      $('game-btn').hidden = !chatting || withBot;
      $('game-menu').hidden = true;
      clearTimeout(botTimer);
      $('bot-offer').hidden = true;
      if (next === 'waiting') botTimer = setTimeout(() => { if (state === 'waiting') $('bot-offer').hidden = false; }, 10000);
      el.primary.disabled = next === 'connecting';
      el.primary.textContent = { connecting: 'Start chat', idle: 'Start chat', waiting: 'Cancel', chatting: 'Next', ended: 'New chat' }[next];

      const showEmpty = next === 'connecting' || next === 'idle' || next === 'waiting';
      el.empty.hidden = !showEmpty;
      el.spinner.hidden = !(next === 'connecting' || next === 'waiting');
      if (next === 'connecting') { el.emptyTitle.textContent = 'Connecting...'; el.emptyText.textContent = ''; }
      if (next === 'idle') { el.emptyTitle.textContent = 'Ready when you are'; el.emptyText.textContent = 'Press Start chat to be paired with someone.'; }
      if (next === 'waiting') { el.emptyTitle.textContent = 'Looking for someone...'; el.emptyText.textContent = 'Searching in the "' + (ROOMS.find(([k]) => k === roomSel.value) || ROOMS[0])[1] + '" room. This can take a moment if nobody else is online.'; }
      renderPartner();
      if (chatting) el.msg.focus();
    }

    function scrollDown() { el.messages.scrollTop = el.messages.scrollHeight; }
    function sys(text) { el.messages.appendChild(h('div', { class: 'sys' }, text)); scrollDown(); }
    function bubble(text, who) { el.messages.appendChild(h('div', { class: 'bubble ' + who }, text)); scrollDown(); }

    function beep() {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        beep.ctx = beep.ctx || new Ctx();
        const o = beep.ctx.createOscillator();
        const g = beep.ctx.createGain();
        o.type = 'sine';
        o.frequency.value = 660;
        g.gain.value = 0.05;
        o.connect(g);
        g.connect(beep.ctx.destination);
        o.start();
        o.stop(beep.ctx.currentTime + 0.12);
      } catch (e) { /* audio not available */ }
    }

    function notify() {
      const away = document.hidden || !document.hasFocus();
      if (settings.sound && away) beep();
      if (document.hidden) {
        unread += 1;
        document.title = '(' + unread + ') New message · Chatme';
      }
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { unread = 0; document.title = 'Chat · Chatme'; }
    });

    function startSearch() {
      el.messages.replaceChildren();
      el.typing.textContent = '';
      partner = null;
      socket.emit('find', { interests: tags.get(), room: roomSel.value });
      setState('waiting');
    }

    function stopTyping() {
      clearTimeout(typingTimer);
      if (myTyping) { myTyping = false; socket.emit('typing', false); }
    }

    function autoGrow() {
      el.msg.style.height = 'auto';
      el.msg.style.height = Math.min(el.msg.scrollHeight, 120) + 'px';
    }

    function send() {
      const text = el.msg.value.trim();
      if (!text || state !== 'chatting') return;
      socket.emit('message', text, (ack) => {
        if (ack && ack.ok) bubble(text, 'me');
        else {
          toast('Message not sent. You may be sending too fast.', 'error');
          if (!el.msg.value) el.msg.value = text;
        }
      });
      el.msg.value = '';
      autoGrow();
      stopTyping();
    }

    function showBanned() {
      $('shell').replaceChildren(h('div', { class: 'card', style: 'grid-column:1/-1;align-self:start;max-width:560px' },
        h('h2', null, 'Access blocked'),
        h('p', { class: 'muted' }, 'This account or connection has been blocked after a report. If you think this is a mistake, you can contact us.'),
        h('a', { class: 'btn btn-primary', href: '/contact' }, 'Contact us')));
    }

    // ---- socket ----
    function connect() {
      socket = io();
      setState('connecting');

      socket.on('connect', () => setState('connecting'));
      socket.on('connect_error', (err) => {
        if (err && err.message === 'banned') { socket.disconnect(); showBanned(); }
      });
      socket.on('banned', showBanned);
      socket.on('disconnect', () => {
        if (state === 'chatting') sys('Connection lost. Reconnecting...');
        partner = null;
        setState('connecting');
      });

      socket.on('hello', (d) => {
        me = d.identity;
        $('me-avatar').replaceChildren(avatar(me.name, me.color, null, me.icon));
        $('me-name').textContent = me.name;
        $('me-mode').textContent = d.sharing
          ? 'Your profile is visible to people you chat with.'
          : d.member ? 'Chatting anonymously. You can share your profile in Settings.' : 'Guest. Chatting anonymously.';
        setState('idle');
      });
      socket.on('online', (n) => { $('online-count').textContent = n; });
      socket.on('rooms', (c) => { roomCounts = c || {}; drawRooms(); });
      socket.on('game', (g) => {
        el.messages.appendChild(h('div', { class: 'game-card' },
          h('div', { class: 'game-title' }, g.title),
          h('div', { class: 'game-text' }, g.text),
          h('div', { class: 'muted small' }, g.mine ? 'You started this one.' : 'Your partner started this one.')));
        scrollDown();
        if (!g.mine) notify();
      });
      socket.on('people-waiting', () => {
        if (state === 'chatting' && partner && partner.bot) sys('A real person just started looking for a chat. Press Next to meet them.');
      });
      socket.on('notification', () => window.dispatchEvent(new Event('chatme:notify')));
      socket.on('waiting', () => setState('waiting'));
      socket.on('matched', (p) => {
        partner = p;
        el.friend.textContent = 'Add friend';
        el.friend.disabled = false;
        el.messages.replaceChildren();
        setState('chatting');
        sys(p.bot ? 'You are chatting with Chatme Bot, an automated program. It is not a real person.' : 'You are connected to ' + p.name + '. Say hi.');
      });
      socket.on('message', (d) => {
        bubble(d.text, 'them');
        el.typing.textContent = '';
        notify();
      });
      socket.on('typing', (on) => {
        el.typing.textContent = on && partner ? partner.name + ' is typing...' : '';
      });
      socket.on('partner-left', () => {
        el.typing.textContent = '';
        sys((partner ? partner.name : 'The other person') + ' left the chat.');
        setState('ended');
      });

      // friends
      socket.on('friend-request', (d) => {
        const line = h('div', { class: 'sys' }, '@' + d.user.username + ' sent you a friend request. ');
        const accept = h('button', { class: 'btn btn-primary btn-sm', type: 'button' }, 'Accept');
        const decline = h('button', { class: 'btn btn-ghost btn-sm', type: 'button', style: 'margin-left:6px' }, 'Decline');
        const respond = async (action) => {
          accept.disabled = decline.disabled = true;
          try {
            await App.api('/friends/requests/' + d.id + '/' + action, 'POST');
            line.textContent = action === 'accept' ? 'You are now friends with @' + d.user.username + '.' : 'Request declined.';
          } catch (e) {
            toast(e.message, 'error');
            accept.disabled = decline.disabled = false;
          }
        };
        accept.addEventListener('click', () => respond('accept'));
        decline.addEventListener('click', () => respond('decline'));
        line.appendChild(accept);
        line.appendChild(decline);
        el.messages.appendChild(line);
        scrollDown();
        notify();
      });
      socket.on('friend-accepted', (d) => {
        toast('You and ' + d.user.username + ' are now friends.');
        if (d.user.username && partner) { el.friend.textContent = 'Friends'; el.friend.disabled = true; }
      });
      socket.on('dm', (m) => {
        if (m.from === (user && user.id)) return;
        toast(m.fromName + ': ' + m.text.slice(0, 50));
        notify();
      });
    }

    // ---- controls ----
    el.primary.addEventListener('click', () => {
      if (state === 'connecting') return;
      if (state === 'waiting') { socket.emit('leave'); setState('idle'); return; }
      startSearch();
    });
    el.send.addEventListener('click', send);
    el.msg.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const submit = settings.enterToSend ? !e.shiftKey : e.ctrlKey || e.metaKey;
      if (submit) { e.preventDefault(); send(); }
    });
    el.msg.addEventListener('input', () => {
      autoGrow();
      if (state !== 'chatting') return;
      if (!myTyping) { myTyping = true; socket.emit('typing', true); }
      clearTimeout(typingTimer);
      typingTimer = setTimeout(stopTyping, 1500);
    });

    // games
    $('game-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      const m = $('game-menu');
      m.hidden = !m.hidden;
      $('game-btn').setAttribute('aria-expanded', m.hidden ? 'false' : 'true');
    });
    document.addEventListener('click', () => { $('game-menu').hidden = true; });
    $('game-menu').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-game]');
      if (!b || state !== 'chatting') return;
      $('game-menu').hidden = true;
      socket.emit('game', b.dataset.game, (ack) => {
        if (ack && !ack.ok) toast(ack.reason === 'rate' ? 'Give it a few seconds before the next game.' : 'Could not start the game.', 'error');
      });
    });

    $('bot-btn').addEventListener('click', () => { if (state === 'waiting') socket.emit('bot-start'); });

    // add friend
    el.friend.addEventListener('click', () => {
      if (!user) { toast('Log in or create an account to add friends.', 'error'); return; }
      if (state !== 'chatting' || !partner) return;
      if (!confirm('Send ' + partner.name + ' a friend request? This shares your username with them.')) return;
      el.friend.disabled = true;
      socket.emit('friend-request', (ack) => {
        if (ack && ack.ok) {
          if (ack.status === 'friends') {
            el.friend.textContent = 'Friends';
            toast('You are friends. Open the Friends page to message them.');
          } else {
            el.friend.textContent = 'Request sent';
            sys('Friend request sent. They can accept it from this chat or the Friends page.');
          }
          return;
        }
        el.friend.disabled = false;
        const why = ack && ack.reason;
        toast(
          why === 'guest' ? 'This person is chatting as a guest, so they cannot be added.'
          : why === 'login' ? 'Log in or create an account to add friends.'
          : why === 'rate' ? 'Slow down a little.'
          : 'Could not send the request.',
          'error');
      });
    });

    // report dialog
    const rd = $('report-dialog');
    el.report.addEventListener('click', () => { $('report-details').value = ''; rd.showModal(); });
    $('report-cancel').addEventListener('click', () => rd.close());
    $('report-send').addEventListener('click', () => {
      const btn = $('report-send');
      btn.disabled = true;
      socket.emit('report', { reason: $('report-reason').value, details: $('report-details').value }, (ack) => {
        btn.disabled = false;
        rd.close();
        if (ack && ack.ok) {
          toast('Report sent. Thank you.');
          el.typing.textContent = '';
          sys('You reported this chat. It has ended.');
          setState('ended');
        } else {
          toast('Could not send the report. Try again.', 'error');
        }
      });
    });

    // age gate for guests (accounts confirmed their age at sign-up)
    let ageOk = false;
    try { ageOk = localStorage.getItem('ageOk') === '1'; } catch (e) { /* ignore */ }
    if (!user && !ageOk) {
      const ad = $('age-dialog');
      ad.addEventListener('cancel', (e) => e.preventDefault());
      $('age-check').addEventListener('change', (e) => { $('age-go').disabled = !e.target.checked; });
      $('age-go').addEventListener('click', () => {
        try { localStorage.setItem('ageOk', '1'); } catch (e) { /* ignore */ }
        ad.close();
        connect();
      });
      setState('connecting');
      el.emptyTitle.textContent = 'Waiting for you';
      el.emptyText.textContent = '';
      el.spinner.hidden = true;
      ad.showModal();
    } else {
      connect();
    }
  });
})();
