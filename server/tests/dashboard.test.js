const request = require('supertest');
const app = require('../src/app');

async function createTestUser(name, email) {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
  });
  return res.body.data;
}

describe('Phase 7 Dashboard Summary API', () => {
  test('Rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/dashboard/summary');
    expect(res.status).toBe(401);
  });

  test('Returns zeroed metrics and empty recentActivity for a new user with no data', async () => {
    const { token } = await createTestUser('New User', 'newuser@flowforge.dev');

    const res = await request(app)
      .get('/api/dashboard/summary?days=7')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.metrics).toEqual({
      totalWorkflows: 0,
      activeWorkflows: 0,
      totalExecutions: 0,
      successExecutions: 0,
      failedExecutions: 0,
      successRate: 0,
    });
    expect(res.body.data.dailyTrends).toHaveLength(7);
    expect(res.body.data.dailyTrends.every((d) => d.total === 0)).toBe(true);
    expect(res.body.data.recentActivity).toEqual([]);
  });

  test('Aggregates real workflow counts, execution outcomes, and isolates per user', async () => {
    const userA = await createTestUser('User A', 'dasha@flowforge.dev');
    const userB = await createTestUser('User B', 'dashb@flowforge.dev');

    // Create 1 active workflow and 1 paused workflow for User A
    const activeRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        name: 'Active Flow',
        trigger: { type: 'manual' },
        condition: { enabled: true, field: 'score', operator: 'greaterThan', value: 50 },
        actions: [
          {
            id: 'a1',
            type: 'notification',
            name: 'Notify',
            config: { title: 'Hi', message: 'Score {{trigger.score}}' },
          },
        ],
        isActive: true,
      });

    await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        name: 'Paused Flow',
        trigger: { type: 'manual' },
        actions: [
          {
            id: 'a2',
            type: 'notification',
            name: 'Notify',
            config: { title: 'Hi', message: 'Static' },
          },
        ],
        isActive: false,
      });

    // User B creates a workflow (must not leak into User A summary)
    await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({
        name: 'Other User Flow',
        trigger: { type: 'manual' },
        actions: [
          {
            id: 'b1',
            type: 'notification',
            name: 'Notify',
            config: { title: 'B', message: 'B' },
          },
        ],
        isActive: true,
      });

    const wfId = activeRes.body.data.workflow.id;

    // Run once successfully and once failing (missing required condition field)
    await request(app)
      .post(`/api/workflows/${wfId}/execute`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ triggerData: { score: 90 } });

    await request(app)
      .post(`/api/workflows/${wfId}/execute`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ triggerData: {} });

    const summaryRes = await request(app)
      .get('/api/dashboard/summary?days=7')
      .set('Authorization', `Bearer ${userA.token}`);

    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.metrics).toEqual({
      totalWorkflows: 2,
      activeWorkflows: 1,
      totalExecutions: 2,
      successExecutions: 1,
      failedExecutions: 1,
      successRate: 50,
    });

    expect(summaryRes.body.data.recentActivity).toHaveLength(2);
    expect(summaryRes.body.data.recentActivity[0].workflowName).toBe('Active Flow');
    expect(summaryRes.body.data.recentActivity[0].status).toBe('failed');
    expect(summaryRes.body.data.recentActivity[1].status).toBe('success');

    const todayBucket = summaryRes.body.data.dailyTrends[summaryRes.body.data.dailyTrends.length - 1];
    expect(todayBucket.total).toBe(2);
    expect(todayBucket.success).toBe(1);
    expect(todayBucket.failed).toBe(1);
  });
});
