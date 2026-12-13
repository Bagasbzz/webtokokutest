// File storage for uploads, switchable per deployment:
//   STORAGE_DRIVER=supabase (default) -> Supabase Storage buckets, as before.
//   STORAGE_DRIVER=local              -> files on the server disk (cPanel/VPS),
//                                        served by app/uploads/[...path]/route.ts.
// Server-only.
import { createHmac, timingSafeEqual } from 'crypto'
import { mkdir, readFile, stat, writeFile } from 'fs/promises'
import path from 'path'
import { createClient } from '@supabase/supabase-js'
import { PRIMARY_DOMAIN } from '@/lib/domains'

export type StorageBucket = 'editor-images' | 'payment-methods' | 'proofs'

// Buckets whose files anyone may view. Everything else needs a signed URL.
const PUBLIC_BUCKETS = new Set<StorageBucket>(['editor-images', 'payment-methods'])
const KNOWN_BUCKETS = new Set<string>(['editor-images', 'payment-methods', 'proofs'])

export function getStorageDriver(): 'local' | 'supabase' {
  return process.env.STORAGE_DRIVER === 'local' ? 'local' : 'supabase'
}

export function getUploadDir(): string {
  return path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'storage-uploads'))
}

function getPublicBaseUrl(): string {
  const configured = process.env.UPLOAD_PUBLIC_BASE_URL
  if (configured) return configured.replace(/\/+$/, '')
  return `https://www.${PRIMARY_DOMAIN}/uploads`
}

function getSigningSecret(): string {
  const secret = process.env.UPLOAD_SIGNING_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) throw new Error('UPLOAD_SIGNING_SECRET belum diset.')
  return secret
}

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Konfigurasi Supabase Storage belum lengkap.')
  return createClient(url, key)
}

// Only plain relative segments: no "..", no absolute paths, no odd characters.
function isSafeObjectPath(objectPath: string): boolean {
  if (!objectPath || objectPath.length > 300) return false
  return objectPath.split('/').every((part) => /^[A-Za-z0-9._-]+$/.test(part) && part !== '.' && part !== '..')
}

/** Resolves bucket + object path to a file inside the upload dir, or null if unsafe. */
export function resolveLocalFile(bucket: string, objectPath: string): string | null {
  if (!KNOWN_BUCKETS.has(bucket) || !isSafeObjectPath(objectPath)) return null
  const root = getUploadDir()
  const full = path.resolve(root, bucket, objectPath)
  if (!full.startsWith(root + path.sep)) return null
  return full
}

export function isPublicBucket(bucket: string): boolean {
  return PUBLIC_BUCKETS.has(bucket as StorageBucket)
}

export async function putObject(
  bucket: StorageBucket,
  objectPath: string,
  data: Buffer,
  contentType: string,
): Promise<{ error: string | null }> {
  if (getStorageDriver() === 'supabase') {
    const { error } = await adminClient().storage.from(bucket).upload(objectPath, data, {
      contentType,
      cacheControl: '3600',
      upsert: false,
    })
    return { error: error ? error.message : null }
  }

  const file = resolveLocalFile(bucket, objectPath)
  if (!file) return { error: 'Path file tidak valid.' }
  try {
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, data, { flag: 'wx' })
    return { error: null }
  } catch (err: any) {
    console.error('Local storage write failed:', err)
    return { error: 'Gagal menyimpan file di server.' }
  }
}

export function getPublicObjectUrl(bucket: StorageBucket, objectPath: string): string {
  if (getStorageDriver() === 'supabase') {
    return adminClient().storage.from(bucket).getPublicUrl(objectPath).data.publicUrl
  }
  return `${getPublicBaseUrl()}/${bucket}/${objectPath}`
}

function signature(bucket: string, objectPath: string, expiresAt: number): string {
  return createHmac('sha256', getSigningSecret())
    .update(`${bucket}/${objectPath}:${expiresAt}`)
    .digest('base64url')
}

export async function createSignedObjectUrl(
  bucket: StorageBucket,
  objectPath: string,
  expiresInSeconds: number,
): Promise<string | null> {
  if (getStorageDriver() === 'supabase') {
    const { data, error } = await adminClient().storage.from(bucket).createSignedUrl(objectPath, expiresInSeconds)
    return error || !data?.signedUrl ? null : data.signedUrl
  }

  // A proof uploaded while the app still ran on Supabase stays there.
  if (!(await localObjectExists(bucket, objectPath))) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (url && key) {
      const { data } = await adminClient().storage.from(bucket).createSignedUrl(objectPath, expiresInSeconds)
      if (data?.signedUrl) return data.signedUrl
    }
    return null
  }

  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds
  return `${getPublicBaseUrl()}/${bucket}/${objectPath}?exp=${expiresAt}&sig=${signature(bucket, objectPath, expiresAt)}`
}

export function verifySignedObjectUrl(bucket: string, objectPath: string, exp: string | null, sig: string | null): boolean {
  if (!exp || !sig) return false
  const expiresAt = Number(exp)
  if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) return false
  const expected = Buffer.from(signature(bucket, objectPath, expiresAt))
  const given = Buffer.from(sig)
  return expected.length === given.length && timingSafeEqual(expected, given)
}

async function localObjectExists(bucket: string, objectPath: string): Promise<boolean> {
  const file = resolveLocalFile(bucket, objectPath)
  if (!file) return false
  try {
    return (await stat(file)).isFile()
  } catch {
    return false
  }
}

export async function readLocalObject(bucket: string, objectPath: string): Promise<Buffer | null> {
  const file = resolveLocalFile(bucket, objectPath)
  if (!file) return null
  try {
    return await readFile(file)
  } catch {
    return null
  }
}
