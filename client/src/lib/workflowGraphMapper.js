export function createNodeId(prefix = 'node') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createBuilderNode(kind, position = { x: 260, y: 120 }, subtype = null) {
  if (kind === 'trigger') {
    const triggerType = subtype || 'manual';
    return {
      id: createNodeId('trigger'),
      type: 'trigger',
      position,
      data: {
        label: 'Start Workflow',
        triggerType,
        config: triggerType === 'schedule' ? { cron: '*/15 * * * *', payload: {} } : {},
      },
    };
  }

  if (kind === 'condition') {
    return {
      id: createNodeId('cond'),
      type: 'condition',
      position,
      data: {
        label: 'Check Condition',
        enabled: true,
        field: 'score',
        operator: 'greaterThan',
        value: '80',
      },
    };
  }

  const actionType = subtype || 'createRecord';
  const defaultConfigs = {
    createRecord: {
      label: 'Create Record',
      actionType: 'createRecord',
      config: {
        entity: 'leads',
        dataText: '{\n  "email": "{{trigger.email}}",\n  "score": "{{trigger.score}}"\n}',
      },
    },
    notification: {
      label: 'Send Notification',
      actionType: 'notification',
      config: {
        title: 'Workflow Alert',
        message: 'Triggered for {{trigger.email}}',
      },
    },
    sendEmail: {
      label: 'Send Email',
      actionType: 'sendEmail',
      config: {
        to: '{{trigger.email}}',
        subject: 'Notification from FlowForge',
        body: 'Your workflow executed successfully.',
      },
    },
  };

  const preset = defaultConfigs[actionType] || defaultConfigs.createRecord;

  return {
    id: createNodeId('act'),
    type: 'action',
    position,
    data: {
      label: preset.label,
      actionType: preset.actionType,
      config: preset.config,
    },
  };
}

export function getStarterGraph() {
  const triggerNode = createBuilderNode('trigger', { x: 240, y: 60 }, 'manual');
  const actionNode = createBuilderNode('action', { x: 240, y: 230 }, 'notification');

  return {
    nodes: [triggerNode, actionNode],
    edges: [
      {
        id: `edge_${triggerNode.id}_${actionNode.id}`,
        source: triggerNode.id,
        target: actionNode.id,
      },
    ],
  };
}

/**
 * Prevent cycles before adding a new edge on the React Flow canvas.
 */
export function wouldCreateCycle(edges, sourceId, targetId) {
  if (sourceId === targetId) return true;

  const adjacency = new Map();
  for (const edge of edges) {
    if (!adjacency.has(edge.source)) adjacency.set(edge.source, []);
    adjacency.get(edge.source).push(edge.target);
  }

  // Check if sourceId is already reachable from targetId
  const visited = new Set();
  const stack = [targetId];

  while (stack.length > 0) {
    const current = stack.pop();
    if (current === sourceId) return true;
    if (visited.has(current)) continue;
    visited.add(current);

    for (const next of adjacency.get(current) || []) {
      stack.push(next);
    }
  }

  return false;
}

export function isNodeConfigured(node) {
  if (!node) return false;

  if (node.type === 'trigger') {
    if (node.data?.triggerType === 'schedule') {
      return Boolean(node.data?.config?.cron?.trim() || node.data?.config?.intervalMinutes);
    }
    return Boolean(node.data?.triggerType);
  }

  if (node.type === 'condition') {
    if (node.data?.enabled === false) return true;
    return Boolean(node.data?.field?.trim()) && String(node.data?.value ?? '').trim() !== '';
  }

  if (node.type === 'action') {
    const cfg = node.data?.config || {};
    if (node.data?.actionType === 'createRecord') {
      if (!cfg.entity?.trim()) return false;
      try {
        const parsed = typeof cfg.dataText === 'string' ? JSON.parse(cfg.dataText) : cfg.data;
        return Boolean(parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0);
      } catch {
        return false;
      }
    }
    if (node.data?.actionType === 'notification') {
      return Boolean(cfg.title?.trim() && cfg.message?.trim());
    }
    if (node.data?.actionType === 'sendEmail') {
      return Boolean(cfg.to?.trim() && cfg.subject?.trim() && cfg.body?.trim());
    }
  }

  return true;
}

