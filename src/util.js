const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const COLORS = ['#0d9488', '#2563eb', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#4b5563', '#16a34a'];

// Profile pictures a member can choose instead of the first letter. Keep in sync with public/js/common.js.
const ICON_KEYS = ['circle', 'square', 'triangle', 'diamond', 'star', 'heart', 'hexagon', 'pentagon', 'plus', 'moon',
  'sun', 'bolt', 'cloud', 'leaf', 'drop', 'flame', 'note', 'smile', 'target', 'chat',
  'crown', 'shield', 'bookmark', 'gem', 'cat', 'mountain', 'flower', 'cursor', 'waves', 'ghost'];

function hashIp(ip) {
  return crypto
    .createHash('sha256')
    .update((process.env.IP_SALT || 'chatme') + String(ip || ''))
    .digest('hex')
    .slice(0, 32);
}

function ipFromSocket(socket) {
  const fwd = socket.handshake.headers['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim();
  return socket.handshake.address;
}

function setAuthCookie(res, user) {
  const token = jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, { expiresIn: '30d' });
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: !!(res.req && res.req.secure),
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

// Today's date in Indian Standard Time, as YYYY-MM-DD.
function dayKey(date) {
  return new Date((date || new Date()).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
}

// Current streak: only counts if the last visit was today or yesterday.
function currentStreak(u) {
  const s = u.streak || {};
  const ok = s.last === dayKey() || s.last === dayKey(new Date(Date.now() - 864e5));
  return { count: ok ? s.count || 0 : 0, longest: s.longest || 0 };
}

function publicUser(u) {
  const s = u.settings || {};
  const st = u.stats || {};
  return {
    id: String(u._id),
    username: u.username,
    email: u.email,
    bio: u.bio,
    avatarColor: u.avatarColor,
    avatarIcon: u.avatarIcon || '',
    interests: u.interests || [],
    role: u.role,
    createdAt: u.createdAt,
    settings: {
      theme: s.theme || 'system',
      sound: s.sound !== false,
      showTyping: s.showTyping !== false,
      enterToSend: s.enterToSend !== false,
      shareProfile: !!s.shareProfile,
      searchable: s.searchable !== false,
    },
    stats: { chats: st.chats || 0, messages: st.messages || 0 },
    streak: currentStreak(u),
  };
}

// Wraps async route handlers so errors become a clean 500 response.
const wrap = (fn) => (req, res) =>
  Promise.resolve(fn(req, res)).catch((err) => {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Same key for both users of a pair, whichever order the ids come in.
const pairKey = (a, b) => [String(a), String(b)].sort().join('_');

module.exports = { dayKey, currentStreak, COLORS, ICON_KEYS, hashIp, ipFromSocket, setAuthCookie, publicUser, wrap, escapeRegex, pairKey };
