const mongoose = require('mongoose');
const { COLORS } = require('../util');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    minlength: 3,
    maxlength: 20,
    match: /^[a-z0-9_]+$/,
  },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  bio: { type: String, default: '', maxlength: 160 },
  avatarColor: { type: String, default: COLORS[0] },
  avatarIcon: { type: String, default: '' },
  interests: { type: [String], default: [] },
  settings: {
    theme: { type: String, enum: ['system', 'light', 'dark'], default: 'system' },
    sound: { type: Boolean, default: true },
    showTyping: { type: Boolean, default: true },
    enterToSend: { type: Boolean, default: true },
    shareProfile: { type: Boolean, default: false },
    searchable: { type: Boolean, default: true },
  },
  stats: {
    chats: { type: Number, default: 0 },
    messages: { type: Number, default: 0 },
  },
  official: { type: Boolean, default: false },
  streak: {
    count: { type: Number, default: 0 },
    longest: { type: Number, default: 0 },
    last: { type: String, default: '' },
  },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  banned: { type: Boolean, default: false },
  banReason: { type: String, default: '' },
  ageConfirmedAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('User', userSchema);
