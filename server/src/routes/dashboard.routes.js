const express = require('express');
const dashboardController = require('../controllers/dashboard.controller');
const requireAuth = require('../middleware/auth.middleware');

const router = express.Router();

router.use(requireAuth);

router.get('/summary', dashboardController.getSummary);

module.exports = router;
