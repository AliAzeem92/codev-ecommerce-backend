// src/controllers/authController.js
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Order from '../models/Order.js';
import Setting from '../models/Setting.js';
import { env } from '../config/env.js';
import { asyncHandler, createError } from '../middleware/error.js';
import { sendVerificationEmail } from '../services/emailService.js';
import { generateToken } from '../utils/generateToken.js';

function signToken(id) {
  return jwt.sign({ id }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

function setCookie(res, token) {
  const isProd = env.nodeEnv === 'production' || Boolean(process.env.VERCEL);
  res.cookie('token', token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax', // same-origin via Vercel /api rewrite
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const normalizedEmail = (email || '').toLowerCase().trim();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) throw createError('Email already registered', 400);

  const verifyToken = generateToken();
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    verifyToken,
    verifyTokenExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  const setting = await Setting.findOne().lean();
  const storeName = setting?.storeName || 'Storly';
  const verifyUrl = `${env.clientUrl}/verify-email?token=${verifyToken}`;

  try {
    await sendVerificationEmail(user, verifyUrl, storeName);
  } catch (err) {
    console.error('SMTP Email sending error (registration succeeded):', err.message);
  }

  res.status(201).json({
    success: true,
    message: 'Registration successful. Please check your email to verify your account.',
    data: {
      userId: user._id,
      email: user.email,
      ...(env.nodeEnv === 'development' ? { devVerifyToken: verifyToken, devVerifyUrl: verifyUrl } : {}),
    },
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const token = req.params.token || req.query.token;
  if (!token) throw createError('Verification token is required', 400);

  const user = await User.findOne({
    verifyToken: token,
    verifyTokenExpiry: { $gt: Date.now() },
  });

  if (!user) throw createError('Invalid or expired verification token', 400);

  user.isVerified = true;
  user.verifyToken = undefined;
  user.verifyTokenExpiry = undefined;
  await user.save();

  // Guest-to-Account Order Linking:
  // Automatically link all past orders where order.customer.email === user.email and user is null
  const updateResult = await Order.updateMany(
    { 'customer.email': user.email, user: null },
    { $set: { user: user._id } }
  );

  res.json({
    success: true,
    message: 'Email verified successfully. You can now log in.',
    data: {
      linkedOrdersCount: updateResult.modifiedCount || 0,
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = (email || '').toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw createError('Invalid email or password', 401);
  }

  if (!user.isVerified) {
    throw createError('Please verify your email before logging in', 401);
  }

  const token = signToken(user._id);
  setCookie(res, token);

  res.json({
    success: true,
    message: 'Login successful',
    token,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified,
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const isProd = env.nodeEnv === 'production' || Boolean(process.env.VERCEL);
  res.clearCookie('token', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
  });
  res.json({ success: true, message: 'Logged out successfully' });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user });
});
