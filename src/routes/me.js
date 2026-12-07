const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { requireAuth } = require('../middleware');
const { publicUser, COLORS, ICON_KEYS, wrap } = require('../util');

router.use(requireAuth);

router.patch(
  '/profile',
  wrap(async (req, res) => {
    const u = req.user;
    const b = req.body || {};
    if (typeof b.bio === 'string') u.bio = b.bio.trim().slice(0, 160);
    if (COLORS.includes(b.avatarColor)) u.avatarColor = b.avatarColor;
    if (typeof b.avatarIcon === 'string' && (b.avatarIcon === '' || ICON_KEYS.includes(b.avatarIcon))) u.avatarIcon = b.avatarIcon;
    if (Array.isArray(b.interests)) {
      u.interests = [
        ...new Set(b.interests.map((s) => String(s).trim().toLowerCase().slice(0, 24)).filter(Boolean)),
      ].slice(0, 5);
    }
    await u.save();
    res.json({ user: publicUser(u) });
  })
);

router.patch(
  '/settings',
  wrap(async (req, res) => {
    const u = req.user;
    const b = req.body || {};
    if (['system', 'light', 'dark'].includes(b.theme)) u.set('settings.theme', b.theme);
    for (const key of ['sound', 'showTyping', 'enterToSend', 'shareProfile', 'searchable']) {
      if (typeof b[key] === 'boolean') u.set('settings.' + key, b[key]);
    }
    await u.save();
    res.json({ user: publicUser(u) });
  })
);

router.post(
  '/password',
  wrap(async (req, res) => {
    const current = String((req.body || {}).current || '');
    const next = String((req.body || {}).next || '');
    if (!(await bcrypt.compare(current, req.user.passwordHash)))
      return res.status(400).json({ error: 'Your current password is wrong.' });
    if (next.length < 8 || next.length > 72) return res.status(400).json({ error: 'New password must be 8 to 72 characters.' });
    req.user.passwordHash = await bcrypt.hash(next, 11);
    await req.user.save();
    res.json({ ok: true });
  })
);

router.delete(
  '/',
  wrap(async (req, res) => {
    const password = String((req.body || {}).password || '');
    if (!(await bcrypt.compare(password, req.user.passwordHash)))
      return res.status(400).json({ error: 'Wrong password.' });
    const id = req.user._id;
    const Friendship = require('../models/Friendship');
    const Message = require('../models/Message');
    await Friendship.deleteMany({ $or: [{ from: id }, { to: id }] });
    await Message.deleteMany({ $or: [{ from: id }, { to: id }] });
    await require('../cleanup').deleteUserData(id);
    await req.user.deleteOne();
    res.clearCookie('token');
    const sockets = req.app.get('sockets');
    if (sockets) sockets.kick({ userId: id });
    res.json({ ok: true });
  })
);

module.exports = router;
