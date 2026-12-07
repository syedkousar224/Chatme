App.ready.then(async (me) => {
  const { h, api } = App;
  const root = document.getElementById('post-root');

  FeedSide.left(document.getElementById('left-col'), me);
  FeedSide.right(document.getElementById('right-col'), me);

  const id = location.pathname.split('/').filter(Boolean).pop();
  try {
    const d = await api('/feed/' + encodeURIComponent(id));
    document.title = 'Post by @' + d.post.author.username + ' · Chatme';
    root.replaceChildren(PostCard.render(d.post, {
      me,
      detail: true,
      onRemove: () => { location.href = '/feed'; },
    }));
  } catch (e) {
    root.replaceChildren(h('div', { class: 'empty-note' },
      h('p', null, 'This post could not be found. It may have been deleted.'),
      h('a', { class: 'btn btn-primary btn-sm', href: '/feed' }, 'Back to feed')));
  }
});
