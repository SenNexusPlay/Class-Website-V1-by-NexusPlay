const mongoose = require("mongoose");

const classSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  description: String,
  subject: String,
  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  students: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  ],
  token: {
    type: String,
    required: true,
    unique: true,
  },

  materials: [
    {
      title: String,
      description: String,
      fileName: String,
      filePath: String,
      fileSize: Number,
      uploadedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      createdAt: {
        type: Date,
        default: Date.now,
      },
    },
  ],

  assignments: [
    {
      title: String,
      description: String,
      dueDate: Date,
      maxScore: Number,
      attachments: [
        {
          fileName: String,
          filePath: String,
          fileSize: Number,
        },
      ],
      submissions: [
        {
          student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
          },
          submittedAt: Date,
          files: [
            {
              fileName: String,
              filePath: String,
              fileSize: Number,
            },
          ],
          comments: String,
          grade: Number,
          feedback: String,
          gradedAt: Date,
          status: {
            type: String,
            enum: ["submitted", "graded"],
            default: "submitted",
          },
        },
      ],
      createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      createdAt: {
        type: Date,
        default: Date.now,
      },
    },
  ],

  exams: [
    {
      title: String,
      description: String,
      startTime: Date,
      endTime: Date,
      duration: Number,
      questions: [
        {
          type: {
            type: String,
            enum: ["multiple-choice", "essay"],
          },
          question: String,
          options: [String],
          correctAnswer: String,
          points: Number,
        },
      ],
      attempts: [
        {
          student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
          },
          startedAt: Date,
          submittedAt: Date,
          answers: [
            {
              questionIndex: Number,
              answer: String,
            },
          ],
          score: Number,
          status: {
            type: String,
            enum: ["in-progress", "submitted", "graded"],
            default: "in-progress",
          },
        },
      ],
      createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      createdAt: {
        type: Date,
        default: Date.now,
      },
    },
  ],

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Class", classSchema);
