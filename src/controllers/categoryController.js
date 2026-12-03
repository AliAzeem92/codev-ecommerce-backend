// src/controllers/categoryController.js
import slugify from 'slugify';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { asyncHandler, createError } from '../middleware/error.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../utils/cloudinaryUpload.js';

export const getCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort('name').lean();

  // Attach active product counts dynamically
  const counts = await Product.aggregate([
    { $match: { status: 'active' } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [c._id.toString(), c.count]));

  const data = categories.map((cat) => ({
    ...cat,
    productCount: countMap[cat._id.toString()] || 0,
  }));

  res.json({ success: true, data });
});

export const getAllCategoriesAdmin = asyncHandler(async (req, res) => {
  const categories = await Category.find().sort('name').lean();

  const counts = await Product.aggregate([
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [c._id.toString(), c.count]));

  const data = categories.map((cat) => ({
    ...cat,
    productCount: countMap[cat._id.toString()] || 0,
  }));

  res.json({ success: true, data });
});

export const createCategory = asyncHandler(async (req, res) => {
  const { name, isActive, image: bodyImage } = req.body;
  if (!name) throw createError('Category name is required', 400);

  const slug = slugify(name, { lower: true, strict: true });
  const existing = await Category.findOne({ slug });
  if (existing) throw createError('A category with this name already exists', 400);

  let image = bodyImage || null;
  if (req.file) {
    image = await uploadToCloudinary(req.file.buffer, 'storly/categories');
  }

  const category = await Category.create({
    name: name.trim(),
    slug,
    image,
    isActive: isActive !== false && isActive !== 'false',
  });

  res.status(201).json({ success: true, data: category, message: 'Category created successfully' });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw createError('Category not found', 404);

  const { name, isActive, image: bodyImage } = req.body;
  if (name && name !== category.name) {
    category.name = name.trim();
    category.slug = slugify(name, { lower: true, strict: true });
  }
  if (isActive !== undefined) {
    category.isActive = isActive !== false && isActive !== 'false';
  }

  if (req.file) {
    if (category.image?.public_id) await deleteFromCloudinary(category.image.public_id);
    category.image = await uploadToCloudinary(req.file.buffer, 'storly/categories');
  } else if (bodyImage !== undefined) {
    category.image = bodyImage;
  }

  await category.save();
  res.json({ success: true, data: category, message: 'Category updated successfully' });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw createError('Category not found', 404);

  const productCount = await Product.countDocuments({ category: category._id });
  if (productCount > 0) {
    throw createError(
      `Cannot delete category "${category.name}". It still contains ${productCount} assigned product(s). Please reassign or delete them first.`,
      400
    );
  }

  if (category.image?.public_id) {
    await deleteFromCloudinary(category.image.public_id);
  }

  await category.deleteOne();
  res.json({ success: true, message: 'Category deleted successfully' });
});
