import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { getEnvConfig } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth';
import businessRoutes from './routes/business';
import contactRoutes from './routes/contacts';
import dashboardRoutes from './routes/dashboard';
import inventoryRoutes from './routes/inventory';
import orderRoutes from './routes/orders';
import productRoutes from './routes/products';
import profileRoutes from './routes/profile';
import uploadRoutes from './routes/uploads';
import userRoutes from './routes/users';
import { getUploadsDir } from './services/uploadService';

export function createApp(): Express {
  const app = express();
  const { corsOrigins, nodeEnv } = getEnvConfig();

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (native mobile apps, curl, Supertest)
        if (!origin) {
          callback(null, true);
          return;
        }
        if (corsOrigins.includes(origin) || nodeEnv === 'development') {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        service: 'ezbiz-api',
      },
    });
  });

  app.use(
    '/uploads',
    express.static(getUploadsDir(), {
      setHeaders: (res) => {
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      },
    })
  );

  app.use('/api/auth', authRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/uploads', uploadRoutes);
  app.use('/api/business', businessRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/contacts', contactRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found.',
      },
    });
  });

  app.use(errorHandler);

  return app;
}
