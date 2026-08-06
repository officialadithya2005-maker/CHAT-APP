const socket = io('http://localhost:8000');

const form = document.getElementById('send-container');
const messageInput = document.getElementById('messageInp');
const messageContainer = document.querySelector('.container');
const activeUsersList = document.getElementById('active-users-list');
const recipientDisplay = document.getElementById('recipient-display');
const typingStatus = document.getElementById('typing-status');
const authModal = document.getElementById('auth-modal');
const authForm = document.getElementById('auth-form');
const themeBtn = document.getElementById('theme-btn');
const logoutBtn = document.getElementById('logout-btn');
const searchInput = document.getElementById('search-input');
const profileName = document.getElementById('profile-name');
const profileRole = document.getElementById('profile-role');
const avatar = document.getElementById('avatar');
const registerName = document.getElementById('register-name');
const registerUsername = document.getElementById('register-username');
const registerEmail = document.getElementById('register-email');
const registerPassword = document.getElementById('register-password');
const loginUsername = document.getElementById('login-username');
const loginPassword = document.getElementById('login-password');
const fileButton = document.getElementById('file-btn');
const fileInput = document.getElementById('fileInp');
const tabs = document.querySelectorAll('.tab');
const profileBtn = document.getElementById('profile-btn');
const profileForm = document.getElementById('profile-form');
const profileNameInput = document.getElementById('profile-name-input');
const profileUsernameInput = document.getElementById('profile-username-input');
const profileEmailInput = document.getElementById('profile-email-input');
const profileAvatarInput = document.getElementById('profile-avatar-input');
const profileBioInput = document.getElementById('profile-bio-input');
const replyPreview = document.getElementById('reply-preview');
const uploadPreview = document.getElementById('upload-preview');
const uploadProgress = document.getElementById('upload-progress');
const uploadStatus = document.getElementById('upload-status');
const uploadBar = uploadProgress.querySelector('.upload-bar > span');

let activeUsers = [];
let myName = '';
let currentRecipient = 'GLOBAL';
let token = localStorage.getItem('teamHubToken');
let currentUser = null;
let typingTimer;
let darkMode = false;
let replyTarget = null;
let pendingUpload = null;

