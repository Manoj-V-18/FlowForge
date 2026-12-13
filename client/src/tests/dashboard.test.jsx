import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { OverviewPage } from '@/pages/OverviewPage';
import { renderWithProviders } from './testUtils';

const mockFetchDashboardSummary = vi.fn();

vi.mock('@/api/dashboardApi', () => ({
  fetchDashboardSummary: (...args) => mockFetchDashboardSummary(...args),
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', name: 'Alex Rivera', email: 'alex@flowforge.dev' },
  }),
}));

describe('Dashboard OverviewPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('Renders onboarding empty state when new user has zero workflows and runs', async () => {
    mockFetchDashboardSummary.mockResolvedValueOnce({
      metrics: {
        totalWorkflows: 0,
        activeWorkflows: 0,
        totalExecutions: 0,
        successExecutions: 0,
        failedExecutions: 0,
        successRate: 0,
      },
      dailyTrends: [{ date: '2026-12-13', success: 0, failed: 0, other: 0, total: 0 }],
      recentActivity: [],
    });

    render(renderWithProviders(<OverviewPage />));

    expect(await screen.findByText(/get started with flowforge/i)).toBeInTheDocument();
    expect(screen.getByText(/no recent executions/i)).toBeInTheDocument();
  });

  test('Loads real metrics, performance stats, and recent activity from API', async () => {
    mockFetchDashboardSummary.mockResolvedValueOnce({
      metrics: {
        totalWorkflows: 4,
        activeWorkflows: 3,
        totalExecutions: 12,
        successExecutions: 10,
        failedExecutions: 2,
        successRate: 83,
      },
      dailyTrends: [{ date: '2026-12-13', success: 10, failed: 2, other: 0, total: 12 }],
      recentActivity: [
        {
          id: 'run_1',
          workflowId: 'wf_1',
          workflowName: 'Lead Qualification Flow',
          status: 'success',
          triggerSource: 'webhook',
          durationMs: 42,
          executedAt: '2026-12-13T10:00:00.000Z',
          errorMessage: null,
        },
      ],
    });

    render(renderWithProviders(<OverviewPage />));

    expect(await screen.findByText('Lead Qualification Flow')).toBeInTheDocument();
    expect(screen.getByText('83%')).toBeInTheDocument();
    expect(screen.getByText('42 ms')).toBeInTheDocument();
    expect(screen.getByText(/total workflows/i)).toBeInTheDocument();
  });

  test('Displays error state and retries loading when API fails', async () => {
    const user = userEvent.setup();
    mockFetchDashboardSummary
      .mockRejectedValueOnce(new Error('Database unavailable'))
      .mockResolvedValueOnce({
        metrics: {
          totalWorkflows: 1,
          activeWorkflows: 1,
          totalExecutions: 0,
          successExecutions: 0,
          failedExecutions: 0,
          successRate: 0,
        },
        dailyTrends: [],
        recentActivity: [],
      });

    render(renderWithProviders(<OverviewPage />));

    expect(await screen.findByText(/database unavailable/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(mockFetchDashboardSummary).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText(/no recent executions/i)).toBeInTheDocument();
  });
});
