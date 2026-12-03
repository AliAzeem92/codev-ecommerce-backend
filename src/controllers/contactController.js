// src/controllers/contactController.js
import Message from '../models/Message.js';
import Setting from '../models/Setting.js';
import { asyncHandler, createError } from '../middleware/error.js';
import { sendContactAutoReply, sendContactToAdmin } from '../services/emailService.js';

export const sendContact = asyncHandler(async (req, res) => {
  const { firstName, lastName, phone, email, subject, message } = req.body;
  const name = `${firstName || ''} ${lastName || ''}`.trim();
  const normalizedEmail = (email || '').toLowerCase().trim();

  const msg = await Message.create({
    name,
    email: normalizedEmail,
    phone: phone?.trim() || '',
    subject: subject?.trim() || 'General Inquiry',
    message: message?.trim() || '',
  });

  const setting = await Setting.findOne().lean();
  const storeName = setting?.storeName || 'Storly';

  try {
    await Promise.allSettled([
      sendContactAutoReply({ name, email: normalizedEmail, subject }, storeName),
      sendContactToAdmin({ name, email: normalizedEmail, phone, subject, message }, storeName),
    ]);
  } catch (emailErr) {
    console.error('Contact email dispatch notice (message recorded):', emailErr.message);
  }

  res.status(201).json({
    success: true,
    message: 'Your message has been sent successfully. We will contact you soon.',
    data: { _id: msg._id },
  });
});

export const getMessagesAdmin = asyncHandler(async (req, res) => {
  const { isRead, page = 1, limit = 20 } = req.query;
  const filter = {};
  if (isRead !== undefined && isRead !== '') {
    filter.isRead = isRead === 'true' || isRead === true;
  }

  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = Math.max(1, Number(limit) || 20);
  const skip = (parsedPage - 1) * parsedLimit;

  const [messages, total] = await Promise.all([
    Message.find(filter).sort({ createdAt: -1 }).skip(skip).limit(parsedLimit).lean(),
    Message.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: messages,
    pagination: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      pages: Math.ceil(total / parsedLimit) || 1,
    },
  });
});

export const markMessageRead = asyncHandler(async (req, res) => {
  const msg = await Message.findByIdAndUpdate(
    req.params.id,
    { isRead: true },
    { new: true }
  );
  if (!msg) throw createError('Message not found', 404);
  res.json({ success: true, data: msg, message: 'Message marked as read' });
});

export const deleteMessage = asyncHandler(async (req, res) => {
  const msg = await Message.findByIdAndDelete(req.params.id);
  if (!msg) throw createError('Message not found', 404);
  res.json({ success: true, message: 'Message deleted successfully' });
});