function parseComparisonValue(operator, rawValue) {
  if (operator === 'greaterThan' || operator === 'lessThan') {
    const num = Number(rawValue);
    return Number.isFinite(num) ? num : rawValue;
  }
  if (rawValue === 'true') return true;
  if (rawValue === 'false') return false;
  return rawValue;
}

/**
 * Validate visual React Flow graph and map it cleanly to the backend Workflow schema.
 */
export function validateAndMapGraph({ name, description = '', isActive = false, nodes = [], edges = [] }) {
  const errors = [];

  if (!name || name.trim().length < 2) {
    errors.push('Workflow name must be at least 2 characters.');
  }

  const triggerNodes = nodes.filter((n) => n.type === 'trigger');
  const conditionNodes = nodes.filter((n) => n.type === 'condition');
  const actionNodes = nodes.filter((n) => n.type === 'action');

  if (triggerNodes.length !== 1) {
    errors.push('Workflow must contain exactly one Trigger node.');
  }

  if (conditionNodes.length > 1) {
    errors.push('Workflow currently supports at most one Condition node.');
  }

  if (actionNodes.length === 0) {
    errors.push('Workflow must include at least one Action node.');
  }

  if (errors.length > 0) {
    return { valid: false, errors, payload: null };
  }

  const triggerNode = triggerNodes[0];
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  // Walk connected graph in BFS order starting from triggerNode
  const adjacency = new Map();
  for (const edge of edges) {
    if (!adjacency.has(edge.source)) adjacency.set(edge.source, []);
    adjacency.get(edge.source).push(edge.target);
  }

  const visitedIds = new Set();
  const orderedReachable = [];
  const queue = [triggerNode.id];

  while (queue.length > 0) {
    const id = queue.shift();
    if (visitedIds.has(id)) continue;
    visitedIds.add(id);
    const node = nodeMap.get(id);
    if (node) orderedReachable.push(node);

    for (const nextId of adjacency.get(id) || []) {
      queue.push(nextId);
    }
  }

  const unreachableCount = nodes.length - orderedReachable.length;
  if (unreachableCount > 0) {
    errors.push('All nodes on the canvas must be connected from the Trigger node.');
  }

  // Validate individual node configs
  if (!isNodeConfigured(triggerNode)) {
    errors.push('Trigger node requires a valid cron expression or schedule configuration.');
  }

  const conditionNode = conditionNodes[0];
  if (conditionNode && !isNodeConfigured(conditionNode)) {
    errors.push('Condition node requires a field name and comparison value.');
  }

  const reachableActions = orderedReachable.filter((n) => n.type === 'action');
  if (reachableActions.length === 0) {
    errors.push('Connect at least one Action node downstream of the Trigger.');
  }

  const mappedActions = [];
  for (const actNode of reachableActions) {
    const label = actNode.data?.label?.trim() || 'Action Step';
    const actionType = actNode.data?.actionType;
    const cfg = actNode.data?.config || {};

    if (actionType === 'createRecord') {
      if (!cfg.entity?.trim()) {
        errors.push(`Action "${label}" requires an entity name.`);
        continue;
      }
      let parsedData = cfg.data;
      if (typeof cfg.dataText === 'string') {
        try {
          parsedData = JSON.parse(cfg.dataText);
        } catch {
          errors.push(`Action "${label}" has invalid JSON in Record Data.`);
          continue;
        }
      }
      if (!parsedData || typeof parsedData !== 'object' || Object.keys(parsedData).length === 0) {
        errors.push(`Action "${label}" requires a non-empty JSON object for Record Data.`);
        continue;
      }
      mappedActions.push({
        id: actNode.id,
        type: 'createRecord',
        name: label,
        config: { entity: cfg.entity.trim(), data: parsedData },
      });
    } else if (actionType === 'notification') {
      if (!cfg.title?.trim() || !cfg.message?.trim()) {
        errors.push(`Action "${label}" requires both a title and message.`);
        continue;
      }
      mappedActions.push({
        id: actNode.id,
        type: 'notification',
        name: label,
        config: { title: cfg.title.trim(), message: cfg.message.trim() },
      });
    } else if (actionType === 'sendEmail') {
      if (!cfg.to?.trim() || !cfg.subject?.trim() || !cfg.body?.trim()) {
        errors.push(`Action "${label}" requires recipient email, subject, and body.`);
        continue;
      }
      mappedActions.push({
        id: actNode.id,
        type: 'sendEmail',
        name: label,
        config: {
          to: cfg.to.trim(),
          subject: cfg.subject.trim(),
          body: cfg.body.trim(),
        },
      });
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, payload: null };
  }

  const triggerConfig = { ...(triggerNode.data?.config || {}) };
  if (triggerNode.data?.triggerType === 'schedule' && typeof triggerConfig.payloadText === 'string') {
    try {
      triggerConfig.payload = triggerConfig.payloadText.trim()
        ? JSON.parse(triggerConfig.payloadText)
        : {};
    } catch {
      return {
        valid: false,
        errors: ['Scheduled trigger sample payload must be valid JSON.'],
        payload: null,
      };
    }
    delete triggerConfig.payloadText;
  }

  const payload = {
    name: name.trim(),
    description: description.trim(),
    isActive: Boolean(isActive),
    trigger: {
      type: triggerNode.data?.triggerType || 'manual',
      config: triggerConfig,
    },
    condition: conditionNode
      ? {
          enabled: conditionNode.data?.enabled !== false,
          field: (conditionNode.data?.field || '').trim(),
          operator: conditionNode.data?.operator || 'equals',
          value: parseComparisonValue(conditionNode.data?.operator, conditionNode.data?.value),
        }
      : {
          enabled: false,
          field: '',
          operator: 'equals',
          value: '',
        },
    actions: mappedActions,
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.type,
      position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
      data: n.data,
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle || null,
      targetHandle: e.targetHandle || null,
    })),
  };

  return { valid: true, errors: [], payload };
}

