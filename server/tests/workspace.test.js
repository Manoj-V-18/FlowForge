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

describe('Phase 10 Workspace Records & Notifications API', () => {
  test('Returns records and notifications created by workflows and enforces user isolation', async () => {
    const userA = await createTestUser('User A', 'wsa@flowforge.dev');
    const userB = await createTestUser('User B', 'wsb@flowforge.dev');

    const wfRes = await request(app)
      .post('/api/workflows')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        name: 'Workspace Data Flow',
        trigger: { type: 'manual' },
        actions: [
          {
            id: 'a1',
            type: 'createRecord',
            name: 'Save Lead',
            config: { entity: 'leads', data: { email: '{{trigger.email}}' } },
          },
          {
            id: 'a2',
            type: 'notification',
            name: 'Notify',
            config: { title: 'Lead Added', message: 'Added {{trigger.email}}' },
          },
        ],
        isActive: true,
      });

    await request(app)
      .post(`/api/workflows/${wfRes.body.data.workflow.id}/execute`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ triggerData: { email: 'alice@acme.com' } });

    const recordsA = await request(app)
      .get('/api/workspace/records')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(recordsA.status).toBe(200);
    expect(recordsA.body.data.items).toHaveLength(1);
    expect(recordsA.body.data.items[0].entity).toBe('leads');

    const notificationsA = await request(app)
      .get('/api/workspace/notifications')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(notificationsA.status).toBe(200);
    expect(notificationsA.body.data.items).toHaveLength(1);
    expect(notificationsA.body.data.items[0].isRead).toBe(false);

    const notifId = notificationsA.body.data.items[0].id;

    // User B cannot see User A's records or mark User A's notification read
    const recordsB = await request(app)
      .get('/api/workspace/records')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(recordsB.body.data.items).toHaveLength(0);

    const markB = await request(app)
      .patch(`/api/workspace/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(markB.status).toBe(403);

    const markA = await request(app)
      .patch(`/api/workspace/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(markA.status).toBe(200);
    expect(markA.body.data.notification.isRead).toBe(true);
  });
});
