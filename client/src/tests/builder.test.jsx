import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
  createBuilderNode,
  validateAndMapGraph,
  workflowToGraph,
  wouldCreateCycle,
} from '@/lib/workflowGraphMapper';
import { NodeInspector } from '@/components/builder/NodeInspector';
import { TestRunDialog } from '@/components/builder/TestRunDialog';
import { WorkflowBuilderPage } from '@/pages/WorkflowBuilderPage';
import { renderWithProviders } from './testUtils';

const mockCreateWorkflow = vi.fn();
const mockGetWorkflow = vi.fn();
const mockUpdateWorkflow = vi.fn();
const mockUpdateWorkflowStatus = vi.fn();
const mockExecuteWorkflow = vi.fn();
const mockRotateWebhookToken = vi.fn();

vi.mock('@/api/workflowApi', () => ({
  createWorkflow: (...args) => mockCreateWorkflow(...args),
  getWorkflow: (...args) => mockGetWorkflow(...args),
  updateWorkflow: (...args) => mockUpdateWorkflow(...args),
  updateWorkflowStatus: (...args) => mockUpdateWorkflowStatus(...args),
  executeWorkflow: (...args) => mockExecuteWorkflow(...args),
  rotateWebhookToken: (...args) => mockRotateWebhookToken(...args),
}));

describe('Workflow Graph Mapper, Node Inspector, Test Run & Builder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('Graph mapper prevents cycles, validates connected graph, and maps to backend schema', () => {
    const edges = [
      { id: 'e1', source: 't1', target: 'c1' },
      { id: 'e2', source: 'c1', target: 'a1' },
    ];
    expect(wouldCreateCycle(edges, 'a1', 't1')).toBe(true);
    expect(wouldCreateCycle(edges, 'a1', 'a2')).toBe(false);

    const t1 = {
      id: 't1',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: { label: 'Hook', triggerType: 'webhook', config: {} },
    };
    const c1 = {
      id: 'c1',
      type: 'condition',
      position: { x: 0, y: 120 },
      data: { label: 'Score Check', enabled: true, field: 'score', operator: 'greaterThan', value: '80' },
    };
    const a1 = {
      id: 'a1',
      type: 'action',
      position: { x: 0, y: 240 },
      data: {
        label: 'Save Lead',
        actionType: 'createRecord',
        config: { entity: 'leads', dataText: '{"email":"{{trigger.email}}"}' },
      },
    };

    const result = validateAndMapGraph({
      name: 'Lead Intake',
      nodes: [t1, c1, a1],
      edges,
    });

    expect(result.valid).toBe(true);
    expect(result.payload.trigger.type).toBe('webhook');
    expect(result.payload.condition).toEqual({
      enabled: true,
      field: 'score',
      operator: 'greaterThan',
      value: 80,
    });
    expect(result.payload.actions).toHaveLength(1);
    expect(result.payload.actions[0].config.data).toEqual({ email: '{{trigger.email}}' });

    const roundTrip = workflowToGraph({ ...result.payload, nodes: [], edges: [] });
    expect(roundTrip.nodes).toHaveLength(3);
    expect(roundTrip.edges).toHaveLength(2);
  });

  test('NodeInspector updates Condition field and deletes node', async () => {
    const user = userEvent.setup();
    const onUpdateNode = vi.fn();
    const onDeleteNode = vi.fn();
    const condNode = createBuilderNode('condition');

    render(
      renderWithProviders(
        <NodeInspector
          selectedNode={condNode}
          workflowId="wf_1"
          onUpdateNode={onUpdateNode}
          onDeleteNode={onDeleteNode}
          onRotateWebhookToken={vi.fn()}
        />
      )
    );

    const fieldInput = screen.getByLabelText(/trigger payload field/i);
    await user.clear(fieldInput);
    await user.type(fieldInput, 'amount');

    expect(onUpdateNode).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /delete selected node/i }));
    expect(onDeleteNode).toHaveBeenCalledWith(condNode.id);
  });

  test('TestRunDialog executes active workflow and displays step logs', async () => {
    const user = userEvent.setup();
    const onExecute = vi.fn().mockResolvedValueOnce({
      id: 'run_99',
      status: 'success',
      conditionResult: true,
      durationMs: 18,
      executionLog: [
        { step: 'Trigger', type: 'manual', status: 'success' },
        { step: 'Notify Team', type: 'notification', status: 'success' },
      ],
    });

    render(
      renderWithProviders(
        <TestRunDialog
          open
          onOpenChange={vi.fn()}
          isActive
          onExecute={onExecute}
        />
      )
    );

    await user.click(screen.getByRole('button', { name: /run test/i }));

    await waitFor(() => {
      expect(onExecute).toHaveBeenCalledWith({ email: 'lead@acme.com', score: 92 });
    });
    expect(await screen.findByText(/18 ms/i)).toBeInTheDocument();
    expect(screen.getByText('Notify Team')).toBeInTheDocument();
  });

  test('WorkflowBuilderPage saves new workflow and loads/edits existing workflow', async () => {
    const user = userEvent.setup();
    mockCreateWorkflow.mockResolvedValueOnce({
      workflow: {
        id: 'wf_new_1',
        name: 'My New Flow',
        isActive: false,
        trigger: { type: 'manual' },
      },
    });

    render(
      renderWithProviders(
        <Routes>
          <Route path="/workflows/new" element={<WorkflowBuilderPage />} />
          <Route path="/workflows/:id" element={<WorkflowBuilderPage />} />
        </Routes>,
        { initialEntries: ['/workflows/new'] }
      )
    );

    const nameInput = await screen.findByLabelText(/workflow name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'My New Flow');

    await user.click(screen.getByRole('button', { name: /^save$/i }));

    await waitFor(() => {
      expect(mockCreateWorkflow).toHaveBeenCalledTimes(1);
    });
    expect(mockCreateWorkflow.mock.calls[0][0].name).toBe('My New Flow');
  });

  test('WorkflowBuilderPage loads existing workflow for editing and updates via API', async () => {
    const user = userEvent.setup();
    mockGetWorkflow.mockResolvedValueOnce({
      id: 'wf_existing',
      name: 'Existing Flow',
      description: '',
      isActive: true,
      trigger: { type: 'manual', config: {} },
      condition: { enabled: false, field: '', operator: 'equals', value: '' },
      actions: [
        {
          id: 'act_1',
          type: 'notification',
          name: 'Send Alert',
          config: { title: 'Hi', message: 'World' },
        },
      ],
      nodes: [],
      edges: [],
    });
    mockUpdateWorkflow.mockResolvedValueOnce({
      workflow: {
        id: 'wf_existing',
        name: 'Existing Flow Updated',
        isActive: true,
        trigger: { type: 'manual' },
      },
    });

    render(
      renderWithProviders(
        <Routes>
          <Route path="/workflows/:id" element={<WorkflowBuilderPage />} />
        </Routes>,
        { initialEntries: ['/workflows/wf_existing'] }
      )
    );

    const nameInput = await screen.findByDisplayValue('Existing Flow');
    await user.clear(nameInput);
    await user.type(nameInput, 'Existing Flow Updated');
    await user.click(screen.getByRole('button', { name: /^save$/i }));

    await waitFor(() => {
      expect(mockUpdateWorkflow).toHaveBeenCalledWith(
        'wf_existing',
        expect.objectContaining({ name: 'Existing Flow Updated' })
      );
    });
  });
});
