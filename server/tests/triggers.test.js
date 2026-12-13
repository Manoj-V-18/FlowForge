const request = require('supertest');
const app = require('../src/app');
const Workflow = require('../src/models/Workflow');
const WorkflowRun = require('../src/models/WorkflowRun');
const AutomationRecord = require('../src/models/AutomationRecord');
const schedulerService = require('../src/services/schedulerService');

async function createTestUser(name, email) {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
  });
  return res.body.data;
}

const sampleActions = [
  {
    id: 'act_record',
    type: 'createRecord',
    name: 'Save Webhook Record',
    config: {
      entity: 'events',
      data: {
        source: '{{trigger.source}}',
      },
    },
  },
];

describe('Phase 5 Real Workflow Triggers (Webhook & node-cron Scheduler)', () => {
  test('Webhook secret is stored hashed in MongoDB and never exposed on GET /api/workflows/:id', async () => {
    const { token } = await createTestUser('Webhook Owner', 'whowner@flowforge.dev');

    const createRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Stripe Event Hook',
        trigger: { type: 'webhook', config: {} },
        actions: sampleActions,
        isActive: true,
      });

    expect(createRes.status).toBe(201);
    const { workflow, webhookToken } = createRes.body.data;

    expect(webhookToken).toMatch(/^ff_wh_/);
    expect(workflow.trigger.webhookTokenLast4).toBe(webhookToken.slice(-4));
    expect(workflow.trigger.webhookTokenHash).toBeUndefined();

    // Stored DB document must only hold hash, never plaintext
    const dbWorkflow = await Workflow.findById(workflow.id).select('+trigger.webhookTokenHash');
    expect(dbWorkflow.trigger.webhookTokenHash).toBeTruthy();
    expect(dbWorkflow.trigger.webhookTokenHash).not.toBe(webhookToken);

    // Subsequent GET must not leak hash or plaintext token
    const getRes = await request(app)
      .get(`/api/workflows/${workflow.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.workflow.trigger.webhookTokenHash).toBeUndefined();
    expect(getRes.body.data.workflow.webhookToken).toBeUndefined();
  });

  test('POST /api/webhooks/:workflowId validates token, executes active workflow, and hides internal secrets', async () => {
    const { token, user } = await createTestUser('Hook Runner', 'hookrunner@flowforge.dev');

    const createRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Order Hook',
        trigger: { type: 'webhook', config: {} },
        condition: {
          enabled: true,
          field: 'amount',
          operator: 'greaterThan',
          value: 50,
        },
        actions: sampleActions,
        isActive: true,
      });

    const { workflow, webhookToken } = createRes.body.data;

    // Missing token -> 401
    const missingTokenRes = await request(app)
      .post(`/api/webhooks/${workflow.id}`)
      .send({ source: 'stripe', amount: 120 });
    expect(missingTokenRes.status).toBe(401);
    expect(missingTokenRes.body.error.code).toBe('INVALID_WEBHOOK_TOKEN');

    // Wrong token -> 401
    const wrongTokenRes = await request(app)
      .post(`/api/webhooks/${workflow.id}`)
      .set('x-webhook-token', 'ff_wh_invalid_token')
      .send({ source: 'stripe', amount: 120 });
    expect(wrongTokenRes.status).toBe(401);

    // Valid token + JSON payload -> 201 and saves execution + AutomationRecord
    const okRes = await request(app)
      .post(`/api/webhooks/${workflow.id}`)
      .set('x-webhook-token', webhookToken)
      .send({ source: 'stripe', amount: 120 });

    expect(okRes.status).toBe(201);
    expect(okRes.body.success).toBe(true);
    expect(okRes.body.data.execution).toMatchObject({
      workflowId: workflow.id,
      status: 'success',
      conditionResult: true,
    });
    expect(okRes.body.data.execution.runId).toBeTruthy();
    // Ensure internal secret / userId are not exposed in webhook response
    expect(okRes.body.data.execution.userId).toBeUndefined();
    expect(JSON.stringify(okRes.body)).not.toContain(webhookToken);

    const records = await AutomationRecord.find({ userId: user.id });
    expect(records).toHaveLength(1);
    expect(records[0].data).toEqual({ source: 'stripe' });

    // Token rotation invalidates old token and activates new token
    const rotateRes = await request(app)
      .post(`/api/workflows/${workflow.id}/webhook-token`)
      .set('Authorization', `Bearer ${token}`);
    expect(rotateRes.status).toBe(200);
    const rotatedToken = rotateRes.body.data.webhookToken;
    expect(rotatedToken).not.toBe(webhookToken);

    const oldTokenAttempt = await request(app)
      .post(`/api/webhooks/${workflow.id}`)
      .set('x-webhook-token', webhookToken)
      .send({ source: 'stripe', amount: 120 });
    expect(oldTokenAttempt.status).toBe(401);

    const newTokenAttempt = await request(app)
      .post(`/api/webhooks/${workflow.id}`)
      .set('x-webhook-token', rotatedToken)
      .send({ source: 'paypal', amount: 150 });
    expect(newTokenAttempt.status).toBe(201);
  });

  test('Scheduled workflow rejects invalid cron and manages job lifecycle without duplicates', async () => {
    const { token } = await createTestUser('Cron User', 'cron@flowforge.dev');

    // Invalid cron expression rejected on creation
    const invalidCronRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Bad Cron Flow',
        trigger: { type: 'schedule', config: { cron: 'invalid * *' } },
        actions: sampleActions,
        isActive: true,
      });
    expect(invalidCronRes.status).toBe(400);
    expect(invalidCronRes.body.error.code).toBe('VALIDATION_ERROR');

    // Valid active scheduled workflow registers exactly 1 cron job
    const createRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Every 5 Mins Sync',
        trigger: {
          type: 'schedule',
          config: {
            cron: '*/5 * * * *',
            payload: { source: 'cron_scheduler' },
          },
        },
        actions: sampleActions,
        isActive: true,
      });

    expect(createRes.status).toBe(201);
    const workflowId = createRes.body.data.workflow.id;

    expect(schedulerService.hasScheduledJob(workflowId)).toBe(true);
    expect(schedulerService.getActiveJobCount()).toBe(1);

    // Updating the workflow does NOT register a duplicate job
    await request(app)
      .put(`/api/workflows/${workflowId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Every 10 Mins Sync',
        trigger: {
          type: 'schedule',
          config: {
            cron: '*/10 * * * *',
            payload: { source: 'cron_scheduler' },
          },
        },
      });
    expect(schedulerService.hasScheduledJob(workflowId)).toBe(true);
    expect(schedulerService.getActiveJobCount()).toBe(1);

    // Disabling workflow stops the cron job
    await request(app)
      .patch(`/api/workflows/${workflowId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isActive: false });
    expect(schedulerService.hasScheduledJob(workflowId)).toBe(false);
    expect(schedulerService.getActiveJobCount()).toBe(0);

    // Re-enabling workflow starts the cron job again
    await request(app)
      .patch(`/api/workflows/${workflowId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isActive: true });
    expect(schedulerService.hasScheduledJob(workflowId)).toBe(true);

    // Deleting workflow stops the cron job
    await request(app)
      .delete(`/api/workflows/${workflowId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(schedulerService.hasScheduledJob(workflowId)).toBe(false);
  });

  test('Scheduler loads active schedules from MongoDB on server restart and logs scheduled executions', async () => {
    const { token } = await createTestUser('Restart User', 'restart@flowforge.dev');

    const activeRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Active Scheduled Job',
        trigger: {
          type: 'schedule',
          config: { intervalMinutes: 15, payload: { source: 'nightly_job' } },
        },
        actions: sampleActions,
        isActive: true,
      });

    const inactiveRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Paused Scheduled Job',
        trigger: {
          type: 'schedule',
          config: { intervalMinutes: 15, payload: { source: 'paused_job' } },
        },
        actions: sampleActions,
        isActive: false,
      });

    const activeId = activeRes.body.data.workflow.id;
    const inactiveId = inactiveRes.body.data.workflow.id;

    // Simulate server restart: clear all in-memory cron jobs, then reload from MongoDB
    schedulerService.stopAllSchedules();
    expect(schedulerService.getActiveJobCount()).toBe(0);

    const loadedCount = await schedulerService.loadActiveSchedules();
    expect(loadedCount).toBe(1);
    expect(schedulerService.hasScheduledJob(activeId)).toBe(true);
    expect(schedulerService.hasScheduledJob(inactiveId)).toBe(false);

    // Trigger scheduled execution and verify WorkflowRun is persisted with triggerSource: 'schedule'
    const run = await schedulerService.runScheduledWorkflow(activeId);
    expect(run).not.toBeNull();
    expect(run.status).toBe('success');
    expect(run.triggerSource).toBe('schedule');

    const savedRun = await WorkflowRun.findById(run.id);
    expect(savedRun.triggerSource).toBe('schedule');
    expect(savedRun.triggerData.source).toBe('nightly_job');
    expect(savedRun.executionLog.length).toBeGreaterThanOrEqual(3);
  });
});
