import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { connectDB } from "./src/db/index.ts";
import {
  users,
  dealers,
  dealerDocuments,
  vehicles,
  wishlists,
  savedDealers,
  recentlyViewed,
  enquiries,
  bookings,
  promotions,
  payments,
  referrals,
  adminAuditLogs,
  savedRecords,
} from "./src/db/schema.ts";

import { ensureSeeded } from './src/db/seed.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  generateReferralCode,
  validateGstinFormat,
  decodeRtoRegistration,
  sanitizeCsvOrText,
} from './src/lib/security.ts';
import {
  attachOptionalAuth,
  requireAuth,
  requireRole,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { CURRENCY_MAP, PROMOTION_PACKAGES, convertFromInr } from './src/lib/currencies.ts';
import { generateAutoNexusReply } from './src/lib/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
// Helper: string id ya Mongo _id dono se document match karne ke liye
const byId = (id: string) =>
  /^[a-f\d]{24}$/i.test(id) ? { $or: [{ id }, { _id: id }] } : { id };

// 1. GET /api/vehicles?featured=true&limit=6&search=...
const vehicleFilter: Record<string, any> = {};
if (req.query.featured === "true") vehicleFilter.featured = true;
if (req.query.status) vehicleFilter.status = String(req.query.status);
if (req.query.dealerId) vehicleFilter.dealerId = String(req.query.dealerId);
if (req.query.minPrice || req.query.maxPrice) {
  vehicleFilter.price = {};
  if (req.query.minPrice) vehicleFilter.price.$gte = Number(req.query.minPrice);
  if (req.query.maxPrice) vehicleFilter.price.$lte = Number(req.query.maxPrice);
}
if (req.query.search) {
  const rx = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  vehicleFilter.$or = [{ brand: rx }, { make: rx }, { model: rx }];
}
const limit = Math.min(Number(req.query.limit) || 20, 100);
const vehicleRows = await vehicles.find(vehicleFilter).sort({ createdAt: -1 }).limit(limit).lean();

// 2. GET /api/dealers?verifiedOnly=true
const dealerFilter: Record<string, any> = {};
if (req.query.verifiedOnly === "true") dealerFilter.verified = true;
const dealerRows = await dealers.find(dealerFilter).sort({ createdAt: -1 }).lean();

// 3. POST /api/auth/register/customer (Sign Up)
const normalizedEmail = String(req.body.email || "").trim().toLowerCase();
const existingUser = await users.findOne({ email: normalizedEmail }).lean();
if (existingUser) {
  return res.status(409).json({ error: "Email already registered" });
}
const createdUser = (
  await users.create({
    ...req.body,
    email: normalizedEmail,
    passwordHash: await hashPassword(req.body.password),
    role: "customer",
  })
).toJSON();

// 4. POST /api/auth/login (Sign In)
const loginEmail = String(req.body.email || "").trim().toLowerCase();
const foundUser = await users.findOne({ email: loginEmail }).lean();
if (!foundUser || !(await verifyPassword(req.body.password, foundUser.passwordHash))) {
  return res.status(401).json({ error: "Invalid email or password" });
}
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  }),
);
app.use(express.json({ limit: '2mb' }));

// Global rate limiter designed for ~2,000 combined req/min headroom
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 2400,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
});
app.use('/api/', apiLimiter);

// Stricter rate limit for AI and auth write routes
const strictLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 45,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded for this action. Please wait a moment.' },
});

// Lightweight in-memory TTL cache for public catalog reads
const catalogCache = new Map<string, { expiresAt: number; data: unknown }>();
function getCached<T>(key: string): T | null {
  const entry = catalogCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    catalogCache.delete(key);
    return null;
  }
  return entry.data as T;
}
function setCached(key: string, data: unknown, ttlMs = 15000): void {
  if (catalogCache.size > 200) catalogCache.clear();
  catalogCache.set(key, { expiresAt: Date.now() + ttlMs, data });
}
function invalidateCatalogCache(): void {
  catalogCache.clear();
}

function setSessionCookie(res: express.Response, uid: string, role: string): void {
  const token = signSessionToken({ uid, role, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 });
  res.cookie('anx_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env['NODE_ENV'] === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function logAdminAction(
  adminUserId: number,
  action: string,
  targetType: string,
  targetId: string,
  details: Record<string, unknown>,
) {
  await db.insert(adminAuditLogs).values({
    adminUserId,
    action,
    targetType,
    targetId,
    details,
  });
}

// Health check (does not eagerly probe DB unless ?deep=1)
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'autoNexus', timestamp: new Date().toISOString() });
});

// Ensure demonstration dataset is lazily seeded on first API hit
app.use('/api', async (_req, _res, next) => {
  try {
    await ensureSeeded();
  } catch (err) {
    console.error('Lazy seed check error:', err);
  }
  next();
});

// ---------------- AUTH ROUTES ----------------

app.get('/api/auth/me', attachOptionalAuth, (req: AuthRequest, res) => {
  res.json({ user: req.authUser || null });
});

const customerRegisterSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email().max(160),
  phone: z.string().min(6).max(30),
  password: z.string().min(8).max(120),
  location: z.string().min(2).max(120),
  referralCode: z.string().max(40).optional(),
  language: z.string().max(8).optional(),
});

app.post('/api/auth/register/customer', strictLimiter, async (req, res) => {
  const parsed = customerRegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required customer fields accurately.' });
    return;
  }
  try {
    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const uid = `local-${crypto.randomUUID()}`;
    const refCode = generateReferralCode(parsed.data.fullName);

    let validReferrer: { id: number; referralCode: string } | null = null;
    if (parsed.data.referralCode?.trim()) {
      const code = parsed.data.referralCode.trim().toUpperCase();
      const found = await db
        .select({ id: users.id, referralCode: users.referralCode })
        .from(users)
        .where(eq(users.referralCode, code))
        .limit(1);
      if (found[0]) {
        validReferrer = found[0];
      }
    }

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        passwordHash: hashPassword(parsed.data.password),
        role: 'customer',
        fullName: sanitizeCsvOrText(parsed.data.fullName, 100),
        phone: sanitizeCsvOrText(parsed.data.phone, 30),
        location: sanitizeCsvOrText(parsed.data.location, 120),
        language: parsed.data.language || 'en',
        currency: 'INR',
        referralCode: refCode,
        referredBy: validReferrer?.referralCode || null,
        emailVerified: false,
      })
      .returning();

    if (validReferrer) {
      const rewardSetting = await db
        .select()
        .from(platformSettings)
        .where(eq(platformSettings.key, 'referral_reward_inr'))
        .limit(1);
      const amount = Number(rewardSetting[0]?.value?.['amountInr'] ?? 2500);
      await db.insert(referrals).values({
        referrerUserId: validReferrer.id,
        referredUserId: created.id,
        codeUsed: validReferrer.referralCode,
        rewardAmountInr: amount,
        status: 'pending',
      });
      await db.insert(notifications).values({
        userId: validReferrer.id,
        category: 'referral',
        title: 'New referral signed up',
        message: `${created.fullName} registered with your referral code. Reward stays pending until verified activity.`,
      });
    }

    await db.insert(notifications).values({
      userId: created.id,
      category: 'account',
      title: 'Welcome to autoNexus',
      message: 'Your customer account is active. Verify your email from your profile when SMTP is configured.',
    });

    setSessionCookie(res, created.uid, created.role);
    res.status(201).json({
      user: {
        id: created.id,
        uid: created.uid,
        email: created.email,
        role: created.role,
        fullName: created.fullName,
        phone: created.phone,
        location: created.location,
        language: created.language,
        currency: created.currency,
        referralCode: created.referralCode,
        status: created.status,
        isDemo: created.isDemo,
      },
      welcomeMessage: `Welcome back, ${created.fullName}!`,
    });
  } catch (err) {
    console.error('Customer registration error:', err);
    res.status(500).json({ error: 'Unable to complete registration. Please try again.' });
  }
});

const dealerRegisterSchema = z.object({
  companyName: z.string().min(2).max(160),
  ownerName: z.string().min(2).max(100),
  businessEmail: z.string().email().max(160),
  phone: z.string().min(6).max(30),
  password: z.string().min(8).max(120),
  gstin: z.string().min(10).max(20),
  businessAddress: z.string().min(5).max(240),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  bankName: z.string().max(100).optional(),
  bankAccountLast4: z.string().max(4).optional(),
  bankIfsc: z.string().max(20).optional(),
  documents: z
    .array(
      z.object({
        docType: z.enum(['gst_certificate', 'identity_proof', 'business_license']),
        fileName: z.string().min(1).max(160),
        fileSize: z.number().int().min(0).max(50000000),
        mimeType: z.string().max(100),
      }),
    )
    .optional(),
});

