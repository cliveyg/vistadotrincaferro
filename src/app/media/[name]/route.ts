import fs from 'node:fs/promises';
import path from 'node:path';
import { MEDIA_NAME_RE, defaultUploadDir } from '@/lib/galleries';

const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

// Uploaded photos are served from the uploads volume. Only names matching MEDIA_NAME_RE are read.
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!MEDIA_NAME_RE.test(name)) return new Response('Not found', { status: 404 });
  try {
    const data = await fs.readFile(path.join(defaultUploadDir(), name));
    return new Response(data, {
      headers: {
        'Content-Type': TYPES[name.split('.').pop() ?? ''],
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
