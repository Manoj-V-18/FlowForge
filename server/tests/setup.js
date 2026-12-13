const mongoose = require('mongoose');
const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const WorkflowRun = require('../src/models/WorkflowRun');
const schedulerService = require('../src/services/schedulerService');

beforeAll(async () => {
  await connectDB(env.MONGO_URI);
  await WorkflowRun.syncIndexes();
});

afterEach(async () => {
  schedulerService.stopAllSchedules();
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  schedulerService.stopAllSchedules();
  await disconnectDB();
});
