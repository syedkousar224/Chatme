App.ready.then((user) => {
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
});
