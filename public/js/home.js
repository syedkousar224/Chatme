App.ready.then((user) => {
  const { h, api, avatar } = App;
  if (user) document.querySelectorAll('[data-guest-only]').forEach((n) => n.remove());

  fetch('/api/online')
    .then((r) => r.json())
    .then((d) => {
      if (d.online > 0) {
        document.getElementById('online-count').textContent = d.online;
        document.getElementById('online-line').hidden = false;
      }
    })
    .catch(() => {});

  // side panel: join card or your shortcuts
  const join = document.getElementById('home-join');
  if (user) {
    join.replaceChildren(
      h('div', { class: 'mini-profile' },
        h('a', { href: '/u/' + user.username }, avatar(user.username, user.avatarColor, 'lg', user.avatarIcon)),
        h('a', { href: '/u/' + user.username, class: 'name' }, '@' + user.username),
        h('div', { class: 'muted small' }, 'What is on your mind today?')),
      h('div', { class: 'row', style: 'justify-content:center;margin-top:14px' },
        h('a', { class: 'btn btn-primary btn-sm', href: '/feed' }, 'Write a post'),
        h('a', { class: 'btn btn-ghost btn-sm', href: '/chat' }, 'Start chat')));
  } else {
    join.replaceChildren(
      h('h2', { class: 'side-title' }, 'Join Chatme'),
      h('p', { class: 'muted small' }, 'Read the feed as a guest, or create a free account to post, like, comment, follow and save.'),
      h('div', { class: 'row' },
        h('a', { class: 'btn btn-primary btn-sm', href: '/signup?next=/feed' }, 'Create account'),
        h('a', { class: 'btn btn-ghost btn-sm', href: '/login' }, 'Log in')));
  }

  FeedSide.prompt(document.getElementById('home-prompt'));

  // latest posts
  const box = document.getElementById('home-posts');
  api('/feed?tab=all').then((d) => {
    const posts = d.posts.slice(0, 5);
    if (!posts.length) {
      box.replaceChildren(h('div', { class: 'empty-note' },
        h('p', null, 'No posts yet. Be the first to share something!'),
        h('a', { class: 'btn btn-primary btn-sm', href: user ? '/feed' : '/signup?next=/feed' }, user ? 'Write a post' : 'Create an account')));
      return;
    }
    box.replaceChildren(...posts.map((p) => PostCard.render(p, { me: user })));
    if (d.posts.length > 5 || d.next) box.appendChild(h('div', { class: 'load-more', style: 'padding:14px' }, h('a', { class: 'btn btn-ghost btn-sm', href: '/feed' }, 'See more posts')));
  }).catch(() => box.replaceChildren(h('div', { class: 'empty-note' }, 'Could not load posts right now.')));

  // who to follow
  const fol = document.getElementById('home-follow');
  api('/feed/suggestions').then((d) => {
    if (!d.users.length) { fol.replaceChildren(h('p', { class: 'muted small' }, 'No suggestions yet.')); return; }
    fol.replaceChildren(...d.users.map((u) => h('div', { class: 'mini-row' },
      avatar(u.username, u.avatarColor, 'sm', u.avatarIcon),
      h('div', { class: 'meta' }, h('a', { href: '/u/' + u.username }, '@' + u.username), h('span', { class: 'muted small' }, u.bio || 'New on Chatme')),
      PostCard.followButton(u, false, user))));
  }).catch(() => fol.replaceChildren(h('p', { class: 'muted small' }, 'Could not load suggestions.')));
});
