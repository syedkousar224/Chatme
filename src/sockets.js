const cookie = require('cookie');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const Ban = require('./models/Ban');
const Report = require('./models/Report');
const Friendship = require('./models/Friendship');
const Message = require('./models/Message');
const { hashIp, ipFromSocket, COLORS, pairKey } = require('./util');

const ADJ = ['quiet', 'sleepy', 'brisk', 'mellow', 'curious', 'plain', 'wandering', 'gentle', 'dusty', 'sunny',
  'clever', 'lazy', 'bold', 'shy', 'tidy', 'restless', 'calm', 'wired', 'crooked', 'patient'];
const NOUN = ['heron', 'lantern', 'otter', 'pebble', 'sparrow', 'kettle', 'comet', 'walnut', 'ferry', 'moth',
  'anchor', 'biscuit', 'harbor', 'cricket', 'compass', 'fig', 'mango', 'lynx', 'teapot', 'monsoon'];
const REASONS = ['harassment', 'sexual', 'minor', 'hate', 'spam', 'other'];

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const makeNick = () => pick(ADJ) + ' ' + pick(NOUN);

function colorFor(str) {
  let n = 0;
  for (const ch of str) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[n % COLORS.length];
}

function cleanInterests(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.map((s) => String(s).trim().toLowerCase().slice(0, 24)).filter(Boolean))].slice(0, 5);
}

