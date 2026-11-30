import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
dotenv.config();

import express, { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import apiRoutes from './routes/api.routes';
import { connectDB } from './config/db';

export interface AppOptions {
  authRateLimitMax?: number;
  apiRateLimitMax?: number;
}

export const createApp = (options?: AppOptions) => {
  const app = express();

  // Security Headers via Helmet
  app.use(helmet({
    contentSecurityPolicy: false, // allow flexible static serving in development
    crossOriginEmbedderPolicy: false
  }));

  // CORS restriction - strictly whitelist localhost and explicitly configured ALLOWED_ORIGINS
  const defaultLocalhostOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5055',
    'http://127.0.0.1:5055',
    'http://localhost:5000',
    'http://127.0.0.1:5000'
  ];

  const configuredOrigins = process.env.ALLOWED_ORIGINS 
    ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim()).filter(Boolean)
    : [];

  const allowedOrigins = [...defaultLocalhostOrigins, ...configuredOrigins];

  app.use(cors({
    origin: (origin, callback) => {
      // Same-origin requests (no Origin header, like curl, native mobile, server-to-server) or test mode
      if (!origin || process.env.NODE_ENV === 'test') {
        return callback(null, true);
      }
      if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return callback(null, true);
      }
      return callback(new Error(`CORS policy does not allow access from origin: ${origin}`));
    },
    credentials: true
  }));

  // General rate limiter for API (protect against abuse)
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: options?.apiRateLimitMax ?? (process.env.NODE_ENV === 'test' ? 10000 : 500),
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many requests from this IP, please try again after 15 minutes.' }
  });

  // Strict rate limiter for Authentication
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: options?.authRateLimitMax ?? (process.env.NODE_ENV === 'test' ? 1000 : 30),
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many login attempts, please try again after 15 minutes.' }
  });

  app.use(express.json({ limit: '10mb' }));

  // Request logging middleware with query token redaction
  app.use((req, res, next) => {
    if (process.env.NODE_ENV !== 'test') {
      const sanitizedUrl = req.url.replace(/([?&]token=)[^&]+/i, '$1[REDACTED]');
      console.log(`[API] ${req.method} ${sanitizedUrl}`);
    }
    next();
  });

  // Apply rate limiters
  app.use('/api', apiLimiter);
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/admin-login', authLimiter);
  app.use('/api/auth/salesman-mobile-login', authLimiter);

  // Health check endpoints (public / unauthenticated)
  const handleHealth = (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'healthy',
      system: 'ZenLyft Manufacturing OS',
      timestamp: new Date().toISOString()
    });
  };

  app.get('/health', handleHealth);
  app.get('/api/health', handleHealth);

  // Ensure database is connected before processing business requests
  app.use(async (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/health' || req.path === '/api/health') {
      return next();
    }
    if (mongoose.connection.readyState === 1) {
      return next();
    }
    try {
      await connectDB();
      next();
    } catch (err: any) {
      console.error('[Database Middleware Error]:', err.message);
      return res.status(503).json({
        success: false,
        error: 'Database connection temporarily unavailable. Please retry in a few moments.',
        details: err.message
      });
    }
  });

  // Mount API routes (support both /api prefix and stripped / prefix from proxies)
  app.use('/api', apiRoutes);
  app.use('/', apiRoutes);

  // Static serving for built client in standalone or production mode
  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/health')) {
        return next();
      }
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  // Central error handling middleware - never leaks stack traces in production
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[Unhandled Error]', err);
    }
    const statusCode = typeof err.status === 'number' ? err.status : (typeof err.statusCode === 'number' ? err.statusCode : 500);
    const responsePayload: Record<string, any> = {
      success: false,
      error: err.message || 'Internal server error'
    };

    if (process.env.NODE_ENV !== 'production' && err.stack) {
      responsePayload.devStack = err.stack;
    }

    res.status(statusCode).json(responsePayload);
  });

  return app;
};

export default createApp;
