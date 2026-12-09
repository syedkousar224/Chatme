const router = require('express').Router();
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware');
const User = require('../models/User');
const Friendship = require('../models/Friendship');
const Message = require('../models/Message');
const Report = require('../models/Report');
const Post = require('../models/Post');
const Follow = require('../models/Follow');
const { notify } = require('../notify');
const { pairKey, wrap, escapeRegex, currentStreak } = require('../util');
const { badgesFor } = require('../streak');
const { requestFriend } = require('../friendService');

router.use(requireAuth);

const REASONS = ['harassment', 'sexual', 'minor', 'hate', 'spam', 'other'];
const room = (id) => 'user:' + id;
const card = (u) => ({ id: String(u._id), username: u.username, avatarColor: u.avatarColor, avatarIcon: u.avatarIcon || '', bio: u.bio || '' });

function isOnline(io, id) {
  const r = io.sockets.adapter.rooms.get(room(id));
  return !!(r && r.size);
}

function validUserId(req, res) {
  if (!mongoose.isValidObjectId(req.params.userId)) {
    res.status(400).json({ error: 'Bad id.' });
    return false;
  }
  return true;
}

const acceptedWith = (me, other) => Friendship.findOne({ pair: pairKey(me, other), status: 'accepted' });

// Ends a friendship: the other person can no longer send requests, messages are deleted.
async function endFriendship(req, fr, meId) {
  const otherId = String(fr.from) === meId ? String(fr.to) : String(fr.from);
  fr.from = otherId;
  fr.to = meId;
  fr.status = 'declined';
  await fr.save();
  await Message.deleteMany({ pair: fr.pair });
  req.app.get('io').to(room(meId)).to(room(otherId)).emit('friends-changed');
}

// Friends, incoming requests, outgoing requests
router.get(
  '/',
  wrap(async (req, res) => {
    const me = req.user._id;
    const io = req.app.get('io');
    const rels = await Friendship.find({
      $or: [{ from: me }, { to: me }],
      status: { $in: ['pending', 'accepted'] },
    }).lean();

    const otherOf = (r) => (String(r.from) === String(me) ? r.to : r.from);
    const users = await User.find({ _id: { $in: rels.map(otherOf) }, banned: false })
      .select('username avatarColor avatarIcon bio')
      .lean();
    const byId = new Map(users.map((u) => [String(u._id), u]));

    const unread = await Message.aggregate([
      { $match: { to: me, read: false } },
      { $group: { _id: '$from', n: { $sum: 1 } } },
    ]);
    const unreadBy = new Map(unread.map((x) => [String(x._id), x.n]));

    const friends = [];
    const incoming = [];
    const outgoing = [];
    for (const r of rels) {
      const u = byId.get(String(otherOf(r)));
      if (!u) continue;
      if (r.status === 'accepted') {
        friends.push({ ...card(u), online: isOnline(io, u._id), unread: unreadBy.get(String(u._id)) || 0 });
      } else if (String(r.to) === String(me)) {
        incoming.push({ requestId: String(r._id), user: card(u) });
      } else {
        outgoing.push({ requestId: String(r._id), user: card(u) });
      }
    }
    friends.sort((a, b) => Number(b.online) - Number(a.online) || a.username.localeCompare(b.username));
    res.json({ friends, incoming, outgoing });
  })
);

router.post(
  '/requests/:id/accept',
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Bad id.' });
    const fr = await Friendship.findOne({ _id: req.params.id, to: req.user._id, status: 'pending' });
    if (!fr) return res.status(404).json({ error: 'Request not found.' });
    fr.status = 'accepted';
    await fr.save();
    const io = req.app.get('io');
    io.to(room(fr.from)).to(room(fr.to)).emit('friends-changed');
    io.to(room(fr.from)).emit('friend-accepted', { user: card(req.user) });
    notify(io, { user: fr.from, actor: req.user._id, type: 'friend_accepted' });
    res.json({ ok: true });
  })
);

