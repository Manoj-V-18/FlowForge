const User = require('../src/models/User');
const Workflow = require('../src/models/Workflow');
const WorkflowRun = require('../src/models/WorkflowRun');
const { assertOwnership } = require('../src/utils/ownership');

describe('Phase 2 Models & Ownership Isolation', () => {
  test('Creates User, Workflow, and WorkflowRun in MongoDB and isolates ownership', async () => {
    const userA = await User.create({
      name: 'User A',
      email: 'usera@flowforge.dev',
      password: 'password123',
    });

    const userB = await User.create({
      name: 'User B',
      email: 'userb@flowforge.dev',
      password: 'password123',
    });

    const workflow = await Workflow.create({
      name: 'Lead Intake Automation',
      description: 'Processes new signup leads',
      userId: userA._id,
      trigger: { type: 'webhook', config: {} },
      condition: {
        enabled: true,
        field: 'plan',
        operator: 'equals',
        value: 'pro',
      },
      actions: [
        {
          id: 'act_1',
          type: 'http_request',
          name: 'Notify CRM',
          config: { method: 'POST', url: 'https://example.com/hook' },
        },
      ],
      isActive: true,
    });

    expect(workflow.trigger.type).toBe('webhook');
    expect(workflow.isActive).toBe(true);

    const run = await WorkflowRun.create({
      workflowId: workflow._id,
      userId: userA._id,
      status: 'success',
      triggerData: { email: 'lead@acme.com', plan: 'pro' },
      conditionResult: true,
      executionLog: [
        {
          step: 'act_1',
          type: 'http_request',
          status: 'success',
          input: { plan: 'pro' },
          output: { statusCode: 200 },
        },
      ],
      startedAt: new Date(),
      completedAt: new Date(),
    });

    expect(run.status).toBe('success');
    expect(run.conditionResult).toBe(true);
    expect(run.executionLog).toHaveLength(1);

    // Owner access succeeds
    expect(() => assertOwnership(workflow, userA._id, 'Workflow')).not.toThrow();
    expect(() => assertOwnership(run, userA._id, 'WorkflowRun')).not.toThrow();

    // Another user's access is rejected with 403
    expect(() => assertOwnership(workflow, userB._id, 'Workflow')).toThrow(/do not have access/i);
    expect(() => assertOwnership(run, userB._id, 'WorkflowRun')).toThrow(/do not have access/i);

    // User-scoped queries only return User A's records
    const userBWorkflows = await Workflow.find({ userId: userB._id });
    const userBRuns = await WorkflowRun.find({ userId: userB._id });
    expect(userBWorkflows).toHaveLength(0);
    expect(userBRuns).toHaveLength(0);
  });

  test('WorkflowRun rejects invalid status values', async () => {
    const user = await User.create({
      name: 'Tester',
      email: 'tester@flowforge.dev',
      password: 'password123',
    });

    const workflow = await Workflow.create({
      name: 'Status Check Flow',
      userId: user._id,
    });

    await expect(
      WorkflowRun.create({
        workflowId: workflow._id,
        userId: user._id,
        status: 'unknown_status',
      })
    ).rejects.toThrow();
  });
});
