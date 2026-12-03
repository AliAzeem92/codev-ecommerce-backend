// src/controllers/productController.js
import slugify from 'slugify';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import { asyncHandler, createError } from '../middleware/error.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../utils/cloudinaryUpload.js';

// Helper to safely parse fields whether they arrive as JSON string (FormData) or Object/Array (application/json)
const parseField = (val, fallback) => {
  if (val === undefined || val === null) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
};

// ─── Public Endpoints ────────────────────────────────────────────────────────

export const getProducts = asyncHandler(async (req, res) => {
  const {
    search, category, minPrice, maxPrice,
    sort = 'newest', page = 1, limit = 12, featured,
  } = req.query;

  const filter = { status: 'active' };

  if (search && search.trim()) {
    const s = search.trim();
    filter.$or = [
      { title: { $regex: s, $options: 'i' } },
      { tags: { $regex: s, $options: 'i' } },
      { shortDescription: { $regex: s, $options: 'i' } },
    ];
  }

  if (category) {
    // Support category ID or slug
    if (category.match(/^[0-9a-fA-F]{24}$/)) {
      filter.category = category;
    } else {
      const catDoc = await Category.findOne({ slug: category }).lean();
      if (catDoc) filter.category = catDoc._id;
      else filter.category = null; // matches nothing if category slug invalid
    }
  }

  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice !== undefined && minPrice !== '') filter.price.$gte = Number(minPrice);
    if (maxPrice !== undefined && maxPrice !== '') filter.price.$lte = Number(maxPrice);
  }

  if (featured === 'true') filter.isFeatured = true;

  const sortMap = {
    newest: { createdAt: -1 },
    'price-asc': { price: 1 },
    'price-desc': { price: -1 },
    name: { title: 1 },
    bestselling: { soldCount: -1, createdAt: -1 },
  };
  const sortObj = sortMap[sort] || { createdAt: -1 };

  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = Math.max(1, Number(limit) || 12);
  const skip = (parsedPage - 1) * parsedLimit;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .select('-description -specification')
      .populate('category', 'name slug')
      .sort(sortObj)
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: products,
    pagination: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      pages: Math.ceil(total / parsedLimit) || 1,
    },
  });
});

export const getFeaturedProducts = asyncHandler(async (req, res) => {
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 8));
  const products = await Product.find({ status: 'active', isFeatured: true })
    .select('-description -specification')
    .populate('category', 'name slug')
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  res.json({ success: true, data: products });
});

export const getProductBySlug = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, status: 'active' })
    .populate('category', 'name slug')
    .lean();

  if (!product) throw createError('Product not found', 404);
  res.json({ success: true, data: product });
});

export const getRelatedProducts = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug }).lean();
  if (!product) throw createError('Product not found', 404);

  const related = await Product.find({
    category: product.category,
    _id: { $ne: product._id },
    status: 'active',
  })
    .limit(8)
    .populate('category', 'name slug')
    .lean();

  res.json({ success: true, data: related });
});

// ─── Admin Endpoints ─────────────────────────────────────────────────────────

export const getProductsAdmin = asyncHandler(async (req, res) => {
  const { search, category, status, page = 1, limit = 20 } = req.query;
  const filter = {};

  if (search && search.trim()) {
    const s = search.trim();
    filter.$or = [
      { title: { $regex: s, $options: 'i' } },
      { sku: { $regex: s, $options: 'i' } },
      { tags: { $regex: s, $options: 'i' } },
    ];
  }

  if (category) filter.category = category;
  if (status) filter.status = status;

  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = Math.max(1, Number(limit) || 20);
  const skip = (parsedPage - 1) * parsedLimit;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: products,
    pagination: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      pages: Math.ceil(total / parsedLimit) || 1,
    },
  });
});

export const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id)
    .populate('category', 'name slug')
    .lean();

  if (!product) throw createError('Product not found', 404);
  res.json({ success: true, data: product });
});