router.post(
  '/requests/:id/decline',
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Bad id.' });
    const fr = await Friendship.findOne({ _id: req.params.id, to: req.user._id, status: 'pending' });
    if (!fr) return res.status(404).json({ error: 'Request not found.' });
    fr.status = 'declined'; // the sender stays blocked from asking again; they are not told
    await fr.save();
    req.app.get('io').to(room(fr.to)).emit('friends-changed');
    res.json({ ok: true });
  })
);

// Cancel a request you sent
router.delete(
  '/requests/:id',
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Bad id.' });
    const fr = await Friendship.findOneAndDelete({ _id: req.params.id, from: req.user._id, status: 'pending' });
    if (!fr) return res.status(404).json({ error: 'Request not found.' });
    req.app.get('io').to(room(fr.from)).to(room(fr.to)).emit('friends-changed');
    res.json({ ok: true });
  })
);

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const asUser = (u) => ({ id: String(u._id), username: u.username, color: u.avatarColor, icon: u.avatarIcon || '', bio: u.bio || '' });

// How the logged-in user relates to another person
function relationOf(meId, fr) {
  if (!fr) return 'none';
  if (fr.status === 'accepted') return 'friends';
  if (fr.status === 'pending') return String(fr.to) === String(meId) ? 'incoming' : 'requested';
  // declined or removed: the one who declined may ask again, the other sees "requested"
  return String(fr.to) === String(meId) ? 'none' : 'requested';
}

// Badge numbers for the header
router.get(
  '/summary',
  wrap(async (req, res) => {
    const [requests, unread] = await Promise.all([
      Friendship.countDocuments({ to: req.user._id, status: 'pending' }),
      Message.countDocuments({ to: req.user._id, read: false }),
    ]);
    res.json({ requests, unread });
  })
);

// Find people by the start of their username
router.get(
  '/search',
  wrap(async (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase().replace(/^@/, '').slice(0, 20);
    if (q.length < 2 || !/^[a-z0-9_]+$/.test(q)) return res.json({ users: [] });

    const users = await User.find({
      username: new RegExp('^' + escapeRegex(q)),
      banned: false,
      _id: { $ne: req.user._id },
      'settings.searchable': { $ne: false },
    })
      .sort({ username: 1 })
      .limit(10)
      .select('username avatarColor avatarIcon bio')
      .lean();

    const rows = await Friendship.find({ pair: { $in: users.map((u) => pairKey(req.user._id, u._id)) } }).lean();
    const byPair = new Map(rows.map((r) => [r.pair, r]));
    res.json({
      users: users.map((u) => ({ ...card(u), relation: relationOf(req.user._id, byPair.get(pairKey(req.user._id, u._id))) })),
    });
  })
);

// Public profile of a member
router.get(
  '/profile/:username',
  wrap(async (req, res) => {
    const name = String(req.params.username || '').toLowerCase();
    if (!USERNAME_RE.test(name)) return res.status(404).json({ error: 'User not found.' });
    const u = await User.findOne({ username: name, banned: false })
      .select('username avatarColor avatarIcon bio interests createdAt settings official stats streak')
      .lean();
    if (!u) return res.status(404).json({ error: 'User not found.' });

    let relation = 'self';
    if (String(u._id) !== String(req.user._id)) {
      const fr = await Friendship.findOne({ pair: pairKey(req.user._id, u._id) }).lean();
      if (u.settings && u.settings.searchable === false && !fr) return res.status(404).json({ error: 'User not found.' });
      relation = relationOf(req.user._id, fr);
    }
    const [followers, following, posts, isFollowing] = await Promise.all([
      Follow.countDocuments({ following: u._id }),
      Follow.countDocuments({ follower: u._id }),
      Post.countDocuments({ author: u._id }),
      relation === 'self' ? false : Follow.exists({ follower: req.user._id, following: u._id }).then(Boolean),
    ]);
    res.json({
      user: { ...card(u), official: !!u.official, interests: u.interests || [], createdAt: u.createdAt },
      badges: await badgesFor(u),
      streak: currentStreak(u),
      relation,
      counts: { followers, following, posts },
      isFollowing,
    });
  })
);

