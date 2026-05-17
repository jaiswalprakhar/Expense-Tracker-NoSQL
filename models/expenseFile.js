const mongoose = require('mongoose');

const expenseFileSchema = new mongoose.Schema({
    downloadedFileUrl: {
        type: String,
        required: [true, 'File URL is required'],
        /*validate: {
            validator: function(v) {
                // Simple regex to validate URL format
                return /^(https?|ftp):\/\/[^\s/$.?#].[^\s]*$/i.test(v);
            },
            message: props => `${props.value} is not a valid URL!`
        }*/
    },
    // Reference to the User who downloaded the file
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
}, { 
    timestamps: true // Automatically adds createdAt and updatedAt
});

module.exports = mongoose.model('ExpenseFile', expenseFileSchema);