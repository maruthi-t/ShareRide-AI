// frontend/src/services/authService.js
// Wraps every auth/OTP endpoint built in backend Steps 3-5.

import api from './api.js';

export async function registerPassenger(data) {
  const res = await api.post('/auth/register/passenger', data);
  return res.data;
}

export async function registerDriver(data) {
  const res = await api.post('/auth/register/driver', data);
  return res.data;
}

export async function verifyRegistrationOTP(email, otp, purpose) {
  const res = await api.post('/otp/verify-registration', { email, otp, purpose });
  return res.data;
}

export async function resendOTP(email, purpose) {
  const res = await api.post('/otp/resend', { email, purpose });
  return res.data;
}

export async function requestPasswordReset(email) {
  const res = await api.post('/otp/forgot-password/request', { email });
  return res.data;
}

export async function verifyPasswordResetOTP(email, otp) {
  const res = await api.post('/otp/forgot-password/verify', { email, otp });
  return res.data;
}

export async function resetPassword(userId, resetToken, newPassword, confirmPassword) {
  const res = await api.post('/otp/forgot-password/reset', { userId, resetToken, newPassword, confirmPassword });
  return res.data;
}

export async function updateProfile(data) {
  const res = await api.patch('/auth/profile', data);
  return res.data;
}

export async function uploadAvatar(file) {
  const formData = new FormData();
  formData.append('avatar', file);

  const res = await api.post('/auth/avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
}