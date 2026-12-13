const Workflow = require('../models/Workflow');
const WorkflowRun = require('../models/WorkflowRun');

function toDateKey(date) {
  return date.toISOString().slice(0, 10);
}

/**
 * Compute real MongoDB metrics, daily execution trends, and recent runs for a user.
 */
async function getDashboardSummary(userId, rawDays = 7) {
  const days = Math.min(Math.max(Number(rawDays) || 7, 1), 30);

  const now = new Date();
  const startDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1))
  );

  const [
    totalWorkflows,
    activeWorkflows,
    totalExecutions,
    successExecutions,
    failedExecutions,
    trendAgg,
    recentRuns,
  ] = await Promise.all([
    Workflow.countDocuments({ userId }),
    Workflow.countDocuments({ userId, isActive: true }),
    WorkflowRun.countDocuments({ userId }),
    WorkflowRun.countDocuments({ userId, status: 'success' }),
    WorkflowRun.countDocuments({ userId, status: 'failed' }),
    WorkflowRun.aggregate([
      {
        $match: {
          userId,
          createdAt: { $gte: startDate },
        },
      },
      {
        $group: {
          _id: {
            day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            status: '$status',
          },
          count: { $sum: 1 },
        },
      },
    ]),
    WorkflowRun.find({ userId })
      .select('workflowId workflowName status triggerSource durationMs startedAt createdAt errorMessage')
      .sort({ createdAt: -1 })
      .limit(8),
  ]);

  // Build ordered daily series with 0s for days with no runs
  const dayMap = new Map();
  for (let i = 0; i < days; i += 1) {
    const d = new Date(startDate);
    d.setUTCDate(startDate.getUTCDate() + i);
    const key = toDateKey(d);
    dayMap.set(key, {
      date: key,
      success: 0,
      failed: 0,
      other: 0,
      total: 0,
    });
  }

  for (const row of trendAgg) {
    const bucket = dayMap.get(row._id.day);
    if (!bucket) continue;

    if (row._id.status === 'success') {
      bucket.success += row.count;
    } else if (row._id.status === 'failed') {
      bucket.failed += row.count;
    } else {
      bucket.other += row.count;
    }
    bucket.total += row.count;
  }

  const successRate =
    totalExecutions > 0 ? Math.round((successExecutions / totalExecutions) * 100) : 0;

  return {
    metrics: {
      totalWorkflows,
      activeWorkflows,
      totalExecutions,
      successExecutions,
      failedExecutions,
      successRate,
    },
    dailyTrends: Array.from(dayMap.values()),
    recentActivity: recentRuns.map((run) => ({
      id: run._id.toString(),
      workflowId: run.workflowId.toString(),
      workflowName: run.workflowName || 'Untitled Workflow',
      status: run.status,
      triggerSource: run.triggerSource,
      durationMs: run.durationMs || 0,
      executedAt: run.startedAt || run.createdAt,
      errorMessage: run.errorMessage || null,
    })),
  };
}

module.exports = { getDashboardSummary };
