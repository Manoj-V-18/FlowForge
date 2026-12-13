import React from 'react';
import { Bell, Clock, Database, GitFork, Mail, Play, Plus, Webhook } from 'lucide-react';
import { cn } from '@/lib/utils';

const PALETTE_ITEMS = [
  {
    group: 'Triggers',
    items: [
      {
        kind: 'trigger',
        subtype: 'manual',
        title: 'Manual Trigger',
        description: 'Run on demand with JSON input',
        icon: Play,
      },
      {
        kind: 'trigger',
        subtype: 'webhook',
        title: 'Webhook Trigger',
        description: 'Invoke via authenticated HTTP POST',
        icon: Webhook,
      },
      {
        kind: 'trigger',
        subtype: 'schedule',
        title: 'Schedule Trigger',
        description: 'Run automatically via cron',
        icon: Clock,
      },
    ],
  },
  {
    group: 'Logic',
    items: [
      {
        kind: 'condition',
        subtype: null,
        title: 'Condition',
        description: 'Filter trigger fields before actions',
        icon: GitFork,
      },
    ],
  },
  {
    group: 'Actions',
    items: [
      {
        kind: 'action',
        subtype: 'createRecord',
        title: 'Create Record',
        description: 'Persist structured data to MongoDB',
        icon: Database,
      },
      {
        kind: 'action',
        subtype: 'notification',
        title: 'Notification',
        description: 'Store an in-app alert notification',
        icon: Bell,
      },
      {
        kind: 'action',
        subtype: 'sendEmail',
        title: 'Send Email',
        description: 'Send email via configured SMTP',
        icon: Mail,
      },
    ],
  },
];

export function NodeLibrary({ onAddNode, hasTrigger, hasCondition }) {
  const handleDragStart = (event, item) => {
    event.dataTransfer.setData(
      'application/flowforge-node',
      JSON.stringify({ kind: item.kind, subtype: item.subtype })
    );
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col border-r border-border bg-surface">
      <div className="border-b border-border px-3.5 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          Nodes Library
        </h2>
        <p className="mt-0.5 text-[11px] text-ink-muted">Drag onto canvas or click to add</p>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        {PALETTE_ITEMS.map((section) => (
          <div key={section.group} className="space-y-1.5">
            <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              {section.group}
            </p>
            <div className="space-y-1.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const disabled =
                  (item.kind === 'trigger' && hasTrigger) ||
                  (item.kind === 'condition' && hasCondition);

                return (
                  <div
                    key={`${item.kind}_${item.subtype || 'default'}`}
                    draggable={!disabled}
                    onDragStart={(e) => handleDragStart(e, item)}
                    onClick={() => {
                      if (!disabled) onAddNode(item.kind, item.subtype);
                    }}
                    className={cn(
                      'group flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-2.5 py-2 text-left transition-colors',
                      disabled
                        ? 'cursor-not-allowed bg-canvas opacity-55'
                        : 'cursor-grab hover:border-[#CBD5E1] hover:bg-canvas active:cursor-grabbing'
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-border bg-canvas text-ink-secondary">
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-ink">{item.title}</p>
                        <p className="truncate text-[11px] text-ink-secondary">{item.description}</p>
                      </div>
                    </div>
                    {!disabled && (
                      <Plus className="h-3.5 w-3.5 shrink-0 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
