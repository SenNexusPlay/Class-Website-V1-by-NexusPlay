const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Class = require('../models/Class');

//Setup Folder
const uploadsDir = path.join(__dirname, '..', 'uploads', 'materials');
console.log('📁 Materials upload directory:', uploadsDir);

if (!fs.existsSync(uploadsDir)) {
  try {
    fs.mkdirSync(uploadsDir, { recursive: true });
    console.log('✅ Created materials upload folder');
  } catch (err) {
    console.error('❌ Failed to create upload folder:', err);
  }
}

// Test permission
// try {
//   const testFile = path.join(uploadsDir, 'test.txt');
//   fs.writeFileSync(testFile, 'test');
//   fs.unlinkSync(testFile);
//   console.log('✅ Upload folder is writable');
// } catch (err) {
//   console.error('❌ Upload folder is not writable:', err.message);
// }

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    console.log('📂 Setting destination:', uploadsDir);
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const filename = uniqueSuffix + path.extname(file.originalname);
    console.log('📝 Generated filename:', filename);
    cb(null, filename);
  }
});

const fileFilter = (req, file, cb) => {
  console.log('🔍 Checking file type:', file.originalname);
  const allowedTypes = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx'];
  const ext = path.extname(file.originalname).toLowerCase();
  
  if (allowedTypes.includes(ext)) {
    console.log('✅ File type allowed');
    cb(null, true);
  } else {
    console.log('❌ File type not allowed:', ext);
    cb(new Error('Invalid file type. Only PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX allowed.'));
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024
  }
}).single('file');

//Upload
router.post('/upload', (req, res) => {
  console.log('\n📥 === Upload Request Started ===');
  
  upload(req, res, async (err) => {
    try {
      if (err instanceof multer.MulterError) {
        console.error('❌ Multer error:', err.message);
        return res.status(400).json({ 
          message: 'Upload error', 
          error: err.message 
        });
      } else if (err) {
        console.error('❌ Upload error:', err.message);
        return res.status(400).json({ 
          message: err.message 
        });
      }

      console.log('📦 Request body:', req.body);
      console.log('📄 File info:', req.file ? {
        originalname: req.file.originalname,
        filename: req.file.filename,
        size: req.file.size,
        path: req.file.path
      } : 'No file');

      if (!req.file) {
        console.log('❌ No file in request');
        return res.status(400).json({ message: 'No file uploaded' });
      }

      const { title, description, classId, teacherId } = req.body;

      if (!title || !classId || !teacherId) {
        console.log('❌ Missing required fields');
        console.log('  - title:', !!title);
        console.log('  - classId:', !!classId);
        console.log('  - teacherId:', !!teacherId);
        
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(400).json({ message: 'Missing required fields' });
      }

      console.log('🔍 Finding class:', classId);
      const classData = await Class.findById(classId);
      
      if (!classData) {
        console.log('❌ Class not found');
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(404).json({ message: 'Class not found' });
      }

      console.log('✅ Class found:', classData.name);

      if (classData.teacher.toString() !== teacherId) {
        console.log('❌ Not authorized');
        console.log('  - Class teacher:', classData.teacher.toString());
        console.log('  - Request teacher:', teacherId);
        
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(403).json({ message: 'Not authorized' });
      }

      const material = {
        title,
        description: description || '',
        fileName: req.file.originalname,
        filePath: `/uploads/materials/${req.file.filename}`,
        fileSize: req.file.size,
        uploadedBy: teacherId,
        createdAt: new Date()
      };

      console.log('💾 Saving material:', material.title);
      
      if (!classData.materials) {
        classData.materials = [];
      }
      
      classData.materials.push(material);
      await classData.save();

      console.log('✅ Material saved successfully');
      console.log('📁 File location:', req.file.path);
      console.log('=== Upload Complete ===\n');

      if (global.io) {
        global.io.to(classId).emit('new-material', {
          classId,
          material
        });
      }

      res.status(201).json({
        message: 'Material uploaded successfully',
        material
      });

    } catch (error) {
      console.error('❌ Server error:', error);
      console.error('Stack:', error.stack);
      
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
        console.log('🗑️ Cleanup: deleted uploaded file');
      }
      
      res.status(500).json({ 
        message: 'Upload failed', 
        error: error.message 
      });
    }
  });
});

module.exports = router;