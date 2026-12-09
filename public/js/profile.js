App.ready.then((user) => {
  if (!App.requireLogin(user)) return;
  const { h, api, toast, avatar, COLORS, ICONS } = App;
  const $ = (id) => document.getElementById(id);

  let color = user.avatarColor;
  let icon = user.avatarIcon || '';
  const tags = App.tagsInput($('tags'), { max: 5, initial: user.interests });

  function renderPreview() {
    $('pv-avatar').replaceChildren(avatar(user.username, color, 'lg', icon));
    $('pv-name').textContent = '@' + user.username;
    $('pv-bio').textContent = $('bio').value.trim() || 'No bio yet';
    $('bio-count').textContent = $('bio').value.length;
  }

  $('pv-since').textContent = 'Member since ' + new Date(user.createdAt).toLocaleDateString([], { month: 'long', year: 'numeric' });
  $('pv-chats').textContent = user.stats.chats;
  $('pv-msgs').textContent = user.stats.messages;
  $('pv-link').href = '/u/' + user.username;
  $('bio').value = user.bio || '';
  if (user.streak && user.streak.count >= 1) {
    $('pv-streak').textContent = user.streak.count + '-day streak';
    $('pv-streak').hidden = false;
  }
  api('/friends/profile/' + encodeURIComponent(user.username)).then((d) => {
    $('pv-badges').replaceChildren(...(d.badges || []).map((b) => h('span', { class: 'badge-chip', title: b.desc }, b.label)));
  }).catch(() => {});
  api('/feed/stats/me').then((d) => { $('pv-posts').textContent = d.posts; }).catch(() => {});

  $('share-note').textContent = user.settings.shareProfile
    ? 'People you chat with can see your username, colour and bio.'
    : 'Your profile is hidden in random chat right now. Strangers only see a random name. You can change this in Settings.';

  function drawIcons() {
    const options = [''].concat(Object.keys(ICONS));
    $('icons').replaceChildren(...options.map((k) => {
      const b = h('button', {
        type: 'button',
        class: 'icon-opt' + (k === icon ? ' active' : ''),
        role: 'radio',
        'aria-checked': k === icon ? 'true' : 'false',
        'aria-label': k || 'First letter',
        title: k || 'First letter',
        onclick: () => { icon = k; drawIcons(); renderPreview(); },
      }, avatar(user.username, color, 'sm', k));
      return b;
    }));
  }

  function drawSwatches() {
    $('swatches').replaceChildren(...COLORS.map((c) => {
      const b = h('button', {
        type: 'button',
        class: 'swatch' + (c === color ? ' active' : ''),
        role: 'radio',
        'aria-checked': c === color ? 'true' : 'false',
        'aria-label': 'Colour ' + c,
        onclick: () => { color = c; drawSwatches(); drawIcons(); renderPreview(); },
      });
      b.style.background = c;
      return b;
    }));
  }

  $('bio').addEventListener('input', renderPreview);
  drawSwatches();
  drawIcons();
  renderPreview();

  $('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('save');
    btn.disabled = true;
    try {
      const d = await api('/me/profile', 'PATCH', { bio: $('bio').value, avatarColor: color, avatarIcon: icon, interests: tags.get() });
      user.bio = d.user.bio;
      toast('Profile saved');
    } catch (ex) {
      toast(ex.message, 'error');
    }
    btn.disabled = false;
  });
});
