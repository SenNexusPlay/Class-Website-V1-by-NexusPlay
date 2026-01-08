let currentUser = null;
let currentClass = null;
let classId = null;

document.addEventListener('DOMContentLoaded', async () => {
  currentUser = await checkAuth();
  if (!currentUser) return;

  classId = getClassIdFromUrl();
  if (!classId) {
    window.location.href = '/dashboard';
    return;
  }

  await loadClassData();
  setupEventListeners();
});

function getClassIdFromUrl() {
  const path = window.location.pathname;
  const match = path.match(/\/class\/([^\/]+)/);
  return match ? match[1] : null;
}

async function loadClassData() {
  try {
    currentClass = await apiRequest(`/class/${classId}`);
    console.log('Class loaded:', currentClass);
    
    renderClassHeader();
    renderMaterials();
    renderAssignments();
    renderExams();
    renderStudents();
    
    if (currentUser.role === 'teacher' && currentClass.teacher._id === currentUser.id) {
      document.getElementById('upload-material-btn')?.setAttribute('style', 'display: block;');
      document.getElementById('create-assignment-btn')?.setAttribute('style', 'display: block;');
      document.getElementById('create-exam-btn')?.setAttribute('style', 'display: block;');
    } else {
      document.getElementById('upload-material-btn')?.setAttribute('style', 'display: none;');
      document.getElementById('create-assignment-btn')?.setAttribute('style', 'display: none;');
      document.getElementById('create-exam-btn')?.setAttribute('style', 'display: none;');
    }
  } catch (error) {
    console.error('Failed to load class:', error);
    showNotification('Failed to load class data', 'error');
  }
}

function renderClassHeader() {
  document.getElementById('class-name').textContent = currentClass.name;
  document.getElementById('class-description').textContent = currentClass.description || '';
  document.getElementById('teacher-name').textContent = currentClass.teacher?.name || 'Unknown';
  document.getElementById('student-count').textContent = currentClass.students?.length || 0;
  
  if (currentUser.role === 'teacher') {
    document.getElementById('class-token-display').innerHTML = `
      <span style="background: rgba(255,255,255,0.2); padding: 0.25rem 0.75rem; border-radius: 6px;">
        <i class="fas fa-key"></i> Token: ${currentClass.token}
      </span>
    `;
  }
}

function renderMaterials() {
  const container = document.getElementById('materials-list');
  const materials = currentClass.materials || [];
  
  if (materials.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: var(--gray); padding: 2rem;">No materials yet</p>';
    return;
  }
  
  container.innerHTML = materials.map(material => `
    <div class="item-card">
      <div class="item-header">
        <div>
          <div class="item-title">${material.title}</div>
          <p style="color: var(--gray); margin-top: 0.5rem;">${material.description || ''}</p>
        </div>
        <button class="card-action" onclick="downloadMaterial('${material._id}')">
          <i class="fas fa-download"></i> Download
        </button>
      </div>
      <div class="item-meta">
        <span><i class="fas fa-file"></i> ${material.fileName}</span>
        <span><i class="fas fa-calendar"></i> ${formatDate(material.createdAt)}</span>
      </div>
    </div>
  `).join('');
}

