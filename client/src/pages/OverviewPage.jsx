import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Layers,
  Play,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { fetchDashboardSummary } from '@/api/dashboardApi';
import { Button } from '@/components/ui/button';
import { Skeleton, TableSkeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { PerformanceChart } from '@/components/dashboard/PerformanceChart';

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDuration(ms) {
  if (!ms || ms < 1000) return `${ms || 0} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

function formatTimestamp(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-6 w-28" />
        </div>
        <Skeleton className="h-8 w-36" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-lg border border-border bg-surface p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-7 w-14" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-lg border border-border bg-surface p-4 lg:col-span-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-4 h-48 w-full" />
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <Skeleton className="h-4 w-28" />
          <div className="mt-4 space-y-2.5">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
      </div>

      <TableSkeleton rows={4} columns={4} />
    </div>
  );
}

export function OverviewPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [days, setDays] = useState(7);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadSummary = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const data = await fetchDashboardSummary(days);
        setSummary(data);
      } catch (err) {
        setError(err.message || 'Failed to load dashboard metrics');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [days]
  );

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  if (loading && !summary) {
    return <DashboardSkeleton />;
  }

  const firstName = (user?.name || 'there').split(' ')[0];
  const metrics = summary?.metrics || {
    totalWorkflows: 0,
    activeWorkflows: 0,
    totalExecutions: 0,
    successExecutions: 0,
    failedExecutions: 0,
    successRate: 0,
  };
  const dailyTrends = summary?.dailyTrends || [];
  const recentActivity = summary?.recentActivity || [];
  const isNewWorkspace = metrics.totalWorkflows === 0 && metrics.totalExecutions === 0;

  const statCards = [
    {
      label: 'Total Workflows',
      value: metrics.totalWorkflows,
      icon: GitBranch,
      tone: 'text-ink-secondary',
    },
    {
      label: 'Active Workflows',
      value: metrics.activeWorkflows,
      icon: CheckCircle2,
      tone: 'text-status-successText',
    },
    {
      label: 'Total Executions',
      value: metrics.totalExecutions,
      icon: Activity,
      tone: 'text-accent',
    },
    {
      label: 'Failed Executions',
      value: metrics.failedExecutions,
      icon: AlertCircle,
      tone: metrics.failedExecutions > 0 ? 'text-status-errorText' : 'text-ink-secondary',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Header */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-ink-secondary">
            {getTimeGreeting()}, {firstName}
          </p>
          <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-ink">Overview</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
            {[7, 14].map((range) => (
              <button
                key={range}
                type="button"
                aria-pressed={days === range}
                onClick={() => setDays(range)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 ${
                  days === range
                    ? 'bg-canvas font-semibold text-ink shadow-subtle'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {range}d
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => loadSummary({ silent: true })}
            disabled={refreshing}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button type="button" size="sm" onClick={() => navigate('/workflows/new')}>
            <Plus className="h-3.5 w-3.5" />
            Create Workflow
          </Button>
        </div>
      </div>

      {/* API Failure Banner */}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-status-errorBorder bg-status-errorBg px-4 py-3 text-[13px] text-status-errorText">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => loadSummary()}>
            Retry
          </Button>
        </div>
      )}

      {/* 2. Overview Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-lg border border-border bg-surface px-4 py-3.5 shadow-subtle"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink-secondary">{card.label}</span>
                <Icon className={`h-4 w-4 ${card.tone}`} />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-ink">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Onboarding Empty State for New Accounts */}
      {isNewWorkspace && !error && (
        <section className="rounded-lg border border-border bg-surface p-5">
          <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-semibold text-ink">Get started with FlowForge</h3>
              <p className="mt-0.5 text-[13px] text-ink-secondary">
                Your workspace has no workflows yet. Build your first automation in three steps.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => navigate('/templates')}>
                <Layers className="h-3.5 w-3.5" />
                Browse Templates
              </Button>
              <Button size="sm" onClick={() => navigate('/workflows/new')}>
                <Plus className="h-3.5 w-3.5" />
                Create Workflow
              </Button>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {[
              {
                step: '1',
                title: 'Choose a trigger',
                detail: 'Start workflows manually, from an incoming webhook, or on a cron schedule.',
              },
              {
                step: '2',
                title: 'Add conditions & actions',
                detail: 'Filter payloads and chain MongoDB records, notifications, or emails.',
              },
              {
                step: '3',
                title: 'Run & inspect logs',
                detail: 'Track every step input, output, and execution duration in real time.',
              },
            ].map((item) => (
              <div key={item.step} className="rounded-md border border-border bg-canvas p-3.5">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-border bg-surface text-[11px] font-semibold text-ink">
                  {item.step}
                </span>
                <h4 className="mt-2.5 text-[13px] font-semibold text-ink">{item.title}</h4>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Workflow Performance & 5. Quick Actions */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PerformanceChart dailyTrends={dailyTrends} metrics={metrics} />
        </div>

        <section className="rounded-lg border border-border bg-surface p-4">
          <h3 className="text-sm font-semibold text-ink">Quick Actions</h3>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Jump directly to common workflow tasks.
          </p>

          <div className="mt-4 divide-y divide-border rounded-md border border-border">
            {[
              {
                title: 'Create Workflow',
                subtitle: 'Configure trigger, condition, and actions',
                icon: Plus,
                to: '/workflows/new',
              },
              {
                title: 'View Executions',
                subtitle: 'Inspect run logs and step timings',
                icon: Play,
                to: '/executions',
              },
              {
                title: 'Manage Workflows',
                subtitle: 'Enable, pause, or update automations',
                icon: GitBranch,
                to: '/workflows',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  to={item.to}
                  className="flex items-center justify-between gap-3 px-3 py-3 transition-colors hover:bg-canvas"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-canvas text-ink-secondary">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-ink">{item.title}</p>
                      <p className="truncate text-xs text-ink-secondary">{item.subtitle}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted" />
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      {/* 3. Recent Activity */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-ink">Recent Activity</h3>
            <p className="text-xs text-ink-secondary">Latest workflow executions from MongoDB.</p>
          </div>
          {recentActivity.length > 0 && (
            <Link
              to="/executions"
              className="text-xs font-medium text-accent hover:underline"
            >
              View all executions
            </Link>
          )}
        </div>

        {recentActivity.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No recent executions"
            description={
              metrics.totalWorkflows > 0
                ? 'Execute an active workflow manually, via webhook, or on schedule to inspect activity here.'
                : 'Once you create and run a workflow, its execution history will appear here.'
            }
            action={
              metrics.totalWorkflows > 0 ? (
                <Button variant="outline" size="sm" onClick={() => navigate('/workflows')}>
                  Go to Workflows
                </Button>
              ) : null
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Workflow Name</TableHead>
                <TableHead>Execution Time</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Duration</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentActivity.map((item) => (
                <TableRow
                  key={item.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/executions/${item.id}`)}
                >
                  <TableCell>
                    <Link
                      to={`/executions/${item.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-medium text-ink hover:text-accent focus-visible:text-accent focus-visible:underline focus-visible:outline-none"
                    >
                      {item.workflowName}
                    </Link>
                    {item.errorMessage && (
                      <p className="mt-0.5 max-w-md truncate text-xs text-status-errorText">
                        {item.errorMessage}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-ink-secondary">
                    {formatTimestamp(item.executedAt)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={item.status} />
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums text-ink-secondary">
                    {formatDuration(item.durationMs)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
