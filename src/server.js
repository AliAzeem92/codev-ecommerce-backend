// src/server.js — starts the HTTP server (not used in Vercel serverless)
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import app from './app.js';
import User from './models/User.js';
import Setting from './models/Setting.js';
import Category from './models/Category.js';
import Product from './models/Product.js';

connectDB()
  .then(async () => {
    // Auto-seed admin user if missing
    const adminEmail = (env.adminEmail || 'admin@storly.com').toLowerCase().trim();
    const existingAdmin = await User.findOne({ email: adminEmail });
    if (!existingAdmin) {
      await User.create({
        name: env.adminName || 'Admin',
        email: adminEmail,
        password: env.adminPassword || 'Admin@123456',
        role: 'admin',
        isVerified: true,
      });
      console.log(`Admin auto-seeded: ${adminEmail}`);
    }

    // Auto-seed default store settings if missing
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
      console.log('Default settings auto-seeded');
    }

    // Auto-seed categories and products if catalog is empty
    let categories = await Category.find();
    if (categories.length === 0) {
      categories = await Category.insertMany([
        { name: 'Electronics & Gadgets', slug: 'electronics-gadgets' },
        { name: 'Fashion & Apparel', slug: 'fashion-apparel' },
        { name: 'Health & Personal Care', slug: 'health-personal-care' },
        { name: 'Home & Kitchen', slug: 'home-kitchen' },
      ]);
    }

    const productCount = await Product.countDocuments();
    if (productCount === 0 && categories.length > 0) {
      await Product.create({
        title: 'ActivePulse Pro Smartwatch with Heart Monitor',
        slug: 'activepulse-pro-smartwatch',
        category: categories[0]._id,
        shortDescription: 'Advanced water-resistant smartwatch with continuous heart-rate tracking and 10-day battery life.',
        description: 'Stay connected and track your wellness with precision. Features AMOLED display and all-day health monitoring.',
        features: ['10-day battery life', 'Water resistant to 50m', 'AMOLED display'],
        tags: ['smartwatch', 'wearables', 'electronics'],
        price: 129.99,
        discountPrice: 99.99,
        stock: 35,
        sku: 'ELE-WCH-001',
        variants: { sizes: ['40mm', '44mm'], colors: ['Space Gray', 'Silver'] },
        images: [{ url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=80', public_id: '' }],
        status: 'active',
        isFeatured: true,
      });
    }

    const server = app.listen(env.port, () => {
      console.log(`Server running on http://localhost:${env.port}`);
    });

    return server;
  })
  .catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
