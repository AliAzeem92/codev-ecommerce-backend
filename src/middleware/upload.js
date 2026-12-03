// src/middleware/upload.js — multer memory storage for Cloudinary streaming
import multer from 'multer';
import { createError } from './error.js';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE = 4 * 1024 * 1024; // 4 MB (Vercel payload constraint)

const fileFilter = (req, file, cb) => {
  if (ALLOWED_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(createError('Only JPG, PNG, and WebP images are allowed (max 4MB each)', 400), false);
  }
};

export const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: { fileSize: MAX_SIZE },
});
