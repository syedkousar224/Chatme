const router = require('express').Router();
const Contact = require('../models/Contact');
const { wrap } = require('../util');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post(
  '/',
  wrap(async (req, res) => {
    const b = req.body || {};
    const name = String(b.name || '').trim().slice(0, 60);
    const email = String(b.email || '').trim().slice(0, 120);
    const message = String(b.message || '').trim().slice(0, 1000);
    if (!name) return res.status(400).json({ error: 'Please enter your name.' });
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (message.length < 10) return res.status(400).json({ error: 'Please write at least a sentence.' });
    await Contact.create({ name, email, message });
    res.status(201).json({ ok: true });
  })
);

module.exports = router;
