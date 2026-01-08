const express = require('express');
const router = express.Router();
const Exam = require('../models/Exam');
const Class = require('../models/Class');
const User = require('../models/User');

router.post('/create', async (req, res) => {
  try {
    const { title, description, classId, teacherId, startTime, endTime, duration, questions } = req.body;
    
    const exam = new Exam({
      title,
      description,
      class: classId,
      teacher: teacherId,
      startTime,
      endTime,
      duration,
      questions: JSON.parse(questions)
    });
    
    await exam.save();
    
    await Class.findByIdAndUpdate(classId, { $push: { exams: exam._id } });
    
    const classRoom = await Class.findById(classId).populate('students');
    classRoom.students.forEach(async (student) => {
      await User.findByIdAndUpdate(student._id, {
        $push: {
          notifications: {
            type: 'exam',
            message: `New exam scheduled: ${title}`,
            link: `/exam/${exam._id}`,
            read: false
          }
        }
      });
    });
    
    if (global.io) {
      global.io.to(classId).emit('new-exam', exam);
    }
    
    res.status(201).json({ message: 'Exam created successfully', exam });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create exam', error: error.message });
  }
});

router.post('/:examId/start', async (req, res) => {
  try {
    const { studentId } = req.body;
    const exam = await Exam.findById(req.params.examId);
    
    const existingAttempt = exam.attempts.find(a => a.student.toString() === studentId);
    if (existingAttempt) {
      return res.status(400).json({ message: 'Exam already started', attempt: existingAttempt });
    }
    
    const attempt = {
      student: studentId,
      startedAt: new Date(),
      answers: [],
      status: 'in-progress'
    };
    
    exam.attempts.push(attempt);
    await exam.save();
    
    const examData = exam.toObject();
    examData.questions = examData.questions.map(q => {
      const question = { ...q };
      delete question.correctAnswer;
      return question;
    });
    
    res.json({ message: 'Exam started', exam: examData, attemptIndex: exam.attempts.length - 1 });
  } catch (error) {
    res.status(500).json({ message: 'Failed to start exam', error: error.message });
  }
});

router.post('/:examId/submit', async (req, res) => {
  try {
    const { studentId, answers } = req.body;
    const exam = await Exam.findById(req.params.examId);
    
    const attempt = exam.attempts.find(a => a.student.toString() === studentId && a.status === 'in-progress');
    if (!attempt) {
      return res.status(404).json({ message: 'Active exam attempt not found' });
    }
    
    attempt.answers = answers;
    attempt.submittedAt = new Date();
    attempt.status = 'submitted';
    
    let totalScore = 0;
    let maxScore = 0;
    let hasEssay = false;
    
    exam.questions.forEach((question, index) => {
      maxScore += question.points;
      const studentAnswer = answers.find(a => a.questionIndex === index);
      
      if (question.type === 'multiple-choice' && studentAnswer) {
        if (studentAnswer.answer === question.correctAnswer) {
          totalScore += question.points;
        }
      } else if (question.type === 'essay') {
        hasEssay = true;
      }
    });
    
    if (!hasEssay) {
      attempt.score = totalScore;
      attempt.maxScore = maxScore;
      attempt.status = 'graded';
    } else {
      attempt.maxScore = maxScore;
    }
    
    await exam.save();
    
    res.json({ message: 'Exam submitted successfully', score: hasEssay ? null : totalScore, maxScore, requiresManualGrading: hasEssay });
  } catch (error) {
    res.status(500).json({ message: 'Failed to submit exam', error: error.message });
  }
});

router.post('/:examId/grade-essay', async (req, res) => {
  try {
    const { studentId, questionIndex, points } = req.body;
    const exam = await Exam.findById(req.params.examId);
    
    const attempt = exam.attempts.find(a => a.student.toString() === studentId && a.status === 'submitted');
    if (!attempt) {
      return res.status(404).json({ message: 'Submitted exam not found' });
    }
    
    if (!attempt.score) attempt.score = 0;
    attempt.score += points;
    
    const allEssaysGraded = exam.questions.every((q, idx) => {
      if (q.type === 'essay') {
        return attempt.answers.some(a => a.questionIndex === idx && a.gradedPoints !== undefined);
      }
      return true;
    });
    
    if (allEssaysGraded) {
      attempt.status = 'graded';
      
      await User.findByIdAndUpdate(studentId, {
        $push: {
          notifications: {
            type: 'grade',
            message: `Your exam "${exam.title}" has been graded`,
            link: `/exam/${exam._id}`,
            read: false
          }
        }
      });
    }
    
    await exam.save();
    
    res.json({ message: 'Essay graded successfully', attempt });
  } catch (error) {
    res.status(500).json({ message: 'Failed to grade essay', error: error.message });
  }
});

router.patch('/:examId/toggle', async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.examId);
    exam.isActive = !exam.isActive;
    await exam.save();
    
    res.json({ message: 'Exam status updated', isActive: exam.isActive });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update exam status', error: error.message });
  }
});

router.get('/class/:classId', async (req, res) => {
  try {
    const exams = await Exam.find({ class: req.params.classId })
      .populate('teacher', 'name')
      .sort({ startTime: -1 });
    
    res.json(exams);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch exams', error: error.message });
  }
});

router.get('/:examId', async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.examId)
      .populate('teacher', 'name')
      .populate('attempts.student', 'name email');
    
    res.json(exam);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch exam', error: error.message });
  }
});

module.exports = router;