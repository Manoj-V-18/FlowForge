const WorkflowRun = require('../models/WorkflowRun');

function startStep(step, type, input = null) {
  return {
    step,
    type,
    status: 'success',
    input,
    output: null,
    error: null,
    startedAt: new Date(),
    completedAt: null,
    durationMs: 0,
  };
}

function succeedStep(entry, output = null) {
  const completedAt = new Date();
  return {
    ...entry,
    status: 'success',
    output,
    error: null,
    completedAt,
    durationMs: Math.max(0, completedAt.getTime() - entry.startedAt.getTime()),
  };
}

function failStep(entry, error) {
  const completedAt = new Date();
  return {
    ...entry,
    status: 'failed',
    error: error instanceof Error ? error.message : String(error),
    completedAt,
    durationMs: Math.max(0, completedAt.getTime() - entry.startedAt.getTime()),
  };
}

function skipStep(step, type, reason) {
  const now = new Date();
  return {
    step,
    type,
    status: 'skipped',
    input: null,
    output: { reason },
    error: null,
    startedAt: now,
    completedAt: now,
    durationMs: 0,
  };
}

async function finalizeRun(run, { status, conditionResult, executionLog, errorMessage = null }) {
  const completedAt = new Date();
  run.status = status;
  run.conditionResult = conditionResult;
  run.executionLog = executionLog;
  run.errorMessage = errorMessage;
  run.completedAt = completedAt;
  run.durationMs = run.startedAt
    ? Math.max(0, completedAt.getTime() - run.startedAt.getTime())
    : 0;

  await run.save();
  return run;
}

module.exports = {
  startStep,
  succeedStep,
  failStep,
  skipStep,
  finalizeRun,
  WorkflowRun,
};
