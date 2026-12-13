import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { Clock, Play, Webhook } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isNodeConfigured } from '@/lib/workflowGraphMapper';

const TRIGGER_META = {
  manual: { label: 'Manual trigger', icon: Play },
  webhook: { label: 'Webhook trigger', icon: Webhook },
  schedule: { label: 'Scheduled cron', icon: Clock },
};

export function TriggerNode({ id, data, selected }) {
  const triggerType = data?.triggerType || 'manual';
  const meta = TRIGGER_META[triggerType] || TRIGGER_META.manual;
  const Icon = meta.icon;
  const configured = isNodeConfigured({ id, type: 'trigger', data });

  const detail =
    triggerType === 'schedule'
      ? data?.config?.cron || (data?.config?.intervalMinutes ? `Every ${data.config.intervalMinutes}m` : 'Needs schedule')
      : meta.label;

  return (
    <div
      className={cn(
        'w-60 rounded-lg border bg-surface px-3.5 py-2.5 shadow-subtle transition-colors',
        selected ? 'border-accent ring-2 ring-accent/20' : 'border-border hover:border-[#CBD5E1]'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-accent-subtle text-accent">
            <Icon className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-ink">
              {data?.label || 'Start Workflow'}
            </p>
            <p className="truncate text-[11px] text-ink-secondary">{detail}</p>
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
