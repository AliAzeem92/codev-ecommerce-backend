// src/seed/seedAdmin.js — creates admin user and default store settings ONLY (clean start)
import '../config/env.js';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Setting from '../models/Setting.js';
import { env } from '../config/env.js';

async function seedAdmin() {
  console.log('Connecting to MongoDB for production admin initialization...');
  await connectDB();

  // 1. Admin User (Idempotent: never overwrites existing password)
  const adminEmail = (env.adminEmail || 'admin@storly.com').toLowerCase().trim();
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (existingAdmin) {
    console.log(`✓ Admin user already exists: ${adminEmail} (password preserved)`);
  } else {
    await User.create({
      name: env.adminName || 'Admin',
      email: adminEmail,
      password: env.adminPassword || 'Admin@123456',
      role: 'admin',
      isVerified: true,
    });
    console.log(`✓ Admin user created successfully: ${adminEmail}`);
  }

  // 2. Default Store Settings (Idempotent: created only if no settings exist)
  const settingCount = await Setting.countDocuments();
  if (settingCount === 0) {
    await Setting.create({
      storeName: 'Storly',
      tagline: 'Shop the Smart Way Anytime, Anywhere',
      phone: '+1 (800) 123-4567',
      email: 'support@storly.com',
      address: '789 Commerce St, Suite 100, New York, NY 10001',
      website: 'https://storly.com',
      hero: {
        offerBadge: 'Exclusive offer',
        discountPill: '25% OFF',
        headline: 'Shop the Smart Way Anytime, Anywhere',
        subtext: 'Discover curated high-quality products at unbeatable prices. Fast Cash on Delivery right to your doorstep.',
        buttonText: 'Shop Now',
        buttonLink: '/shop',
        starburstText: 'Hot Deal',
        image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=80',
      },
      trustBar: [
        { title: 'Shipping to 200+ Countries', subtitle: 'Global fast tracked dispatch' },
        { title: '100% Secure Checkout', subtitle: 'Pay with Cash on Delivery' },
        { title: '24/7 Outstanding Support', subtitle: 'Dedicated live customer help' },
        { title: 'Over 9K+ 5-Star Reviews', subtitle: 'Trusted by verified shoppers' },
      ],
      deliveryText: 'Estimated delivery 5–7 business days',
    });
    console.log('✓ Default store settings initialized');
  } else {
    console.log('✓ Store settings already exist (settings preserved)');
  }

  await mongoose.disconnect();
  console.log('\nSeed completed successfully (Admin & Settings only — clean catalog ready).');
  process.exit(0);
}

seedAdmin().catch((err) => {
  console.error('Admin seeding failed:', err);
  process.exit(1);
});
