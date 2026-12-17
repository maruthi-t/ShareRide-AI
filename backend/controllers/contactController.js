// backend/controllers/contactController.js
//
// Public endpoint (no login required) backing the Contact Us page's
// form. Sends the message to the support inbox via the same Gmail
// SMTP transport already used for OTP/SOS emails, with the sender's
// own email set as replyTo so hitting "Reply" in Gmail goes straight
// back to them.

const { sendContactFormEmail } = require('../services/emailService');

const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || 'sharerideai@gmail.com';

async function submitContactForm(req, res, next) {
  try {
    const { name, email, phone, message } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Name, email, and message are required' });
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address' });
    }
    if (message.trim().length < 10) {
      return res.status(400).json({ error: 'Please include a bit more detail in your message' });
    }

    await sendContactFormEmail(SUPPORT_EMAIL, { name, email, phone, message });

    res.status(200).json({ message: "Thanks — we've received your message and will get back to you soon." });
  } catch (err) {
    next(err);
  }
}

module.exports = { submitContactForm };