// Send a friend request. The other person does not need to be online: it waits for them.
router.post(
  '/request',
  wrap(async (req, res) => {
    const id = String((req.body || {}).userId || '');
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: 'Bad id.' });
    if (id === String(req.user._id)) return res.status(400).json({ error: 'You cannot add yourself.' });

    const target = await User.findOne({ _id: id, banned: false }).select('username avatarColor avatarIcon bio settings').lean();
    if (!target) return res.status(404).json({ error: 'User not found.' });

    const existing = await Friendship.findOne({ pair: pairKey(req.user._id, id) }).lean();
    if (!existing) {
      if (target.settings && target.settings.searchable === false) return res.status(404).json({ error: 'User not found.' });
      const pending = await Friendship.countDocuments({ from: req.user._id, status: 'pending' });
      if (pending >= 50) {
        return res.status(429).json({ error: 'You have too many pending requests. Wait for replies or cancel some first.' });
      }
    }
    const status = await requestFriend(req.app.get('io'), asUser(req.user), asUser(target));
    res.json({ ok: true, status });
  })
);

router.get(
  '/:userId/messages',
  wrap(async (req, res) => {
    if (!validUserId(req, res)) return;
    const fr = await acceptedWith(String(req.user._id), req.params.userId);
    if (!fr) return res.status(404).json({ error: 'You are not friends with this person.' });
    const rows = await Message.find({ pair: fr.pair }).sort({ createdAt: -1 }).limit(100).lean();
    rows.reverse();
    await Message.updateMany({ pair: fr.pair, to: req.user._id, read: false }, { read: true });
    res.json({
      messages: rows.map((m) => ({ id: String(m._id), from: String(m.from), text: m.text, at: m.createdAt })),
    });
  })
);

router.post(
  '/:userId/read',
  wrap(async (req, res) => {
    if (!validUserId(req, res)) return;
    const fr = await acceptedWith(String(req.user._id), req.params.userId);
    if (fr) await Message.updateMany({ pair: fr.pair, to: req.user._id, read: false }, { read: true });
    res.json({ ok: true });
  })
);

router.post(
  '/:userId/report',
  wrap(async (req, res) => {
    if (!validUserId(req, res)) return;
    const meId = String(req.user._id);
    const fr = await acceptedWith(meId, req.params.userId);
    if (!fr) return res.status(404).json({ error: 'You are not friends with this person.' });

    const other = await User.findById(req.params.userId).select('username').lean();
    const otherName = other ? other.username : 'unknown';
    const b = req.body || {};
    const reason = REASONS.includes(b.reason) ? b.reason : 'other';
    const details = String(b.details || '').slice(0, 300);

    const rows = await Message.find({ pair: fr.pair }).sort({ createdAt: -1 }).limit(20).lean();
    rows.reverse();
    await Report.create({
      reporter: { userId: req.user._id, name: req.user.username },
      reported: { userId: req.params.userId, name: otherName },
      reason,
      details,
      transcript: rows.map((m) => ({
        from: String(m.from) === meId ? req.user.username : otherName,
        text: m.text,
        at: m.createdAt,
      })),
    });
    await endFriendship(req, fr, meId);
    res.json({ ok: true });
  })
);

router.delete(
  '/:userId',
  wrap(async (req, res) => {
    if (!validUserId(req, res)) return;
    const meId = String(req.user._id);
    const fr = await acceptedWith(meId, req.params.userId);
    if (!fr) return res.status(404).json({ error: 'You are not friends with this person.' });
    await endFriendship(req, fr, meId);
    res.json({ ok: true });
  })
);

module.exports = router;
