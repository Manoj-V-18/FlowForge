import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  AlertCircle,
  ArrowLeft,
  Maximize2,
  PanelLeft,
  PanelRight,
  Play,
  Power,
  Save,
} from 'lucide-react';
import {
  createWorkflow,
  executeWorkflow,
  getWorkflow,
  rotateWebhookToken,
  updateWorkflow,
  updateWorkflowStatus,
} from '@/api/workflowApi';
import {
  createBuilderNode,
  getStarterGraph,
  validateAndMapGraph,
  workflowToGraph,
  wouldCreateCycle,
} from '@/lib/workflowGraphMapper';
import { TriggerNode } from '@/components/builder/nodes/TriggerNode';
import { ConditionNode } from '@/components/builder/nodes/ConditionNode';
import { ActionNode } from '@/components/builder/nodes/ActionNode';
import { NodeLibrary } from '@/components/builder/NodeLibrary';
import { NodeInspector } from '@/components/builder/NodeInspector';
import { TestRunDialog } from '@/components/builder/TestRunDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useToast } from '@/components/common/ToastProvider';

const NODE_TYPES = {
  trigger: TriggerNode,
  condition: ConditionNode,
  action: ActionNode,
};

const DEFAULT_EDGE_OPTIONS = {
  type: 'smoothstep',
  markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: '#697386' },
  style: { stroke: '#94A3B8', strokeWidth: 1.5 },
};

