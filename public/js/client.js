// js/client.js (COMPLETE CLIENT CODE)

const socket=io('http://localhost:8000');

// DOM Elements
const form= document.getElementById('send-container');
const messageInput=document.getElementById('messageInp')
const messageContainer=document.querySelector(".container")
const activeUsersList = document.getElementById('active-users-list'); // Assumes you add this <ul>
const recipientDisplay = document.getElementById('recipient-display'); // Assumes you add this <span>

var audio=new Audio('ting.mp3');

// NEW GLOBAL VARS FOR PRIVATE CHAT STATE
let activeUsers = [];
let myName;
let currentRecipient = 'GLOBAL'; // Default: Group Chat

// --- UTILITY FUNCTIONS ---

// Reusable function to append a text message to the chat container
const append=(message,position, sender=null)=>{
    const messageElement=document.createElement('div');
    messageElement.innerText=message;
    messageElement.classList.add('message');
    messageElement.classList.add(position);
    messageContainer.append(messageElement);
    // Scroll to the latest message
    messageContainer.scrollTop = messageContainer.scrollHeight;
    
    if(position=='left' && currentRecipient === (sender || 'GLOBAL')){
        audio.play();
    }
}

// Helper to display a file/photo
const appendFile = (data, position) => {
    const isImage = data.fileType.startsWith('image/');
    let content;

    if (isImage) {
        content = `<a href="${data.fileUrl}" target="_blank"><img src="${data.fileUrl}" class="chat-image" alt="${data.fileName}"></a>`;
    } else {
        content = `<a href="${data.fileUrl}" target="_blank">📄 ${data.fileName} (Download)</a>`;
    }
    
    // Create the message element
    const messageElement = document.createElement('div');
    messageElement.innerHTML = `<strong>${data.sender === myName ? 'You' : data.sender}</strong>: ${content}`;
    messageElement.classList.add('message', position);
    
    messageContainer.append(messageElement);
    messageContainer.scrollTop = messageContainer.scrollHeight;
    
    if(position === 'left'){
        audio.play();
    }
}

// Handle displaying all messages (text or file) from history
const displayMessageOrFile = (msg, myName) => {
    const position = msg.sender === myName ? 'right' : 'left';
    
    if (msg.isFile) {
        try {
            const fileData = JSON.parse(msg.message);
            appendFile({ ...fileData, sender: msg.sender }, position);
        } catch (e) {
            // Fallback if file data is corrupted
            append(`${msg.sender}: [File data corrupted]`, position);
        }
    } else {
        const displayMessage = position === 'right' ? `${msg.message}` : `${msg.sender} : ${msg.message}`;
        append(displayMessage, position, msg.sender);
    }
};

// Update the list of active users on the sidebar (Placeholder)
const updateActiveUsersList = () => {
    if (!activeUsersList) return;
    activeUsersList.innerHTML = '';
    
    // Add Group Chat button
    const groupItem = document.createElement('li');
    groupItem.innerText = '👥 Group Chat (GLOBAL)';
    groupItem.onclick = () => switchToChat('GLOBAL');
    groupItem.style.fontWeight = currentRecipient === 'GLOBAL' ? 'bold' : 'normal';
    activeUsersList.appendChild(groupItem);

    // Add private chat users
    activeUsers.forEach(user => {
        if (user !== myName) {
            const userItem = document.createElement('li');
            userItem.innerText = user;
            userItem.onclick = () => switchToChat(user);
            userItem.style.fontWeight = currentRecipient === user ? 'bold' : 'normal';
            activeUsersList.appendChild(userItem);
        }
    });
};

// Function to switch chat view
const switchToChat = (recipient) => {
    if (currentRecipient === recipient) return;

    currentRecipient = recipient;
    messageContainer.innerHTML = ''; // Clear the current chat view
    
    const display = recipient === 'GLOBAL' ? 'Group Chat' : `Private Chat with ${recipient}`;
    recipientDisplay.innerText = display; // Update UI header

    append(`--- Switched to ${display} ---`, 'center');
    
    if (recipient === 'GLOBAL') {
        socket.emit('request-group-history'); // Could be optimized by storing on client
    } else {
        socket.emit('request-private-history', recipient);
    }
    updateActiveUsersList(); // Highlight the new recipient
};

// --- INITIALIZATION ---

const promptForName = () => {
    const name = prompt("Enter your name to join");
    if (name) {
        myName = name;
        socket.emit('new-user-joined', name);
    } else {
        promptForName(); // Try again if the user cancels or enters nothing
    }
};
promptForName();

