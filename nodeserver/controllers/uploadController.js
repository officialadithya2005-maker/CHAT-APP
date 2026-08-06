const multer = require('multer');
const path = require('path');
const mongoose = require('mongoose');
const { MAX_FILE_SIZE, ALLOWED_FILE_TYPES } = require('../config/env');
const Attachment = require('../models/Attachment');
const storage = require('../utils/storage');

const uploadDir = path.join(__dirname, '../../public/uploads');

const storageEngine = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`),
});

const upload = multer({
  storage: storageEngine,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_FILE_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type'));
    }
  },
});

exports.uploadFile = async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ message: 'No file uploaded' });

    if (mongoose.connection.readyState === 1) {
      const attachment = await Attachment.create({
        fileName: file.originalname,
        fileUrl: `/uploads/${file.filename}`,
        fileType: file.mimetype,
        size: file.size,
        uploadedBy: req.user?.name || 'Anonymous',
      });
      return res.status(201).json({ attachment });
    }

    const attachment = await storage.addAttachment({
      fileName: file.originalname,
      fileUrl: `/uploads/${file.filename}`,
      fileType: file.mimetype,
      size: file.size,
      uploadedBy: req.user?.name || 'Anonymous',
    });
    return res.status(201).json({ attachment });
  } catch (error) {
    next(error);
  }
};

exports.uploadMiddleware = upload.single('file');
