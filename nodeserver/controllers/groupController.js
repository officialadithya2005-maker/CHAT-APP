const mongoose = require('mongoose');
const Group = require('../models/Group');
const storage = require('../utils/storage');

exports.getGroups = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const groups = await Group.find({ isActive: true }).sort({ createdAt: -1 });
      return res.json(groups);
    }
    const groups = await storage.listGroups();
    return res.json(groups);
  } catch (error) {
    next(error);
  }
};

exports.createGroup = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const group = await Group.create({ ...req.body, createdBy: req.user.name });
      return res.status(201).json(group);
    }
    const group = await storage.addGroup({ ...req.body, createdBy: req.user.name });
    return res.status(201).json(group);
  } catch (error) {
    next(error);
  }
};
