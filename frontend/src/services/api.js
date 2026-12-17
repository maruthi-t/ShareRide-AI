// frontend/src/services/api.js
//
// Every API call in the app goes through this instance. Two things
// happen automatically so individual components never have to think
// about them:
//   1. The JWT (if the user is logged in) is attached to every request.
//   2. If the backend ever responds 401 (expired/invalid token), the
//      stale token is cleared so the app can redirect to login instead
//      of silently failing every subsequent request.

import axios from 'axios';

// Auto-detects the right backend address from whatever hostname the
// browser is actually using - localhost when testing on this laptop,
// automatically switches to the LAN IP when accessed from a phone on
// the same network (e.g. http://10.238.220.35:3000). This means the
// backend address never needs manual updating when switching WiFi
// networks. VITE_API_BASE_URL can still override this explicitly if
// the backend ever runs on a different machine or port.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL
  || `${window.location.protocol}//${window.location.hostname}:5000/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('shareride_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('shareride_token');
    }
    return Promise.reject(error);
  }
);

export default api;