// src/seed/seedDemo.js — seeds sample categories and products for testing/demonstration
import '../config/env.js';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Setting from '../models/Setting.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { env } from '../config/env.js';

async function seedDemo() {
  console.log('Connecting to MongoDB for demo catalog seeding...');
  await connectDB();

  // 1. Ensure Admin exists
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
    console.log(`✓ Admin user created: ${adminEmail}`);
  }

  // 2. Ensure Settings exist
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
  }

  // 3. Demo Categories (Idempotent: creates only if missing by slug)
  const demoCategories = [
    { name: 'Electronics & Gadgets', slug: 'electronics-gadgets' },
    { name: 'Fashion & Apparel', slug: 'fashion-apparel' },
    { name: 'Health & Personal Care', slug: 'health-personal-care' },
    { name: 'Home & Kitchen', slug: 'home-kitchen' },
    { name: 'Sports & Outdoors', slug: 'sports-outdoors' },
  ];

  for (const cat of demoCategories) {
    const exists = await Category.findOne({ slug: cat.slug });
    if (!exists) {
      await Category.create(cat);
      console.log(`✓ Seeded category: ${cat.name}`);
    }
  }

  const categoryDocs = await Category.find();
  const elecCat = categoryDocs.find((c) => c.slug === 'electronics-gadgets') || categoryDocs[0];
  const fashCat = categoryDocs.find((c) => c.slug === 'fashion-apparel') || categoryDocs[0];
  const healthCat = categoryDocs.find((c) => c.slug === 'health-personal-care') || categoryDocs[0];
  const homeCat = categoryDocs.find((c) => c.slug === 'home-kitchen') || categoryDocs[0];

  // 4. Demo Products (Idempotent: creates only if missing by slug)
  const sampleProducts = [
    {
      title: 'ActivePulse Pro Smartwatch with Heart Monitor',
      slug: 'activepulse-pro-smartwatch',
      category: elecCat._id,
      shortDescription: 'Advanced water-resistant smartwatch with continuous heart-rate tracking and 10-day battery life.',
      description: 'Stay connected and track your wellness with precision. Features AMOLED display and all-day health monitoring.',
      specification: 'Display: 1.43" AMOLED\nBattery: 420mAh up to 10 days\nWater Resistance: 5 ATM',
      features: ['10-day battery life', 'Water resistant to 50 meters', 'Crisp AMOLED display'],
      tags: ['smartwatch', 'wearables', 'electronics'],
      price: 129.99,
      discountPrice: 99.99,
      stock: 35,
      sku: 'ELE-WCH-001',
      variants: { sizes: ['40mm', '44mm'], colors: ['Space Gray', 'Silver'] },
      images: [
        { url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=80', public_id: '' },
      ],
      status: 'active',
      isFeatured: true,
    },
    {
      title: 'SonicWave Wireless Noise-Cancelling Headphones',
      slug: 'sonicwave-wireless-noise-cancelling-headphones',
      category: elecCat._id,
      shortDescription: 'Immersive studio audio with Active Noise Cancellation and 40-hour battery life.',
      description: 'Engineered for audiophiles. 40mm titanium drivers and dual-mic hybrid noise cancellation.',
      specification: 'Drivers: 40mm Titanium\nBattery: 40 hours with ANC\nBluetooth: 5.3',
      features: ['Hybrid Active Noise Cancellation', 'Quick 10-min charge gives 4 hours', 'Plush memory foam cushions'],
      tags: ['headphones', 'audio', 'wireless'],
      price: 189.99,
      discountPrice: 149.99,
      stock: 20,
      sku: 'ELE-HDP-002',
      variants: { sizes: ['Standard'], colors: ['Matte Black', 'Pearl White'] },
      images: [
        { url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=80', public_id: '' },
      ],
      status: 'active',
      isFeatured: true,
    },
    {
      title: 'Minimalist Cotton Relaxed-Fit Crewneck T-Shirt',
      slug: 'minimalist-cotton-crewneck-tshirt',
      category: fashCat._id,
      shortDescription: '100% organic heavyweight cotton essential tee with tailored comfort drape.',
      description: 'Crafted from premium 240 GSM combed organic cotton. Double-stitched hems for durability.',
      specification: 'Material: 100% Organic Ring-spun Cotton\nWeight: 240 GSM',
      features: ['Pre-shrunk organic cotton', 'Reinforced neck ribbing'],
      tags: ['tshirt', 'clothing', 'cotton'],
      price: 34.99,
      discountPrice: 24.99,
      stock: 50,
      sku: 'FAS-TSH-003',
      variants: { sizes: ['S', 'M', 'L', 'XL'], colors: ['White', 'Navy Blue'] },
      images: [
        { url: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80', public_id: '' },
      ],
      status: 'active',
      isFeatured: true,
    },
    {
      title: 'Precision Digital Infrared Forehead Thermometer',
      slug: 'precision-digital-infrared-thermometer',
      category: healthCat._id,
      shortDescription: 'Non-contact instant body temperature reader with backlit fever alarm display.',
      description: 'High-accuracy medical sensor provides temperature readings in under 1 second.',
      specification: 'Distance: 1-5 cm\nTime: < 1 second\nMemory: 32 groups',
      features: ['Instant 1-second touchless reading', 'Color-coded fever alert'],
      tags: ['health', 'thermometer', 'medical'],
      price: 49.99,
      discountPrice: 39.99,
      stock: 45,
      sku: 'HLT-THM-004',
      variants: { sizes: ['One Size'], colors: ['White'] },
      images: [
        { url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=800&auto=format&fit=crop&q=80', public_id: '' },
      ],
      status: 'active',
      isFeatured: true,
    },
    {
      title: 'Aura Glass Pour-Over Coffee Maker Set',
      slug: 'aura-glass-pour-over-coffee-maker',
      category: homeCat._id,
      shortDescription: 'Handblown borosilicate glass carafe with stainless steel reusable micro-filter.',
      description: 'Extract the full richness of specialty beans with natural polished wooden collar.',
      specification: 'Capacity: 800ml (6 cups)\nMaterial: Borosilicate Glass & Real Wood',
      features: ['No paper filters required', 'Heat-resistant non-porous glass'],
      tags: ['coffee', 'kitchen', 'home'],
      price: 54.99,
      discountPrice: 44.99,
      stock: 18,
      sku: 'HOM-COF-005',
      variants: { sizes: ['800ml'], colors: ['Natural Wood'] },
      images: [
        { url: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800&auto=format&fit=crop&q=80', public_id: '' },
      ],
      status: 'active',
      isFeatured: false,
    },
    {
      title: 'Ergonomic Memory Foam Lumbar Support Pillow',
      slug: 'ergonomic-memory-foam-lumbar-pillow',
      category: homeCat._id,
      shortDescription: 'Contoured orthopedic back cushion for office chairs, car seats, and gaming chairs.',
      description: 'Relieve spinal pressure and improve posture with high-density memory foam.',
      specification: 'Core: 100% High-Density Memory Foam\nDimensions: 40 x 35 x 12 cm',
      features: ['Orthopedic contour', 'Dual adjustable security straps'],
      tags: ['home', 'office', 'ergonomic'],
      price: 39.99,
      discountPrice: null,
      stock: 30,
      sku: 'HOM-LMB-006',
      variants: { sizes: ['Standard'], colors: ['Charcoal Black', 'Navy'] },
      images: [
        { url: 'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=800&auto=format&fit=crop&q=80', public_id: '' },
      ],
      status: 'active',
      isFeatured: false,
    },
  ];

  for (const prod of sampleProducts) {
    const exists = await Product.findOne({ slug: prod.slug });
    if (!exists) {
      await Product.create(prod);
      console.log(`✓ Seeded demo product: ${prod.title}`);
    }
  }

  await mongoose.disconnect();
  console.log('\nDemo catalog seeding completed successfully!');
  process.exit(0);
}

seedDemo().catch((err) => {
  console.error('Demo seeding failed:', err);
  process.exit(1);
});
