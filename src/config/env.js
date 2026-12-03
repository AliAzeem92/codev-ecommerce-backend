// src/config/env.js — validates required env vars at startup
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Explicitly resolve server/.env relative to this config file's directory
const serverEnvPath = path.resolve(__dirname, '../../.env');

if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath });
} else {
  // Fallbacks: check current working directory or process.cwd()/server/.env
  const cwdEnv = path.resolve(process.cwd(), '.env');
  const cwdServerEnv = path.resolve(process.cwd(), 'server/.env');
  if (fs.existsSync(cwdEnv)) {
    dotenv.config({ path: cwdEnv });
  } else if (fs.existsSync(cwdServerEnv)) {
    dotenv.config({ path: cwdServerEnv });
  } else {
    dotenv.config();
  }
}

const required = [
  'JWT_SECRET', 'CLIENT_URL',
  'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET',
];

// In production or on Vercel, MONGODB_URI is strictly required and JWT_SECRET must be >= 32 characters
const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
if (isProd) {
  required.push('MONGODB_URI');
}

required.forEach((key) => {
  if (!process.env[key]) {
    console.error(`Fatal: Missing required env var: ${key}`);
    process.exit(1);
  }
});

if (isProd && process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
  console.error('Fatal: JWT_SECRET must be at least 32 characters in production.');
  process.exit(1);
}

export const env = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.ethereal.email',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.EMAIL_FROM || 'Storly Store <noreply@storly.com>',
  },
  emailFrom: process.env.EMAIL_FROM || 'Storly Store <noreply@storly.com>',
  adminEmail: process.env.ADMIN_EMAIL || 'admin@storly.com',
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@123456',
  adminName: process.env.ADMIN_NAME || 'Admin',
};