const append = (message, position, sender = null, meta = null) => {
  const messageElement = document.createElement('div');
  messageElement.className = `message ${position}`;
  const time = meta ? new Date(meta.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  const senderLabel = sender && sender !== myName ? sender : 'You';
  messageElement.innerHTML = `<div class="message-bubble" data-id="${meta?.id || ''}">${message}${time ? `<span class="timestamp">${time}</span>` : ''}</div>`;
  if (meta && meta.id) {
    const actions = document.createElement('div');
    actions.className = 'message-actions';
    if (position === 'right' && !meta.isFile) {
      actions.innerHTML = `<button data-action="edit" data-id="${meta.id}">Edit</button><button data-action="delete" data-id="${meta.id}">Delete</button><button data-action="reply" data-id="${meta.id}">Reply</button>`;
      messageElement.appendChild(actions);
    } else if (position === 'right' && meta.isFile) {
      actions.innerHTML = `<button data-action="delete" data-id="${meta.id}">Delete</button>`;
      messageElement.appendChild(actions);
    }
  }
  messageContainer.appendChild(messageElement);
  messageContainer.scrollTop = messageContainer.scrollHeight;
};

const appendFile = (data, position) => {
  const isImage = data.fileType?.startsWith('image/');
  const content = isImage ? `<a href="${data.fileUrl}" target="_blank"><img src="${data.fileUrl}" class="chat-image" /></a>` : `<a href="${data.fileUrl}" target="_blank">📄 ${data.fileName}</a>`;
  const messageElement = document.createElement('div');
  messageElement.className = `message ${position}`;
  messageElement.innerHTML = `<div class="message-bubble" data-id="${data.id || ''}"><strong>${data.sender === myName ? 'You' : data.sender}</strong><br />${content}</div>`;
  if (position === 'right' && data.id) {
    const actions = document.createElement('div');
    actions.className = 'message-actions';
    actions.innerHTML = `<button data-action="delete" data-id="${data.id}">Delete</button>`;
    messageElement.appendChild(actions);
  }
  messageContainer.appendChild(messageElement);
  messageContainer.scrollTop = messageContainer.scrollHeight;
};

const updateActiveUsersList = () => {
  if (!activeUsersList) return;
  activeUsersList.innerHTML = '';
  const groupItem = document.createElement('li');
  groupItem.textContent = '👥 Group Chat';
  groupItem.onclick = () => switchToChat('GLOBAL');
  groupItem.className = currentRecipient === 'GLOBAL' ? 'active-channel' : '';
  activeUsersList.appendChild(groupItem);
  activeUsers.forEach((user) => {
    if (user !== myName) {
      const userItem = document.createElement('li');
      userItem.textContent = user;
      userItem.onclick = () => switchToChat(user);
      userItem.className = currentRecipient === user ? 'active-channel' : '';
      activeUsersList.appendChild(userItem);
    }
  });
};

const switchToChat = (recipient) => {
  currentRecipient = recipient;
  messageContainer.innerHTML = '';
  recipientDisplay.textContent = recipient === 'GLOBAL' ? 'Group Chat' : `Private Chat with ${recipient}`;
  append(`--- Switched to ${recipient === 'GLOBAL' ? 'Group Chat' : `Private Chat with ${recipient}`} ---`, 'center');
  if (recipient !== 'GLOBAL') {
    socket.emit('request-private-history', recipient);
  }
  updateActiveUsersList();
};

const showReplyPreview = (message) => {
  replyTarget = message;
  replyPreview.classList.remove('hidden');
  replyPreview.innerHTML = `<strong>Replying to:</strong> ${message.message || message}`;
};

const resetComposeState = () => {
  replyTarget = null;
  replyPreview.classList.add('hidden');
  replyPreview.innerHTML = '';
  pendingUpload = null;
  uploadPreview.classList.add('hidden');
  uploadPreview.innerHTML = '';
  uploadProgress.classList.add('hidden');
  uploadBar.style.width = '0%';
  uploadStatus.textContent = '0%';
};

const displayMessageOrFile = (msg) => {
  const position = msg.sender === myName ? 'right' : 'left';
  if (msg.isFile) {
    try {
      const fileData = JSON.parse(msg.message);
      appendFile({ ...fileData, sender: msg.sender }, position);
    } catch (e) {
      append(`${msg.sender}: [File data corrupted]`, position);
    }
  } else {
    append(`${msg.sender === myName ? 'You' : msg.sender}: ${msg.message}`, position, msg.sender, msg);
  }
};

const saveSession = (user, authToken) => {
  currentUser = user;
  token = authToken;
  localStorage.setItem('teamHubToken', authToken);
  profileName.textContent = user.name || user.username;
  profileRole.textContent = user.role || 'Member';
  avatar.textContent = (user.name || user.username).charAt(0).toUpperCase();
  authModal.style.display = 'none';
  promptForName();
};

const promptForName = () => {
  const fallbackName = (currentUser?.name || currentUser?.username || '').trim();
  const suggestedName = fallbackName || `Guest${Math.floor(Math.random() * 900 + 100)}`;
  const name = suggestedName || window.prompt('Choose a display name to join the chat', 'Guest');
  if (name) {
    myName = name.trim();
    socket.emit('new-user-joined', myName);
  }
};

const handleAuth = async (event) => {
  event.preventDefault();
  const isRegister = document.querySelector('.tab.active').dataset.tab === 'register';
  const payload = isRegister ? {
    name: registerName.value,
    username: registerUsername.value,
    email: registerEmail.value,
    password: registerPassword.value,
  } : {
    username: loginUsername.value,
    password: loginPassword.value,
  };

  const response = await fetch('/api/auth/' + (isRegister ? 'register' : 'login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) {
    alert(data.message || 'Authentication failed');
    return;
  }
  saveSession(data.user, data.token);
};

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const message = messageInput.value.trim();
  if (!message) return;
  const payload = { message, replyTo: replyTarget?.id || null };
  if (currentRecipient === 'GLOBAL') {
    socket.emit('send', payload);
    append(`You: ${message}`, 'right', myName, { timestamp: new Date().toISOString(), id: Date.now() });
  } else {
    socket.emit('private-message', { recipientName: currentRecipient, message, replyTo: replyTarget?.id || null });
  }
  messageInput.value = '';
  resetComposeState();
});

messageInput.addEventListener('input', () => {
  socket.emit('typing', { recipientName: currentRecipient, isTyping: messageInput.value.length > 0 });
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => socket.emit('typing', { recipientName: currentRecipient, isTyping: false }), 1000);
});

fileButton.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  pendingUpload = file;
  uploadPreview.classList.remove('hidden');
  uploadPreview.innerHTML = `<strong>Selected file:</strong> ${file.name}`;
  uploadProgress.classList.remove('hidden');
  uploadBar.style.width = '20%';
  uploadStatus.textContent = '20%';
  const formData = new FormData();
  formData.append('file', file);
  append('Uploading file...', 'center');
  const response = await fetch('/api/uploads', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const result = await response.json();
  if (response.ok) {
    uploadBar.style.width = '100%';
    uploadStatus.textContent = '100%';
    const attachment = result.attachment;
    socket.emit('send-file', {
      recipientName: currentRecipient,
      fileUrl: attachment.fileUrl,
      fileName: attachment.fileName,
      fileType: attachment.fileType,
    });
    resetComposeState();
  }
});

