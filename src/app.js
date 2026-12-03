// src/app.js — Express app (exported separately for Vercel serverless)
import './config/env.js'; // validate env vars first
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import rateLimit from 'express-rate-limit';

import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import categoryRoutes from './routes/categories.js';
import orderRoutes from './routes/orders.js';
import contactRoutes from './routes/contact.js';
import settingRoutes from './routes/settings.js';
import { errorHandler } from './middleware/error.js';
import { env } from './config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Trust reverse proxy (Vercel / AWS / Nginx) for rate limiting & secure cookies
app.set('trust proxy', 1);

// Security middleware (allow cross-origin image resources for dev static fallback)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const isProd = env.nodeEnv === 'production' || Boolean(process.env.VERCEL);
const allowedOrigins = isProd
  ? [env.clientUrl].filter(Boolean)
  : [env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, or same-origin serverless proxy)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
  })
);

app.use(mongoSanitize());

// Body parsing (capped at 4.5 MB for Vercel Serverless payload limits)
app.use(express.json({ limit: '4.5mb' }));
app.use(express.urlencoded({ extended: true, limit: '4.5mb' }));
app.use(cookieParser());

// Serve local fallback uploads in development
if (!isProd) {
  app.use('/uploads', express.static(path.resolve(__dirname, '../uploads'), { maxAge: '7d' }));
}

// Global rate limit: 200 requests per 15 minutes per IP
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 200 }));

// Root welcome & API index
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Storly E-Commerce REST API is running',
    version: '1.0.0',
    documentation: {
      health: '/api/v1/health',
      products: '/api/v1/products',
      categories: '/api/v1/categories',
      settings: '/api/v1/settings',
      orders: '/api/v1/orders',
      auth: '/api/v1/auth',
    },
  });
});

// Health check
app.get('/api/v1/health', (req, res) => {
  res.json({ success: true, message: 'API is running' });
});

// API Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/contact', contactRoutes);
app.use('/api/v1/settings', settingRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Central error handler
app.use(errorHandler);

export default app;