app.post('/api/auth/register/dealer', strictLimiter, async (req, res) => {
  const parsed = dealerRegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required dealership registration fields.' });
    return;
  }
  try {
    const email = parsed.data.businessEmail.trim().toLowerCase();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: 'A user or dealership with this email already exists.' });
      return;
    }

    const gstCheck = validateGstinFormat(parsed.data.gstin);
    const hasLiveGstApi = Boolean(process.env['GST_API_KEY'] && process.env['GST_API_URL']);
    const gstApiStatus = !gstCheck.valid
      ? 'invalid_format'
      : hasLiveGstApi
        ? 'pending_api_check'
        : 'unverified_api_pending';

    const uid = `dealer-${crypto.randomUUID()}`;
    const [createdUser] = await db
      .insert(users)
      .values({
        uid,
        email,
        passwordHash: hashPassword(parsed.data.password),
        role: 'dealer',
        fullName: sanitizeCsvOrText(parsed.data.ownerName, 100),
        phone: sanitizeCsvOrText(parsed.data.phone, 30),
        location: `${parsed.data.city}, ${parsed.data.state}`,
        language: 'en',
        currency: 'INR',
        referralCode: generateReferralCode(parsed.data.companyName),
        emailVerified: false,
      })
      .returning();

    // City coordinate lookup for initial map pin
    const cityCoords: Record<string, [number, number]> = {
      mumbai: [19.076, 72.8777],
      bengaluru: [12.9716, 77.5946],
      delhi: [28.6139, 77.209],
      gurugram: [28.4595, 77.0266],
      pune: [18.5204, 73.8567],
      hyderabad: [17.385, 78.4867],
      chennai: [13.0827, 80.2707],
      kolkata: [22.5726, 88.3639],
      ahmedabad: [23.0225, 72.5714],
    };
    const [lat, lng] = cityCoords[parsed.data.city.toLowerCase()] || [20.5937, 78.9629];

    // NEVER auto-verify dealer badge! Always starts as 'pending'.
    const [createdDealer] = await db
      .insert(dealers)
      .values({
        userId: createdUser.id,
        companyName: sanitizeCsvOrText(parsed.data.companyName, 160),
        ownerName: sanitizeCsvOrText(parsed.data.ownerName, 100),
        businessEmail: email,
        phone: sanitizeCsvOrText(parsed.data.phone, 30),
        gstin: gstCheck.normalized,
        gstinFormatValid: gstCheck.valid,
        gstinApiStatus: gstApiStatus,
        businessAddress: sanitizeCsvOrText(parsed.data.businessAddress, 240),
        city: sanitizeCsvOrText(parsed.data.city, 80),
        state: sanitizeCsvOrText(parsed.data.state, 80),
        lat,
        lng,
        verificationStatus: 'pending',
        bankName: sanitizeCsvOrText(parsed.data.bankName || '', 100),
        bankAccountLast4: sanitizeCsvOrText(parsed.data.bankAccountLast4 || '', 4),
        bankIfsc: sanitizeCsvOrText(parsed.data.bankIfsc || '', 20).toUpperCase(),
        isDemo: false,
      })
      .returning();

    if (parsed.data.documents && parsed.data.documents.length > 0) {
      await db.insert(dealerDocuments).values(
        parsed.data.documents.map((doc) => ({
          dealerId: createdDealer.id,
          docType: doc.docType,
          fileName: sanitizeCsvOrText(doc.fileName, 160),
          fileSize: doc.fileSize,
          mimeType: sanitizeCsvOrText(doc.mimeType, 100),
          status: 'submitted',
        })),
      );
    }

    await db.insert(notifications).values({
      userId: createdUser.id,
      category: 'verification',
      title: 'Dealer application submitted',
      message:
        'Your documents are queued for administrator review. Verified Dealer status is granted only after review approval.',
    });

    setSessionCookie(res, createdUser.uid, createdUser.role);
    res.status(201).json({
      user: {
        id: createdUser.id,
        uid: createdUser.uid,
        email: createdUser.email,
        role: createdUser.role,
        fullName: createdUser.fullName,
        phone: createdUser.phone,
        location: createdUser.location,
        language: createdUser.language,
        currency: createdUser.currency,
        referralCode: createdUser.referralCode,
        status: createdUser.status,
        isDemo: false,
        dealerId: createdDealer.id,
        dealerVerificationStatus: 'pending',
      },
      gstCheck,
      message: 'Application submitted. Awaiting administrator verification.',
    });
  } catch (err) {
    console.error('Dealer registration error:', err);
    res.status(500).json({ error: 'Unable to register dealership right now.' });
  }
});

app.post('/api/auth/login', strictLimiter, async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  try {
    const cleanEmail = String(email).trim().toLowerCase();
    const rows = await db.select().from(users).where(eq(users.email, cleanEmail)).limit(1);
    const u = rows[0];
    if (!u || !verifyPassword(String(password), u.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (u.status === 'suspended') {
      res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      return;
    }
    let dealerId: number | null = null;
    let dealerVerificationStatus: string | null = null;
    if (u.role === 'dealer') {
      const dRows = await db.select().from(dealers).where(eq(dealers.userId, u.id)).limit(1);
      dealerId = dRows[0]?.id ?? null;
      dealerVerificationStatus = dRows[0]?.verificationStatus ?? null;
    }
    setSessionCookie(res, u.uid, u.role);
    res.json({
      user: {
        id: u.id,
        uid: u.uid,
        email: u.email,
        role: u.role,
        fullName: u.fullName,
        phone: u.phone,
        location: u.location,
        language: u.language,
        currency: u.currency,
        referralCode: u.referralCode,
        status: u.status,
        isDemo: u.isDemo,
        dealerId,
        dealerVerificationStatus,
      },
      welcomeMessage: `Welcome back, ${u.fullName}!`,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in. Please try again.' });
  }
});

app.post('/api/auth/firebase', strictLimiter, async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Firebase authentication token.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    if (!email) {
      res.status(400).json({ error: 'Google account did not supply an email address.' });
      return;
    }
    const existingByUid = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
    let u = existingByUid[0];
    if (!u) {
      const existingByEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existingByEmail[0]) {
        const [updated] = await db
          .update(users)
          .set({ uid: decoded.uid, emailVerified: true })
          .where(eq(users.id, existingByEmail[0].id))
          .returning();
        u = updated;
      } else {
        const [created] = await db
          .insert(users)
          .values({
            uid: decoded.uid,
            email,
            role: 'customer',
            fullName: decoded.name || email.split('@')[0],
            referralCode: generateReferralCode(decoded.name || email),
            emailVerified: true,
          })
          .returning();
        u = created;
      }
    }
    if (u.status === 'suspended') {
      res.status(403).json({ error: 'Account suspended.' });
      return;
    }
    setSessionCookie(res, u.uid, u.role);
    res.json({
      user: {
        id: u.id,
        uid: u.uid,
        email: u.email,
        role: u.role,
        fullName: u.fullName,
        phone: u.phone,
        location: u.location,
        language: u.language,
        currency: u.currency,
        referralCode: u.referralCode,
        status: u.status,
        isDemo: u.isDemo,
      },
      welcomeMessage: `Welcome back, ${u.fullName}!`,
    });
  } catch (err) {
    console.error('Firebase token login failed:', err);
    res.status(401).json({ error: 'Invalid Google sign-in token.' });
  }
});

app.post('/api/auth/demo-login', strictLimiter, async (req, res) => {
  const map: Record<string, string> = {
    customer: 'demo-customer-1',
    dealer_verified: 'demo-dealer-verified-1',
    dealer_pending: 'demo-dealer-pending-1',
    admin: 'demo-admin-1',
  };
  const uid = map[String(req.body?.account || '')];
  if (!uid) {
    res.status(400).json({ error: 'Unknown demonstration account.' });
    return;
  }
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const u = rows[0];
    if (!u) {
      res.status(404).json({ error: 'Demo account unavailable.' });
      return;
    }
    let dealerId: number | null = null;
    let dealerVerificationStatus: string | null = null;
    if (u.role === 'dealer') {
      const dRows = await db.select().from(dealers).where(eq(dealers.userId, u.id)).limit(1);
      dealerId = dRows[0]?.id ?? null;
      dealerVerificationStatus = dRows[0]?.verificationStatus ?? null;
    }
    setSessionCookie(res, u.uid, u.role);
    res.json({
      user: {
        id: u.id,
        uid: u.uid,
        email: u.email,
        role: u.role,
        fullName: u.fullName,
        phone: u.phone,
        location: u.location,
        language: u.language,
        currency: u.currency,
        referralCode: u.referralCode,
        status: u.status,
        isDemo: u.isDemo,
        dealerId,
        dealerVerificationStatus,
      },
      welcomeMessage: `Welcome back, ${u.fullName}!`,
    });
  } catch (err) {
    console.error('Demo login failed:', err);
    res.status(500).json({ error: 'Could not load demonstration account.' });
  }
});

app.post('/api/auth/forgot-password', strictLimiter, (req, res) => {
  const email = String(req.body?.email || '').trim();
  if (!email.includes('@')) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  const hasSmtp = Boolean(process.env['SMTP_HOST']);
  res.json({
    ok: true,
    emailDispatchConfigured: hasSmtp,
    message: hasSmtp
      ? 'If an account matches this email, a password reset link has been queued.'
      : 'Password reset email delivery requires SMTP credentials to be configured. For demonstration accounts, use the quick role sign-in options.',
  });
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie('anx_session', { path: '/' });
  res.json({ ok: true });
});

