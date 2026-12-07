const Notification = require('./models/Notification');

// Creates a notification for `user` about something `actor` did, and pings any open tab.
// Never throws: a failed notification must not break the action that caused it.
async function notify(io, { user, actor, type, post = null, text = '' }) {
  try {
    if (!user || !actor || String(user) === String(actor)) return;
    const key = { user, actor, type, post };
    let doc;
    if (type === 'comment') {
      doc = await Notification.create({ ...key, text });
    } else {
      // likes, follows and friend events collapse into one entry that is bumped to unread
      doc = await Notification.findOneAndUpdate(
        key,
        { $set: { read: false, createdAt: new Date(), text } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }
    if (io) io.to('user:' + user).emit('notification', { id: String(doc._id), type });
  } catch (e) {
    console.error('notify failed:', e.message);
  }
}

module.exports = { notify };
