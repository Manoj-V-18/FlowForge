const app = require('./app');
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const WorkflowRun = require('./models/WorkflowRun');
const schedulerService = require('./services/schedulerService');

let server;

async function startServer() {
  try {
    await connectDB(env.MONGO_URI);
    console.log('Connected to MongoDB');

    await WorkflowRun.syncIndexes();
    await schedulerService.loadActiveSchedules();

    server = app.listen(env.PORT, () => {
      console.log(`FlowForge API running on http://localhost:${env.PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  schedulerService.stopAllSchedules();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
