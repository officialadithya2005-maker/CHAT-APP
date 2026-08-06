const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { JWT_SECRET } = require('../config/env');
const storage = require('../utils/storage');

const createToken = (user) => jwt.sign({ id: user._id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

const buildUserPayload = (user) => ({
  id: user._id,
  name: user.name,
  username: user.username,
  email: user.email,
  bio: user.bio,
  avatar: user.avatar,
  role: user.role,
  isOnline: user.isOnline,
  lastSeen: user.lastSeen,
});

exports.register = async (req, res, next) => {
  try {
    const { name, username, email, password } = req.body;

    if (mongoose.connection.readyState === 1) {
      const existing = await User.findOne({ $or: [{ email }, { username }] });
      if (existing) {
        return res.status(409).json({ message: 'Email or username already taken' });
      }

      const user = await User.create({ name, username, email, password });
      const token = createToken(user);
      return res.status(201).json({ token, user: buildUserPayload(user) });
    }

    const fallback = await storage.registerUser({ name, username, email, password });
    if (fallback.error) {
      return res.status(409).json({ message: fallback.error });
    }

    const token = createToken(fallback.user);
    return res.status(201).json({ token, user: buildUserPayload(fallback.user) });
  } catch (error) {
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (mongoose.connection.readyState === 1) {
      const user = await User.findOne({ username });
      if (!user) return res.status(401).json({ message: 'Invalid credentials' });
      const isMatch = await user.comparePassword(password);
      if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });
      user.isOnline = true;
      user.lastSeen = new Date();
      await user.save();
      const token = createToken(user);
      return res.status(200).json({ token, user: buildUserPayload(user) });
    }

    const fallbackUser = await storage.getUserByUsername(username);
    if (!fallbackUser) return res.status(401).json({ message: 'Invalid credentials' });
    const isMatch = await bcrypt.compare(password, fallbackUser.password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });
    const updated = await storage.updateUser(fallbackUser._id, { isOnline: true, lastSeen: new Date() });
    const token = createToken(updated || fallbackUser);
    return res.status(200).json({ token, user: buildUserPayload(updated || fallbackUser) });
  } catch (error) {
    next(error);
  }
};

exports.me = async (req, res) => {
  res.json({ user: req.user });
};

exports.logout = async (req, res) => {
  try {
    if (req.user) {
      if (mongoose.connection.readyState === 1) {
        const user = await User.findById(req.user._id);
        if (user) {
          user.isOnline = false;
          user.lastSeen = new Date();
          await user.save();
        }
      } else {
        await storage.updateUser(req.user._id, { isOnline: false, lastSeen: new Date() });
      }
    }
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Logout failed' });
  }
};
