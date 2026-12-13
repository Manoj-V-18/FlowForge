const cron = require('node-cron');
const Workflow = require('../models/Workflow');
const env = require('../config/env');
const workflowExecutor = require('./workflowExecutor');

// Map<workflowIdString, { task, cronExpression, workflowName }>
const activeJobs = new Map();

function resolveCronExpression(config = {}) {
  if (typeof config.cron === 'string' && config.cron.trim()) {
    const expr = config.cron.trim();
    return cron.validate(expr) ? expr : null;
  }

  if (typeof config.intervalMinutes === 'number' && Number.isFinite(config.intervalMinutes)) {
    const mins = Math.floor(config.intervalMinutes);
    if (mins >= 1 && mins < 60) {
      return `*/${mins} * * * *`;
    }
    if (mins >= 60) {
      const hours = Math.max(1, Math.min(23, Math.floor(mins / 60)));
      return `0 */${hours} * * *`;
    }
  }

  return null;
}

function unregisterSchedule(workflowId) {
  const key = String(workflowId);
  const existing = activeJobs.get(key);
  if (existing) {
    existing.task.stop();
    activeJobs.delete(key);
  }
}

async function runScheduledWorkflow(workflowId) {
  const key = String(workflowId);
  try {
    const workflow = await Workflow.findById(key);
    if (!workflow || !workflow.isActive || workflow.trigger?.type !== 'schedule') {
      unregisterSchedule(key);
      return null;
    }

    const cronExpression = resolveCronExpression(workflow.trigger?.config) || 'scheduled';
    const triggerPayload = {
      scheduledAt: new Date().toISOString(),
      cronExpression,
      ...(workflow.trigger?.config?.payload && typeof workflow.trigger.config.payload === 'object'
        ? workflow.trigger.config.payload
        : {}),
    };

    const run = await workflowExecutor.executeScheduledWorkflow(workflow, triggerPayload);

    if (env.NODE_ENV !== 'test') {
      console.log(
        `[Scheduler] Executed workflow "${workflow.name}" (${key}) -> status=${run.status}, runId=${run.id}`
      );
    }

    return run;
  } catch (err) {
    if (env.NODE_ENV !== 'test') {
      console.error(`[Scheduler Error] Workflow ${key}:`, err.message);
    }
    return null;
  }
}

function registerSchedule(workflow) {
  if (!workflow) return false;
  const key = String(workflow._id || workflow.id);

  // Always unregister first to prevent duplicate cron jobs
  unregisterSchedule(key);

  if (!workflow.isActive || workflow.trigger?.type !== 'schedule') {
    return false;
  }

  const cronExpression = resolveCronExpression(workflow.trigger?.config);
  if (!cronExpression || !cron.validate(cronExpression)) {
    return false;
  }

  const task = cron.schedule(cronExpression, () => {
    runScheduledWorkflow(key);
  });

  activeJobs.set(key, {
    task,
    cronExpression,
    workflowName: workflow.name,
  });

  return true;
}

function syncWorkflowSchedule(workflow) {
  if (workflow.isActive && workflow.trigger?.type === 'schedule') {
    return registerSchedule(workflow);
  }
  unregisterSchedule(workflow._id || workflow.id);
  return false;
}

async function loadActiveSchedules() {
  const scheduledWorkflows = await Workflow.find({
    isActive: true,
    'trigger.type': 'schedule',
  });

  let loadedCount = 0;
  for (const workflow of scheduledWorkflows) {
    if (registerSchedule(workflow)) {
      loadedCount += 1;
    }
  }

  if (env.NODE_ENV !== 'test') {
    console.log(`[Scheduler] Loaded ${loadedCount} active scheduled workflow(s)`);
  }

  return loadedCount;
}

function stopAllSchedules() {
  for (const [key, entry] of activeJobs.entries()) {
    entry.task.stop();
    activeJobs.delete(key);
  }
}

function hasScheduledJob(workflowId) {
  return activeJobs.has(String(workflowId));
}

function getActiveJobCount() {
  return activeJobs.size;
}

module.exports = {
  resolveCronExpression,
  registerSchedule,
  unregisterSchedule,
  syncWorkflowSchedule,
  loadActiveSchedules,
  stopAllSchedules,
  runScheduledWorkflow,
  hasScheduledJob,
  getActiveJobCount,
};