/**
 * Convert a backend Workflow document into React Flow nodes and edges.
 */
export function workflowToGraph(workflow) {
  if (!workflow) {
    return getStarterGraph();
  }

  if (Array.isArray(workflow.nodes) && workflow.nodes.length > 0) {
    const normalizedNodes = workflow.nodes.map((node) => {
      if (node.type === 'action' && node.data?.actionType === 'createRecord') {
        const cfg = node.data.config || {};
        if (!cfg.dataText && cfg.data) {
          return {
            ...node,
            data: {
              ...node.data,
              config: { ...cfg, dataText: JSON.stringify(cfg.data, null, 2) },
            },
          };
        }
      }
      return node;
    });
    return {
      nodes: normalizedNodes,
      edges: workflow.edges || [],
    };
  }

  // Fallback synthesis for workflows created directly via API without canvas nodes
  const nodes = [];
  const edges = [];
  let currentY = 60;

  const triggerId = 'trigger_1';
  nodes.push({
    id: triggerId,
    type: 'trigger',
    position: { x: 240, y: currentY },
    data: {
      label: 'Start Workflow',
      triggerType: workflow.trigger?.type || 'manual',
      config: workflow.trigger?.config || {},
    },
  });
  let prevId = triggerId;
  currentY += 150;

  if (workflow.condition?.enabled) {
    const condId = 'cond_1';
    nodes.push({
      id: condId,
      type: 'condition',
      position: { x: 240, y: currentY },
      data: {
        label: 'Check Condition',
        enabled: true,
        field: workflow.condition.field || '',
        operator: workflow.condition.operator || 'equals',
        value: String(workflow.condition.value ?? ''),
      },
    });
    edges.push({ id: `edge_${prevId}_${condId}`, source: prevId, target: condId });
    prevId = condId;
    currentY += 150;
  }

  (workflow.actions || []).forEach((action, index) => {
    const actId = action.id || `act_${index + 1}`;
    const config = { ...(action.config || {}) };
    if (action.type === 'createRecord' && config.data && !config.dataText) {
      config.dataText = JSON.stringify(config.data, null, 2);
    }

    nodes.push({
      id: actId,
      type: 'action',
      position: { x: 240, y: currentY },
      data: {
        label: action.name || 'Action Step',
        actionType: action.type,
        config,
      },
    });
    edges.push({ id: `edge_${prevId}_${actId}`, source: prevId, target: actId });
    prevId = actId;
    currentY += 150;
  });

  return { nodes, edges };
}