export const createProduct = asyncHandler(async (req, res) => {
  const body = req.body;
  if (!body.title) throw createError('Product title is required', 400);
  if (!body.category) throw createError('Product category is required', 400);
  if (body.price === undefined || body.price === null) throw createError('Product price is required', 400);

  // Generate unique slug
  let slug = slugify(body.title, { lower: true, strict: true });
  const existingSlug = await Product.findOne({ slug });
  if (existingSlug) {
    slug = `${slug}-${Date.now().toString().slice(-4)}`;
  }

  const features = parseField(body.features, []);
  const tags = parseField(body.tags, []);
  const variants = parseField(body.variants, { sizes: [], colors: [] });

  // Handle images: either pre-uploaded in body.images or uploaded as files
  let images = parseField(body.images, []);
  if (req.files?.length) {
    for (const file of req.files) {
      const result = await uploadToCloudinary(file.buffer, 'storly/products');
      images.push(result);
    }
  }

  const price = Number(body.price);
  const discountPrice = body.discountPrice ? Number(body.discountPrice) : null;
  if (discountPrice !== null && discountPrice >= price) {
    throw createError('Discount price must be less than the regular price', 400);
  }

  const product = await Product.create({
    title: body.title.trim(),
    slug,
    category: body.category,
    shortDescription: body.shortDescription || '',
    description: body.description || '',
    specification: body.specification || '',
    features,
    tags,
    price,
    discountPrice,
    stock: Number(body.stock) || 0,
    sku: body.sku || '',
    variants,
    images,
    status: body.status || 'active',
    isFeatured: body.isFeatured === true || body.isFeatured === 'true',
  });

  res.status(201).json({ success: true, data: product, message: 'Product created successfully' });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw createError('Product not found', 404);

  const body = req.body;

  if (body.title && body.title.trim() !== product.title) {
    let slug = slugify(body.title, { lower: true, strict: true });
    const existing = await Product.findOne({ slug, _id: { $ne: product._id } });
    if (existing) slug = `${slug}-${Date.now().toString().slice(-4)}`;
    product.slug = slug;
    product.title = body.title.trim();
  }

  const fields = ['category', 'shortDescription', 'description', 'specification', 'status', 'sku'];
  fields.forEach((f) => {
    if (body[f] !== undefined) product[f] = body[f];
  });

  if (body.isFeatured !== undefined) {
    product.isFeatured = body.isFeatured === true || body.isFeatured === 'true';
  }

  if (body.price !== undefined) product.price = Number(body.price);
  if (body.discountPrice !== undefined) {
    const dp = body.discountPrice ? Number(body.discountPrice) : null;
    if (dp !== null && dp >= product.price) {
      throw createError('Discount price must be less than regular price', 400);
    }
    product.discountPrice = dp;
  }
  if (body.stock !== undefined) product.stock = Math.max(0, Number(body.stock));

  if (body.features !== undefined) product.features = parseField(body.features, product.features);
  if (body.tags !== undefined) product.tags = parseField(body.tags, product.tags);
  if (body.variants !== undefined) product.variants = parseField(body.variants, product.variants);

  // Manage kept vs removed existing images
  if (body.existingImages !== undefined) {
    const kept = parseField(body.existingImages, []);
    const removed = product.images.filter(
      (img) => !kept.find((k) => k.public_id && k.public_id === img.public_id)
    );
    for (const img of removed) {
      if (img.public_id) await deleteFromCloudinary(img.public_id);
    }
    product.images = kept;
  }

  // Upload any newly attached files
  if (req.files?.length) {
    for (const file of req.files) {
      const result = await uploadToCloudinary(file.buffer, 'storly/products');
      product.images.push(result);
    }
  }

  await product.save();
  res.json({ success: true, data: product, message: 'Product updated successfully' });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw createError('Product not found', 404);

  for (const img of product.images) {
    if (img.public_id) await deleteFromCloudinary(img.public_id);
  }
  await product.deleteOne();

  res.json({ success: true, message: 'Product deleted successfully' });
});

export const uploadProductImages = asyncHandler(async (req, res) => {
  if (!req.files?.length) throw createError('No images provided for upload', 400);

  const results = [];
  for (const file of req.files) {
    const result = await uploadToCloudinary(file.buffer, 'storly/products');
    results.push(result);
  }

  res.json({ success: true, data: results, message: 'Images uploaded successfully' });
});

export const deleteProductImage = asyncHandler(async (req, res) => {
  const { public_id } = req.body;
  if (!public_id) throw createError('public_id is required', 400);

  await deleteFromCloudinary(public_id);
  res.json({ success: true, message: 'Image deleted from Cloudinary successfully' });
});
