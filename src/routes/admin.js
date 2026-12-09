const router = require('express').Router();
const mongoose = require('mongoose');
const { requireAdmin } = require('../middleware');
const User = require('../models/User');
const Report = require('../models/Report');
const Ban = require('../models/Ban');
const Contact = require('../models/Contact');
const { wrap, escapeRegex, hashIp } = require('../util');

router.use(requireAdmin);

router.get(
  '/overview',
  wrap(async (req, res) => {
    const [users, openReports, unreadContacts, bans] = await Promise.all([
      User.countDocuments(),
      Report.countDocuments({ status: 'open' }),
      Contact.countDocuments({ handled: false }),
      Ban.countDocuments(),
    ]);
    res.json({ users, openReports, unreadContacts, bans, online: req.app.get('io').engine.clientsCount });
  })
);

router.get(
  '/reports',
  wrap(async (req, res) => {
    const filter = req.query.status === 'all' ? {} : { status: 'open' };
    const reports = await Report.find(filter).sort({ createdAt: -1 }).limit(50).lean();
    res.json({ reports });
  })
);

router.post(
  '/reports/:id/resolve',
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Bad id.' });
    const report = await Report.findById(req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found.' });

    if ((req.body || {}).action === 'ban') {
      const { userId, ipHash } = report.reported;
      if (userId) {
        await User.updateOne({ _id: userId, role: { $ne: 'admin' } }, { banned: true, banReason: 'Report: ' + report.reason });
      }
      if (ipHash) {
        await Ban.updateOne({ ipHash }, { $setOnInsert: { ipHash, reason: report.reason } }, { upsert: true });
      }
      req.app.get('sockets').kick({ userId, ipHash });
      report.status = 'actioned';
    } else {
      report.status = 'dismissed';
    }
    await report.save();
    res.json({ ok: true });
  })
);

router.get(
  '/users',
  wrap(async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 40);
    const filter = q
      ? { $or: [{ username: new RegExp(escapeRegex(q), 'i') }, { email: new RegExp(escapeRegex(q), 'i') }] }
      : {};
    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .limit(30)
      .select('username email role banned createdAt stats')
      .lean();
    res.json({ users });
  })
);

router.post(
  '/users/:id/ban',
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Bad id.' });
    const u = await User.findById(req.params.id);
    if (!u) return res.status(404).json({ error: 'User not found.' });
    if (u.role === 'admin') return res.status(400).json({ error: 'Admins cannot be banned.' });
    u.banned = !!(req.body || {}).banned;
    u.banReason = u.banned ? 'Banned by admin' : '';
    await u.save();
    if (u.banned) req.app.get('sockets').kick({ userId: u._id });
    res.json({ ok: true });
  })
);

router.get(
  '/bans',
  wrap(async (req, res) => {
    const mine = hashIp(req.ip);
    const bans = await Ban.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json({
      bans: bans.map((b) => ({
        id: String(b._id),
        reason: b.reason || '',
        createdAt: b.createdAt,
        expiresAt: new Date(new Date(b.createdAt).getTime() + 7 * 864e5),
        code: b.ipHash.slice(0, 8),
        mine: b.ipHash === mine,
      })),
    });
  })
);

router.delete(
  '/bans/:id',
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Bad id.' });
    await Ban.deleteOne({ _id: req.params.id });
    res.json({ ok: true });
  })
);

router.get(
  '/contacts',
  wrap(async (req, res) => {
    const contacts = await Contact.find().sort({ handled: 1, createdAt: -1 }).limit(50).lean();
    res.json({ contacts });
  })
);

router.post(
  '/contacts/:id/handled',
  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Bad id.' });
    await Contact.updateOne({ _id: req.params.id }, { handled: true });
    res.json({ ok: true });
  })
);

module.exports = router;
