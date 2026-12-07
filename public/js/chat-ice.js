// Icebreaker suggestions for the chat page. Clicking one fills the message box.
(function () {
  const ideas = [
    'Hi! What is the best thing that happened to you this week?',
    'If you could travel anywhere tomorrow, where would you go?',
    'What song have you had on repeat lately?',
    'Tell me one unusual fact about you.',
    'Coffee, tea or something else?',
  ];
  const list = document.getElementById('ice-list');
  const box = document.getElementById('msg');
  if (!list || !box) return;
  ideas.forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ice';
    b.textContent = t;
    b.addEventListener('click', () => {
      if (box.disabled) return;
      box.value = t;
      box.focus();
      box.dispatchEvent(new Event('input'));
    });
    list.appendChild(b);
  });
})();
