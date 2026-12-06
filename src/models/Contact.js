const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 60 },
  email: { type: String, required: true, maxlength: 120 },
  message: { type: String, required: true, maxlength: 1000 },
  handled: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Contact', contactSchema);
