const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Ban = require('../models/Ban');
const { setAuthCookie, publicUser, hashIp, wrap } = require('../util');

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post(
  '/signup',
  wrap(async (req, res) => {
    const body = req.body || {};
    const username = String(body.username || '').trim().toLowerCase();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (body.ageConfirm !== true) return res.status(400).json({ error: 'You must confirm that you are 18 or older.' });
    if (!USERNAME_RE.test(username))
      return res.status(400).json({ error: 'Username must be 3 to 20 characters: letters, numbers or underscore.' });
    if (!EMAIL_RE.test(email) || email.length > 120) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (password.length < 8 || password.length > 72)
      return res.status(400).json({ error: 'Password must be 8 to 72 characters.' });

    if (['chatme', 'chatme_official', 'admin', 'administrator', 'support', 'moderator', 'staff', 'official'].includes(username))
      return res.status(400).json({ error: 'That username is reserved. Please choose another.' });

    if (await Ban.exists({ ipHash: hashIp(req.ip) }))
      return res.status(403).json({ error: 'Sign-ups from this connection are temporarily blocked.' });

    if (await User.findOne({ $or: [{ username }, { email }] }))
      return res.status(409).json({ error: 'That username or email is already taken.' });

    const isAdmin = process.env.ADMIN_EMAIL && email === String(process.env.ADMIN_EMAIL).trim().toLowerCase();
    try {
      const user = await User.create({
        username,
        email,
        passwordHash: await bcrypt.hash(password, 11),
        role: isAdmin ? 'admin' : 'user',
        ageConfirmedAt: new Date(),
      });
      setAuthCookie(res, user);
      res.status(201).json({ user: publicUser(user) });
    } catch (err) {
      if (err && err.code === 11000) return res.status(409).json({ error: 'That username or email is already taken.' });
      throw err;
    }
  })
);

router.post(
  '/login',
  wrap(async (req, res) => {
    const body = req.body || {};
    const identifier = String(body.identifier || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!identifier || !password) return res.status(400).json({ error: 'Enter your username or email and password.' });

    const user = await User.findOne({ $or: [{ username: identifier }, { email: identifier }] });
    const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!ok) return res.status(401).json({ error: 'Wrong username/email or password.' });
    if (user.banned) return res.status(403).json({ error: 'This account has been suspended.' });

    setAuthCookie(res, user);
    res.json({ user: publicUser(user) });
  })
);

router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

module.exports = router;
