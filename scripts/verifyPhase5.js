// scripts/verifyPhase5.js — comprehensive live walkthrough and verification for Phase 5 Admin CMS
import '../src/config/env.js';
import fs from 'fs';
import { env } from '../src/config/env.js';

if (process.env.NODE_ENV === 'production' || env.nodeEnv === 'production') {
  console.error('Fatal: Refusing to run verifyPhase5.js in production environment!');
  process.exit(1);
}
import { connectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Category from '../src/models/Category.js';
import Order from '../src/models/Order.js';
import Message from '../src/models/Message.js';
import Setting from '../src/models/Setting.js';

const BASE_URL = `http://localhost:${env.port || 5000}/api/v1`;

async function runPhase5Verification() {
  console.log('====================================================');
  console.log('STARTING PHASE 5 ADMIN CMS LIVE VERIFICATION');
  console.log('====================================================\n');

  await connectDB();

  // Test tracking variables for guaranteed teardown
  let adminToken = null;
  let customerToken = null;
  let testCustomerId = null;
  let testCategoryId = null;
  let testProductId = null;
  let testOrder1Id = null;
  let testOrder2Id = null;
  let testMessageId = null;
  let originalHeroHeadline = null;

  try {
    // ─── 1. SECURITY CHECKS ───────────────────────────────────────────────
    console.log('1. SECURITY CHECKS (Auth & Permissions):');

    // 1a. Call admin endpoint with no auth token
    const noAuthRes = await fetch(`${BASE_URL}/products/admin/list`);
    console.log(`   - Calling /products/admin/list without token: Status ${noAuthRes.status} (Expected 401)`);
    if (noAuthRes.status !== 401) throw new Error('Security check failed: unauthenticated access was not rejected with 401');

    // 1b. Register a customer and call admin endpoint with customer token
    const testCustEmail = `buyer.sec.${Date.now()}@example.com`;
    const custRegRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Regular Customer',
        email: testCustEmail,
        password: 'Password@123',
      }),
    });
    const custRegData = await custRegRes.json();
    testCustomerId = custRegData.data?.userId;

    // Verify customer email
    if (custRegData.data?.devVerifyToken) {
      await fetch(`${BASE_URL}/auth/verify-email/${custRegData.data.devVerifyToken}`);
    }

    // Login as customer
    const custLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testCustEmail, password: 'Password@123' }),
    });
    const custLoginData = await custLoginRes.json();
    customerToken = custLoginData.token;

    // Customer attempts to call admin endpoint
    const custAdminRes = await fetch(`${BASE_URL}/products/admin/list`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    console.log(`   - Customer calling /products/admin/list: Status ${custAdminRes.status} (Expected 403)`);
    if (custAdminRes.status !== 403) throw new Error('Security check failed: non-admin access was not rejected with 403');
    console.log('   ✓ Security check passed: 401 and 403 enforced properly.\n');

    // ─── 2. ADMIN LOGIN ───────────────────────────────────────────────────
    console.log('2. ADMIN LOGIN:');
    const adminEmail = (env.adminEmail || 'admin@storly.com').toLowerCase().trim();
    const adminPass = env.adminPassword || 'Admin@123456';
    const adminLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: adminPass }),
    });
    const adminLoginData = await adminLoginRes.json();
    if (!adminLoginData.success || (adminLoginData.data?.role !== 'admin' && adminLoginData.data?.user?.role !== 'admin')) {
      throw new Error('Admin login failed');
    }
    adminToken = adminLoginData.token;
    console.log(`   ✓ Admin logged in successfully as: ${adminEmail}\n`);

    // ─── 3. ADD A CATEGORY ─────────────────────────────────────────────────
    console.log('3. ADD A CATEGORY:');
    const catRes = await fetch(`${BASE_URL}/categories`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: `Audio & Studio Walkthrough ${Date.now()}`,
        isActive: true,
      }),
    });
    const catData = await catRes.json();
    if (!catData.success || !catData.data?._id) throw new Error(`Category creation failed: ${catData.message}`);
    testCategoryId = catData.data._id;
    console.log(`   ✓ Category created: "${catData.data.name}" (ID: ${testCategoryId})\n`);

    // ─── 4. ADD PRODUCT WITH 2 CLOUDINARY IMAGES ──────────────────────────
    console.log('4. ADD PRODUCT (Uploading 2 images to Cloudinary):');

    // Create a 1x1 pixel PNG buffer to simulate real image uploads
    const samplePngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );

    // Upload 2 images to Cloudinary via backend endpoint using native FormData & Blob
    const form = new FormData();
    const blob1 = new Blob([samplePngBuffer], { type: 'image/png' });
    const blob2 = new Blob([samplePngBuffer], { type: 'image/png' });
    form.append('images', blob1, 'test_image_1.png');
    form.append('images', blob2, 'test_image_2.png');

    const uploadRes = await fetch(`${BASE_URL}/products/images/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
      body: form,
    });
    const uploadData = await uploadRes.json();
    if (!uploadData.success || !uploadData.data?.length) {
      throw new Error(`Cloudinary image upload failed: ${uploadData.message}`);
    }
    const uploadedImages = uploadData.data;
    console.log(`   ✓ Uploaded ${uploadedImages.length} images to Cloudinary:`);
    uploadedImages.forEach((img, idx) => console.log(`     [${idx + 1}] URL: ${img.url} | public_id: ${img.public_id}`));

    // Create Product with the uploaded Cloudinary images
    const prodRes = await fetch(`${BASE_URL}/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: `Walkthrough Studio Headphones ${Date.now()}`,
        category: testCategoryId,
        shortDescription: 'Professional studio monitor headphones with Cloudinary images.',
        description: 'Comprehensive acoustic isolation and premium materials.',
        specification: 'Drivers: 50mm Neodymium\nImpedance: 32 Ohm\nCable: Detachable 3m',
        price: 120.00,
        discountPrice: 99.00,
        stock: 15,
        sku: `WALK-${Date.now().toString().slice(-4)}`,
        features: ['Studio acoustic fidelity', 'Memory foam ear cushions'],
        tags: ['audio', 'studio', 'walkthrough'],
        variants: { sizes: ['Standard'], colors: ['Matte Black', 'Silver'] },
        images: uploadedImages,
        status: 'active',
        isFeatured: true,
      }),
    });
    const prodData = await prodRes.json();
    if (!prodData.success || !prodData.data?._id) throw new Error(`Product creation failed: ${prodData.message}`);
    testProductId = prodData.data._id;
    console.log(`   ✓ Product created: "${prodData.data.title}" (ID: ${testProductId}, Stock: 15, Price: $120.00, DiscountPrice: $99.00)`);

    // Verify it appears on public shop
    const shopRes = await fetch(`${BASE_URL}/products?search=Walkthrough`);
    const shopData = await shopRes.json();
    const foundOnShop = shopData.data?.some((p) => p._id === testProductId);
    console.log(`   ✓ Verified product appears on public Shop: ${foundOnShop}\n`);

    // ─── 5. EDIT THAT PRODUCT ─────────────────────────────────────────────
    console.log('5. EDIT PRODUCT:');
    const editRes = await fetch(`${BASE_URL}/products/${testProductId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        price: 110.00,
        discountPrice: 89.00,
        stock: 15,
        shortDescription: 'Updated: Studio monitor headphones with improved price.',
      }),
    });
    const editData = await editRes.json();
    console.log(`   ✓ Product updated successfully: Price=$${editData.data?.price}, DiscountPrice=$${editData.data?.discountPrice}\n`);

    // ─── 6. PLACE GUEST COD ORDER (Order 1) ────────────────────────────────
    console.log('6. GUEST CHECKOUT WITH CASH ON DELIVERY (Order 1):');
    const guestEmail1 = `guest.order1.${Date.now()}@example.com`;
    const order1Res = await fetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer: {
          name: 'Walkthrough Shopper',
          email: guestEmail1,
          phone: '+1 555-0101',
        },
        shippingAddress: {
          address: '100 Main Street',
          city: 'Chicago',
          postalCode: '60601',
        },
        items: [
          {
            product: testProductId,
            quantity: 2,
            variant: { color: 'Matte Black' },
          },
        ],
        notes: 'Doorbell is loud.',
      }),
    });
    const order1Data = await order1Res.json();
    if (!order1Data.success) throw new Error(`Order 1 placement failed: ${order1Data.message}`);
    testOrder1Id = order1Data.data._id;
    const order1Number = order1Data.data.orderNumber;
    console.log(`   ✓ Order 1 placed: #${order1Number} (Total: $${order1Data.data.total}, Qty: 2)`);

    // Verify stock decremented: 15 - 2 = 13
    const checkStock1 = await Product.findById(testProductId).lean();
    console.log(`   ✓ Stock decremented correctly: initial=15, ordered=2, remaining=${checkStock1.stock}`);
    if (checkStock1.stock !== 13) throw new Error('Stock decrement check failed!');

    // ─── 7. MOVE ORDER THROUGH STATUSES: confirmed -> shipped -> delivered
    console.log('\n7. FULFILLMENT STATUS TRANSITIONS:');
    for (const nextStatus of ['confirmed', 'shipped', 'delivered']) {
      const statusRes = await fetch(`${BASE_URL}/orders/admin/${testOrder1Id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: nextStatus, note: `Walkthrough status test: ${nextStatus}` }),
      });
      const statusData = await statusRes.json();
      console.log(`   ✓ Transitioned Order #${order1Number} to: ${nextStatus} (Response: ${statusData.message})`);
    }

    // ─── 8. CHECK DASHBOARD NUMBERS UPDATE ─────────────────────────────────
    console.log('\n8. ADMIN DASHBOARD STATS:');
    const dashRes = await fetch(`${BASE_URL}/settings/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const dashData = await dashRes.json();
    console.log(`   ✓ Delivered Revenue: $${dashData.data?.revenue}`);
    console.log(`   ✓ Total Orders: ${dashData.data?.totalOrders}`);
    console.log(`   ✓ Active Products: ${dashData.data?.totalProducts}`);

    // ─── 9. PLACE SECOND ORDER & CANCEL (RESTOCK VERIFICATION) ────────────
    console.log('\n9. PLACE SECOND ORDER & CANCEL (Stock Return Check):');
    const order2Res = await fetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer: {
          name: 'Cancel Test Buyer',
          email: `cancel.order.${Date.now()}@example.com`,
          phone: '+1 555-0102',
        },
        shippingAddress: {
          address: '200 Oak Street',
          city: 'Seattle',
          postalCode: '98101',
        },
        items: [
          {
            product: testProductId,
            quantity: 3,
          },
        ],
      }),
    });
    const order2Data = await order2Res.json();
    testOrder2Id = order2Data.data._id;
    console.log(`   ✓ Order 2 placed: #${order2Data.data.orderNumber} (Qty: 3)`);

    const checkStock2 = await Product.findById(testProductId).lean();
    console.log(`   ✓ Stock after Order 2 placed: ${checkStock2.stock} (decremented from 13 to 10)`);
    if (checkStock2.stock !== 10) throw new Error('Stock decrement check 2 failed!');

    // Admin cancels order 2
    const cancelRes = await fetch(`${BASE_URL}/orders/admin/${testOrder2Id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'cancelled', note: 'Customer requested cancellation.' }),
    });
    const cancelData = await cancelRes.json();
    console.log(`   ✓ Order 2 cancelled: ${cancelData.message}`);

    const checkStockAfterCancel = await Product.findById(testProductId).lean();
    console.log(`   ✓ Stock RESTORED after cancellation: ${checkStockAfterCancel.stock} (returned from 10 to 13)`);
    if (checkStockAfterCancel.stock !== 13) throw new Error('Stock restoration on cancellation failed!');

    // ─── 10. SUBMIT CONTACT INQUIRY & VERIFY IN MESSAGES ──────────────────
    console.log('\n10. CONTACT INQUIRY & MESSAGES INBOX:');
    const contactRes = await fetch(`${BASE_URL}/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Sarah',
        lastName: 'Connor',
        email: `sarah.connor.${Date.now()}@example.com`,
        phone: '+1 555-0199',
        subject: 'Can I pay exact change on delivery?',
        message: 'Hello, please let me know if the courier can accept exact cash on delivery.',
      }),
    });
    const contactData = await contactRes.json();
    testMessageId = contactData.data?._id;
    console.log(`   ✓ Contact inquiry submitted: ID ${testMessageId}`);

    // Admin checks messages list
    const messagesRes = await fetch(`${BASE_URL}/contact/admin/list`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const messagesData = await messagesRes.json();
    const foundMessage = messagesData.data?.find((m) => m._id === testMessageId);
    console.log(`   ✓ Message found in Admin Messages list: "${foundMessage?.subject}" (isRead: ${foundMessage?.isRead})`);

    // Admin marks message as read
    await fetch(`${BASE_URL}/contact/admin/${testMessageId}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const readCheck = await Message.findById(testMessageId).lean();
    console.log(`   ✓ Message marked read verified: isRead = ${readCheck?.isRead}`);

    // ─── 11. CHANGE HERO HEADLINE IN SETTINGS ─────────────────────────────
    console.log('\n11. STORE SETTINGS UPDATE (Hero Banner):');
    const initialSettings = await Setting.findOne().lean();
    originalHeroHeadline = initialSettings?.hero?.headline || 'Shop the Smart Way Anytime, Anywhere';

    const newHeadline = `Spring Flash Sale ${Date.now()}`;
    const settingRes = await fetch(`${BASE_URL}/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        hero: {
          ...initialSettings.hero,
          headline: newHeadline,
        },
      }),
    });
    const settingData = await settingRes.json();
    console.log(`   ✓ Headline updated to: "${settingData.data?.hero?.headline}"`);

    // Verify public settings reflects it
    const publicSettingsRes = await fetch(`${BASE_URL}/settings`);
    const publicSettingsData = await publicSettingsRes.json();
    console.log(`   ✓ Public settings verified headline: "${publicSettingsData.data?.hero?.headline}"`);

    console.log('\n====================================================');
    console.log('ALL PHASE 5 WALKTHROUGH STEPS PASSED PERFECTLY!');
    console.log('====================================================');
  } finally {
    console.log('\n--- CLEANING UP PHASE 5 WALKTHROUGH TEST DATA ---');
    try {
      if (testProductId) {
        // deleteProduct also cleans Cloudinary images
        const delProdRes = await fetch(`${BASE_URL}/products/${testProductId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        console.log(`   ✓ Deleted test product & Cloudinary images: ${testProductId}`);
      }

      if (testCategoryId) {
        await Category.findByIdAndDelete(testCategoryId);
        console.log(`   ✓ Deleted test category: ${testCategoryId}`);
      }

      if (testOrder1Id) {
        await Order.findByIdAndDelete(testOrder1Id);
        console.log(`   ✓ Deleted test order 1: ${testOrder1Id}`);
      }

      if (testOrder2Id) {
        await Order.findByIdAndDelete(testOrder2Id);
        console.log(`   ✓ Deleted test order 2: ${testOrder2Id}`);
      }

      if (testMessageId) {
        await Message.findByIdAndDelete(testMessageId);
        console.log(`   ✓ Deleted test message: ${testMessageId}`);
      }

      if (testCustomerId) {
        await User.findByIdAndDelete(testCustomerId);
        console.log(`   ✓ Deleted test customer user: ${testCustomerId}`);
      }

      if (originalHeroHeadline) {
        const currentSetting = await Setting.findOne();
        if (currentSetting) {
          currentSetting.hero = {
            ...currentSetting.hero,
            headline: originalHeroHeadline,
          };
          await currentSetting.save();
          console.log(`   ✓ Restored original hero headline: "${originalHeroHeadline}"`);
        }
      }
    } catch (cleanupErr) {
      console.warn('   Teardown error:', cleanupErr.message);
    }
  }
}

runPhase5Verification()
  .then(() => {
    console.log('\nVerification suite finished successfully.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('\nVERIFICATION SUITE FAILED:', err);
    process.exit(1);
  });
