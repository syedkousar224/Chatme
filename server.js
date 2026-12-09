require('dotenv').config();
const path = require('path');
const http = require('http');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

const { attachUser } = require('./src/middleware');
const { publicUser } = require('./src/util');
const setupSockets = require('./src/sockets');
const { touchStreak } = require('./src/streak');
const { startDailyPrompt } = require('./src/official');

for (const key of ['MONGODB_URI', 'JWT_SECRET']) {
  if (!process.env[key]) {
    console.error(`Missing environment variable: ${key}. Add it in Render (Environment tab) or in a local .env file.`);
    process.exit(1);
  }
}

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
const io = new Server(server);
app.set('io', io);

app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'", 'ws:', 'wss:'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
  })
);
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());

// ---- API ----
app.use('/api', attachUser);
app.get('/api/session', async (req, res) => {
  if (req.user) await touchStreak(req.user).catch(() => {});
  res.json({ user: req.user ? publicUser(req.user) : null });
});
app.get('/api/online', (req, res) => res.json({ online: io.engine.clientsCount }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again in a few minutes.' },
});
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'You have sent too many messages. Please try again later.' },
});

app.use('/api/auth', authLimiter, require('./src/routes/auth'));
app.use('/api/me', require('./src/routes/me'));
const friendSearchLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many searches. Please wait a minute.' },
});
const friendRequestLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many friend requests. Please try again later.' },
});
app.use('/api/friends/search', friendSearchLimiter);
app.use('/api/friends/request', friendRequestLimiter);
app.use('/api/friends', require('./src/routes/friends'));
app.use('/api/feed', require('./src/routes/feed'));
app.use('/api/notifications', require('./src/routes/notifications'));
app.use('/api/admin', require('./src/routes/admin'));
app.use('/api/contact', contactLimiter, require('./src/routes/contact'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// ---- Pages ----
// ---- Pages: fill in the site address for link previews, plus sitemap and robots ----
const PUBLIC_DIR = path.join(__dirname, 'public');
const pageCache = new Map();
function originOf(req) {
  if (process.env.SITE_URL) return String(process.env.SITE_URL).trim().replace(/\/+$/, '');
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol).split(',')[0].trim() === 'http' ? 'http' : 'https';
  const host = String(req.headers.host || '').replace(/[^a-z0-9.:-]/gi, '');
  return proto + '://' + host;
}
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(
    'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\nDisallow: /settings\nDisallow: /profile\nDisallow: /friends\n\nSitemap: ' + originOf(req) + '/sitemap.xml\n'
  );
});
app.get('/sitemap.xml', (req, res) => {
  const o = originOf(req);
  const pages = ['/', '/chat', '/feed', '/about', '/rules', '/privacy', '/terms', '/contact', '/signup', '/login'];
  res.type('application/xml').send(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      pages.map((p) => '  <url><loc>' + o + p + '</loc></url>').join('\n') + '\n</urlset>\n'
  );
});
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  let p;
  try { p = decodeURIComponent(req.path); } catch (e) { return next(); }
  if (p === '/') p = '/index';
  p = p.replace(/\.html$/, '');
  if (!/^\/[a-z0-9_-]+$/i.test(p)) return next();
  const file = path.join(PUBLIC_DIR, p + '.html');
  let html = pageCache.get(file);
  if (html === undefined) {
    try { html = require('fs').readFileSync(file, 'utf8'); } catch (e) { html = null; }
    pageCache.set(file, html);
  }
  if (html === null) return next();
  res.type('html').send(html.split('{{ORIGIN}}').join(originOf(req)));
});
app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));
app.get('/u/:username', (req, res) => res.sendFile(path.join(__dirname, 'public', 'user.html')));
app.get('/post/:id', (req, res) => res.sendFile(path.join(__dirname, 'public', 'post.html')));
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Bad request.' });
  console.error(err);
  res.status(500).json({ error: 'Server error.' });
});

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    app.set('sockets', setupSockets(io));
    startDailyPrompt();
    const PORT = process.env.PORT || 3000;
    server.listen(PORT, () => console.log(`Chatme running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Could not connect to the database:', err.message);
    process.exit(1);
  });
