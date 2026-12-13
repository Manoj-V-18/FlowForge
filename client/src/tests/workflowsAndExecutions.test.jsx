import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { WorkflowsPage } from '@/pages/WorkflowsPage';
import { ExecutionsPage } from '@/pages/ExecutionsPage';
import { ExecutionDetailPage } from '@/pages/ExecutionDetailPage';
import { renderWithProviders } from './testUtils';

const mockListWorkflows = vi.fn();
const mockDeleteWorkflow = vi.fn();
const mockUpdateWorkflowStatus = vi.fn();
const mockListRuns = vi.fn();
const mockGetRun = vi.fn();
const mockRetryRun = vi.fn();

vi.mock('@/api/workflowApi', () => ({
  listWorkflows: (...args) => mockListWorkflows(...args),
  deleteWorkflow: (...args) => mockDeleteWorkflow(...args),
  updateWorkflowStatus: (...args) => mockUpdateWorkflowStatus(...args),
}));

vi.mock('@/api/runApi', () => ({
  listRuns: (...args) => mockListRuns(...args),
  getRun: (...args) => mockGetRun(...args),
  retryRun: (...args) => mockRetryRun(...args),
}));

describe('Workflow Management & Execution History Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('WorkflowsPage lists workflows, filters, and deletes with confirmation', async () => {
    const user = userEvent.setup();
    mockListWorkflows
      .mockResolvedValueOnce({
        items: [
          {
            id: 'wf_1',
            name: 'Lead Router',
            description: 'Routes incoming leads',
            trigger: { type: 'webhook' },
            isActive: true,
            stats: { totalRuns: 5, lastRunAt: '2026-12-13T10:00:00.000Z' },
            createdAt: '2026-12-10T10:00:00.000Z',
          },
        ],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      })
      .mockResolvedValue({
        items: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
      });
    mockDeleteWorkflow.mockResolvedValueOnce({ success: true });

    render(renderWithProviders(<WorkflowsPage />));

    expect(await screen.findByText('Lead Router')).toBeInTheDocument();
    expect(screen.getByText('Routes incoming leads')).toBeInTheDocument();
    expect(screen.getByText('5 total runs')).toBeInTheDocument();

    // Open row actions menu and trigger delete confirmation
    await user.click(screen.getByRole('button', { name: /workflow actions/i }));
    await user.click(await screen.findByText('Delete'));

    expect(await screen.findByText(/are you sure you want to delete/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^delete$/i }));

    await waitFor(() => {
      expect(mockDeleteWorkflow).toHaveBeenCalledWith('wf_1');
    });
    expect(await screen.findByText(/no workflows found/i)).toBeInTheDocument();
  });

  test('ExecutionsPage displays runs, applies status filter tabs, and shows empty state', async () => {
    const user = userEvent.setup();
    mockListWorkflows.mockResolvedValue({ items: [] });
    mockListRuns
      .mockResolvedValueOnce({
        items: [
          {
            id: '507f1f77bcf86cd799439011',
            workflowId: 'wf_1',
            workflowName: 'Order Sync',
            status: 'success',
            triggerSource: 'webhook',
            durationMs: 35,
            startedAt: '2026-12-13T12:00:00.000Z',
          },
        ],
        pagination: { page: 1, limit: 15, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        items: [],
        pagination: { page: 1, limit: 15, total: 0, totalPages: 1 },
      });

    render(renderWithProviders(<ExecutionsPage />));

    expect(await screen.findByText('Order Sync')).toBeInTheDocument();
    expect(screen.getByText('35 ms')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /failed/i }));

    await waitFor(() => {
      expect(mockListRuns).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'failed' })
      );
    });
    expect(await screen.findByText(/no executions found/i)).toBeInTheDocument();
  });

  test('ExecutionDetailPage displays trigger data, condition result, step logs, and error message', async () => {
    mockGetRun.mockResolvedValueOnce({
      id: 'run_fail_1',
      workflowId: 'wf_1',
      workflowName: 'Email Alerts',
      status: 'failed',
      triggerSource: 'manual',
      conditionResult: true,
      durationMs: 25,
      startedAt: '2026-12-13T12:00:00.000Z',
      errorMessage: 'Email provider is not configured',
      triggerData: { email: 'user@acme.com', score: 95 },
      executionLog: [
        {
          step: 'Trigger',
          type: 'manual',
          status: 'success',
          input: { email: 'user@acme.com', score: 95 },
          output: { received: true },
          durationMs: 1,
        },
        {
          step: 'Condition',
          type: 'condition',
          status: 'success',
          input: { field: 'score', operator: 'greaterThan', value: 80 },
          output: { passed: true },
          durationMs: 2,
        },
        {
          step: 'Send Email',
          type: 'sendEmail',
          status: 'failed',
          input: { to: 'user@acme.com' },
          output: null,
          error: 'Email provider is not configured',
          durationMs: 10,
        },
      ],
    });

    render(
      renderWithProviders(
        <Routes>
          <Route path="/executions/:id" element={<ExecutionDetailPage />} />
        </Routes>,
        { initialEntries: ['/executions/run_fail_1'] }
      )
    );

    expect(await screen.findByText('Email Alerts')).toBeInTheDocument();
    expect(screen.getByText('Execution failed')).toBeInTheDocument();
    expect(screen.getAllByText(/email provider is not configured/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/passed \(true\)/i)).toBeInTheDocument();
    expect(screen.getByText('Send Email')).toBeInTheDocument();
    expect(screen.getByText('25 ms')).toBeInTheDocument();
  });
});
