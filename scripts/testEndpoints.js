// scripts/testEndpoints.js — end-to-end integration test of key endpoints
import '../src/config/env.js';
import { connectDB } from '../src/config/db.js';
import app from '../src/app.js';
import { env } from '../src/config/env.js';

if (process.env.NODE_ENV === 'production' || env.nodeEnv === 'production') {
  console.error('Fatal: Refusing to run testEndpoints.js in production environment!');
  process.exit(1);
}
import Category from '../src/models/Category.js';
import Product from '../src/models/Product.js';
import User from '../src/models/User.js';
import Order from '../src/models/Order.js';
import Setting from '../src/models/Setting.js';
import Message from '../src/models/Message.js';

const PORT = 5099;
const BASE_URL = `http://localhost:${PORT}/api/v1`;

async function runTests() {
  console.log('====================================================');
  console.log('STARTING PHASE 2 BACKEND END-TO-END VERIFICATION');
  console.log('====================================================\n');

  await connectDB();

  // Ensure admin user exists for test
  const adminEmail = (env.adminEmail || 'admin@storly.com').toLowerCase().trim();
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: env.adminName || 'Admin',
      email: adminEmail,
      password: env.adminPassword || 'Admin@123456',
      role: 'admin',
      isVerified: true,
    });
  }

  // Ensure at least one category exists
  let category = await Category.findOne();
  if (!category) {
    category = await Category.create({
      name: 'Test Category',
      slug: 'test-category',
      isActive: true,
    });
  }

  // Ensure settings exist
  let setting = await Setting.findOne();
  if (!setting) {
    setting = await Setting.create({ storeName: 'Storly' });
  }

  const server = app.listen(PORT);
  console.log(`Test server running on port ${PORT}\n`);

  // Tracking variables for guaranteed cleanup in finally
  let createdProductId = null;
  let createdOrderNumber = null;
  let guestEmail = null;
  let createdContactId = null;

  try {
    // 1. Health Check
    console.log('1. Testing GET /health...');
    const healthRes = await fetch(`${BASE_URL}/health`);
    const healthData = await healthRes.json();
    console.log('   Response:', healthData);
    if (!healthData.success) throw new Error('Health check failed');

    // 2. Public Category List
    console.log('\n2. Testing GET /categories...');
    const catRes = await fetch(`${BASE_URL}/categories`);
    const catData = await catRes.json();
    console.log(`   Found ${catData.data?.length} categories. First category:`, {
      name: catData.data?.[0]?.name,
      slug: catData.data?.[0]?.slug,
      productCount: catData.data?.[0]?.productCount,
    });
    if (!catData.success) throw new Error('Categories fetch failed');

    // 3. Admin Login
    console.log('\n3. Testing POST /auth/login (Admin)...');
    const adminPass = env.adminPassword || 'Admin@123456';
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: adminPass }),
    });
    const loginData = await loginRes.json();
    const adminUser = loginData.data?.user || loginData.data;
    console.log('   Login result:', {
      success: loginData.success,
      email: adminUser?.email,
      role: adminUser?.role,
    });
    if (!loginData.success || adminUser?.role !== 'admin') {
      throw new Error('Admin login failed');
    }
    const adminToken = loginData.token;

    // 4. Admin Create Product
    console.log('\n4. Testing POST /products (Admin create)...');
    const newProductRes = await fetch(`${BASE_URL}/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: `Test Automated Headphones ${Date.now()}`,
        category: category._id.toString(),
        shortDescription: 'High quality wireless sound test.',
        description: 'Detailed description for testing product creation.',
        price: 99.99,
        discountPrice: 79.99,
        stock: 25,
        sku: `TEST-SKU-${Date.now()}`,
        features: ['Feature A', 'Feature B'],
        tags: ['test', 'audio'],
        variants: { sizes: ['M'], colors: ['Black'] },
        images: [{ url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e', public_id: '' }],
        status: 'active',
        isFeatured: true,
      }),
    });
    const newProductData = await newProductRes.json();
    console.log('   Create product result:', {
      success: newProductData.success,
      productId: newProductData.data?._id,
      title: newProductData.data?.title,
      slug: newProductData.data?.slug,
      stock: newProductData.data?.stock,
    });
    if (!newProductData.success) throw new Error(`Create product failed: ${newProductData.message}`);
    const createdProduct = newProductData.data;
    createdProductId = createdProduct._id;

    // 5. Public Product List with Filters
    console.log('\n5. Testing GET /products (search & filter)...');
    const prodRes = await fetch(`${BASE_URL}/products?search=test&sort=price-asc`);
    const prodData = await prodRes.json();
    console.log(`   Found ${prodData.pagination?.total} matching products.`);
    if (!prodData.success) throw new Error('Product list fetch failed');

    // 6. Guest Checkout with Cash on Delivery (COD)
    console.log('\n6. Testing POST /orders (Guest checkout with COD)...');
    guestEmail = `guest.shopper.${Date.now()}@example.com`;
    const orderRes = await fetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer: {
          name: 'Jane Doe',
          email: guestEmail,
          phone: '+1 555-0199',
        },
        shippingAddress: {
          address: '456 Oak Avenue',
          city: 'Austin',
          postalCode: '78701',
        },
        items: [
          {
            product: createdProduct._id,
            quantity: 2,
            variant: { size: 'M', color: 'Black' },
          },
        ],
        notes: 'Please leave by the front door.',
      }),
    });
    const orderData = await orderRes.json();
    console.log('   Guest order placed:', {
      success: orderData.success,
      orderNumber: orderData.data?.orderNumber,
      total: orderData.data?.total,
      paymentMethod: orderData.data?.paymentMethod,
    });
    if (!orderData.success || !orderData.data?.orderNumber) throw new Error(`Order placement failed: ${orderData.message}`);
    createdOrderNumber = orderData.data.orderNumber;

    // Verify stock was decremented from 25 to 23
    const checkStockProduct = await Product.findById(createdProduct._id).lean();
    console.log(`   Stock verification: initial=25, orderQty=2, remaining=${checkStockProduct.stock}`);
    if (checkStockProduct.stock !== 23) throw new Error('Stock decrement failed!');

    // 7. Track Order as Guest
    console.log('\n7. Testing GET /orders/track...');
    const trackRes = await fetch(`${BASE_URL}/orders/track?orderNumber=${createdOrderNumber}&email=${encodeURIComponent(guestEmail)}`);
    const trackData = await trackRes.json();
    console.log('   Tracking result:', {
      success: trackData.success,
      orderNumber: trackData.data?.orderNumber,
      status: trackData.data?.status,
    });
    if (!trackData.success) throw new Error('Order tracking failed');

    // 8. Buyer Later Registers with Same Email & Verifies
    console.log('\n8. Testing Buyer Registration & Guest-to-Account Linking...');
    const buyerPass = 'Buyer@123456';
    const regRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Jane Doe',
        email: guestEmail,
        password: buyerPass,
      }),
    });
    const regData = await regRes.json();
    const verifyToken = regData.data?.devVerifyToken;
    if (!verifyToken) throw new Error('No verify token returned');

    // Verify email and trigger auto-linking
    const verifyRes = await fetch(`${BASE_URL}/auth/verify-email/${verifyToken}`);
    const verifyData = await verifyRes.json();
    console.log('   Verification result:', verifyData);
    if (!verifyData.success || verifyData.data?.linkedOrdersCount !== 1) {
      throw new Error('Order linking upon email verification failed!');
    }
    console.log(`   SUCCESS: Automatically linked ${verifyData.data.linkedOrdersCount} past guest order(s) to new user!`);

    // 9. Buyer Login & View My Orders
    console.log('\n9. Testing Buyer Login & GET /orders/my-orders...');
    const buyerLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: guestEmail,
        password: buyerPass,
      }),
    });
    const buyerLoginData = await buyerLoginRes.json();
    const buyerToken = buyerLoginData.token;

    const myOrdersRes = await fetch(`${BASE_URL}/orders/my-orders`, {
      headers: { Authorization: `Bearer ${buyerToken}` },
    });
    const myOrdersData = await myOrdersRes.json();
    console.log(`   Customer My Orders returned ${myOrdersData.data?.length} order(s). Order number: ${myOrdersData.data?.[0]?.orderNumber}`);
    if (myOrdersData.data?.[0]?.orderNumber !== createdOrderNumber) {
      throw new Error('Linked order does not appear in customer My Orders!');
    }

    // 10. Contact Message
    console.log('\n10. Testing POST /contact...');
    const contactRes = await fetch(`${BASE_URL}/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Jane',
        lastName: 'Doe',
        email: guestEmail,
        phone: '+1 555-0199',
        subject: 'Inquiry regarding Cash on Delivery',
        message: 'Hello, could you confirm when my package will arrive? Thank you!',
      }),
    });
    const contactData = await contactRes.json();
    console.log('    Contact result:', contactData);
    if (!contactData.success) throw new Error('Contact submission failed');
    createdContactId = contactData.data?._id;

    // 11. Admin Dashboard Stats
    console.log('\n11. Testing GET /settings/dashboard (Admin stats)...');
    const dashRes = await fetch(`${BASE_URL}/settings/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const dashData = await dashRes.json();
    console.log('    Dashboard Stats:', dashData.data);
    if (!dashData.success) throw new Error('Dashboard stats fetch failed');

    console.log('\n====================================================');
    console.log('ALL PHASE 2 BACKEND ENDPOINT TESTS PASSED SUCCESSFULLY!');
    console.log('====================================================');
  } finally {
    console.log('\n--- CLEANING UP TEST ARTIFACTS (GUARANTEED) ---');
    try {
      if (createdProductId) {
        await Product.findByIdAndDelete(createdProductId);
        console.log(`   ✓ Cleaned up test product: ${createdProductId}`);
      }
      if (createdOrderNumber) {
        await Order.findOneAndDelete({ orderNumber: createdOrderNumber });
        console.log(`   ✓ Cleaned up test order: ${createdOrderNumber}`);
      }
      if (guestEmail) {
        const deletedUser = await User.deleteMany({ email: guestEmail, role: 'customer' });
        console.log(`   ✓ Cleaned up test buyer user (${guestEmail}): ${deletedUser.deletedCount}`);
      }
      if (createdContactId) {
        await Message.findByIdAndDelete(createdContactId);
        console.log(`   ✓ Cleaned up test contact message: ${createdContactId}`);
      }
    } catch (cleanupErr) {
      console.warn('   ⚠️ Cleanup error during teardown:', cleanupErr.message);
    }
    server.close();
  }
}

runTests().then(() => {
  process.exit(0);
}).catch((err) => {
  console.error('\nTEST SUITE FAILED:', err);
  process.exit(1);
});
