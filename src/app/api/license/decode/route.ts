import { NextResponse } from 'next/server';

import { decryptLicense } from '@/lib/license-crypto';
import { serverLicenseKey } from '@/lib/license-server';

/** Descifra una licencia con la clave del servidor y devuelve sus datos (límites, vencimiento). */
export async function POST(request: Request) {
  const secret = serverLicenseKey();
  if (!secret) return NextResponse.json({ message: 'License key not configured' }, { status: 503 });

  const body = (await request.json().catch(() => null)) as { license_key?: unknown } | null;
  const licenseKey = typeof body?.license_key === 'string' ? body.license_key.trim() : '';
  if (!licenseKey || licenseKey.length > 4096) {
    return NextResponse.json({ message: 'license_key is required' }, { status: 400 });
  }
  try {
    const payload = await decryptLicense(licenseKey, secret);
    return NextResponse.json({ payload });
  } catch {
    return NextResponse.json({ message: 'Invalid license' }, { status: 400 });
  }
}
