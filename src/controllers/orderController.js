// src/controllers/orderController.js
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Setting from '../models/Setting.js';
import Message from '../models/Message.js';
import { asyncHandler, createError } from '../middleware/error.js';
import { generateOrderNumber } from '../utils/generateOrderNumber.js';
import {
  sendOrderConfirmation,
  sendNewOrderAdmin,
  sendOrderStatusUpdate,
} from '../services/emailService.js';

// ─── Public Endpoints ────────────────────────────────────────────────────────

export const createOrder = asyncHandler(async (req, res) => {
  const { customer, shippingAddress, items, notes } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    throw createError('Your order must contain at least one item', 400);
  }

  if (!customer?.name || !customer?.email || !customer?.phone) {
    throw createError('Customer name, email, and phone number are required', 400);
  }

  if (!shippingAddress?.address || !shippingAddress?.city || !shippingAddress?.postalCode) {
    throw createError('Complete shipping address (address, city, postal code) is required', 400);
  }

  // 1. Verify stock and recalculate prices from DB (NEVER trust client prices)
  const orderItems = [];
  for (const item of items) {
    const product = await Product.findById(item.product);
    if (!product) throw createError(`Product not found: ${item.product}`, 404);
    if (product.status !== 'active') throw createError(`Product "${product.title}" is currently unavailable`, 400);
    if (product.stock < item.quantity) {
      throw createError(`Insufficient stock for "${product.title}". Only ${product.stock} left in stock.`, 400);
    }

    const price = product.discountPrice ? product.discountPrice : product.price;

    orderItems.push({
      product: product._id,
      title: product.title,
      image: product.images?.[0]?.url || '',
      price,
      quantity: Number(item.quantity),
      variant: item.variant || {},
    });
  }

  const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const total = subtotal; // Free shipping standard for COD

  // 2. Decrement stock atomically
  for (const item of orderItems) {
    const updated = await Product.findOneAndUpdate(
      { _id: item.product, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity, soldCount: item.quantity } },
      { new: true }
    );
    if (!updated) {
      throw createError(`Stock changed while placing order for "${item.title}". Please try again.`, 400);
    }
  }

  // 3. Create order
  const orderNumber = generateOrderNumber();
  const normalizedEmail = customer.email.toLowerCase().trim();

  const order = await Order.create({
    orderNumber,
    user: req.user?._id || null, // null for guest checkout
    customer: {
      name: customer.name.trim(),
      email: normalizedEmail,
      phone: customer.phone.trim(),
    },
    shippingAddress: {
      address: shippingAddress.address.trim(),
      city: shippingAddress.city.trim(),
      postalCode: shippingAddress.postalCode.trim(),
    },
    items: orderItems,
    subtotal,
    total,
    paymentMethod: 'COD', // Cash on Delivery ONLY
    status: 'pending',
    notes: notes?.trim() || '',
    statusHistory: [{ status: 'pending', note: 'Order placed by customer' }],
  });

  // 4. Send emails (awaited for serverless runtime durability, fail-safe)
  const setting = await Setting.findOne().lean();
  const storeName = setting?.storeName || 'Storly';
  const deliveryText = setting?.deliveryText || 'Estimated delivery 5–7 business days';

  try {
    await Promise.allSettled([
      sendOrderConfirmation(order, storeName, deliveryText),
      sendNewOrderAdmin(order, storeName),
    ]);
  } catch (emailErr) {
    console.error('Email sending notice (order saved successfully):', emailErr.message);
  }

  res.status(201).json({
    success: true,
    message: 'Order placed successfully with Cash on Delivery.',
    data: {
      orderNumber: order.orderNumber,
      _id: order._id,
      total: order.total,
      paymentMethod: order.paymentMethod,
    },
  });
});

export const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, data: orders });
});

