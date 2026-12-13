import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { GitFork } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isNodeConfigured } from '@/lib/workflowGraphMapper';

export function ConditionNode({ id, data, selected }) {
  const configured = isNodeConfigured({ id, type: 'condition', data });
  const enabled = data?.enabled !== false;

  const summary = !enabled
    ? 'Bypassed (always pass)'
    : data?.field
      ? `${data.field} ${data.operator || 'equals'} ${String(data.value ?? '')}`
      : 'Configure rule';

  return (
    <div
      className={cn(
        'w-60 rounded-lg border bg-surface px-3.5 py-2.5 shadow-subtle transition-colors',
        selected ? 'border-accent ring-2 ring-accent/20' : 'border-border hover:border-[#CBD5E1]'
      )}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-2.5 !w-2.5 !border-2 !border-surface !bg-ink-secondary"
      />

      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-status-warningBorder bg-status-warningBg text-status-warningText">
            <GitFork className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-ink">
              {data?.label || 'Check Condition'}
            </p>
            <p className="truncate font-mono text-[11px] text-ink-secondary">{summary}</p>
          </div>
        </div>

        <span
          title={configured ? 'Configured' : 'Needs configuration'}
          className={cn(
            'mt-1 h-2 w-2 shrink-0 rounded-full',
            configured ? 'bg-[#16A34A]' : 'bg-[#D97706]'
          )}
        />
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2.5 !w-2.5 !border-2 !border-surface !bg-accent"
      />
    </div>
  );
}
