const express = require('express');
const { getMessages, createMessage, updateMessage, deleteMessage, searchMessages } = require('../controllers/messageController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, getMessages);
router.get('/search', protect, searchMessages);
router.post('/', protect, createMessage);
router.put('/:id', protect, updateMessage);
router.delete('/:id', protect, deleteMessage);

module.exports = router;
