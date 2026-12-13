import React from 'react';
import { BarChart3 } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

function formatShortDay(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function PerformanceChart({ dailyTrends = [], metrics }) {
  const totalExecutions = metrics?.totalExecutions || 0;
  const successExecutions = metrics?.successExecutions || 0;
  const failedExecutions = metrics?.failedExecutions || 0;
  const successRate = metrics?.successRate || 0;

  const maxDayTotal = Math.max(1, ...dailyTrends.map((d) => d.total || 0));

  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">Workflow Performance</h3>
          <p className="text-xs text-ink-secondary">
            Execution volume and success vs. failure over the last {dailyTrends.length || 7} days
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 text-ink-secondary">
            <span className="h-2 w-2 rounded-sm bg-[#16A34A]" />
            <span>Success ({successExecutions})</span>
          </div>
          <div className="flex items-center gap-1.5 text-ink-secondary">
            <span className="h-2 w-2 rounded-sm bg-[#DC2626]" />
            <span>Failed ({failedExecutions})</span>
          </div>
        </div>
      </div>

      {/* Success vs Failure Ratio Strip */}
      <div className="mb-5 rounded-md border border-border bg-canvas px-3 py-2.5">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium text-ink-secondary">Overall success rate</span>
          <span className="font-semibold tabular-nums text-ink">
            {totalExecutions > 0 ? `${successRate}%` : '—'}
          </span>
        </div>
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
          {totalExecutions > 0 && (
            <>
              <div
                className="h-full bg-[#16A34A] transition-all"
                style={{ width: `${(successExecutions / totalExecutions) * 100}%` }}
              />
              <div
                className="h-full bg-[#DC2626] transition-all"
                style={{ width: `${(failedExecutions / totalExecutions) * 100}%` }}
              />
            </>
          )}
        </div>
      </div>

      {totalExecutions === 0 ? (
        <div className="flex h-44 flex-col items-center justify-center rounded-md border border-dashed border-border bg-canvas px-4 text-center">
          <BarChart3 className="mb-2 h-4 w-4 text-ink-muted" />
          <p className="text-[13px] font-medium text-ink">No execution trend data yet</p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Daily success and failure counts will appear here after your first run.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex h-44 items-end gap-2 border-b border-border pb-2 pt-4">
            {dailyTrends.map((day) => {
              const total = day.total || 0;
              const successPct = total > 0 ? (day.success / maxDayTotal) * 100 : 0;
              const failedPct = total > 0 ? (day.failed / maxDayTotal) * 100 : 0;

              return (
                <Tooltip key={day.date}>
                  <TooltipTrigger asChild>
                    <div className="group flex h-full flex-1 flex-col items-center justify-end gap-1 rounded px-0.5 transition-colors hover:bg-canvas">
                      <div className="flex w-full max-w-[28px] flex-1 flex-col justify-end gap-0.5">
                        {day.failed > 0 && (
                          <div
                            className="w-full rounded-t-sm bg-[#DC2626]/85 transition-all"
                            style={{ height: `${Math.max(failedPct, 6)}%` }}
                          />
                        )}
                        {day.success > 0 && (
                          <div
                            className="w-full rounded-t-sm bg-[#16A34A]/85 transition-all"
                            style={{ height: `${Math.max(successPct, 6)}%` }}
                          />
                        )}
                        {total === 0 && (
                          <div className="mx-auto h-[2px] w-full rounded bg-border" />
                        )}
                      </div>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <div className="space-y-0.5 text-[11px]">
                      <p className="font-semibold">{formatShortDay(day.date)}</p>
                      <p>Total: {total}</p>
                      <p>Success: {day.success}</p>
                      <p>Failed: {day.failed}</p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
            {dailyTrends.map((day) => (
              <span key={day.date} className="flex-1 truncate text-center tabular-nums">
                {formatShortDay(day.date)}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
