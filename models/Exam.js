const mongoose = require('mongoose');

const examSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: String,
  class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  startTime: { type: Date, required: true },
  endTime: { type: Date, required: true },
  duration: { type: Number, required: true },
  isActive: { type: Boolean, default: false },
  questions: [{
    type: { type: String, enum: ['multiple-choice', 'essay'], required: true },
    question: { type: String, required: true },
    options: [String],
    correctAnswer: String,
    points: { type: Number, default: 1 }
  }],
  attempts: [{
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    startedAt: Date,
    submittedAt: Date,
    answers: [{
      questionIndex: Number,
      answer: String
    }],
    score: Number,
    maxScore: Number,
    status: { type: String, enum: ['in-progress', 'submitted', 'graded'], default: 'in-progress' }
  }],
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Exam', examSchema);