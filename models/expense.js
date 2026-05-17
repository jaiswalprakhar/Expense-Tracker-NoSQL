const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
    amount: {
        type: Number,
        validate: {
          validator: function(value) {
              return value > 0;
          },
          message: 'Amount should be greater than 0'
        },
        required: [true, 'Amount cannot be empty']
    },
    description: {
        type: String,
        required: [true, 'Description cannot be empty'],
        validate: [
          {
            validator: function(value) {
              return !/\d/.test(value);
            },
            message: 'Description should not contain numbers'
          },
          {
            validator: function(value) {
              return value.length < 100;
            },
            message: 'Description should not contain more than 100 characters'
          }
        ]
    },
    category: {
        type: String,
        required: [true, 'Category is required'],
        validate: {
          validator: function(value) {
            return value !== "Choose Category";
          },
          message: 'Choose Correct Category'
        }
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Expense', expenseSchema);