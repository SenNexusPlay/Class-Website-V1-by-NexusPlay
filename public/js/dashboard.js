let currentUser = null;
let classes = [];
let notifications = [];

document.addEventListener('DOMContentLoaded', async () => {
  console.log('=== Dashboard Loading ===');
  
  const token = localStorage.getItem('token');
  console.log('Token exists:', !!token);
  
  if (!token) {
    console.log('❌ No token, redirecting to login');
    window.location.href = '/login';
    return;
  }
  
  const storedUser = localStorage.getItem('user');
  console.log('Stored user:', storedUser);
  
  currentUser = await checkAuth();
  
  if (!currentUser) {
    console.log('❌ Auth check failed, redirecting to login');
    window.location.href = '/login';
    return;
  }

  console.log('✅ Auth check passed');
  console.log('Current user:', currentUser);
  console.log('User ID:', currentUser.id);
  console.log('User Role:', currentUser.role);

  await loadDashboardData();
  setupEventListeners();
  connectWebSocket();
});

async function loadDashboardData() {
  try {
    if (!currentUser || !currentUser.id) {
      console.error('❌ Invalid user data:', currentUser);
      window.location.href = '/login';
      return;
    }

    console.log(`📊 Loading data for ${currentUser.role}: ${currentUser.id}`);

    let classesData = [];
    
    if (currentUser.role === 'teacher') {
      console.log('Fetching teacher classes...');
      classesData = await apiRequest(`/class/teacher/${currentUser.id}`);
    } else if (currentUser.role === 'student') {
      console.log('Fetching student classes...');
      classesData = await apiRequest(`/class/student/${currentUser.id}`);
    }

    classes = classesData || [];
    console.log('✅ Classes loaded:', classes.length);

    const notifData = await apiRequest(`/notification/${currentUser.id}`);
    notifications = notifData || [];
    console.log('✅ Notifications loaded:', notifications.length);

    renderDashboard();
  } catch (error) {
    console.error('❌ Failed to load dashboard:', error);
    showNotification('Failed to load dashboard data: ' + error.message, 'error');
  }
}

function renderPendingAssignments() {
  const container = document.getElementById('pending-assignments');
  if (!container) return;

  const pending = [];
  const now = new Date();

  classes.forEach(cls => {
    cls.assignments?.forEach(assignment => {
      const userSubmission = assignment.submissions?.find(s => s.student._id === currentUser.id);
      const dueDate = new Date(assignment.dueDate);
      
      if (!userSubmission && dueDate > now) {
        pending.push({
          ...assignment,
          className: cls.name,
          classId: cls._id
        });
      }
    });
  });

  if (pending.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: var(--gray); padding: 2rem;">No pending assignments</p>';
    return;
  }

  container.innerHTML = pending.slice(0, 5).map(assignment => {
    const dueDate = new Date(assignment.dueDate);
    const timeLeft = dueDate - now;
    const daysLeft = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
    const isOverdue = daysLeft < 0;

    return `
      <div class="pending-item ${isOverdue ? 'overdue' : ''}">
        <h4>${assignment.title}</h4>
        <p style="color: var(--gray); font-size: 0.9rem;">${assignment.className}</p>
        <div class="pending-item-meta">
          <span><i class="fas fa-calendar"></i> Due: ${formatDate(assignment.dueDate)}</span>
          <span><i class="fas fa-star"></i> ${assignment.maxScore} points</span>
          ${daysLeft >= 0 ? `<span><i class="fas fa-clock"></i> ${daysLeft} days left</span>` : '<span style="color: var(--red);"><i class="fas fa-exclamation-triangle"></i> Overdue</span>'}
        </div>
      </div>
    `;
  }).join('');
}

function renderUpcomingExams() {
  const container = document.getElementById('upcoming-exams');
  if (!container) return;

  const upcoming = [];
  const now = new Date();

  classes.forEach(cls => {
    cls.exams?.forEach(exam => {
      const startTime = new Date(exam.startTime);
      const userAttempt = exam.attempts?.find(a => a.student._id === currentUser.id);
      
      if (startTime > now && !userAttempt) {
        upcoming.push({
          ...exam,
          className: cls.name,
          classId: cls._id
        });
      }
    });
  });

  if (upcoming.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: var(--gray); padding: 2rem;">No upcoming exams</p>';
    return;
  }

  container.innerHTML = upcoming.slice(0, 5).map(exam => {
    const startTime = new Date(exam.startTime);

    return `
      <div class="pending-item">
        <h4>${exam.title}</h4>
        <p style="color: var(--gray); font-size: 0.9rem;">${exam.className}</p>
        <div class="pending-item-meta">
          <span><i class="fas fa-calendar"></i> ${formatDate(exam.startTime)}</span>
          <span><i class="fas fa-clock"></i> ${exam.duration} minutes</span>
          <span><i class="fas fa-question"></i> ${exam.questions?.length || 0} questions</span>
        </div>
      </div>
    `;
  }).join('');
}

