const mongoose = require('mongoose');
const AutomationRecord = require('../models/AutomationRecord');
const Notification = require('../models/Notification');
const { assertOwnership } = require('../utils/ownership');
const { sendSuccess } = require('../utils/apiResponse');

async function listRecords(req, res, next) {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 50);
    const items = await AutomationRecord.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(limit);

    return sendSuccess(res, 200, 'Automation records fetched successfully', {
      items: items.map((item) => item.toJSON()),
    });
  } catch (err) {
    return next(err);
  }
}

async function listNotifications(req, res, next) {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 50);
    const items = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(limit);

    return sendSuccess(res, 200, 'Notifications fetched successfully', {
      items: items.map((item) => item.toJSON()),
    });
  } catch (err) {
    return next(err);
  }
}

async function markNotificationRead(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      const err = new Error(`Invalid id: ${req.params.id}`);
      err.name = 'CastError';
      err.path = 'id';
      err.value = req.params.id;
      return next(err);
    }

    const notification = await Notification.findById(req.params.id);
    assertOwnership(notification, req.user._id, 'Notification');

    notification.isRead = true;
    await notification.save();

    return sendSuccess(res, 200, 'Notification marked as read', {
      notification: notification.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listRecords,
  listNotifications,
  markNotificationRead,
};
