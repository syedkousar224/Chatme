App.ready.then(async (me) => {
  const { h, api, toast, avatar } = App;
  const $ = (id) => document.getElementById(id);
  const left = $('left-col');
  const timeline = $('timeline');
  const more = $('more');

  FeedSide.right($('right-col'), me);

  function side(title, text, action) {
    left.replaceChildren(h('div', { class: 'card side-card' }, h('h2', { class: 'side-title' }, title), h('p', { class: 'muted small' }, text), action));
    timeline.replaceChildren(h('div', { class: 'empty-note' }, 'Nothing to show.'));
  }

  if (!me) {
    side('Log in to view profiles', 'Profiles are visible to signed-in members only.',
      h('a', { class: 'btn btn-primary btn-sm', href: '/login?next=' + encodeURIComponent(location.pathname) }, 'Log in'));
    return;
  }

  const name = decodeURIComponent(location.pathname.split('/').filter(Boolean).pop() || '').toLowerCase();
  let data;
  try {
    data = await api('/friends/profile/' + encodeURIComponent(name));
  } catch (e) {
    side('User not found', 'There is no member with that username, or they are not available.',
      h('a', { class: 'btn btn-primary btn-sm', href: '/friends' }, 'Back to friends'));
    return;
  }

  const u = data.user;
  let relation = data.relation;
  document.title = '@' + u.username + ' · Chatme';

  const followers = h('b', null, String((data.counts||{}).followers || 0));
  const actions = h('div', { class: 'profile-actions' });

  function drawActions() {
    actions.replaceChildren();
    if (relation === 'self') {
      actions.appendChild(h('a', { class: 'btn btn-ghost btn-sm', href: '/profile' }, 'Edit profile'));
      return;
    }
    actions.appendChild(PostCard.followButton(u, data.isFollowing, me, (d) => {
      followers.textContent = String(Math.max(0, Number(followers.textContent) + (d.following ? 1 : -1)));
    }));
    if (relation === 'friends') {
      actions.appendChild(h('a', { class: 'btn btn-primary btn-sm', href: '/friends?u=' + u.id }, 'Message'));
    } else if (relation === 'requested') {
      actions.appendChild(h('button', { class: 'btn btn-ghost btn-sm', type: 'button', disabled: true }, 'Request sent'));
    } else {
      const btn = h('button', { class: 'btn btn-ghost btn-sm', type: 'button' }, relation === 'incoming' ? 'Accept friend request' : 'Add friend');
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const d = await api('/friends/request', 'POST', { userId: u.id });
          relation = d.status === 'friends' ? 'friends' : 'requested';
          toast(d.status === 'friends' ? 'You are now friends with ' + u.username + '.' : 'Friend request sent. They will see it when they are next online.');
          drawActions();
        } catch (e) {
          toast(e.message, 'error');
          btn.disabled = false;
        }
      });
      actions.appendChild(btn);
    }
  }
  drawActions();

  const stat = (label, b) => h('div', { class: 'stat' }, b, h('span', { class: 'muted small' }, label));
  left.replaceChildren(h('div', { class: 'card side-card' },
    h('div', { class: 'mini-profile' },
      avatar(u.username, u.avatarColor, 'xl', u.avatarIcon),
      h('h1', { class: 'name', style: 'font-size:1.4rem;margin:6px 0 0' }, '@' + u.username, u.official ? h('span', { class: 'official-chip', style: 'margin-left:8px' }, 'Official') : null),
      h('div', { class: 'muted small' }, u.bio || 'No bio yet.'),
      u.interests && u.interests.length
        ? h('div', { class: 'row', style: 'justify-content:center' }, u.interests.map((t) => h('span', { class: 'tag', style: 'padding-right:9px' }, t)))
        : null,
      h('div', { class: 'muted small' }, 'Member since ' + new Date(u.createdAt).toLocaleDateString([], { month: 'long', year: 'numeric' }))),
    h('div', { class: 'stat-row' },
      stat('Posts', h('b', null, String((data.counts||{}).posts || 0))),
      stat('Followers', followers),
      stat('Following', h('b', null, String((data.counts||{}).following || 0)))),
    data.streak && data.streak.count >= 1 ? h('div', { class: 'streak' }, data.streak.count + '-day streak') : null,
    data.badges && data.badges.length ? h('div', { class: 'badges' }, data.badges.map((b) => h('span', { class: 'badge-chip', title: b.desc }, b.label))) : null,
    actions));

  // posts by this person
  let next = null;
  async function load(reset) {
    more.disabled = true;
    try {
      const q = new URLSearchParams({ user: u.username });
      if (!reset && next) q.set('before', next);
      const d = await api('/feed?' + q.toString());
      if (reset) timeline.replaceChildren();
      d.posts.forEach((p) => timeline.appendChild(PostCard.render(p, { me })));
      if (reset && !d.posts.length) timeline.appendChild(h('div', { class: 'empty-note' }, '@' + u.username + ' has not posted yet.'));
      next = d.next;
      more.hidden = !next;
    } catch (e) {
      toast(e.message, 'error');
    }
    more.disabled = false;
  }
  more.addEventListener('click', () => load(false));
  load(true);
});
