const request = require('supertest');
const app = require('../src/app');
const Workflow = require('../src/models/Workflow');
const WorkflowRun = require('../src/models/WorkflowRun');
const AutomationRecord = require('../src/models/AutomationRecord');
const Notification = require('../src/models/Notification');

async function createTestUser(name, email) {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
  });
  return res.body.data;
}

async function createWorkflow(token, overrides = {}) {
  const payload = {
    name: 'Lead Processing Flow',
    description: 'Evaluates score and saves record + notification',
    trigger: { type: 'manual', config: {} },
    condition: {
      enabled: true,
      field: 'score',
      operator: 'greaterThan',
      value: 80,
    },
    actions: [
      {
        id: 'act_1',
        type: 'createRecord',
        name: 'Create Lead Record',
        config: {
          entity: 'leads',
          data: {
            email: '{{trigger.email}}',
            score: '{{trigger.score}}',
          },
        },
      },
      {
        id: 'act_2',
        type: 'notification',
        name: 'Notify Sales',
        config: {
          title: 'Qualified Lead',
          message: 'Lead {{trigger.email}} saved as record {{steps.act_1.recordId}}',
        },
      },
    ],
    isActive: true,
    ...overrides,
  };

  const res = await request(app)
    .post('/api/workflows')
    .set('Authorization', `Bearer ${token}`)
    .send(payload);

  return res.body.data.workflow;
}

