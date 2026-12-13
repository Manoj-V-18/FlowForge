import React from 'react';
import { Copy } from 'lucide-react';
import { useToast } from '@/components/common/ToastProvider';

export function JsonViewer({ data, emptyLabel = 'No payload data' }) {
  const { toast } = useToast();

  if (data === null || data === undefined) {
    return (
      <div className="rounded-md border border-border bg-canvas px-3 py-2 text-xs text-ink-muted">
        {emptyLabel}
      </div>
    );
  }

  const formatted = typeof data === 'string' ? data : JSON.stringify(data, null, 2);

  const handleCopy = () => {
    navigator.clipboard.writeText(formatted);
    toast({ title: 'JSON copied to clipboard', variant: 'info' });
  };

  return (
    <div className="relative rounded-md border border-border bg-canvas">
      <button
        type="button"
        onClick={handleCopy}
        title="Copy JSON"
        className="absolute right-2 top-2 rounded border border-border bg-surface p-1 text-ink-secondary transition-colors hover:text-ink"
      >
        <Copy className="h-3 w-3" />
      </button>
      <pre className="max-h-64 overflow-auto p-3 pr-9 font-mono text-[11px] leading-relaxed text-ink">
        {formatted}
      </pre>
    </div>
  );
}
