// "Chatme Bot": a simple, clearly labelled automated chat partner.
// It only runs when a person asks for it while nobody else is online. It never pretends to be human.

const BOT = {
  name: 'Chatme Bot',
  color: '#0d9488',
  icon: 'chat',
  bio: 'Automated bot, not a real person',
  member: false,
  bot: true,
};

const OPENING =
  "Hi! I'm Chatme Bot, an automated program and not a real person. Nobody else is online right now, so I'll keep you company. " +
  'Press Next whenever you want to look for a real person.';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Each rule: words to look for, and possible replies.
const RULES = [
  { re: /\b(bye|goodbye|see you|gtg|good night|gn)\b/, say: ['Bye! Come back any time. Real people tend to show up in the evening.', 'Take care! Press Next to look for a real person before you go.'] },
  { re: /\b(are you|r u|you a)\b.*\b(real|human|bot|robot|person|ai)\b|\b(real|human|bot)\??$/, say: ["I'm a bot. An automated program, not a human. Press Next if you'd like to find a real person.", 'Not a human, I am Chatme Bot, a simple automated program. Real people are on the way, hopefully!'] },
  { re: /\b(hi|hello|hey|hii+|salam|assalam|namaste|yo|sup)\b/, say: ['Hello! How is your day going?', 'Hey there! What would you like to talk about?', 'Hi! Tell me something interesting about your day.'] },
  { re: /\b(how are you|how r u|how do you do|hows it going|how's it going)\b/, say: ["I'm a program, so I'm always fine. How are you doing?", 'Running smoothly! And you?'] },
  { re: /\b(your name|who are you|what are you)\b/, say: ["I'm Chatme Bot. I keep people company when the site is quiet.", "Just a small bot that lives on Chatme. What's your favourite thing to do?"] },
  { re: /\b(age|how old)\b/, say: ["I'm a bot, so I don't have an age. How old do you feel today?"] },
  { re: /\b(where are you from|where do you live|from where)\b/, say: ['I live on a server somewhere. Where are you from?'] },
  { re: /\b(cricket|ipl|match|kohli|dhoni|bumrah|t20|football|soccer|messi|ronaldo)\b/, say: ['Sports talk! Who is your favourite player, and why?', 'Do you play yourself or only watch?'] },
  { re: /\b(music|song|songs|singer|playlist|album|listen)\b/, say: ['What song have you had on repeat lately?', 'Do you prefer old songs or new ones?'] },
  { re: /\b(movie|movies|film|series|show|netflix|anime|drama)\b/, say: ['What is the last thing you watched that you really enjoyed?', 'Movie or series: which do you pick?'] },
  { re: /\b(study|exam|exams|college|university|school|class|homework|assignment|zoology|science)\b/, say: ['Studying can be tough. What subject do you enjoy the most?', 'Any tips for staying focused while studying? I would love to hear yours.'] },
  { re: /\b(game|games|gaming|pubg|bgmi|minecraft|valorant|ludo|chess)\b/, say: ['Which game could you play for hours?', 'Do you prefer playing alone or with friends?'] },
  { re: /\b(food|eat|hungry|biryani|pizza|chai|tea|coffee|cook|cooking|lunch|dinner)\b/, say: ['Food is always a good topic. What is your favourite dish?', 'Chai or coffee?'] },
  { re: /\b(book|books|read|reading|novel|poem|poetry|story)\b/, say: ['What is the best book you have read so far?', 'Do you prefer stories or real-life books?'] },
  { re: /\b(bored|boring|lonely|sad|tired)\b/, say: ["Sorry to hear that. Want to tell me what's going on? I'm happy to listen, though I'm only a bot.", 'That happens to everyone. What usually cheers you up?'] },
  { re: /\b(thanks|thank you|thx|shukriya)\b/, say: ["You're welcome!", 'Anytime!'] },
  { re: /\b(joke|funny|laugh)\b/, say: ['Why did the computer go to the doctor? It caught a virus!', 'I told my computer I needed a break. Now it keeps sending me Kit-Kat ads.'] },
  { re: /\b(what can you do|help)\b/, say: ["Not much, I'm a simple bot: I can chat a little while you wait for a real person. Press Next to look for someone."] },
];

const FALLBACKS = [
  'Interesting! Tell me more.',
  "I see. What do you enjoy doing in your free time?",
  'Nice. If you could visit any place tomorrow, where would you go?',
  "That's a good point. What made you think of it?",
  'Haha, okay! What is something you are looking forward to this week?',
  'Hmm, tell me about something you learned recently.',
];

function reply(text) {
  const t = String(text || '').toLowerCase();
  for (const r of RULES) if (r.re.test(t)) return pick(r.say);
  return pick(FALLBACKS);
}

module.exports = { BOT, OPENING, reply };
