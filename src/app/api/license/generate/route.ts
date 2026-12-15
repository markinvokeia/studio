import { NextResponse } from 'next/server';

import { encryptLicense } from '@/lib/license-crypto';
import {
  clientIp,
  recordFailure,
  safeEqual,
  serverLicenseKey,
  serverMasterSec,
  sessionPermissions,
  tooManyFailures,
} from '@/lib/license-server';
import type { LicensePayload } from '@/lib/types';
import { LICENSING_PERMISSIONS } from '@/constants/permissions';

const SUBSCRIPTION_TYPES = new Set(['monthly', 'annual', 'custom']);
const AI_ACCESS = new Set(['full', 'doctors_only', 'none']);
const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v);
const isCount = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 1_000_000;

/**
 * Genera una licencia en el servidor. Exige sesión con permiso LICENSING_GENERATE y la contraseña maestra;
 * la clave de cifrado nunca sale del servidor.
 */
export async function POST(request: Request) {
  const secret = serverLicenseKey();
  const master = serverMasterSec();
  if (!secret || !master) {
    return NextResponse.json({ message: 'Licensing not configured', code: 'not_configured' }, { status: 503 });
  }

  const permissions = await sessionPermissions(request.headers.get('authorization'));
  if (permissions === null) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  if (!permissions.includes(LICENSING_PERMISSIONS.GENERATE)) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
  }

  const ip = clientIp(request);
  if (tooManyFailures(ip)) return NextResponse.json({ message: 'Too many attempts' }, { status: 429 });

  const body = (await request.json().catch(() => null)) as { master_sec?: unknown; input?: Record<string, unknown> } | null;
  const given = typeof body?.master_sec === 'string' ? body.master_sec.trim() : '';
  if (!given || !safeEqual(given, master)) {
    recordFailure(ip);
    return NextResponse.json({ message: 'Wrong master key', code: 'wrong' }, { status: 403 });
  }

  const input = body?.input ?? {};
  const valid =
    SUBSCRIPTION_TYPES.has(String(input.subscriptionType)) &&
    isDate(input.startDate) &&
    isDate(input.endDate) &&
    String(input.endDate) > String(input.startDate) &&
    isCount(input.maxDoctors) &&
    isCount(input.maxReceptionists) &&
    isCount(input.maxAdmins) &&
    isCount(input.maxSuperAdmins) &&
    isCount(input.maxMonthlyNewPatients) &&
    AI_ACCESS.has(String(input.aiAccess)) &&
    (input.notes === undefined || input.notes === null || (typeof input.notes === 'string' && input.notes.length <= 2000));
  if (!valid) return NextResponse.json({ message: 'Invalid license data' }, { status: 400 });

  const payload: LicensePayload = {
    subscriptionType: input.subscriptionType as LicensePayload['subscriptionType'],
    startDate: String(input.startDate),
    endDate: String(input.endDate),
    maxDoctors: input.maxDoctors as number,
    maxReceptionists: input.maxReceptionists as number,
    maxAdmins: input.maxAdmins as number,
    maxSuperAdmins: input.maxSuperAdmins as number,
    maxMonthlyNewPatients: input.maxMonthlyNewPatients as number,
    aiAccess: input.aiAccess as LicensePayload['aiAccess'],
    ...(typeof input.notes === 'string' && input.notes ? { notes: input.notes } : {}),
    licenseId: crypto.randomUUID(),
    version: 1,
    issuedAt: new Date().toISOString(),
  };
  const licenseKey = await encryptLicense(payload, secret);
  return NextResponse.json({ license_key: licenseKey, payload });
}
