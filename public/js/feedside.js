// Left and right columns shared by the feed, post and profile pages.
(function () {
  'use strict';
  const { h, api, avatar } = App;

  function left(el, me) {
    if (!me) {
      el.replaceChildren(h('div', { class: 'card side-card' },
        h('h2', { class: 'side-title' }, 'Join Chatme'),
        h('p', { class: 'muted small' }, 'Post, follow people, like, comment and save. Everyone can read the feed.'),
        h('div', { class: 'row' },
          h('a', { class: 'btn btn-primary btn-sm', href: '/signup?next=/feed' }, 'Sign up'),
          h('a', { class: 'btn btn-ghost btn-sm', href: '/login?next=/feed' }, 'Log in'))));
      return;
    }
    const here = location.pathname + location.search;
    const link = (href, label) => h('a', { href, class: here === href || (href === '/feed' && here === '/feed') ? 'active' : '' }, label);
    const posts = h('b', null, '-'), followers = h('b', null, '-'), following = h('b', null, '-');
    const stat = (label, b) => h('div', { class: 'stat' }, b, h('span', { class: 'muted small' }, label));

    el.replaceChildren(h('div', { class: 'card side-card' },
      h('div', { class: 'mini-profile' },
        h('a', { href: '/u/' + me.username }, avatar(me.username, me.avatarColor, 'lg', me.avatarIcon)),
        h('a', { href: '/u/' + me.username, class: 'name' }, '@' + me.username),
        h('div', { class: 'muted small' }, me.bio || 'Add a bio in your profile')),
      h('div', { class: 'stat-row' }, stat('Posts', posts), stat('Followers', followers), stat('Following', following)),
      me.streak && me.streak.count >= 1 ? h('div', { class: 'streak', title: 'Days in a row you have visited Chatme' }, me.streak.count + '-day streak') : null,
      h('nav', { class: 'side-nav', 'aria-label': 'Feed navigation' },
        link('/feed', 'Feed'),
        link('/feed?tab=following', 'Following'),
        link('/feed?tab=saved', 'Saved posts'),
        link('/friends', 'Friends'),
        link('/chat', 'Random chat'),
        link('/profile', 'Edit profile'))));

    api('/feed/stats/me').then((d) => {
      posts.textContent = d.posts;
      followers.textContent = d.followers;
      following.textContent = d.following;
    }).catch(() => {});
  }

  function right(el, me) {
    const list = h('div', null, h('p', { class: 'muted small' }, 'Loading...'));
    el.replaceChildren(
      h('div', { class: 'card side-card' }, h('h2', { class: 'side-title' }, 'Who to follow'), list),
      h('div', { class: 'card side-card' },
        h('h2', { class: 'side-title' }, 'House rules'),
        h('ul', { class: 'tip-list' },
          h('li', null, 'Keep it kind. No harassment, hate or sexual content.'),
          h('li', null, 'Posts are public, so never share private details.'),
          h('li', null, 'Report anything that breaks the rules from the ⋯ menu.')),
        h('div', { class: 'side-links', style: 'margin-top:12px' },
          h('a', { href: '/rules' }, 'Community rules'),
          h('a', { href: '/privacy' }, 'Privacy policy'))));

    api('/feed/suggestions').then((d) => {
      if (!d.users.length) {
        list.replaceChildren(h('p', { class: 'muted small' }, 'No suggestions yet. Be the first to post!'));
        return;
      }
      list.replaceChildren(...d.users.map((u) => h('div', { class: 'mini-row' },
        avatar(u.username, u.avatarColor, 'sm', u.avatarIcon),
        h('div', { class: 'meta' },
          h('a', { href: '/u/' + u.username }, '@' + u.username),
          h('span', { class: 'muted small' }, u.bio || 'New on Chatme')),
        PostCard.followButton(u, false, me))));
    }).catch(() => list.replaceChildren(h('p', { class: 'muted small' }, 'Could not load suggestions.')));
  }

  // The official "Question of the day" card (feed and home page).
  function prompt(el) {
    api('/feed/prompt').then((d) => {
      if (!d.post) { el.hidden = true; return; }
      const p = d.post;
      const n = p.commentCount || 0;
      el.replaceChildren(h('div', { class: 'card prompt-card' },
        h('div', { class: 'prompt-label' }, 'Question of the day'),
        h('p', { class: 'prompt-q' }, p.text.replace(/^Question of the day:\s*/, '')),
        h('div', { class: 'row' },
          h('a', { class: 'btn btn-primary btn-sm', href: '/post/' + p.id }, n ? 'Join ' + n + (n === 1 ? ' answer' : ' answers') : 'Be the first to answer'),
          h('span', { class: 'muted small' }, 'from @' + p.author.username))));
      el.hidden = false;
    }).catch(() => { el.hidden = true; });
  }

  window.FeedSide = { left, right, prompt };
})();
