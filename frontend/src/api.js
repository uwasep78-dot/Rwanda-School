import axios from 'axios';

const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.PROD ? 'https://rwanda-school-api-v2.onrender.com/api' : 'http://localhost:8080/api')).replace(/\/$/, '');
const FILE_BASE = API_URL.replace(/\/api\/?$/, '');
export { FILE_BASE };

const api = axios.create({ baseURL: API_URL, timeout: 30000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('icr_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response && err.response.status === 401) {
      localStorage.removeItem('icr_token');
      localStorage.removeItem('icr_user');
      if (window.location.pathname !== '/login') window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export function apiError(err, fallback = 'Something went wrong') {
  const data = err && err.response && err.response.data;
  if (data && data.message) return data.message;
  if (err && err.message) return err.message;
  return fallback;
}

export function fileUrl(pathOrId) {
  if (!pathOrId) return null;
  const value = String(pathOrId);
  if (value.startsWith('/')) return `${FILE_BASE}${value}`;
  if (value.startsWith('http')) return value;
  return `${FILE_BASE}/api/files/${value}`;
}

export function fileDownloadUrl(fileId) {
  if (!fileId) return null;
  return `${FILE_BASE}/api/files/${fileId}/download`;
}

export function withToken(url) {
  const token = localStorage.getItem('icr_token');
  if (!token || !url) return url;
  const joiner = url.includes('?') ? '&' : '?';
  return `${url}${joiner}token=${encodeURIComponent(token)}`;
}

export function uploadFile(file, kind = 'document', extra = {}) {
  const form = new FormData();
  form.append('file', file);
  for (const [key, value] of Object.entries(extra)) {
    if (value !== undefined && value !== null && value !== '') form.append(key, value);
  }
  return api.post(`/uploads/${kind}`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
}

export function uploadRegisterFile(file, kind) {
  const form = new FormData();
  form.append('file', file);
  return api.post(`/register-uploads/${kind}`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
}

export function sendChatMessage(conversationId, content, files = []) {
  const form = new FormData();
  if (content) form.append('content', content);
  for (const file of files) form.append('files', file);
  return api.post(`/conversations/${conversationId}/messages`, form);
}

export const authAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  requestPasswordReset: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token, password) => api.post('/auth/reset-password', { token, password }),
  googleLogin: (credential) => api.post('/auth/google', { credential }),
  registerStudent: (data) => api.post('/auth/register/student', data),
  registerCompany: (data) => api.post('/auth/register/company', data),
  me: () => api.get('/auth/me'),
  paymentConfig: () => api.get('/config/payment'),
};

export const schoolAPI = {
  list: () => api.get('/schools'),
  validate: (code) => api.post('/schools/validate', { code }),
};

export const geoAPI = {
  provinces: () => api.get('/geo/provinces'),
  districts: (provinceId) => api.get('/geo/districts', { params: provinceId ? { provinceId } : {} }),
  schools: (params) => api.get('/geo/schools', { params }),
  trades: () => api.get('/geo/trades'),
  levels: () => api.get('/geo/levels'),
  filters: () => api.get('/geo/filters'),
  directory: (params) => api.get('/geo/admin/directory', { params }),
};

export const internshipAPI = {
  list: (params) => api.get('/internships', { params }),
  get: (id) => api.get(`/internships/${id}`),
  mine: () => api.get('/internships/mine'),
  create: (data) => api.post('/internships', data),
  update: (id, data) => api.put(`/internships/${id}`, data),
  submitPayment: (id, data) => api.post(`/internships/${id}/payment`, data),
  close: (id) => api.patch(`/internships/${id}/close`),
};

export const applicationAPI = {
  apply: (internshipId, data) => api.post(`/applications/internships/${internshipId}`, data),
  mine: () => api.get('/applications/mine'),
  forInternship: (internshipId) => api.get(`/applications/internship/${internshipId}`),
  detail: (id) => api.get(`/applications/${id}`),
  updateStatus: (id, status, reason) => api.patch(`/applications/${id}/status`, { status, reason }),
};

export const companyAPI = {
  profileMe: () => api.get('/companies/profile/me'),
  updateProfile: (data) => api.put('/companies/profile/me', data),
  plans: () => api.get('/companies/plans'),
  subscribe: (planId) => api.post('/companies/subscribe', { planId }),
  subscriptionMe: () => api.get('/companies/subscription/me'),
  payments: () => api.get('/companies/payments'),
  verificationStatus: () => api.get('/companies/verification-status'),
  verificationMe: () => api.get('/verifications/company/me'),
  resubmit: (data) => api.put('/verifications/company/me', data),
};

export const studentAPI = {
  profileMe: () => api.get('/profiles/student/me'),
  verificationMe: () => api.get('/verifications/student/me'),
  resubmit: (data) => api.put('/verifications/student/me', data),
};

export const notificationAPI = {
  list: (params) => api.get('/notifications', { params }),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
};

export const messagingAPI = {
  conversations: () => api.get('/conversations'),
  createConversation: (participantId) => api.post('/conversations', { participantId }),
  messages: (conversationId) => api.get(`/conversations/${conversationId}/messages`),
  attachments: (conversationId) => api.get(`/conversations/${conversationId}/attachments`),
  send: sendChatMessage,
  searchContacts: (q) => api.get('/contacts/search', { params: { q } }),
};

export const tradeAPI = {
  list: () => api.get('/trades'),
  create: (name) => api.post('/trades', { name }),
  update: (id, name) => api.put(`/trades/${id}`, { name }),
  delete: (id) => api.delete(`/trades/${id}`),
};

export const adminAPI = {
  stats: () => api.get('/admin/stats'),
  users: () => api.get('/admin/users'),
  directory: (params) => api.get('/admin/directory', { params }),
  setUserStatus: (id, enabled) => api.patch(`/admin/users/${id}/status`, { enabled }),
  applications: () => api.get('/admin/applications'),
  companies: () => api.get('/admin/companies'),
  internships: () => api.get('/admin/internships'),
  approveInternship: (id, status, notes) => api.patch(`/admin/internships/${id}`, { status, notes }),
  payments: (params) => api.get('/admin/payments', { params }),
  paymentDetail: (id) => api.get(`/admin/payments/${id}`),
  decidePayment: (id, decision, body) => api.patch(`/admin/payments/${id}`, { decision, ...body }),
  subscriptions: (params) => api.get('/admin/subscriptions', { params }),
  subscriptionAction: (id, action, reason) => api.patch(`/admin/subscriptions/${id}`, { action, reason }),
  studentVerifications: (params) => api.get('/admin/student-verifications', { params }),
  studentVerificationDetail: (id) => api.get(`/admin/student-verifications/${id}`),
  decideStudentVerification: (id, decision, body) =>
    api.patch(`/admin/student-verifications/${id}`, { decision, ...body }),
  companyVerifications: (params) => api.get('/admin/company-verifications', { params }),
  companyVerificationDetail: (id) => api.get(`/admin/company-verifications/${id}`),
  decideCompanyVerification: (id, decision, body) =>
    api.patch(`/admin/company-verifications/${id}`, { decision, ...body }),
  assistStudentVerification: (id) => api.post(`/admin/student-verifications/${id}/assist`),
  assistCompanyVerification: (id) => api.post(`/admin/company-verifications/${id}/assist`),
  schools: (params) => api.get('/admin/schools', { params }),
  createSchool: (data) => api.post('/admin/schools', data),
  updateSchool: (id, data) => api.put(`/admin/schools/${id}`, data),
  deleteSchool: (id) => api.delete(`/admin/schools/${id}`),
  rotateSchoolCode: (id, reason) => api.post(`/admin/schools/${id}/rotate-code`, { reason }),
  setSchoolStatus: (id, active) => api.patch(`/admin/schools/${id}/status`, { active }),
  setSchoolTrades: (id, trades) => api.patch(`/admin/schools/${id}/trades`, { trades }),
  schoolStudents: (id, params) => api.get(`/admin/schools/${id}/students`, { params }),
  schoolExportUrl: (id, params) => `${API_URL}/admin/schools/${id}/export?${new URLSearchParams({ format: 'csv', ...(params || {}) }).toString()}`,
  studentsExportUrl: (params) => `${API_URL}/admin/students/export?${new URLSearchParams({ format: 'csv', ...(params || {}) }).toString()}`,
  tvetStats: () => api.get('/admin/schools/stats'),
  recentActivity: (params) => api.get('/admin/recent-activity', { params }),
  reportSummary: () => api.get('/admin/reports/summary'),
  suspicious: () => api.get('/admin/reported'),
  reportSuspicious: (data) => api.post('/admin/reports/suspicious', data),
  files: (params) => api.get('/files/admin/all', { params }),
  fileMeta: (fileId) => api.get(`/files/${fileId}/meta`),
  fileDownloadUrl: (fileId) => `${API_URL}/files/${fileId}/download`,
};

export const fileAPI = {
  meta: (fileId) => api.get(`/files/${fileId}/meta`),
  downloadUrl: (fileId) => `${API_URL}/files/${fileId}/download`,
  viewUrl: (fileId) => `${API_URL}/files/${fileId}`,
};

export default api;