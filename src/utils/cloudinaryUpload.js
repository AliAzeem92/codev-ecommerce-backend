// src/utils/cloudinaryUpload.js — upload buffer to Cloudinary via upload_stream
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import streamifier from 'streamifier';
import cloudinary from '../config/cloudinary.js';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

let loggedCloudinaryNotice = false;

function detectImageExtension(buffer) {
  if (!buffer || buffer.length < 4) return 'png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return 'png';
}

/**
 * Upload a buffer to Cloudinary with local static-file fallback in development.
 * @param {Buffer} buffer
 * @param {string} folder
 * @returns {Promise<{url: string, public_id: string}>}
 */
export function uploadToCloudinary(buffer, folder = 'storly') {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error) {
          const isProd = env.nodeEnv === 'production' || Boolean(process.env.VERCEL);
          // In development, if Cloudinary credentials lack upload permissions (403), store locally in /uploads
          if (!isProd && (error.http_code === 403 || error.message?.includes('403'))) {
            if (!loggedCloudinaryNotice) {
              loggedCloudinaryNotice = true;
              console.warn('\n============================================================');
              console.warn('⚠️ [CLOUDINARY DEV NOTICE]');
              console.warn('   Cloudinary rejected upload with HTTP 403 (restricted API key permissions in Cloudinary Console).');
              console.warn('   Saving uploaded images locally under server/uploads/ for fast dev serving.');
              console.warn('============================================================\n');
            }

            try {
              const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '');
              const targetDir = path.join(UPLOADS_ROOT, safeFolder);
              fs.mkdirSync(targetDir, { recursive: true });

              const ext = detectImageExtension(buffer);
              const filename = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${ext}`;
              const filePath = path.join(targetDir, filename);
              fs.writeFileSync(filePath, buffer);

              const relPath = `${safeFolder}/${filename}`.replace(/\\/g, '/');
              return resolve({
                url: `/uploads/${relPath}`,
                public_id: `local_uploads:${relPath}`,
              });
            } catch (fsErr) {
              return reject(fsErr);
            }
          }

          return reject(error);
        }

        resolve({ url: result.secure_url, public_id: result.public_id });
      }
    );

    streamifier.createReadStream(buffer).pipe(stream);
  });
}

export async function deleteFromCloudinary(public_id) {
  if (!public_id || public_id.startsWith('dev_fallback_') || public_id.startsWith('sample_')) return;

  if (public_id.startsWith('local_uploads:')) {
    try {
      const relPath = public_id.replace('local_uploads:', '');
      const fullPath = path.resolve(UPLOADS_ROOT, relPath);
      if (fullPath.startsWith(UPLOADS_ROOT) && fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    } catch (err) {
      console.warn(`Failed to delete local upload ${public_id}:`, err.message);
    }
    return;
  }

  try {
    await cloudinary.uploader.destroy(public_id);
  } catch (err) {
    console.warn(`Failed to destroy Cloudinary image ${public_id}:`, err.message);
  }
}
