// src/controllers/settingController.js
import Setting from '../models/Setting.js';
import { asyncHandler } from '../middleware/error.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../utils/cloudinaryUpload.js';

// Helper to safely parse strings or objects
const parseField = (val, fallback) => {
  if (val === undefined || val === null) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
};

export const getSettings = asyncHandler(async (req, res) => {
  let setting = await Setting.findOne().lean();
  if (!setting) {
    setting = await Setting.create({
      storeName: 'Storly',
      tagline: 'Shop the Smart Way Anytime, Anywhere',
      phone: '+1 (800) 123-4567',
      email: 'support@storly.com',
      address: '789 Commerce St, New York, NY 10001',
      website: 'https://storly.com',
      hero: {
        offerBadge: 'Exclusive offer',
        discountPill: '25% OFF',
        headline: 'Shop the Smart Way Anytime, Anywhere',
        subtext: 'Discover curated high-quality products at unbeatable prices. Fast Cash on Delivery right to your doorstep.',
        buttonText: 'Shop Now',
        buttonLink: '/shop',
        starburstText: 'Hot Deal',
      },
      deliveryText: 'Estimated delivery 5–7 business days',
    });
  }
  res.json({ success: true, data: setting });
});

export const updateSettings = asyncHandler(async (req, res) => {
  let setting = await Setting.findOne();
  if (!setting) setting = new Setting();

  const body = req.body;
  const fields = ['storeName', 'tagline', 'phone', 'email', 'address', 'website', 'deliveryText'];
  fields.forEach((f) => {
    if (body[f] !== undefined) setting[f] = body[f];
  });

  if (body.socialLinks !== undefined) {
    setting.socialLinks = parseField(body.socialLinks, setting.socialLinks);
  }

  if (body.hero !== undefined) {
    const updatedHero = parseField(body.hero, {});
    setting.hero = { ...(setting.hero?.toObject?.() || setting.hero), ...updatedHero };
    setting.markModified('hero');
  }

  if (body.trustBar !== undefined) {
    setting.trustBar = parseField(body.trustBar, setting.trustBar);
  }

  // Handle Logo upload or explicit removal
  if (req.files?.logo?.[0]) {
    if (setting.logo?.public_id) await deleteFromCloudinary(setting.logo.public_id);
    setting.logo = await uploadToCloudinary(req.files.logo[0].buffer, 'storly/settings');
    setting.markModified('logo');
  } else if (body.logo !== undefined && typeof body.logo === 'string') {
    if (body.logo === '' && setting.logo?.public_id) {
      await deleteFromCloudinary(setting.logo.public_id);
    }
    setting.logo = body.logo;
    setting.markModified('logo');
  }

  // Handle Hero image upload or explicit removal
  if (req.files?.heroImage?.[0]) {
    if (setting.hero?.image?.public_id) await deleteFromCloudinary(setting.hero.image.public_id);
    const uploadedHeroImg = await uploadToCloudinary(req.files.heroImage[0].buffer, 'storly/settings');
    setting.hero = setting.hero || {};
    setting.hero.image = uploadedHeroImg;
    setting.markModified('hero');
  } else if (body.heroImage !== undefined && typeof body.heroImage === 'string') {
    if (body.heroImage === '' && setting.hero?.image?.public_id) {
      await deleteFromCloudinary(setting.hero.image.public_id);
    }
    setting.hero = setting.hero || {};
    setting.hero.image = body.heroImage;
    setting.markModified('hero');
  }

  await setting.save();
  res.json({ success: true, data: setting, message: 'Settings updated successfully' });
});
