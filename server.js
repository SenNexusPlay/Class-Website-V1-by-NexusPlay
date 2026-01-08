const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const cors = require('cors');
const path = require('path');
const http = require('http');
const socketIO = require('socket.io');
const fs = require('fs');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIO(server);

// Auto-create upload folders
const uploadFolders = [
  'uploads',
  'uploads/materials',
  'uploads/assignments',
  'uploads/submissions',
  'uploads/exams',
  'uploads/profiles'
];

console.log('📁 Checking upload folders...');
uploadFolders.forEach(folder => {
  const folderPath = path.join(__dirname, folder);
  if (!fs.existsSync(folderPath)) {
    fs.mkdirSync(folderPath, { recursive: true });
    console.log(`  ✅ Created: ${folder}`);
  }
});
console.log('✓ All folders ready\n');

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

app.use(session({
  secret: process.env.SESSION_SECRET || 'nexusplay-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/nexusplay-class')
  .then(() => {
    console.log('✅ MongoDB Connected Successfully!');
  })
  .catch(err => {
    console.error('❌ MongoDB Connection Error:', err.message);
    process.exit(1);
  });

mongoose.connection.on('connected', () => {
  console.log('📊 Mongoose connected to MongoDB');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ Mongoose connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('⚠️  Mongoose disconnected from MongoDB');
});

// Import routes
const authRoutes = require('./routes/auth');
const classRoutes = require('./routes/class');
const assignmentRoutes = require('./routes/assignment');
const examRoutes = require('./routes/exam');
const materialRoutes = require('./routes/material');
const adminRoutes = require('./routes/admin');
const notificationRoutes = require('./routes/notification');

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/class', classRoutes);
app.use('/api/assignment', assignmentRoutes);
app.use('/api/exam', examRoutes);
app.use('/api/material', materialRoutes); 
app.use('/api/admin', adminRoutes);
app.use('/api/notification', notificationRoutes);
app.use('/api/class', classRoutes);

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'index.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'login.html'));
});

app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'register.html'));
});

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'dashboard-student.html'));
});

app.get('/teacher/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'dashboard-teacher.html'));
});

app.get('/teacher/classes', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'dashboard-teacher.html'));
});

app.get('/teacher/assignments', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'dashboard-teacher.html'));
});

app.get('/teacher/exams', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'dashboard-teacher.html'));
});

app.get('/teacher/materials', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'dashboard-teacher.html'));
});

app.get('/teacher/attendance', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'dashboard-teacher.html'));
});

app.get('/teacher/analytics', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'dashboard-teacher.html'));
});

app.get('/admin/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'admin-dashboard.html'));
});

app.get('/class/:classId', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'class-detail.html'));
});

app.get('/upload-material', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'upload-material.html'));
});

app.get('/create-assignment', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'create-assignment.html'));
});

app.get('/create-exam', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'create-exam.html'));
});

app.get('/submit-assignment', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'submit-assignment.html'));
});

app.get('/grade-submissions', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'grade-submissions.html'));
});

app.get('/view-grades', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'view-grades.html'));
});

app.get('/exam/:examId', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'take-exam.html'));
});

// Socket.io
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);
  
  socket.on('join-class', (classId) => {
    socket.join(classId);
    console.log(`User ${socket.id} joined class ${classId}`);
  });
  
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

global.io = io;

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 NexusPlay Class running on port ${PORT}`);
  console.log(`🌐 Open http://localhost:${PORT}`);
});