const workflowService = require('../services/workflow.service');
const { sendSuccess } = require('../utils/apiResponse');

async function listWorkflows(req, res, next) {
  try {
    const result = await workflowService.listWorkflows(req.user._id, req.query);
    return sendSuccess(res, 200, 'Workflows fetched successfully', result);
  } catch (err) {
    return next(err);
  }
}

async function createWorkflow(req, res, next) {
  try {
    const result = await workflowService.createWorkflow(req.user._id, req.body);
    return sendSuccess(res, 201, 'Workflow created successfully', result);
  } catch (err) {
    return next(err);
  }
}

async function getWorkflow(req, res, next) {
  try {
    const workflow = await workflowService.getWorkflowById(req.user._id, req.params.id);
    return sendSuccess(res, 200, 'Workflow fetched successfully', { workflow });
  } catch (err) {
    return next(err);
  }
}

async function updateWorkflow(req, res, next) {
  try {
    const result = await workflowService.updateWorkflow(req.user._id, req.params.id, req.body);
    return sendSuccess(res, 200, 'Workflow updated successfully', result);
  } catch (err) {
    return next(err);
  }
}

async function updateWorkflowStatus(req, res, next) {
  try {
    const workflow = await workflowService.updateWorkflowStatus(
      req.user._id,
      req.params.id,
      req.body.isActive
    );
    return sendSuccess(res, 200, 'Workflow status updated successfully', { workflow });
  } catch (err) {
    return next(err);
  }
}

async function rotateWebhookToken(req, res, next) {
  try {
    const result = await workflowService.rotateWebhookToken(req.user._id, req.params.id);
    return sendSuccess(res, 200, 'Webhook token regenerated successfully', result);
  } catch (err) {
    return next(err);
  }
}

async function deleteWorkflow(req, res, next) {
  try {
    await workflowService.deleteWorkflow(req.user._id, req.params.id);
    return sendSuccess(res, 200, 'Workflow deleted successfully');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listWorkflows,
  createWorkflow,
  getWorkflow,
  updateWorkflow,
  updateWorkflowStatus,
  rotateWebhookToken,
  deleteWorkflow,
};
