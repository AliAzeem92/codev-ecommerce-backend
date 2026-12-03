// src/models/Setting.js — single-document store configuration
import mongoose from 'mongoose';

const settingSchema = new mongoose.Schema(
  {
    storeName: { type: String, default: 'Storly' },
    logo: { type: mongoose.Schema.Types.Mixed, default: '' },
    tagline: { type: String, default: 'Shop the Smart Way Anytime, Anywhere' },
    phone: { type: String, default: '+1 (800) 123-4567' },
    email: { type: String, default: 'support@storly.com' },
    address: { type: String, default: '789 Commerce St, New York, NY 10001' },
    website: { type: String, default: 'https://storly.com' },
    socialLinks: {
      facebook: { type: String, default: '' },
      instagram: { type: String, default: '' },
      twitter: { type: String, default: '' },
      youtube: { type: String, default: '' },
    },
    hero: {
      offerBadge: { type: String, default: 'Exclusive offer' },
      discountPill: { type: String, default: '25% OFF' },
      headline: { type: String, default: 'Shop the Smart Way Anytime, Anywhere' },
      subtext: { type: String, default: 'Discover thousands of products at unbeatable prices. Fast Cash on Delivery right to your doorstep.' },
      buttonText: { type: String, default: 'Shop Now' },
      buttonLink: { type: String, default: '/shop' },
      starburstText: { type: String, default: 'Hot Deal' },
      image: { type: mongoose.Schema.Types.Mixed, default: '' },
    },
    trustBar: [
      {
        title: { type: String, default: '' },
        subtitle: { type: String, default: '' },
      },
    ],
    deliveryText: { type: String, default: 'Estimated delivery 5–7 business days' },
  },
  { timestamps: true }
);

export default mongoose.model('Setting', settingSchema);
