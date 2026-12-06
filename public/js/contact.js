App.ready.then((user) => {
  const $ = (id) => document.getElementById(id);
  if (user) { $('name').value = user.username; $('email').value = user.email; }

  $('contact-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('form-error').hidden = true;
    $('form-ok').hidden = true;
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      await App.api('/contact', 'POST', { name: $('name').value, email: $('email').value, message: $('message').value });
      $('message').value = '';
      $('form-ok').hidden = false;
    } catch (ex) {
      $('form-error').textContent = ex.message;
      $('form-error').hidden = false;
    }
    btn.disabled = false;
  });
});
