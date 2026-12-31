import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/security.ts';
import { db } from '../db/index.ts';
import { users, dealers } from '../db/schema.ts';

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  role: 'customer' | 'dealer' | 'admin';
  fullName: string;
  phone: string | null;
  location: string | null;
  language: string;
  currency: string;
  referralCode: string;
  status: string;
  isDemo: boolean;
  dealerId?: number | null;
  dealerVerificationStatus?: string | null;
}

export interface AuthRequest extends Request {
  authUser?: AuthUser;
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

async function resolveUserByUid(uid: string): Promise<AuthUser | null> {
  const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  const u = rows[0];
  if (!u || u.status === 'suspended') return null;
  let dealerId: number | null = null;
  let dealerVerificationStatus: string | null = null;
  if (u.role === 'dealer') {
    const dRows = await db.select().from(dealers).where(eq(dealers.userId, u.id)).limit(1);
    if (dRows[0]) {
      dealerId = dRows[0].id;
      dealerVerificationStatus = dRows[0].verificationStatus;
    }
  }
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    role: u.role as 'customer' | 'dealer' | 'admin',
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
  };
}

export async function resolveOptionalAuth(req: AuthRequest): Promise<AuthUser | null> {
  // 1. Check Firebase Bearer token first
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const decoded = await adminAuth.verifyIdToken(token);
        const found = await resolveUserByUid(decoded.uid);
        if (found) return found;
      } catch {
        // Invalid token; ignore for optional auth
      }
    }
  }

  // 2. Check signed HttpOnly session cookie
  const cookies = parseCookieHeader(req.headers.cookie);
  const sessionCookie = cookies['anx_session'];
  if (sessionCookie) {
    const payload = verifySessionToken(sessionCookie);
    if (payload?.uid) {
      const found = await resolveUserByUid(payload.uid);
      if (found) return found;
    }
  }

  return null;
}

export const attachOptionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await resolveOptionalAuth(req);
    if (user) req.authUser = user;
  } catch {
    // ignore optional lookup errors
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await resolveOptionalAuth(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    req.authUser = user;
    next();
  } catch (err) {
    console.error('Auth resolution error:', err);
    res.status(500).json({ error: 'Authentication service unavailable.' });
  }
};

export const requireRole = (...roles: Array<'customer' | 'dealer' | 'admin'>) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
};
