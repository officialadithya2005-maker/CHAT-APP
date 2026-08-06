const express = require('express');
const { getGroups, createGroup } = require('../controllers/groupController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, getGroups);
router.post('/', protect, createGroup);

module.exports = router;