app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    fullName: z.string().min(2).max(100).optional(),
    phone: z.string().max(30).optional(),
    location: z.string().max(120).optional(),
    language: z.enum(['en', 'zh', 'hi', 'es', 'ar', 'fr', 'bn', 'pt', 'ru', 'ur']).optional(),
    currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'JPY']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile update payload.' });
    return;
  }
  try {
    const [updated] = await db
      .update(users)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(users.id, req.authUser!.id))
      .returning();
    res.json({
      user: {
        ...req.authUser!,
        fullName: updated.fullName,
        phone: updated.phone,
        location: updated.location,
        language: updated.language,
        currency: updated.currency,
      },
    });
  } catch (err) {
    console.error('Profile update failed:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// ---------------- VEHICLES & MARKETPLACE ----------------

app.get('/api/vehicles/filters', async (_req, res) => {
  const cached = getCached('vehicle_filters');
  if (cached) {
    res.json(cached);
    return;
  }
  try {
    const rows = await db
      .select({
        manufacturer: vehicles.manufacturer,
        bodyType: vehicles.bodyType,
        fuelType: vehicles.fuelType,
        transmission: vehicles.transmission,
        city: vehicles.city,
        dealerId: vehicles.dealerId,
      })
      .from(vehicles);
    const dealerRows = await db
      .select({ id: dealers.id, companyName: dealers.companyName, verificationStatus: dealers.verificationStatus })
      .from(dealers)
      .where(eq(dealers.verificationStatus, 'approved'));

    const payload = {
      manufacturers: Array.from(new Set(rows.map((r) => r.manufacturer))).sort(),
      bodyTypes: Array.from(new Set(rows.map((r) => r.bodyType))).sort(),
      fuelTypes: Array.from(new Set(rows.map((r) => r.fuelType))).sort(),
      transmissions: Array.from(new Set(rows.map((r) => r.transmission))).sort(),
      cities: Array.from(new Set(rows.map((r) => r.city))).sort(),
      dealers: dealerRows,
    };
    setCached('vehicle_filters', payload, 30000);
    res.json(payload);
  } catch (err) {
    console.error('Filters error:', err);
    res.status(500).json({ error: 'Failed to load marketplace filters.' });
  }
});

app.get('/api/vehicles', async (req, res) => {
  try {
    const q = String(req.query['q'] || '').trim();
    const manufacturer = String(req.query['manufacturer'] || '').trim();
    const fuelType = String(req.query['fuelType'] || '').trim();
    const transmission = String(req.query['transmission'] || '').trim();
    const bodyType = String(req.query['bodyType'] || '').trim();
    const condition = String(req.query['condition'] || '').trim();
    const city = String(req.query['city'] || '').trim();
    const dealerId = req.query['dealerId'] ? Number(req.query['dealerId']) : undefined;
    const minPrice = req.query['minPrice'] ? Number(req.query['minPrice']) : undefined;
    const maxPrice = req.query['maxPrice'] ? Number(req.query['maxPrice']) : undefined;
    const seats = req.query['seats'] ? Number(req.query['seats']) : undefined;
    const year = req.query['year'] ? Number(req.query['year']) : undefined;
    const availableOnly = req.query['availableOnly'] === 'true';
    const featuredOnly = req.query['featured'] === 'true';
    const sort = String(req.query['sort'] || 'sponsored');
    const userLat = req.query['lat'] ? Number(req.query['lat']) : undefined;
    const userLng = req.query['lng'] ? Number(req.query['lng']) : undefined;
    const limit = Math.min(Math.max(Number(req.query['limit'] || 50), 1), 100);
    const offset = Math.max(Number(req.query['offset'] || 0), 0);

    const conditions = [];
    if (q) {
      const like = `%${q}%`;
      conditions.push(
        or(
          ilike(vehicles.manufacturer, like),
          ilike(vehicles.model, like),
          ilike(vehicles.variant, like),
          ilike(vehicles.city, like),
          ilike(vehicles.bodyType, like),
        ),
      );
    }
    if (manufacturer) conditions.push(eq(vehicles.manufacturer, manufacturer));
    if (fuelType) conditions.push(eq(vehicles.fuelType, fuelType));
    if (transmission) conditions.push(eq(vehicles.transmission, transmission));
    if (bodyType) conditions.push(eq(vehicles.bodyType, bodyType));
    if (condition === 'new' || condition === 'used') conditions.push(eq(vehicles.condition, condition));
    if (city) conditions.push(eq(vehicles.city, city));
    if (dealerId && !Number.isNaN(dealerId)) conditions.push(eq(vehicles.dealerId, dealerId));
    if (minPrice !== undefined && !Number.isNaN(minPrice)) conditions.push(gte(vehicles.exShowroomPriceInr, minPrice));
    if (maxPrice !== undefined && !Number.isNaN(maxPrice)) conditions.push(lte(vehicles.exShowroomPriceInr, maxPrice));
    if (seats && !Number.isNaN(seats)) conditions.push(eq(vehicles.seatingCapacity, seats));
    if (year && !Number.isNaN(year)) conditions.push(eq(vehicles.mfgYear, year));
    if (availableOnly) conditions.push(eq(vehicles.stockStatus, 'available'));
    if (featuredOnly) conditions.push(or(eq(vehicles.isFeatured, true), eq(vehicles.isSponsored, true)));

    let orderExpr;
    if (sort === 'price_asc') orderExpr = [asc(vehicles.exShowroomPriceInr)];
    else if (sort === 'price_desc') orderExpr = [desc(vehicles.exShowroomPriceInr)];
    else if (sort === 'newest') orderExpr = [desc(vehicles.createdAt)];
    else if (sort === 'popular') orderExpr = [desc(vehicles.viewsCount)];
    else orderExpr = [desc(vehicles.isSponsored), desc(vehicles.isFeatured), desc(vehicles.viewsCount)];

    const rows = await db
      .select({
        vehicle: vehicles,
        dealer: {
          id: dealers.id,
          companyName: dealers.companyName,
          city: dealers.city,
          state: dealers.state,
          lat: dealers.lat,
          lng: dealers.lng,
          verificationStatus: dealers.verificationStatus,
          rating: dealers.rating,
          isDemo: dealers.isDemo,
        },
      })
      .from(vehicles)
      .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(...orderExpr)
      .limit(limit)
      .offset(offset);

    const mapped = rows.map(({ vehicle, dealer }) => {
      const distanceKm =
        userLat !== undefined &&
        userLng !== undefined &&
        !Number.isNaN(userLat) &&
        !Number.isNaN(userLng)
          ? Number(haversineKm(userLat, userLng, dealer.lat, dealer.lng).toFixed(1))
          : null;
      return { ...vehicle, dealer, distanceKm };
    });

    if (sort === 'distance' && userLat !== undefined && userLng !== undefined) {
      mapped.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    }

    res.json({ vehicles: mapped, total: mapped.length });
  } catch (err) {
    console.error('Vehicles search error:', err);
    res.status(500).json({ error: 'Unable to load vehicle listings.' });
  }
});

app.get('/api/vehicles/:id', attachOptionalAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params['id']);
  if (!id || Number.isNaN(id)) {
    res.status(400).json({ error: 'Invalid vehicle id.' });
    return;
  }
  try {
    const rows = await db
      .select({ vehicle: vehicles, dealer: dealers })
      .from(vehicles)
      .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(eq(vehicles.id, id))
      .limit(1);
    if (!rows[0]) {
      res.status(404).json({ error: 'Vehicle not found.' });
      return;
    }

    const { vehicle, dealer } = rows[0];
    // Increment views asynchronously (safe atomic update)
    await db
      .update(vehicles)
      .set({ viewsCount: sql`${vehicles.viewsCount} + 1` })
      .where(eq(vehicles.id, id));

    if (vehicle.isSponsored) {
      await db
        .update(promotions)
        .set({ clicks: sql`${promotions.clicks} + 1` })
        .where(and(eq(promotions.vehicleId, id), eq(promotions.status, 'active')));
    }

    if (req.authUser) {
      await db
        .insert(recentlyViewed)
        .values({ userId: req.authUser.id, vehicleId: id, viewedAt: new Date() })
        .onConflictDoUpdate({
          target: [recentlyViewed.userId, recentlyViewed.vehicleId],
          set: { viewedAt: new Date() },
        });
    }

    // Other dealerships stocking the same manufacturer/model
    const otherStock = await db
      .select({
        id: vehicles.id,
        variant: vehicles.variant,
        exShowroomPriceInr: vehicles.exShowroomPriceInr,
        stockQuantity: vehicles.stockQuantity,
        stockStatus: vehicles.stockStatus,
        updatedAt: vehicles.updatedAt,
        dealerId: dealers.id,
        dealerName: dealers.companyName,
        city: dealers.city,
        verificationStatus: dealers.verificationStatus,
      })
      .from(vehicles)
      .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(and(eq(vehicles.manufacturer, vehicle.manufacturer), eq(vehicles.model, vehicle.model)));

    res.json({
      vehicle: { ...vehicle, viewsCount: vehicle.viewsCount + 1 },
      dealer: {
        id: dealer.id,
        companyName: dealer.companyName,
        ownerName: dealer.ownerName,
        businessAddress: dealer.businessAddress,
        city: dealer.city,
        state: dealer.state,
        phone: dealer.phone,
        hours: dealer.hours,
        lat: dealer.lat,
        lng: dealer.lng,
        verificationStatus: dealer.verificationStatus,
        rating: dealer.rating,
        reviewCount: dealer.reviewCount,
        isDemo: dealer.isDemo,
      },
      dealerStock: otherStock,
    });
  } catch (err) {
    console.error('Vehicle detail error:', err);
    res.status(500).json({ error: 'Unable to load vehicle details.' });
  }
});

// ---------------- DEALERS (PUBLIC) ----------------

app.get('/api/dealers', async (req, res) => {
  try {
    const city = String(req.query['city'] || '').trim();
    const q = String(req.query['q'] || '').trim();
    const verifiedOnly = req.query['verifiedOnly'] === 'true';
    const userLat = req.query['lat'] ? Number(req.query['lat']) : undefined;
    const userLng = req.query['lng'] ? Number(req.query['lng']) : undefined;

    const conditions = [];
    if (city) conditions.push(eq(dealers.city, city));
    if (verifiedOnly) conditions.push(eq(dealers.verificationStatus, 'approved'));
    if (q) {
      const like = `%${q}%`;
      conditions.push(or(ilike(dealers.companyName, like), ilike(dealers.city, like), ilike(dealers.state, like)));
    }

    const rows = await db
      .select()
      .from(dealers)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(dealers.isFeaturedDealer), desc(dealers.rating));

    const counts = await db
      .select({
        dealerId: vehicles.dealerId,
        count: sql<number>`count(*)::int`,
        availableStock: sql<number>`coalesce(sum(${vehicles.stockQuantity}), 0)::int`,
      })
      .from(vehicles)
      .groupBy(vehicles.dealerId);
    const countMap = new Map(counts.map((c) => [c.dealerId, c]));

    const result = rows.map((d) => ({
      id: d.id,
      companyName: d.companyName,
      city: d.city,
      state: d.state,
      businessAddress: d.businessAddress,
      phone: d.phone,
      hours: d.hours,
      description: d.description,
      lat: d.lat,
      lng: d.lng,
      verificationStatus: d.verificationStatus,
      isFeaturedDealer: d.isFeaturedDealer,
      rating: d.rating,
      reviewCount: d.reviewCount,
      isDemo: d.isDemo,
      listingCount: countMap.get(d.id)?.count || 0,
      availableStock: countMap.get(d.id)?.availableStock || 0,
      distanceKm:
        userLat !== undefined && userLng !== undefined && !Number.isNaN(userLat) && !Number.isNaN(userLng)
          ? Number(haversineKm(userLat, userLng, d.lat, d.lng).toFixed(1))
          : null,
    }));

    if (userLat !== undefined && userLng !== undefined && !Number.isNaN(userLat)) {
      result.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    }

    res.json({ dealers: result });
  } catch (err) {
    console.error('Dealers list error:', err);
    res.status(500).json({ error: 'Failed to load dealerships.' });
  }
});

app.get('/api/dealers/:id', async (req, res) => {
  const id = Number(req.params['id']);
  if (!id || Number.isNaN(id)) {
    res.status(400).json({ error: 'Invalid dealership id.' });
    return;
  }
  try {
    const dRows = await db.select().from(dealers).where(eq(dealers.id, id)).limit(1);
    const d = dRows[0];
    if (!d) {
      res.status(404).json({ error: 'Dealership not found.' });
      return;
    }
    const stock = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.dealerId, id))
      .orderBy(desc(vehicles.isSponsored), desc(vehicles.updatedAt));
    const reviewRows = await db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        createdAt: reviews.createdAt,
        authorName: users.fullName,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.userId, users.id))
      .where(eq(reviews.dealerId, id))
      .orderBy(desc(reviews.createdAt));

    res.json({
      dealer: {
        id: d.id,
        companyName: d.companyName,
        ownerName: d.ownerName,
        businessAddress: d.businessAddress,
        city: d.city,
        state: d.state,
        phone: d.phone,
        hours: d.hours,
        description: d.description,
        lat: d.lat,
        lng: d.lng,
        verificationStatus: d.verificationStatus,
        gstinFormatValid: d.gstinFormatValid,
        rating: d.rating,
        reviewCount: d.reviewCount,
        isDemo: d.isDemo,
      },
      vehicles: stock,
      reviews: reviewRows,
    });
  } catch (err) {
    console.error('Dealer detail error:', err);
    res.status(500).json({ error: 'Failed to load dealership details.' });
  }
});

