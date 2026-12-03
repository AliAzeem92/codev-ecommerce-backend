# Storly Server — Backend API

Production-ready Node.js & Express REST API for **Storly**, an exclusive Cash on Delivery (COD) single-vendor e-commerce store with guest checkouts and an Admin CMS.

---

## Architecture & Tech Stack

- **Runtime:** Node.js (ES Modules, Node 20+)
- **Framework:** Express 4 with security middleware (`helmet`, `cors`, `express-mongo-sanitize`, `express-rate-limit`)
- **Database:** MongoDB with Mongoose ODM (MongoDB Atlas)
- **Authentication:** JWT in `httpOnly` secure cookies with `sameSite: "lax"` (proxied via client for same-origin reliability)
- **File Uploads:** Multer memory storage + Cloudinary API streaming (strictly capped at 4MB)
- **Transactional Emails:** Nodemailer (SMTP) with 10-second serverless timeouts
- **Deployment Target:** Vercel Serverless Function (`api/index.js`)

---

## Directory Structure

```
server/
├── api/
│   └── index.js             # Vercel serverless entry point (exports app, caches DB)
├── scripts/
│   ├── cleanTestData.js     # One-off database cleanup for test records
│   ├── testEndpoints.js     # Integration test suite (refuses to run in production)
│   └── verifyPhase5.js      # Phase 5 live verification suite (refuses to run in production)
├── src/
│   ├── app.js               # Express app definition, CORS, rate limits, root index
│   ├── server.js            # Local HTTP server runner (port 5000)
│   ├── config/              # db.js, cloudinary.js, mailer.js, env.js
│   ├── controllers/         # auth, product, category, order, contact, setting
│   ├── middleware/          # auth, admin, upload (4MB), validate, error
│   ├── models/              # User, Product, Category, Order, Message, Setting
│   ├── routes/              # auth, products, categories, orders, contact, settings
│   ├── seed/                # seedAdmin.js (clean start), seedDemo.js (sample catalog)
│   ├── services/            # emailService.js
│   ├── templates/           # HTML email templates
│   └── utils/               # generateOrderNumber.js, cloudinaryUpload.js
├── .env.example
├── .gitignore
├── .vercelignore
├── package.json
├── vercel.json
└── README.md
```

---

## Environment Variables

| Variable | Description | Example Value | Production (Vercel) |
| :--- | :--- | :--- | :--- |
| `PORT` | Local server port | `5000` | Optional (auto-set by Vercel) |
| `NODE_ENV` | Runtime environment | `production` | **Required** (`production`) |
| `MONGODB_URI` | MongoDB Atlas cluster connection URI | `mongodb+srv://user:pass@cluster.mongodb.net/storly?retryWrites=true&w=majority` | **Required** |
| `JWT_SECRET` | Secret key for signing JWTs (must be >= 32 chars) | `super_secret_jwt_key_storly_ecommerce_2026_secure` | **Required** |
| `JWT_EXPIRES_IN` | Token expiration duration | `7d` | Optional (default: `7d`) |
| `CLIENT_URL` | Public URL of the frontend client | `https://your-store.vercel.app` | **Required** |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud account name | `your_cloud_name` | **Required** |
| `CLOUDINARY_API_KEY` | Cloudinary API Key | `123456789012345` | **Required** |
| `CLOUDINARY_API_SECRET` | Cloudinary API Secret | `abcdefghijklmnopqrstuvwx` | **Required** |
| `SMTP_HOST` | Transactional SMTP server hostname | `smtp.gmail.com` or `smtp.sendgrid.net` | **Required** |
| `SMTP_PORT` | SMTP port | `587` | **Required** |
| `SMTP_USER` | SMTP username or email | `support@storly.com` | **Required** |
| `SMTP_PASS` | SMTP password or Google App Password | `abcd efgh ijkl mnop` | **Required** |
| `EMAIL_FROM` | Sender display name and email address | `"Storly Store <support@storly.com>"` | **Required** |
| `ADMIN_EMAIL` | Default administrator login email | `admin@storly.com` | **Required** |
| `ADMIN_PASSWORD` | Default administrator password | `Admin@123456` | **Required** |
| `ADMIN_NAME` | Administrator full name | `Admin` | Optional (default: `Admin`) |

---

## Local Development & Seeding

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env` and fill in your real credentials:
```bash
cp .env.example .env
```

### 3. Run Admin Seeder
To initialize a **clean production store** (creates admin user & default settings only):
```bash
npm run seed
```

To seed **demo categories & sample products** for testing:
```bash
npm run seed:demo
```

### 4. Start Development Server
```bash
npm run dev
```
The server runs on `http://localhost:5000`.

---

## Deploying Server to Vercel

1. **Push to GitHub**: Push the repository to GitHub.
2. **Create New Project in Vercel**:
   - Import your GitHub repository.
   - Set **Root Directory** to `server`.
   - Leave build command blank (Vercel automatically detects Node serverless).
3. **Set Environment Variables in Vercel Dashboard**:
   - `NODE_ENV` = `production`
   - `MONGODB_URI` = your Atlas connection string
   - `JWT_SECRET` = minimum 32 character random string
   - `CLIENT_URL` = `https://YOUR-CLIENT-URL.vercel.app` (you can update this after deploying client)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`
4. **Deploy**: Click Deploy and copy your assigned production domain (e.g. `https://storly-server.vercel.app`).
5. **Whitelist Atlas IP**: Ensure `0.0.0.0/0` is allowed in MongoDB Atlas Network Access.

---

## Post-Deploy Verification & Troubleshooting

- **500 Error on Cold Start:** Verify that `MONGODB_URI` is correctly set in Vercel Environment Variables and that `0.0.0.0/0` is allowed in MongoDB Atlas.
- **Emails Failing / Slow:** Serverless execution enforces a 10-second SMTP socket timeout. If using Gmail, generate an **App Password** from your Google Account (Security → 2-Step Verification → App passwords).
- **Uploads Failing with 413:** Vercel limits request payload sizes to 4.5MB. Keep uploaded images under 4MB each.
- **CORS Issues:** Make sure `CLIENT_URL` in the server environment matches your deployed client URL without a trailing slash.
