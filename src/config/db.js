// src/config/db.js — MongoDB connection with connection caching for serverless
import mongoose from 'mongoose';
import { env } from './env.js';

let cached = global._mongoConn || null;

export async function connectDB() {
  if (cached && mongoose.connection.readyState === 1) return cached;

  const hasMongoUri = Boolean(env.mongoUri && typeof env.mongoUri === 'string' && env.mongoUri.trim().length > 0);
  const isProd = env.nodeEnv === 'production' || Boolean(process.env.VERCEL);

  // In production or on Vercel, connect directly to env.mongoUri or throw clear fatal error
  // The in-memory MongoDB fallback can NEVER run in production or when VERCEL is set.
  if (isProd) {
    if (!hasMongoUri) {
      throw new Error('MONGODB_URI is required in production environment.');
    }
    cached = await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });
    global._mongoConn = cached;
    console.log('MongoDB connected successfully (production/Vercel)');
    return cached;
  }

  // In development, attempt to connect to env.mongoUri if configured
  let connectionError = null;
  if (hasMongoUri) {
    try {
      cached = await mongoose.connect(env.mongoUri, {
        serverSelectionTimeoutMS: 10000,
      });
      global._mongoConn = cached;
      console.log('MongoDB connected successfully');
      return cached;
    } catch (err) {
      connectionError = err;
    }
  }

  // Log error message and environment flag before in-memory fallback (DEV ONLY)
  console.warn('\n============================================================');
  console.warn('⚠️ [DB CONNECTION NOTICE]');
  console.warn(`   MONGODB_URI present in environment: ${hasMongoUri}`);
  if (connectionError) {
    console.warn(`   Connection error: ${connectionError.message}`);
  } else if (!hasMongoUri) {
    console.warn('   Connection error: MONGODB_URI is not defined in environment.');
  }
  console.warn('⚠️ Starting in-memory MongoDB fallback via mongodb-memory-server...');
  console.warn('⚠️ Data will be kept in-memory for this session only.');
  console.warn('============================================================\n');

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  if (!global._mongoServer) {
    global._mongoServer = await MongoMemoryServer.create();
  }
  const uri = global._mongoServer.getUri();
  cached = await mongoose.connect(uri);
  global._mongoConn = cached;
  console.log(`Connected to in-memory MongoDB: ${uri}`);
  return cached;
}