app.post('/api/dealers/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
  const dealerId = Number(req.params['id']);
  const parsed = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().min(5).max(800) }).safeParse(req.body);
  if (!parsed.success || !dealerId) {
    res.status(400).json({ error: 'Please provide a rating (1–5) and a brief review.' });
    return;
  }
  try {
    await db.insert(reviews).values({
      dealerId,
      userId: req.authUser!.id,
      rating: parsed.data.rating,
      comment: sanitizeCsvOrText(parsed.data.comment, 800),
    });
    const all = await db.select({ rating: reviews.rating }).from(reviews).where(eq(reviews.dealerId, dealerId));
    const avg = all.reduce((acc, r) => acc + r.rating, 0) / Math.max(all.length, 1);
    await db
      .update(dealers)
      .set({ rating: Number(avg.toFixed(1)), reviewCount: all.length })
      .where(eq(dealers.id, dealerId));
    res.status(201).json({ ok: true });
  } catch (err) {
    console.error('Review post error:', err);
    res.status(500).json({ error: 'Unable to submit review.' });
  }
});

// ---------------- CUSTOMER ACTIONS ----------------

app.get('/api/customer/dashboard', requireAuth, async (req: AuthRequest, res) => {
  const uid = req.authUser!.id;
  try {
    const [wishlistRows, savedDealerRows, recentRows, enquiryRows, bookingRows, notifRows, referralRows, paymentRows, rewardSetting] =
      await Promise.all([
        db
          .select({ vehicle: vehicles, dealerName: dealers.companyName, verificationStatus: dealers.verificationStatus })
          .from(wishlists)
          .innerJoin(vehicles, eq(wishlists.vehicleId, vehicles.id))
          .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
          .where(eq(wishlists.userId, uid))
          .orderBy(desc(wishlists.createdAt)),
        db
          .select({ dealer: dealers })
          .from(savedDealers)
          .innerJoin(dealers, eq(savedDealers.dealerId, dealers.id))
          .where(eq(savedDealers.userId, uid)),
        db
          .select({ vehicle: vehicles, viewedAt: recentlyViewed.viewedAt })
          .from(recentlyViewed)
          .innerJoin(vehicles, eq(recentlyViewed.vehicleId, vehicles.id))
          .where(eq(recentlyViewed.userId, uid))
          .orderBy(desc(recentlyViewed.viewedAt))
          .limit(8),
        db
          .select({
            enquiry: enquiries,
            manufacturer: vehicles.manufacturer,
            model: vehicles.model,
            variant: vehicles.variant,
            dealerName: dealers.companyName,
          })
          .from(enquiries)
          .innerJoin(vehicles, eq(enquiries.vehicleId, vehicles.id))
          .innerJoin(dealers, eq(enquiries.dealerId, dealers.id))
          .where(eq(enquiries.userId, uid))
          .orderBy(desc(enquiries.createdAt)),
        db
          .select({
            booking: bookings,
            manufacturer: vehicles.manufacturer,
            model: vehicles.model,
            dealerName: dealers.companyName,
          })
          .from(bookings)
          .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
          .innerJoin(dealers, eq(bookings.dealerId, dealers.id))
          .where(eq(bookings.userId, uid))
          .orderBy(desc(bookings.createdAt)),
        db.select().from(notifications).where(eq(notifications.userId, uid)).orderBy(desc(notifications.createdAt)).limit(30),
        db
          .select({
            referral: referrals,
            referredName: users.fullName,
          })
          .from(referrals)
          .innerJoin(users, eq(referrals.referredUserId, users.id))
          .where(eq(referrals.referrerUserId, uid))
          .orderBy(desc(referrals.createdAt)),
        db.select().from(payments).where(eq(payments.userId, uid)).orderBy(desc(payments.createdAt)),
        db.select().from(platformSettings).where(eq(platformSettings.key, 'referral_reward_inr')).limit(1),
      ]);

    res.json({
      wishlist: wishlistRows.map((r) => ({ ...r.vehicle, dealerName: r.dealerName, verificationStatus: r.verificationStatus })),
      savedDealers: savedDealerRows.map((r) => ({
        id: r.dealer.id,
        companyName: r.dealer.companyName,
        city: r.dealer.city,
        state: r.dealer.state,
        verificationStatus: r.dealer.verificationStatus,
        rating: r.dealer.rating,
      })),
      recentlyViewed: recentRows.map((r) => ({ ...r.vehicle, viewedAt: r.viewedAt })),
      enquiries: enquiryRows.map((r) => ({
        ...r.enquiry,
        vehicleLabel: `${r.manufacturer} ${r.model} ${r.variant}`,
        dealerName: r.dealerName,
      })),
      bookings: bookingRows.map((r) => ({
        ...r.booking,
        vehicleLabel: `${r.manufacturer} ${r.model}`,
        dealerName: r.dealerName,
      })),
      notifications: notifRows,
      referrals: referralRows.map((r) => ({ ...r.referral, referredName: r.referredName })),
      referralRewardInr: Number(rewardSetting[0]?.value?.['amountInr'] ?? 2500),
      payments: paymentRows,
    });
  } catch (err) {
    console.error('Customer dashboard error:', err);
    res.status(500).json({ error: 'Unable to load dashboard data.' });
  }
});

app.post('/api/wishlist/toggle', requireAuth, async (req: AuthRequest, res) => {
  const vehicleId = Number(req.body?.vehicleId);
  if (!vehicleId || Number.isNaN(vehicleId)) {
    res.status(400).json({ error: 'Invalid vehicle id.' });
    return;
  }
  try {
    const existing = await db
      .select()
      .from(wishlists)
      .where(and(eq(wishlists.userId, req.authUser!.id), eq(wishlists.vehicleId, vehicleId)))
      .limit(1);
    if (existing[0]) {
      await db.delete(wishlists).where(eq(wishlists.id, existing[0].id));
      res.json({ saved: false });
    } else {
      await db.insert(wishlists).values({ userId: req.authUser!.id, vehicleId });
      res.json({ saved: true });
    }
  } catch (err) {
    console.error('Wishlist toggle error:', err);
    res.status(500).json({ error: 'Failed to update wishlist.' });
  }
});

app.get('/api/wishlist/ids', attachOptionalAuth, async (req: AuthRequest, res) => {
  if (!req.authUser) {
    res.json({ ids: [] });
    return;
  }
  const rows = await db
    .select({ vehicleId: wishlists.vehicleId })
    .from(wishlists)
    .where(eq(wishlists.userId, req.authUser.id));
  res.json({ ids: rows.map((r) => r.vehicleId) });
});

app.post('/api/saved-dealers/toggle', requireAuth, async (req: AuthRequest, res) => {
  const dealerId = Number(req.body?.dealerId);
  if (!dealerId) {
    res.status(400).json({ error: 'Invalid dealer id.' });
    return;
  }
  try {
    const existing = await db
      .select()
      .from(savedDealers)
      .where(and(eq(savedDealers.userId, req.authUser!.id), eq(savedDealers.dealerId, dealerId)))
      .limit(1);
    if (existing[0]) {
      await db.delete(savedDealers).where(eq(savedDealers.id, existing[0].id));
      res.json({ saved: false });
    } else {
      await db.insert(savedDealers).values({ userId: req.authUser!.id, dealerId });
      res.json({ saved: true });
    }
  } catch (err) {
    console.error('Saved dealer toggle error:', err);
    res.status(500).json({ error: 'Failed to update saved dealerships.' });
  }
});

app.post('/api/enquiries', attachOptionalAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    vehicleId: z.number().int().positive(),
    customerName: z.string().min(2).max(100),
    customerEmail: z.string().email().max(160),
    customerPhone: z.string().min(6).max(30),
    message: z.string().min(5).max(1000),
    financeInterested: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all enquiry details.' });
    return;
  }
  try {
    const vRows = await db.select().from(vehicles).where(eq(vehicles.id, parsed.data.vehicleId)).limit(1);
    const v = vRows[0];
    if (!v) {
      res.status(404).json({ error: 'Vehicle not found.' });
      return;
    }
    const [created] = await db
      .insert(enquiries)
      .values({
        vehicleId: v.id,
        dealerId: v.dealerId,
        userId: req.authUser?.id ?? null,
        customerName: sanitizeCsvOrText(parsed.data.customerName, 100),
        customerEmail: parsed.data.customerEmail.trim().toLowerCase(),
        customerPhone: sanitizeCsvOrText(parsed.data.customerPhone, 30),
        message: sanitizeCsvOrText(parsed.data.message, 1000),
        financeInterested: Boolean(parsed.data.financeInterested),
        status: 'new',
      })
      .returning();

    if (v.isSponsored) {
      await db
        .update(promotions)
        .set({ enquiriesGenerated: sql`${promotions.enquiriesGenerated} + 1` })
        .where(and(eq(promotions.vehicleId, v.id), eq(promotions.status, 'active')));
    }

    const dRows = await db.select({ userId: dealers.userId }).from(dealers).where(eq(dealers.id, v.dealerId)).limit(1);
    if (dRows[0]) {
      await db.insert(notifications).values({
        userId: dRows[0].userId,
        category: 'enquiry',
        title: 'New vehicle enquiry',
        message: `${parsed.data.customerName} enquired about ${v.manufacturer} ${v.model} ${v.variant}.`,
      });
    }

    res.status(201).json({ enquiry: created });
  } catch (err) {
    console.error('Enquiry create error:', err);
    res.status(500).json({ error: 'Unable to submit enquiry right now.' });
  }
});

