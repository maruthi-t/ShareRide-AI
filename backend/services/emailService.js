// backend/services/emailService.js
// Sends real emails via Gmail SMTP using Nodemailer.
// Requires GMAIL_USER + GMAIL_APP_PASSWORD in .env (App Password, not your normal password).

const nodemailer = require('nodemailer');
const dns = require('dns');
require('dotenv').config();

// Some networks have broken/incomplete IPv6 routing, which shows up as
// Node trying to reach Gmail via a NAT64 address (64:ff9b::...) and
// timing out (ETIMEDOUT) even though a plain IPv4 connection would
// work fine. Preferring IPv4 for all outbound DNS lookups in this
// process avoids that path entirely - safe on any network, including
// ones where IPv6 works correctly.
dns.setDefaultResultOrder('ipv4first');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  family: 4, // force IPv4 for the SMTP connection itself, not just DNS
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

// Verify SMTP credentials once at startup so a bad Gmail config
// fails loudly instead of silently failing on the first real OTP send.
async function verifyEmailTransport() {
  try {
    await transporter.verify();
    console.log('✅ Gmail SMTP connected:', process.env.GMAIL_USER);
  } catch (err) {
    console.error('❌ Gmail SMTP connection failed:', err.message);
    console.error('   Check GMAIL_USER and GMAIL_APP_PASSWORD in .env');
  }
}

async function sendOTPEmail(toEmail, otp, purpose) {
  const purposeText = {
    PASSENGER_REGISTRATION: 'Verify your ShareRide-AI passenger account',
    DRIVER_REGISTRATION: 'Verify your ShareRide-AI driver account',
    FORGOT_PASSWORD: 'Reset your ShareRide-AI password',
    EMAIL_VERIFICATION: 'Verify your ShareRide-AI email',
  }[purpose] || 'Your ShareRide-AI verification code';

  const mailOptions = {
    from: `"ShareRide-AI" <${process.env.GMAIL_USER}>`,
    to: toEmail,
    subject: purposeText,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto; padding: 24px; border: 1px solid #eee; border-radius: 8px;">
        <h2 style="color: #2563eb;">ShareRide-AI</h2>
        <hr style="border: none; border-top: 1px solid #eee;">
        <p>Your verification code is:</p>
        <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #111; margin: 16px 0;">${otp}</div>
        <p style="color: #666;">This code expires in ${process.env.OTP_EXPIRY_MINUTES || 10} minutes. Do not share it with anyone.</p>
        <p style="color: #999; font-size: 12px;">If you did not request this, you can safely ignore this email.</p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
}

async function sendSOSAlertEmail(toEmail, triggeringUserName, latitude, longitude, rideId) {
  const hasLocation = latitude != null && longitude != null;
  const mapsLink = hasLocation
    ? `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`
    : null;

  const mailOptions = {
    from: `"ShareRide-AI SOS Alert" <${process.env.GMAIL_USER}>`,
    to: toEmail,
    subject: `URGENT: Emergency alert from ${triggeringUserName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto; padding: 24px; border: 2px solid #dc2626; border-radius: 8px;">
        <h2 style="color: #dc2626;">Emergency SOS Alert</h2>
        <p><strong>${triggeringUserName}</strong> has triggered an SOS alert on ShareRide-AI and listed you as an emergency contact.</p>
        ${hasLocation ? `<p>Last known location: <a href="${mapsLink}">${mapsLink}</a></p>` : '<p>Location was not available at the time of the alert.</p>'}
        ${rideId ? `<p>This occurred during an active ride (Ride ID: ${rideId}).</p>` : ''}
        <p style="color: #dc2626; font-weight: bold;">If this is a real emergency, please contact them directly and/or contact local emergency services.</p>
        <hr style="border: none; border-top: 1px solid #eee;">
        <p style="color: #999; font-size: 12px;">This alert system does not replace or automatically contact emergency services. In a life-threatening emergency, call local emergency services directly.</p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
}

async function sendContactFormEmail(toEmail, { name, email, phone, message }) {
  const mailOptions = {
    from: `"ShareRide-AI Contact Form" <${process.env.GMAIL_USER}>`,
    to: toEmail,
    replyTo: email,
    subject: `New contact form message from ${name}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto; padding: 24px; border: 1px solid #eee; border-radius: 8px;">
        <h2 style="color: #2563eb;">New Contact Form Submission</h2>
        <hr style="border: none; border-top: 1px solid #eee;">
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        ${phone ? `<p><strong>Phone:</strong> ${phone}</p>` : ''}
        <p><strong>Message:</strong></p>
        <p style="white-space: pre-wrap; background: #f9f9f9; padding: 12px; border-radius: 6px;">${message}</p>
        <hr style="border: none; border-top: 1px solid #eee;">
        <p style="color: #999; font-size: 12px;">Reply directly to this email to respond to ${name}.</p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
}

module.exports = { sendOTPEmail, sendSOSAlertEmail, sendContactFormEmail, verifyEmailTransport };