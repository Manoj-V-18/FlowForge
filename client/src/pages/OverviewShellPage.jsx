import React, { useState } from 'react';
import { ChevronDown, Info, MoreHorizontal, Plus, Terminal, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormField, Input, Select } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { TableSkeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToast } from '@/components/common/ToastProvider';

export function OverviewShellPage() {
  const { toast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [sampleName, setSampleName] = useState('');

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">Design System &amp; Shell</h2>
          <p className="text-[13px] text-ink-secondary">
            Core UI primitives, typography, and layout tokens for FlowForge.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              toast({
                title: 'System check complete',
                description: 'Toast notifications are working as expected.',
                variant: 'success',
              })
            }
          >
            Trigger Toast
          </Button>

          <Dialog open={modalOpen} onOpenChange={setModalOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" />
                Open Modal
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Sample Configuration Modal</DialogTitle>
                <DialogDescription>
                  Accessible modal dialog built with Radix UI primitives.
                </DialogDescription>
              </DialogHeader>
              <FormField label="Workflow label" htmlFor="demo-modal-input">
                <Input
                  id="demo-modal-input"
                  placeholder="e.g. Billing Webhook Sync"
                  value={sampleName}
                  onChange={(e) => setSampleName(e.target.value)}
                />
              </FormField>
              <DialogFooter>
                <Button variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    setModalOpen(false);
                    toast({ title: 'Saved draft', variant: 'info' });
                  }}
                >
                  Save
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Tokens & Controls Strip */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Buttons & Status Badges */}
        <section className="rounded-lg border border-border bg-surface p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
            Buttons, Badges &amp; Overlays
          </h3>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary">Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" />
                Confirm Dialog
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
              <StatusBadge status="active" />
              <StatusBadge status="success" />
              <StatusBadge status="running" />
              <StatusBadge status="pending" />
              <StatusBadge status="failed" />
              <StatusBadge status="inactive" />
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    Actions
                    <ChevronDown className="h-3.5 w-3.5 text-ink-secondary" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem onSelect={() => toast({ title: 'Run triggered', variant: 'info' })}>
                    Run manually
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => toast({ title: 'Duplicated item', variant: 'success' })}>
                    Duplicate
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive onSelect={() => setConfirmOpen(true)}>
                    Delete workflow
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-canvas px-2.5 py-1 text-xs font-medium text-ink-secondary hover:text-ink"
                  >
                    <Info className="h-3.5 w-3.5" />
                    Hover for tooltip
                  </button>
                </TooltipTrigger>
                <TooltipContent>Restrained tooltip using design tokens</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </section>

        {/* Form Controls */}
        <section className="rounded-lg border border-border bg-surface p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
            Inputs &amp; Selects
          </h3>
          <div className="space-y-3">
            <FormField label="Search workflows" htmlFor="ds-search">
              <Input id="ds-search" placeholder="Filter by workflow name or trigger..." />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Trigger type" htmlFor="ds-trigger">
                <Select id="ds-trigger" defaultValue="webhook">
                  <option value="manual">Manual trigger</option>
                  <option value="webhook">Webhook trigger</option>
                  <option value="schedule">Scheduled cron</option>
                </Select>
              </FormField>
              <FormField label="Validation example" htmlFor="ds-error" error="Cron expression is required">
                <Input id="ds-error" error defaultValue="invalid * *" />
              </FormField>
            </div>
          </div>
        </section>
      </div>

      {/* Table & Loading Skeleton Demo */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
            Data Table &amp; Loading Skeleton
          </h3>
          <Button variant="outline" size="sm" onClick={() => setShowSkeleton((s) => !s)}>
            {showSkeleton ? 'Show Table' : 'Preview Skeleton'}
          </Button>
        </div>

        {showSkeleton ? (
          <TableSkeleton rows={3} columns={5} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Component</TableHead>
                <TableHead>Token / Spec</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="w-10 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Surface &amp; Canvas</TableCell>
                <TableCell className="font-mono text-xs text-ink-secondary">#FFFFFF / #F7F8FA</TableCell>
                <TableCell>
                  <StatusBadge status="active" />
                </TableCell>
                <TableCell className="text-ink-secondary">Ready</TableCell>
                <TableCell className="text-right">
                  <MoreHorizontal className="ml-auto h-4 w-4 text-ink-muted" />
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Primary Accent</TableCell>
                <TableCell className="font-mono text-xs text-ink-secondary">#3157D5</TableCell>
                <TableCell>
                  <StatusBadge status="success" />
                </TableCell>
                <TableCell className="text-ink-secondary">Ready</TableCell>
                <TableCell className="text-right">
                  <MoreHorizontal className="ml-auto h-4 w-4 text-ink-muted" />
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        )}
      </section>

      {/* Empty State Preview */}
      <EmptyState
        icon={Terminal}
        title="Module pages coming in the next phase"
        description="The application shell and design system are ready. Workflows, Executions, Templates, and Settings views will connect here next."
      />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm destructive action"
        description="This reusable confirmation dialog prevents accidental deletions."
        confirmLabel="Delete"
        onConfirm={() => {
          setConfirmOpen(false);
          toast({ title: 'Action confirmed', variant: 'warning' });
        }}
      />
    </div>
  );
}
