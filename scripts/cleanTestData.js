// scripts/cleanTestData.js — cleans test data created during test runs
import '../src/config/env.js';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Order from '../src/models/Order.js';
import Product from '../src/models/Product.js';
import Message from '../src/models/Message.js';

async function cleanTestData() {
  console.log('Connecting to MongoDB to clean test data...');
  await connectDB();

  console.log('\n--- SCANNING AND REMOVING TEST RECORDS ---');

  // 1. Delete test buyers (role: 'customer' and email matching test pattern)
  // NEVER delete admin
  const buyerResult = await User.deleteMany({
    role: 'customer',
    email: { $regex: /(testbuyer|test_buyer|@example\.com)/i },
  });
  console.log(`✓ Deleted test buyer users: ${buyerResult.deletedCount}`);

  // 2. Delete test orders (placed by test emails or containing test product)
  const orderResult = await Order.deleteMany({
    'customer.email': { $regex: /(testbuyer|test_buyer|@example\.com)/i },
  });
  console.log(`✓ Deleted test orders: ${orderResult.deletedCount}`);

  // 3. Delete test products (created with "Test Automated" prefix)
  // NEVER delete seeded products
  const productResult = await Product.deleteMany({
    title: { $regex: /^Test Automated/i },
  });
  console.log(`✓ Deleted test products: ${productResult.deletedCount}`);

  // 4. Delete test contact messages
  const messageResult = await Message.deleteMany({
    $or: [
      { email: { $regex: /(testbuyer|test_buyer|@example\.com)/i } },
      { subject: { $regex: /Inquiry regarding Cash on Delivery/i } },
    ],
  });
  console.log(`✓ Deleted test contact messages: ${messageResult.deletedCount}`);

  // 5. Verify admin and seeded products remain intact
  const adminCount = await User.countDocuments({ role: 'admin' });
  const seededProductCount = await Product.countDocuments();
  console.log('\n--- SYSTEM STATE VERIFICATION ---');
  console.log(`Active Admin Users: ${adminCount}`);
  console.log(`Active Store Products: ${seededProductCount}`);

  await mongoose.disconnect();
  console.log('\nClean-up completed successfully.');
  process.exit(0);
}

cleanTestData().catch((err) => {
  console.error('Clean-up failed:', err);
  process.exit(1);
});
