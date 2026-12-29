/**
 * api.js — Central API service for IFMG frontend
 * All backend communication goes through here.
 * Base URL is read from REACT_APP_API_URL env var (set in .env)
 */

const BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

// ─── Token helpers (ADMIN) ─────────────────────────────────────────────────────
export const getToken = () => localStorage.getItem("ifmg_token");
export const setToken = (t) => localStorage.setItem("ifmg_token", t);
export const clearToken = () => localStorage.removeItem("ifmg_token");

// ─── Token helpers (MEMBER) ────────────────────────────────────────────────────
export const getMemberToken = () => localStorage.getItem("ifmg_member_token");
export const setMemberToken = (t) => localStorage.setItem("ifmg_member_token", t);
export const clearMemberToken = () => localStorage.removeItem("ifmg_member_token");

// ─── Core fetch wrapper (admin token) ──────────────────────────────────────────
async function request(path, options = {}) {
  const token = getToken();
  const headers = { "Content-Type": "application/json", ...options.headers };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const data = await res.json();

  if (!res.ok) {
    // Surface the backend message, fallback to HTTP status text
    throw new Error(data.message || res.statusText);
  }
  return data;
}

// ─── Core fetch wrapper (member token) ─────────────────────────────────────────
async function memberRequest(path, options = {}) {
  const token = getMemberToken();
  const headers = { "Content-Type": "application/json", ...options.headers };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || res.statusText);
  }
  return data;
}

// Multipart (file upload) — no Content-Type header so browser sets boundary
async function upload(path, formData) {
  const token = getToken();
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers,
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || res.statusText);
  return data;
}

