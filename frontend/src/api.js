function resolveApiBase() {
  const envUrl = (process.env.REACT_APP_API_URL || '').trim().replace(/\/+$/, '');
  if (envUrl) {
    return envUrl.endsWith('/api') ? envUrl : `${envUrl}/api`;
  }
  if (
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    return 'https://nxt-gen-cafe.onrender.com/api';
  }
  return '/api';
}

export const API_BASE = resolveApiBase();
const BASE = API_BASE;

export function getStoredToken() {
  return localStorage.getItem('ngc_token') || '';
}

export function setStoredAuth(token, user) {
  if (token) {
    localStorage.setItem('ngc_token', token);
    localStorage.setItem('ngc_user', JSON.stringify(user || null));
  } else {
    localStorage.removeItem('ngc_token');
    localStorage.removeItem('ngc_user');
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('ngc_user');
    return raw ? JSON.parse(raw) : null;
  } catch (_e) {
    return null;
  }
}

let onUnauthorizedCallback = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn;
}

async function request(path, options = {}, isPublic = false) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(!isPublic && token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch (_err) {
    data = { raw: text };
  }

  if (res.status === 401 && !isPublic && onUnauthorizedCallback) {
    onUnauthorizedCallback();
  }

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Auth
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }, true),
  getMe: () => request('/auth/me'),
  getUsers: () => request('/auth/users'),
  createUser: (body) => request('/auth/users', { method: 'POST', body: JSON.stringify(body) }),
  toggleUserActive: (id) => request(`/auth/users/${id}/toggle`, { method: 'PATCH', body: '{}' }),
  changePassword: (body) =>
    request('/auth/change-password', { method: 'POST', body: JSON.stringify(body) }),

  // Public customer portal
  getPublicStations: () => request('/public/stations', {}, true),
  createPublicBooking: (body) =>
    request('/public/bookings', { method: 'POST', body: JSON.stringify(body) }, true),
  lookupPublicBookings: (mobile) =>
    request(`/public/bookings/lookup?mobile=${encodeURIComponent(mobile)}`, {}, true),

  // Admin bookings
  getBookings: (status = 'all') => request(`/bookings?status=${encodeURIComponent(status)}`),
  seatBooking: (id, body = {}) =>
    request(`/bookings/${id}/seat`, { method: 'POST', body: JSON.stringify(body) }),
  cancelBooking: (id) => request(`/bookings/${id}/cancel`, { method: 'POST', body: '{}' }),

  // Stations & Customers & Settings
  getStations: () => request('/stations'),
  createStation: (body) => request('/stations', { method: 'POST', body: JSON.stringify(body) }),
  updateStation: (id, body) => request(`/stations/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),

  getCustomers: (q = '') => request(`/customers?q=${encodeURIComponent(q)}`),

  getSettings: () => request('/settings'),
  updateSettings: (body) => request('/settings', { method: 'PUT', body: JSON.stringify(body) }),

  // Sessions & Extensions
  getSessions: (status = 'all') => request(`/sessions?status=${encodeURIComponent(status)}`),
  getSessionDetails: (id) => request(`/sessions/${id}`),
  startSession: (body) => request('/sessions', { method: 'POST', body: JSON.stringify(body) }),
  previewExtendSession: (id, body) =>
    request(`/sessions/${id}/extend/preview`, { method: 'POST', body: JSON.stringify(body) }),
  extendSession: (id, body) =>
    request(`/sessions/${id}/extend`, { method: 'POST', body: JSON.stringify(body) }),
  endSession: (id, body) =>
    request(`/sessions/${id}/end`, { method: 'POST', body: JSON.stringify(body) }),
  cancelSession: (id, body) =>
    request(`/sessions/${id}/cancel`, { method: 'POST', body: JSON.stringify(body) }),

  // Billing History & Invoices
  getInvoices: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return request(`/invoices?${qs.toString()}`);
  },
  exportInvoicesJson: (params = {}) => {
    const qs = new URLSearchParams({ format: 'json' });
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return request(`/invoices/export?${qs.toString()}`);
  },
  getInvoiceDetails: (id) => request(`/invoices/${id}`),
  recordInvoicePayment: (id, body) =>
    request(`/invoices/${id}/payments`, { method: 'POST', body: JSON.stringify(body) }),
  recordInvoiceAdjustment: (id, body) =>
    request(`/invoices/${id}/adjustments`, { method: 'POST', body: JSON.stringify(body) }),

  // Analytics
  getAnalyticsOverview: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return request(`/analytics/overview?${qs.toString()}`);
  },

  // Expenses & Backup
  getExpenses: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return request(`/expenses?${qs.toString()}`);
  },
  createExpense: (body) => request('/expenses', { method: 'POST', body: JSON.stringify(body) }),
  deleteExpense: (id) => request(`/expenses/${id}`, { method: 'DELETE' }),

  restoreBackup: (body) => request('/backup/restore', { method: 'POST', body: JSON.stringify(body) }),

  downloadInvoicesCsv: async (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const res = await fetch(`${BASE}/invoices/export?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${getStoredToken()}` }
    });
    if (!res.ok) throw new Error('Failed to export CSV');
    return res.blob();
  },

  downloadBackupJson: async () => {
    const res = await fetch(`${BASE}/backup/export`, {
      headers: { Authorization: `Bearer ${getStoredToken()}` }
    });
    if (!res.ok) throw new Error('Failed to download backup');
    return res.blob();
  }
};
