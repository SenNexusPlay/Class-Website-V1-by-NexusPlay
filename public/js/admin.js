let schools = [];
let allClasses = [];
let allTeachers = [];
let allStudents = [];
let teacherCount = 0;
let studentCount = 0;

document.addEventListener('DOMContentLoaded', async () => {
  const user = await checkAuth();
  if (!user || user.role !== 'admin') {
    window.location.href = '/login';
    return;
  }

  await loadAdminData();
  initializeTeacherFields();
  initializeStudentFields();
});

async function loadAdminData() {
  try {
    schools = await apiRequest('/admin/schools');
    renderAdminStats();
    renderSchoolsTable();
    populateSchoolFilters();
  } catch (error) {
    console.error('Failed to load admin data:', error);
    showNotification('Failed to load data', 'error');
  }
}

function renderAdminStats() {
  const statsContainer = document.getElementById('admin-stats');
  const totalTeachers = schools.reduce((acc, s) => acc + s.teachers.length, 0);
  const totalStudents = schools.reduce((acc, s) => acc + s.students.length, 0);

  statsContainer.innerHTML = `
    <div class="admin-stat-card">
      <div class="admin-stat-label">Total Schools</div>
      <div class="admin-stat-value">${schools.length}</div>
    </div>
    <div class="admin-stat-card blue">
      <div class="admin-stat-label">Total Teachers</div>
      <div class="admin-stat-value">${totalTeachers}</div>
    </div>
    <div class="admin-stat-card red">
      <div class="admin-stat-label">Total Students</div>
      <div class="admin-stat-value">${totalStudents}</div>
    </div>
  `;
}

