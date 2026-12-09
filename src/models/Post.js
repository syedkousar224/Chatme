const mongoose = require('mongoose');

const postSchema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  text: { type: String, required: true, maxlength: 300 },
  kind: { type: String, enum: ['normal', 'prompt'], default: 'normal' },
  day: { type: String },
  likeCount: { type: Number, default: 0 },
  commentCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now, index: true },
});

// one Question of the day per day
postSchema.index({ kind: 1, day: 1 }, { unique: true, partialFilterExpression: { kind: 'prompt' } });

module.exports = mongoose.model('Post', postSchema);
