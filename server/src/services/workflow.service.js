const Workflow = require('../models/Workflow');
const WorkflowRun = require('../models/WorkflowRun');
const { assertOwnership } = require('../utils/ownership');
const { escapeRegex, validateWorkflowGraph } = require('../utils/graphUtils');
const { generateWebhookSecret } = require('../utils/webhookToken');
const schedulerService = require('./schedulerService');

async function listWorkflows(
  userId,
  { search = '', status = 'all', triggerType = 'all', page = 1, limit = 10 }
) {
  const filter = { userId };

  if (status === 'active') {
    filter.isActive = true;
  } else if (status === 'inactive') {
    filter.isActive = false;
  }

  if (triggerType && triggerType !== 'all') {
    filter['trigger.type'] = triggerType;
  }

  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { description: pattern }];
  }

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Workflow.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit),
    Workflow.countDocuments(filter),
  ]);

  return {
    items: items.map((item) => item.toJSON()),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function createWorkflow(userId, payload) {
  const nodes = payload.nodes || [];
  const edges = payload.edges || [];
  validateWorkflowGraph(nodes, edges);

  const triggerType = payload.trigger?.type || 'manual';
  const secret = triggerType === 'webhook' ? generateWebhookSecret() : null;

  const workflow = await Workflow.create({
    name: payload.name,
    description: payload.description || '',
    userId,
    trigger: {
      type: triggerType,
      webhookTokenHash: secret ? secret.tokenHash : null,
      webhookTokenLast4: secret ? secret.last4 : null,
      config: payload.trigger?.config || {},
    },
    condition: payload.condition || { enabled: false, field: '', operator: 'equals', value: '' },
    actions: payload.actions,
    nodes,
    edges,
    isActive: Boolean(payload.isActive),
  });

  schedulerService.syncWorkflowSchedule(workflow);

  return {
    workflow: workflow.toJSON(),
    ...(secret ? { webhookToken: secret.rawToken } : {}),
  };
}

async function getWorkflowById(userId, workflowId) {
  const workflow = await Workflow.findById(workflowId);
  assertOwnership(workflow, userId, 'Workflow');
  return workflow.toJSON();
}

async function updateWorkflow(userId, workflowId, payload) {
  const workflow = await Workflow.findById(workflowId).select('+trigger.webhookTokenHash');
  assertOwnership(workflow, userId, 'Workflow');

  const nextNodes = payload.nodes !== undefined ? payload.nodes : workflow.nodes;
  const nextEdges = payload.edges !== undefined ? payload.edges : workflow.edges;
  validateWorkflowGraph(nextNodes, nextEdges);

  if (payload.name !== undefined) workflow.name = payload.name;
  if (payload.description !== undefined) workflow.description = payload.description;
  if (payload.condition !== undefined) workflow.condition = payload.condition;
  if (payload.actions !== undefined) workflow.actions = payload.actions;
  if (payload.nodes !== undefined) workflow.nodes = payload.nodes;
  if (payload.edges !== undefined) workflow.edges = payload.edges;
  if (payload.isActive !== undefined) workflow.isActive = payload.isActive;

  let generatedToken = null;
  if (payload.trigger !== undefined) {
    const nextType = payload.trigger.type || workflow.trigger?.type || 'manual';
    let tokenHash = workflow.trigger?.webhookTokenHash || null;
    let last4 = workflow.trigger?.webhookTokenLast4 || null;

    if (nextType === 'webhook' && !tokenHash) {
      const secret = generateWebhookSecret();
      tokenHash = secret.tokenHash;
      last4 = secret.last4;
      generatedToken = secret.rawToken;
    }

    workflow.trigger = {
      type: nextType,
      webhookTokenHash: tokenHash,
      webhookTokenLast4: last4,
      config: payload.trigger.config !== undefined ? payload.trigger.config : workflow.trigger?.config || {},
    };
  }

  await workflow.save();
  schedulerService.syncWorkflowSchedule(workflow);

  return {
    workflow: workflow.toJSON(),
    ...(generatedToken ? { webhookToken: generatedToken } : {}),
  };
}

async function updateWorkflowStatus(userId, workflowId, isActive) {
  const workflow = await Workflow.findById(workflowId);
  assertOwnership(workflow, userId, 'Workflow');

  workflow.isActive = isActive;
  await workflow.save();

  schedulerService.syncWorkflowSchedule(workflow);

  return workflow.toJSON();
}

async function rotateWebhookToken(userId, workflowId) {
  const workflow = await Workflow.findById(workflowId).select('+trigger.webhookTokenHash');
  assertOwnership(workflow, userId, 'Workflow');

  const secret = generateWebhookSecret();
  workflow.trigger.webhookTokenHash = secret.tokenHash;
  workflow.trigger.webhookTokenLast4 = secret.last4;
  await workflow.save();

  return {
    workflow: workflow.toJSON(),
    webhookToken: secret.rawToken,
  };
}

async function deleteWorkflow(userId, workflowId) {
  const workflow = await Workflow.findById(workflowId);
  assertOwnership(workflow, userId, 'Workflow');

  schedulerService.unregisterSchedule(workflow._id);

  await Promise.all([
    WorkflowRun.deleteMany({ workflowId: workflow._id, userId }),
    workflow.deleteOne(),
  ]);
}

module.exports = {
  listWorkflows,
  createWorkflow,
  getWorkflowById,
  updateWorkflow,
  updateWorkflowStatus,
  rotateWebhookToken,
  deleteWorkflow,
};
