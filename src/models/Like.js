const mongoose = require('mongoose');

const likeSchema = new mongoose.Schema({
  post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdAt: { type: Date, default: Date.now },
});
likeSchema.index({ post: 1, user: 1 }, { unique: true });
likeSchema.index({ user: 1 });

module.exports = mongoose.model('Like', likeSchema);
