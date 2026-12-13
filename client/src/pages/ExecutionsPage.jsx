import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Activity, AlertCircle, RefreshCw } from 'lucide-react';
import { listRuns } from '@/api/runApi';
import { listWorkflows } from '@/api/workflowApi';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TableSkeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'success', label: 'Successful' },
  { value: 'failed', label: 'Failed' },
  { value: 'running', label: 'Running' },
];

function formatDateTime(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDuration(ms) {
  if (!ms || ms < 1000) return `${ms || 0} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function ExecutionsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialWorkflowId = searchParams.get('workflowId') || '';
  const [workflowFilter, setWorkflowFilter] = useState(initialWorkflowId);
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [runs, setRuns] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const legacyRunId = searchParams.get('runId');
    if (legacyRunId) {
      navigate(`/executions/${legacyRunId}`, { replace: true });
    }
  }, [navigate, searchParams]);

  useEffect(() => {
    listWorkflows({ limit: 50 })
      .then((data) => setWorkflows(data.items || []))
      .catch(() => {
        // Non-blocking: filter dropdown stays optional
      });
  }, []);

  const fetchRuns = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listRuns({
        workflowId: workflowFilter,
        status: statusFilter,
        page,
        limit: 15,
      });
      setRuns(data.items || []);
      setPagination(data.pagination || { page: 1, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || 'Failed to load execution history');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, workflowFilter]);

  useEffect(() => {
    fetchRuns();
  }, [fetchRuns]);

  const handleWorkflowFilterChange = (nextWorkflowId) => {
    setWorkflowFilter(nextWorkflowId);
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (nextWorkflowId) {
      nextParams.set('workflowId', nextWorkflowId);
    } else {
      nextParams.delete('workflowId');
    }
    setSearchParams(nextParams, { replace: true });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">Executions</h2>
          <p className="text-[13px] text-ink-secondary">
            Track every workflow run, condition outcome, and action log.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={fetchRuns} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit rounded-md border border-border bg-surface p-0.5">
          {STATUS_FILTERS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={statusFilter === tab.value}
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className={`rounded px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 ${
                statusFilter === tab.value
                  ? 'bg-canvas font-semibold text-ink shadow-subtle'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Select
          aria-label="Filter by workflow"
          value={workflowFilter}
          onChange={(e) => handleWorkflowFilterChange(e.target.value)}
          className="w-full sm:w-64"
        >
          <option value="">All workflows</option>
          {workflows.map((wf) => (
            <option key={wf.id} value={wf.id}>
              {wf.name}
            </option>
          ))}
        </Select>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-md border border-status-errorBorder bg-status-errorBg px-4 py-3 text-[13px] text-status-errorText">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchRuns}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={6} columns={6} />
      ) : runs.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No executions found"
          description={
            statusFilter !== 'all' || workflowFilter
              ? 'No execution runs match the selected filters.'
              : 'Run a workflow manually, via webhook, or on a schedule to inspect logs here.'
          }
          action={
            statusFilter !== 'all' || workflowFilter ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setStatusFilter('all');
                  handleWorkflowFilterChange('');
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => navigate('/workflows')}>
                View Workflows
              </Button>
            )
          }
        />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Workflow</TableHead>
                <TableHead>Execution ID</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Started Time</TableHead>
                <TableHead>Trigger</TableHead>
                <TableHead className="text-right">Duration</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.map((run) => (
                <TableRow
                  key={run.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/executions/${run.id}`)}
                >
                  <TableCell>
                    <Link
                      to={`/executions/${run.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-medium text-ink hover:text-accent focus-visible:text-accent focus-visible:underline focus-visible:outline-none"
                    >
                      {run.workflowName || 'Untitled Workflow'}
                    </Link>
                    {run.errorMessage && (
                      <p className="mt-0.5 max-w-sm truncate text-xs text-status-errorText">
                        {run.errorMessage}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-ink-secondary">
                    {run.id.slice(-8)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={run.status} />
                  </TableCell>
                  <TableCell className="text-xs text-ink-secondary">
                    {formatDateTime(run.startedAt || run.createdAt)}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex rounded border border-border bg-canvas px-2 py-0.5 text-xs font-medium capitalize text-ink-secondary">
                      {run.triggerSource || 'manual'}
                    </span>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums text-ink-secondary">
                    {formatDuration(run.durationMs)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-ink-secondary">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} executions)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
