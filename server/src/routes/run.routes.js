const express = require('express');
const runController = require('../controllers/run.controller');
const requireAuth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { listRunsQuerySchema } = require('../validators/run.validator');

const router = express.Router();

router.use(requireAuth);

router.get('/', validate(listRunsQuerySchema, 'query'), runController.listRuns);
router.get('/:id', runController.getRun);
router.post('/:id/retry', runController.retryRun);

module.exports = router;