app.post('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    vehicleId: z.number().int().positive(),
    selectedColor: z.string().max(60).optional(),
    paymentMethod: z.enum(['card', 'upi', 'netbanking', 'cash_at_dealer', 'finance']),
    currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'JPY']).optional(),
    depositAmountInr: z.number().int().min(5000).max(500000).optional(),
    notes: z.string().max(500).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid booking request.' });
    return;
  }
  try {
    const vRows = await db.select().from(vehicles).where(eq(vehicles.id, parsed.data.vehicleId)).limit(1);
    const v = vRows[0];
    if (!v || v.stockStatus === 'sold') {
      res.status(404).json({ error: 'This vehicle is no longer available for reservation.' });
      return;
    }

    const currency = parsed.data.currency || req.authUser!.currency || 'INR';
    const rate = CURRENCY_MAP[currency]?.rateFromInr ?? 1;
    const depositInr = parsed.data.depositAmountInr ?? 25000;
    const isOffline = parsed.data.paymentMethod === 'cash_at_dealer' || parsed.data.paymentMethod === 'finance';
    const rzpKeyId = process.env['RAZORPAY_KEY_ID'] || '';
    const rzpKeySecret = process.env['RAZORPAY_KEY_SECRET'] || '';
    const rzpConfigured = Boolean(rzpKeyId && rzpKeySecret);
    const isTestMode = rzpKeyId.startsWith('rzp_test_');
    const gatewayMode = isOffline
      ? 'dealership_offline'
      : rzpConfigured
        ? isTestMode
          ? 'razorpay_test'
          : 'razorpay_live'
        : 'razorpay_sandbox';
    const paymentStatus = isOffline ? 'awaiting_dealer' : 'pending';
    const bookingCode = `ANX-BK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    let referenceId = `ANX-PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    let razorpayOrder: {
      keyId: string;
      orderId: string;
      amountPaise: number;
      currency: string;
      name: string;
      description: string;
      prefill: { name: string; email: string; contact: string };
    } | null = null;

    if (!isOffline && rzpConfigured) {
      const amountPaise = Math.round(depositInr * 100);
      const authHeader = Buffer.from(`${rzpKeyId}:${rzpKeySecret}`).toString('base64');
      const orderResp = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: bookingCode,
          notes: {
            purpose: 'booking_deposit',
            vehicle: `${v.manufacturer} ${v.model}`.slice(0, 80),
          },
        }),
      });
      if (!orderResp.ok) {
        console.error('Razorpay order creation failed with status:', orderResp.status);
        res.status(502).json({ error: 'Unable to initialize Razorpay order. Verify your Razorpay API keys.' });
        return;
      }
      const orderData = (await orderResp.json()) as { id: string; amount: number; currency: string };
      referenceId = orderData.id;
      razorpayOrder = {
        keyId: rzpKeyId,
        orderId: orderData.id,
        amountPaise: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'autoNexus Marketplace',
        description: `Reservation deposit for ${v.manufacturer} ${v.model}`,
        prefill: {
          name: req.authUser!.fullName,
          email: req.authUser!.email,
          contact: req.authUser!.phone || '',
        },
      };
    }

    const [booking] = await db
      .insert(bookings)
      .values({
        vehicleId: v.id,
        dealerId: v.dealerId,
        userId: req.authUser!.id,
        variant: v.variant,
        selectedColor: parsed.data.selectedColor || v.colors[0]?.name || 'Standard',
        paymentMethod: parsed.data.paymentMethod,
        depositAmountInr: depositInr,
        currency,
        exchangeRate: rate,
        status: 'pending',
        bookingCode,
        notes: sanitizeCsvOrText(parsed.data.notes || '', 500),
      })
      .returning();

    const [payment] = await db
      .insert(payments)
      .values({
        userId: req.authUser!.id,
        dealerId: v.dealerId,
        bookingId: booking.id,
        purpose: 'booking_deposit',
        amountInr: depositInr,
        currency,
        displayAmount: Number(convertFromInr(depositInr, currency).toFixed(2)),
        exchangeRate: rate,
        paymentMethod: parsed.data.paymentMethod,
        gatewayMode,
        status: paymentStatus,
        referenceId,
      })
      .returning();

    await db.insert(notifications).values({
      userId: req.authUser!.id,
      category: 'booking',
      title: 'Reservation request recorded',
      message: `${bookingCode} created for ${v.manufacturer} ${v.model}. Status: ${
        isOffline
          ? 'Awaiting dealership confirmation'
          : rzpConfigured
            ? isTestMode
              ? 'Awaiting Razorpay Test Mode checkout'
              : 'Awaiting Razorpay payment'
            : 'Sandbox payment pending gateway setup'
      }.`,
    });

    const dRows = await db.select({ userId: dealers.userId }).from(dealers).where(eq(dealers.id, v.dealerId)).limit(1);
    if (dRows[0]) {
      await db.insert(notifications).values({
        userId: dRows[0].userId,
        category: 'booking',
        title: 'New reservation request',
        message: `${req.authUser!.fullName} submitted reservation ${bookingCode} for ${v.manufacturer} ${v.model}.`,
      });
    }

    res.status(201).json({
      booking,
      payment,
      gatewayConfigured: rzpConfigured,
      razorpayOrder,
      note: isOffline
        ? 'Recorded as dealership settlement/finance request. Complete final quotation directly with the dealership.'
        : rzpConfigured
          ? isTestMode
            ? 'Opening Razorpay Test Mode checkout.'
            : 'Opening live Razorpay checkout.'
          : 'Sandbox mode: Razorpay credentials are not configured, so no charge has been captured.',
    });
  } catch (err) {
    console.error('Booking error:', err);
    res.status(500).json({ error: 'Unable to create booking request.' });
  }
});

app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, req.authUser!.id));
  res.json({ ok: true });
});

app.post('/api/complaints', attachOptionalAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    subject: z.string().min(4).max(160),
    description: z.string().min(10).max(1500),
    targetType: z.enum(['listing', 'dealer', 'platform']).optional(),
    targetId: z.number().int().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please include a clear subject and description.' });
    return;
  }
  const [row] = await db
    .insert(complaints)
    .values({
      userId: req.authUser?.id ?? null,
      subject: sanitizeCsvOrText(parsed.data.subject, 160),
      description: sanitizeCsvOrText(parsed.data.description, 1500),
      targetType: parsed.data.targetType || 'platform',
      targetId: parsed.data.targetId ?? null,
    })
    .returning();
  res.status(201).json({ complaint: row });
});

// ---------------- DEALER DASHBOARD & INVENTORY ----------------

app.get('/api/dealer/dashboard', requireAuth, requireRole('dealer'), async (req: AuthRequest, res) => {
  const dealerId = req.authUser!.dealerId;
  if (!dealerId) {
    res.status(404).json({ error: 'Dealership profile not found.' });
    return;
  }
  try {
    const [dealerRows, invRows, enqRows, bookRows, promoRows, payRows, salesRows, docRows, notifRows] =
      await Promise.all([
        db.select().from(dealers).where(eq(dealers.id, dealerId)).limit(1),
        db.select().from(vehicles).where(eq(vehicles.dealerId, dealerId)).orderBy(desc(vehicles.updatedAt)),
        db
          .select({ enquiry: enquiries, manufacturer: vehicles.manufacturer, model: vehicles.model })
          .from(enquiries)
          .innerJoin(vehicles, eq(enquiries.vehicleId, vehicles.id))
          .where(eq(enquiries.dealerId, dealerId))
          .orderBy(desc(enquiries.createdAt)),
        db
          .select({ booking: bookings, customerName: users.fullName, manufacturer: vehicles.manufacturer, model: vehicles.model })
          .from(bookings)
          .innerJoin(users, eq(bookings.userId, users.id))
          .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
          .where(eq(bookings.dealerId, dealerId))
          .orderBy(desc(bookings.createdAt)),
        db
          .select({ promo: promotions, manufacturer: vehicles.manufacturer, model: vehicles.model })
          .from(promotions)
          .innerJoin(vehicles, eq(promotions.vehicleId, vehicles.id))
          .where(eq(promotions.dealerId, dealerId))
          .orderBy(desc(promotions.createdAt)),
        db.select().from(payments).where(eq(payments.dealerId, dealerId)).orderBy(desc(payments.createdAt)),
        db.select().from(salesRecords).where(eq(salesRecords.dealerId, dealerId)).orderBy(asc(salesRecords.saleMonth)),
        db.select().from(dealerDocuments).where(eq(dealerDocuments.dealerId, dealerId)),
        db.select().from(notifications).where(eq(notifications.userId, req.authUser!.id)).orderBy(desc(notifications.createdAt)).limit(20),
      ]);

    const dealer = dealerRows[0];
    const totalSalesUnits = salesRows.reduce((s, r) => s + r.unitsSold, 0);
    const totalRevenueInr = salesRows.reduce((s, r) => s + r.salePriceInr * r.unitsSold, 0);

    // Aggregate monthly revenue
    const monthlyMap = new Map<string, { month: string; revenueInr: number; units: number }>();
    const weeklyMap = new Map<string, { week: string; revenueInr: number; units: number }>();
    const modelMap = new Map<string, { model: string; units: number; revenueInr: number }>();

    for (const s of salesRows) {
      const m = monthlyMap.get(s.saleMonth) || { month: s.saleMonth, revenueInr: 0, units: 0 };
      m.revenueInr += s.salePriceInr * s.unitsSold;
      m.units += s.unitsSold;
      monthlyMap.set(s.saleMonth, m);

      const w = weeklyMap.get(s.saleWeek) || { week: s.saleWeek, revenueInr: 0, units: 0 };
      w.revenueInr += s.salePriceInr * s.unitsSold;
      w.units += s.unitsSold;
      weeklyMap.set(s.saleWeek, w);

      const md = modelMap.get(s.modelName) || { model: s.modelName, units: 0, revenueInr: 0 };
      md.units += s.unitsSold;
      md.revenueInr += s.salePriceInr * s.unitsSold;
      modelMap.set(s.modelName, md);
    }

    res.json({
      dealer: {
        ...dealer,
        // Never leak internal bank details beyond last 4 digits
      },
      summary: {
        totalListings: invRows.length,
        availableStock: invRows.filter((v) => v.stockStatus === 'available').reduce((s, v) => s + v.stockQuantity, 0),
        reservedVehicles: invRows.filter((v) => v.stockStatus === 'reserved').length,
        soldVehicles: invRows.filter((v) => v.stockStatus === 'sold').length,
        totalSalesUnits,
        totalRevenueInr,
        enquiriesCount: enqRows.length,
        conversionRatePct:
          enqRows.length > 0 ? Number(((bookRows.length / enqRows.length) * 100).toFixed(1)) : 0,
      },
      monthlySales: Array.from(monthlyMap.values()),
      weeklySales: Array.from(weeklyMap.values()),
      popularModels: Array.from(modelMap.values()).sort((a, b) => b.units - a.units),
      inventory: invRows,
      enquiries: enqRows.map((r) => ({ ...r.enquiry, vehicleLabel: `${r.manufacturer} ${r.model}` })),
      bookings: bookRows.map((r) => ({
        ...r.booking,
        customerName: r.customerName,
        vehicleLabel: `${r.manufacturer} ${r.model}`,
      })),
      promotions: promoRows.map((r) => ({ ...r.promo, vehicleLabel: `${r.manufacturer} ${r.model}` })),
      payments: payRows,
      documents: docRows,
      notifications: notifRows,
    });
  } catch (err) {
    console.error('Dealer dashboard error:', err);
    res.status(500).json({ error: 'Unable to load dealer dashboard.' });
  }
});

