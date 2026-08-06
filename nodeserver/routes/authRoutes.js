const express = require('express');
const { body } = require('express-validator');
const { register, login, me, logout } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { handleValidation } = require('../utils/validation');

const router = express.Router();

router.post('/register', [
  body('name').notEmpty().withMessage('Name is required'),
  body('username').isLength({ min: 3 }).withMessage('Username must be at least 3 characters'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  handleValidation,
], register);

router.post('/login', [
  body('username').notEmpty(),
  body('password').notEmpty(),
  handleValidation,
], login);

router.get('/me', protect, me);
router.post('/logout', protect, logout);

module.exports = router;
