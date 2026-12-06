const mongoose = require('mongoose');

// Connection bans expire after 7 days. Many people share one IP address on mobile
// networks, so a permanent IP ban would block innocent users.
const banSchema = new mongoose.Schema({
  ipHash: { type: String, required: true, unique: true },
  reason: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 7 },
});

module.exports = mongoose.model('Ban', banSchema);