function renderAssignments() {
  const container = document.getElementById('assignments-list');
  const assignments = currentClass.assignments || [];
  
  if (assignments.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: var(--gray); padding: 2rem;">No assignments yet</p>';
    return;
  }
  
  container.innerHTML = assignments.map(assignment => {
    const dueDate = new Date(assignment.dueDate);
    const isOverdue = dueDate < new Date();
    const userSubmission = assignment.submissions?.find(s => s.student.toString() === currentUser.id);
    const submissionCount = assignment.submissions?.length || 0;
    
    return `
      <div class="item-card">
        <div class="item-header">
          <div>
            <div class="item-title">${assignment.title}</div>
            <p style="color: var(--gray); margin-top: 0.5rem;">${assignment.description || ''}</p>
            <div class="item-meta">
              <span><i class="fas fa-calendar"></i> Due: ${formatDate(assignment.dueDate)}</span>
              <span><i class="fas fa-star"></i> ${assignment.maxScore} points</span>
              ${currentUser.role === 'teacher' ? `<span><i class="fas fa-users"></i> ${submissionCount} submissions</span>` : ''}
              ${currentUser.role === 'student' && userSubmission ? `<span class="badge submitted">Submitted</span>` : ''}
              ${currentUser.role === 'student' && !userSubmission && isOverdue ? `<span class="badge overdue">Overdue</span>` : ''}
            </div>
          </div>
          <div style="display: flex; gap: 0.5rem;">
            ${currentUser.role === 'teacher' ? `
              <button class="card-action" onclick="viewSubmissions('${assignment._id}')">
                <i class="fas fa-eye"></i> View Submissions
              </button>
            ` : currentUser.role === 'student' && !userSubmission ? `
              <button class="card-action" onclick="submitAssignment('${assignment._id}')">
                <i class="fas fa-upload"></i> Submit
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function renderExams() {
  const container = document.getElementById('exams-list');
  const exams = currentClass.exams || [];
  
  if (exams.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: var(--gray); padding: 2rem;">No exams yet</p>';
    return;
  }
  
  container.innerHTML = exams.map(exam => {
    const startTime = new Date(exam.startTime);
    const endTime = new Date(exam.endTime);
    const now = new Date();
    const isActive = now >= startTime && now <= endTime;
    const userAttempt = exam.attempts?.find(a => a.student.toString() === currentUser.id);
    
    return `
      <div class="item-card">
        <div class="item-header">
          <div>
            <div class="item-title">${exam.title}</div>
            <p style="color: var(--gray); margin-top: 0.5rem;">${exam.description || ''}</p>
            <div class="item-meta">
              <span><i class="fas fa-clock"></i> ${exam.duration} minutes</span>
              <span><i class="fas fa-question"></i> ${exam.questions?.length || 0} questions</span>
              <span><i class="fas fa-calendar"></i> ${formatDate(exam.startTime)}</span>
              ${userAttempt ? `<span class="badge submitted">${userAttempt.status}</span>` : ''}
            </div>
          </div>
          ${currentUser.role === 'student' && isActive && !userAttempt ? `
            <button class="card-action" onclick="takeExam('${exam._id}')">
              <i class="fas fa-play"></i> Start Exam
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function renderStudents() {
  const container = document.getElementById('students-list');
  const students = currentClass.students || [];
  
  if (students.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: var(--gray); padding: 2rem; grid-column: 1/-1;">No students yet</p>';
    return;
  }
  
  container.innerHTML = students.map(student => `
    <div class="student-card">
      <div class="student-avatar">${student.name.charAt(0).toUpperCase()}</div>
      <div style="font-weight: 600;">${student.name}</div>
      <div style="font-size: 0.85rem; color: var(--gray);">${student.email}</div>
    </div>
  `).join('');
}

function showTab(tabName) {
  document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
  
  event.target.closest('.tab').classList.add('active');
  document.getElementById(`tab-${tabName}`).classList.add('active');
}

function goToDashboard() {
  if (currentUser.role === 'teacher') {
    window.location.href = '/teacher/dashboard';
  } else {
    window.location.href = '/dashboard';
  }
}

function downloadMaterial(materialId) {
  showNotification('Download feature - coming soon!', 'info');
}

function submitAssignment(assignmentId) {
   window.location.href = `/submit-assignment?assignment=${assignmentId}&class=${classId}`;
}

function viewSubmissions(assignmentId) {
  window.location.href = `/grade-submissions?assignment=${assignmentId}&class=${classId}`;
}

function takeExam(examId) {
  window.location.href = `/exam/${examId}`;
}


function setupEventListeners() {
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      logout();
    });
  }
  
  const uploadMaterialBtn = document.getElementById('upload-material-btn');
  if (uploadMaterialBtn) {
    uploadMaterialBtn.addEventListener('click', () => {
      window.location.href = '/upload-material';
    });
  }
  
  const createAssignmentBtn = document.getElementById('create-assignment-btn');
  if (createAssignmentBtn) {
    createAssignmentBtn.addEventListener('click', () => {
      window.location.href = '/create-assignment';
    });
  }
  
  const createExamBtn = document.getElementById('create-exam-btn');
  if (createExamBtn) {
    createExamBtn.addEventListener('click', () => {
      window.location.href = '/create-exam';
    });
  }
}

function formatDate(date) {
  return new Date(date).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 1rem 1.5rem;
    background: ${type === 'success' ? 'var(--primary-green)' : type === 'error' ? 'var(--red)' : 'var(--blue)'};
    color: white;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 10000;
  `;
  notification.textContent = message;
  document.body.appendChild(notification);
  setTimeout(() => notification.remove(), 3000);
}