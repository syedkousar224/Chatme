App.ready.then((user) => {
  const page = document.body.dataset.page; // 'login' or 'signup'
  const params = new URLSearchParams(location.search);

  // Only allow redirects to pages on this site
  let next = params.get('next') || '/chat';
  if (!/^\/[^\/\\]/.test(next)) next = '/chat';

  if (user) { location.replace(next); return; }

  if (params.get('next')) {
    const link = document.getElementById('switch-link');
    link.href = link.getAttribute('href') + '?next=' + encodeURIComponent(next);
  }

  const form = document.getElementById('auth-form');
  const err = document.getElementById('form-error');
  const btn = form.querySelector('button[type=submit]');

  document.getElementById('show-pw').addEventListener('change', (e) => {
    form.querySelectorAll('input[data-pw]').forEach((i) => { i.type = e.target.checked ? 'text' : 'password'; });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.hidden = true;
    const f = new FormData(form);
    const label = btn.textContent;

    try {
      if (page === 'signup') {
        if (f.get('password') !== f.get('confirm')) throw new Error('The two passwords do not match.');
        if (!f.get('age')) throw new Error('You must confirm that you are 18 or older.');
        if (!f.get('terms')) throw new Error('Please agree to the terms to continue.');
      }
      btn.disabled = true;
      btn.textContent = 'Please wait...';
      if (page === 'login') {
        await App.api('/auth/login', 'POST', { identifier: f.get('identifier'), password: f.get('password') });
      } else {
        await App.api('/auth/signup', 'POST', {
          username: f.get('username'),
          email: f.get('email'),
          password: f.get('password'),
          ageConfirm: true,
        });
      }
      location.href = next;
    } catch (ex) {
      err.textContent = ex.message;
      err.hidden = false;
      btn.disabled = false;
      btn.textContent = label;
    }
  });
});
