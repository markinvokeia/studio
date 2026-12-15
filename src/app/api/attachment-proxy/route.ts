import { NextResponse } from 'next/server';

import { allowedAttachmentUrl, isAllowedFinalUrl } from '@/lib/attachment-proxy-url';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const fileUrl = searchParams.get('url');

  if (!fileUrl) {
    return NextResponse.json({ message: 'URL parameter is missing' }, { status: 400 });
  }

  // Solo adjuntos de Google Drive: sin esto el servidor pedía cualquier URL (SSRF).
  const allowed = allowedAttachmentUrl(fileUrl);
  if (!allowed) {
    return NextResponse.json({ message: 'URL not allowed' }, { status: 400 });
  }

  try {
    let urlToFetch = allowed.toString();
    // Transform Google Drive viewer URL to a direct download link if applicable
    const fileIdMatch = allowed.pathname.match(/^\/file\/d\/([^/]+)/);
    if (allowed.hostname === 'drive.google.com' && fileIdMatch?.[1]) {
      urlToFetch = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileIdMatch[1])}`;
    }

    const fileResponse = await fetch(urlToFetch, { redirect: 'follow' });
    if (!isAllowedFinalUrl(fileResponse.url || urlToFetch)) {
      return NextResponse.json({ message: 'URL not allowed' }, { status: 400 });
    }

    if (!fileResponse.ok) {
      throw new Error(`Failed to fetch file: ${fileResponse.statusText}`);
    }

    const blob = await fileResponse.blob();
    const headers = new Headers();
    headers.set('Content-Type', blob.type);

    return new NextResponse(blob, { status: 200, statusText: 'OK', headers });

  } catch (error) {
    console.error('Attachment proxy error:', error);
    return NextResponse.json({ message: 'Failed to fetch attachment' }, { status: 500 });
  }
}
