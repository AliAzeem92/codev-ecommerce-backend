// src/routes/products.js
import { Router } from 'express';
import {
  getProducts, getProductBySlug, getRelatedProducts, getFeaturedProducts,
  getProductsAdmin, getProductById, createProduct, updateProduct, deleteProduct,
  uploadProductImages, deleteProductImage,
} from '../controllers/productController.js';
import { protect } from '../middleware/auth.js';
import { adminOnly } from '../middleware/admin.js';
import { upload } from '../middleware/upload.js';

const router = Router();

// Public list & featured routes (MUST precede /:slug)
router.get('/', getProducts);
router.get('/featured/list', getFeaturedProducts);
router.get('/featured', getFeaturedProducts);

// Admin routes (MUST precede /:slug)
router.get('/admin/list', protect, adminOnly, getProductsAdmin);
router.get('/admin/:id', protect, adminOnly, getProductById);
router.post('/images/upload', protect, adminOnly, upload.array('images', 10), uploadProductImages);
router.delete('/images/delete', protect, adminOnly, deleteProductImage);

// Public single & related by slug
router.get('/:slug', getProductBySlug);
router.get('/:slug/related', getRelatedProducts);

// Admin write operations
router.post('/', protect, adminOnly, upload.array('images', 10), createProduct);
router.put('/:id', protect, adminOnly, upload.array('images', 10), updateProduct);
router.delete('/:id', protect, adminOnly, deleteProduct);

export default router;
