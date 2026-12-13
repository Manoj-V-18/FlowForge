const WorkflowRun = require('../models/WorkflowRun');
const ApiError = require('../utils/ApiError');

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Step 1: Validate incoming trigger payload and guard against duplicate executions.
 */
async function processTrigger(workflow, rawTriggerData, { triggerSource = 'manual', idempotencyKey } = {}) {
  if (!isPlainObject(rawTriggerData)) {
    throw new ApiError(400, 'INVALID_TRIGGER_DATA', 'triggerData must be a valid JSON object');
  }

  if (idempotencyKey) {
    const existingRun = await WorkflowRun.findOne({
      workflowId: workflow._id,
      idempotencyKey,
    });

    if (existingRun) {
      throw new ApiError(
        409,
        'DUPLICATE_EXECUTION',
        `Execution already exists for idempotencyKey "${idempotencyKey}"`,
        [{ existingRunId: existingRun._id.toString(), status: existingRun.status }]
      );
    }
  }

  return {
    triggerData: rawTriggerData,
    triggerSource,
    idempotencyKey: idempotencyKey || undefined,
  };
}

module.exports = {
  isPlainObject,
  processTrigger,
};
