const express = require('express');
const { uploadFile, uploadMiddleware } = require('../controllers/uploadController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/', protect, uploadMiddleware, uploadFile);

module.exports = router;
