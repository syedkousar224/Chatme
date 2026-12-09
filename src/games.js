// Conversation games for the random chat. One person taps "Play a game", both people see the same card.
const WOULD_YOU_RATHER = [
  'Would you rather always be ten minutes early or always be ten minutes late?',
  'Would you rather live by the mountains or by the sea?',
  'Would you rather be able to speak every language or play every instrument?',
  'Would you rather never use your phone again or never watch another video?',
  'Would you rather have summer all year or winter all year?',
  'Would you rather eat your favourite dish every day or never eat it again?',
  'Would you rather know how you die or when you die?',
  'Would you rather travel into the past or into the future?',
  'Would you rather have a pet dragon or a pet robot?',
  'Would you rather give up music or give up movies?',
  'Would you rather be famous or be rich but unknown?',
  'Would you rather lose all your photos or lose all your messages?',
  'Would you rather have no homework forever or no exams forever?',
  'Would you rather read minds or become invisible?',
  'Would you rather live in a big city or a quiet village?',
  'Would you rather always have to sing instead of talk or dance instead of walk?',
  'Would you rather have an extra hour every day or an extra day every week?',
  'Would you rather be great at cricket or great at chess?',
  'Would you rather have free tea for life or free books for life?',
  'Would you rather wake up early every day or stay up late every day?',
];
const THIS_OR_THAT = [
  'Tea or coffee?', 'Sunrise or sunset?', 'Rain or snow?', 'Books or movies?', 'Cats or dogs?', 'Biryani or pizza?',
  'Early morning or late night?', 'Text or call?', 'Mountains or beach?', 'Sweet or salty?', 'Cricket or football?',
  'Old songs or new songs?', 'Summer or winter?', 'Cooking or ordering in?', 'Window seat or aisle seat?',
  'Walking or cycling?', 'Pen or keyboard?', 'City life or village life?', 'Comedy or thriller?', 'Chocolate or ice cream?',
];
const FIXED = {
  truths: 'Two truths and a lie: each of you writes three statements about yourself, two true and one false. Take turns guessing the lie.',
  twenty: '20 questions: one of you secretly picks an animal, place or object. The other can ask up to 20 yes or no questions to guess it.',
  story: 'One-word story: take turns adding one word at a time to build a story. Start with "Once".',
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const TITLES = { wyr: 'Would you rather', thisthat: 'This or that', truths: 'Two truths and a lie', twenty: '20 questions', story: 'One-word story' };

function make(type) {
  if (type === 'wyr') return { type, title: TITLES.wyr, text: pick(WOULD_YOU_RATHER) };
  if (type === 'thisthat') return { type, title: TITLES.thisthat, text: pick(THIS_OR_THAT) };
  if (FIXED[type]) return { type, title: TITLES[type], text: FIXED[type] };
  return null;
}

module.exports = { make };
