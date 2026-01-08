const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const Class = require("../models/Class");

//Setup Folder Uploads
const assignmentsDir = path.join(__dirname, "..", "uploads", "assignments");
const submissionsDir = path.join(__dirname, "..", "uploads", "submissions");

if (!fs.existsSync(assignmentsDir)) {
  fs.mkdirSync(assignmentsDir, { recursive: true });
}
if (!fs.existsSync(submissionsDir)) {
  fs.mkdirSync(submissionsDir, { recursive: true });
}

// Multer assignment attachments
const assignmentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, assignmentsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const assignmentUpload = multer({
  storage: assignmentStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

// Multer student submissions
const submissionStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, submissionsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const submissionUpload = multer({
  storage: submissionStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

// Buat Assignment
router.post(
  "/create",
  assignmentUpload.array("attachments", 5),
  async (req, res) => {
    try {
      const { title, description, classId, teacherId, dueDate, maxScore } =
        req.body;

      if (!title || !classId || !teacherId || !dueDate || !maxScore) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      const classData = await Class.findById(classId);
      if (!classData) {
        return res.status(404).json({ message: "Class not found" });
      }

      if (classData.teacher.toString() !== teacherId) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const attachments = req.files
        ? req.files.map((file) => ({
            fileName: file.originalname,
            filePath: `/uploads/assignments/${file.filename}`,
            fileSize: file.size,
          }))
        : [];

      const assignment = {
        title,
        description: description || "",
        dueDate: new Date(dueDate),
        maxScore: parseInt(maxScore),
        attachments,
        createdBy: teacherId,
        createdAt: new Date(),
        submissions: [],
      };

      classData.assignments.push(assignment);
      await classData.save();

      if (global.io) {
        global.io.to(classId).emit("new-assignment", {
          classId,
          assignment,
        });
      }

      res.status(201).json({
        message: "Assignment created successfully",
        assignment,
      });
    } catch (error) {
      console.error("Create assignment error:", error);
      res
        .status(500)
        .json({ message: "Failed to create assignment", error: error.message });
    }
  }
);

// Mengumpulkan assignment
router.post(
  "/submit",
  submissionUpload.array("files", 10),
  async (req, res) => {
    try {
      const { assignmentId, studentId, comments } = req.body;

      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ message: "No files uploaded" });
      }

      if (!assignmentId || !studentId) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      const classData = await Class.findOne({
        "assignments._id": assignmentId,
      });
      if (!classData) {
        return res.status(404).json({ message: "Assignment not found" });
      }

      const assignment = classData.assignments.id(assignmentId);
      if (!assignment) {
        return res.status(404).json({ message: "Assignment not found" });
      }

      //Cek
      const existingSubmission = assignment.submissions.find(
        (s) => s.student.toString() === studentId
      );

      if (existingSubmission) {
        // Hapus File
        req.files.forEach((file) => {
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
        });
        return res
          .status(400)
          .json({ message: "Assignment already submitted" });
      }

      const files = req.files.map((file) => ({
        fileName: file.originalname,
        filePath: `/uploads/submissions/${file.filename}`,
        fileSize: file.size,
      }));

      const submission = {
        student: studentId,
        submittedAt: new Date(),
        files,
        comments: comments || "",
        status: "submitted",
      };

      assignment.submissions.push(submission);
      await classData.save();

      res.status(201).json({
        message: "Assignment submitted successfully",
        submission,
      });
    } catch (error) {
      console.error("Submit assignment error:", error);

      if (req.files) {
        req.files.forEach((file) => {
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
        });
      }

      res
        .status(500)
        .json({ message: "Failed to submit assignment", error: error.message });
    }
  }
);

// Nilai
router.post("/:assignmentId/grade", async (req, res) => {
  try {
    const { submissionId, grade, feedback } = req.body;

    if (grade === undefined) {
      return res.status(400).json({ message: "Grade is required" });
    }

    const classData = await Class.findOne({
      "assignments._id": req.params.assignmentId,
    });
    if (!classData) {
      return res.status(404).json({ message: "Assignment not found" });
    }

    const assignment = classData.assignments.id(req.params.assignmentId);
    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found" });
    }

    const submission = assignment.submissions.id(submissionId);
    if (!submission) {
      return res.status(404).json({ message: "Submission not found" });
    }

    submission.grade = parseFloat(grade);
    submission.feedback = feedback || "";
    submission.gradedAt = new Date();
    submission.status = "graded";

    await classData.save();

    res.json({
      message: "Grade saved successfully",
      submission,
    });
  } catch (error) {
    console.error("Grade assignment error:", error);
    res
      .status(500)
      .json({ message: "Failed to save grade", error: error.message });
  }
});

module.exports = router;
