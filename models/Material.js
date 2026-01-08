const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const Class = require("../models/Class");

//Setup folder uploads
const uploadsDir = path.join(__dirname, "..", "uploads", "materials");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Multer upload file
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    ".pdf",
    ".doc",
    ".docx",
    ".ppt",
    ".pptx",
    ".xls",
    ".xlsx",
  ];
  const ext = path.extname(file.originalname).toLowerCase();

  if (allowedTypes.includes(ext)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        "Invalid file type. Only PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX allowed."
      )
    );
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

router.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const { title, description, classId, teacherId } = req.body;

    if (!title || !classId || !teacherId) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ message: "Missing required fields" });
    }

    const classData = await Class.findById(classId);
    if (!classData) {
      fs.unlinkSync(req.file.path);
      return res.status(404).json({ message: "Class not found" });
    }

    if (classData.teacher.toString() !== teacherId) {
      fs.unlinkSync(req.file.path);
      return res.status(403).json({ message: "Not authorized" });
    }

    const material = {
      title,
      description: description || "",
      fileName: req.file.originalname,
      filePath: `/uploads/materials/${req.file.filename}`,
      fileSize: req.file.size,
      uploadedBy: teacherId,
      createdAt: new Date(),
    };

    classData.materials.push(material);
    await classData.save();

    if (global.io) {
      global.io.to(classId).emit("new-material", {
        classId,
        material,
      });
    }

    res.status(201).json({
      message: "Material uploaded successfully",
      material,
    });
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    console.error("Upload error:", error);
    res.status(500).json({ message: "Upload failed", error: error.message });
  }
});

router.get("/class/:classId", async (req, res) => {
  try {
    const classData = await Class.findById(req.params.classId).populate(
      "materials.uploadedBy",
      "name email"
    );

    if (!classData) {
      return res.status(404).json({ message: "Class not found" });
    }

    res.json(classData.materials);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to fetch materials", error: error.message });
  }
});

router.delete("/:materialId", async (req, res) => {
  try {
    const { classId, teacherId } = req.body;

    const classData = await Class.findById(classId);
    if (!classData) {
      return res.status(404).json({ message: "Class not found" });
    }

    if (classData.teacher.toString() !== teacherId) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const material = classData.materials.id(req.params.materialId);
    if (!material) {
      return res.status(404).json({ message: "Material not found" });
    }

    const filePath = path.join(__dirname, "..", material.filePath);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    material.remove();
    await classData.save();

    res.json({ message: "Material deleted successfully" });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({ message: "Delete failed", error: error.message });
  }
});

module.exports = router;
