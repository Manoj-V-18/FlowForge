const Workflow = require('../models/Workflow');
const WorkflowRun = require('../models/WorkflowRun');
const ApiError = require('../utils/ApiError');
const { assertOwnership } = require('../utils/ownership');
const { verifyWebhookToken } = require('../utils/webhookToken');
const triggerEngine = require('./triggerEngine');
const conditionEngine = require('./conditionEngine');
const actionEngine = require('./actionEngine');
const executionLogger = require('./executionLogger');

async function runWorkflowPipeline(workflow, rawTriggerData, { triggerSource, idempotencyKey } = {}) {
  // Step 1: Validate trigger data & check duplicate idempotencyKey
  const { triggerData } = await triggerEngine.processTrigger(workflow, rawTriggerData, {
    triggerSource,
    idempotencyKey,
  });

  // Step 2: Validate active status & actions before starting
  if (!workflow.isActive) {
    throw new ApiError(
      409,
      'WORKFLOW_INACTIVE',
      'Cannot execute an inactive workflow. Activate the workflow first.'
    );
  }

  if (!Array.isArray(workflow.actions) || workflow.actions.length === 0) {
    throw new ApiError(
      400,
      'INVALID_WORKFLOW_CONFIG',
      'Workflow must have at least one action configured before execution'
    );
  }

  const run = await WorkflowRun.create({
    workflowId: workflow._id,
    workflowName: workflow.name,
    userId: workflow.userId,
    triggerSource,
    idempotencyKey,
    status: 'running',
    triggerData,
    startedAt: new Date(),
  });

  const executionLog = [];
  const context = {
    trigger: triggerData,
    steps: {},
  };

  // Log trigger step
  const triggerEntry = executionLogger.startStep('Trigger', workflow.trigger?.type || 'manual', triggerData);
  executionLog.push(executionLogger.succeedStep(triggerEntry, { received: true, triggerSource }));

  // Step 3: Evaluate condition
  const conditionEntry = executionLogger.startStep('Condition', 'condition', workflow.condition);
  let conditionOutcome;

  try {
    conditionOutcome = conditionEngine.evaluateCondition(workflow.condition, triggerData);
    executionLog.push(executionLogger.succeedStep(conditionEntry, conditionOutcome));
  } catch (err) {
    executionLog.push(executionLogger.failStep(conditionEntry, err));
    for (const action of workflow.actions) {
      executionLog.push(
        executionLogger.skipStep(
          action.name || action.id,
          action.type,
          `Skipped due to condition evaluation error: ${err.message}`
        )
      );
    }

    await executionLogger.finalizeRun(run, {
      status: 'failed',
      conditionResult: false,
      executionLog,
      errorMessage: err.message,
    });

    await Workflow.findByIdAndUpdate(workflow._id, {
      $inc: { 'stats.totalRuns': 1, 'stats.failedRuns': 1 },
      $set: { 'stats.lastRunAt': run.completedAt },
    });

    return run.toJSON();
  }

  // Step 4: Execute actions only when condition passes
  if (!conditionOutcome.passed) {
    for (const action of workflow.actions) {
      executionLog.push(
        executionLogger.skipStep(
          action.name || action.id,
          action.type,
          'Skipped because workflow condition evaluated to false'
        )
      );
    }

    await executionLogger.finalizeRun(run, {
      status: 'success',
      conditionResult: false,
      executionLog,
      errorMessage: null,
    });

    await Workflow.findByIdAndUpdate(workflow._id, {
      $inc: { 'stats.totalRuns': 1, 'stats.successRuns': 1 },
      $set: { 'stats.lastRunAt': run.completedAt },
    });

    return run.toJSON();
  }

  const actionResult = await actionEngine.executeActions(workflow.actions, context, executionLog, {
    userId: workflow.userId,
    workflowId: workflow._id,
    runId: run._id,
  });

  // Step 5 & 6: Save final status/logs and update workflow stats
  const finalStatus = actionResult.success ? 'success' : 'failed';

  await executionLogger.finalizeRun(run, {
    status: finalStatus,
    conditionResult: true,
    executionLog,
    errorMessage: actionResult.errorMessage,
  });

  await Workflow.findByIdAndUpdate(workflow._id, {
    $inc: {
      'stats.totalRuns': 1,
      [actionResult.success ? 'stats.successRuns' : 'stats.failedRuns']: 1,
    },
    $set: { 'stats.lastRunAt': run.completedAt },
  });

  return run.toJSON();
}

/**
 * Execute a workflow owned by an authenticated user.
 */
async function executeWorkflow(userId, workflowId, rawTriggerData, options = {}) {
  const workflow = await Workflow.findById(workflowId);
  assertOwnership(workflow, userId, 'Workflow');

  return runWorkflowPipeline(workflow, rawTriggerData, {
    triggerSource: options.triggerSource || 'manual',
    idempotencyKey: options.idempotencyKey,
  });
}

/**
 * Execute an active webhook workflow after validating its hashed webhook token.
 */
async function executeWebhookWorkflow(workflowId, webhookToken, rawTriggerData, options = {}) {
  const workflow = await Workflow.findById(workflowId).select('+trigger.webhookTokenHash');
  if (!workflow) {
    throw new ApiError(404, 'NOT_FOUND', 'Workflow not found');
  }

  if (workflow.trigger?.type !== 'webhook') {
    throw new ApiError(400, 'INVALID_TRIGGER_TYPE', 'This workflow is not configured for webhook triggers');
  }

  if (!workflow.isActive) {
    throw new ApiError(409, 'WORKFLOW_INACTIVE', 'Workflow is inactive and cannot accept webhooks');
  }

  if (!verifyWebhookToken(webhookToken, workflow.trigger?.webhookTokenHash)) {
    throw new ApiError(401, 'INVALID_WEBHOOK_TOKEN', 'Invalid or missing webhook token');
  }

  return runWorkflowPipeline(workflow, rawTriggerData, {
    triggerSource: 'webhook',
    idempotencyKey: options.idempotencyKey,
  });
}

/**
 * Execute an active scheduled workflow triggered by node-cron.
 */
async function executeScheduledWorkflow(workflow, triggerPayload) {
  return runWorkflowPipeline(workflow, triggerPayload, {
    triggerSource: 'schedule',
  });
}

module.exports = {
  executeWorkflow,
  executeWebhookWorkflow,
  executeScheduledWorkflow,
};