// --- SENDING LOGIC (Text and File) ---

// 1. Handle outgoing text message
form.addEventListener('submit',(e)=>{
    e.preventDefault();
    const message=messageInput.value;
    if (message.trim() === '') return;
    
    if (currentRecipient === 'GLOBAL') {
        socket.emit('send',message);
        append(`You: ${message}`,'right', myName); // Display immediately
    } else {
        socket.emit('private-message', { recipientName: currentRecipient, message: message });
        // The display will be handled by the 'private-message-sent' event from the server
    }
    
    messageInput.value=''
})

// 2. File Upload Button Logic (Requires manual addition to index.html)
const fileButton = document.getElementById('file-btn');
const fileInput = document.getElementById('fileInp');

if (fileButton && fileInput) {
    fileButton.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        append(`Uploading ${file.name}...`, 'center');

        try {
            // 1. Upload the file via REST
            const formData = new FormData();
            formData.append('file', file);

            const response = await fetch('/upload', {
                method: 'POST',
                body: formData,
            });
            const result = await response.json();

            // 2. Send the file info via Socket.IO
            const recipient = currentRecipient;
            socket.emit('send-file', {
                recipientName: recipient,
                fileUrl: result.fileUrl,
                fileName: result.fileName,
                fileType: result.fileType
            });

        } catch (error) {
            console.error("File upload failed:", error);
            append(`File upload failed for ${file.name}.`, 'center');
        }
        fileInput.value = '';
    });
}


// --- INCOMING SOCKET EVENTS ---

// 1. User/Connection Events
socket.on('name-taken', () => {
    alert("Name is already in use or invalid. Please choose another.");
    promptForName();
});

socket.on('user-joined',user_name=>{ 
    if (!activeUsers.includes(user_name)) activeUsers.push(user_name);
    updateActiveUsersList();
    if (currentRecipient === 'GLOBAL') {
        append(`${user_name} joined the chat`,'right');
    }
})

socket.on('left', user_name => { 
    if (currentRecipient === 'GLOBAL') {
        append(`${user_name} left the chat `,'left');
    }
});

socket.on('user-left-private', user_name => { 
    activeUsers = activeUsers.filter(u => u !== user_name);
    updateActiveUsersList();
});

socket.on('active-users', usersList => {
    activeUsers = usersList;
    updateActiveUsersList();
});

// 2. Message/History Events

// Group Chat (Text)
socket.on('receive',data=>{ 
    if (currentRecipient === 'GLOBAL') {
        append(`${data.name} : ${data.message} `,'left', data.name);
    } else {
        console.log(`New group message from ${data.name}.`); // Notification
    }
})

// Group Chat (File)
socket.on('receive-file-group', data => {
    if (currentRecipient === 'GLOBAL') {
        appendFile({ ...data, sender: data.sender }, 'left');
    } else {
         console.log(`New group file from ${data.sender}: ${data.fileName}`); // Notification
    }
});

// Private Chat (Text)
socket.on('receive-private', data => { 
    if (currentRecipient === data.name) {
        append(`${data.name} : ${data.message}`, 'left', data.name);
    } else {
        console.log(`New private message from ${data.name}: ${data.message}`); // Notification
        audio.play(); // Play sound for notification
    }
});

// Private Chat (File)
socket.on('receive-file-private', data => {
    if (currentRecipient === data.sender) {
        appendFile({ ...data, sender: data.sender }, 'left');
    } else {
        console.log(`New private file from ${data.sender}: ${data.fileName}`); // Notification
        audio.play();
    }
});

// Confirmation for the sender (Text)
socket.on('private-message-sent', data => {
    if (currentRecipient === data.name) {
        append(`You: ${data.message}`, 'right', myName);
    }
});

// Confirmation for the sender (File)
socket.on('file-sent-confirmation', data => {
    if (currentRecipient === data.recipient) {
        appendFile({ ...data, sender: myName }, 'right');
    }
});

// History Loading (Group)
socket.on('chat-history', messages => {
    if (currentRecipient === 'GLOBAL') {
        messages.forEach(msg => displayMessageOrFile(msg, myName));
        append(`--- Welcome, ${myName}. Group History loaded. ---`, 'center');
    }
});

// History Loading (Private)
socket.on('private-history-loaded', ({ otherUser, history }) => {
    if (currentRecipient === otherUser) {
        history.forEach(msg => displayMessageOrFile(msg, myName));
        append(`--- End of chat with ${otherUser} ---`, 'center');
    }
}); 