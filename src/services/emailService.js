// src/services/emailService.js — all email sending logic
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import transporter from '../config/mailer.js';
import { env } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const templatesDir = path.join(__dirname, '../templates');

function loadTemplate(name) {
  return fs.readFileSync(path.join(templatesDir, `${name}.html`), 'utf-8');
}

function render(template, vars) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? '');
}

function buildItemRows(items) {
  return items
    .map(
      (item) =>
        `<tr><td>${item.title}${item.variant?.size ? ` (${item.variant.size})` : ''}${item.variant?.color ? ` / ${item.variant.color}` : ''}</td><td>${item.quantity}</td><td>$${(item.price * item.quantity).toFixed(2)}</td></tr>`
    )
    .join('');
}

export async function sendOrderConfirmation(order, storeName, deliveryText) {
  const html = render(loadTemplate('orderConfirmation'), {
    storeName,
    customerName: order.customer.name,
    orderNumber: order.orderNumber,
    itemRows: buildItemRows(order.items),
    total: `$${order.total.toFixed(2)}`,
    shippingAddress: `${order.shippingAddress.address}, ${order.shippingAddress.city} ${order.shippingAddress.postalCode}`,
    deliveryText,
    year: new Date().getFullYear(),
  });

  await transporter.sendMail({
    from: env.emailFrom,
    to: order.customer.email,
    subject: `Order Confirmed — #${order.orderNumber}`,
    html,
  });
}

export async function sendNewOrderAdmin(order, storeName) {
  let html = render(loadTemplate('newOrderAdmin'), {
    storeName,
    orderNumber: order.orderNumber,
    customerName: order.customer.name,
    customerEmail: order.customer.email,
    customerPhone: order.customer.phone,
    shippingAddress: `${order.shippingAddress.address}, ${order.shippingAddress.city} ${order.shippingAddress.postalCode}`,
    itemRows: buildItemRows(order.items),
    total: `$${order.total.toFixed(2)}`,
    notes: order.notes || '',
    year: new Date().getFullYear(),
  });

  // Simple conditional for notes
  html = html.replace(/\{\{#notes\}\}([\s\S]*?)\{\{\/notes\}\}/g, order.notes ? '$1' : '');

  await transporter.sendMail({
    from: env.emailFrom,
    to: env.adminEmail,
    subject: `New Order #${order.orderNumber} — ${order.customer.name}`,
    html,
  });
}

export async function sendOrderStatusUpdate(order, storeName, note) {
  let html = render(loadTemplate('orderStatusUpdate'), {
    storeName,
    customerName: order.customer.name,
    orderNumber: order.orderNumber,
    status: order.status,
    note: note || '',
    year: new Date().getFullYear(),
  });

  html = html.replace(/\{\{#note\}\}([\s\S]*?)\{\{\/note\}\}/g, note ? '$1' : '');

  await transporter.sendMail({
    from: env.emailFrom,
    to: order.customer.email,
    subject: `Order #${order.orderNumber} — Status Updated to ${order.status}`,
    html,
  });
}

export async function sendVerificationEmail(user, verifyUrl, storeName) {
  const html = render(loadTemplate('verifyEmail'), {
    storeName,
    name: user.name,
    verifyUrl,
    year: new Date().getFullYear(),
  });

  await transporter.sendMail({
    from: env.emailFrom,
    to: user.email,
    subject: `Verify your ${storeName} account`,
    html,
  });
}

export async function sendContactAutoReply(contact, storeName) {
  const html = render(loadTemplate('contactAutoReply'), {
    storeName,
    name: contact.name,
    subject: contact.subject,
    year: new Date().getFullYear(),
  });

  await transporter.sendMail({
    from: env.emailFrom,
    to: contact.email,
    subject: `We received your message — ${storeName}`,
    html,
  });
}

export async function sendContactToAdmin(contact, storeName) {
  await transporter.sendMail({
    from: env.emailFrom,
    to: env.adminEmail,
    subject: `Contact Form: ${contact.subject}`,
    html: `<p><strong>From:</strong> ${contact.name} (${contact.email})</p>
           <p><strong>Phone:</strong> ${contact.phone || 'N/A'}</p>
           <p><strong>Subject:</strong> ${contact.subject}</p>
           <p><strong>Message:</strong><br/>${contact.message}</p>`,
  });
}
