import React from 'react';
import { Layers } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';

export function SectionShellPage({ title, description }) {
  return (
    <div className="space-y-5">
      <div className="border-b border-border pb-4">
        <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
        <p className="text-[13px] text-ink-secondary">{description}</p>
      </div>

      <EmptyState
        icon={Layers}
        title={`${title} view scheduled for the next phase`}
        description="Navigation, layout shell, and authentication are active. Full functionality for this section will be built next."
      />
    </div>
  );
}
