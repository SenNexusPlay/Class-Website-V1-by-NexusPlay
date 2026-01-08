const express = require('express');
const router = express.Router();
const Class = require('../models/Class');
const User = require('../models/User');
const crypto = require('crypto');

function generateClassToken() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

router.post('/create', async (req, res) => {
  try {
    const { name, description, subject, teacherId } = req.body;
    const token = generateClassToken();
    
    const newClass = new Class({
      name,
      description,
      subject,
      teacher: teacherId,
      token
    });
    
    await newClass.save();
    
    await User.findByIdAndUpdate(teacherId, { $push: { classes: newClass._id } });
    
    res.status(201).json({ message: 'Class created successfully', class: newClass });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create class', error: error.message });
  }
});

router.post('/join', async (req, res) => {
  try {
    const { token, studentId } = req.body;
    
    const classRoom = await Class.findOne({ token });
    if (!classRoom) {
      return res.status(404).json({ message: 'Invalid class token' });
    }
    
    if (classRoom.students.includes(studentId)) {
      return res.status(400).json({ message: 'Already enrolled in this class' });
    }
    
    classRoom.students.push(studentId);
    await classRoom.save();
    
    await User.findByIdAndUpdate(studentId, { $push: { classes: classRoom._id } });
    
    res.json({ message: 'Successfully joined class', class: classRoom });
  } catch (error) {
    res.status(500).json({ message: 'Failed to join class', error: error.message });
  }
});

router.get('/teacher/:teacherId', async (req, res) => {
  try {
    const teacherId = req.params.teacherId;
    
    //Validasi
    if (!teacherId || teacherId === 'undefined') {
      return res.status(400).json({ message: 'Invalid teacher ID' });
    }

    const classes = await Class.find({ teacher: teacherId })
      .populate('students', 'name email')
      .populate('teacher', 'name email');
    
    res.json(classes || []);
  } catch (error) {
    console.error('Error fetching classes:', error);
    res.status(500).json({ message: 'Failed to fetch classes', error: error.message });
  }
});

router.get('/student/:studentId', async (req, res) => {
  try {
    const classes = await Class.find({ students: req.params.studentId })
      .populate('teacher', 'name email')
      .populate('students', 'name email');
    
    res.json(classes);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch classes', error: error.message });
  }
});

router.get('/:classId', async (req, res) => {
  try {
    const classData = await Class.findById(req.params.classId)
      .populate('teacher', 'name email')
      .populate('students', 'name email')
      .populate('assignments.submissions.student', 'name email')
      .populate('assignments.createdBy', 'name email')
      .populate('exams.attempts.student', 'name email')
      .populate('exams.createdBy', 'name email')
      .populate('materials.uploadedBy', 'name email');
    
    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    res.json(classData);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch class', error: error.message });
  }
});

router.post('/:classId/attendance', async (req, res) => {
  try {
    const { date, studentId, status } = req.body;
    const classRoom = await Class.findById(req.params.classId);
    
    let attendanceRecord = classRoom.attendance.find(a => 
      new Date(a.date).toDateString() === new Date(date).toDateString()
    );
    
    if (!attendanceRecord) {
      attendanceRecord = { date: new Date(date), students: [] };
      classRoom.attendance.push(attendanceRecord);
    }
    
    const studentAttendance = attendanceRecord.students.find(s => s.student.toString() === studentId);
    if (studentAttendance) {
      studentAttendance.status = status;
      studentAttendance.timestamp = new Date();
    } else {
      attendanceRecord.students.push({ student: studentId, status, timestamp: new Date() });
    }
    
    await classRoom.save();
    res.json({ message: 'Attendance recorded', attendance: classRoom.attendance });
  } catch (error) {
    res.status(500).json({ message: 'Failed to record attendance', error: error.message });
  }
});

module.exports = router;