function renderDashboard() {
  console.log('📝 Rendering dashboard...');
  renderStats();
  renderClasses();
  renderNotifications();
  updateUserInfo();

  if (currentUser.role === 'student') {
    renderPendingAssignments();
    renderUpcomingExams();
  }
}

function renderStats() {
  const statsContainer = document.getElementById('stats-container');
  if (!statsContainer) {
    console.log('⚠️ Stats container not found');
    return;
  }

  const stats = {
    classes: classes.length,
    assignments: classes.reduce((acc, c) => acc + (c.assignments?.length || 0), 0),
    exams: classes.reduce((acc, c) => acc + (c.exams?.length || 0), 0),
    materials: classes.reduce((acc, c) => acc + (c.materials?.length || 0), 0)
  };

  if (currentUser.role === 'teacher') {
    const totalStudents = classes.reduce((acc, c) => acc + (c.students?.length || 0), 0);
    
    statsContainer.innerHTML = `
      <div class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Total Classes</span>
          <div class="stat-icon green"><i class="fas fa-chalkboard"></i></div>
        </div>
        <div class="stat-value">${stats.classes}</div>
      </div>
      <div class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Total Students</span>
          <div class="stat-icon blue"><i class="fas fa-user-graduate"></i></div>
        </div>
        <div class="stat-value">${totalStudents}</div>
      </div>
      <div class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Assignments</span>
          <div class="stat-icon yellow"><i class="fas fa-tasks"></i></div>
        </div>
        <div class="stat-value">${stats.assignments}</div>
      </div>
      <div class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Exams</span>
          <div class="stat-icon red"><i class="fas fa-clipboard-list"></i></div>
        </div>
        <div class="stat-value">${stats.exams}</div>
      </div>
    `;
  } else {
    statsContainer.innerHTML = `
      <div class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Total Classes</span>
          <div class="stat-icon green"><i class="fas fa-chalkboard"></i></div>
        </div>
        <div class="stat-value">${stats.classes}</div>
      </div>
      <div class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Assignments</span>
          <div class="stat-icon blue"><i class="fas fa-tasks"></i></div>
        </div>
        <div class="stat-value">${stats.assignments}</div>
      </div>
      <div class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Exams</span>
          <div class="stat-icon yellow"><i class="fas fa-clipboard-list"></i></div>
        </div>
        <div class="stat-value">${stats.exams}</div>
      </div>
      <div class="stat-card">
        <div class="stat-header">
          <span class="stat-label">Materials</span>
          <div class="stat-icon red"><i class="fas fa-book-open"></i></div>
        </div>
        <div class="stat-value">${stats.materials}</div>
      </div>
    `;
  }
}

function renderClasses() {
  const classList = document.getElementById('class-list');
  if (!classList) {
    console.log('⚠️ Class list container not found');
    return;
  }

  if (classes.length === 0) {
    classList.innerHTML = `
      <div style="text-align: center; padding: 2rem; color: var(--gray);">
        <i class="fas fa-inbox" style="font-size: 3rem; margin-bottom: 1rem; opacity: 0.3;"></i>
        <p>No classes yet</p>
        ${currentUser.role === 'student' ? '<p style="font-size: 0.9rem;">Join a class using a class token</p>' : '<p style="font-size: 0.9rem;">Create your first class to get started</p>'}
      </div>
    `;
    return;
  }

  classList.innerHTML = classes.map(cls => `
    <div class="class-item" onclick="viewClass('${cls._id}')">
      <div class="class-name">${cls.name}</div>
      <div class="class-info">
        <span><i class="fas fa-user"></i> ${cls.teacher?.name || 'Unknown'}</span>
        ${currentUser.role === 'teacher' ? `<span class="class-token">${cls.token}</span>` : ''}
        <span><i class="fas fa-users"></i> ${cls.students?.length || 0} students</span>
      </div>
    </div>
  `).join('');
}

function renderNotifications() {
  const notificationList = document.getElementById('notification-list');
  const notificationBadge = document.getElementById('notification-badge');
  
  if (notificationBadge) {
    const unreadCount = notifications.filter(n => !n.read).length;
    if (unreadCount > 0) {
      notificationBadge.textContent = unreadCount;
      notificationBadge.style.display = 'flex';
    } else {
      notificationBadge.style.display = 'none';
    }
  }

  if (!notificationList) return;

  if (notifications.length === 0) {
    notificationList.innerHTML = '<p style="text-align: center; color: var(--gray); padding: 1rem;">No notifications</p>';
    return;
  }

  notificationList.innerHTML = notifications.slice(0, 5).map(notif => `
    <div class="notification-item ${!notif.read ? 'unread' : ''}" onclick="markAsRead('${notif._id}')">
      <div class="notification-title">${notif.message}</div>
      <div class="notification-time">${formatDate(notif.createdAt)}</div>
    </div>
  `).join('');
}

