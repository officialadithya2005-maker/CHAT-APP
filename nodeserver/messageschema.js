// messageSchema.js

const mongoose = require('mongoose');

// Define a schema for chat messages
const messageschema = new mongoose.Schema({
    sender: {
        type: String,
        required: true
    },
    recipient: {
        type: String, // 'GLOBAL' for group, or a username for private
        required: true
    },
    message: {
        type: String, // Actual text or JSON string for file metadata
        required: true
    },
    isPrivate: {
        type: Boolean,
        default: false
    },
    isFile: {
        type: Boolean,
        default: false // NEW: Flag to indicate if the 'message' field is file metadata
    },
    timestamp: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Message', messageschema);