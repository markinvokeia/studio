/**
 * Prepara la foto o el PDF de una orden en papel antes de subirlo (frente y dorso).
 *
 * Las fotos del celular traen tres problemas que el servidor no resuelve:
 * - **HEIC/HEIF** (iPhone): no está entre los formatos que acepta n8n. Si el navegador lo sabe
 *   decodificar (Safari sí), se convierte a JPEG; si no, se rechaza con un mensaje propio.
 * - **Tamaño**: una foto de 12 a 48 MP pesa de 3 a 15 MB y tarda en subir con datos móviles. El
 *   modelo de visión la reduce igual (detail `high` = 2048 px de lado), así que se achica a
 *   {@link MAX_EDGE} px de lado mayor sin perder lo que el modelo ve.
 * - **Orientación EXIF**: la cámara guarda la foto acostada con una marca de giro. Al redibujarla
 *   en un canvas el giro queda aplicado y el modelo, el visor y los recuadros de "Ver en la foto"
 *   ven la misma imagen derecha.
 *
 * Los PDF y las imágenes chicas pasan tal cual. Si el navegador no puede decodificar una imagen
 * en un formato admitido, también pasa tal cual (si respeta el límite de tamaño).
 */

/** Lado mayor de la imagen que se sube. Por encima, el modelo no ve más detalle. */
export const MAX_EDGE = 2560;

/** Por debajo de este peso y de {@link MAX_EDGE}, la imagen no se toca. */
const REENCODE_ABOVE_BYTES = 4 * 1024 * 1024;

const JPEG_QUALITIES = [0.9, 0.8, 0.7];

const HEIC_TYPES = ['image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence'];

const EXTENSION_TYPES: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    pdf: 'application/pdf',
    heic: 'image/heic',
    heif: 'image/heif',
};

export type OrderImageError = 'format' | 'size' | 'heic' | 'empty';

export type PreparedOrderImage =
    | { ok: true; file: File; converted: boolean }
    | { ok: false; error: OrderImageError };

export interface OrderImageLimits {
    maxBytes: number;
    mimeTypes: readonly string[];
}

/**
 * El tipo del archivo. Algunos sistemas (Windows con HEIC, ciertos gestores de archivos en
 * Android) lo dejan vacío o genérico: entonces se deduce de la extensión.
 */
export function detectOrderFileType(file: File): string {
    const type = (file.type || '').toLowerCase();
    if (type && type !== 'application/octet-stream') return type;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    return EXTENSION_TYPES[ext] ?? type;
}

/** Pantalla táctil (teléfono o tableta): ahí se ofrece la cámara. */
export function isCoarsePointer(): boolean {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        && window.matchMedia('(pointer: coarse)').matches;
}

/**
 * Lo que conviene poner en `accept` del selector de archivos. Con mouse se suma HEIC (fotos de
 * iPhone en una Mac), que se convierte acá. En pantallas táctiles NO: si `accept` no lo pide,
 * Safari de iPhone convierte la foto a JPEG solo al elegirla, que es más fiable que decodificarla
 * en el navegador. Arrastrar o pegar no pasa por `accept`: ahí HEIC se convierte igual.
 */
export function orderImageAccept(limits: OrderImageLimits, touch = isCoarsePointer()): string {
    const types: string[] = [...limits.mimeTypes];
    if (!touch) types.push('.heic', '.heif', 'image/heic', 'image/heif');
    return types.join(',');
}

function renamed(name: string, ext: string): string {
    const base = name.replace(/\.[^./\\]+$/, '') || 'orden';
    return `${base}.${ext}`;
}

async function decode(file: File): Promise<ImageBitmap | null> {
    if (typeof createImageBitmap !== 'function') return null;
    try {
        // `from-image` aplica la orientación EXIF (es el valor por defecto en los navegadores
        // actuales; se pide explícito para los que todavía no lo tienen así).
        return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
        return null;
    }
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

/** Dibuja la imagen (ya derecha) a lo sumo de MAX_EDGE px y la devuelve como JPEG bajo el límite. */
async function reencode(bitmap: ImageBitmap, name: string, maxBytes: number): Promise<File | null> {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    // Fondo blanco: un PNG con transparencia no debe quedar negro en JPEG.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    for (const quality of JPEG_QUALITIES) {
        const blob = await toBlob(canvas, quality);
        if (blob && blob.size <= maxBytes) {
            return new File([blob], renamed(name, 'jpg'), { type: 'image/jpeg', lastModified: Date.now() });
        }
    }
    return null;
}

