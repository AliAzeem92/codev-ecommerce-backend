// src/routes/orders.js
import { Router } from 'express';
import { body } from 'express-validator';
import rateLimit from 'express-rate-limit';
import {
  createOrder, getMyOrders, trackOrder,
  getOrdersAdmin, getOrderByIdAdmin, updateOrderStatus, getDashboardStats,
} from '../controllers/orderController.js';
import { protect, optionalAuth } from '../middleware/auth.js';
import { adminOnly } from '../middleware/admin.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const orderLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  message: { success: false, message: 'Too many orders submitted. Please try again later.' },
});

const trackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Too many order tracking requests. Please try again later.' },
});

// Public / Buyer routes
router.post(
  '/',
  orderLimiter,
  optionalAuth,
  [
    body('customer.name').trim().notEmpty().withMessage('Full name is required'),
    body('customer.email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('customer.phone').trim().notEmpty().withMessage('Phone number is required'),
    body('shippingAddress.address').trim().notEmpty().withMessage('Shipping address is required'),
    body('shippingAddress.city').trim().notEmpty().withMessage('City is required'),
    body('shippingAddress.postalCode').trim().notEmpty().withMessage('Postal code is required'),
    body('items').isArray({ min: 1 }).withMessage('At least one item is required in your order'),
  ],
  validate,
  createOrder
);

router.get('/my-orders', protect, getMyOrders);
router.get('/my', protect, getMyOrders);

router.get('/track', trackLimiter, trackOrder);
router.post('/track', trackLimiter, trackOrder);

// Admin routes
router.get('/admin/list', protect, adminOnly, getOrdersAdmin);
router.get('/admin/dashboard', protect, adminOnly, getDashboardStats);
router.get('/admin/:id', protect, adminOnly, getOrderByIdAdmin);
router.patch('/admin/:id/status', protect, adminOnly, updateOrderStatus);
router.put('/admin/:id/status', protect, adminOnly, updateOrderStatus);

export default router;
