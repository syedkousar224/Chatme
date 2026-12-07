const Friendship = require('./models/Friendship');
const { pairKey } = require('./util');
const { notify } = require('./notify');

const room = (id) => 'user:' + id;
const card = (u) => ({ id: u.id, username: u.username, avatarColor: u.color, avatarIcon: u.icon || '', bio: u.bio || '' });

// Sends a friend request, or accepts one if the other person already asked.
// `me` and `other` are plain objects: { id, username, color, icon, bio }.
// Works whether or not the other person is online: the request is saved, and a live
// notification is sent only if they have a tab open.
async function requestFriend(io, me, other) {
  const pair = pairKey(me.id, other.id);
  const sent = (fr) => {
    io.to(room(other.id)).emit('friend-request', { id: String(fr._id), user: card(me) });
    io.to(room(me.id)).emit('friends-changed');
    notify(io, { user: other.id, actor: me.id, type: 'friend_request' });
  };

  let fr = await Friendship.findOne({ pair });
  if (!fr) {
    fr = await Friendship.create({ pair, from: me.id, to: other.id, status: 'pending' });
    sent(fr);
    return 'pending';
  }
  if (fr.status === 'accepted') return 'friends';

  if (fr.status === 'pending') {
    if (String(fr.to) !== String(me.id)) return 'pending'; // you already asked
    fr.status = 'accepted'; // they asked you first: sending a request back accepts it
    await fr.save();
    io.to(room(me.id)).to(room(other.id)).emit('friends-changed');
    io.to(room(other.id)).emit('friend-accepted', { user: card(me) });
    io.to(room(me.id)).emit('friend-accepted', { user: card(other) });
    notify(io, { user: other.id, actor: me.id, type: 'friend_accepted' });
    return 'friends';
  }

  // declined or removed: only the person who declined or removed may start it again
  if (String(fr.to) === String(me.id)) {
    fr.from = me.id;
    fr.to = other.id;
    fr.status = 'pending';
    await fr.save();
    sent(fr);
  }
  return 'pending';
}

module.exports = { requestFriend };
