// src/utils/generateToken.js — random hex token for email verification
import crypto from 'crypto';

export function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}
