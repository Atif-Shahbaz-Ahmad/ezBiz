import { createApp } from './app';
import { connectDatabase, describeMongoTarget } from './config/db';
import { getEnvConfig } from './config/env';
import { logger } from './utils/logger';

async function startServer(): Promise<void> {
  const config = getEnvConfig();
  const target = describeMongoTarget(config.mongodbUri);
  logger.info('Starting ezBiz API', {
    nodeEnv: config.nodeEnv,
    port: config.port,
    dbMode: target.targetType,
    dbHost: target.host,
    dbName: target.database,
  });

  await connectDatabase(config.mongodbUri);

  const app = createApp();
  app.listen(config.port, () => {
    logger.info(`ezBiz API listening on port ${config.port} (${config.nodeEnv})`);
  });
}

startServer().catch((err) => {
  const message = err instanceof Error ? err.message : 'Unknown error';
  logger.error('Failed to start server', { message });

  if (
    message.toLowerCase().includes('bad auth') ||
    message.toLowerCase().includes('authentication failed')
  ) {
    logger.error(
      'MongoDB authentication failed. Check MONGODB_URI in backend/api/.env: remove < > angle brackets around your password, URL-encode special characters (@, :, #, %, /), and verify the Database Access user/password in MongoDB Atlas.'
    );
  } else if (
    message.includes('127.0.0.1') ||
    message.includes('localhost') ||
    message.includes('ECONNREFUSED')
  ) {
    logger.error(
      'Could not connect to local MongoDB. Ensure the MongoDB Windows service ("MongoDB") is running, or configure a reachable MONGODB_URI in backend/api/.env.'
    );
  }
  process.exit(1);
});
