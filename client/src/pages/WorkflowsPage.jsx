import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  GitBranch,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { deleteWorkflow, listWorkflows, updateWorkflowStatus } from '@/api/workflowApi';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TableSkeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToast } from '@/components/common/ToastProvider';

function formatDate(isoString, fallback = '—') {
  if (!isoString) return fallback;
  return new Date(isoString).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateTime(isoString, fallback = 'Never') {
  if (!isoString) return fallback;
  return new Date(isoString).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const STATUS_TABS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Paused' },
];

export function WorkflowsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [triggerFilter, setTriggerFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (searchParams.get('create') === 'true') {
      navigate('/workflows/new', { replace: true });
    }
  }, [navigate, searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listWorkflows({
        search: debouncedSearch,
        status: statusFilter,
        triggerType: triggerFilter,
        page,
        limit: 10,
      });
      setItems(data.items || []);
      setPagination(data.pagination || { page: 1, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || 'Failed to load workflows');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, statusFilter, triggerFilter]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const handleToggle = async (workflow) => {
    try {
      const updated = await updateWorkflowStatus(workflow.id, !workflow.isActive);
      setItems((prev) => prev.map((w) => (w.id === workflow.id ? updated : w)));
      toast({
        title: updated.isActive ? 'Workflow activated' : 'Workflow paused',
        variant: 'info',
      });
    } catch (err) {
      toast({ title: 'Update failed', description: err.message, variant: 'error' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteWorkflow(deleteTarget.id);
      toast({ title: 'Workflow deleted', variant: 'success' });
      setDeleteTarget(null);
      fetchList();
    } catch (err) {
      toast({ title: 'Delete failed', description: err.message, variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">Workflows</h2>
          <p className="text-[13px] text-ink-secondary">
            Manage automated workflows, triggers, and activation status.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchList} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={() => navigate('/workflows/new')}>
            <Plus className="h-3.5 w-3.5" />
            Create Workflow
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={statusFilter === tab.value}
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 ${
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
            aria-label="Filter by trigger type"
            value={triggerFilter}
            onChange={(e) => {
              setTriggerFilter(e.target.value);
              setPage(1);
            }}
            className="w-36"
          >
            <option value="all">All triggers</option>
            <option value="manual">Manual</option>
            <option value="webhook">Webhook</option>
            <option value="schedule">Schedule</option>
          </Select>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-ink-muted" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name or description..."
            className="pl-8"
          />
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-md border border-status-errorBorder bg-status-errorBg px-4 py-3 text-[13px] text-status-errorText">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchList}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={5} columns={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={GitBranch}
          title="No workflows found"
          description={
            search || statusFilter !== 'all' || triggerFilter !== 'all'
              ? 'No workflows match your active search or filters.'
              : 'Create your first workflow using the visual node builder.'
          }
          action={
            search || statusFilter !== 'all' || triggerFilter !== 'all' ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setDebouncedSearch('');
                  setStatusFilter('all');
                  setTriggerFilter('all');
                  setPage(1);
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button size="sm" onClick={() => navigate('/workflows/new')}>
                <Plus className="h-3.5 w-3.5" />
                Create Workflow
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
                <TableHead>Trigger</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Execution</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="w-12 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((wf) => (
                <TableRow
                  key={wf.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/workflows/${wf.id}`)}
                >
                  <TableCell className="max-w-xs">
                    <Link
                      to={`/workflows/${wf.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="block truncate font-medium text-ink hover:text-accent focus-visible:text-accent focus-visible:underline focus-visible:outline-none"
                    >
                      {wf.name}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-ink-secondary">
                      {wf.description || 'No description'}
                    </p>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex rounded border border-border bg-canvas px-2 py-0.5 text-xs font-medium capitalize text-ink-secondary">
                      {wf.trigger?.type || 'manual'}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={wf.isActive ? 'active' : 'inactive'} />
                  </TableCell>
                  <TableCell className="text-xs text-ink-secondary">
                    <div>{formatDateTime(wf.stats?.lastRunAt)}</div>
                    <div className="font-mono text-[11px] text-ink-muted">
                      {wf.stats?.totalRuns || 0} total runs
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-ink-secondary">
                    {formatDate(wf.createdAt)}
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label="Workflow actions">
                          <MoreHorizontal className="h-4 w-4 text-ink-secondary" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => navigate(`/workflows/${wf.id}`)}>
                          <Pencil className="h-3.5 w-3.5 text-ink-secondary" />
                          <span>Edit in builder</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => navigate(`/executions?workflowId=${wf.id}`)}>
                          <Activity className="h-3.5 w-3.5 text-ink-secondary" />
                          <span>View executions</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => handleToggle(wf)}>
                          <Power className="h-3.5 w-3.5 text-ink-secondary" />
                          <span>{wf.isActive ? 'Deactivate' : 'Activate'}</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem destructive onSelect={() => setDeleteTarget(wf)}>
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-ink-secondary">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} workflows)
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete workflow"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? Its execution history will also be removed.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
