// src/routes/settings.js
import { Router } from 'express';
import { getSettings, updateSettings } from '../controllers/settingController.js';
import { getDashboardStats } from '../controllers/orderController.js';
import { protect } from '../middleware/auth.js';
import { adminOnly } from '../middleware/admin.js';
import { upload } from '../middleware/upload.js';

const router = Router();

router.get('/', getSettings);
router.get('/dashboard', protect, adminOnly, getDashboardStats);
router.put(
  '/',
  protect,
  adminOnly,
  upload.fields([{ name: 'logo', maxCount: 1 }, { name: 'heroImage', maxCount: 1 }]),
  updateSettings
);

export default router;
