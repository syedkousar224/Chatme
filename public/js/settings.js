App.ready.then((user) => {
  if (!App.requireLogin(user)) return;
  const { api, toast, applyTheme } = App;
  const $ = (id) => document.getElementById(id);

  $('acct-line').textContent = 'Signed in as ' + user.username + ' (' + user.email + ').';

  // switches
  ['sound', 'showTyping', 'enterToSend', 'shareProfile', 'searchable'].forEach((key) => {
    const box = $('s-' + key);
    box.checked = !!user.settings[key];
    box.addEventListener('change', async () => {
      try {
        await api('/me/settings', 'PATCH', { [key]: box.checked });
        user.settings[key] = box.checked;
        toast('Saved');
      } catch (ex) {
        box.checked = !box.checked;
        toast(ex.message, 'error');
      }
    });
  });

  // theme
  const seg = $('theme-seg');
  function markTheme(t) {
    seg.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.themeValue === t));
  }
  markTheme(user.settings.theme);
  seg.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const t = b.dataset.themeValue;
    applyTheme(t);
    markTheme(t);
    try {
      await api('/me/settings', 'PATCH', { theme: t });
      toast('Saved');
    } catch (ex) {
      toast(ex.message, 'error');
    }
  });

  // change password
  $('pw-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('pw-error');
    err.hidden = true;
    try {
      await api('/me/password', 'POST', { current: $('pw-current').value, next: $('pw-new').value });
      $('pw-form').reset();
      toast('Password changed');
    } catch (ex) {
      err.textContent = ex.message;
      err.hidden = false;
    }
  });

  // delete account
  $('del-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('del-error');
    err.hidden = true;
    if (!confirm('Delete your account for good? This cannot be undone.')) return;
    try {
      await api('/me', 'DELETE', { password: $('del-pw').value });
      location.href = '/';
    } catch (ex) {
      err.textContent = ex.message;
      err.hidden = false;
    }
  });
});