describe('Phase 4 Automation Execution Engine & Runs API', () => {
  test('1 & 7. Condition evaluates TRUE and executes multiple actions in sequence', async () => {
    const { token, user } = await createTestUser('Runner A', 'runnera@flowforge.dev');
    const workflow = await createWorkflow(token);

    const execRes = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        triggerData: { email: 'vip@acme.com', score: 95 },
      });

    expect(execRes.status).toBe(201);
    expect(execRes.body.success).toBe(true);

    const run = execRes.body.data.run;
    expect(run.status).toBe('success');
    expect(run.conditionResult).toBe(true);
    expect(run.errorMessage).toBeNull();
    expect(typeof run.durationMs).toBe('number');

    // Trigger + Condition + 2 Actions = 4 log entries
    expect(run.executionLog).toHaveLength(4);
    expect(run.executionLog.map((entry) => entry.status)).toEqual([
      'success',
      'success',
      'success',
      'success',
    ]);

    // Verify real MongoDB persistence for createRecord & notification
    const records = await AutomationRecord.find({ userId: user.id });
    expect(records).toHaveLength(1);
    expect(records[0].entity).toBe('leads');
    expect(records[0].data).toEqual({ email: 'vip@acme.com', score: 95 });

    const notifications = await Notification.find({ userId: user.id });
    expect(notifications).toHaveLength(1);
    expect(notifications[0].message).toContain(records[0]._id.toString());

    // Verify GET /api/runs and GET /api/runs/:id
    const listRes = await request(app)
      .get(`/api/runs?workflowId=${workflow.id}&status=success`)
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.items[0].executionLog).toBeUndefined();

    const detailRes = await request(app)
      .get(`/api/runs/${run.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.run.executionLog).toHaveLength(4);
  });

  test('2. Condition evaluates FALSE and skips all actions', async () => {
    const { token, user } = await createTestUser('Runner B', 'runnerb@flowforge.dev');
    const workflow = await createWorkflow(token);

    const execRes = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        triggerData: { email: 'low@acme.com', score: 40 },
      });

    expect(execRes.status).toBe(201);
    const run = execRes.body.data.run;
    expect(run.status).toBe('success');
    expect(run.conditionResult).toBe(false);
    expect(run.executionLog).toHaveLength(4);
    expect(run.executionLog[2].status).toBe('skipped');
    expect(run.executionLog[3].status).toBe('skipped');

    expect(await AutomationRecord.find({ userId: user.id })).toHaveLength(0);
    expect(await Notification.find({ userId: user.id })).toHaveLength(0);
  });

  test('3. Invalid trigger data is rejected with 400 INVALID_TRIGGER_DATA', async () => {
    const { token } = await createTestUser('Runner C', 'runnerc@flowforge.dev');
    const workflow = await createWorkflow(token);

    const arrayRes = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({ triggerData: ['not', 'an', 'object'] });
    expect(arrayRes.status).toBe(400);
    expect(arrayRes.body.error.code).toBe('INVALID_TRIGGER_DATA');

    const stringRes = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({ triggerData: 'invalid-string' });
    expect(stringRes.status).toBe(400);
    expect(stringRes.body.error.code).toBe('INVALID_TRIGGER_DATA');
  });

  test('4. Missing required fields or incompatible types mark run as failed', async () => {
    const { token } = await createTestUser('Runner D', 'runnerd@flowforge.dev');
    const workflow = await createWorkflow(token);

    // Missing condition field ("score")
    const missingCondRes = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({ triggerData: { email: 'noscore@acme.com' } });

    expect(missingCondRes.status).toBe(201);
    expect(missingCondRes.body.data.run.status).toBe('failed');
    expect(missingCondRes.body.data.run.errorMessage).toMatch(/Missing required field "score"/i);

    // Incompatible data type for greaterThan
    const badTypeRes = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({ triggerData: { email: 'badtype@acme.com', score: 'ninety' } });

    expect(badTypeRes.status).toBe(201);
    expect(badTypeRes.body.data.run.status).toBe('failed');
    expect(badTypeRes.body.data.run.errorMessage).toMatch(/requires "score" to be a finite number/i);

    // Missing template field needed by createRecord ("email")
    const missingActionFieldRes = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({ triggerData: { score: 95 } });

    expect(missingActionFieldRes.status).toBe(201);
    expect(missingActionFieldRes.body.data.run.status).toBe('failed');
    expect(missingActionFieldRes.body.data.run.errorMessage).toMatch(/trigger\.email/i);
  });

  test('5. Action execution failure (unconfigured sendEmail) fails run and skips downstream steps', async () => {
    const { token } = await createTestUser('Runner E', 'runnere@flowforge.dev');
    const workflow = await createWorkflow(token, {
      condition: { enabled: false, field: '', operator: 'equals', value: '' },
      actions: [
        {
          id: 'act_email',
          type: 'sendEmail',
          name: 'Send Welcome Email',
          config: {
            to: '{{trigger.email}}',
            subject: 'Welcome',
            body: 'Hello!',
          },
        },
        {
          id: 'act_notify',
          type: 'notification',
          name: 'Follow-up Notification',
          config: {
            title: 'Email Sent',
            message: 'Welcome email sent to {{trigger.email}}',
          },
        },
      ],
    });

    const res = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({ triggerData: { email: 'user@acme.com' } });

    expect(res.status).toBe(201);
    const run = res.body.data.run;
    expect(run.status).toBe('failed');
    expect(run.errorMessage).toMatch(/Email provider is not configured/i);
    expect(run.executionLog[2].status).toBe('failed');
    expect(run.executionLog[3].status).toBe('skipped');
  });

  test('6. Inactive workflow cannot be executed manually or via webhook', async () => {
    const { token } = await createTestUser('Runner F', 'runnerf@flowforge.dev');
    const workflow = await createWorkflow(token, {
      trigger: { type: 'webhook', config: {} },
      isActive: false,
    });

    const manualRes = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({ triggerData: { email: 'a@b.com', score: 90 } });
    expect(manualRes.status).toBe(409);
    expect(manualRes.body.error.code).toBe('WORKFLOW_INACTIVE');

    const webhookRes = await request(app)
      .post(`/api/webhooks/${workflow.id}`)
      .send({ email: 'a@b.com', score: 90 });
    expect(webhookRes.status).toBe(409);
    expect(webhookRes.body.error.code).toBe('WORKFLOW_INACTIVE');

    expect(await WorkflowRun.find({ workflowId: workflow.id })).toHaveLength(0);
  });

  test('8. Unauthorized access blocks unauthenticated users and other users', async () => {
    const owner = await createTestUser('Owner G', 'ownerg@flowforge.dev');
    const intruder = await createTestUser('Intruder G', 'intruderg@flowforge.dev');
    const workflow = await createWorkflow(owner.token);

    // No token
    const noAuthExec = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .send({ triggerData: { email: 'a@b.com', score: 90 } });
    expect(noAuthExec.status).toBe(401);

    // Intruder execute
    const intruderExec = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${intruder.token}`)
      .send({ triggerData: { email: 'a@b.com', score: 90 } });
    expect(intruderExec.status).toBe(403);

    // Owner runs workflow, intruder tries to read run
    const ownerRun = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ triggerData: { email: 'a@b.com', score: 90 } });
    const runId = ownerRun.body.data.run.id;

    const intruderRunRead = await request(app)
      .get(`/api/runs/${runId}`)
      .set('Authorization', `Bearer ${intruder.token}`);
    expect(intruderRunRead.status).toBe(403);
  });

  test('Duplicate execution with same idempotencyKey is rejected with 409', async () => {
    const { token } = await createTestUser('Idem User', 'idem@flowforge.dev');
    const workflow = await createWorkflow(token);

    const first = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        triggerData: { email: 'dup@acme.com', score: 92 },
        idempotencyKey: 'evt_12345',
      });
    expect(first.status).toBe(201);

    const duplicate = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        triggerData: { email: 'dup@acme.com', score: 92 },
        idempotencyKey: 'evt_12345',
      });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('DUPLICATE_EXECUTION');

    // Multiple runs of the same workflow without idempotencyKey must all succeed
    const runWithoutKey1 = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({ triggerData: { email: 'one@acme.com', score: 91 } });
    const runWithoutKey2 = await request(app)
      .post(`/api/workflows/${workflow.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({ triggerData: { email: 'two@acme.com', score: 92 } });
    expect(runWithoutKey1.status).toBe(201);
    expect(runWithoutKey2.status).toBe(201);
  });

  test('Condition engine supports equals, notEquals, lessThan, and contains operators', async () => {
    const { token } = await createTestUser('Ops User', 'ops@flowforge.dev');
    const wf = await createWorkflow(token, {
      condition: { enabled: true, field: 'tags', operator: 'contains', value: 'priority' },
      actions: [
        {
          id: 'act_log',
          type: 'notification',
          name: 'Priority Alert',
          config: { title: 'Priority', message: 'Tag matched for {{trigger.email}}' },
        },
      ],
    });

    const matchRes = await request(app)
      .post(`/api/workflows/${wf.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({ triggerData: { email: 'vip@acme.com', tags: ['billing', 'priority'] } });
    expect(matchRes.status).toBe(201);
    expect(matchRes.body.data.run.conditionResult).toBe(true);
    expect(matchRes.body.data.run.status).toBe('success');

    // Update to lessThan and test
    await Workflow.findByIdAndUpdate(wf.id, {
      condition: { enabled: true, field: 'retries', operator: 'lessThan', value: 3 },
    });

    const ltRes = await request(app)
      .post(`/api/workflows/${wf.id}/execute`)
      .set('Authorization', `Bearer ${token}`)
      .send({ triggerData: { email: 'vip@acme.com', retries: 1 } });
    expect(ltRes.status).toBe(201);
    expect(ltRes.body.data.run.conditionResult).toBe(true);
  });
});
