import { NextRequest, NextResponse } from 'next/server'
import { getStorageDriver, isPublicBucket, readLocalObject, verifySignedObjectUrl } from '@/lib/file-storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CONTENT_TYPES: Record<string, string> = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
}

// Serves files saved with STORAGE_DRIVER=local: /uploads/<bucket>/<path>.
// Public buckets are cached hard (file names are random UUIDs and never
// overwritten); private ones (payment proofs) need a valid signed link.
export async function GET(request: NextRequest, { params }: { params: { path: string[] } }) {
  if (getStorageDriver() !== 'local') {
    return new NextResponse('Not found', { status: 404 })
  }

  const [bucket, ...rest] = params.path || []
  const objectPath = rest.join('/')
  if (!bucket || !objectPath) return new NextResponse('Not found', { status: 404 })

  const extension = objectPath.split('.').pop()?.toLowerCase() || ''
  const contentType = CONTENT_TYPES[extension]
  if (!contentType) return new NextResponse('Not found', { status: 404 })

  const isPublic = isPublicBucket(bucket)
  if (!isPublic) {
    const { searchParams } = request.nextUrl
    if (!verifySignedObjectUrl(bucket, objectPath, searchParams.get('exp'), searchParams.get('sig'))) {
      return new NextResponse('Forbidden', { status: 403 })
    }
  }

  const data = await readLocalObject(bucket, objectPath)
  if (!data) return new NextResponse('Not found', { status: 404 })

  return new NextResponse(new Uint8Array(data), {
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(data.length),
      'Cache-Control': isPublic ? 'public, max-age=31536000, immutable' : 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    },
  })
}
