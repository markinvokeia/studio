import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/services/api';
import { isSessionRejected, onSessionExpired } from '@/services/session-events';

describe('sesión rechazada (U4)', () => {
    it('reconoce el token vencido o inválido, no la falta de permiso', () => {
        expect(isSessionRejected(401, '')).toBe(true);
        expect(isSessionRejected(403, 'jwt expired')).toBe(true);
        expect(isSessionRejected(403, 'invalid signature')).toBe(true);
        expect(isSessionRejected(403, 'jwt malformed')).toBe(true);
        expect(isSessionRejected(403, '{"message":"No tiene permiso"}')).toBe(false);
        expect(isSessionRejected(500, 'jwt expired')).toBe(false);
    });

    describe('api.ts avisa una vez y solo si mandó token', () => {
        let token: string | null;
        beforeEach(() => {
            token = 'tok-1';
            const target = new EventTarget();
            vi.stubGlobal('window', target);
            vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'token' ? token : null) });
            vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://api.test');
        });
        afterEach(() => {
            vi.unstubAllGlobals();
            vi.unstubAllEnvs();
        });

        it('403 jwt expired → un solo aviso aunque fallen varias llamadas', async () => {
            vi.stubGlobal('fetch', async () => new Response('jwt expired', { status: 403 }));
            const seen = vi.fn();
            const off = onSessionExpired(seen);
            await Promise.allSettled([api.get('/a'), api.get('/b'), api.get('/c')]);
            off();
            expect(seen).toHaveBeenCalledTimes(1);
        });

        it('403 por permisos no cierra la sesión', async () => {
            token = 'tok-2';
            vi.stubGlobal('fetch', async () => Response.json({ message: 'Sin permiso' }, { status: 403 }));
            const seen = vi.fn();
            const off = onSessionExpired(seen);
            await api.get('/x').catch(() => {});
            off();
            expect(seen).not.toHaveBeenCalled();
        });

        it('sin token (login con credenciales malas) no avisa', async () => {
            token = null;
            vi.stubGlobal('fetch', async () => new Response('No token provided', { status: 401 }));
            const seen = vi.fn();
            const off = onSessionExpired(seen);
            await api.post('/api/auth/login', {}).catch(() => {});
            off();
            expect(seen).not.toHaveBeenCalled();
        });
    });
});
