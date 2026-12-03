// src/models/Product.js
import mongoose from 'mongoose';

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    public_id: { type: String, default: '' },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    shortDescription: { type: String, trim: true, default: '' },
    description: { type: String, default: '' },
    specification: { type: String, default: '' },
    features: [{ type: String }],
    tags: [{ type: String, lowercase: true }],
    price: { type: Number, required: true, min: 0 },
    discountPrice: { type: Number, min: 0, default: null },
    stock: { type: Number, required: true, min: 0, default: 0 },
    sku: { type: String, trim: true, default: '' },
    variants: {
      sizes: [{ type: String }],
      colors: [{ type: String }],
    },
    images: [imageSchema],
    status: { type: String, enum: ['active', 'draft'], default: 'active' },
    isFeatured: { type: Boolean, default: false },
    soldCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Text search index
productSchema.index({ title: 'text', tags: 'text', shortDescription: 'text' });
// Query indexes for shop filtering and sorting
productSchema.index({ category: 1 });
productSchema.index({ price: 1 });
productSchema.index({ status: 1, isFeatured: 1 });
productSchema.index({ status: 1, createdAt: -1 });
productSchema.index({ status: 1, category: 1, price: 1 });

export default mongoose.model('Product', productSchema);
