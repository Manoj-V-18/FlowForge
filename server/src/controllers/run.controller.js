const mongoose = require('mongoose');
const WorkflowRun = require('../models/WorkflowRun');
const workflowExecutor = require('../services/workflowExecutor');
const { assertOwnership } = require('../utils/ownership');
const { sendSuccess } = require('../utils/apiResponse');
const ApiError = require('../utils/ApiError');

async function executeWorkflow(req, res, next) {
  try {
    const rawTriggerData = req.body.triggerData !== undefined ? req.body.triggerData : {};
    const run = await workflowExecutor.executeWorkflow(req.user._id, req.params.id, rawTriggerData, {
      triggerSource: 'manual',
      idempotencyKey: req.body.idempotencyKey,
    });

    return sendSuccess(res, 201, `Workflow run completed with status "${run.status}"`, { run });
  } catch (err) {
    return next(err);
  }
}

async function triggerWebhook(req, res, next) {
  try {
    const rawTriggerData = req.body !== undefined ? req.body : {};
    const idempotencyKey = req.headers['x-idempotency-key'] || undefined;

    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const webhookToken = req.headers['x-webhook-token'] || bearerToken;

    const run = await workflowExecutor.executeWebhookWorkflow(
      req.params.workflowId,
      webhookToken,
      rawTriggerData,
      { idempotencyKey }
    );

    return sendSuccess(res, 201, `Webhook run completed with status "${run.status}"`, {
      execution: {
        runId: run.id,
        workflowId: run.workflowId,
        status: run.status,
        conditionResult: run.conditionResult,
        durationMs: run.durationMs,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function listRuns(req, res, next) {
  try {
    const { workflowId = '', status = 'all', page = 1, limit = 15 } = req.query;
    const filter = { userId: req.user._id };

    if (workflowId) {
      if (!mongoose.Types.ObjectId.isValid(workflowId)) {
        return next(new ApiError(400, 'INVALID_ID', `Invalid workflowId: ${workflowId}`));
      }
      filter.workflowId = workflowId;
    }

    if (status && status !== 'all') {
      filter.status = status;
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      WorkflowRun.find(filter)
        .select('-executionLog -triggerData')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      WorkflowRun.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, 'Workflow runs fetched successfully', {
      items: items.map((item) => item.toJSON()),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getRun(req, res, next) {
  try {
    const run = await WorkflowRun.findById(req.params.id);
    assertOwnership(run, req.user._id, 'WorkflowRun');

    return sendSuccess(res, 200, 'Workflow run fetched successfully', {
      run: run.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

async function retryRun(req, res, next) {
  try {
    const previousRun = await WorkflowRun.findById(req.params.id);
    assertOwnership(previousRun, req.user._id, 'WorkflowRun');

    const run = await workflowExecutor.executeWorkflow(
      req.user._id,
      previousRun.workflowId,
      previousRun.triggerData || {},
      { triggerSource: 'retry' }
    );

    return sendSuccess(res, 201, `Workflow retry completed with status "${run.status}"`, { run });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  executeWorkflow,
  triggerWebhook,
  listRuns,
  getRun,
  retryRun,
};
