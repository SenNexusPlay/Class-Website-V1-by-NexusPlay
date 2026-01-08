const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Class = require('../models/Class');

// Setup folder
const assignmentsDir = path.join(__dirname, '..', 'uploads', 'assignments');
const submissionsDir = path.join(__dirname, '..', 'uploads', 'submissions');

if (!fs.existsSync(assignmentsDir)) {
  fs.mkdirSync(assignmentsDir, { recursive: true });
  console.log('✅ Created assignments folder');
}
if (!fs.existsSync(submissionsDir)) {
  fs.mkdirSync(submissionsDir, { recursive: true });
  console.log('✅ Created submissions folder');
}

// Multer assignment
const assignmentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, assignmentsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const assignmentUpload = multer({
  storage: assignmentStorage,
  limits: { fileSize: 10 * 1024 * 1024 }
});

// Multer submission
const submissionStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, submissionsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const submissionUpload = multer({
  storage: submissionStorage,
  limits: { fileSize: 10 * 1024 * 1024 }
});

// Buat Tugas
router.post('/create', assignmentUpload.array('attachments', 5), async (req, res) => {
  try {
    console.log('\n📝 === Create Assignment Request ===');
    console.log('Body:', req.body);
    console.log('Files:', req.files ? req.files.length : 0);

    const { title, description, classId, teacherId, dueDate, maxScore } = req.body;

    if (!title || !classId || !teacherId || !dueDate || !maxScore) {
      console.log('❌ Missing required fields');
      return res.status(400).json({ message: 'Missing required fields' });
    }

    console.log('🔍 Finding class:', classId);
    const classData = await Class.findById(classId);
    if (!classData) {
      console.log('❌ Class not found');
      return res.status(404).json({ message: 'Class not found' });
    }

    console.log('✅ Class found:', classData.name);

    if (classData.teacher.toString() !== teacherId) {
      console.log('❌ Not authorized');
      return res.status(403).json({ message: 'Not authorized' });
    }

    const attachments = req.files ? req.files.map(file => ({
      fileName: file.originalname,
      filePath: `/uploads/assignments/${file.filename}`,
      fileSize: file.size
    })) : [];

    const assignment = {
      title,
      description: description || '',
      dueDate: new Date(dueDate),
      maxScore: parseInt(maxScore),
      attachments,
      createdBy: teacherId,
      createdAt: new Date(),
      submissions: []
    };

    console.log('💾 Saving assignment:', assignment.title);
    
    if (!classData.assignments) {
      classData.assignments = [];
    }
    
    classData.assignments.push(assignment);
    await classData.save();

    console.log('✅ Assignment created successfully');
    console.log('=== Create Complete ===\n');

    if (global.io) {
      global.io.to(classId).emit('new-assignment', {
        classId,
        assignment
      });
    }

    res.status(201).json({
      message: 'Assignment created successfully',
      assignment
    });
  } catch (error) {
    console.error('❌ Create assignment error:', error);
    console.error('Stack:', error.stack);
    res.status(500).json({ message: 'Failed to create assignment', error: error.message });
  }
});

// Kumpul Tugas
router.post('/submit', submissionUpload.array('files', 10), async (req, res) => {
  try {
    console.log('\n📤 === Submit Assignment Request ===');
    console.log('Body:', req.body);
    console.log('Files:', req.files ? req.files.length : 0);

    const { assignmentId, studentId, comments } = req.body;

    if (!req.files || req.files.length === 0) {
      console.log('❌ No files uploaded');
      return res.status(400).json({ message: 'No files uploaded' });
    }

    if (!assignmentId || !studentId) {
      console.log('❌ Missing required fields');
      return res.status(400).json({ message: 'Missing required fields' });
    }

    console.log('🔍 Finding assignment:', assignmentId);
    const classData = await Class.findOne({ 'assignments._id': assignmentId });
    if (!classData) {
      console.log('❌ Assignment not found');
      return res.status(404).json({ message: 'Assignment not found' });
    }

    const assignment = classData.assignments.id(assignmentId);
    if (!assignment) {
      console.log('❌ Assignment not found in class');
      return res.status(404).json({ message: 'Assignment not found' });
    }

    console.log('✅ Assignment found:', assignment.title);

    //cek
    const existingSubmission = assignment.submissions.find(
      s => s.student.toString() === studentId
    );

    if (existingSubmission) {
      console.log('❌ Already submitted');
      req.files.forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
      return res.status(400).json({ message: 'Assignment already submitted' });
    }

    const files = req.files.map(file => ({
      fileName: file.originalname,
      filePath: `/uploads/submissions/${file.filename}`,
      fileSize: file.size
    }));

    const submission = {
      student: studentId,
      submittedAt: new Date(),
      files,
      comments: comments || '',
      status: 'submitted'
    };

    console.log('💾 Saving submission');
    assignment.submissions.push(submission);
    await classData.save();

    console.log('✅ Assignment submitted successfully');
    console.log('=== Submit Complete ===\n');

    res.status(201).json({
      message: 'Assignment submitted successfully',
      submission
    });
  } catch (error) {
    console.error('❌ Submit assignment error:', error);
    console.error('Stack:', error.stack);
    
    if (req.files) {
      req.files.forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
    }
    
    res.status(500).json({ message: 'Failed to submit assignment', error: error.message });
  }
});

// Nilai
router.post('/:assignmentId/grade', async (req, res) => {
  try {
    console.log('\n📊 === Grade Assignment Request ===');
    console.log('Assignment ID:', req.params.assignmentId);
    console.log('Body:', req.body);

    const { submissionId, grade, feedback } = req.body;

    if (grade === undefined) {
      console.log('❌ Grade is required');
      return res.status(400).json({ message: 'Grade is required' });
    }

    console.log('🔍 Finding assignment:', req.params.assignmentId);
    const classData = await Class.findOne({ 'assignments._id': req.params.assignmentId });
    if (!classData) {
      console.log('❌ Assignment not found');
      return res.status(404).json({ message: 'Assignment not found' });
    }

    const assignment = classData.assignments.id(req.params.assignmentId);
    if (!assignment) {
      console.log('❌ Assignment not found in class');
      return res.status(404).json({ message: 'Assignment not found' });
    }

    console.log('✅ Assignment found:', assignment.title);

    const submission = assignment.submissions.id(submissionId);
    if (!submission) {
      console.log('❌ Submission not found');
      return res.status(404).json({ message: 'Submission not found' });
    }

    console.log('💾 Saving grade:', grade);
    submission.grade = parseFloat(grade);
    submission.feedback = feedback || '';
    submission.gradedAt = new Date();
    submission.status = 'graded';

    await classData.save();

    console.log('✅ Grade saved successfully');
    console.log('=== Grade Complete ===\n');

    res.json({
      message: 'Grade saved successfully',
      submission
    });
  } catch (error) {
    console.error('❌ Grade assignment error:', error);
    console.error('Stack:', error.stack);
    res.status(500).json({ message: 'Failed to save grade', error: error.message });
  }
});

module.exports = router;