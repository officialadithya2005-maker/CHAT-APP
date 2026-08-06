const express = require('express');
const { getUsers, getProfile, updateProfile } = require('../controllers/userController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, getUsers);
router.get('/:id', protect, getProfile);
router.put('/profile', protect, updateProfile);

module.exports = router;
