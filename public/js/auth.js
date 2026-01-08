const API_URL = '/api';

function setToken(token) {
  localStorage.setItem('token', token);
  console.log('✅ Token saved');
}

function getToken() {
  return localStorage.getItem('token');
}

function setUser(user) {
  localStorage.setItem('user', JSON.stringify(user));
  console.log('✅ User saved:', user);
}

function getUser() {
  const user = localStorage.getItem('user');
  return user ? JSON.parse(user) : null;
}

function logout() {
  console.log('🚪 Logging out...');
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/login';
}

async function checkAuth() {
  const token = getToken();
  
  if (!token) {
    console.log('❌ No token found');
    return null;
  }

  console.log('🔐 Checking authentication...');

  try {
    const response = await fetch(`${API_URL}/auth/me`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      console.error('❌ Auth check failed:', response.status);
      if (response.status === 401) {
        logout();
      }
      return null;
    }

    const user = await response.json();
    console.log('✅ Auth check passed:', user);
    
    setUser(user);
    return user;
  } catch (error) {
    console.error('❌ Auth check error:', error);
    return null;
  }
}

async function handleLogin(email, password) {
  console.log('🔑 Attempting login for:', email);
  
  try {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Login failed');
    }

    console.log('✅ Login successful:', data.user);

    setToken(data.token);
    setUser(data.user);

    setTimeout(() => {
      if (data.user.role === 'admin') {
        window.location.href = '/admin/dashboard';
      } else if (data.user.role === 'teacher') {
        window.location.href = '/teacher/dashboard';
      } else {
        window.location.href = '/dashboard';
      }
    }, 100);

    return data;
  } catch (error) {
    console.error('❌ Login error:', error);
    throw error;
  }
}

async function handleRegister(name, email, password, role) {
  console.log('📝 Attempting registration for:', email);
  
  try {
    const response = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, role })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Registration failed');
    }

    console.log('✅ Registration successful:', data.user);

    setToken(data.token);
    setUser(data.user);

    setTimeout(() => {
      if (data.user.role === 'admin') {
        window.location.href = '/admin/dashboard';
      } else if (data.user.role === 'teacher') {
        window.location.href = '/teacher/dashboard';
      } else {
        window.location.href = '/dashboard';
      }
    }, 100);

    return data;
  } catch (error) {
    console.error('❌ Registration error:', error);
    throw error;
  }
}

async function apiRequest(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  console.log(`📡 API Request: ${options.method || 'GET'} ${endpoint}`);

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers
    });

    if (!response.ok) {
      if (response.status === 401) {
        console.error('❌ Unauthorized - logging out');
        logout();
        return null;
      }
      
      const errorData = await response.json();
      throw new Error(errorData.message || `Request failed with status ${response.status}`);
    }

    const data = await response.json();
    console.log(`✅ API Response from ${endpoint}:`, data);
    return data;
  } catch (error) {
    console.error(`❌ API Request error for ${endpoint}:`, error);
    throw error;
  }
}