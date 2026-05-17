const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    fullName: {
      type: String,
      required: [true, 'Name cannot be empty'],
      validate: {
        validator: function(v) {
            return !/\d/.test(v);
        },
        message: 'Name should not contain numbers'
      }
    },
    emailId: {
      type: String,
      required: [true, 'Email ID is required'],
      unique: true, // Note: 'unique' is an index, not a validator
      match: [/.+\@.+\..+/, 'Enter a valid Email Address']
    },
    password: {
      type: String,
      required: true
    },
    totalExpenses: {
      type: Number,
      default: 0,
      required: true
    },
    isPremiumUser: {
      type: Boolean,
      default: false,
      required: true
    }
});

module.exports = mongoose.model('User', userSchema);