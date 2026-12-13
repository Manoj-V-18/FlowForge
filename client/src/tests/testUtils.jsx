import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ToastProvider } from '@/components/common/ToastProvider';

export function renderWithProviders(ui, { initialEntries = ['/'] } = {}) {
  return (
    <TooltipProvider delayDuration={0}>
      <ToastProvider>
        <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
      </ToastProvider>
    </TooltipProvider>
  );
}
