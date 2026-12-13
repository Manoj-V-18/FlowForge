import React from 'react';
import { cn } from '@/lib/utils';

const STATUS_STYLES = {
  active: {
    label: 'Active',
    pill: 'bg-status-successBg text-status-successText border-status-successBorder',
    dot: 'bg-[#16A34A]',
  },
  success: {
    label: 'Success',
    pill: 'bg-status-successBg text-status-successText border-status-successBorder',
    dot: 'bg-[#16A34A]',
  },
  inactive: {
    label: 'Paused',
    pill: 'bg-canvas text-ink-secondary border-border',
    dot: 'bg-[#9CA3AF]',
  },
  skipped: {
    label: 'Skipped',
    pill: 'bg-canvas text-ink-secondary border-border',
    dot: 'bg-[#9CA3AF]',
  },
  running: {
    label: 'Running',
    pill: 'bg-accent-subtle text-accent border-[#C7D2FE]',
    dot: 'bg-accent',
  },
  pending: {
    label: 'Pending',
    pill: 'bg-status-warningBg text-status-warningText border-status-warningBorder',
    dot: 'bg-[#D97706]',
  },
  warning: {
    label: 'Warning',
    pill: 'bg-status-warningBg text-status-warningText border-status-warningBorder',
    dot: 'bg-[#D97706]',
  },
  failed: {
    label: 'Failed',
    pill: 'bg-status-errorBg text-status-errorText border-status-errorBorder',
    dot: 'bg-[#DC2626]',
  },
};

export function StatusBadge({ status, label, className }) {
  const key = String(status || 'inactive').toLowerCase();
  const style = STATUS_STYLES[key] || STATUS_STYLES.inactive;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium leading-4',
        style.pill,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', style.dot)} />
      {label || style.label}
    </span>
  );
}
