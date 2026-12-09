App.ready.then((me) => {
  const { h, api, toast, avatar } = App;
  const $ = (id) => document.getElementById(id);
  const timeline = $('timeline');
  const more = $('more');

  FeedSide.left($('left-col'), me);
  FeedSide.right($('right-col'), me);
  FeedSide.prompt($('prompt-slot'));

  let tab = new URLSearchParams(location.search).get('tab');
  if (!['all', 'following', 'saved'].includes(tab)) tab = 'all';
  if (!me && tab !== 'all') tab = 'all';
  let next = null;
  let loading = false;

  // ---- tabs ----
  function paintTabs() {
    $('feed-tabs').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  }
  $('feed-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const t = b.dataset.tab;
    if (t !== 'all' && !me) {
      location.href = '/login?next=' + encodeURIComponent('/feed?tab=' + t);
      return;
    }
    tab = t;
    history.replaceState(null, '', t === 'all' ? '/feed' : '/feed?tab=' + t);
    paintTabs();
    load(true);
  });

  // ---- composer ----
  const slot = $('composer-slot');
  if (me) {
    const ta = h('textarea', { rows: '2', maxlength: '300', placeholder: "What's on your mind?", 'aria-label': 'Write a post' });
    const counter = h('span', { class: 'counter' }, '300');
    const btn = h('button', { class: 'btn btn-primary', type: 'button', disabled: true }, 'Post');

    function update() {
      const left = 300 - ta.value.length;
      counter.textContent = left;
      counter.classList.toggle('warn', left < 20);
      btn.disabled = !ta.value.trim();
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight, 220) + 'px';
    }
    ta.addEventListener('input', update);
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !btn.disabled) btn.click();
    });
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        const d = await api('/feed', 'POST', { text: ta.value });
        ta.value = '';
        update();
        toast('Posted');
        if (tab !== 'all') {
          tab = 'all';
          history.replaceState(null, '', '/feed');
          paintTabs();
          await load(true);
        } else {
          const empty = timeline.querySelector('.empty-note');
          if (empty) empty.remove();
          timeline.insertBefore(PostCard.render(d.post, cardOpts()), timeline.firstChild);
        }
      } catch (e) {
        toast(e.message, 'error');
        btn.disabled = !ta.value.trim();
      }
    });

    slot.replaceChildren(h('div', { class: 'card compose' },
      h('a', { href: '/u/' + me.username }, avatar(me.username, me.avatarColor, null, me.avatarIcon)),
      h('div', { class: 'compose-main' }, ta,
        h('div', { class: 'compose-foot' }, h('span', { class: 'muted small' }, 'Posts are public. Ctrl+Enter to post.'), h('div', { class: 'row' }, counter, btn)))));
    update();
  } else {
    slot.replaceChildren(h('div', { class: 'card side-card', style: 'margin-bottom:14px' },
      h('h2', { class: 'side-title' }, 'Join the conversation'),
      h('p', { class: 'muted small' }, 'Anyone can read the feed. Create a free account to post, like, comment, follow and save.'),
      h('div', { class: 'row' },
        h('a', { class: 'btn btn-primary btn-sm', href: '/signup?next=/feed' }, 'Create account'),
        h('a', { class: 'btn btn-ghost btn-sm', href: '/login?next=/feed' }, 'Log in'))));
  }

  // ---- timeline ----
  function emptyNote() {
    const text = {
      all: 'No posts yet. Be the first to write one!',
      following: 'Nothing here yet. Follow people to see their posts in this tab.',
      saved: 'You have not saved any posts. Tap the bookmark on a post to keep it here.',
    }[tab];
    return h('div', { class: 'empty-note' }, text);
  }

  function cardOpts() {
    return {
      me,
      onRemove: () => { if (!timeline.querySelector('.post')) timeline.appendChild(emptyNote()); },
      onUnsave: (post, el) => {
        if (tab !== 'saved') return;
        el.remove();
        if (!timeline.querySelector('.post')) timeline.appendChild(emptyNote());
      },
    };
  }

  async function load(reset) {
    if (loading) return;
    loading = true;
    more.disabled = true;
    if (reset) {
      next = null;
      timeline.replaceChildren(h('div', { class: 'empty-note' }, 'Loading...'));
    }
    try {
      const q = new URLSearchParams({ tab });
      if (!reset && next) q.set('before', next);
      const d = await api('/feed?' + q.toString());
      if (reset) timeline.replaceChildren();
      d.posts.forEach((p) => timeline.appendChild(PostCard.render(p, cardOpts())));
      if (reset && !d.posts.length) timeline.appendChild(emptyNote());
      next = d.next;
      more.hidden = !next;
    } catch (e) {
      if (reset) timeline.replaceChildren(h('div', { class: 'empty-note' }, e.message));
      else toast(e.message, 'error');
    }
    more.disabled = false;
    loading = false;
  }
  more.addEventListener('click', () => load(false));

  paintTabs();
  load(true);
});