const vehicleCreateSchema = z.object({
  manufacturer: z.string().min(2).max(60),
  model: z.string().min(1).max(80),
  variant: z.string().min(1).max(100),
  mfgYear: z.number().int().min(1995).max(2027),
  regYear: z.number().int().min(1995).max(2027).optional().nullable(),
  condition: z.enum(['new', 'used']),
  fuelType: z.enum(['Petrol', 'Diesel', 'Electric', 'Hybrid', 'CNG']),
  transmission: z.enum(['Manual', 'Automatic', 'DCT', 'CVT', 'Single-Speed']),
  bodyType: z.enum(['SUV', 'Sedan', 'Hatchback', 'MUV', 'Coupe', 'EV']),
  seatingCapacity: z.number().int().min(2).max(9).default(5),
  displacementCc: z.number().int().min(0).max(8000).default(1498),
  horsepower: z.number().int().min(30).max(1500).default(120),
  torqueNm: z.number().int().min(50).max(2000).default(180),
  mileageKmpl: z.string().max(40).default('18.0 km/l'),
  bootCapacityL: z.number().int().min(0).max(2000).default(400),
  airbags: z.number().int().min(0).max(12).default(6),
  exShowroomPriceInr: z.number().int().min(100000).max(200000000),
  onRoadPriceInr: z.number().int().min(100000).max(250000000),
  stockQuantity: z.number().int().min(0).max(500).default(1),
  stockStatus: z.enum(['available', 'reserved', 'sold']).default('available'),
  kmDriven: z.number().int().min(0).max(500000).default(0),
  ownerCount: z.number().int().min(0).max(10).default(0),
  warrantyInfo: z.string().max(120).default('3 Years / 1,00,000 km'),
  description: z.string().max(1500).default(''),
  has3dModel: z.boolean().default(true),
  model3dBodyStyle: z.enum(['sedan', 'suv', 'hatchback', 'ev']).default('suv'),
});

app.post('/api/dealer/vehicles', requireAuth, requireRole('dealer'), async (req: AuthRequest, res) => {
  const dealerId = req.authUser!.dealerId;
  if (!dealerId) {
    res.status(404).json({ error: 'Dealership not found.' });
    return;
  }
  const parsed = vehicleCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please verify all vehicle specifications and pricing.' });
    return;
  }
  try {
    const dRows = await db.select().from(dealers).where(eq(dealers.id, dealerId)).limit(1);
    const dealer = dRows[0];
    const bodyImages: Record<string, string> = {
      SUV: '/src/assets/images/car_suv_silver_1798373142058.jpg',
      Sedan: '/src/assets/images/car_sedan_white_1798373143589.jpg',
      EV: '/src/assets/images/car_ev_blue_1798373143463.jpg',
      Hatchback: '/src/assets/images/car_hatch_orange_1798373143564.jpg',
      MUV: '/src/assets/images/car_suv_silver_1798373142058.jpg',
      Coupe: '/src/assets/images/hero_showroom_sedan_1798373144229.jpg',
    };
    const [created] = await db
      .insert(vehicles)
      .values({
        ...parsed.data,
        dealerId,
        city: dealer.city,
        images: [bodyImages[parsed.data.bodyType] || '/src/assets/images/car_suv_silver_1798373142058.jpg'],
        colors: [
          { name: 'Steel Silver', hex: '#adb5bd' },
          { name: 'Midnight Navy', hex: '#1c2a3f' },
          { name: 'Pearl White', hex: '#eef0f2' },
          { name: 'Burnt Copper', hex: '#a84422' },
        ],
        safetyFeatures: ['ABS with EBD', 'Electronic Stability Control', 'ISOFIX Child Anchors'],
        infotainmentFeatures: ['Touchscreen Infotainment', 'Apple CarPlay & Android Auto'],
        interiorFeatures: ['Automatic Climate Control', 'Keyless Entry'],
        exteriorFeatures: ['LED Headlamps', 'Alloy Wheels'],
        isDemo: dealer.isDemo,
      })
      .returning();
    invalidateCatalogCache();
    res.status(201).json({ vehicle: created });
  } catch (err) {
    console.error('Create vehicle error:', err);
    res.status(500).json({ error: 'Unable to add vehicle listing.' });
  }
});

app.patch('/api/dealer/vehicles/:id', requireAuth, requireRole('dealer'), async (req: AuthRequest, res) => {
  const dealerId = req.authUser!.dealerId;
  const vehicleId = Number(req.params['id']);
  if (!dealerId || !vehicleId) {
    res.status(400).json({ error: 'Invalid request.' });
    return;
  }
  const schema = z.object({
    exShowroomPriceInr: z.number().int().min(100000).max(200000000).optional(),
    onRoadPriceInr: z.number().int().min(100000).max(250000000).optional(),
    stockQuantity: z.number().int().min(0).max(500).optional(),
    stockStatus: z.enum(['available', 'reserved', 'sold']).optional(),
    variant: z.string().min(1).max(100).optional(),
    description: z.string().max(1500).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid inventory update fields.' });
    return;
  }
  try {
    const existingRows = await db
      .select()
      .from(vehicles)
      .where(and(eq(vehicles.id, vehicleId), eq(vehicles.dealerId, dealerId)))
      .limit(1);
    const prev = existingRows[0];
    if (!prev) {
      res.status(404).json({ error: 'Vehicle listing not found for your dealership.' });
      return;
    }

    const [updated] = await db
      .update(vehicles)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(vehicles.id, vehicleId))
      .returning();

    // Notify wishlisted customers about price or stock changes
    const priceChanged =
      parsed.data.exShowroomPriceInr !== undefined && parsed.data.exShowroomPriceInr !== prev.exShowroomPriceInr;
    const stockChanged = parsed.data.stockStatus !== undefined && parsed.data.stockStatus !== prev.stockStatus;
    if (priceChanged || stockChanged) {
      const savedUsers = await db
        .select({ userId: wishlists.userId })
        .from(wishlists)
        .where(eq(wishlists.vehicleId, vehicleId));
      if (savedUsers.length > 0) {
        const msg = priceChanged
          ? `Price updated on your saved ${prev.manufacturer} ${prev.model} to ₹${updated.exShowroomPriceInr.toLocaleString('en-IN')}.`
          : `Availability updated on your saved ${prev.manufacturer} ${prev.model} to ${updated.stockStatus}.`;
        await db.insert(notifications).values(
          savedUsers.map((su) => ({
            userId: su.userId,
            category: 'wishlist',
            title: 'Saved vehicle updated',
            message: msg,
          })),
        );
      }
    }

    invalidateCatalogCache();
    res.json({ vehicle: updated });
  } catch (err) {
    console.error('Update vehicle error:', err);
    res.status(500).json({ error: 'Failed to update listing.' });
  }
});

app.delete('/api/dealer/vehicles/:id', requireAuth, requireRole('dealer'), async (req: AuthRequest, res) => {
  const dealerId = req.authUser!.dealerId;
  const vehicleId = Number(req.params['id']);
  if (!dealerId || !vehicleId) {
    res.status(400).json({ error: 'Invalid request.' });
    return;
  }
  const deleted = await db
    .delete(vehicles)
    .where(and(eq(vehicles.id, vehicleId), eq(vehicles.dealerId, dealerId)))
    .returning({ id: vehicles.id });
  if (deleted.length === 0) {
    res.status(404).json({ error: 'Listing not found for your dealership.' });
    return;
  }
  invalidateCatalogCache();
  res.json({ ok: true });
});

app.post('/api/dealer/enquiries/:id/reply', requireAuth, requireRole('dealer'), async (req: AuthRequest, res) => {
  const dealerId = req.authUser!.dealerId;
  const enqId = Number(req.params['id']);
  const reply = sanitizeCsvOrText(String(req.body?.reply || ''), 1000);
  if (!dealerId || !enqId || reply.length < 3) {
    res.status(400).json({ error: 'Please write a reply message.' });
    return;
  }
  const rows = await db
    .update(enquiries)
    .set({ dealerReply: reply, status: 'responded', updatedAt: new Date() })
    .where(and(eq(enquiries.id, enqId), eq(enquiries.dealerId, dealerId)))
    .returning();
  if (!rows[0]) {
    res.status(404).json({ error: 'Enquiry not found.' });
    return;
  }
  if (rows[0].userId) {
    await db.insert(notifications).values({
      userId: rows[0].userId,
      category: 'enquiry',
      title: 'Dealership replied to your enquiry',
      message: reply.slice(0, 140),
    });
  }
  res.json({ enquiry: rows[0] });
});