// ─── Auth (admin) ──────────────────────────────────────────────────────────────
export const authAPI = {
  login: (email, password) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  me: () => request("/auth/me"),

  changePassword: (currentPassword, newPassword) =>
    request("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};

// ─── Auth (member) ─────────────────────────────────────────────────────────────
export const memberAuthAPI = {
  login: (phone, password) =>
    memberRequest("/auth/member-login", {
      method: "POST",
      body: JSON.stringify({ phone, password }),
    }),

  me: () => memberRequest("/auth/member-me"),

  // Save MY office address
  updateAddress: (officeAddress) =>
    memberRequest("/auth/member-address", {
      method: "PATCH",
      body: JSON.stringify({ officeAddress }),
    }),

  // Change my own password. The server sends back a fresh token — save it.
  changePassword: async (currentPassword, newPassword) => {
    const data = await memberRequest("/auth/member-change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (data.token) setMemberToken(data.token);
    return data;
  },
};

// ─── Cities ────────────────────────────────────────────────────────────────────
export const citiesAPI = {
  // Public
  getAll: () => request("/cities"),

  getById: (id) => request(`/cities/${id}`),

  // Admin only
  create: (name) =>
    request("/cities", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),

  update: (id, updates) =>
    request(`/cities/${id}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    }),

  remove: (id) =>
    request(`/cities/${id}`, { method: "DELETE" }),
};

// ─── Members ───────────────────────────────────────────────────────────────────
export const membersAPI = {
  // Public — pass cityId or cityName
  getByCityId: (cityId) => request(`/members?cityId=${cityId}`),

  getByCityName: (cityName) =>
    request(`/members?cityName=${encodeURIComponent(cityName)}`),

  getById: (id) => request(`/members/${id}`),

  // Public — every active member (used for the "Give Work" dropdown)
  getAll: () => request("/members?limit=500&page=1"),

  // Admin only
  create: (payload) =>
    request("/members", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  update: (id, updates) =>
    request(`/members/${id}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    }),

  // Admin only — set or reset a member's login password
  setPassword: (id, password) =>
    request(`/members/${id}/password`, {
      method: "PATCH",
      body: JSON.stringify({ password }),
    }),

  deactivate: (id) =>
    request(`/members/${id}`, { method: "DELETE" }),

  // Overview — recent members (first page, small limit)
  getRecent: (limit = 5) => request(`/members?limit=${limit}&page=1`),

  // Stats — total count
  getStats: () => request("/members?limit=1&page=1"),
};

// ─── Documents ─────────────────────────────────────────────────────────────────
export const docsAPI = {
  // Admin only
  getAllDocs: () => request("/documents/all/list"),

  getMemberDocs: (memberId) => request(`/documents/${memberId}`),

  uploadDoc: (memberId, file, docType) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("docType", docType);
    return upload(`/documents/upload/${memberId}`, fd);
  },

  verifyDoc: (memberId, docId, status, notes) =>
    request(`/documents/${memberId}/${docId}/verify`, {
      method: "PATCH",
      body: JSON.stringify({ status, notes }),
    }),

  deleteDoc: (memberId, docId) =>
    request(`/documents/${memberId}/${docId}`, { method: "DELETE" }),
};

// ─── Jobs ──────────────────────────────────────────────────────────────────────
export const jobsAPI = {
  // PUBLIC — no login needed
  feed: () => request("/jobs/feed"),
  leaderboard: () => request("/jobs/leaderboard"),

  // Members only
  list: () => memberRequest("/jobs"),

  create: (payload) =>
    memberRequest("/jobs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  setStatus: (id, status) =>
    memberRequest(`/jobs/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  markPaid: (id) =>
    memberRequest(`/jobs/${id}/payment`, { method: "PATCH" }),

  // Admin only (uses the admin login)
  adminAll: () => request("/jobs/admin/all"),

  adminUpdate: (id, changes) =>
    request(`/jobs/admin/${id}`, {
      method: "PATCH",
      body: JSON.stringify(changes),
    }),

  adminDelete: (id) => request(`/jobs/admin/${id}`, { method: "DELETE" }),
};

// ─── Notifications (member only) ───────────────────────────────────────────────
export const notificationsAPI = {
  summary: () => memberRequest("/notifications/summary"),
  list: () => memberRequest("/notifications"),
  markRead: (id) => memberRequest(`/notifications/${id}/read`, { method: "PATCH" }),
  markAllRead: () => memberRequest("/notifications/read-all", { method: "PATCH" }),
};

// ─── Member's own documents (needs member login) ─────────────────────────────
// Upload a file using the MEMBER login token
async function memberUpload(path, formData) {
  const token = getMemberToken();
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${path}`, { method: "POST", headers, body: formData });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || res.statusText);
  return data;
}

export const memberDocsAPI = {
  list: () => memberRequest("/documents/me"),

  // memberId must be the logged-in member's own id (the server double-checks)
  upload: (memberId, file, docType) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("docType", docType);
    return memberUpload(`/documents/upload/${memberId}`, fd);
  },

  remove: (docId) =>
    memberRequest(`/documents/me/${docId}`, { method: "DELETE" }),
};

// ─── Announcements (admin only) ──────────────────────────────────────────────
export const announcementsAPI = {
  send: (title, message) =>
    request("/announcements", { method: "POST", body: JSON.stringify({ title, message }) }),
  list: () => request("/announcements"),
};

// ─── Applications (admin only) — used for the pending badge ─────────────────
export const applicationsAPI = {
  pending: () => request("/applications?status=pending"),
};

// ─── Phone notification bar (push) ──────────────────────────────────────────
export const pushAPI = {
  // Public: the browser needs this key to subscribe
  publicKey: () => request("/push/public-key"),

  subscribe: (subscription) =>
    memberRequest("/push/subscribe", {
      method: "POST",
      body: JSON.stringify({ subscription }),
    }),

  // Uses an explicit token, because it runs while the member is logging out
  unsubscribe: async (endpoint, token) => {
    const res = await fetch(`${BASE_URL}/push/unsubscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ endpoint }),
    });
    return res.ok;
  },
};