const express = require('express');
const workspaceController = require('../controllers/workspace.controller');
const requireAuth = require('../middleware/auth.middleware');

const router = express.Router();

router.use(requireAuth);

router.get('/records', workspaceController.listRecords);
router.get('/notifications', workspaceController.listNotifications);
router.patch('/notifications/:id/read', workspaceController.markNotificationRead);

module.exports = router;