module.exports = function setupSockets(io) {
  const queue = []; // sockets waiting for a partner
  const chats = new Map(); // socket.id -> { a, b, log }

  // Who the other person sees: the real profile (if the user chose to share it) or a random name.
  function identity(s) {
    const u = s.data.user;
    if (u && u.settings.shareProfile) return { name: u.username, color: u.color, bio: u.bio, member: true };
    return { name: s.data.nick, color: colorFor(s.data.nick), bio: '', member: false };
  }

  // ---- connection checks: bans and login ----
  io.use(async (socket, next) => {
    try {
      const ipHash = hashIp(ipFromSocket(socket));
      if (await Ban.exists({ ipHash })) return next(new Error('banned'));
      socket.data.ipHash = ipHash;
      socket.data.user = null;

      const token = cookie.parse(socket.handshake.headers.cookie || '').token;
      if (token) {
        try {
          const { id } = jwt.verify(token, process.env.JWT_SECRET);
          const u = await User.findById(id).lean();
          if (u) {
            if (u.banned) return next(new Error('banned'));
            socket.data.user = {
              id: String(u._id),
              username: u.username,
              bio: u.bio,
              color: u.avatarColor,
              settings: u.settings || {},
            };
          }
        } catch (e) {
          // bad token: continue as guest
        }
      }
      next();
    } catch (e) {
      next(new Error('server'));
    }
  });

  function removeFromQueue(s) {
    const i = queue.indexOf(s);
    if (i !== -1) queue.splice(i, 1);
  }

  // Prefer the waiting person who shares the most interests; otherwise the one waiting longest.
  function bestPartner(s) {
    const mine = s.data.interests || [];
    let best = -1;
    let bestScore = -1;
    for (let i = 0; i < queue.length; i++) {
      const o = queue[i];
      if (o === s || !o.connected) continue;
      const score = (o.data.interests || []).filter((x) => mine.includes(x)).length;
      if (score > bestScore) {
        best = i;
        bestScore = score;
      }
    }
    return best;
  }

  function pair(a, b) {
    const chat = { a, b, log: [] };
    chats.set(a.id, chat);
    chats.set(b.id, chat);
    for (const s of [a, b]) {
      if (s.data.user) User.updateOne({ _id: s.data.user.id }, { $inc: { 'stats.chats': 1 } }).catch(() => {});
    }
    a.emit('matched', identity(b));
    b.emit('matched', identity(a));
  }

  function flushStats(s) {
    if (s.data.user && s.data.sent > 0) {
      User.updateOne({ _id: s.data.user.id }, { $inc: { 'stats.messages': s.data.sent } }).catch(() => {});
    }
    s.data.sent = 0;
  }

  function leave(socket, notify) {
    removeFromQueue(socket);
    const chat = chats.get(socket.id);
    if (!chat) return;
    const other = chat.a === socket ? chat.b : chat.a;
    chats.delete(chat.a.id);
    chats.delete(chat.b.id);
    flushStats(socket);
    flushStats(other);
    if (notify && other.connected) other.emit('partner-left');
  }

  io.on('connection', (socket) => {
    socket.data.nick = makeNick();
    socket.data.interests = [];
    socket.data.sent = 0;
    socket.data.lastMsg = 0;

    const u = socket.data.user;
    if (u) socket.join('user:' + u.id); // lets friends reach every open tab of this account
    socket.emit('hello', {
      identity: identity(socket),
      member: !!u,
      sharing: !!(u && u.settings.shareProfile),
    });
    socket.emit('online', io.engine.clientsCount);

    socket.on('find', (opts) => {
      leave(socket, true);
      socket.data.interests = cleanInterests(opts && opts.interests);
      const i = bestPartner(socket);
      if (i === -1) {
        queue.push(socket);
        socket.emit('waiting');
        return;
      }
      const other = queue.splice(i, 1)[0];
      pair(socket, other);
    });

    socket.on('leave', () => leave(socket, true));

    socket.on('message', (text, ack) => {
      const done = typeof ack === 'function' ? ack : () => {};
      const chat = chats.get(socket.id);
      if (!chat || typeof text !== 'string') return done({ ok: false });

      const now = Date.now();
      if (now - socket.data.lastMsg < 400) return done({ ok: false, reason: 'rate' });
      socket.data.lastMsg = now;

      const clean = text.trim().slice(0, 500);
      if (!clean) return done({ ok: false });

      const other = chat.a === socket ? chat.b : chat.a;
      chat.log.push({ from: identity(socket).name, text: clean, at: new Date() });
      if (chat.log.length > 20) chat.log.shift();
      socket.data.sent += 1;
      other.emit('message', { text: clean, at: now });
      done({ ok: true });
    });

    socket.on('typing', (isTyping) => {
      const chat = chats.get(socket.id);
      if (!chat) return;
      const settings = socket.data.user && socket.data.user.settings;
      if (settings && settings.showTyping === false) return;
      const other = chat.a === socket ? chat.b : chat.a;
      other.emit('typing', !!isTyping);
    });

    socket.on('report', async (data, ack) => {
      const done = typeof ack === 'function' ? ack : () => {};
      const chat = chats.get(socket.id);
      if (!chat) return done({ ok: false });
      const other = chat.a === socket ? chat.b : chat.a;
      const reason = REASONS.includes(data && data.reason) ? data.reason : 'other';
      const details = String((data && data.details) || '').slice(0, 300);
      try {
        await Report.create({
          reporter: {
            userId: socket.data.user ? socket.data.user.id : null,
            name: identity(socket).name,
            ipHash: socket.data.ipHash,
          },
          reported: {
            userId: other.data.user ? other.data.user.id : null,
            name: identity(other).name,
            ipHash: other.data.ipHash,
          },
          reason,
          details,
          transcript: chat.log,
        });
        leave(socket, true);
        done({ ok: true });
      } catch (e) {
        console.error(e);
        done({ ok: false });
      }
    });

    // ---- friends: request from inside a chat ----
    const cardOf = (x) => ({ id: x.id, username: x.username, avatarColor: x.color, bio: x.bio || '' });

    socket.on('friend-request', async (ack) => {
      const done = typeof ack === 'function' ? ack : () => {};
      try {
        const chat = chats.get(socket.id);
        if (!chat) return done({ ok: false, reason: 'nochat' });
        const other = chat.a === socket ? chat.b : chat.a;
        const meU = socket.data.user;
        const otherU = other.data.user;
        if (!meU) return done({ ok: false, reason: 'login' });
        if (!otherU) return done({ ok: false, reason: 'guest' });
        if (meU.id === otherU.id) return done({ ok: false, reason: 'self' });

        const now = Date.now();
        if (now - (socket.data.lastFriendReq || 0) < 1500) return done({ ok: false, reason: 'rate' });
        socket.data.lastFriendReq = now;

        const pair = pairKey(meU.id, otherU.id);
        const sendRequest = (fr) =>
          io.to('user:' + otherU.id).emit('friend-request', { id: String(fr._id), user: cardOf(meU) });

        let fr = await Friendship.findOne({ pair });
        if (!fr) {
          fr = await Friendship.create({ pair, from: meU.id, to: otherU.id, status: 'pending' });
          sendRequest(fr);
          return done({ ok: true, status: 'pending' });
        }
        if (fr.status === 'accepted') return done({ ok: true, status: 'friends' });

        if (fr.status === 'pending') {
          if (String(fr.to) === meU.id) {
            // they already asked you: sending a request back accepts it
            fr.status = 'accepted';
            await fr.save();
            io.to('user:' + meU.id).to('user:' + otherU.id).emit('friends-changed');
            io.to('user:' + otherU.id).emit('friend-accepted', { user: cardOf(meU) });
            io.to('user:' + meU.id).emit('friend-accepted', { user: cardOf(otherU) });
            return done({ ok: true, status: 'friends' });
          }
          return done({ ok: true, status: 'pending' });
        }

        // declined or removed: only the person who declined or removed may start it again
        if (String(fr.to) === meU.id) {
          fr.from = meU.id;
          fr.to = otherU.id;
          fr.status = 'pending';
          await fr.save();
          sendRequest(fr);
        }
        return done({ ok: true, status: 'pending' });
      } catch (e) {
        console.error(e);
        done({ ok: false });
      }
    });

    // ---- friends: direct messages ----
    socket.on('dm', async (data, ack) => {
      const done = typeof ack === 'function' ? ack : () => {};
      try {
        const me = socket.data.user;
        if (!me) return done({ ok: false, reason: 'login' });
        const to = String((data && data.to) || '');
        const text = String((data && data.text) || '').trim().slice(0, 500);
        if (!/^[a-f0-9]{24}$/i.test(to) || !text) return done({ ok: false });

        const now = Date.now();
        if (now - (socket.data.lastDm || 0) < 300) return done({ ok: false, reason: 'rate' });
        socket.data.lastDm = now;

        const pair = pairKey(me.id, to);
        const fr = await Friendship.findOne({ pair, status: 'accepted' }).lean();
        if (!fr) return done({ ok: false, reason: 'notfriends' });

        const m = await Message.create({ pair, from: me.id, to, text });
        io.to('user:' + me.id).to('user:' + to).emit('dm', {
          id: String(m._id),
          from: me.id,
          fromName: me.username,
          to,
          text,
          at: m.createdAt.getTime(),
        });
        done({ ok: true });
      } catch (e) {
        console.error(e);
        done({ ok: false });
      }
    });

    socket.on('disconnect', () => {
      leave(socket, true);
      const u2 = socket.data.user;
      if (u2) io.to('user:' + u2.id).emit('friends-changed'); // presence changed
    });
  });

  setInterval(() => io.emit('online', io.engine.clientsCount), 5000).unref();

  // Disconnect live sockets that belong to a banned account or connection.
  function kick({ userId, ipHash }) {
    for (const s of io.sockets.sockets.values()) {
      const matchUser = userId && s.data.user && s.data.user.id === String(userId);
      const matchIp = ipHash && s.data.ipHash === ipHash;
      if (matchUser || matchIp) {
        s.emit('banned');
        s.disconnect(true);
      }
    }
  }

  return { kick };
};
