// src/routes/contact.js
import { Router } from 'express';
import { body } from 'express-validator';
import rateLimit from 'express-rate-limit';
import {
  sendContact, getMessagesAdmin, markMessageRead, deleteMessage,
} from '../controllers/contactController.js';
import { protect } from '../middleware/auth.js';
import { adminOnly } from '../middleware/admin.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 15,
  message: { success: false, message: 'Too many contact submissions. Please try again later.' },
});

// Public contact submission
router.post(
  '/',
  contactLimiter,
  [
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('subject').trim().notEmpty().withMessage('Subject is required'),
    body('message').trim().isLength({ min: 10 }).withMessage('Message must be at least 10 characters long'),
  ],
  validate,
  sendContact
);

// Admin messages
router.get('/admin/list', protect, adminOnly, getMessagesAdmin);
router.patch('/admin/:id/read', protect, adminOnly, markMessageRead);
router.put('/admin/:id/read', protect, adminOnly, markMessageRead);
router.delete('/admin/:id', protect, adminOnly, deleteMessage);

export default router;
