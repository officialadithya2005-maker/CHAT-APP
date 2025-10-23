// index.js (COMPLETE SERVER CODE - CORRECTED)

// 1. Core Modules
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const Message = require('./messageschema'); // Import the schema
const path = require('path'); // KEPT: Correctly declared here
const multer = require('multer');

const app = express();
const server = http.createServer(app);
const PORT = 8000;

// *** REDUNDANT path REQUIREMENT REMOVED ***
// const path = require('path'); // This line was removed to fix the declaration error

// 2. Express Middleware
// Serve files from the 'public' directory (including the 'uploads' folder)
// NOTE: Assuming your 'public' folder is a sibling of the 'nodeserver' directory, 
// '../public' is correct. If 'public' is inside 'nodeserver', use './public' instead.
app.use(express.static(path.join(__dirname, '../public'))); 

// Route to serve the main HTML file at the root URL
app.get('/', (req, res) => {
    // This sends the index.html file when a user navigates to the root path
    res.sendFile(path.join(__dirname, '../public', 'index.html'));
});

// 3. Database Connection (*** CHANGE THIS URL TO YOUR MongoDB INSTANCE ***)
mongoose.connect('mongodb://localhost:27017/textme_chat', {
    useNewUrlParser: true,
    useUnifiedTopology: true,
}).then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// 4. File Upload (Multer) Configuration
const uploadDir = path.join(__dirname, '../public/uploads/'); 
// Note: uploads folder is typically created inside 'public' which is sibling to 'nodeserver'

// Configure Multer for file storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // Ensure the directory exists before starting the server
        cb(null, uploadDir); 
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname.replace(/ /g, "_"));
    }
});
const upload = multer({ storage: storage });

// **NEW EXPRESS ROUTE**: Handle file uploads via a REST POST request
app.post('/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).send('No file uploaded.');
    }
    // The URL where the file is publicly accessible (e.g., /uploads/filename.jpg)
    const fileUrl = `/uploads/${req.file.filename}`; 
    res.json({ fileUrl: fileUrl, fileName: req.file.originalname, fileType: req.file.mimetype });
});

// 5. Socket.IO Server Setup
const io = new Server(server, {
    cors: {
        origin: "*", // Allows connections from any client domain (good for development)
        methods: ["GET", "POST"]
    }
});

// 6. User Tracking
const users = {};          // Maps socket.id to username
const nameToSocketId = {}; // Maps username to socket.id

io.on('connection', (socket) => {
    console.log('🔗 A user connected:', socket.id);

    // -- Event 1: New User Joined --
    socket.on('new-user-joined', async (name) => {
        if (!name || nameToSocketId[name]) {
            socket.emit('name-taken'); 
            return;
        }

        console.log("New user:", name);
        users[socket.id] = name;
        nameToSocketId[name] = socket.id;
        socket.join(name); // Join a private room named after the user
        
        // Notify others
        socket.broadcast.emit('user-joined', name);

        // Send a list of currently connected users to the new user
        const activeUsers = Object.values(users).filter(u => u !== name);
        socket.emit('active-users', activeUsers);
        
        // Retrieve Group Chat History on connect
        try {
            const history = await Message.find({ recipient: 'GLOBAL' }).sort({ timestamp: 1 }).limit(100);
            socket.emit('chat-history', history);
        } catch (error) {
            console.error("Error fetching history:", error);
        }
    });

    // -- Event 2: Public (Group) Message --
    socket.on('send', async (message) => {
        const senderName = users[socket.id];
        if (!senderName) return;

        // Save message to DB as 'GLOBAL' recipient
        const newMessage = new Message({ sender: senderName, recipient: 'GLOBAL', message: message, isPrivate: false, isFile: false });
        await newMessage.save();

        // Broadcast to all others in the 'GLOBAL' group (everyone except sender)
        socket.broadcast.emit('receive', { message: message, name: senderName });
    });

    // -- Event 3: Private Message --
    socket.on('private-message', async ({ recipientName, message }) => {
        const senderName = users[socket.id];
        if (!senderName || !recipientName) return;
        
        // Save Private Message to DB
        const newMessage = new Message({ sender: senderName, recipient: recipientName, message: message, isPrivate: true, isFile: false });
        await newMessage.save();

        // Send to the recipient's private room
        io.to(recipientName).emit('receive-private', { message: message, name: senderName });
        
        // Send confirmation back to the sender
        socket.emit('private-message-sent', { message: message, name: recipientName });
    });

    // -- Event 4: Request for Private History --
    socket.on('request-private-history', async (otherUserName) => {
        const myName = users[socket.id];
        if (!myName || !otherUserName) return;

        try {
            // Find messages between the two users
            const history = await Message.find({
                $or: [
                    { sender: myName, recipient: otherUserName, isPrivate: true },
                    { sender: otherUserName, recipient: myName, isPrivate: true }
                ]
            }).sort({ timestamp: 1 }).limit(50);
            
            socket.emit('private-history-loaded', { otherUser: otherUserName, history: history });
        } catch (error) {
            console.error("Error fetching private history:", error);
        }
    });

    // -- Event 5: Send File --
    socket.on('send-file', async ({ recipientName, fileUrl, fileName, fileType }) => {
        const senderName = users[socket.id];
        if (!senderName || !recipientName) return;

        const isPrivate = recipientName !== 'GLOBAL';
        const fileData = { fileUrl, fileName, fileType };
        
        // Store file metadata as a JSON string message
        const fileMessageContent = JSON.stringify(fileData);

        const newMessage = new Message({ 
            sender: senderName, 
            recipient: recipientName, 
            message: fileMessageContent, 
            isPrivate: isPrivate,
            isFile: true 
        });
        await newMessage.save();

        const data = { sender: senderName, fileUrl, fileName, fileType };

        if (isPrivate) {
            // Send to recipient
            io.to(recipientName).emit('receive-file-private', data);
            // Send back to sender
            socket.emit('file-sent-confirmation', { ...data, recipient: recipientName });
        } else {
            // Send to all others in the group
            socket.broadcast.emit('receive-file-group', data);
        }
    });
    
    // -- Event 6: Disconnect --
    socket.on('disconnect', () => {
        const name = users[socket.id];
        if (name) {
            console.log("❌ User disconnected:", name);
            socket.broadcast.emit('left', name);
            socket.broadcast.emit('user-left-private', name); // Notify for user list update
            delete users[socket.id];
            delete nameToSocketId[name];
        }
    });
});

server.listen(PORT, () => {
    console.log(`✅ Server running at http://localhost:${PORT}`);
    // You should now be able to open http://localhost:8000/ in your browser!
});