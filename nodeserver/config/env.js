require('dotenv').config();

module.exports = {
  PORT: process.env.PORT || 8000,
  MONGO_URI: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/team_collab',
  JWT_SECRET: process.env.JWT_SECRET || 'team-collab-secret',
  NODE_ENV: process.env.NODE_ENV || 'development',
  MAX_FILE_SIZE: Number(process.env.MAX_FILE_SIZE || 5 * 1024 * 1024),
  ALLOWED_FILE_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'application/pdf', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
};
