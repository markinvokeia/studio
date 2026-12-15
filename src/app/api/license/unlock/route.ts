import { NextResponse } from 'next/server';

import { clientIp, recordFailure, safeEqual, serverMasterSec, sessionPermissions, tooManyFailures } from '@/lib/license-server';

/** Verifica la contraseña maestra de la pantalla de licencias (antes se comparaba en el navegador). */
export async function POST(request: Request) {
  const master = serverMasterSec();
  if (!master) return NextResponse.json({ message: 'Master key not configured', code: 'not_configured' }, { status: 503 });

  if ((await sessionPermissions(request.headers.get('authorization'))) === null) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }
  const ip = clientIp(request);
  if (tooManyFailures(ip)) return NextResponse.json({ message: 'Too many attempts' }, { status: 429 });

  const body = (await request.json().catch(() => null)) as { master_sec?: unknown } | null;
  const given = typeof body?.master_sec === 'string' ? body.master_sec.trim() : '';
  if (!given || !safeEqual(given, master)) {
    recordFailure(ip);
    return NextResponse.json({ message: 'Wrong master key', code: 'wrong' }, { status: 403 });
  }
  return NextResponse.json({ ok: true });
}
