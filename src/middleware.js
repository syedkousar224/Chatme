const jwt = require('jsonwebtoken');
const User = require('./models/User');

// Loads the logged-in user (if any) from the login cookie.
async function attachUser(req, res, next) {
  req.user = null;
  const token = req.cookies && req.cookies.token;
  if (token) {
    try {
      const { id } = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(id);
      if (user && !user.banned) req.user = user;
    } catch (e) {
      // invalid or expired token: treat as logged out
    }
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please log in.' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Not allowed.' });
  next();
}

module.exports = { attachUser, requireAuth, requireAdmin };
