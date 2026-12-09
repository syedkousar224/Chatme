// Daily activity streaks (counted in Indian Standard Time) and profile badges.
const User = require('./models/User');
const Post = require('./models/Post');
const Follow = require('./models/Follow');
const Friendship = require('./models/Friendship');
const { dayKey } = require('./util');

const seen = new Map(); // userId -> day we already counted, so most requests cost nothing

async function touchStreak(u) {
  const today = dayKey();
  const id = String(u._id);
  if (seen.get(id) === today) return;
  if (seen.size > 5000) seen.clear();
  seen.set(id, today);

  const last = u.streak && u.streak.last;
  if (last === today) return;
  const yesterday = dayKey(new Date(Date.now() - 864e5));
  const count = last === yesterday ? ((u.streak && u.streak.count) || 0) + 1 : 1;
  const longest = Math.max(count, (u.streak && u.streak.longest) || 0);
  await User.updateOne({ _id: u._id }, { $set: { streak: { count, last: today, longest } } });
  u.streak = { count, last: today, longest };
}

async function badgesFor(u) {
  const [posts, followers, friends] = await Promise.all([
    Post.countDocuments({ author: u._id, kind: { $ne: 'prompt' } }),
    Follow.countDocuments({ following: u._id }),
    Friendship.countDocuments({ status: 'accepted', $or: [{ from: u._id }, { to: u._id }] }),
  ]);
  const st = u.stats || {};
  const longest = (u.streak && u.streak.longest) || 0;
  const list = [];
  const add = (ok, key, label, desc) => { if (ok) list.push({ key, label, desc }); };
  add(u.official, 'official', 'Official', 'The official Chatme account');
  add(u.createdAt && new Date(u.createdAt) < new Date('2027-03-01'), 'founding', 'Founding member', 'Joined during the first months of Chatme');
  add(posts >= 1, 'first_post', 'First post', 'Wrote a post on the feed');
  add(friends >= 1, 'friend', 'Made a friend', 'Has at least one friend');
  add((st.chats || 0) >= 10, 'chatter', 'Regular chatter', 'Had 10 or more chats');
  add((st.messages || 0) >= 200, 'talker', 'Conversationalist', 'Sent 200 or more messages');
  add(followers >= 5, 'rising', 'Rising voice', 'Has 5 or more followers');
  add(longest >= 3, 'streak3', '3-day streak', 'Visited three days in a row');
  add(longest >= 7, 'streak7', '7-day streak', 'Visited seven days in a row');
  add(longest >= 30, 'streak30', '30-day streak', 'Visited thirty days in a row');
  return list;
}

module.exports = { touchStreak, badgesFor };
