import { describe, expect, it } from 'vitest';

import { allowedAttachmentUrl, isAllowedFinalUrl } from '@/lib/attachment-proxy-url';

describe('attachment-proxy: solo adjuntos de Google Drive', () => {
    it('acepta Drive y lh3 por https', () => {
        expect(allowedAttachmentUrl('https://drive.google.com/file/d/abc123/view')).not.toBeNull();
        expect(allowedAttachmentUrl('https://lh3.googleusercontent.com/d/abc=w800')).not.toBeNull();
    });

    it('rechaza todo lo demás (SSRF)', () => {
        for (const url of [
            'http://169.254.169.254/latest/meta-data/',
            'http://localhost:8000/_health',
            'http://drive.google.com/file/d/abc/view',
            'https://drive.google.com.evil.com/file/d/abc',
            'https://evil.com/?x=drive.google.com/file/d/',
            'https://user:pass@drive.google.com/file/d/abc',
            'https://drive.google.com:8443/file/d/abc',
            'file:///etc/passwd',
            'no es una url',
        ]) {
            expect(allowedAttachmentUrl(url), url).toBeNull();
        }
    });

    it('el destino final después de redirigir tiene que seguir en Google', () => {
        expect(isAllowedFinalUrl('https://drive.usercontent.google.com/download?id=abc')).toBe(true);
        expect(isAllowedFinalUrl('https://evil.com/x')).toBe(false);
        expect(isAllowedFinalUrl('http://drive.usercontent.google.com/x')).toBe(false);
    });
});
