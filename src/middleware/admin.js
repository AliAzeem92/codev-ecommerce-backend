// src/middleware/admin.js — require admin role
import { createError } from './error.js';

export function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(createError('Admin access required', 403));
  }
  next();
}
