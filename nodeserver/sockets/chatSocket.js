const Message = require('../models/Message');

const users = {};
const nameToSocketId = {};

module.exports = function initializeSockets(io) {
  io.on('connection', (socket) => {
    console.log('🔗 Socket connected:', socket.id);

    socket.on('new-user-joined', async (name) => {
      if (!name || nameToSocketId[name]) {
        socket.emit('name-taken');
        return;
      }

      users[socket.id] = name;
      nameToSocketId[name] = socket.id;
      socket.join(name);
      socket.broadcast.emit('user-joined', name);

      const activeUsers = Object.values(users).filter((user) => user !== name);
      socket.emit('active-users', activeUsers);

      try {
        const history = await Message.find({ recipient: 'GLOBAL', isDeleted: false }).sort({ timestamp: 1 }).limit(100);
        socket.emit('chat-history', history);
      } catch (error) {
        console.error('Error fetching history:', error);
      }
    });

    socket.on('send', async (payload) => {
      const senderName = users[socket.id];
      if (!senderName) return;

      const messageText = typeof payload === 'string' ? payload : payload.message || payload.text || '';
      const replyTo = typeof payload === 'string' ? null : payload.replyTo || null;

      if (!messageText.trim()) return;

      const newMessage = new Message({
        sender: senderName,
        recipient: 'GLOBAL',
        message: messageText,
        isPrivate: false,
        isFile: false,
        status: 'delivered',
        replyTo,
      });
      await newMessage.save();
      socket.broadcast.emit('receive', { message: messageText, name: senderName, timestamp: new Date().toISOString(), id: newMessage._id, replyTo });
    });

    socket.on('private-message', async ({ recipientName, message, replyTo }) => {
      const senderName = users[socket.id];
      if (!senderName || !recipientName) return;

      const newMessage = new Message({ sender: senderName, recipient: recipientName, message, isPrivate: true, isFile: false, status: 'delivered', replyTo });
      await newMessage.save();
      io.to(recipientName).emit('receive-private', { message, name: senderName, timestamp: new Date().toISOString(), id: newMessage._id, replyTo });
      socket.emit('private-message-sent', { message, name: recipientName, timestamp: new Date().toISOString(), id: newMessage._id, replyTo });
    });

    socket.on('request-private-history', async (otherUserName) => {
      const myName = users[socket.id];
      if (!myName || !otherUserName) return;

      try {
        const history = await Message.find({
          $or: [
            { sender: myName, recipient: otherUserName, isPrivate: true },
            { sender: otherUserName, recipient: myName, isPrivate: true },
          ],
          isDeleted: false,
        }).sort({ timestamp: 1 }).limit(50);
        socket.emit('private-history-loaded', { otherUser: otherUserName, history });
      } catch (error) {
        console.error('Error fetching private history:', error);
      }
    });

    socket.on('send-file', async ({ recipientName, fileUrl, fileName, fileType }) => {
      const senderName = users[socket.id];
      if (!senderName || !recipientName) return;

      const isPrivate = recipientName !== 'GLOBAL';
      const fileData = { fileUrl, fileName, fileType };
      const content = JSON.stringify(fileData);
      const newMessage = new Message({ sender: senderName, recipient: recipientName, message: content, isPrivate, isFile: true, status: 'delivered' });
      await newMessage.save();
      const data = { sender: senderName, fileUrl, fileName, fileType, id: newMessage._id };

      if (isPrivate) {
        io.to(recipientName).emit('receive-file-private', data);
        socket.emit('file-sent-confirmation', { ...data, recipient: recipientName });
      } else {
        socket.broadcast.emit('receive-file-group', data);
      }
    });

    socket.on('typing', ({ recipientName, isTyping }) => {
      if (recipientName === 'GLOBAL') {
        socket.broadcast.emit('user-typing', { sender: users[socket.id], isTyping });
      } else {
        io.to(recipientName).emit('user-typing', { sender: users[socket.id], isTyping });
      }
    });

    socket.on('edit-message', async ({ messageId, text, recipientName }) => {
      const senderName = users[socket.id];
      if (!senderName || !messageId) return;
      const updated = await Message.findByIdAndUpdate(messageId, { message: text, isEdited: true, status: 'edited' }, { new: true });
      if (!updated) return;
      if (recipientName && recipientName !== 'GLOBAL') {
        io.to(recipientName).emit('message-edited', { messageId, text, sender: senderName });
      } else {
        socket.broadcast.emit('message-edited', { messageId, text, sender: senderName });
      }
      socket.emit('message-edited', { messageId, text, sender: senderName });
    });

    socket.on('delete-message', async ({ messageId, recipientName }) => {
      const senderName = users[socket.id];
      if (!senderName || !messageId) return;
      await Message.findByIdAndUpdate(messageId, { isDeleted: true, status: 'deleted' });
      if (recipientName && recipientName !== 'GLOBAL') {
        io.to(recipientName).emit('message-deleted', { messageId, sender: senderName });
      } else {
        socket.broadcast.emit('message-deleted', { messageId, sender: senderName });
      }
      socket.emit('message-deleted', { messageId, sender: senderName });
    });

    socket.on('message-read', async ({ messageId, senderName, recipientName }) => {
      if (!messageId || !senderName) return;
      await Message.findByIdAndUpdate(messageId, { status: 'read' }).catch(() => {});
      io.to(senderName).emit('read-receipt', { messageId, recipientName });
    });

    socket.on('disconnect', () => {
      const name = users[socket.id];
      if (name) {
        socket.broadcast.emit('left', name);
        socket.broadcast.emit('user-left-private', name);
        delete users[socket.id];
        delete nameToSocketId[name];
      }
    });
  });
};
