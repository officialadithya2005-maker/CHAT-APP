const mongoose = require('mongoose');
const Message = require('../models/Message');
const storage = require('../utils/storage');

exports.getMessages = async (req, res, next) => {
  try {
    const { recipient = 'GLOBAL' } = req.query;
    if (mongoose.connection.readyState === 1) {
      const messages = await Message.find({ recipient, isDeleted: false }).sort({ timestamp: 1 }).limit(100);
      return res.json(messages);
    }
    const messages = await storage.listMessages(recipient);
    return res.json(messages);
  } catch (error) {
    next(error);
  }
};

exports.createMessage = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const message = await Message.create({ ...req.body, sender: req.user?.name || req.body.sender });
      return res.status(201).json(message);
    }
    const message = await storage.addMessage({ ...req.body, sender: req.user?.name || req.body.sender });
    return res.status(201).json(message);
  } catch (error) {
    next(error);
  }
};

exports.updateMessage = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const message = await Message.findByIdAndUpdate(req.params.id, { message: req.body.message, isEdited: true }, { new: true });
      return res.json(message);
    }
    const message = await storage.updateMessage(req.params.id, { message: req.body.message, isEdited: true });
    return res.json(message);
  } catch (error) {
    next(error);
  }
};

exports.deleteMessage = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState === 1) {
      await Message.findByIdAndUpdate(req.params.id, { isDeleted: true });
      return res.json({ message: 'Message deleted' });
    }
    await storage.deleteMessage(req.params.id);
    return res.json({ message: 'Message deleted' });
  } catch (error) {
    next(error);
  }
};

exports.searchMessages = async (req, res, next) => {
  try {
    const query = req.query.q || '';
    if (mongoose.connection.readyState === 1) {
      const messages = await Message.find({ message: { $regex: query, $options: 'i' }, isDeleted: false }).limit(50);
      return res.json(messages);
    }
    const messages = await storage.searchMessages(query);
    return res.json(messages);
  } catch (error) {
    next(error);
  }
};
