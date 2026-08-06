const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const memoryStore = {
  users: [],
  messages: [],
  groups: [],
  attachments: [],
};

const isMongoReady = () => mongoose.connection.readyState === 1;

const getUserByUsername = async (username) => {
  if (!isMongoReady()) {
    return memoryStore.users.find((user) => user.username === username) || null;
  }
  return null;
};

const registerUser = async (userData) => {
  if (!isMongoReady()) {
    const existing = memoryStore.users.find((user) => user.username === userData.username || user.email === userData.email);
    if (existing) {
      return { error: 'Email or username already taken' };
    }
    const hashedPassword = await bcrypt.hash(userData.password, 10);
    const user = {
      _id: `${Date.now()}`,
      ...userData,
      password: hashedPassword,
      bio: userData.bio || 'Software engineering intern ready to collaborate.',
      avatar: userData.avatar || '',
      role: userData.role || 'Member',
      isOnline: true,
      lastSeen: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    memoryStore.users.push(user);
    return { user };
  }
  return null;
};

const findUserById = async (id) => {
  if (!isMongoReady()) {
    return memoryStore.users.find((user) => user._id === id) || null;
  }
  return null;
};

const updateUser = async (id, updates) => {
  if (!isMongoReady()) {
    const index = memoryStore.users.findIndex((user) => user._id === id);
    if (index === -1) return null;
    memoryStore.users[index] = { ...memoryStore.users[index], ...updates, updatedAt: new Date() };
    return memoryStore.users[index];
  }
  return null;
};

const listUsers = async () => {
  if (!isMongoReady()) {
    return memoryStore.users.map((user) => ({ ...user }));
  }
  return [];
};

const listMessages = async (recipient = 'GLOBAL') => {
  if (!isMongoReady()) {
    return memoryStore.messages.filter((message) => message.recipient === recipient && !message.isDeleted).sort((a, b) => a.timestamp - b.timestamp);
  }
  return [];
};

const addMessage = async (messageData) => {
  if (!isMongoReady()) {
    const message = {
      _id: `${Date.now()}`,
      ...messageData,
      timestamp: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    memoryStore.messages.push(message);
    return message;
  }
  return null;
};

const updateMessage = async (id, updates) => {
  if (!isMongoReady()) {
    const index = memoryStore.messages.findIndex((message) => message._id === id);
    if (index === -1) return null;
    memoryStore.messages[index] = { ...memoryStore.messages[index], ...updates, updatedAt: new Date() };
    return memoryStore.messages[index];
  }
  return null;
};

const deleteMessage = async (id) => {
  return updateMessage(id, { isDeleted: true });
};

const searchMessages = async (query) => {
  if (!isMongoReady()) {
    return memoryStore.messages.filter((message) => message.message.toLowerCase().includes(query.toLowerCase()) && !message.isDeleted).slice(0, 50);
  }
  return [];
};

const listGroups = async () => {
  if (!isMongoReady()) {
    return memoryStore.groups.filter((group) => group.isActive).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  return [];
};

const addGroup = async (groupData) => {
  if (!isMongoReady()) {
    const group = { _id: `${Date.now()}`, ...groupData, createdAt: new Date(), updatedAt: new Date() };
    memoryStore.groups.push(group);
    return group;
  }
  return null;
};

const addAttachment = async (attachmentData) => {
  if (!isMongoReady()) {
    const attachment = { _id: `${Date.now()}`, ...attachmentData, createdAt: new Date(), updatedAt: new Date() };
    memoryStore.attachments.push(attachment);
    return attachment;
  }
  return null;
};

module.exports = {
  isMongoReady,
  getUserByUsername,
  registerUser,
  findUserById,
  updateUser,
  listUsers,
  listMessages,
  addMessage,
  updateMessage,
  deleteMessage,
  searchMessages,
  listGroups,
  addGroup,
  addAttachment,
};