function BuilderWorkspace() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const { toast } = useToast();
  const { screenToFlowPosition, fitView } = useReactFlow();
  const wrapperRef = useRef(null);
  const loadedWorkflowIdRef = useRef(null);

  const [workflowId, setWorkflowId] = useState(isNew ? null : id);
  const [workflowMeta, setWorkflowMeta] = useState(null);
  const [name, setName] = useState('Untitled Workflow');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(false);
  const [revealedWebhookToken, setRevealedWebhookToken] = useState('');

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNodeId, setSelectedNodeId] = useState(null);

  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState('');
  const [validationErrors, setValidationErrors] = useState([]);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [rotatingToken, setRotatingToken] = useState(false);
  const [testDialogOpen, setTestDialogOpen] = useState(false);

  const [showLibrary, setShowLibrary] = useState(true);
  const [showInspector, setShowInspector] = useState(true);

  const loadWorkflowData = useCallback(async () => {
    if (isNew) {
      loadedWorkflowIdRef.current = null;
      const starter = getStarterGraph();
      setNodes(starter.nodes);
      setEdges(starter.edges);
      setSelectedNodeId(starter.nodes[0].id);
      setLoading(false);
      return;
    }

    // Avoid re-fetching and flashing skeleton immediately after saving a new workflow
    if (loadedWorkflowIdRef.current === id) {
      return;
    }

    setLoading(true);
    setLoadError('');
    try {
      const wf = await getWorkflow(id);
      loadedWorkflowIdRef.current = wf.id;
      setWorkflowId(wf.id);
      setWorkflowMeta(wf);
      setName(wf.name);
      setDescription(wf.description || '');
      setIsActive(Boolean(wf.isActive));

      const graph = workflowToGraph(wf);
      setNodes(graph.nodes);
      setEdges(graph.edges);
      setSelectedNodeId(graph.nodes[0]?.id || null);
    } catch (err) {
      setLoadError(err.message || 'Failed to load workflow');
    } finally {
      setLoading(false);
    }
  }, [id, isNew, setEdges, setNodes]);

  useEffect(() => {
    loadWorkflowData();
  }, [loadWorkflowData]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId]
  );

  const hasTrigger = useMemo(() => nodes.some((n) => n.type === 'trigger'), [nodes]);
  const hasCondition = useMemo(() => nodes.some((n) => n.type === 'condition'), [nodes]);

  const isValidConnection = useCallback(
    (connection) => {
      const { source, target } = connection;
      if (!source || !target || source === target) return false;

      const targetNode = nodes.find((n) => n.id === target);
      if (targetNode?.type === 'trigger') return false;

      const duplicate = edges.some((e) => e.source === source && e.target === target);
      if (duplicate) return false;

      if (wouldCreateCycle(edges, source, target)) return false;

      return true;
    },
    [edges, nodes]
  );

  const onConnect = useCallback(
    (params) => {
      if (!isValidConnection(params)) {
        toast({
          title: 'Invalid connection',
          description: 'Cannot connect backward into a trigger, duplicate an edge, or form a cycle.',
          variant: 'warning',
        });
        return;
      }

      setEdges((eds) =>
        addEdge(
          {
            ...params,
            id: `edge_${params.source}_${params.target}_${Date.now().toString(36)}`,
          },
          eds
        )
      );
      setValidationErrors([]);
    },
    [isValidConnection, setEdges, toast]
  );

  const handleAddNode = useCallback(
    (kind, subtype = null, position = null) => {
      if (kind === 'trigger' && hasTrigger) {
        toast({ title: 'Only one Trigger node is allowed', variant: 'warning' });
        return;
      }
      if (kind === 'condition' && hasCondition) {
        toast({ title: 'Only one Condition node is allowed', variant: 'warning' });
        return;
      }

      const defaultPos = position || {
        x: 240,
        y: 80 + nodes.length * 130,
      };
      const newNode = createBuilderNode(kind, defaultPos, subtype);
      setNodes((nds) => [...nds, newNode]);
      setSelectedNodeId(newNode.id);
      setShowInspector(true);
      setValidationErrors([]);
    },
    [hasCondition, hasTrigger, nodes.length, setNodes, toast]
  );

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();
      const raw = event.dataTransfer.getData('application/flowforge-node');
      if (!raw) return;

      try {
        const { kind, subtype } = JSON.parse(raw);
        const position = screenToFlowPosition({
          x: event.clientX,
          y: event.clientY,
        });
        handleAddNode(kind, subtype, position);
      } catch {
        // Ignore malformed drop payload
      }
    },
    [handleAddNode, screenToFlowPosition]
  );

  const handleUpdateNode = useCallback(
    (nodeId, nextData) => {
      setNodes((nds) => nds.map((n) => (n.id === nodeId ? { ...n, data: nextData } : n)));
      setValidationErrors([]);
    },
    [setNodes]
  );

  const handleDeleteNode = useCallback(
    (nodeId) => {
      setNodes((nds) => nds.filter((n) => n.id !== nodeId));
      setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
      if (selectedNodeId === nodeId) {
        setSelectedNodeId(null);
      }
    },
    [selectedNodeId, setEdges, setNodes]
  );

  const handleSave = async () => {
    const { valid, errors, payload } = validateAndMapGraph({
      name,
      description,
      isActive,
      nodes,
      edges,
    });

    if (!valid) {
      setValidationErrors(errors);
      toast({
        title: 'Workflow validation failed',
        description: errors[0],
        variant: 'error',
      });
      return null;
    }

    setValidationErrors([]);
    setSaving(true);
    try {
      if (!workflowId) {
        const result = await createWorkflow(payload);
        loadedWorkflowIdRef.current = result.workflow.id;
        setWorkflowId(result.workflow.id);
        setWorkflowMeta(result.workflow);
        if (result.webhookToken) {
          setRevealedWebhookToken(result.webhookToken);
        }
        toast({ title: 'Workflow saved', variant: 'success' });
        navigate(`/workflows/${result.workflow.id}`, { replace: true });
        return result.workflow;
      }

      const result = await updateWorkflow(workflowId, payload);
      setWorkflowMeta(result.workflow);
      if (result.webhookToken) {
        setRevealedWebhookToken(result.webhookToken);
      }
      toast({ title: 'Workflow saved', variant: 'success' });
      return result.workflow;
    } catch (err) {
      toast({ title: 'Save failed', description: err.message, variant: 'error' });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!workflowId) {
      const saved = await handleSave();
      if (!saved) return;
      // If user clicked Activate on an unsaved workflow, toggle right after save
      setToggling(true);
      try {
        const updated = await updateWorkflowStatus(saved.id, true);
        setIsActive(updated.isActive);
        setWorkflowMeta(updated);
        toast({ title: 'Workflow activated', variant: 'success' });
      } catch (err) {
        toast({ title: 'Failed to activate workflow', description: err.message, variant: 'error' });
      } finally {
        setToggling(false);
      }
      return;
    }

    setToggling(true);
    try {
      const nextState = !isActive;
      const updated = await updateWorkflowStatus(workflowId, nextState);
      setIsActive(updated.isActive);
      setWorkflowMeta(updated);
      toast({
        title: nextState ? 'Workflow activated' : 'Workflow paused',
        variant: 'info',
      });
    } catch (err) {
      toast({ title: 'Status update failed', description: err.message, variant: 'error' });
    } finally {
      setToggling(false);
    }
  };

  const handleOpenTestRun = async () => {
    const saved = await handleSave();
    if (saved) {
      setTestDialogOpen(true);
    }
  };

  const handleRotateWebhookToken = async () => {
    if (!workflowId) return;
    setRotatingToken(true);
    try {
      const result = await rotateWebhookToken(workflowId);
      setWorkflowMeta(result.workflow);
      setRevealedWebhookToken(result.webhookToken);
      toast({
        title: 'Webhook token regenerated',
        description: 'Copy the new token now—the previous token is invalidated.',
        variant: 'success',
      });
    } catch (err) {
      toast({ title: 'Failed to rotate token', description: err.message, variant: 'error' });
    } finally {
      setRotatingToken(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-48px)] flex-col bg-canvas p-6">
        <Skeleton className="h-10 w-full" />
        <div className="mt-4 grid flex-1 grid-cols-12 gap-4">
          <Skeleton className="col-span-3 h-full" />
          <Skeleton className="col-span-6 h-full" />
          <Skeleton className="col-span-3 h-full" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="p-6">
        <div className="mx-auto max-w-lg rounded-lg border border-status-errorBorder bg-surface p-6 text-center">
          <AlertCircle className="mx-auto mb-2 h-6 w-6 text-status-errorText" />
          <h2 className="text-sm font-semibold text-ink">Unable to load workflow</h2>
          <p className="mt-1 text-xs text-ink-secondary">{loadError}</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/workflows')}>
              Back to Workflows
            </Button>
            <Button size="sm" onClick={loadWorkflowData}>
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-48px)] flex-col bg-canvas">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => navigate('/workflows')}
            title="Back to Workflows"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <Input
            aria-label="Workflow name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-8 w-48 font-medium sm:w-64"
            placeholder="Workflow name"
          />

          <StatusBadge status={isActive ? 'active' : 'inactive'} />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant={showLibrary ? 'secondary' : 'ghost'}
            size="icon"
            onClick={() => setShowLibrary((v) => !v)}
            title="Toggle Nodes Library"
            aria-pressed={showLibrary}
          >
            <PanelLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => fitView({ padding: 0.2, duration: 250 })}
            title="Fit workflow to screen"
          >
            <Maximize2 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant={showInspector ? 'secondary' : 'ghost'}
            size="icon"
            onClick={() => setShowInspector((v) => !v)}
            title="Toggle Configuration Panel"
            aria-pressed={showInspector}
          >
            <PanelRight className="h-4 w-4" />
          </Button>

          <div className="mx-1 hidden h-5 w-px bg-border sm:block" />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleToggleActive}
            disabled={toggling || saving}
          >
            <Power className="h-3.5 w-3.5" />
            {isActive ? 'Deactivate' : 'Activate'}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleOpenTestRun}
            disabled={saving}
          >
            <Play className="h-3.5 w-3.5" />
            Test Workflow
          </Button>

          <Button type="button" size="sm" onClick={handleSave} disabled={saving}>
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </div>

      {/* Validation Alert Strip */}
      {validationErrors.length > 0 && (
        <div className="flex items-start justify-between gap-3 border-b border-status-errorBorder bg-status-errorBg px-4 py-2 text-xs text-status-errorText">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{validationErrors.join(' ')}</span>
          </div>
          <button
            type="button"
            onClick={() => setValidationErrors([])}
            className="font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3-Pane Builder Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {showLibrary && (
          <div className="absolute inset-y-0 left-0 z-20 h-full shadow-popover md:static md:z-auto md:shadow-none">
            <NodeLibrary
              onAddNode={handleAddNode}
              hasTrigger={hasTrigger}
              hasCondition={hasCondition}
            />
          </div>
        )}

        {/* Center React Flow Canvas */}
        <div className="relative flex-1" ref={wrapperRef}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            defaultEdgeOptions={DEFAULT_EDGE_OPTIONS}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            isValidConnection={isValidConnection}
            onNodeClick={(_, node) => {
              setSelectedNodeId(node.id);
              setShowInspector(true);
            }}
            onPaneClick={() => setSelectedNodeId(null)}
            onDrop={onDrop}
            onDragOver={onDragOver}
            deleteKeyCode={['Backspace', 'Delete']}
            fitView
            fitViewOptions={{ padding: 0.25 }}
          >
            <Background color="#D8DDE6" gap={18} size={1} />
            <Controls showInteractive />
          </ReactFlow>
        </div>

        {showInspector && (
          <div className="absolute inset-y-0 right-0 z-20 h-full shadow-popover lg:static lg:z-auto lg:shadow-none">
            <NodeInspector
              selectedNode={selectedNode}
              workflowId={workflowId}
              workflowMeta={workflowMeta}
              workflowDescription={description}
              onChangeDescription={setDescription}
              revealedWebhookToken={revealedWebhookToken}
              onUpdateNode={handleUpdateNode}
              onDeleteNode={handleDeleteNode}
              onRotateWebhookToken={handleRotateWebhookToken}
              rotatingToken={rotatingToken}
            />
          </div>
        )}
      </div>

      <TestRunDialog
        open={testDialogOpen}
        onOpenChange={setTestDialogOpen}
        isActive={isActive}
        onExecute={(triggerPayload) => executeWorkflow(workflowId, triggerPayload)}
      />
    </div>
  );
}

export function WorkflowBuilderPage() {
  return (
    <ReactFlowProvider>
      <BuilderWorkspace />
    </ReactFlowProvider>
  );
}
