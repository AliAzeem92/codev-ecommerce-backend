// src/routes/categories.js
import { Router } from 'express';
import {
  getCategories, getAllCategoriesAdmin,
  createCategory, updateCategory, deleteCategory,
} from '../controllers/categoryController.js';
import { protect } from '../middleware/auth.js';
import { adminOnly } from '../middleware/admin.js';
import { upload } from '../middleware/upload.js';

const router = Router();

// Public
router.get('/', getCategories);

// Admin
router.get('/admin/list', protect, adminOnly, getAllCategoriesAdmin);
router.post('/', protect, adminOnly, upload.single('image'), createCategory);
router.put('/:id', protect, adminOnly, upload.single('image'), updateCategory);
router.delete('/:id', protect, adminOnly, deleteCategory);

export default router;
