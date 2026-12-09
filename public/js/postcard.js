// Renders one feed post with its actions: like, comment, save, share, follow, report, delete.
(function () {
  'use strict';
  const { h, api, toast, avatar, timeAgo } = App;

  const PATHS = {
    comment: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    heart: '<path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z"/>',
    bookmark: '<path d="M6 3h12v18l-6-4.5L6 21z"/>',
    share: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  };

  function icon(name) {
    const s = document.createElement('span');
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + PATHS[name] + '</svg>';
    return s.firstChild;
  }

  function action(name, label, extraClass) {
    const n = h('span', { class: 'n' });
    const b = h('button', { type: 'button', class: 'act ' + (extraClass || ''), 'aria-label': label }, icon(name), n);
    b.count = n;
    return b;
  }

  function needLogin() {
    toast('Log in or create an account to do that.', 'error');
  }

  function copyText(text) {
    const done = () => toast('Link copied');
    const fallback = () => {
      const t = document.createElement('textarea');
      t.value = text;
      document.body.appendChild(t);
      t.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast(text); }
      t.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  // ---- follow button, shared by posts, suggestions and profile pages ----
  function paintFollow(b, on) {
    b.classList.add('follow-btn', 'btn', 'btn-sm');
    b.classList.toggle('btn-ghost', on);
    b.classList.toggle('btn-primary', !on);
    b.dataset.following = on ? '1' : '0';
    b.textContent = on ? 'Following' : 'Follow';
  }

  function followButton(user, following, me, onChange) {
    const b = h('button', { type: 'button', 'data-user': user.id });
    paintFollow(b, !!following);
    b.addEventListener('click', async () => {
      if (!me) return needLogin();
      const want = b.dataset.following !== '1';
      b.disabled = true;
      try {
        const d = await api('/feed/users/' + user.id + '/follow', 'POST', { follow: want });
        document.querySelectorAll('.follow-btn[data-user="' + user.id + '"]').forEach((x) => paintFollow(x, d.following));
        if (onChange) onChange(d);
      } catch (e) {
        toast(e.message, 'error');
      }
      b.disabled = false;
    });
    return b;
  }

  // ---- report dialog ----
  let reportDialog = null;
  function askReport(post) {
    if (!reportDialog) {
      const reason = h('select', { id: 'pc-reason' },
        h('option', { value: 'harassment' }, 'Harassment or bullying'),
        h('option', { value: 'sexual' }, 'Sexual or explicit content'),
        h('option', { value: 'minor' }, 'Seems to be under 18'),
        h('option', { value: 'hate' }, 'Hate speech'),
        h('option', { value: 'spam' }, 'Spam, ads or scams'),
        h('option', { value: 'other' }, 'Something else'));
      const details = h('textarea', { id: 'pc-details', rows: '3', maxlength: '300' });
      const send = h('button', { class: 'btn btn-danger', type: 'button' }, 'Send report');
      const cancel = h('button', { class: 'btn btn-ghost', type: 'button' }, 'Cancel');
      reportDialog = h('dialog', null,
        h('h3', null, 'Report this post'),
        h('p', { class: 'muted small' }, 'A moderator will review it. Thank you for helping keep Chatme safe.'),
        h('div', { class: 'field' }, h('label', { class: 'label', for: 'pc-reason' }, 'Reason'), reason),
        h('div', { class: 'field' }, h('label', { class: 'label', for: 'pc-details' }, 'Details (optional)'), details),
        h('div', { class: 'dialog-actions' }, cancel, send));
      document.body.appendChild(reportDialog);
      cancel.addEventListener('click', () => reportDialog.close());
      send.addEventListener('click', async () => {
        send.disabled = true;
        try {
          await api('/feed/' + reportDialog.postId + '/report', 'POST', { reason: reason.value, details: details.value });
          reportDialog.close();
          toast('Report sent. Thank you.');
        } catch (e) {
          toast(e.message, 'error');
        }
        send.disabled = false;
      });
    }
    reportDialog.postId = post.id;
    reportDialog.querySelector('#pc-details').value = '';
    reportDialog.showModal();
  }

  // ---- one post ----
  function render(post, opts) {
    opts = opts || {};
    const me = opts.me || null;
    const canDelete = post.mine || (me && me.role === 'admin');
    const el = h('article', { class: 'post' + (opts.detail ? ' detail' : ''), 'data-post-id': post.id });

    // header
    const head = h('div', { class: 'post-head' },
      h('a', { href: '/u/' + post.author.username, class: 'post-name' }, '@' + post.author.username),
      post.author.official ? h('span', { class: 'official-chip', title: 'Official Chatme account' }, 'Official') : null,
      h('a', { href: '/post/' + post.id, class: 'post-time', title: new Date(post.createdAt).toLocaleString() }, timeAgo(post.createdAt)));
    if (me && !post.mine) head.appendChild(followButton(post.author, post.following, me));

    if (me) {
      const items = [];
      if (!post.mine) items.push(h('button', { type: 'button', onclick: () => { menu.hidden = true; askReport(post); } }, 'Report post'));
      if (canDelete) {
        items.push(h('button', {
          type: 'button',
          onclick: async () => {
            menu.hidden = true;
            if (!confirm('Delete this post? This cannot be undone.')) return;
            try {
              await api('/feed/' + post.id, 'DELETE');
              el.remove();
              toast('Post deleted');
              if (opts.onRemove) opts.onRemove(post);
            } catch (e) { toast(e.message, 'error'); }
          },
        }, 'Delete post'));
      }
      var menu = h('div', { class: 'menu', hidden: true }, items);
      const more = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'More options', 'aria-haspopup': 'menu' }, icon('more'));
      more.addEventListener('click', (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; });
      document.addEventListener('click', () => { menu.hidden = true; });
      head.appendChild(h('div', { class: 'post-menu' }, more, menu));
    }

    // actions
    const commentBtn = action('comment', 'Comments');
    const likeBtn = action('heart', 'Like', 'like');
    const saveBtn = action('bookmark', 'Save', 'save');
    const shareBtn = action('share', 'Share');

    function paintCounts() {
      commentBtn.count.textContent = post.commentCount || '';
      likeBtn.count.textContent = post.likeCount || '';
      likeBtn.classList.toggle('on', post.liked);
      likeBtn.setAttribute('aria-pressed', post.liked ? 'true' : 'false');
      saveBtn.classList.toggle('on', post.saved);
      saveBtn.setAttribute('aria-pressed', post.saved ? 'true' : 'false');
    }
    paintCounts();

    likeBtn.addEventListener('click', async () => {
      if (!me) return needLogin();
      const want = !post.liked;
      post.liked = want;
      post.likeCount += want ? 1 : -1;
      paintCounts();
      try {
        const d = await api('/feed/' + post.id + '/like', 'POST', { like: want });
        post.liked = d.liked;
        post.likeCount = d.likeCount;
      } catch (e) {
        post.liked = !want;
        post.likeCount += want ? -1 : 1;
        toast(e.message, 'error');
      }
      paintCounts();
    });

    saveBtn.addEventListener('click', async () => {
      if (!me) return needLogin();
      const want = !post.saved;
      post.saved = want;
      paintCounts();
      try {
        await api('/feed/' + post.id + '/save', 'POST', { save: want });
        toast(want ? 'Saved to your bookmarks' : 'Removed from saved');
        if (!want && opts.onUnsave) opts.onUnsave(post, el);
      } catch (e) {
        post.saved = !want;
        toast(e.message, 'error');
      }
      paintCounts();
    });

    shareBtn.addEventListener('click', async () => {
      const url = location.origin + '/post/' + post.id;
      if (navigator.share) {
        try {
          await navigator.share({ title: 'Post by @' + post.author.username, text: post.text.slice(0, 120), url });
          return;
        } catch (e) {
          if (e && e.name === 'AbortError') return;
        }
      }
      copyText(url);
    });

    // comments
    const box = h('div', { class: 'comments', hidden: true });
    let loaded = false;

    function commentNode(c) {
      const node = h('div', { class: 'comment' });
      const del = c.canDelete
        ? h('button', {
            class: 'link-btn',
            type: 'button',
            onclick: async () => {
              if (!confirm('Delete this comment?')) return;
              try {
                const d = await api('/feed/comments/' + c.id, 'DELETE');
                node.remove();
                post.commentCount = d.commentCount;
                paintCounts();
              } catch (e) { toast(e.message, 'error'); }
            },
          }, 'Delete')
        : null;
      node.append(
        avatar(c.author.username, c.author.avatarColor, 'sm', c.author.avatarIcon),
        h('div', { class: 'comment-body' },
          h('div', { class: 'comment-head' },
            h('a', { href: '/u/' + c.author.username }, '@' + c.author.username),
            h('span', { class: 'post-time' }, timeAgo(c.createdAt)),
            del),
          h('div', { class: 'comment-text' }, c.text)));
      return node;
    }

    function buildComments() {
      const list = h('div', { class: 'comment-list' });
      const olderBtn = h('button', { class: 'btn btn-ghost btn-sm', type: 'button', hidden: true, style: 'margin-bottom:12px' }, 'Show earlier comments');
      let older = null;

      async function load(prepend) {
        const q = prepend && older ? '?before=' + encodeURIComponent(older) : '';
        const d = await api('/feed/' + post.id + '/comments' + q);
        const frag = document.createDocumentFragment();
        d.comments.forEach((c) => frag.appendChild(commentNode(c)));
        if (prepend) list.insertBefore(frag, list.firstChild);
        else list.appendChild(frag);
        older = d.older;
        olderBtn.hidden = !older;
      }
      olderBtn.addEventListener('click', () => load(true).catch((e) => toast(e.message, 'error')));

      box.append(olderBtn, list);

      if (me) {
        const input = h('textarea', { rows: '1', maxlength: '200', placeholder: 'Write a reply', 'aria-label': 'Write a reply' });
        const send = h('button', { class: 'btn btn-primary btn-sm', type: 'button' }, 'Reply');
        async function submit() {
          const text = input.value.trim();
          if (!text) return;
          send.disabled = true;
          try {
            const d = await api('/feed/' + post.id + '/comments', 'POST', { text });
            list.appendChild(commentNode(d.comment));
            post.commentCount = d.commentCount;
            paintCounts();
            input.value = '';
          } catch (e) {
            toast(e.message, 'error');
          }
          send.disabled = false;
        }
        send.addEventListener('click', submit);
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
        });
        box.appendChild(h('div', { class: 'comment-form' }, input, send));
      } else {
        box.appendChild(h('p', { class: 'muted small' }, h('a', { href: '/login?next=' + encodeURIComponent('/post/' + post.id) }, 'Log in'), ' to join the conversation.'));
      }
      return () => load(false);
    }

    let loadFirst = null;
    function toggleComments(show) {
      box.hidden = show === undefined ? !box.hidden : !show;
      if (!box.hidden && !loaded) {
        loaded = true;
        if (!loadFirst) loadFirst = buildComments();
        loadFirst().catch((e) => toast(e.message, 'error'));
      }
    }
    commentBtn.addEventListener('click', () => toggleComments());

    el.append(
      h('a', { href: '/u/' + post.author.username, 'aria-label': post.author.username + ' profile' },
        avatar(post.author.username, post.author.avatarColor, null, post.author.avatarIcon)),
      h('div', { class: 'post-body' },
        head,
        h('div', { class: 'post-text' }, post.text),
        h('div', { class: 'post-actions' }, commentBtn, likeBtn, saveBtn, shareBtn),
        box));

    if (opts.detail) toggleComments(true);
    return el;
  }

  window.PostCard = { render, followButton, paintFollow };
})();
