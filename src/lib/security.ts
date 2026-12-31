import crypto from 'crypto';

const SESSION_SECRET =
  process.env['SESSION_SECRET'] ||
  crypto
    .createHash('sha256')
    .update(process.env['SQL_PASSWORD'] || process.env['APP_URL'] || 'autonexus-ephemeral-dev-key')
    .digest('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(derived, 'hex'));
}

export function signSessionToken(payload: { uid: string; role: string; exp: number }): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(
  token: string,
): { uid: string; role: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed?.uid || !parsed?.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function generateReferralCode(name: string): string {
  const clean = name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'AUTO';
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ANX-${clean}-${rand}`;
}

export const GST_STATE_CODES: Record<string, string> = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '27': 'Maharashtra',
  '29': 'Karnataka',
  '30': 'Goa',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
};

export function validateGstinFormat(gstin: string): {
  valid: boolean;
  normalized: string;
  stateName: string | null;
  panSegment: string | null;
} {
  const normalized = gstin.trim().toUpperCase();
  const pattern = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  const valid = pattern.test(normalized);
  const stateCode = normalized.slice(0, 2);
  return {
    valid,
    normalized,
    stateName: valid ? GST_STATE_CODES[stateCode] || 'India' : null,
    panSegment: valid ? normalized.slice(2, 12) : null,
  };
}

export const RTO_STATE_CODES: Record<string, string> = {
  AN: 'Andaman & Nicobar',
  AP: 'Andhra Pradesh',
  AR: 'Arunachal Pradesh',
  AS: 'Assam',
  BR: 'Bihar',
  CG: 'Chhattisgarh',
  CH: 'Chandigarh',
  DL: 'Delhi',
  GA: 'Goa',
  GJ: 'Gujarat',
  HP: 'Himachal Pradesh',
  HR: 'Haryana',
  JH: 'Jharkhand',
  JK: 'Jammu & Kashmir',
  KA: 'Karnataka',
  KL: 'Kerala',
  LA: 'Ladakh',
  MH: 'Maharashtra',
  MP: 'Madhya Pradesh',
  OD: 'Odisha',
  PB: 'Punjab',
  PY: 'Puducherry',
  RJ: 'Rajasthan',
  SK: 'Sikkim',
  TN: 'Tamil Nadu',
  TS: 'Telangana',
  UK: 'Uttarakhand',
  UP: 'Uttar Pradesh',
  WB: 'West Bengal',
};

export function decodeRtoRegistration(raw: string): {
  validFormat: boolean;
  normalized: string;
  stateCode: string;
  stateName: string;
  rtoDistrictCode: string;
  series: string;
  number: string;
} {
  const normalized = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const match = normalized.match(/^([A-Z]{2})(\d{2})([A-Z]{0,3})(\d{1,4})$/);
  if (!match) {
    return {
      validFormat: false,
      normalized,
      stateCode: normalized.slice(0, 2) || '',
      stateName: 'Unknown',
      rtoDistrictCode: '',
      series: '',
      number: '',
    };
  }
  const [, stateCode, rtoDistrictCode, series, number] = match;
  return {
    validFormat: true,
    normalized,
    stateCode,
    stateName: RTO_STATE_CODES[stateCode] || `State Code ${stateCode}`,
    rtoDistrictCode,
    series,
    number,
  };
}

export function sanitizeCsvOrText(str: string, maxLen = 2000): string {
  return String(str ?? '').trim().slice(0, maxLen);
}
