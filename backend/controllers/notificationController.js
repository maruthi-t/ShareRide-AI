// backend/controllers/notificationController.js

const notificationService = require('../services/notificationService');

async function list(req, res, next) {
  try {
    const notifications = await notificationService.listNotifications(req.user.userId);
    res.status(200).json({ notifications });
  } catch (err) {
    next(err);
  }
}

async function markRead(req, res, next) {
  try {
    await notificationService.markAsRead(req.params.id, req.user.userId);
    res.status(200).json({ message: 'Marked as read' });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, markRead };