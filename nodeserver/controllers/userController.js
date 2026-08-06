const mongoose = require('mongoose');
const User = require('../models/User');
const storage = require('../utils/storage');

exports.getUsers = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const users = await User.find({}).select('-password').sort({ name: 1 });
      return res.json(users);
    }
    const users = await storage.listUsers();
    return res.json(users);
  } catch (error) {
    next(error);
  }
};

exports.getProfile = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const user = await User.findById(req.params.id).select('-password');
      if (!user) return res.status(404).json({ message: 'User not found' });
      return res.json(user);
    }
    const user = await storage.findUserById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.json(user);
  } catch (error) {
    next(error);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const updates = req.body;
    if (mongoose.connection.readyState === 1) {
      const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true }).select('-password');
      return res.json(user);
    }
    const user = await storage.updateUser(req.user._id, updates);
    return res.json(user);
  } catch (error) {
    next(error);
  }
};