app.post('/api/dealer/promotions', requireAuth, requireRole('dealer'), async (req: AuthRequest, res) => {
  const dealerId = req.authUser!.dealerId;
  const schema = z.object({
    vehicleId: z.number().int().positive(),
    packageId: z.enum(['starter_search', 'featured_home', 'dealer_dominance']),
    currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'JPY']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!dealerId || !parsed.success) {
    res.status(400).json({ error: 'Select a vehicle and promotion package.' });
    return;
  }
  const pkg = PROMOTION_PACKAGES.find((p) => p.id === parsed.data.packageId)!;
  const owned = await db
    .select()
    .from(vehicles)
    .where(and(eq(vehicles.id, parsed.data.vehicleId), eq(vehicles.dealerId, dealerId)))
    .limit(1);
  if (!owned[0]) {
    res.status(404).json({ error: 'Vehicle not found for your dealership.' });
    return;
  }

  const rzpKeyId = process.env['RAZORPAY_KEY_ID'] || '';
  const rzpKeySecret = process.env['RAZORPAY_KEY_SECRET'] || '';
  const rzpConfigured = Boolean(rzpKeyId && rzpKeySecret);
  const isTestMode = rzpKeyId.startsWith('rzp_test_');
  const currency = parsed.data.currency || 'INR';
  const rate = CURRENCY_MAP[currency]?.rateFromInr ?? 1;
  const endsAt = new Date(Date.now() + pkg.durationDays * 24 * 60 * 60 * 1000);
  let referenceId = `ANX-PROMO-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  let razorpayOrder: {
    keyId: string;
    orderId: string;
    amountPaise: number;
    currency: string;
    name: string;
    description: string;
    prefill: { name: string; email: string; contact: string };
  } | null = null;

  if (rzpConfigured) {
    const amountPaise = Math.round(pkg.priceInr * 100);
    const authHeader = Buffer.from(`${rzpKeyId}:${rzpKeySecret}`).toString('base64');
    try {
      const orderResp = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: referenceId,
          notes: {
            purpose: 'vehicle_promotion',
            package: pkg.name,
            vehicleId: String(owned[0].id),
          },
        }),
      });
      if (!orderResp.ok) {
        console.error('Razorpay promotion order failed with status:', orderResp.status);
        res.status(502).json({ error: 'Unable to initialize Razorpay order. Verify your Razorpay API keys.' });
        return;
      }
      const orderData = (await orderResp.json()) as { id: string; amount: number; currency: string };
      referenceId = orderData.id;
      razorpayOrder = {
        keyId: rzpKeyId,
        orderId: orderData.id,
        amountPaise: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'autoNexus Marketplace',
        description: `${pkg.name} (${pkg.durationDays} days) — ${owned[0].manufacturer} ${owned[0].model}`,
        prefill: {
          name: req.authUser!.fullName,
          email: req.authUser!.email,
          contact: req.authUser!.phone || '',
        },
      };
    } catch (err) {
      console.error('Razorpay promotion order error:', err);
      res.status(502).json({ error: 'Unable to reach Razorpay API.' });
      return;
    }
  }

  const [promo] = await db
    .insert(promotions)
    .values({
      dealerId,
      vehicleId: owned[0].id,
      packageName: pkg.name,
      placement: pkg.placement,
      durationDays: pkg.durationDays,
      priceInr: pkg.priceInr,
      status: rzpConfigured ? 'pending_payment' : 'active',
      endsAt,
    })
    .returning();

  const [payment] = await db
    .insert(payments)
    .values({
      userId: req.authUser!.id,
      dealerId,
      promotionId: promo.id,
      purpose: 'vehicle_promotion',
      amountInr: pkg.priceInr,
      currency,
      displayAmount: Number(convertFromInr(pkg.priceInr, currency).toFixed(2)),
      exchangeRate: rate,
      paymentMethod: 'card',
      gatewayMode: rzpConfigured ? (isTestMode ? 'razorpay_test' : 'razorpay_live') : 'razorpay_sandbox',
      status: rzpConfigured ? 'pending' : 'sandbox_authorized',
      referenceId,
    })
    .returning();

  if (!rzpConfigured) {
    await db
      .update(vehicles)
      .set({ isSponsored: true, sponsoredUntil: endsAt, isFeatured: pkg.placement !== 'search_sponsored' })
      .where(eq(vehicles.id, owned[0].id));
  }
  invalidateCatalogCache();
  res.status(201).json({
    promotion: promo,
    payment,
    gatewayConfigured: rzpConfigured,
    razorpayOrder,
    note: rzpConfigured
      ? isTestMode
        ? 'Opening Razorpay Test Mode checkout to activate campaign.'
        : 'Complete payment in Razorpay to activate sponsorship.'
      : 'Sandbox advertising mode: campaign recorded without charging a real card.',
  });
});

app.patch('/api/dealer/profile', requireAuth, requireRole('dealer'), async (req: AuthRequest, res) => {
  const dealerId = req.authUser!.dealerId;
  const schema = z.object({
    phone: z.string().max(30).optional(),
    businessAddress: z.string().max(240).optional(),
    hours: z.string().max(120).optional(),
    description: z.string().max(800).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!dealerId || !parsed.success) {
    res.status(400).json({ error: 'Invalid dealership update.' });
    return;
  }
  const [updated] = await db
    .update(dealers)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(dealers.id, dealerId))
    .returning();
  res.json({ dealer: updated });
});

// ---------------- PAYMENTS & WEBHOOKS ----------------

app.get('/api/payments/config', (_req, res) => {
  const keyId = process.env['RAZORPAY_KEY_ID'] || '';
  const hasSecret = Boolean(process.env['RAZORPAY_KEY_SECRET']);
  const configured = Boolean(keyId && hasSecret);
  const mode = !configured ? 'sandbox' : keyId.startsWith('rzp_test_') ? 'test' : 'live';
  res.json({
    gateway: 'Razorpay (India) + Multi-Currency Settlement',
    mode,
    keyConfigured: configured,
    supportedMethods: ['card', 'upi', 'netbanking', 'cash_at_dealer', 'finance'],
    currencies: Array.from(Object.values(CURRENCY_MAP)),
    packages: PROMOTION_PACKAGES,
  });
});

app.post('/api/payments/razorpay/verify', requireAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    paymentRecordId: z.number().int().positive(),
    razorpay_order_id: z.string().min(4).max(120),
    razorpay_payment_id: z.string().min(4).max(120),
    razorpay_signature: z.string().min(10).max(256),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payment verification payload.' });
    return;
  }

  const secret = process.env['RAZORPAY_KEY_SECRET'];
  if (!secret) {
    res.status(400).json({ error: 'Razorpay secret is not configured on the server.' });
    return;
  }

  try {
    const pRows = await db
      .select()
      .from(payments)
      .where(and(eq(payments.id, parsed.data.paymentRecordId), eq(payments.userId, req.authUser!.id)))
      .limit(1);
    const payment = pRows[0];
    if (!payment || payment.referenceId !== parsed.data.razorpay_order_id) {
      res.status(404).json({ error: 'Matching payment order not found.' });
      return;
    }

    const expectedHex = crypto
      .createHmac('sha256', secret)
      .update(`${parsed.data.razorpay_order_id}|${parsed.data.razorpay_payment_id}`)
      .digest('hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const providedBuf = Buffer.from(parsed.data.razorpay_signature, 'hex');
    if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
      await db.update(payments).set({ status: 'failed' }).where(eq(payments.id, payment.id));
      res.status(400).json({ error: 'Razorpay signature verification failed.' });
      return;
    }

    await db.update(payments).set({ status: 'captured' }).where(eq(payments.id, payment.id));

    if (payment.bookingId) {
      await db
        .update(bookings)
        .set({ status: 'confirmed' })
        .where(eq(bookings.id, payment.bookingId));
      await db.insert(notifications).values({
        userId: req.authUser!.id,
        category: 'booking',
        title: 'Reservation payment verified',
        message: `Razorpay payment ${parsed.data.razorpay_payment_id} verified and reservation confirmed.`,
      });
    }

    if (payment.promotionId) {
      const promoRows = await db
        .select()
        .from(promotions)
        .where(eq(promotions.id, payment.promotionId))
        .limit(1);
      const promo = promoRows[0];
      if (promo) {
        await db.update(promotions).set({ status: 'active' }).where(eq(promotions.id, promo.id));
        await db
          .update(vehicles)
          .set({
            isSponsored: true,
            sponsoredUntil: promo.endsAt,
            isFeatured: promo.placement !== 'search_sponsored',
          })
          .where(eq(vehicles.id, promo.vehicleId));
        invalidateCatalogCache();
      }
    }

    res.json({
      ok: true,
      message: 'Payment signature verified and order confirmed.',
    });
  } catch (err) {
    console.error('Razorpay verify error:', err);
    res.status(500).json({ error: 'Unable to verify payment right now.' });
  }
});

app.post('/api/webhooks/razorpay', async (req, res) => {
  const secret = process.env['RAZORPAY_WEBHOOK_SECRET'];
  const signature = String(req.headers['x-razorpay-signature'] || '');
  if (!secret || !signature) {
    res.status(400).json({ error: 'Webhook verification secret not configured or signature missing.' });
    return;
  }
  const expectedHex = crypto.createHmac('sha256', secret).update(JSON.stringify(req.body)).digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const providedBuf = Buffer.from(signature, 'hex');
  if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    res.status(401).json({ error: 'Invalid webhook signature.' });
    return;
  }
  const event = String(req.body?.event || '');
  const orderId = String(req.body?.payload?.payment?.entity?.order_id || '');
  if (event === 'payment.captured' && orderId) {
    await db.update(payments).set({ status: 'captured' }).where(eq(payments.referenceId, orderId));
  }
  res.json({ received: true });
});

// ---------------- ADMIN PANEL ----------------

app.get('/api/admin/overview', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const [allDealers, allUsers, allVehicles, allPayments, allReferrals, allComplaints, allSettings, allLogs, allDocs] =
      await Promise.all([
        db.select().from(dealers).orderBy(desc(dealers.createdAt)),
        db
          .select({
            id: users.id,
            email: users.email,
            role: users.role,
            fullName: users.fullName,
            location: users.location,
            status: users.status,
            isDemo: users.isDemo,
            createdAt: users.createdAt,
          })
          .from(users)
          .orderBy(desc(users.createdAt)),
        db.select().from(vehicles),
        db.select().from(payments).orderBy(desc(payments.createdAt)),
        db.select().from(referrals).orderBy(desc(referrals.createdAt)),
        db.select().from(complaints).orderBy(desc(complaints.createdAt)),
        db.select().from(platformSettings),
        db
          .select({
            log: adminAuditLogs,
            adminName: users.fullName,
          })
          .from(adminAuditLogs)
          .innerJoin(users, eq(adminAuditLogs.adminUserId, users.id))
          .orderBy(desc(adminAuditLogs.createdAt))
          .limit(50),
        db.select().from(dealerDocuments),
      ]);

    const docsByDealer = new Map<number, typeof allDocs>();
    for (const d of allDocs) {
      const arr = docsByDealer.get(d.dealerId) || [];
      arr.push(d);
      docsByDealer.set(d.dealerId, arr);
    }

    res.json({
      kpis: {
        totalUsers: allUsers.length,
        totalDealers: allDealers.length,
        pendingDealers: allDealers.filter((d) => d.verificationStatus === 'pending').length,
        verifiedDealers: allDealers.filter((d) => d.verificationStatus === 'approved').length,
        totalListings: allVehicles.length,
        sponsoredListings: allVehicles.filter((v) => v.isSponsored).length,
        openComplaints: allComplaints.filter((c) => c.status !== 'resolved').length,
        paymentsVolumeInr: allPayments.reduce((s, p) => s + p.amountInr, 0),
      },
      dealers: allDealers.map((d) => ({ ...d, documents: docsByDealer.get(d.id) || [] })),
      users: allUsers,
      payments: allPayments,
      referrals: allReferrals,
      complaints: allComplaints,
      settings: allSettings,
      auditLogs: allLogs.map((l) => ({ ...l.log, adminName: l.adminName })),
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Unable to load administrator overview.' });
  }
});

app.post('/api/admin/dealers/:id/review', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const dealerId = Number(req.params['id']);
  const parsed = z
    .object({
      status: z.enum(['approved', 'rejected', 'suspended']),
      notes: z.string().max(500).optional(),
    })
    .safeParse(req.body);
  if (!dealerId || !parsed.success) {
    res.status(400).json({ error: 'Invalid review decision.' });
    return;
  }
  const [updated] = await db
    .update(dealers)
    .set({
      verificationStatus: parsed.data.status,
      verificationNotes: sanitizeCsvOrText(parsed.data.notes || '', 500),
      updatedAt: new Date(),
    })
    .where(eq(dealers.id, dealerId))
    .returning();
  if (!updated) {
    res.status(404).json({ error: 'Dealer not found.' });
    return;
  }
  if (parsed.data.status === 'approved') {
    await db
      .update(dealerDocuments)
      .set({ status: 'verified' })
      .where(eq(dealerDocuments.dealerId, dealerId));
  }
  await db.insert(notifications).values({
    userId: updated.userId,
    category: 'verification',
    title: `Dealership status updated: ${parsed.data.status}`,
    message:
      parsed.data.status === 'approved'
        ? 'Your dealership has been approved and now displays the Verified Dealer badge.'
        : `Your dealership verification was marked ${parsed.data.status}. ${parsed.data.notes || ''}`,
  });
  await logAdminAction(req.authUser!.id, `dealer_${parsed.data.status}`, 'dealer', String(dealerId), {
    companyName: updated.companyName,
    notes: parsed.data.notes || '',
  });
  invalidateCatalogCache();
  res.json({ dealer: updated });
});

app.post('/api/admin/users/:id/status', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const userId = Number(req.params['id']);
  const status = req.body?.status === 'suspended' ? 'suspended' : 'active';
  if (!userId || userId === req.authUser!.id) {
    res.status(400).json({ error: 'Cannot change status for this user.' });
    return;
  }
  const [updated] = await db.update(users).set({ status }).where(eq(users.id, userId)).returning();
  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  await logAdminAction(req.authUser!.id, `user_${status}`, 'user', String(userId), { email: updated.email });
  res.json({ ok: true, status: updated.status });
});

app.post('/api/admin/referrals/:id/status', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const id = Number(req.params['id']);
  const parsed = z.object({ status: z.enum(['rewarded', 'flagged', 'qualified']) }).safeParse(req.body);
  if (!id || !parsed.success) {
    res.status(400).json({ error: 'Invalid referral update.' });
    return;
  }
  const [updated] = await db.update(referrals).set({ status: parsed.data.status }).where(eq(referrals.id, id)).returning();
  if (!updated) {
    res.status(404).json({ error: 'Referral not found.' });
    return;
  }
  await logAdminAction(req.authUser!.id, `referral_${parsed.data.status}`, 'referral', String(id), {
    rewardAmountInr: updated.rewardAmountInr,
  });
  res.json({ referral: updated });
});

app.patch('/api/admin/complaints/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const id = Number(req.params['id']);
  const parsed = z.object({ status: z.enum(['open', 'reviewing', 'resolved']) }).safeParse(req.body);
  if (!id || !parsed.success) {
    res.status(400).json({ error: 'Invalid complaint update.' });
    return;
  }
  const [updated] = await db.update(complaints).set({ status: parsed.data.status }).where(eq(complaints.id, id)).returning();
  if (!updated) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }
  await logAdminAction(req.authUser!.id, `complaint_${parsed.data.status}`, 'complaint', String(id), {});
  res.json({ complaint: updated });
});

app.patch('/api/admin/settings', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  const key = sanitizeCsvOrText(String(req.body?.key || ''), 80);
  const value = req.body?.value;
  if (!key || typeof value !== 'object' || value === null) {
    res.status(400).json({ error: 'Invalid settings update.' });
    return;
  }
  const [updated] = await db
    .insert(platformSettings)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: platformSettings.key, set: { value, updatedAt: new Date() } })
    .returning();
  await logAdminAction(req.authUser!.id, 'settings_updated', 'platform_settings', key, value);
  res.json({ setting: updated });
});

// ---------------- RTO VEHICLE INFORMATION ----------------

app.post('/api/rto/lookup', strictLimiter, attachOptionalAuth, async (req: AuthRequest, res) => {
  const raw = String(req.body?.regNumber || '');
  const decoded = decodeRtoRegistration(raw);
  if (!decoded.validFormat) {
    res.status(400).json({
      error: 'Enter a valid Indian registration number format (e.g., MH12AB1234, DL01CA8899, KA03MG4500).',
    });
    return;
  }
  try {
    const hasLiveApi = Boolean(process.env['RTO_API_URL'] && process.env['RTO_API_KEY']);
    await db.insert(rtoLookupLogs).values({
      userId: req.authUser?.id ?? null,
      regNumber: decoded.normalized,
      stateCode: decoded.stateCode,
      sourceMode: hasLiveApi ? 'authorized_api' : 'format_decode_only',
    });

    res.json({
      regNumber: decoded.normalized,
      validFormat: true,
      decoded: {
        stateCode: decoded.stateCode,
        stateName: decoded.stateName,
        rtoDistrictCode: decoded.rtoDistrictCode,
        series: decoded.series,
        plateNumber: decoded.number,
      },
      liveApiConfigured: hasLiveApi,
      notice: hasLiveApi
        ? 'Authorized RTO API credentials detected.'
        : 'Live authorized government RTO API credentials (RTO_API_URL / RTO_API_KEY) are not configured in this environment. Only registration format and state/RTO jurisdiction decoding is displayed—no live ownership, insurance, or fitness records are fabricated.',
      privacyCompliance:
        'Private owner identity details are never exposed. autoNexus never scrapes or bypasses official transport portals.',
    });
  } catch (err) {
    console.error('RTO lookup error:', err);
    res.status(500).json({ error: 'Unable to process RTO lookup right now.' });
  }
});

// ---------------- GEMINI AI ASSISTANT ----------------

app.get('/api/ai/history', attachOptionalAuth, async (req: AuthRequest, res) => {
  const sessionKey = String(req.query['sessionKey'] || '').trim() || `user-${req.authUser?.id || 'guest'}`;
  const role = req.query['role'] === 'dealer' ? 'dealer' : 'customer';
  const rows = await db
    .select()
    .from(aiConversations)
    .where(and(eq(aiConversations.sessionKey, sessionKey), eq(aiConversations.role, role)))
    .orderBy(asc(aiConversations.createdAt))
    .limit(20);
  res.json({ history: rows });
});

app.post('/api/ai/chat', strictLimiter, attachOptionalAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    message: z.string().min(2).max(1200),
    role: z.enum(['customer', 'dealer']).default('customer'),
    sessionKey: z.string().min(2).max(100).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid question.' });
    return;
  }

  const assistantRole = parsed.data.role === 'dealer' && req.authUser?.role === 'dealer' ? 'dealer' : parsed.data.role;
  const sessionKey = parsed.data.sessionKey || `user-${req.authUser?.id || 'guest'}`;

  try {
    // Load live catalog snapshot from PostgreSQL so AI stays grounded
    const catalogRows = await db
      .select({
        manufacturer: vehicles.manufacturer,
        model: vehicles.model,
        variant: vehicles.variant,
        condition: vehicles.condition,
        fuelType: vehicles.fuelType,
        transmission: vehicles.transmission,
        bodyType: vehicles.bodyType,
        seats: vehicles.seatingCapacity,
        exShowroomInr: vehicles.exShowroomPriceInr,
        onRoadInr: vehicles.onRoadPriceInr,
        mileage: vehicles.mileageKmpl,
        stock: vehicles.stockQuantity,
        status: vehicles.stockStatus,
        city: vehicles.city,
        dealerName: dealers.companyName,
        verified: dealers.verificationStatus,
      })
      .from(vehicles)
      .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .limit(25);

    const catalogSummary = catalogRows
      .map(
        (v) =>
          `- ${v.manufacturer} ${v.model} ${v.variant} (${v.condition}, ${v.bodyType}, ${v.fuelType}, ${v.transmission}, ${v.seats}-seat, ${v.mileage}) | Ex-showroom: ₹${v.exShowroomInr.toLocaleString('en-IN')} | On-road est.: ₹${v.onRoadInr.toLocaleString('en-IN')} | Stock: ${v.stock} (${v.status}) | Dealer: ${v.dealerName} [${v.city}, verification: ${v.verified}]`,
      )
      .join('\n');

    let dealerSummary = '';
    if (assistantRole === 'dealer' && req.authUser?.dealerId) {
      const ownSales = await db
        .select()
        .from(salesRecords)
        .where(eq(salesRecords.dealerId, req.authUser.dealerId));
      const units = ownSales.reduce((s, r) => s + r.unitsSold, 0);
      const rev = ownSales.reduce((s, r) => s + r.salePriceInr * r.unitsSold, 0);
      dealerSummary = `Authenticated dealer total recorded units sold: ${units}, total recorded revenue: ₹${rev.toLocaleString('en-IN')}. Verification status: ${req.authUser.dealerVerificationStatus}.`;
    }

    const priorTurns = await db
      .select({
        userMessage: aiConversations.userMessage,
        assistantMessage: aiConversations.assistantMessage,
      })
      .from(aiConversations)
      .where(and(eq(aiConversations.sessionKey, sessionKey), eq(aiConversations.role, assistantRole)))
      .orderBy(desc(aiConversations.createdAt))
      .limit(5);

    const reply = await generateAutoNexusReply({
      role: assistantRole,
      message: parsed.data.message,
      history: priorTurns.reverse(),
      catalogSummary,
      dealerSummary,
    });

    await db.insert(aiConversations).values({
      userId: req.authUser?.id ?? null,
      sessionKey,
      role: assistantRole,
      userMessage: sanitizeCsvOrText(parsed.data.message, 1200),
      assistantMessage: reply,
    });

    res.json({ reply });
  } catch (err) {
    console.error('AI assistant error:', err);
    const msg = err instanceof Error ? err.message : 'AI assistant is temporarily unavailable.';
    res.status(502).json({ error: msg });
  }
});

// ---------------- VITE / STATIC SPA SERVING ----------------

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }
await connectDB();
  app.listen(port, '0.0.0.0', () => {
    console.log(`autoNexus server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start autoNexus server:', err);
  process.exit(1);
});
