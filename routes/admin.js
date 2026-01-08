const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');
const School = require('../models/School');
const User = require('../models/User');
const Class = require('../models/Class');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

const checkAdmin = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ message: 'No token provided' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'nexusplay-jwt-secret');
    const user = await User.findById(decoded.userId);
    
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    
    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
};

router.use(checkAdmin);

router.post('/register-school', async (req, res) => {
  try {
    const { schoolName, address, city, province, principalName, contactEmail, contactPhone, teachers, students } = req.body;
    
    const school = new School({
      name: schoolName,
      address,
      city,
      province,
      principalName,
      contactEmail,
      contactPhone
    });
    
    await school.save();
    
    const teacherPromises = JSON.parse(teachers).map(async (teacher) => {
      const tempPassword = Math.random().toString(36).slice(-8);
      const user = new User({
        name: teacher.name,
        email: teacher.email,
        password: tempPassword,
        role: 'teacher',
        school: school._id
      });
      await user.save();
      
      school.teachers.push(user._id);
      
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: teacher.email,
        subject: 'Welcome to NexusPlay Class',
        html: `
          <h2>Welcome to NexusPlay Class!</h2>
          <p>Your teacher account has been created for ${schoolName}.</p>
          <p><strong>Email:</strong> ${teacher.email}</p>
          <p><strong>Temporary Password:</strong> ${tempPassword}</p>
          <p>Please login and change your password immediately.</p>
          <p><a href="${process.env.APP_URL || 'http://localhost:3000'}/login">Login Here</a></p>
        `
      };
      
      await transporter.sendMail(mailOptions);
      return user;
    });
    
    const studentPromises = JSON.parse(students).map(async (student) => {
      const tempPassword = Math.random().toString(36).slice(-8);
      const user = new User({
        name: student.name,
        email: student.email,
        password: tempPassword,
        role: 'student',
        school: school._id
      });
      await user.save();
      
      school.students.push(user._id);
      
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: student.email,
        subject: 'Welcome to NexusPlay Class',
        html: `
          <h2>Welcome to NexusPlay Class!</h2>
          <p>Your student account has been created for ${schoolName}.</p>
          <p><strong>Email:</strong> ${student.email}</p>
          <p><strong>Temporary Password:</strong> ${tempPassword}</p>
          <p>Please login and change your password immediately.</p>
          <p><a href="${process.env.APP_URL || 'http://localhost:3000'}/login">Login Here</a></p>
        `
      };
      
      await transporter.sendMail(mailOptions);
      return user;
    });
    
    await Promise.all([...teacherPromises, ...studentPromises]);
    await school.save();
    
    res.status(201).json({ message: 'School registered successfully', school });
  } catch (error) {
    res.status(500).json({ message: 'Failed to register school', error: error.message });
  }
});

router.get('/schools', async (req, res) => {
  try {
    const schools = await School.find()
      .populate('teachers', 'name email')
      .populate('students', 'name email')
      .sort({ createdAt: -1 });
    
    res.json(schools);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch schools', error: error.message });
  }
});

router.get('/schools/:schoolId/teachers', async (req, res) => {
  try {
    const teachers = await User.find({ school: req.params.schoolId, role: 'teacher' });
    res.json(teachers);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch teachers', error: error.message });
  }
});

router.get('/schools/:schoolId/students', async (req, res) => {
  try {
    const students = await User.find({ school: req.params.schoolId, role: 'student' });
    res.json(students);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch students', error: error.message });
  }
});

router.get('/schools/:schoolId/classes', async (req, res) => {
  try {
    const classes = await Class.find({ school: req.params.schoolId })
      .populate('teacher', 'name email')
      .populate('students', 'name');
    
    res.json(classes);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch classes', error: error.message });
  }
});

module.exports = router;