function renderSchoolsTable() {
  const tbody = document.querySelector('#schools-table tbody');
  
  tbody.innerHTML = schools.map(school => `
    <tr>
      <td><strong>${school.name}</strong></td>
      <td>${school.city}, ${school.province}</td>
      <td>${school.contactEmail}</td>
      <td>${school.teachers.length}</td>
      <td>${school.students.length}</td>
      <td><span class="status-badge ${school.isActive ? 'active' : 'inactive'}">${school.isActive ? 'Active' : 'Inactive'}</span></td>
      <td>
        <div class="action-buttons">
          <button class="btn-action btn-view" onclick="viewSchool('${school._id}')">
            <i class="fas fa-eye"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function populateSchoolFilters() {
  const filters = ['school-filter', 'teacher-school-filter', 'student-school-filter'];
  
  filters.forEach(filterId => {
    const filter = document.getElementById(filterId);
    if (filter) {
      const options = schools.map(s => `<option value="${s._id}">${s.name}</option>`).join('');
      filter.innerHTML = '<option value="">All Schools</option>' + options;
    }
  });
}

function showSection(sectionName) {
  document.querySelectorAll('.admin-section').forEach(section => {
    section.style.display = 'none';
  });

  document.querySelectorAll('.menu-item').forEach(item => {
    item.classList.remove('active');
  });

  const section = document.getElementById(`section-${sectionName}`);
  if (section) {
    section.style.display = 'block';
  }

  event.target.closest('.menu-item').classList.add('active');

  if (sectionName === 'view-classes') {
    loadAllClasses();
  } else if (sectionName === 'teachers') {
    loadAllTeachers();
  } else if (sectionName === 'students') {
    loadAllStudents();
  }
}

function initializeTeacherFields() {
  addTeacherField();
}

function initializeStudentFields() {
  addStudentField();
}

function addTeacherField() {
  const list = document.getElementById('teachers-list');
  const index = teacherCount++;
  
  const item = document.createElement('div');
  item.className = 'dynamic-item';
  item.innerHTML = `
    <input type="text" class="form-input" name="teacher-name-${index}" placeholder="Teacher Name" required>
    <input type="email" class="form-input" name="teacher-email-${index}" placeholder="Teacher Email" required>
    <button type="button" class="btn-remove-item" onclick="removeTeacherField(this)">
      <i class="fas fa-times"></i>
    </button>
  `;
  
  list.appendChild(item);
}

function removeTeacherField(btn) {
  btn.closest('.dynamic-item').remove();
}

function addStudentField() {
  const list = document.getElementById('students-list');
  const index = studentCount++;
  
  const item = document.createElement('div');
  item.className = 'dynamic-item';
  item.innerHTML = `
    <input type="text" class="form-input" name="student-name-${index}" placeholder="Student Name" required>
    <input type="email" class="form-input" name="student-email-${index}" placeholder="Student Email" required>
    <button type="button" class="btn-remove-item" onclick="removeStudentField(this)">
      <i class="fas fa-times"></i>
    </button>
  `;
  
  list.appendChild(item);
}

function removeStudentField(btn) {
  btn.closest('.dynamic-item').remove();
}

document.getElementById('register-school-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = new FormData(e.target);
  
  const teachers = [];
  const students = [];

  for (let i = 0; i < teacherCount; i++) {
    const name = formData.get(`teacher-name-${i}`);
    const email = formData.get(`teacher-email-${i}`);
    if (name && email) {
      teachers.push({ name, email });
    }
  }

  for (let i = 0; i < studentCount; i++) {
    const name = formData.get(`student-name-${i}`);
    const email = formData.get(`student-email-${i}`);
    if (name && email) {
      students.push({ name, email });
    }
  }

  const data = {
    schoolName: formData.get('schoolName'),
    address: formData.get('address'),
    city: formData.get('city'),
    province: formData.get('province'),
    principalName: formData.get('principalName'),
    contactEmail: formData.get('contactEmail'),
    contactPhone: formData.get('contactPhone'),
    teachers: JSON.stringify(teachers),
    students: JSON.stringify(students)
  };

  try {
    await apiRequest('/admin/register-school', {
      method: 'POST',
      body: JSON.stringify(data)
    });

    showNotification('School registered successfully! Emails sent to all users.', 'success');
    e.target.reset();
    teacherCount = 0;
    studentCount = 0;
    document.getElementById('teachers-list').innerHTML = '';
    document.getElementById('students-list').innerHTML = '';
    initializeTeacherFields();
    initializeStudentFields();
    await loadAdminData();
    showSection('dashboard');
  } catch (error) {
    showNotification(error.message, 'error');
  }
});

async function loadAllClasses() {
  const tbody = document.querySelector('#classes-table tbody');
  tbody.innerHTML = '<tr><td colspan="6" style="text-align: center;">Loading...</td></tr>';

  try {
    allClasses = [];
    for (const school of schools) {
      const classes = await apiRequest(`/admin/schools/${school._id}/classes`);
      allClasses.push(...classes.map(c => ({ ...c, schoolName: school.name })));
    }

    renderClassesTable(allClasses);
  } catch (error) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--red);">Failed to load classes</td></tr>';
  }
}

function renderClassesTable(classes) {
  const tbody = document.querySelector('#classes-table tbody');
  
  if (classes.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align: center;">No classes found</td></tr>';
    return;
  }

  tbody.innerHTML = classes.map(cls => `
    <tr>
      <td><strong>${cls.name}</strong></td>
      <td>${cls.teacher?.name || 'Unknown'}</td>
      <td>${cls.schoolName || 'N/A'}</td>
      <td>${cls.students.length}</td>
      <td><span class="class-token">${cls.token}</span></td>
      <td>
        <button class="btn-action btn-view" onclick="viewClass('${cls._id}')">
          <i class="fas fa-eye"></i> View
        </button>
      </td>
    </tr>
  `).join('');
}

function filterClasses() {
  const schoolId = document.getElementById('school-filter').value;
  
  if (!schoolId) {
    renderClassesTable(allClasses);
  } else {
    const filtered = allClasses.filter(c => c.school === schoolId);
    renderClassesTable(filtered);
  }
}

async function loadAllTeachers() {
  const tbody = document.querySelector('#teachers-table tbody');
  tbody.innerHTML = '<tr><td colspan="5" style="text-align: center;">Loading...</td></tr>';

  try {
    allTeachers = [];
    for (const school of schools) {
      const teachers = await apiRequest(`/admin/schools/${school._id}/teachers`);
      allTeachers.push(...teachers.map(t => ({ ...t, schoolName: school.name })));
    }

    renderTeachersTable(allTeachers);
  } catch (error) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--red);">Failed to load teachers</td></tr>';
  }
}

function renderTeachersTable(teachers) {
  const tbody = document.querySelector('#teachers-table tbody');
  
  if (teachers.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center;">No teachers found</td></tr>';
    return;
  }

  tbody.innerHTML = teachers.map(teacher => `
    <tr>
      <td><strong>${teacher.name}</strong></td>
      <td>${teacher.email}</td>
      <td>${teacher.schoolName || 'N/A'}</td>
      <td>${teacher.classes?.length || 0}</td>
      <td>${new Date(teacher.createdAt).toLocaleDateString()}</td>
    </tr>
  `).join('');
}

function filterTeachers() {
  const schoolId = document.getElementById('teacher-school-filter').value;
  
  if (!schoolId) {
    renderTeachersTable(allTeachers);
  } else {
    const filtered = allTeachers.filter(t => t.school.toString() === schoolId);
    renderTeachersTable(filtered);
  }
}

async function loadAllStudents() {
  const tbody = document.querySelector('#students-table tbody');
  tbody.innerHTML = '<tr><td colspan="5" style="text-align: center;">Loading...</td></tr>';

  try {
    allStudents = [];
    for (const school of schools) {
      const students = await apiRequest(`/admin/schools/${school._id}/students`);
      allStudents.push(...students.map(s => ({ ...s, schoolName: school.name })));
    }

    renderStudentsTable(allStudents);
  } catch (error) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--red);">Failed to load students</td></tr>';
  }
}

function renderStudentsTable(students) {
  const tbody = document.querySelector('#students-table tbody');
  
  if (students.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center;">No students found</td></tr>';
    return;
  }

  tbody.innerHTML = students.map(student => `
    <tr>
      <td><strong>${student.name}</strong></td>
      <td>${student.email}</td>
      <td>${student.schoolName || 'N/A'}</td>
      <td>${student.classes?.length || 0}</td>
      <td>${new Date(student.createdAt).toLocaleDateString()}</td>
    </tr>
  `).join('');
}

function filterStudents() {
  const schoolId = document.getElementById('student-school-filter').value;
  
  if (!schoolId) {
    renderStudentsTable(allStudents);
  } else {
    const filtered = allStudents.filter(s => s.school.toString() === schoolId);
    renderStudentsTable(filtered);
  }
}

function viewSchool(schoolId) {
  showNotification('View school detail feature coming soon', 'info');
}

function viewClass(classId) {
  showNotification('View class detail feature coming soon', 'info');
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
    animation: slideIn 0.3s ease;
  `;
  notification.textContent = message;

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}