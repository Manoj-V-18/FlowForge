const express = require('express');
const runController = require('../controllers/run.controller');

const router = express.Router();

router.post('/:workflowId', runController.triggerWebhook);

module.exports = router;