tabs.forEach((tab) => tab.addEventListener('click', () => {
  tabs.forEach((item) => item.classList.remove('active'));
  tab.classList.add('active');
  const mode = tab.dataset.tab;
  registerName.style.display = mode === 'register' ? 'block' : 'none';
  registerUsername.style.display = mode === 'register' ? 'block' : 'none';
  registerEmail.style.display = mode === 'register' ? 'block' : 'none';
  registerPassword.style.display = mode === 'register' ? 'block' : 'none';
  loginUsername.style.display = mode === 'login' ? 'block' : 'none';
  loginPassword.style.display = mode === 'login' ? 'block' : 'none';
}));

authForm.addEventListener('submit', handleAuth);

logoutBtn.addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  localStorage.removeItem('teamHubToken');
  authModal.style.display = 'flex';
});

themeBtn.addEventListener('click', () => {
  darkMode = !darkMode;
  document.body.classList.toggle('dark', darkMode);
  themeBtn.textContent = darkMode ? '☀️ Light Mode' : '🌙 Dark Mode';
});

searchInput.addEventListener('input', async (event) => {
  const searchQuery = event.target.value;
  if (!searchQuery) return;
  const response = await fetch(`/api/messages/search?q=${encodeURIComponent(searchQuery)}`, { headers: { Authorization: `Bearer ${token}` } });
  const data = await response.json();
  messageContainer.innerHTML = '';
  data.forEach((msg) => displayMessageOrFile(msg));
});

socket.on('name-taken', () => {
  alert('That name is already in use.');
});

socket.on('user-joined', (userName) => {
  if (!activeUsers.includes(userName)) activeUsers.push(userName);
  updateActiveUsersList();
  append(`${userName} joined the room`, 'left');
});

socket.on('left', (userName) => {
  activeUsers = activeUsers.filter((user) => user !== userName);
  updateActiveUsersList();
  append(`${userName} left the room`, 'left');
});

socket.on('active-users', (usersList) => {
  activeUsers = usersList;
  updateActiveUsersList();
});

socket.on('receive', (data) => {
  if (currentRecipient === 'GLOBAL') {
    append(`${data.name}: ${data.message}`, 'left', data.name, data);
  }
});

socket.on('receive-file-group', (data) => {
  if (currentRecipient === 'GLOBAL') {
    appendFile({ ...data, sender: data.sender }, 'left');
  }
});

socket.on('receive-private', (data) => {
  if (currentRecipient === data.name) {
    append(`${data.name}: ${data.message}`, 'left', data.name, data);
  }
});

socket.on('private-message-sent', (data) => {
  append(`You: ${data.message}`, 'right', myName, data);
});

socket.on('file-sent-confirmation', (data) => {
  appendFile({ ...data, sender: myName }, 'right');
});

socket.on('chat-history', (messages) => {
  messages.forEach((msg) => displayMessageOrFile(msg));
});

socket.on('private-history-loaded', ({ history }) => {
  history.forEach((msg) => displayMessageOrFile(msg));
});

socket.on('message-edited', ({ messageId, text }) => {
  const target = messageContainer.querySelector(`[data-id="${messageId}"]`);
  if (target) {
    target.textContent = text;
  }
});

socket.on('message-deleted', ({ messageId }) => {
  const target = messageContainer.querySelector(`[data-id="${messageId}"]`);
  if (target) target.remove();
});

socket.on('read-receipt', ({ messageId }) => {
  const target = messageContainer.querySelector(`[data-id="${messageId}"]`);
  if (target) target.textContent = 'Read';
});

socket.on('user-typing', ({ sender, isTyping }) => {
  typingStatus.textContent = isTyping ? `${sender} is typing...` : 'Ready to collaborate';
});

if (token) {
  fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
    .then((response) => response.json())
    .then((data) => {
      if (data.user) {
        saveSession(data.user, token);
      }
    });
}

messageContainer.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  const id = button.dataset.id;
  if (action === 'reply') {
    const messageText = button.closest('.message').querySelector('.message-bubble').textContent;
    showReplyPreview({ id, message: messageText });
  }
  if (action === 'edit') {
    const newText = prompt('Edit your message', '');
    if (newText) {
      socket.emit('edit-message', { messageId: id, text: newText, recipientName: currentRecipient });
    }
  }
  if (action === 'delete') {
    socket.emit('delete-message', { messageId: id, recipientName: currentRecipient });
  }
});