function updateUserInfo() {
  const userName = document.getElementById('user-name');
  const userAvatar = document.getElementById('user-avatar');

  if (userName) userName.textContent = currentUser.name;
  if (userAvatar) userAvatar.textContent = currentUser.name.charAt(0).toUpperCase();
}

function setupEventListeners() {
  const createClassBtn = document.getElementById('create-class-btn');
  const joinClassBtn = document.getElementById('join-class-btn');
  const logoutBtn = document.getElementById('logout-btn');

  if (createClassBtn) {
    createClassBtn.addEventListener('click', showCreateClassModal);
  }

  if (joinClassBtn) {
    joinClassBtn.addEventListener('click', showJoinClassModal);
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      logout();
    });
  }
}

function showCreateClassModal() {
  const modal = document.getElementById('create-class-modal');
  if (modal) modal.classList.add('active');
}

function showJoinClassModal() {
  const modal = document.getElementById('join-class-modal');
  if (modal) modal.classList.add('active');
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('active');
}

async function createClass(e) {
  e.preventDefault();
  const form = e.target;
  const formData = {
    name: form.className.value,
    description: form.description.value,
    subject: form.subject.value,
    teacherId: currentUser.id
  };

  console.log('Creating class:', formData);

  try {
    const result = await apiRequest('/class/create', {
      method: 'POST',
      body: JSON.stringify(formData)
    });

    console.log('Class created:', result);
    showNotification('Class created successfully!', 'success');
    closeModal('create-class-modal');
    form.reset();
    await loadDashboardData();
  } catch (error) {
    console.error('Failed to create class:', error);
    showNotification(error.message || 'Failed to create class', 'error');
  }
}

async function joinClass(e) {
  e.preventDefault();
  const form = e.target;
  const token = form.classToken.value.trim().toUpperCase();

  console.log('Joining class with token:', token);

  try {
    const result = await apiRequest('/class/join', {
      method: 'POST',
      body: JSON.stringify({ token, studentId: currentUser.id })
    });

    console.log('Joined class:', result);
    showNotification('Successfully joined class!', 'success');
    closeModal('join-class-modal');
    form.reset();
    await loadDashboardData();
  } catch (error) {
    console.error('Failed to join class:', error);
    showNotification(error.message || 'Failed to join class', 'error');
  }
}

function viewClass(classId) {
  window.location.href = `/class/${classId}`;
}

async function markAsRead(notificationId) {
  try {
    await apiRequest(`/notification/${currentUser.id}/${notificationId}/read`, {
      method: 'PATCH'
    });
    await loadDashboardData();
  } catch (error) {
    console.error('Failed to mark notification as read:', error);
  }
}

function connectWebSocket() {
  if (typeof io === 'undefined') {
    console.log('⚠️ Socket.io not loaded');
    return;
  }

  const socket = io();
  
  socket.on('connect', () => {
    console.log('✅ WebSocket connected');
    
    classes.forEach(cls => {
      socket.emit('join-class', cls._id);
    });
  });

  socket.on('new-material', () => {
    console.log('📚 New material notification');
    loadDashboardData();
    showNotification('New material uploaded', 'info');
  });

  socket.on('new-assignment', () => {
    console.log('📝 New assignment notification');
    loadDashboardData();
    showNotification('New assignment posted', 'info');
  });

  socket.on('new-exam', () => {
    console.log('📋 New exam notification');
    loadDashboardData();
    showNotification('New exam scheduled', 'info');
  });

  socket.on('disconnect', () => {
    console.log('⚠️ WebSocket disconnected');
  });
}

function formatDate(date) {
  const d = new Date(date);
  const now = new Date();
  const diff = Math.floor((now - d) / 1000);

  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} minutes ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
  return d.toLocaleDateString('id-ID');
}

function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.className = `toast-notification toast-${type}`;
  notification.innerHTML = `
    <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
    <span>${message}</span>
  `;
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
    display: flex;
    align-items: center;
    gap: 0.75rem;
    animation: slideInRight 0.3s ease;
    min-width: 250px;
  `;

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.animation = 'slideOutRight 0.3s ease';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

const style = document.createElement('style');
style.textContent = `
  @keyframes slideInRight {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  @keyframes slideOutRight {
    from {
      transform: translateX(0);
      opacity: 1;
    }
    to {
      transform: translateX(100%);
      opacity: 0;
    }
  }
`;
document.head.appendChild(style);