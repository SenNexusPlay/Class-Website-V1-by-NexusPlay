const fs = require('fs');
const path = require('path');

const folders = [
  'uploads',
  'uploads/materials',
  'uploads/assignments',
  'uploads/submissions',
  'uploads/exams',
  'uploads/profiles'
];

console.log('🔧 Setting up upload folders...\n');

folders.forEach(folder => {
  const folderPath = path.join(__dirname, folder);
  
  if (!fs.existsSync(folderPath)) {
    fs.mkdirSync(folderPath, { recursive: true });
    console.log(`✅ Created: ${folder}`);
  } else {
    console.log(`✓ Already exists: ${folder}`);
  }
});

folders.forEach(folder => {
  const gitkeepPath = path.join(__dirname, folder, '.gitkeep');
  if (!fs.existsSync(gitkeepPath)) {
    fs.writeFileSync(gitkeepPath, '');
  }
});

console.log('\n✨ Setup completed!');
console.log('\n📁 Folder structure:');
console.log('uploads/');
folders.slice(1).forEach(folder => {
  console.log(`  ├── ${folder.split('/')[1]}/`);
});