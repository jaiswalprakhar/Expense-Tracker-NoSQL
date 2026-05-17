const mongoose = require('mongoose');

const forgotPasswordSchema = new mongoose.Schema({
    _id: {
      type: mongoose.Schema.Types.UUID,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    expiresBy: {
      type: Date,
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
});

module.exports = mongoose.model('ForgotPassword', forgotPasswordSchema);