// api/index.js — Vercel Serverless Function entry point
import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';

export default async function handler(req, res) {
  await connectDB();
  return app(req, res);
}