export const trackOrder = asyncHandler(async (req, res) => {
  const orderNumber = req.query.orderNumber || req.body.orderNumber;
  const email = (req.query.email || req.body.email || '').toLowerCase().trim();

  if (!orderNumber || !email) {
    throw createError('Both orderNumber and email are required to track an order', 400);
  }

  const order = await Order.findOne({
    orderNumber: orderNumber.trim(),
    'customer.email': email,
  }).lean();

  if (!order) {
    throw createError('No order found matching the provided order number and email address', 404);
  }

  res.json({ success: true, data: order });
});

// ─── Admin Endpoints ─────────────────────────────────────────────────────────

export const getOrdersAdmin = asyncHandler(async (req, res) => {
  const { status, search, page = 1, limit = 20 } = req.query;
  const filter = {};

  if (status) filter.status = status;
  if (search && search.trim()) {
    const s = search.trim();
    filter.$or = [
      { orderNumber: { $regex: s, $options: 'i' } },
      { 'customer.name': { $regex: s, $options: 'i' } },
      { 'customer.email': { $regex: s, $options: 'i' } },
      { 'customer.phone': { $regex: s, $options: 'i' } },
    ];
  }

  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = Math.max(1, Number(limit) || 20);
  const skip = (parsedPage - 1) * parsedLimit;

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    Order.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: orders,
    pagination: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      pages: Math.ceil(total / parsedLimit) || 1,
    },
  });
});

export const getOrderByIdAdmin = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('user', 'name email')
    .lean();

  if (!order) throw createError('Order not found', 404);
  res.json({ success: true, data: order });
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;
  const allowedStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

  if (!allowedStatuses.includes(status)) {
    throw createError(`Invalid status. Allowed statuses: ${allowedStatuses.join(', ')}`, 400);
  }

  const order = await Order.findById(req.params.id);
  if (!order) throw createError('Order not found', 404);

  const prevStatus = order.status;

  // Restock products if status transitions to cancelled
  if (status === 'cancelled' && prevStatus !== 'cancelled') {
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: { stock: item.quantity, soldCount: -item.quantity },
      });
    }
  }

  // Decrement products if order was previously cancelled and is now restored
  if (prevStatus === 'cancelled' && status !== 'cancelled') {
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: { stock: -item.quantity, soldCount: item.quantity },
      });
    }
  }

  order.status = status;
  order.statusHistory.push({
    status,
    note: note || `Status updated from ${prevStatus} to ${status}`,
    changedAt: new Date(),
  });

  await order.save();

  // Send status update email to buyer (awaited for serverless durability, fail-safe)
  const setting = await Setting.findOne().lean();
  const storeName = setting?.storeName || 'Storly';
  try {
    await sendOrderStatusUpdate(order, storeName, note);
  } catch (emailErr) {
    console.error('Failed to send status update email (status saved successfully):', emailErr.message);
  }

  res.json({ success: true, data: order, message: `Order status updated to ${status}` });
});

export const getDashboardStats = asyncHandler(async (req, res) => {
  const [
    totalProducts,
    totalOrders,
    pendingOrders,
    revenueResult,
    lowStockCount,
    recentOrders,
    lowStockProducts,
    availableProducts,
    unreadMessages,
  ] = await Promise.all([
    Product.countDocuments({ status: 'active' }),
    Order.countDocuments(),
    Order.countDocuments({ status: 'pending' }),
    Order.aggregate([
      { $match: { status: 'delivered' } },
      { $group: { _id: null, total: { $sum: '$total' } } },
    ]),
    Product.countDocuments({ stock: { $lte: 5 }, status: 'active' }),
    Order.find().sort({ createdAt: -1 }).limit(10).lean(),
    Product.find({ stock: { $lte: 5 }, status: 'active' }).sort({ stock: 1 }).limit(6).lean(),
    Product.find({ stock: { $gt: 0 }, status: 'active' }).sort({ createdAt: -1 }).limit(8).lean(),
    Message.countDocuments({ isRead: false }),
  ]);

  res.json({
    success: true,
    data: {
      totalProducts,
      totalOrders,
      pendingOrders,
      revenue: revenueResult[0]?.total || 0,
      lowStockCount,
      recentOrders,
      lowStockProducts,
      availableProducts,
      unreadMessages,
    },
  });
});
