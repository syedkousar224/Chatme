const router = require('express').Router();
const { requireAuth } = require('../middleware');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { wrap } = require('../util');

router.use(requireAuth);

const card = (u) => ({ id: String(u._id), username: u.username, avatarColor: u.avatarColor, avatarIcon: u.avatarIcon || '' });

router.get(
  '/count',
  wrap(async (req, res) => {
    const unread = await Notification.countDocuments({ user: req.user._id, read: false });
    res.json({ unread });
  })
);

router.get(
  '/',
  wrap(async (req, res) => {
    const rows = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30).lean();
    const actors = await User.find({ _id: { $in: [...new Set(rows.map((n) => String(n.actor)))] }, banned: false })
      .select('username avatarColor avatarIcon')
      .lean();
    const byId = new Map(actors.map((u) => [String(u._id), u]));
    const notifications = rows
      .filter((n) => byId.has(String(n.actor)))
      .map((n) => ({
        id: String(n._id),
        type: n.type,
        text: n.text,
        read: n.read,
        createdAt: n.createdAt,
        post: n.post ? String(n.post) : null,
        actor: card(byId.get(String(n.actor))),
      }));
    res.json({ notifications });
  })
);

router.post(
  '/read',
  wrap(async (req, res) => {
    await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
    res.json({ ok: true });
  })
);

module.exports = router;