export async function prepareOrderImage(file: File, limits: OrderImageLimits): Promise<PreparedOrderImage> {
    if (file.size === 0) return { ok: false, error: 'empty' };
    const type = detectOrderFileType(file);
    const allowed = (limits.mimeTypes as readonly string[]).includes(type);
    const isHeic = HEIC_TYPES.includes(type);

    if (type === 'application/pdf') {
        if (!allowed) return { ok: false, error: 'format' };
        if (file.size > limits.maxBytes) return { ok: false, error: 'size' };
        return { ok: true, file: withType(file, type), converted: false };
    }
    if (!allowed && !isHeic) return { ok: false, error: 'format' };

    const bitmap = await decode(file);
    if (!bitmap) {
        if (isHeic) return { ok: false, error: 'heic' };
        if (file.size > limits.maxBytes) return { ok: false, error: 'size' };
        return { ok: true, file: withType(file, type), converted: false };
    }
    try {
        // Con giro EXIF se redibuja siempre, aunque sea chica: si no, el modelo puede leer la foto
        // acostada (sus recuadros quedan girados) mientras el visor la muestra derecha.
        const needs = isHeic
            || (type === 'image/jpeg' && (await readJpegOrientation(file)) > 1)
            || file.size > REENCODE_ABOVE_BYTES
            || Math.max(bitmap.width, bitmap.height) > MAX_EDGE;
        if (!needs) {
            if (file.size > limits.maxBytes) return { ok: false, error: 'size' };
            return { ok: true, file: withType(file, type), converted: false };
        }
        const out = await reencode(bitmap, file.name, limits.maxBytes);
        if (out) return { ok: true, file: out, converted: true };
        if (isHeic) return { ok: false, error: 'heic' };
        if (file.size > limits.maxBytes) return { ok: false, error: 'size' };
        return { ok: true, file: withType(file, type), converted: false };
    } finally {
        bitmap.close();
    }
}

/**
 * Marca de giro EXIF de un JPEG (1 = derecha, 2 a 8 = girada o espejada), o 1 si no tiene o no se
 * puede leer. Solo mira el encabezado (los primeros 128 KB).
 */
export async function readJpegOrientation(file: Blob): Promise<number> {
    try {
        const view = new DataView(await file.slice(0, 128 * 1024).arrayBuffer());
        if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return 1;
        let offset = 2;
        while (offset + 4 <= view.byteLength) {
            const marker = view.getUint16(offset);
            const size = view.getUint16(offset + 2);
            if ((marker & 0xff00) !== 0xff00 || size < 2) return 1;
            // APP1 con "Exif\0\0"
            if (marker === 0xffe1 && offset + 10 <= view.byteLength && view.getUint32(offset + 4) === 0x45786966) {
                const tiff = offset + 10;
                if (tiff + 8 > view.byteLength) return 1;
                const little = view.getUint16(tiff) === 0x4949;
                const ifd = tiff + view.getUint32(tiff + 4, little);
                if (ifd + 2 > view.byteLength) return 1;
                const count = view.getUint16(ifd, little);
                for (let i = 0; i < count; i += 1) {
                    const entry = ifd + 2 + i * 12;
                    if (entry + 10 > view.byteLength) return 1;
                    if (view.getUint16(entry, little) === 0x0112) {
                        const value = view.getUint16(entry + 8, little);
                        return value >= 1 && value <= 8 ? value : 1;
                    }
                }
                return 1;
            }
            if (marker === 0xffda) return 1; // empieza la imagen: no hay EXIF
            offset += 2 + size;
        }
        return 1;
    } catch {
        return 1;
    }
}

/** Si el tipo venía vacío y se dedujo de la extensión, el archivo sale con el tipo correcto (n8n lo valida). */
function withType(file: File, type: string): File {
    if (file.type === type) return file;
    return new File([file], file.name, { type, lastModified: file.lastModified });
}
