App.ready.then((user) => {
  if (!App.requireLogin(user)) return;
  const { h, api, toast, avatar, COLORS } = App;
  const $ = (id) => document.getElementById(id);

  let color = user.avatarColor;
  const tags = App.tagsInput($('tags'), { max: 5, initial: user.interests });

  function renderPreview() {
    $('pv-avatar').replaceChildren(avatar(user.username, color, 'lg'));
    $('pv-name').textContent = user.username;
    const bio = $('bio').value.trim();
    $('pv-bio').textContent = bio || 'No bio yet';
    $('bio-count').textContent = $('bio').value.length;
  }

  $('pv-since').textContent = 'Member since ' + new Date(user.createdAt).toLocaleDateString([], { month: 'long', year: 'numeric' });
  $('pv-chats').textContent = user.stats.chats;
  $('pv-msgs').textContent = user.stats.messages;
  $('bio').value = user.bio || '';

  $('share-note').textContent = user.settings.shareProfile
    ? 'People you chat with can see your username, colour and bio.'
    : 'Your profile is hidden right now. Strangers only see a random name. You can change this in Settings.';

  function drawSwatches() {
    $('swatches').replaceChildren(
      ...COLORS.map((c) => {
        const b = h('button', {
          type: 'button',
          class: 'swatch' + (c === color ? ' active' : ''),
          role: 'radio',
          'aria-checked': c === color ? 'true' : 'false',
          'aria-label': 'Colour ' + c,
          onclick: () => { color = c; drawSwatches(); renderPreview(); },
        });
        b.style.background = c;
        return b;
      })
    );
  }

  $('bio').addEventListener('input', renderPreview);
  drawSwatches();
  renderPreview();

  $('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('save');
    btn.disabled = true;
    try {
      const d = await api('/me/profile', 'PATCH', { bio: $('bio').value, avatarColor: color, interests: tags.get() });
      user.bio = d.user.bio;
      toast('Profile saved');
    } catch (ex) {
      toast(ex.message, 'error');
    }
    btn.disabled = false;
  });
});
