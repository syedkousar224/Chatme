const mongoose = require('mongoose');

// One document per pair of users. "declined" also covers removed friends: the user in
// `from` cannot send a new request, but the user in `to` can.
const friendshipSchema = new mongoose.Schema({
  pair: { type: String, required: true, unique: true },
  from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  status: { type: String, enum: ['pending', 'accepted', 'declined'], default: 'pending' },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Friendship', friendshipSchema);
