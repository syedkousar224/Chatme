// The official "chatme" account and its Question of the day.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Post = require('./models/Post');
const { dayKey } = require('./util');

const PROMPTS = [
  "What's one small thing that made you smile this week?",
  'If you could learn any skill overnight, what would it be?',
  'What is the best piece of advice you have ever received?',
  'Which song never gets old for you?',
  'What is your favourite food that people often overlook?',
  'Which book, poem or story changed how you think?',
  'What is one place in your city every visitor should see?',
  'What is something you are proud of that nobody knows about?',
  'Chai, coffee or something else? Defend your choice.',
  'What is a movie you can watch again and again?',
  'What did you want to be when you were ten years old?',
  'What is the most useful thing you learned in college or school?',
  'If you could have dinner with anyone, who would it be and why?',
  'What is a habit that improved your life?',
  'What is the kindest thing a stranger has done for you?',
  'Which season do you love the most, and why?',
  'What is something you are looking forward to?',
  'Describe your perfect weekend in one sentence.',
  'What is a hobby you would love to try?',
  'What is the funniest thing that happened to you recently?',
  'Which subject would you teach if you were a teacher for a day?',
  'What is your favourite childhood memory?',
  'What is one thing you wish people understood about your hometown?',
  'What game could you play for hours?',
  'If you could travel anywhere tomorrow, where would you go?',
  'What is a small act of kindness you could do today?',
  'What is your go-to comfort show or movie?',
  'What is something you changed your mind about this year?',
  'Which animal do you feel most like today, and why?',
  'What is a word or phrase from your language that has no good translation?',
  'What do you do when you cannot sleep?',
  'What is the best meal you have ever had?',
  'Which festival or tradition do you enjoy the most?',
  'What is one goal you want to reach before the year ends?',
  'Who is someone you look up to, and why?',
  'What is your favourite thing about the place you live?',
  'What is a skill you have that surprises people?',
  'Mountains, beaches or forests? Pick one.',
  'What is the best way to spend a rainy day?',
  'What is one thing you are grateful for today?',
];

async function ensureOfficial() {
  const found = await User.findOne({ official: true });
  if (found) return found;
  const username = (await User.exists({ username: 'chatme' })) ? 'chatme_official' : 'chatme';
  try {
    return await User.create({
      username,
      email: username + '@official.chatme.invalid',
      // Random password nobody knows: this account cannot be logged into.
      passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10),
      bio: 'Official Chatme account. A new question every day.',
      avatarColor: '#0d9488',
      avatarIcon: 'chat',
      official: true,
      settings: { searchable: true },
      ageConfirmedAt: new Date(),
    });
  } catch (e) {
    const again = await User.findOne({ official: true });
    if (again) return again;
    throw e;
  }
}

async function ensureDailyPrompt() {
  try {
    const official = await ensureOfficial();
    const day = dayKey();
    const n = Math.floor((Date.now() + 5.5 * 3600e3) / 864e5);
    const text = 'Question of the day: ' + PROMPTS[n % PROMPTS.length];
    await Post.updateOne(
      { kind: 'prompt', day },
      { $setOnInsert: { author: official._id, text, kind: 'prompt', day, createdAt: new Date() } },
      { upsert: true }
    );
  } catch (e) {
    if (!(e && e.code === 11000)) console.error('Daily prompt failed:', e.message);
  }
}

function startDailyPrompt() {
  ensureDailyPrompt();
  setInterval(ensureDailyPrompt, 30 * 60 * 1000).unref();
}

module.exports = { ensureOfficial, ensureDailyPrompt, startDailyPrompt, PROMPTS };
