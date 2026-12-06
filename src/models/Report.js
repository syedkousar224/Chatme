const mongoose = require('mongoose');

const party = () => ({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  name: { type: String, default: '' },
  ipHash: { type: String, default: '' },
});

const reportSchema = new mongoose.Schema({
  reporter: party(),
  reported: party(),
  reason: {
    type: String,
    enum: ['harassment', 'sexual', 'minor', 'hate', 'spam', 'other'],
    default: 'other',
  },
  details: { type: String, default: '', maxlength: 300 },
  transcript: [
    new mongoose.Schema({ from: String, text: String, at: Date }, { _id: false }),
  ],
  status: { type: String, enum: ['open', 'dismissed', 'actioned'], default: 'open' },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Report', reportSchema);
