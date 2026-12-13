import React, { useState } from 'react';
import { Play } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField, Textarea } from '@/components/ui/input';
import { StatusBadge } from '@/components/common/StatusBadge';

export function TestRunDialog({ open, onOpenChange, onExecute, isActive }) {
  const [payloadText, setPayloadText] = useState('{\n  "email": "lead@acme.com",\n  "score": 92\n}');
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const [lastRun, setLastRun] = useState(null);

  const handleRun = async () => {
    setError('');
    let parsed;
    try {
      parsed = JSON.parse(payloadText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setError('Trigger payload must be a JSON object.');
        return;
      }
    } catch {
      setError('Invalid JSON syntax.');
      return;
    }

    setRunning(true);
    try {
      const run = await onExecute(parsed);
      setLastRun(run);
    } catch (err) {
      setError(err.message || 'Execution failed');
    } finally {
      setRunning(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Test Workflow Execution</DialogTitle>
          <DialogDescription>
            Send sample JSON trigger data to execute the saved workflow in real time.
          </DialogDescription>
        </DialogHeader>

        {!isActive && (
          <div className="mb-3 rounded-md border border-status-warningBorder bg-status-warningBg px-3 py-2 text-xs text-status-warningText">
            This workflow is currently paused. Activate it before running a test execution.
          </div>
        )}

        <FormField label="Trigger JSON payload" htmlFor="test-trigger-json" error={error}>
          <Textarea
            id="test-trigger-json"
            rows={5}
            className="font-mono text-xs"
            value={payloadText}
            onChange={(e) => setPayloadText(e.target.value)}
          />
        </FormField>

        {lastRun && (
          <div className="mt-4 space-y-2.5 rounded-md border border-border bg-canvas p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <StatusBadge status={lastRun.status} />
                <span className="font-mono text-xs text-ink-secondary">
                  {lastRun.durationMs} ms
                </span>
              </div>
              <span className="text-xs text-ink-secondary">
                Condition: {String(lastRun.conditionResult)}
              </span>
            </div>

            {lastRun.errorMessage && (
              <p className="text-xs text-status-errorText">{lastRun.errorMessage}</p>
            )}

            <div className="max-h-40 space-y-1 overflow-y-auto border-t border-border pt-2">
              {(lastRun.executionLog || []).map((step, idx) => (
                <div
                  key={`${step.step}_${idx}`}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="truncate font-medium text-ink">
                    {step.step} <span className="font-normal text-ink-secondary">({step.type})</span>
                  </span>
                  <StatusBadge status={step.status} />
                </div>
              ))}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button type="button" onClick={handleRun} disabled={running || !isActive}>
            <Play className="h-3.5 w-3.5" />
            {running ? 'Running...' : 'Run Test'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
