const express = require('express');
const workflowController = require('../controllers/workflow.controller');
const runController = require('../controllers/run.controller');
const requireAuth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const {
  createWorkflowSchema,
  updateWorkflowSchema,
  statusWorkflowSchema,
  listWorkflowsQuerySchema,
} = require('../validators/workflow.validator');
const { executeWorkflowSchema } = require('../validators/run.validator');

const router = express.Router();

router.use(requireAuth);

router.get('/', validate(listWorkflowsQuerySchema, 'query'), workflowController.listWorkflows);
router.post('/', validate(createWorkflowSchema), workflowController.createWorkflow);
router.get('/:id', workflowController.getWorkflow);
router.put('/:id', validate(updateWorkflowSchema), workflowController.updateWorkflow);
router.patch('/:id/status', validate(statusWorkflowSchema), workflowController.updateWorkflowStatus);
router.post('/:id/webhook-token', workflowController.rotateWebhookToken);
router.post('/:id/execute', validate(executeWorkflowSchema), runController.executeWorkflow);
router.delete('/:id', workflowController.deleteWorkflow);

module.exports = router;
