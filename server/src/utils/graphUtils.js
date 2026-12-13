const ApiError = require('./ApiError');

const TRIGGER_NODE_TYPES = new Set(['manual_trigger', 'webhook_trigger', 'schedule_trigger']);

/**
 * Escape special regex characters in user search input.
 */
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Validate React Flow nodes and edges:
 * - No dangling edge endpoints
 * - No self-loops or cycles (checked via 3-color DFS)
 * - At most 1 trigger node when visual nodes are present
 */
function validateWorkflowGraph(nodes = [], edges = []) {
  if (!Array.isArray(nodes) || !Array.isArray(edges)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Workflow nodes and edges must be arrays');
  }

  if (nodes.length === 0 && edges.length === 0) {
    return;
  }

  const nodeIds = new Set(nodes.map((node) => node.id));
  if (nodeIds.size !== nodes.length) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Duplicate node IDs are not allowed');
  }

  const triggerCount = nodes.filter((node) => TRIGGER_NODE_TYPES.has(node.type)).length;
  if (triggerCount > 1) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'A workflow can only have one trigger node');
  }

  const adjacency = new Map();
  for (const id of nodeIds) {
    adjacency.set(id, []);
  }

  for (const edge of edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      throw new ApiError(
        400,
        'INVALID_GRAPH_EDGE',
        `Edge "${edge.id}" references an unknown source or target node`
      );
    }

    if (edge.source === edge.target) {
      throw new ApiError(400, 'GRAPH_CYCLE_DETECTED', 'A node cannot connect to itself');
    }

    adjacency.get(edge.source).push(edge.target);
  }

  // 0 = unvisited, 1 = visiting (in recursion stack), 2 = visited
  const state = new Map();

  function hasCycle(nodeId) {
    const current = state.get(nodeId) || 0;
    if (current === 1) return true;
    if (current === 2) return false;

    state.set(nodeId, 1);
    for (const neighbor of adjacency.get(nodeId) || []) {
      if (hasCycle(neighbor)) {
        return true;
      }
    }
    state.set(nodeId, 2);
    return false;
  }

  for (const id of nodeIds) {
    if ((state.get(id) || 0) === 0 && hasCycle(id)) {
      throw new ApiError(400, 'GRAPH_CYCLE_DETECTED', 'Workflow graph cannot contain cycles');
    }
  }
}

module.exports = {
  TRIGGER_NODE_TYPES,
  escapeRegex,
  validateWorkflowGraph,
};
