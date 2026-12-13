import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  GitBranch,
  MinusCircle,
  RotateCw,
  XCircle,
} from 'lucide-react';
import { getRun, retryRun } from '@/api/runApi';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/common/StatusBadge';
import { JsonViewer } from '@/components/common/JsonViewer';
import { useToast } from '@/components/common/ToastProvider';

function formatTimestamp(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleString();
}

function formatDuration(ms) {
  if (!ms || ms < 1000) return `${ms || 0} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

function StepIcon({ status }) {
  if (status === 'success') {
    return <CheckCircle2 className="h-4 w-4 text-status-successText" />;
  }
  if (status === 'failed') {
    return <XCircle className="h-4 w-4 text-status-errorText" />;
  }
  return <MinusCircle className="h-4 w-4 text-ink-muted" />;
}

export function ExecutionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [run, setRun] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getRun(id);
      setRun(data);
    } catch (err) {
      setError(err.message || 'Failed to load execution details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleRetry = async () => {
    if (!run) return;
    setRetrying(true);
    try {
      const newRun = await retryRun(run.id);
      toast({
        title: `Retry finished (${newRun.status})`,
        variant: newRun.status === 'success' ? 'success' : 'warning',
      });
      navigate(`/executions/${newRun.id}`);
    } catch (err) {
      toast({ title: 'Retry failed', description: err.message, variant: 'error' });
    } finally {
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-72" />
        <div className="grid gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !run) {
    return (
      <div className="rounded-lg border border-status-errorBorder bg-surface p-6 text-center">
        <AlertCircle className="mx-auto mb-2 h-6 w-6 text-status-errorText" />
        <h2 className="text-sm font-semibold text-ink">Unable to load execution</h2>
        <p className="mt-1 text-xs text-ink-secondary">{error || 'Execution not found.'}</p>
        <div className="mt-4 flex justify-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate('/executions')}>
            Back to Executions
          </Button>
          <Button size="sm" onClick={fetchDetail}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const conditionStep = (run.executionLog || []).find((entry) => entry.type === 'condition');
  const actionSteps = (run.executionLog || []).filter(
    (entry) => entry.step !== 'Trigger' && entry.type !== 'condition'
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/executions')}
            aria-label="Back to Executions"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold tracking-tight text-ink">
                {run.workflowName || 'Workflow Execution'}
              </h2>
              <StatusBadge status={run.status} />
            </div>
            <p className="mt-0.5 font-mono text-xs text-ink-secondary">ID: {run.id}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/workflows/${run.workflowId}`}>
              <GitBranch className="h-3.5 w-3.5" />
              Open Workflow
            </Link>
          </Button>
          <Button size="sm" onClick={handleRetry} disabled={retrying}>
            <RotateCw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} />
            {retrying ? 'Retrying...' : 'Retry Run'}
          </Button>
        </div>
      </div>

      {/* Run Error Banner */}
      {run.status === 'failed' && run.errorMessage && (
        <div className="flex items-start gap-2.5 rounded-md border border-status-errorBorder bg-status-errorBg px-4 py-3 text-[13px] text-status-errorText">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Execution failed</p>
            <p className="mt-0.5 text-xs">{run.errorMessage}</p>
          </div>
        </div>
      )}

      {/* Summary Metadata Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-surface p-3.5">
          <p className="text-xs font-medium text-ink-secondary">Trigger Source</p>
          <p className="mt-1.5 text-sm font-semibold capitalize text-ink">
            {run.triggerSource || 'manual'}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-3.5">
          <p className="text-xs font-medium text-ink-secondary">Condition Evaluation</p>
          <div className="mt-1.5">
            {run.conditionResult === true ? (
              <StatusBadge status="success" label="Passed (true)" />
            ) : run.conditionResult === false ? (
              <StatusBadge status="warning" label="Did not match (false)" />
            ) : (
              <span className="text-sm font-medium text-ink-secondary">Not evaluated</span>
            )}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-surface p-3.5">
          <p className="text-xs font-medium text-ink-secondary">Total Duration</p>
          <p className="mt-1.5 font-mono text-sm font-semibold tabular-nums text-ink">
            {formatDuration(run.durationMs)}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-3.5">
          <p className="text-xs font-medium text-ink-secondary">Started At</p>
          <p className="mt-1.5 text-xs font-medium text-ink">
            {formatTimestamp(run.startedAt || run.createdAt)}
          </p>
        </div>
      </div>

      {/* Trigger Input Data & Condition Evaluation Details */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-surface p-4">
          <h3 className="mb-3 text-sm font-semibold text-ink">Trigger Input Data</h3>
          <JsonViewer data={run.triggerData} emptyLabel="Empty trigger payload" />
        </section>

        <section className="rounded-lg border border-border bg-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">Condition Evaluation</h3>
            {conditionStep && <StatusBadge status={conditionStep.status} />}
          </div>
          {conditionStep ? (
            <div className="space-y-3">
              {conditionStep.error && (
                <p className="rounded border border-status-errorBorder bg-status-errorBg px-3 py-2 text-xs text-status-errorText">
                  {conditionStep.error}
                </p>
              )}
              <JsonViewer
                data={conditionStep.output || conditionStep.input}
                emptyLabel="No condition output recorded"
              />
            </div>
          ) : (
            <p className="text-xs text-ink-secondary">No condition log recorded for this run.</p>
          )}
        </section>
      </div>

      {/* Individual Action Results & Full Execution Log */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-ink">Execution Logs &amp; Action Results</h3>
            <p className="text-xs text-ink-secondary">
              {actionSteps.length} action step{actionSteps.length === 1 ? '' : 's'} recorded in sequence.
            </p>
          </div>
        </div>

        <div className="divide-y divide-border rounded-lg border border-border bg-surface">
          {(run.executionLog || []).map((entry, idx) => (
            <div key={`${entry.step}_${idx}`} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <StepIcon status={entry.status} />
                  <div>
                    <p className="text-[13px] font-semibold text-ink">{entry.step}</p>
                    <p className="font-mono text-[11px] text-ink-secondary">{entry.type}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-ink-secondary">
                    <Clock className="h-3 w-3" />
                    {formatDuration(entry.durationMs)}
                  </span>
                  <StatusBadge status={entry.status} />
                </div>
              </div>

              {entry.error && (
                <div className="mt-3 rounded border border-status-errorBorder bg-status-errorBg px-3 py-2 text-xs text-status-errorText">
                  {entry.error}
                </div>
              )}

              <div className="mt-3 grid gap-3 lg:grid-cols-2">
                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                    Input
                  </p>
                  <JsonViewer data={entry.input} emptyLabel="None" />
                </div>
                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                    Output
                  </p>
                  <JsonViewer data={entry.output} emptyLabel="None" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
