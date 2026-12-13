const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const Workflow = require('../src/models/Workflow');
const WorkflowRun = require('../src/models/WorkflowRun');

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
    id: 'act_1',
    type: 'createRecord',
    name: 'Save Lead Record',
    config: {
      entity: 'leads',
      data: { email: '{{trigger.email}}', source: 'webhook' },
    },
  },
  {
    id: 'act_2',
    type: 'notification',
    name: 'Alert Team',
    config: {
      title: 'New High-Value Lead',
      message: 'Lead {{trigger.email}} qualified.',
    },
  },
];

describe('Phase 3 Workflow Management APIs', () => {
  test('Rejects unauthenticated workflow requests with 401', async () => {
    const res = await request(app).get('/api/workflows');
    expect(res.status).toBe(401);
  });

  test('POST /api/workflows creates a workflow with trigger, condition, and multiple actions', async () => {
    const { token, user } = await createTestUser('Owner User', 'owner@flowforge.dev');

    const res = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Lead Qualification Pipeline',
        description: 'Stores qualified leads and notifies the team',
        trigger: { type: 'webhook', config: {} },
        condition: {
          enabled: true,
          field: 'score',
          operator: 'greaterThan',
          value: 80,
        },
        actions: sampleActions,
        nodes: [
          { id: 'n1', type: 'webhook_trigger', position: { x: 100, y: 100 }, data: { label: 'Webhook' } },
          { id: 'n2', type: 'createRecord', position: { x: 350, y: 100 }, data: { label: 'Save Lead' } },
        ],
        edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
        isActive: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    const wf = res.body.data.workflow;
    expect(wf.name).toBe('Lead Qualification Pipeline');
    expect(wf.userId).toBe(user.id);
    expect(wf.trigger.type).toBe('webhook');
    expect(wf.trigger.webhookTokenLast4).toHaveLength(4);
    expect(wf.trigger.webhookTokenHash).toBeUndefined();
    expect(res.body.data.webhookToken).toMatch(/^ff_wh_/);
    expect(wf.condition.operator).toBe('greaterThan');
    expect(wf.actions).toHaveLength(2);
    expect(wf.isActive).toBe(true);
  });

  test('POST /api/workflows supports scheduled trigger and sendEmail action validation', async () => {
    const { token } = await createTestUser('Schedule User', 'sched@flowforge.dev');

    const res = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Daily Digest Email',
        trigger: { type: 'schedule', config: { intervalMinutes: 60 } },
        condition: {
          enabled: true,
          field: 'status',
          operator: 'notEquals',
          value: 'archived',
        },
        actions: [
          {
            id: 'act_email',
            type: 'sendEmail',
            name: 'Send Summary',
            config: {
              to: 'ops@flowforge.dev',
              subject: 'Daily Digest',
              body: 'Summary for today.',
            },
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.workflow.trigger.type).toBe('schedule');
    expect(res.body.data.workflow.trigger.config.intervalMinutes).toBe(60);
  });

  test('POST /api/workflows prevents empty actions, invalid operators/types, and bad configs', async () => {
    const { token } = await createTestUser('Validator User', 'validator@flowforge.dev');

    // Empty actions array
    const emptyActionsRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Empty Actions Flow',
        trigger: { type: 'manual' },
        actions: [],
      });
    expect(emptyActionsRes.status).toBe(400);
    expect(emptyActionsRes.body.error.code).toBe('VALIDATION_ERROR');

    // Invalid trigger, condition operator, and action type
    const invalidTypesRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Invalid Types Flow',
        trigger: { type: 'magic_trigger' },
        condition: { enabled: true, field: 'amount', operator: 'approximately', value: 10 },
        actions: [{ id: 'a1', type: 'deleteEverything', config: {} }],
      });
    expect(invalidTypesRes.status).toBe(400);
    expect(invalidTypesRes.body.error.code).toBe('VALIDATION_ERROR');

    // Invalid createRecord config (empty data)
    const emptyConfigRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Empty Config Flow',
        trigger: { type: 'manual' },
        actions: [{ id: 'a1', type: 'createRecord', config: { entity: '', data: {} } }],
      });
    expect(emptyConfigRes.status).toBe(400);
    expect(emptyConfigRes.body.error.code).toBe('VALIDATION_ERROR');

    // Cyclic visual graph rejected
    const cycleRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Cyclic Flow',
        trigger: { type: 'manual' },
        actions: sampleActions,
        nodes: [
          { id: 'n1', type: 'manual_trigger', position: { x: 0, y: 0 }, data: {} },
          { id: 'n2', type: 'createRecord', position: { x: 200, y: 0 }, data: {} },
        ],
        edges: [
          { id: 'e1', source: 'n1', target: 'n2' },
          { id: 'e2', source: 'n2', target: 'n1' },
        ],
      });
    expect(cycleRes.status).toBe(400);
    expect(cycleRes.body.error.code).toBe('GRAPH_CYCLE_DETECTED');
  });

  test('GET /api/workflows supports pagination, search, status/trigger filtering, and user isolation', async () => {
    const userA = await createTestUser('User A', 'a@flowforge.dev');
    const userB = await createTestUser('User B', 'b@flowforge.dev');

    await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        name: 'Billing Sync',
        description: 'Stripe invoice sync',
        trigger: { type: 'webhook' },
        actions: sampleActions,
        isActive: true,
      });

    await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        name: 'Daily Cleanup',
        description: 'Archive old logs',
        trigger: { type: 'manual' },
        actions: sampleActions,
        isActive: false,
      });

    await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        name: 'Lead Alerts',
        description: 'Notify sales',
        trigger: { type: 'webhook' },
        actions: sampleActions,
        isActive: true,
      });

    await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({
        name: 'User B Private Flow',
        trigger: { type: 'manual' },
        actions: sampleActions,
        isActive: true,
      });

    // Pagination page=1 limit=2
    const page1Res = await request(app)
      .get('/api/workflows?page=1&limit=2')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(page1Res.status).toBe(200);
    expect(page1Res.body.data.items).toHaveLength(2);
    expect(page1Res.body.data.pagination).toMatchObject({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    // Filter by status=active + triggerType=webhook + search=Billing
    const filteredRes = await request(app)
      .get('/api/workflows?status=active&triggerType=webhook&search=Billing')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data.items).toHaveLength(1);
    expect(filteredRes.body.data.items[0].name).toBe('Billing Sync');
  });

  test('GET/PUT/PATCH status/DELETE enforce ownership and validate ObjectIds', async () => {
    const owner = await createTestUser('Owner', 'owner2@flowforge.dev');
    const intruder = await createTestUser('Intruder', 'intruder@flowforge.dev');

    const createRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Protected Flow',
        trigger: { type: 'manual' },
        actions: sampleActions,
        isActive: false,
      });

    const workflowId = createRes.body.data.workflow.id;

    // Invalid ID format -> 400
    const badIdRes = await request(app)
      .get('/api/workflows/not-a-valid-id')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe('INVALID_ID');

    // Non-existent ID -> 404
    const missingId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await request(app)
      .get(`/api/workflows/${missingId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(notFoundRes.status).toBe(404);

    // Intruder blocked -> 403
    const intruderGet = await request(app)
      .get(`/api/workflows/${workflowId}`)
      .set('Authorization', `Bearer ${intruder.token}`);
    expect(intruderGet.status).toBe(403);

    const intruderStatus = await request(app)
      .patch(`/api/workflows/${workflowId}/status`)
      .set('Authorization', `Bearer ${intruder.token}`)
      .send({ isActive: true });
    expect(intruderStatus.status).toBe(403);

    const intruderDelete = await request(app)
      .delete(`/api/workflows/${workflowId}`)
      .set('Authorization', `Bearer ${intruder.token}`);
    expect(intruderDelete.status).toBe(403);

    // Owner updates & toggles status, generating one-time webhook token when switching to webhook
    const updateRes = await request(app)
      .put(`/api/workflows/${workflowId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Protected Flow v2', trigger: { type: 'webhook', config: {} } });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.workflow.name).toBe('Protected Flow v2');
    expect(updateRes.body.data.workflow.trigger.webhookTokenLast4).toHaveLength(4);
    expect(updateRes.body.data.webhookToken).toMatch(/^ff_wh_/);

    const statusRes = await request(app)
      .patch(`/api/workflows/${workflowId}/status`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ isActive: true });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.workflow.isActive).toBe(true);

    // Create an associated WorkflowRun and verify DELETE cleans up both
    await WorkflowRun.create({
      workflowId,
      userId: owner.user.id,
      status: 'success',
    });

    const deleteRes = await request(app)
      .delete(`/api/workflows/${workflowId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(deleteRes.status).toBe(200);

    expect(await Workflow.findById(workflowId)).toBeNull();
    expect(await WorkflowRun.find({ workflowId })).toHaveLength(0);
  });
});
