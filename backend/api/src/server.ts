import { createApp } from './app';
import { connectDatabase } from './config/db';
import { getEnvConfig } from './config/env';
import { logger } from './utils/logger';

async function startServer(): Promise<void> {
  const config = getEnvConfig();
  await connectDatabase(config.mongodbUri);

  const app = createApp();
  app.listen(config.port, () => {
    logger.info(`ezBiz API listening on port ${config.port} (${config.nodeEnv})`);
  });
}

startServer().catch((err) => {
  const message = err instanceof Error ? err.message : 'Unknown error';
  logger.error('Failed to start server', { message });

  if (message.toLowerCase().includes('bad auth') || message.toLowerCase().includes('authentication failed')) {
    logger.error(
      'MongoDB authentication failed. Check MONGODB_URI in backend/api/.env: remove < > angle brackets around your password, URL-encode special characters (@, :, #, %, /), and verify the Database Access user/password in MongoDB Atlas.'
    );
  }
  process.exit(1);
});
